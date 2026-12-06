import fs from 'node:fs';
import { parentPort, workerData } from 'node:worker_threads';
import { getDb, runMigrations } from './db';
import { extractFontFacesMetadata, type ExtractedFontRecord } from './fonts';
import { scanFolder } from './scanner';

export async function processFolderScan(
  folderId: number,
  folderPath: string,
  onProgress?: (scanned: number, total: number, imported: number) => void,
  customDbPath?: string
): Promise<{ imported: number; total: number }> {
  const db = getDb(customDbPath);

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

  const existingByPath = new Map<string, Array<{ id: number; file_size: number; mtime: string }>>();
  const existingRows = db
    .prepare(`SELECT id, file_path, file_size, mtime FROM fonts WHERE source_folder_id = ?`)
    .all(folderId) as Array<{
    id: number;
    file_path: string;
    file_size: number;
    mtime: string;
  }>;
  for (const row of existingRows) {
    const list = existingByPath.get(row.file_path);
    if (list) list.push(row);
    else existingByPath.set(row.file_path, [row]);
  }

  const updateScanTime = db.prepare(`
    UPDATE source_folders SET last_scanned_at = datetime('now') WHERE id = ?
  `);

  const deleteFontById = db.prepare(`DELETE FROM fonts WHERE id = ?`);

  const flushBatch = db.transaction((records: ExtractedFontRecord[]) => {
    for (const rec of records) {
      upsertFont.run(rec);
    }
  });

  const files = await scanFolder(folderPath);
  const seenPaths = new Set<string>();
  const total = files.length;
  let scanned = 0;
  let imported = 0;
  const batch: ExtractedFontRecord[] = [];

  for (const filePath of files) {
    seenPaths.add(filePath);
    scanned++;

    try {
      const stat = await fs.promises.stat(filePath);
      const mtimeStr = String(stat.mtimeMs);
      const existingFaces = existingByPath.get(filePath);

      if (
        existingFaces &&
        existingFaces.length > 0 &&
        existingFaces.every((e) => e.mtime === mtimeStr && e.file_size === stat.size)
      ) {
        if (scanned % 100 === 0 || scanned === total) {
          onProgress?.(scanned, total, imported);
        }
        continue;
      }

      const faces = await extractFontFacesMetadata(filePath, folderId);
      for (const face of faces) {
        batch.push(face);
        imported++;
      }

      if (batch.length >= 100) {
        flushBatch(batch);
        batch.length = 0;
      }
    } catch {
      // Skip unreadable or vanished files gracefully
    }

    if (scanned % 100 === 0 || scanned === total) {
      if (batch.length > 0) {
        flushBatch(batch);
        batch.length = 0;
      }
      onProgress?.(scanned, total, imported);
    }
  }

  if (batch.length > 0) {
    flushBatch(batch);
  }

  updateScanTime.run(folderId);

  const txDelete = db.transaction(() => {
    for (const row of existingRows) {
      if (!seenPaths.has(row.file_path)) {
        deleteFontById.run(row.id);
      }
    }
  });
  txDelete();

  return { imported, total };
}

if (parentPort) {
  const dbPath = (workerData as { dbPath?: string } | null)?.dbPath;
  runMigrations(dbPath);

  parentPort.on(
    'message',
    async (msg: { type: string; folderId?: number; folderPath?: string }) => {
      if (msg.type === 'scan' && typeof msg.folderId === 'number' && msg.folderPath) {
        try {
          const result = await processFolderScan(
            msg.folderId,
            msg.folderPath,
            (scanned, total, imported) => {
              parentPort?.postMessage({
                type: 'progress',
                folderId: msg.folderId,
                scanned,
                total,
                imported,
                done: false,
              });
            },
            dbPath
          );
          parentPort?.postMessage({
            type: 'done',
            folderId: msg.folderId,
            imported: result.imported,
            total: result.total,
          });
        } catch (err) {
          parentPort?.postMessage({
            type: 'error',
            folderId: msg.folderId,
            message: err instanceof Error ? err.message : String(err),
          });
        }
      } else if (msg.type === 'ping') {
        parentPort?.postMessage({ type: 'pong' });
      }
    }
  );

  parentPort.postMessage({ type: 'ready' });
}
