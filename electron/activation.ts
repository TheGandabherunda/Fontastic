import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  ActivationProgressEvent,
  ActivationResult,
  BatchActivationResult,
  FontItem,
} from '@shared/types';
import { getDb } from './db';
import { pruneInactiveGoogleFontsCache } from './googleCache';
import { logError, logInfo, logWarn } from './logger';
import { getAppDataDir, getOsDisplayName, normalizeFsPath } from './paths';
import { getSystemFontDirectories, getUserFontDirectories, isFontFile } from './scanner';

export function getActivatedCacheDir(): string {
  if (process.env.FONTASTIC_ACTIVATION_CACHE_DIR) {
    return process.env.FONTASTIC_ACTIVATION_CACHE_DIR;
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Fonts', 'Fontastic');
  }
  if (process.platform === 'linux') {
    const dataHome = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
    return path.join(dataHome, 'fonts', 'Fontastic');
  }
  return path.join(getAppDataDir(), 'activated-fonts');
}

// Win32 API bindings loaded lazily via koffi only on Windows
const koffiModule =
  process.platform === 'win32'
    ? (() => {
        try {
          return require('koffi') as typeof import('koffi');
        } catch (err) {
          logWarn('Could not load koffi on Windows:', err);
          return null;
        }
      })()
    : null;

const gdi32 = koffiModule ? koffiModule.load('gdi32.dll') : null;
const user32 = koffiModule ? koffiModule.load('user32.dll') : null;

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
  if (SendNotifyMessageW) {
    try {
      SendNotifyMessageW(HWND_BROADCAST, WM_FONTCHANGE, 0, 0);
    } catch (err) {
      logWarn('Failed to broadcast WM_FONTCHANGE:', err);
    }
    return;
  }
  if (process.platform === 'linux' && !process.env.FONTASTIC_ACTIVATION_CACHE_DIR) {
    try {
      const child = spawn('fc-cache', ['-f', getActivatedCacheDir()], {
        stdio: 'ignore',
        detached: true,
      });
      child.on('error', () => {});
      child.unref();
    } catch {
      // fc-cache is optional on headless environments
    }
  }
}

function broadcastFontChangeAsync(): Promise<void> {
  if (SendNotifyMessageW) {
    return new Promise((resolve) => {
      SendNotifyMessageW.async(HWND_BROADCAST, WM_FONTCHANGE, 0, 0, (err: unknown) => {
        if (err) {
          logWarn('Failed to broadcast WM_FONTCHANGE:', err);
        }
        resolve();
      });
    });
  }
  if (process.platform === 'linux' && !process.env.FONTASTIC_ACTIVATION_CACHE_DIR) {
    return new Promise((resolve) => {
      execFile('fc-cache', ['-f', getActivatedCacheDir()], { timeout: 5000 }, () => resolve());
    });
  }
  return Promise.resolve();
}

function addFontResourceAsync(cachePath: string): Promise<number> {
  if (!AddFontResourceExW) return Promise.resolve(1);
  return new Promise((resolve) => {
    AddFontResourceExW.async(cachePath, 0, null, (err: unknown, addedCount: unknown) => {
      if (err) {
        logWarn(`Async AddFontResourceExW failed for ${cachePath}:`, err);
        resolve(0);
        return;
      }
      resolve(Number(addedCount) || 0);
    });
  });
}

function removeFontResourceAsync(cachePath: string): Promise<boolean> {
  if (!RemoveFontResourceExW) return Promise.resolve(true);
  return new Promise((resolve) => {
    RemoveFontResourceExW.async(cachePath, 0, null, (err: unknown, removed: unknown) => {
      if (err) {
        logWarn(`Async RemoveFontResourceExW failed for ${cachePath}:`, err);
        resolve(false);
        return;
      }
      resolve(Boolean(removed));
    });
  });
}

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 2));
}

export interface BatchActivationEnv {
  installedFiles: Set<string>;
  cacheDir: string;
}

export interface BatchActivationOptions {
  label?: string;
  onProgress?: (event: ActivationProgressEvent) => void;
  clearRemainingOnCancel?: () => boolean;
}

function prepareActivationEnv(): BatchActivationEnv {
  const cacheDir = getActivatedCacheDir();
  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }
  return {
    installedFiles: getInstalledWindowsFontFiles(),
    cacheDir,
  };
}

async function prepareActivationEnvAsync(): Promise<BatchActivationEnv> {
  const cacheDir = getActivatedCacheDir();
  await fs.promises.mkdir(cacheDir, { recursive: true });
  return {
    installedFiles: getInstalledWindowsFontFiles(),
    cacheDir,
  };
}

function sanitizeFilename(input: string): string {
  return input.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 80);
}

function buildCachePath(
  fontId: number,
  filePath: string,
  psn?: string | null,
  ensuredCacheDir?: string
): string {
  const ext = path.extname(filePath).toLowerCase() || '.ttf';
  const baseName = sanitizeFilename(psn || path.basename(filePath, ext) || `font_${fontId}`);
  const cacheDir = ensuredCacheDir || getActivatedCacheDir();
  if (!ensuredCacheDir && !fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }
  return path.join(cacheDir, `${fontId}_${baseName}${ext}`);
}

function isFontInstalledInWindows(filePath: string, installedFiles: Set<string>): boolean {
  const fileName = path.basename(filePath).toLowerCase();
  return isPathInWindowsFonts(filePath) || installedFiles.has(fileName);
}

function isInsideDir(targetPath: string, rootDir: string): boolean {
  const normalizedTarget = normalizeFsPath(targetPath);
  const normalizedRoot = normalizeFsPath(rootDir);
  return (
    normalizedTarget === normalizedRoot ||
    normalizedTarget.startsWith(
      normalizedRoot.endsWith(path.sep) ? normalizedRoot : normalizedRoot + path.sep
    )
  );
}

function collectInstalledFonts(dir: string, excludedDir: string, out: Set<string>): void {
  if (isInsideDir(dir, excludedDir)) return;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectInstalledFonts(fullPath, excludedDir, out);
    } else if ((entry.isFile() || entry.isSymbolicLink()) && isFontFile(entry.name)) {
      out.add(entry.name.toLowerCase());
    }
  }
}

export function getInstalledWindowsFontFiles(): Set<string> {
  const installed = new Set<string>();
  const excludedDir = getActivatedCacheDir();
  const dirs = [...getSystemFontDirectories(), ...getUserFontDirectories()];

  for (const dir of dirs) {
    if (fs.existsSync(dir)) {
      collectInstalledFonts(dir, excludedDir, installed);
    }
  }
  return installed;
}

export function isPathInWindowsFonts(filePath: string): boolean {
  const excludedDir = getActivatedCacheDir();
  if (isInsideDir(filePath, excludedDir)) {
    return false;
  }
  const dirs = [...getSystemFontDirectories(), ...getUserFontDirectories()];
  return dirs.some((dir) => isInsideDir(filePath, dir));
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
  broadcast = true,
  env?: BatchActivationEnv
): ActivationResult {
  if (!fs.existsSync(filePath)) {
    return { success: false, message: 'Source font file not found on disk' };
  }

  const installedFiles = env?.installedFiles ?? getInstalledWindowsFontFiles();
  if (isFontInstalledInWindows(filePath, installedFiles)) {
    return {
      success: false,
      alreadyInstalledInWindows: true,
      message: `This font is already installed on ${getOsDisplayName()} and cannot be managed by Fontastic.`,
    };
  }

  const cachePath = buildCachePath(fontId, filePath, psn, env?.cacheDir);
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

async function activateWin32FontAsync(
  fontId: number,
  filePath: string,
  psn: string | null | undefined,
  env: BatchActivationEnv,
  shouldCancel: () => boolean
): Promise<ActivationResult> {
  if (shouldCancel()) {
    return { success: false, message: 'Cancelled' };
  }

  try {
    await fs.promises.access(filePath, fs.constants.F_OK);
  } catch {
    return { success: false, message: 'Source font file not found on disk' };
  }

  if (isFontInstalledInWindows(filePath, env.installedFiles)) {
    return {
      success: false,
      alreadyInstalledInWindows: true,
      message: `This font is already installed on ${getOsDisplayName()} and cannot be managed by Fontastic.`,
    };
  }

  const cachePath = buildCachePath(fontId, filePath, psn, env.cacheDir);
  let createdCacheFile = false;
  let cacheExists = false;
  try {
    await fs.promises.access(cachePath, fs.constants.F_OK);
    cacheExists = true;
  } catch {
    cacheExists = false;
  }

  if (!cacheExists) {
    if (shouldCancel()) {
      return { success: false, message: 'Cancelled' };
    }
    await fs.promises.copyFile(filePath, cachePath);
    createdCacheFile = true;
    if (shouldCancel()) {
      try {
        await fs.promises.unlink(cachePath);
      } catch {
        // Ignore cleanup failure
      }
      return { success: false, message: 'Cancelled' };
    }
  }

  if (AddFontResourceExW) {
    const addedCount = await addFontResourceAsync(cachePath);
    if (addedCount <= 0) {
      logWarn(`AddFontResourceExW returned ${addedCount} for ${cachePath}`);
      if (createdCacheFile || !cacheExists) {
        try {
          await fs.promises.unlink(cachePath);
        } catch {
          // Ignore cleanup failure
        }
      }
      return {
        success: false,
        message: 'Windows GDI could not load this font file into the session',
      };
    }
  }

  return { success: true, cachePath };
}

async function deactivateWin32FontAsync(
  fontId: number,
  filePath: string,
  psn: string | null | undefined,
  storedCachePath: string | null | undefined,
  cacheDir: string
): Promise<boolean> {
  const cachePath = storedCachePath || buildCachePath(fontId, filePath, psn, cacheDir);
  let cacheExists = false;
  try {
    await fs.promises.access(cachePath, fs.constants.F_OK);
    cacheExists = true;
  } catch {
    cacheExists = false;
  }

  if (RemoveFontResourceExW && cacheExists) {
    const removed = await removeFontResourceAsync(cachePath);
    if (!removed) {
      logWarn(`RemoveFontResourceExW returned 0 for ${cachePath}`);
    }
  }

  if (cacheExists) {
    try {
      await fs.promises.unlink(cachePath);
    } catch (err) {
      logWarn(`Could not delete cached font file ${cachePath} (may still be in use):`, err);
    }
  }

  return true;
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
  if (font?.is_google_font === 1) {
    pruneInactiveGoogleFontsCache(db, {
      families: [font.google_family || font.family],
    });
  }
  return true;
}

const QUERY_CHUNK_SIZE = 200;
const SLICE_TIME_BUDGET_MS = 14;
const SLICE_MAX_ITEMS = 8;
const PROGRESS_INTERVAL_MS = 50;

interface ActiveBatchJob {
  jobId: string;
  mode: 'activate' | 'deactivate';
  label: string;
  cancelled: boolean;
  notifyCancelling: () => void;
}

let activeBatchJob: ActiveBatchJob | null = null;

export function isBatchActivationRunning(): boolean {
  return activeBatchJob !== null;
}

export function cancelActiveBatchActivation(): boolean {
  if (!activeBatchJob) return false;
  if (!activeBatchJob.cancelled) {
    activeBatchJob.cancelled = true;
    activeBatchJob.notifyCancelling();
  }
  return true;
}

function emptyBatchResult(total = 0): BatchActivationResult {
  return {
    activated: 0,
    deactivated: 0,
    skippedWindowsInstalled: 0,
    failed: 0,
    total,
    processed: 0,
    cancelled: false,
  };
}

function createBatchTracker(
  mode: 'activate' | 'deactivate',
  total: number,
  options?: BatchActivationOptions
) {
  if (activeBatchJob) {
    throw new Error('Another font activation operation is already in progress');
  }

  const jobId = `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const label = options?.label || 'Selected fonts';
  const result = emptyBatchResult(total);
  const emitStep = Math.max(SLICE_MAX_ITEMS, Math.ceil(total / 25));
  let lastEmitAt = 0;
  let lastEmitProcessed = -1;

  const emit = (cancellingOverride: boolean, done: boolean, force = false) => {
    const now = Date.now();
    const enoughItems = result.processed - lastEmitProcessed >= emitStep;
    if (!force && now - lastEmitAt < PROGRESS_INTERVAL_MS && !enoughItems) return;
    lastEmitAt = now;
    lastEmitProcessed = result.processed;
    options?.onProgress?.({
      jobId,
      mode,
      label,
      processed: result.processed,
      total: result.total,
      activated: result.activated,
      deactivated: result.deactivated,
      skippedWindowsInstalled: result.skippedWindowsInstalled,
      failed: result.failed,
      cancelling: cancellingOverride,
      cancelled: result.cancelled,
      done,
    });
  };

  const job: ActiveBatchJob = {
    jobId,
    mode,
    label,
    cancelled: false,
    notifyCancelling: () => {
      result.cancelled = true;
      emit(true, false, true);
    },
  };
  activeBatchJob = job;

  return {
    job,
    result,
    isCancelled: () => job.cancelled,
    emitStart: () => emit(false, false, true),
    maybeEmit: () => emit(job.cancelled, false, false),
    finish: () => {
      result.cancelled = job.cancelled;
      if (activeBatchJob?.jobId === jobId) {
        activeBatchJob = null;
      }
      emit(false, true, true);
    },
  };
}

interface DeactivationTarget {
  fontId: number;
  filePath: string;
  psn: string | null;
  storedCachePath: string | null;
}

async function runDeactivationBatchAsync(
  targets: DeactivationTarget[],
  options?: BatchActivationOptions
): Promise<BatchActivationResult> {
  if (targets.length === 0) {
    return emptyBatchResult(0);
  }

  const db = getDb();
  const tracker = createBatchTracker('deactivate', targets.length, options);
  const { result } = tracker;

  const deleteStateStmt = db.prepare(`DELETE FROM activation_state WHERE font_id = ?`);
  const flushDeletedIds = db.transaction((ids: number[]) => {
    for (const id of ids) {
      deleteStateStmt.run(id);
    }
  });

  const cacheDir = getActivatedCacheDir();
  let pendingDeleteIds: number[] = [];
  let itemsInSlice = 0;
  let sliceStart = Date.now();

  try {
    tracker.emitStart();
    await yieldToEventLoop();

    for (const target of targets) {
      if (tracker.isCancelled()) break;

      try {
        const sourcePath = target.filePath || target.storedCachePath || '';
        if (sourcePath) {
          await deactivateWin32FontAsync(
            target.fontId,
            sourcePath,
            target.psn,
            target.storedCachePath,
            cacheDir
          );
        }
        pendingDeleteIds.push(target.fontId);
        result.deactivated++;
      } catch (err) {
        logError(`Batch deactivation failed for font ${target.fontId}:`, err);
        result.failed++;
      }

      result.processed++;
      itemsInSlice++;

      if (Date.now() - sliceStart >= SLICE_TIME_BUDGET_MS || itemsInSlice >= SLICE_MAX_ITEMS) {
        if (pendingDeleteIds.length > 0 && db.open) {
          flushDeletedIds(pendingDeleteIds);
          pendingDeleteIds = [];
        }
        itemsInSlice = 0;
        sliceStart = Date.now();
        tracker.maybeEmit();
        await yieldToEventLoop();
      }
    }
  } finally {
    if (pendingDeleteIds.length > 0 && db.open) {
      flushDeletedIds(pendingDeleteIds);
    }
    if (result.deactivated > 0) {
      await broadcastFontChangeAsync();
      pruneInactiveGoogleFontsCache(db);
    }
    tracker.finish();
    logInfo(
      `Batch deactivate finished (cancelled=${result.cancelled}): ${result.deactivated}/${result.total}`
    );
  }

  return result;
}

export async function setBatchActivationAsync(
  fontIds: number[],
  active: boolean,
  options?: BatchActivationOptions
): Promise<BatchActivationResult> {
  const uniqueIds = Array.from(new Set(fontIds));
  if (uniqueIds.length === 0) {
    return emptyBatchResult(0);
  }

  const db = getDb();

  if (!active) {
    const targets: DeactivationTarget[] = [];
    for (let i = 0; i < uniqueIds.length; i += QUERY_CHUNK_SIZE) {
      const sliceIds = uniqueIds.slice(i, i + QUERY_CHUNK_SIZE);
      const placeholders = sliceIds.map(() => '?').join(',');
      const fontRows = db
        .prepare(`SELECT id, file_path, postscript_name FROM fonts WHERE id IN (${placeholders})`)
        .all(sliceIds) as Array<{ id: number; file_path: string; postscript_name: string | null }>;
      const actRows = db
        .prepare(
          `SELECT font_id, cache_path FROM activation_state WHERE font_id IN (${placeholders})`
        )
        .all(sliceIds) as Array<{ font_id: number; cache_path: string | null }>;

      const fontMap = new Map(fontRows.map((r) => [r.id, r]));
      const cacheMap = new Map(actRows.map((r) => [r.font_id, r.cache_path]));

      for (const id of sliceIds) {
        const font = fontMap.get(id);
        targets.push({
          fontId: id,
          filePath: font?.file_path || '',
          psn: font?.postscript_name ?? null,
          storedCachePath: cacheMap.get(id) ?? null,
        });
      }
    }
    return runDeactivationBatchAsync(targets, options);
  }

  const tracker = createBatchTracker('activate', uniqueIds.length, options);
  const { result } = tracker;

  const upsertStmt = db.prepare(`
    INSERT INTO activation_state (font_id, cache_path, activated_at, reactivate_on_launch)
    VALUES (?, ?, datetime('now'), 1)
    ON CONFLICT(font_id) DO UPDATE SET
      cache_path = excluded.cache_path,
      activated_at = datetime('now'),
      reactivate_on_launch = 1
  `);
  const markWinStmt = db.prepare(`UPDATE fonts SET installed_in_windows = 1 WHERE id = ?`);
  const flushChunk = db.transaction(
    (activatedRows: Array<{ id: number; cachePath: string | null }>, winIds: number[]) => {
      for (const row of activatedRows) {
        upsertStmt.run(row.id, row.cachePath);
      }
      for (const id of winIds) {
        markWinStmt.run(id);
      }
    }
  );

  let pendingActivated: Array<{ id: number; cachePath: string | null }> = [];
  let pendingWinIds: number[] = [];

  try {
    tracker.emitStart();
    await yieldToEventLoop();
    if (tracker.isCancelled()) {
      return result;
    }

    const env = await prepareActivationEnvAsync();
    let itemsInSlice = 0;
    let sliceStart = Date.now();

    for (let i = 0; i < uniqueIds.length; i += QUERY_CHUNK_SIZE) {
      if (tracker.isCancelled()) break;

      const chunkIds = uniqueIds.slice(i, i + QUERY_CHUNK_SIZE);
      const placeholders = chunkIds.map(() => '?').join(',');
      const rows = db
        .prepare(`SELECT * FROM fonts WHERE id IN (${placeholders})`)
        .all(chunkIds) as FontItem[];
      const rowMap = new Map(rows.map((r) => [r.id, r]));

      for (const fontId of chunkIds) {
        if (tracker.isCancelled()) break;

        const font = rowMap.get(fontId);
        if (!font || font.is_corrupt) {
          result.failed++;
          result.processed++;
        } else if (
          font.installed_in_windows === 1 ||
          isFontInstalledInWindows(font.file_path, env.installedFiles)
        ) {
          result.skippedWindowsInstalled++;
          result.processed++;
          if (font.installed_in_windows !== 1) {
            pendingWinIds.push(font.id);
          }
        } else {
          try {
            const res = await activateWin32FontAsync(
              font.id,
              font.file_path,
              font.postscript_name,
              env,
              tracker.isCancelled
            );
            if (tracker.isCancelled() && !res.success) {
              break;
            }
            if (res.success) {
              result.activated++;
              pendingActivated.push({ id: font.id, cachePath: res.cachePath || null });
            } else if (res.alreadyInstalledInWindows) {
              result.skippedWindowsInstalled++;
              pendingWinIds.push(font.id);
            } else {
              result.failed++;
            }
            result.processed++;
          } catch (err) {
            logError(`Batch activation failed for font ${fontId}:`, err);
            result.failed++;
            result.processed++;
          }
        }

        itemsInSlice++;
        if (Date.now() - sliceStart >= SLICE_TIME_BUDGET_MS || itemsInSlice >= SLICE_MAX_ITEMS) {
          if ((pendingActivated.length > 0 || pendingWinIds.length > 0) && db.open) {
            flushChunk(pendingActivated, pendingWinIds);
            pendingActivated = [];
            pendingWinIds = [];
          }
          itemsInSlice = 0;
          sliceStart = Date.now();
          tracker.maybeEmit();
          await yieldToEventLoop();
        }
      }

      if ((pendingActivated.length > 0 || pendingWinIds.length > 0) && db.open) {
        flushChunk(pendingActivated, pendingWinIds);
        pendingActivated = [];
        pendingWinIds = [];
      }
    }
  } finally {
    if ((pendingActivated.length > 0 || pendingWinIds.length > 0) && db.open) {
      flushChunk(pendingActivated, pendingWinIds);
    }
    if (result.activated > 0) {
      await broadcastFontChangeAsync();
    }
    tracker.finish();
    logInfo(
      `Batch activate finished (cancelled=${result.cancelled}): ${result.activated}/${result.total}`
    );
  }

  return result;
}

export async function deactivateAllFontsAsync(
  options?: BatchActivationOptions
): Promise<BatchActivationResult> {
  const db = getDb();
  const rows = db
    .prepare(
      `
      SELECT
        a.font_id AS fontId,
        a.cache_path AS storedCachePath,
        COALESCE(f.file_path, '') AS filePath,
        f.postscript_name AS psn
      FROM activation_state a
      LEFT JOIN fonts f ON f.id = a.font_id
    `
    )
    .all() as DeactivationTarget[];

  return runDeactivationBatchAsync(rows, {
    label: options?.label || 'All active fonts',
    onProgress: options?.onProgress,
  });
}

export function setBatchActivation(fontIds: number[], active: boolean): BatchActivationResult {
  const result = emptyBatchResult(fontIds.length);
  const env = active ? prepareActivationEnv() : undefined;

  for (const fontId of fontIds) {
    try {
      if (active) {
        const db = getDb();
        const font = db.prepare(`SELECT * FROM fonts WHERE id = ?`).get(fontId) as
          FontItem | undefined;
        if (!font || font.is_corrupt) {
          result.failed++;
        } else {
          const res = activateWin32Font(font.id, font.file_path, font.postscript_name, false, env);
          if (res.alreadyInstalledInWindows) {
            db.prepare(`UPDATE fonts SET installed_in_windows = 1 WHERE id = ?`).run(font.id);
            result.skippedWindowsInstalled++;
          } else if (res.success) {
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
            result.activated++;
          } else {
            result.failed++;
          }
        }
      } else {
        deactivateFontById(fontId, false);
        result.deactivated++;
      }
      result.processed++;
    } catch (err) {
      logError(`Batch activation failed for font ${fontId}:`, err);
      result.failed++;
      result.processed++;
    }
  }

  if (fontIds.length > 0) {
    broadcastFontChange();
  }
  if (!active) {
    pruneInactiveGoogleFontsCache(getDb());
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

  const env = prepareActivationEnv();
  let count = 0;
  for (const row of rows) {
    const res = activateWin32Font(row.id, row.file_path, row.postscript_name, false, env);
    if (res.alreadyInstalledInWindows) {
      db.prepare(`UPDATE fonts SET installed_in_windows = 1 WHERE id = ?`).run(row.id);
      db.prepare(`DELETE FROM activation_state WHERE font_id = ?`).run(row.id);
    } else if (res.success) {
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

export async function reactivateSavedFontsAsync(
  options?: BatchActivationOptions
): Promise<BatchActivationResult> {
  const db = getDb();
  const savedIds = (
    db
      .prepare(
        `
        SELECT f.id
        FROM activation_state a
        INNER JOIN fonts f ON f.id = a.font_id
        WHERE a.reactivate_on_launch = 1 AND f.is_corrupt = 0
      `
      )
      .all() as Array<{ id: number }>
  ).map((r) => r.id);

  if (savedIds.length === 0) {
    return emptyBatchResult(0);
  }

  const res = await setBatchActivationAsync(savedIds, true, {
    label: options?.label || 'Saved fonts',
    onProgress: options?.onProgress,
  });

  const shouldClearRemaining = options?.clearRemainingOnCancel?.() ?? true;
  if (res.cancelled && res.processed < savedIds.length && shouldClearRemaining && db.open) {
    const remainingIds = savedIds.slice(res.processed);
    const delStmt = db.prepare(`DELETE FROM activation_state WHERE font_id = ?`);
    db.transaction((ids: number[]) => {
      for (const id of ids) delStmt.run(id);
    })(remainingIds);
    pruneInactiveGoogleFontsCache(db);
  }

  logInfo(
    `Reactivated ${res.activated}/${savedIds.length} saved fonts on launch (cancelled=${res.cancelled})`
  );
  return res;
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
    pruneInactiveGoogleFontsCache(db);
  }

  if (deactivated > 0) {
    broadcastFontChange();
  }

  return {
    activated: 0,
    deactivated,
    skippedWindowsInstalled: 0,
    failed: 0,
    total: rows.length,
    processed: rows.length,
    cancelled: false,
  };
}
