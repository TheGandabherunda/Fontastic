import chokidar, { type FSWatcher } from 'chokidar';
import fs from 'node:fs';
import type { WatchEvent } from '@shared/types';
import { getDb, prepareUpsertFontStatement } from './db';
import { extractFontFacesMetadata } from './fonts';
import { logWarn } from './logger';
import { getGoogleFontsCacheDir, normalizeFsPath } from './paths';
import { isFontFile } from './scanner';

const watchers = new Map<number, FSWatcher>();

export function startWatcher(
  folderId: number,
  folderPath: string,
  onChange: (event: WatchEvent) => void
): void {
  if (normalizeFsPath(folderPath) === normalizeFsPath(getGoogleFontsCacheDir())) {
    return;
  }

  if (watchers.has(folderId)) {
    stopWatcher(folderId);
  }

  if (!fs.existsSync(folderPath)) {
    logWarn(`Watcher skipped missing folder: ${folderPath}`);
    return;
  }

  const db = getDb();

  const upsertFont = prepareUpsertFontStatement(db);

  const getByPath = db.prepare(`
    SELECT id, mtime, file_size FROM fonts WHERE source_folder_id = ? AND file_path = ?
  `);

  const deleteByPath = db.prepare(`
    DELETE FROM fonts WHERE source_folder_id = ? AND file_path = ?
  `);

  const watcher = chokidar.watch(folderPath, {
    ignored: /(^|[\\/])\../,
    persistent: true,
    ignoreInitial: true,
    ignorePermissionErrors: true,
    awaitWriteFinish: {
      stabilityThreshold: 250,
      pollInterval: 100,
    },
  });

  watcher.on('add', async (filePath) => {
    if (!isFontFile(filePath)) return;
    try {
      const faces = await extractFontFacesMetadata(filePath, folderId);
      const tx = db.transaction(() => {
        for (const face of faces) {
          upsertFont.run(face);
        }
      });
      tx();
      onChange({ type: 'add', folderId, filePath });
    } catch (err) {
      onChange({
        type: 'error',
        folderId,
        filePath,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  watcher.on('change', async (filePath) => {
    if (!isFontFile(filePath)) return;
    try {
      const stat = fs.statSync(filePath);
      const existing = getByPath.all(folderId, filePath) as Array<{
        id: number;
        mtime: string;
        file_size: number;
      }>;
      if (
        existing.length > 0 &&
        existing.every((e) => e.mtime === String(stat.mtimeMs) && e.file_size === stat.size)
      ) {
        return;
      }
      const faces = await extractFontFacesMetadata(filePath, folderId);
      const tx = db.transaction(() => {
        for (const face of faces) {
          upsertFont.run(face);
        }
      });
      tx();
      onChange({ type: 'change', folderId, filePath });
    } catch (err) {
      onChange({
        type: 'error',
        folderId,
        filePath,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  watcher.on('unlink', (filePath) => {
    if (!isFontFile(filePath)) return;
    try {
      deleteByPath.run(folderId, filePath);
      onChange({ type: 'remove', folderId, filePath });
    } catch (err) {
      onChange({
        type: 'error',
        folderId,
        filePath,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  watcher.on('error', (err) => {
    logWarn(`Watcher warning on ${folderPath}:`, err);
  });

  watchers.set(folderId, watcher);
}

export function stopWatcher(folderId: number): void {
  const watcher = watchers.get(folderId);
  if (watcher) {
    void watcher.close();
    watchers.delete(folderId);
  }
}

export function stopAllWatchers(): void {
  for (const folderId of Array.from(watchers.keys())) {
    stopWatcher(folderId);
  }
}

export function getActiveWatcherCount(): number {
  return watchers.size;
}

export function startAllSavedWatchers(onChange: (event: WatchEvent) => void): void {
  const db = getDb();
  const googleCacheNorm = normalizeFsPath(getGoogleFontsCacheDir());
  const folders = db.prepare(`SELECT id, path FROM source_folders`).all() as Array<{
    id: number;
    path: string;
  }>;
  for (const folder of folders) {
    if (normalizeFsPath(folder.path) === googleCacheNorm) continue;
    startWatcher(folder.id, folder.path, onChange);
  }
}
