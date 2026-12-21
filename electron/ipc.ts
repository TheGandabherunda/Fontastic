import { app, BrowserWindow, clipboard, dialog, ipcMain, shell } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import type {
  Collection,
  DiagnosticsInfo,
  DuplicateGroup,
  FontFilterFacets,
  FontItem,
  SourceFolder,
  Tag,
} from '@shared/types';
import {
  activateFontById,
  cancelActiveBatchActivation,
  deactivateAllFontsAsync,
  deactivateFontById,
  getDescendantCollectionIds,
  refreshWindowsInstalledFlags,
  setBatchActivationAsync,
} from './activation';
import { buildFontQuery, getDb, getSettings, updateSettings } from './db';
import { FONT_CATEGORIES, getFontGlyphs } from './fonts';
import { pruneInactiveGoogleFontsCache } from './googleCache';
import {
  downloadGoogleFont,
  listGoogleFontFavorites,
  listGoogleFonts,
  removeCachedGoogleFont,
  toggleGoogleFontFavorite,
} from './googleFonts';
import { logError, getLogsDir, getRecentErrors, logInfo } from './logger';
import { getGoogleFontsCacheDir, getOsDisplayName, normalizeFsPath } from './paths';
import { isProductionBuild } from './runtime';
import { runScanInWorker } from './scanRunner';
import { getPrimarySystemFontsFolder } from './scanner';
import { checkForUpdates, downloadUpdate, installUpdate } from './updater';
import { syncLoginItemSettings } from './startup';
import { startWatcher, stopWatcher } from './watch';

const GITHUB_REPO_URL = 'https://github.com/TheGandabherunda/Fontastic';

const addFolderSchema = z.object({
  path: z.string().min(1),
  isSystem: z.boolean().optional().default(false),
});

const scanFolderSchema = z.object({
  folderId: z.number().int().positive(),
  path: z.string().min(1),
});

const idSchema = z.object({
  id: z.number().int().positive(),
});

const getFontsSchema = z
  .object({
    limit: z.number().int().positive().nullable().optional(),
    offset: z.number().int().nonnegative().nullable().optional(),
    search: z.string().nullable().optional(),
    category: z.string().nullable().optional(),
    style: z.string().nullable().optional(),
    weight: z.number().int().nullable().optional(),
    width: z.number().int().nullable().optional(),
    italic: z.boolean().nullable().optional(),
    variable: z.boolean().nullable().optional(),
    language: z.string().nullable().optional(),
    foundry: z.string().nullable().optional(),
    collectionId: z.number().int().nullable().optional(),
    tagId: z.number().int().nullable().optional(),
    folderId: z.number().int().nullable().optional(),
    favoritesOnly: z.boolean().nullable().optional(),
    activatedOnly: z.boolean().nullable().optional(),
    duplicatesOnly: z.boolean().nullable().optional(),
  })
  .optional()
  .default({});

const getGlyphsSchema = z.object({
  filePath: z.string().min(1),
  faceIndex: z.number().int().nonnegative().optional().default(0),
  offset: z.number().int().nonnegative().optional().default(0),
  limit: z.number().int().positive().max(1000).optional().default(256),
  search: z.string().optional().default(''),
});

const createCollectionSchema = z.object({
  name: z.string().trim().min(1).max(120),
  parentId: z.number().int().positive().nullable().optional().default(null),
});

const updateCollectionSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(1).max(120).optional(),
  parentId: z.number().int().positive().nullable().optional(),
});

const collectionFontSchema = z.object({
  collectionId: z.number().int().positive(),
  fontId: z.number().int().positive(),
});

const createTagSchema = z.object({
  name: z.string().trim().min(1).max(80),
  color: z.string().nullable().optional(),
});

const updateTagSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(1).max(80).optional(),
  color: z.string().nullable().optional(),
});

const fontTagSchema = z.object({
  fontId: z.number().int().positive(),
  tagId: z.number().int().positive(),
});

const settingsUpdateSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']).optional(),
  reactivateOnLaunch: z.boolean().optional(),
  loadActiveFontsOnSystemStartup: z.boolean().optional(),
  deactivateOnQuit: z.boolean().optional(),
  onboardingCompleted: z.boolean().optional(),
  checkUpdatesOnStartup: z.boolean().optional(),
  showVariantsSeparately: z.boolean().optional(),
  keepGoogleFontsCachedAfterDeactivate: z.boolean().optional(),
});

export function getDiagnosticsInfo(): DiagnosticsInfo {
  const db = getDb();
  const googleCacheNorm = normalizeFsPath(getGoogleFontsCacheDir());
  const folderRows = db.prepare(`SELECT path FROM source_folders`).all() as Array<{
    path: string;
  }>;
  const folderCount = folderRows.filter((f) => normalizeFsPath(f.path) !== googleCacheNorm).length;
  const totalFonts = (
    db
      .prepare(
        `
        SELECT COUNT(*) AS c FROM fonts f
        WHERE f.is_corrupt = 0
          AND (f.is_google_font = 0 OR EXISTS (SELECT 1 FROM activation_state a WHERE a.font_id = f.id))
      `
      )
      .get() as { c: number }
  ).c;
  const corruptCount = (
    db.prepare(`SELECT COUNT(*) AS c FROM fonts WHERE is_corrupt = 1`).get() as { c: number }
  ).c;
  const activatedCount = (
    db.prepare(`SELECT COUNT(*) AS c FROM activation_state`).get() as { c: number }
  ).c;
  const localFavCount = (
    db
      .prepare(
        `
        SELECT COUNT(*) AS c FROM favorites fav
        INNER JOIN fonts f ON f.id = fav.font_id
        WHERE f.is_corrupt = 0 AND f.is_google_font = 0
      `
      )
      .get() as { c: number }
  ).c;
  const googleFavCount = (
    db.prepare(`SELECT COUNT(*) AS c FROM google_favorites`).get() as { c: number }
  ).c;

  return {
    appVersion: app.getVersion(),
    electronVersion: process.versions.electron || '-',
    nodeVersion: process.versions.node || '-',
    osVersion: `${os.type()} ${os.release()}`,
    arch: process.arch,
    folderCount,
    totalFonts,
    activatedCount,
    favoriteCount: localFavCount + googleFavCount,
    corruptCount,
    logsDir: getLogsDir(),
    recentErrors: getRecentErrors().slice(0, 15),
  };
}

export function formatDiagnosticsText(info: DiagnosticsInfo): string {
  const lines = [
    `Fontastic v${info.appVersion}`,
    `OS: ${info.osVersion} (${info.arch})`,
    `Electron: ${info.electronVersion} | Node: ${info.nodeVersion}`,
    `Folders: ${info.folderCount} | Fonts: ${info.totalFonts} | Corrupt: ${info.corruptCount}`,
    `Activated: ${info.activatedCount} | Favorites: ${info.favoriteCount}`,
    `Logs Dir: ${info.logsDir}`,
    '',
    'Recent Errors:',
    ...(info.recentErrors.length > 0 ? info.recentErrors : ['(none)']),
  ];
  return lines.join('\n');
}

export function openIssuePage(): string {
  const info = getDiagnosticsInfo();
  const diagText = formatDiagnosticsText(info);
  const title = encodeURIComponent('[Bug]: ');
  const body = encodeURIComponent(
    `### Description\nDescribe the issue here.\n\n### Diagnostics\n\`\`\`\n${diagText}\n\`\`\`\n`
  );
  const url = `${GITHUB_REPO_URL}/issues/new?title=${title}&body=${body}`;
  void shell.openExternal(url);
  return url;
}

export function registerIpcHandlers(getMainWindow: () => BrowserWindow | null): void {
  const db = getDb();

  const sendToRenderer = (channel: string, data: unknown) => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send(channel, data);
    }
  };

  const watchCallback = (event: unknown) => {
    sendToRenderer('watch:event', event);
  };

  // App & diagnostics
  ipcMain.handle('app:get-version', async () => ({
    app: app.getVersion(),
    electron: process.versions.electron || '',
    node: process.versions.node || '',
    chrome: process.versions.chrome || '',
  }));

  ipcMain.handle('app:ping', async () => 'pong');

  ipcMain.handle('app:open-logs-folder', async () => {
    const dir = getLogsDir();
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    await shell.openPath(dir);
    return { success: true, path: dir };
  });

  ipcMain.handle('app:get-diagnostics', async () => getDiagnosticsInfo());

  ipcMain.handle('app:copy-diagnostics', async () => {
    const text = formatDiagnosticsText(getDiagnosticsInfo());
    clipboard.writeText(text);
    return { success: true, text };
  });

  ipcMain.handle('app:report-issue', async () => {
    const url = openIssuePage();
    return { success: true, url };
  });

  ipcMain.handle('app:open-external', async (_, url: unknown) => {
    const parsed = z.string().url().parse(url);
    if (!parsed.startsWith('https://') && !parsed.startsWith('http://')) {
      return false;
    }
    await shell.openExternal(parsed);
    return true;
  });

  ipcMain.handle('app:check-for-updates', async () => checkForUpdates());
  ipcMain.handle('app:download-update', async () => downloadUpdate());
  ipcMain.handle('app:install-update', async () => installUpdate());
  ipcMain.handle('app:is-devtools-enabled', async () => !isProductionBuild());
  ipcMain.handle('app:toggle-devtools', async () => {
    if (isProductionBuild()) {
      return false;
    }
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.toggleDevTools();
      return true;
    }
    return false;
  });

  // Frameless window controls
  ipcMain.handle('window:minimize', async () => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) win.minimize();
  });

  ipcMain.handle('window:maximize-toggle', async () => {
    const win = getMainWindow();
    if (!win || win.isDestroyed()) return false;
    if (win.isMaximized()) {
      win.unmaximize();
      return false;
    }
    win.maximize();
    return true;
  });

  ipcMain.handle('window:close', async () => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) win.close();
  });

  ipcMain.handle('window:is-maximized', async () => {
    const win = getMainWindow();
    return Boolean(win && !win.isDestroyed() && win.isMaximized());
  });

  // Settings
  ipcMain.handle('settings:get-all', async () => getSettings(db));
  ipcMain.handle('settings:update', async (_, payload: unknown) => {
    const validated = settingsUpdateSchema.parse(payload);
    const updated = updateSettings(db, validated);
    if (
      validated.loadActiveFontsOnSystemStartup !== undefined ||
      validated.deactivateOnQuit !== undefined
    ) {
      syncLoginItemSettings(updated);
    }
    if (validated.keepGoogleFontsCachedAfterDeactivate === false) {
      pruneInactiveGoogleFontsCache(db, { force: true });
    }
    return updated;
  });

  // Folders
  ipcMain.handle('folders:list', async () => {
    const googleCacheNorm = normalizeFsPath(getGoogleFontsCacheDir());
    const all = db
      .prepare(`SELECT * FROM source_folders ORDER BY is_system DESC, path ASC`)
      .all() as SourceFolder[];
    return all.filter((f) => normalizeFsPath(f.path) !== googleCacheNorm);
  });

  ipcMain.handle('folders:pick', async () => {
    const win = getMainWindow();
    const opts: Electron.OpenDialogOptions = {
      title: 'Select Font Folder',
      properties: ['openDirectory'],
    };
    const result = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }
    return { canceled: false, path: result.filePaths[0] };
  });

  ipcMain.handle('folders:add', async (_, payload: unknown) => {
    const validated = addFolderSchema.parse(payload);
    const resolved = path.resolve(validated.path);
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
      throw new Error(`Folder does not exist: ${resolved}`);
    }

    const existing = db.prepare(`SELECT * FROM source_folders WHERE path = ?`).get(resolved) as
      SourceFolder | undefined;
    if (existing) {
      return existing;
    }

    const info = db
      .prepare(`INSERT INTO source_folders (path, is_system, read_only) VALUES (?, ?, ?)`)
      .run(resolved, validated.isSystem ? 1 : 0, validated.isSystem ? 1 : 0);

    const folderId = Number(info.lastInsertRowid);
    startWatcher(folderId, resolved, watchCallback);
    logInfo(`Added source folder #${folderId}: ${resolved}`);
    return db.prepare(`SELECT * FROM source_folders WHERE id = ?`).get(folderId) as SourceFolder;
  });

  ipcMain.handle('folders:add-system', async () => {
    const sysPath = getPrimarySystemFontsFolder();
    if (!fs.existsSync(sysPath)) {
      throw new Error(`System fonts folder not found: ${sysPath}`);
    }
    const existing = db.prepare(`SELECT * FROM source_folders WHERE path = ?`).get(sysPath) as
      SourceFolder | undefined;
    if (existing) {
      return existing;
    }

    const info = db
      .prepare(`INSERT INTO source_folders (path, is_system, read_only) VALUES (?, 1, 1)`)
      .run(sysPath);
    const folderId = Number(info.lastInsertRowid);
    startWatcher(folderId, sysPath, watchCallback);
    logInfo(`Added ${getOsDisplayName()} System Fonts folder #${folderId}: ${sysPath}`);
    return db.prepare(`SELECT * FROM source_folders WHERE id = ?`).get(folderId) as SourceFolder;
  });

  ipcMain.handle('folders:scan', async (_, payload: unknown) => {
    const validated = scanFolderSchema.parse(payload);
    const result = await runScanInWorker(validated.folderId, validated.path, (ev) => {
      sendToRenderer('scan:progress', ev);
    });
    refreshWindowsInstalledFlags();
    logInfo(`Scanned folder #${validated.folderId}: ${result.imported}/${result.total}`);
    return result;
  });

  ipcMain.handle('folders:remove', async (_, payload: unknown) => {
    const validated = idSchema.parse(payload);
    // Deactivate any active fonts from this folder before removal
    const activeIds = (
      db
        .prepare(
          `
          SELECT f.id FROM fonts f
          INNER JOIN activation_state a ON a.font_id = f.id
          WHERE f.source_folder_id = ?
        `
        )
        .all(validated.id) as Array<{ id: number }>
    ).map((r) => r.id);
    if (activeIds.length > 0) {
      const folder = db
        .prepare(`SELECT path FROM source_folders WHERE id = ?`)
        .get(validated.id) as { path: string } | undefined;
      const folderName = folder?.path.split(/[\\/]/).filter(Boolean).pop() || 'folder';
      const batchRes = await setBatchActivationAsync(activeIds, false, {
        label: folderName,
        onProgress: (ev) => sendToRenderer('activation:progress', ev),
      });
      if (batchRes.cancelled) {
        return { success: false };
      }
    }
    stopWatcher(validated.id);
    db.prepare(`DELETE FROM source_folders WHERE id = ?`).run(validated.id);
    logInfo(`Removed source folder #${validated.id}`);
    return { success: true };
  });

  // Fonts
  ipcMain.handle('fonts:list', async (_, payload: unknown) => {
    const validated = getFontsSchema.parse(payload ?? {});
    const { sql, params } = buildFontQuery({
      ...validated,
      search: validated.search ?? undefined,
      category: validated.category ?? undefined,
      style: validated.style ?? undefined,
      language: validated.language ?? undefined,
      foundry: validated.foundry ?? undefined,
      favoritesOnly: validated.favoritesOnly ?? undefined,
      activatedOnly: validated.activatedOnly ?? undefined,
      duplicatesOnly: validated.duplicatesOnly ?? undefined,
      limit: validated.limit ?? undefined,
      offset: validated.offset ?? undefined,
    });
    return db.prepare(sql).all(params) as FontItem[];
  });

  ipcMain.handle('fonts:count', async (_, payload: unknown) => {
    const validated = getFontsSchema.parse(payload ?? {});
    const { sql, params } = buildFontQuery(
      {
        ...validated,
        search: validated.search ?? undefined,
        category: validated.category ?? undefined,
        style: validated.style ?? undefined,
        language: validated.language ?? undefined,
        foundry: validated.foundry ?? undefined,
        favoritesOnly: validated.favoritesOnly ?? undefined,
        activatedOnly: validated.activatedOnly ?? undefined,
        duplicatesOnly: validated.duplicatesOnly ?? undefined,
        limit: undefined,
        offset: undefined,
      },
      { countOnly: true }
    );
    const row = db.prepare(sql).get(params) as { count: number };
    return row.count;
  });

  ipcMain.handle('fonts:facets', async (): Promise<FontFilterFacets> => {
    const categorySet = new Set<string>();
    const styleSet = new Set<string>();
    const weightSet = new Set<number>();
    const widthSet = new Set<number>();
    const foundrySet = new Set<string>();
    const langSet = new Set<string>();
    let totalCount = 0;

    const stmt = db.prepare(
      `
      SELECT category, subfamily, weight, width, foundry, languages
      FROM fonts f
      WHERE f.is_corrupt = 0
        AND (f.is_google_font = 0 OR EXISTS (SELECT 1 FROM activation_state a WHERE a.font_id = f.id))
    `
    );
    for (const row of stmt.iterate() as IterableIterator<{
      category: string | null;
      subfamily: string;
      weight: number | null;
      width: number | null;
      foundry: string | null;
      languages: string | null;
    }>) {
      totalCount++;
      if (row.category) categorySet.add(row.category);
      if (row.subfamily) styleSet.add(row.subfamily);
      if (row.weight != null) weightSet.add(row.weight);
      if (row.width != null) widthSet.add(row.width);
      if (row.foundry) foundrySet.add(row.foundry);
      if (row.languages) {
        try {
          const arr = JSON.parse(row.languages) as string[];
          for (let i = 0; i < arr.length; i++) langSet.add(arr[i]);
        } catch {
          // skip invalid JSON
        }
      }
    }

    const corruptCount = (
      db.prepare(`SELECT COUNT(*) AS c FROM fonts WHERE is_corrupt = 1`).get() as { c: number }
    ).c;
    const duplicateCount = (
      db
        .prepare(
          `
          SELECT COUNT(*) AS c FROM fonts f
          WHERE f.is_corrupt = 0
            AND (f.is_google_font = 0 OR EXISTS (SELECT 1 FROM activation_state a WHERE a.font_id = f.id))
            AND f.content_hash IN (
              SELECT f2.content_hash FROM fonts f2
              WHERE f2.is_corrupt = 0
                AND (f2.is_google_font = 0 OR EXISTS (SELECT 1 FROM activation_state a2 WHERE a2.font_id = f2.id))
              GROUP BY f2.content_hash HAVING COUNT(*) > 1
            )
        `
        )
        .get() as { c: number }
    ).c;

    const orderedCategories = FONT_CATEGORIES.filter((c) => categorySet.has(c));
    const extraCategories = Array.from(categorySet)
      .filter((c) => !(FONT_CATEGORIES as readonly string[]).includes(c))
      .sort();

    return {
      categories: [...orderedCategories, ...extraCategories],
      styles: Array.from(styleSet).sort(),
      weights: Array.from(weightSet).sort((a, b) => a - b),
      widths: Array.from(widthSet).sort((a, b) => a - b),
      foundries: Array.from(foundrySet).sort(),
      languages: Array.from(langSet).sort(),
      totalCount,
      corruptCount,
      duplicateCount,
    };
  });

  ipcMain.handle('fonts:get-by-id', async (_, id: unknown) => {
    const parsedId = z.number().int().positive().parse(id);
    return (db.prepare(`SELECT * FROM fonts WHERE id = ?`).get(parsedId) as FontItem) || null;
  });

  ipcMain.handle('fonts:get-family', async (_, family: unknown) => {
    const parsedFamily = z.string().min(1).parse(family);
    return db
      .prepare(
        `
        SELECT * FROM fonts
        WHERE is_corrupt = 0
          AND (family = ? OR google_family = ?)
          AND (is_google_font = 0 OR EXISTS (SELECT 1 FROM activation_state a WHERE a.font_id = fonts.id))
        ORDER BY weight ASC, italic ASC, subfamily ASC
      `
      )
      .all(parsedFamily, parsedFamily) as FontItem[];
  });

  ipcMain.handle('fonts:get-glyphs', async (_, payload: unknown) => {
    const validated = getGlyphsSchema.parse(payload);
    try {
      return await getFontGlyphs(
        validated.filePath,
        validated.faceIndex,
        validated.offset,
        validated.limit,
        validated.search
      );
    } catch (err) {
      logError('Glyph inspection error:', err);
      return { total: 0, glyphs: [] };
    }
  });

  ipcMain.handle('fonts:corrupt', async () => {
    return db
      .prepare(`SELECT * FROM fonts WHERE is_corrupt = 1 ORDER BY file_name ASC`)
      .all() as FontItem[];
  });

  ipcMain.handle('fonts:duplicates', async () => {
    const rows = db
      .prepare(
        `
        SELECT * FROM fonts f
        WHERE f.is_corrupt = 0
          AND (f.is_google_font = 0 OR EXISTS (SELECT 1 FROM activation_state a WHERE a.font_id = f.id))
          AND f.content_hash IN (
            SELECT f2.content_hash
            FROM fonts f2
            WHERE f2.is_corrupt = 0
              AND (f2.is_google_font = 0 OR EXISTS (SELECT 1 FROM activation_state a2 WHERE a2.font_id = f2.id))
            GROUP BY f2.content_hash
            HAVING COUNT(*) > 1
          )
        ORDER BY f.family COLLATE NOCASE, f.subfamily COLLATE NOCASE
      `
      )
      .all() as FontItem[];

    const byHash = new Map<string, FontItem[]>();
    for (const row of rows) {
      const list = byHash.get(row.content_hash);
      if (list) list.push(row);
      else byHash.set(row.content_hash, [row]);
    }

    const result: DuplicateGroup[] = Array.from(byHash.entries())
      .map(([content_hash, fonts]) => ({
        content_hash,
        count: fonts.length,
        fonts,
      }))
      .sort((a, b) => b.count - a.count);

    return result;
  });

  ipcMain.handle('fonts:get-tags', async (_, fontId: unknown) => {
    const parsedId = z.number().int().positive().parse(fontId);
    return db
      .prepare(
        `
        SELECT t.* FROM tags t
        INNER JOIN font_tags ft ON ft.tag_id = t.id
        WHERE ft.font_id = ?
        ORDER BY t.name ASC
      `
      )
      .all(parsedId) as Tag[];
  });

  ipcMain.handle('fonts:list-favorites', async () => {
    return db
      .prepare(
        `
        SELECT f.* FROM fonts f
        INNER JOIN favorites fav ON fav.font_id = f.id
        WHERE f.is_corrupt = 0
          AND (f.is_google_font = 0 OR EXISTS (SELECT 1 FROM activation_state a WHERE a.font_id = f.id))
        ORDER BY f.family COLLATE NOCASE, f.subfamily COLLATE NOCASE
      `
      )
      .all() as FontItem[];
  });

  ipcMain.handle('fonts:toggle-favorite', async (_, payload: unknown) => {
    const { fontId, add } = z
      .object({
        fontId: z.number().int().positive(),
        add: z.boolean(),
      })
      .parse(payload);
    if (add) {
      db.prepare(`INSERT OR IGNORE INTO favorites (font_id) VALUES (?)`).run(fontId);
    } else {
      db.prepare(`DELETE FROM favorites WHERE font_id = ?`).run(fontId);
    }
    const fontRow = db
      .prepare(
        `SELECT is_google_font, COALESCE(google_family, family) AS gfam FROM fonts WHERE id = ?`
      )
      .get(fontId) as { is_google_font: number; gfam: string } | undefined;
    if (fontRow?.is_google_font === 1) {
      toggleGoogleFontFavorite(fontRow.gfam, add);
    }
    return { success: true };
  });

  ipcMain.handle('fonts:delete', async (_, payload: unknown) => {
    const { fontId } = z.object({ fontId: z.number().int().positive() }).parse(payload);
    deactivateFontById(fontId);
    db.prepare(`DELETE FROM fonts WHERE id = ?`).run(fontId);
    return { success: true };
  });

  ipcMain.handle('fonts:check-windows-installed', async () => {
    return refreshWindowsInstalledFlags();
  });

  // Activation (font, family, collection, folder, all)
  ipcMain.handle('activation:activate-font', async (_, payload: unknown) => {
    const { id } = idSchema.parse(payload);
    return activateFontById(id, true);
  });

  ipcMain.handle('activation:deactivate-font', async (_, payload: unknown) => {
    const { id } = idSchema.parse(payload);
    return { success: deactivateFontById(id, true) };
  });

  ipcMain.handle('activation:activate-family', async (_, payload: unknown) => {
    const { family, active } = z
      .object({ family: z.string().min(1), active: z.boolean() })
      .parse(payload);
    const ids = (
      db
        .prepare(`SELECT id FROM fonts WHERE (family = ? OR google_family = ?) AND is_corrupt = 0`)
        .all(family, family) as Array<{
        id: number;
      }>
    ).map((r) => r.id);
    return setBatchActivationAsync(ids, active, {
      label: family,
      onProgress: (ev) => sendToRenderer('activation:progress', ev),
    });
  });

  ipcMain.handle('activation:activate-collection', async (_, payload: unknown) => {
    const { collectionId, active } = z
      .object({ collectionId: z.number().int().positive(), active: z.boolean() })
      .parse(payload);
    const col = db.prepare(`SELECT name FROM collections WHERE id = ?`).get(collectionId) as
      { name: string } | undefined;
    const colIds = getDescendantCollectionIds(collectionId);
    const placeholders = colIds.map(() => '?').join(',');
    const ids = (
      db
        .prepare(
          `
          SELECT DISTINCT cf.font_id AS id
          FROM collection_fonts cf
          INNER JOIN fonts f ON f.id = cf.font_id
          WHERE cf.collection_id IN (${placeholders}) AND f.is_corrupt = 0
        `
        )
        .all(colIds) as Array<{ id: number }>
    ).map((r) => r.id);
    return setBatchActivationAsync(ids, active, {
      label: col?.name || 'Collection',
      onProgress: (ev) => sendToRenderer('activation:progress', ev),
    });
  });

  ipcMain.handle('activation:activate-folder', async (_, payload: unknown) => {
    const { folderId, active } = z
      .object({ folderId: z.number().int().positive(), active: z.boolean() })
      .parse(payload);
    const folder = db.prepare(`SELECT path FROM source_folders WHERE id = ?`).get(folderId) as
      { path: string } | undefined;
    const folderName = folder?.path.split(/[\\/]/).filter(Boolean).pop() || 'Folder';
    const ids = (
      db
        .prepare(`SELECT id FROM fonts WHERE source_folder_id = ? AND is_corrupt = 0`)
        .all(folderId) as Array<{ id: number }>
    ).map((r) => r.id);
    return setBatchActivationAsync(ids, active, {
      label: folderName,
      onProgress: (ev) => sendToRenderer('activation:progress', ev),
    });
  });

  ipcMain.handle('activation:deactivate-all', async () => {
    return deactivateAllFontsAsync({
      label: 'All active fonts',
      onProgress: (ev) => sendToRenderer('activation:progress', ev),
    });
  });

  ipcMain.handle('activation:cancel', async () => {
    return { cancelling: cancelActiveBatchActivation() };
  });

  ipcMain.handle('activation:list-activated', async () => {
    return db
      .prepare(
        `
        SELECT f.*, a.activated_at
        FROM activation_state a
        INNER JOIN fonts f ON f.id = a.font_id
        WHERE f.is_corrupt = 0
        ORDER BY a.activated_at DESC
      `
      )
      .all();
  });

  // Collections
  ipcMain.handle('collections:list', async () => {
    return db
      .prepare(
        `
        SELECT c.*, COUNT(cf.font_id) AS font_count
        FROM collections c
        LEFT JOIN collection_fonts cf ON cf.collection_id = c.id
        GROUP BY c.id
        ORDER BY c.name COLLATE NOCASE
      `
      )
      .all() as Collection[];
  });

  ipcMain.handle('collections:create', async (_, payload: unknown) => {
    const validated = createCollectionSchema.parse(payload);
    const result = db
      .prepare(`INSERT INTO collections (name, parent_id) VALUES (?, ?)`)
      .run(validated.name, validated.parentId ?? null);
    return {
      id: Number(result.lastInsertRowid),
      name: validated.name,
      parent_id: validated.parentId ?? null,
      font_count: 0,
    };
  });

  ipcMain.handle('collections:update', async (_, payload: unknown) => {
    const validated = updateCollectionSchema.parse(payload);
    if (validated.parentId !== undefined && validated.parentId === validated.id) {
      throw new Error('A collection cannot be its own parent');
    }
    const updates: string[] = [];
    const params: unknown[] = [];
    if (validated.name !== undefined) {
      updates.push('name = ?');
      params.push(validated.name);
    }
    if (validated.parentId !== undefined) {
      updates.push('parent_id = ?');
      params.push(validated.parentId);
    }
    if (updates.length === 0) return { success: true };
    params.push(validated.id);
    db.prepare(`UPDATE collections SET ${updates.join(', ')} WHERE id = ?`).run(params);
    return { success: true };
  });

  ipcMain.handle('collections:remove', async (_, payload: unknown) => {
    const validated = idSchema.parse(payload);
    db.prepare(`DELETE FROM collections WHERE id = ?`).run(validated.id);
    return { success: true };
  });

  ipcMain.handle('collections:get-fonts', async (_, collectionId: unknown) => {
    const parsedId = z.number().int().positive().parse(collectionId);
    return db
      .prepare(
        `
        SELECT f.* FROM fonts f
        INNER JOIN collection_fonts cf ON cf.font_id = f.id
        WHERE cf.collection_id = ? AND f.is_corrupt = 0
        ORDER BY f.family COLLATE NOCASE, f.subfamily COLLATE NOCASE
      `
      )
      .all(parsedId) as FontItem[];
  });

  ipcMain.handle('collections:add-font', async (_, payload: unknown) => {
    const validated = collectionFontSchema.parse(payload);
    db.prepare(`INSERT OR IGNORE INTO collection_fonts (collection_id, font_id) VALUES (?, ?)`).run(
      validated.collectionId,
      validated.fontId
    );
    return { success: true };
  });

  ipcMain.handle('collections:remove-font', async (_, payload: unknown) => {
    const validated = collectionFontSchema.parse(payload);
    db.prepare(`DELETE FROM collection_fonts WHERE collection_id = ? AND font_id = ?`).run(
      validated.collectionId,
      validated.fontId
    );
    return { success: true };
  });

  // Tags
  ipcMain.handle('tags:list', async () => {
    return db.prepare(`SELECT * FROM tags ORDER BY name COLLATE NOCASE`).all() as Tag[];
  });

  ipcMain.handle('tags:create', async (_, payload: unknown) => {
    const validated = createTagSchema.parse(payload);
    const result = db
      .prepare(`INSERT INTO tags (name, color) VALUES (?, ?)`)
      .run(validated.name, validated.color ?? null);
    return {
      id: Number(result.lastInsertRowid),
      name: validated.name,
      color: validated.color ?? null,
    };
  });

  ipcMain.handle('tags:update', async (_, payload: unknown) => {
    const validated = updateTagSchema.parse(payload);
    const updates: string[] = [];
    const params: unknown[] = [];
    if (validated.name !== undefined) {
      updates.push('name = ?');
      params.push(validated.name);
    }
    if (validated.color !== undefined) {
      updates.push('color = ?');
      params.push(validated.color);
    }
    if (updates.length === 0) return { success: true };
    params.push(validated.id);
    db.prepare(`UPDATE tags SET ${updates.join(', ')} WHERE id = ?`).run(params);
    return { success: true };
  });

  ipcMain.handle('tags:remove', async (_, payload: unknown) => {
    const validated = idSchema.parse(payload);
    db.prepare(`DELETE FROM tags WHERE id = ?`).run(validated.id);
    return { success: true };
  });

  ipcMain.handle('tags:add-to-font', async (_, payload: unknown) => {
    const validated = fontTagSchema.parse(payload);
    db.prepare(`INSERT OR IGNORE INTO font_tags (font_id, tag_id) VALUES (?, ?)`).run(
      validated.fontId,
      validated.tagId
    );
    return { success: true };
  });

  ipcMain.handle('tags:remove-from-font', async (_, payload: unknown) => {
    const validated = fontTagSchema.parse(payload);
    db.prepare(`DELETE FROM font_tags WHERE font_id = ? AND tag_id = ?`).run(
      validated.fontId,
      validated.tagId
    );
    return { success: true };
  });

  // Google Fonts
  ipcMain.handle('google-fonts:list', async (_, refresh: unknown) => {
    const shouldRefresh = z.boolean().optional().default(false).parse(refresh);
    return listGoogleFonts(shouldRefresh);
  });

  ipcMain.handle('google-fonts:download', async (_, family: unknown) => {
    const parsedFamily = z.string().min(1).parse(family);
    return downloadGoogleFont(parsedFamily);
  });

  ipcMain.handle('google-fonts:remove-cache', async (_, family: unknown) => {
    const parsedFamily = z.string().min(1).parse(family);
    return { success: removeCachedGoogleFont(parsedFamily) };
  });

  ipcMain.handle('google-fonts:list-favorites', async () => {
    return listGoogleFontFavorites();
  });

  ipcMain.handle('google-fonts:toggle-favorite', async (_, payload: unknown) => {
    const { family, add } = z
      .object({
        family: z.string().min(1),
        add: z.boolean(),
      })
      .parse(payload);
    return { success: toggleGoogleFontFavorite(family, add) };
  });
}
