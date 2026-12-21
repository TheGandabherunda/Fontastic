import chokidar, { type FSWatcher } from 'chokidar';
import fs from 'node:fs';
import type { WatchEvent } from '@shared/types';
import { getDb } from './db';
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

  const upsertFont = db.prepare(`
    INSERT INTO fonts (
      source_folder_id, file_path, file_name, face_index, file_size, mtime, content_hash,
      family, subfamily, full_name, postscript_name, weight, width, italic,
      is_variable, axes, glyph_count, foundry, license, designer, copyright, version_str,
      features, languages, category, is_corrupt, error_message, updated_at
    ) VALUES (
      @source_folder_id, @file_path, @file_name, @face_index, @file_size, @mtime, @content_hash,
      @family, @subfamily, @full_name, @postscript_name, @weight, @width, @italic,
      @is_variable, @axes, @glyph_count, @foundry, @license, @designer, @copyright, @version_str,
      @features, @languages, @category, @is_corrupt, @error_message, datetime('now')
    )
    ON CONFLICT(source_folder_id, file_path, face_index) DO UPDATE SET
      file_size = excluded.file_size,
      mtime = excluded.mtime,
      content_hash = excluded.content_hash,
      family = excluded.family,
      subfamily = excluded.subfamily,
      full_name = excluded.full_name,
      postscript_name = excluded.postscript_name,
      weight = excluded.weight,
      width = excluded.width,
      italic = excluded.italic,
      is_variable = excluded.is_variable,
      axes = excluded.axes,
      glyph_count = excluded.glyph_count,
      foundry = excluded.foundry,
      license = excluded.license,
      designer = excluded.designer,
      copyright = excluded.copyright,
      version_str = excluded.version_str,
      features = excluded.features,
      languages = excluded.languages,
      category = excluded.category,
      is_corrupt = excluded.is_corrupt,
      error_message = excluded.error_message,
      updated_at = datetime('now')
  `);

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
