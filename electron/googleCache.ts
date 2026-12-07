import fs from 'node:fs';
import path from 'node:path';
import type Database from 'better-sqlite3';
import { getSettings } from './db';
import { logWarn } from './logger';
import { getGoogleFontsCacheDir, normalizeFsPath, sanitizeGoogleFolderName } from './paths';

/**
 * Deletes cached files, `fonts` rows, and empty internal source folders for Google Font families
 * with zero active styles remaining, unless `keepGoogleFontsCachedAfterDeactivate` is enabled
 * (or `force` is true).
 */
export function pruneInactiveGoogleFontsCache(
  db: Database.Database,
  options?: { force?: boolean; families?: string[] }
): number {
  if (!db.open) return 0;
  if (!options?.force && getSettings(db).keepGoogleFontsCachedAfterDeactivate) {
    return 0;
  }

  const targetFamilies =
    options?.families && options.families.length > 0
      ? Array.from(new Set(options.families.filter(Boolean)))
      : null;

  const query = targetFamilies
    ? `
      SELECT DISTINCT COALESCE(f.google_family, f.family) AS family
      FROM fonts f
      WHERE f.is_google_font = 1
        AND COALESCE(f.google_family, f.family) IN (${targetFamilies.map(() => '?').join(',')})
        AND NOT EXISTS (
          SELECT 1 FROM fonts f2
          INNER JOIN activation_state a ON a.font_id = f2.id
          WHERE f2.is_google_font = 1
            AND COALESCE(f2.google_family, f2.family) = COALESCE(f.google_family, f.family)
        )
    `
    : `
      SELECT DISTINCT COALESCE(f.google_family, f.family) AS family
      FROM fonts f
      WHERE f.is_google_font = 1
        AND NOT EXISTS (
          SELECT 1 FROM fonts f2
          INNER JOIN activation_state a ON a.font_id = f2.id
          WHERE f2.is_google_font = 1
            AND COALESCE(f2.google_family, f2.family) = COALESCE(f.google_family, f.family)
        )
    `;

  const staleFamilies = (
    targetFamilies ? db.prepare(query).all(targetFamilies) : db.prepare(query).all()
  ) as Array<{ family: string }>;

  if (staleFamilies.length === 0) return 0;

  const cacheDir = getGoogleFontsCacheDir();
  const deleteByFamilyStmt = db.prepare(
    `DELETE FROM fonts WHERE is_google_font = 1 AND COALESCE(google_family, family) = ?`
  );

  const tx = db.transaction(() => {
    for (const row of staleFamilies) {
      deleteByFamilyStmt.run(row.family);
    }
    const remainingGoogle = (
      db.prepare(`SELECT COUNT(*) AS c FROM fonts WHERE is_google_font = 1`).get() as { c: number }
    ).c;
    if (remainingGoogle === 0) {
      const folders = db.prepare(`SELECT id, path FROM source_folders`).all() as Array<{
        id: number;
        path: string;
      }>;
      const cacheNorm = normalizeFsPath(cacheDir);
      for (const f of folders) {
        if (normalizeFsPath(f.path) === cacheNorm) {
          const refs = (
            db.prepare(`SELECT COUNT(*) AS c FROM fonts WHERE source_folder_id = ?`).get(f.id) as {
              c: number;
            }
          ).c;
          if (refs === 0) {
            db.prepare(`DELETE FROM source_folders WHERE id = ?`).run(f.id);
          }
        }
      }
    }
  });
  tx();

  for (const row of staleFamilies) {
    const familyDir = path.join(cacheDir, sanitizeGoogleFolderName(row.family));
    try {
      if (fs.existsSync(familyDir)) {
        fs.rmSync(familyDir, { recursive: true, force: true });
      }
    } catch (err) {
      logWarn(`Could not delete inactive Google Font cache ${familyDir}:`, err);
    }
  }

  return staleFamilies.length;
}
