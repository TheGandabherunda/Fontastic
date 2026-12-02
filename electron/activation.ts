import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import koffi from 'koffi';
import type { ActivationResult, BatchActivationResult, FontItem } from '@shared/types';
import { getDb } from './db';
import { logError, logInfo, logWarn } from './logger';
import { getWindowsSystemFontsFolder, getWindowsUserFontsFolder } from './scanner';

export function getActivatedCacheDir(): string {
  if (process.env.FONTASTIC_ACTIVATION_CACHE_DIR) {
    return process.env.FONTASTIC_ACTIVATION_CACHE_DIR;
  }
  return path.join(
    process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'),
    'Fontastic',
    'activated-fonts'
  );
}

// Win32 API bindings via koffi (Windows 10/11 x64)
const gdi32 = process.platform === 'win32' ? koffi.load('gdi32.dll') : null;
const user32 = process.platform === 'win32' ? koffi.load('user32.dll') : null;

const AddFontResourceExW = gdi32
  ? gdi32.func('int __stdcall AddFontResourceExW(str16 name, uint32 fl, void *res)')
  : null;
const RemoveFontResourceExW = gdi32
  ? gdi32.func('int __stdcall RemoveFontResourceExW(str16 name, uint32 fl, void *res)')
  : null;
const SendNotifyMessageW = user32
  ? user32.func(
      'int __stdcall SendNotifyMessageW(intptr_t hWnd, uint32 Msg, uintptr_t wParam, intptr_t lParam)'
    )
  : null;

const HWND_BROADCAST = 0xffff;
const WM_FONTCHANGE = 0x001d;

export function broadcastFontChange(): void {
  if (!SendNotifyMessageW) return;
  try {
    SendNotifyMessageW(HWND_BROADCAST, WM_FONTCHANGE, 0, 0);
  } catch (err) {
    logWarn('Failed to broadcast WM_FONTCHANGE:', err);
  }
}

function sanitizeFilename(input: string): string {
  return input.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 80);
}

function buildCachePath(fontId: number, filePath: string, psn?: string | null): string {
  const ext = path.extname(filePath).toLowerCase() || '.ttf';
  const baseName = sanitizeFilename(psn || path.basename(filePath, ext) || `font_${fontId}`);
  const cacheDir = getActivatedCacheDir();
  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }
  return path.join(cacheDir, `${fontId}_${baseName}${ext}`);
}

export function getInstalledWindowsFontFiles(): Set<string> {
  const installed = new Set<string>();
  const dirs = [getWindowsSystemFontsFolder(), getWindowsUserFontsFolder()];

  for (const dir of dirs) {
    try {
      if (!fs.existsSync(dir)) continue;
      for (const entry of fs.readdirSync(dir)) {
        installed.add(entry.toLowerCase());
      }
    } catch {
      // Ignore inaccessible folder
    }
  }
  return installed;
}

export function isPathInWindowsFonts(filePath: string): boolean {
  const normalized = path.resolve(filePath).toLowerCase();
  const sysDir = path.resolve(getWindowsSystemFontsFolder()).toLowerCase();
  const usrDir = path.resolve(getWindowsUserFontsFolder()).toLowerCase();
  return normalized.startsWith(sysDir + path.sep) || normalized.startsWith(usrDir + path.sep);
}

export function refreshWindowsInstalledFlags(): number {
  const db = getDb();
  const installedFiles = getInstalledWindowsFontFiles();
  const fonts = db
    .prepare(
      `SELECT id, file_path, file_name, installed_in_windows FROM fonts WHERE is_corrupt = 0`
    )
    .all() as Array<{
    id: number;
    file_path: string;
    file_name: string;
    installed_in_windows: number;
  }>;

  let changed = 0;
  const update = db.prepare(`UPDATE fonts SET installed_in_windows = ? WHERE id = ?`);
  const tx = db.transaction(() => {
    for (const f of fonts) {
      const inWin =
        isPathInWindowsFonts(f.file_path) || installedFiles.has(f.file_name.toLowerCase()) ? 1 : 0;
      if (inWin !== f.installed_in_windows) {
        update.run(inWin, f.id);
        changed++;
      }
    }
  });
  tx();
  return changed;
}

export function activateWin32Font(
  fontId: number,
  filePath: string,
  psn?: string | null,
  broadcast = true
): ActivationResult {
  if (!fs.existsSync(filePath)) {
    return { success: false, message: 'Source font file not found on disk' };
  }

  const installedFiles = getInstalledWindowsFontFiles();
  const fileName = path.basename(filePath).toLowerCase();
  if (isPathInWindowsFonts(filePath) || installedFiles.has(fileName)) {
    return {
      success: false,
      alreadyInstalledInWindows: true,
      message: 'This font is already installed in Windows and cannot be managed by Fontastic.',
    };
  }

  const cachePath = buildCachePath(fontId, filePath, psn);
  if (!fs.existsSync(cachePath)) {
    fs.copyFileSync(filePath, cachePath);
  }

  if (AddFontResourceExW) {
    const addedCount = AddFontResourceExW(cachePath, 0, null);
    if (addedCount <= 0) {
      logWarn(`AddFontResourceExW returned ${addedCount} for ${cachePath}`);
      try {
        fs.unlinkSync(cachePath);
      } catch {
        // Ignore cleanup failure
      }
      return {
        success: false,
        message: 'Windows GDI could not load this font file into the session',
      };
    }
  }

  if (broadcast) {
    broadcastFontChange();
  }

  logInfo(`Activated font #${fontId}: ${cachePath}`);
  return { success: true, cachePath };
}

export function deactivateWin32Font(
  fontId: number,
  filePath: string,
  psn?: string | null,
  storedCachePath?: string | null,
  broadcast = true
): boolean {
  const cachePath = storedCachePath || buildCachePath(fontId, filePath, psn);

  if (RemoveFontResourceExW && fs.existsSync(cachePath)) {
    const removed = RemoveFontResourceExW(cachePath, 0, null);
    if (!removed) {
      logWarn(`RemoveFontResourceExW returned 0 for ${cachePath}`);
    }
  }

  if (broadcast) {
    broadcastFontChange();
  }

  try {
    if (fs.existsSync(cachePath)) {
      fs.unlinkSync(cachePath);
    }
  } catch (err) {
    logWarn(`Could not delete cached font file ${cachePath} (may still be in use):`, err);
  }

  logInfo(`Deactivated font #${fontId}`);
  return true;
}

export function activateFontById(fontId: number, broadcast = true): ActivationResult {
  const db = getDb();
  const font = db.prepare(`SELECT * FROM fonts WHERE id = ?`).get(fontId) as FontItem | undefined;
  if (!font) {
    return { success: false, message: 'Font not found' };
  }
  if (font.is_corrupt) {
    return { success: false, message: 'Cannot activate a corrupt font' };
  }

  const res = activateWin32Font(font.id, font.file_path, font.postscript_name, broadcast);
  if (res.alreadyInstalledInWindows) {
    db.prepare(`UPDATE fonts SET installed_in_windows = 1 WHERE id = ?`).run(font.id);
    return res;
  }
  if (res.success) {
    db.prepare(
      `
      INSERT INTO activation_state (font_id, cache_path, activated_at, reactivate_on_launch)
      VALUES (?, ?, datetime('now'), 1)
      ON CONFLICT(font_id) DO UPDATE SET
        cache_path = excluded.cache_path,
        activated_at = datetime('now'),
        reactivate_on_launch = 1
    `
    ).run(font.id, res.cachePath || null);
  }
  return res;
}

export function deactivateFontById(fontId: number, broadcast = true): boolean {
  const db = getDb();
  const font = db.prepare(`SELECT * FROM fonts WHERE id = ?`).get(fontId) as FontItem | undefined;
  const act = db
    .prepare(`SELECT cache_path FROM activation_state WHERE font_id = ?`)
    .get(fontId) as { cache_path: string | null } | undefined;

  if (font) {
    deactivateWin32Font(font.id, font.file_path, font.postscript_name, act?.cache_path, broadcast);
  } else if (act?.cache_path) {
    deactivateWin32Font(fontId, act.cache_path, null, act.cache_path, broadcast);
  }

  db.prepare(`DELETE FROM activation_state WHERE font_id = ?`).run(fontId);
  return true;
}

export function setBatchActivation(fontIds: number[], active: boolean): BatchActivationResult {
  const result: BatchActivationResult = {
    activated: 0,
    deactivated: 0,
    skippedWindowsInstalled: 0,
    failed: 0,
  };

  for (const fontId of fontIds) {
    try {
      if (active) {
        const res = activateFontById(fontId, false);
        if (res.success) result.activated++;
        else if (res.alreadyInstalledInWindows) result.skippedWindowsInstalled++;
        else result.failed++;
      } else {
        deactivateFontById(fontId, false);
        result.deactivated++;
      }
    } catch (err) {
      logError(`Batch activation failed for font ${fontId}:`, err);
      result.failed++;
    }
  }

  if (fontIds.length > 0) {
    broadcastFontChange();
  }

  return result;
}

export function getDescendantCollectionIds(rootCollectionId: number): number[] {
  const db = getDb();
  const allCollections = db.prepare(`SELECT id, parent_id FROM collections`).all() as Array<{
    id: number;
    parent_id: number | null;
  }>;

  const ids = new Set<number>([rootCollectionId]);
  let added = true;
  while (added) {
    added = false;
    for (const c of allCollections) {
      if (c.parent_id !== null && ids.has(c.parent_id) && !ids.has(c.id)) {
        ids.add(c.id);
        added = true;
      }
    }
  }
  return Array.from(ids);
}

export function reactivateSavedFonts(): number {
  const db = getDb();
  const rows = db
    .prepare(
      `
      SELECT f.id, f.file_path, f.postscript_name
      FROM activation_state a
      INNER JOIN fonts f ON f.id = a.font_id
      WHERE a.reactivate_on_launch = 1 AND f.is_corrupt = 0
    `
    )
    .all() as Array<{ id: number; file_path: string; postscript_name: string | null }>;

  let count = 0;
  for (const row of rows) {
    const res = activateWin32Font(row.id, row.file_path, row.postscript_name, false);
    if (res.success) {
      count++;
      db.prepare(`UPDATE activation_state SET cache_path = ? WHERE font_id = ?`).run(
        res.cachePath || null,
        row.id
      );
    }
  }
  if (count > 0) {
    broadcastFontChange();
  }
  logInfo(`Reactivated ${count}/${rows.length} saved fonts on launch`);
  return count;
}

export function deactivateAllFonts(clearDbState = true): BatchActivationResult {
  const db = getDb();
  const rows = db
    .prepare(
      `
      SELECT a.font_id, a.cache_path, f.file_path, f.postscript_name
      FROM activation_state a
      LEFT JOIN fonts f ON f.id = a.font_id
    `
    )
    .all() as Array<{
    font_id: number;
    cache_path: string | null;
    file_path: string | null;
    postscript_name: string | null;
  }>;

  let deactivated = 0;
  for (const row of rows) {
    const sourcePath = row.file_path || row.cache_path || '';
    if (sourcePath) {
      deactivateWin32Font(row.font_id, sourcePath, row.postscript_name, row.cache_path, false);
      deactivated++;
    }
  }

  if (clearDbState) {
    db.prepare(`DELETE FROM activation_state`).run();
  }

  if (deactivated > 0) {
    broadcastFontChange();
  }

  return { activated: 0, deactivated, skippedWindowsInstalled: 0, failed: 0 };
}
