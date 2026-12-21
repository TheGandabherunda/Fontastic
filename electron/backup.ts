import type Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { FontLicense, LibraryBackupSummary } from '@shared/types';
import { logWarn } from './logger';

const backupCollectionSchema = z.object({
  keyPath: z.string().min(1),
  name: z.string().min(1),
  parentKeyPath: z.string().nullable(),
});

const backupTagSchema = z.object({
  name: z.string().min(1),
  color: z.string().nullable().optional(),
});

const fontMatchRefSchema = z.object({
  content_hash: z.string().min(1),
  family: z.string().min(1),
  subfamily: z.string().optional().default('Regular'),
});

const backupCollectionMembershipSchema = fontMatchRefSchema.extend({
  collectionKeyPath: z.string().min(1),
});

const backupTagAssignmentSchema = fontMatchRefSchema.extend({
  tagName: z.string().min(1),
});

const backupLicenseSchema = z.object({
  font_family: z.string().min(1),
  license_type: z.enum(['Open Source', 'Commercial', 'Trial', 'Custom']),
  seats_total: z.number().int().nonnegative().nullable(),
  seats_used: z.number().int().nonnegative().nullable(),
  expires_at: z.string().nullable(),
  vendor: z.string().nullable(),
  notes: z.string().nullable(),
  updated_at: z.string().optional(),
});

export const libraryBackupSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string(),
  collections: z.array(backupCollectionSchema).default([]),
  tags: z.array(backupTagSchema).default([]),
  collectionMemberships: z.array(backupCollectionMembershipSchema).default([]),
  tagAssignments: z.array(backupTagAssignmentSchema).default([]),
  favoriteFonts: z.array(fontMatchRefSchema).default([]),
  googleFavorites: z.array(z.string()).default([]),
  licenses: z.array(backupLicenseSchema).default([]),
});

export type LibraryBackupPayload = z.infer<typeof libraryBackupSchema>;

function buildCollectionKeyPaths(
  collections: Array<{ id: number; name: string; parent_id: number | null }>
): Map<number, string> {
  const byId = new Map(collections.map((c) => [c.id, c]));
  const memo = new Map<number, string>();

  const computePath = (id: number, visited = new Set<number>()): string => {
    const existing = memo.get(id);
    if (existing) return existing;
    const item = byId.get(id);
    if (!item || visited.has(id)) return String(id);
    visited.add(id);
    const parentPath =
      item.parent_id !== null && byId.has(item.parent_id)
        ? computePath(item.parent_id, visited)
        : null;
    const full = parentPath ? `${parentPath}::${item.name}` : item.name;
    memo.set(id, full);
    return full;
  };

  for (const col of collections) {
    computePath(col.id);
  }
  return memo;
}

export function exportLibraryBackup(db: Database.Database): LibraryBackupPayload {
  const colRows = db
    .prepare(`SELECT id, name, parent_id FROM collections ORDER BY id ASC`)
    .all() as Array<{ id: number; name: string; parent_id: number | null }>;
  const keyPaths = buildCollectionKeyPaths(colRows);

  const collections = colRows
    .map((c) => ({
      keyPath: keyPaths.get(c.id) || c.name,
      name: c.name,
      parentKeyPath: c.parent_id !== null ? (keyPaths.get(c.parent_id) ?? null) : null,
    }))
    .sort((a, b) => a.keyPath.split('::').length - b.keyPath.split('::').length);

  const tags = db
    .prepare(`SELECT name, color FROM tags ORDER BY name COLLATE NOCASE`)
    .all() as Array<{
    name: string;
    color: string | null;
  }>;

  const colFontRows = db
    .prepare(
      `
      SELECT cf.collection_id, f.content_hash, f.family, f.subfamily
      FROM collection_fonts cf
      INNER JOIN fonts f ON f.id = cf.font_id
      WHERE f.is_corrupt = 0
    `
    )
    .all() as Array<{
    collection_id: number;
    content_hash: string;
    family: string;
    subfamily: string;
  }>;

  const collectionMemberships = colFontRows.map((row) => ({
    collectionKeyPath: keyPaths.get(row.collection_id) || String(row.collection_id),
    content_hash: row.content_hash,
    family: row.family,
    subfamily: row.subfamily || 'Regular',
  }));

  const tagAssignments = db
    .prepare(
      `
      SELECT t.name AS tagName, f.content_hash, f.family, f.subfamily
      FROM font_tags ft
      INNER JOIN tags t ON t.id = ft.tag_id
      INNER JOIN fonts f ON f.id = ft.font_id
      WHERE f.is_corrupt = 0
    `
    )
    .all() as Array<{
    tagName: string;
    content_hash: string;
    family: string;
    subfamily: string;
  }>;

  const favoriteFonts = db
    .prepare(
      `
      SELECT f.content_hash, f.family, f.subfamily
      FROM favorites fav
      INNER JOIN fonts f ON f.id = fav.font_id
      WHERE f.is_corrupt = 0 AND f.is_google_font = 0
    `
    )
    .all() as Array<{ content_hash: string; family: string; subfamily: string }>;

  const googleFavorites = (
    db.prepare(`SELECT family FROM google_favorites ORDER BY family ASC`).all() as Array<{
      family: string;
    }>
  ).map((r) => r.family);

  const licenses = db
    .prepare(`SELECT * FROM font_licenses ORDER BY font_family COLLATE NOCASE`)
    .all() as FontLicense[];

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    collections,
    tags,
    collectionMemberships,
    tagAssignments,
    favoriteFonts,
    googleFavorites,
    licenses,
  };
}

export function importLibraryBackup(
  db: Database.Database,
  rawPayload: unknown
): LibraryBackupSummary {
  const payload = libraryBackupSchema.parse(rawPayload);

  const fontRows = db
    .prepare(`SELECT id, content_hash, family, subfamily FROM fonts WHERE is_corrupt = 0`)
    .all() as Array<{ id: number; content_hash: string; family: string; subfamily: string }>;

  const byHash = new Map<string, number[]>();
  const byFamilySub = new Map<string, number[]>();
  for (const row of fontRows) {
    const hashList = byHash.get(row.content_hash);
    if (hashList) hashList.push(row.id);
    else byHash.set(row.content_hash, [row.id]);

    const key = `${row.family.trim().toLowerCase()}::${(row.subfamily || 'Regular').trim().toLowerCase()}`;
    const famList = byFamilySub.get(key);
    if (famList) famList.push(row.id);
    else byFamilySub.set(key, [row.id]);
  }

  const resolveFontIds = (ref: { content_hash: string; family: string; subfamily?: string }) => {
    const exact = byHash.get(ref.content_hash);
    if (exact && exact.length > 0) return exact;
    const key = `${ref.family.trim().toLowerCase()}::${(ref.subfamily || 'Regular').trim().toLowerCase()}`;
    return byFamilySub.get(key) ?? [];
  };

  let collectionsAdded = 0;
  let tagsAdded = 0;
  let linksRestored = 0;
  let licensesRestored = 0;
  let googleFavoritesRestored = 0;

  const tx = db.transaction(() => {
    const existingTags = new Map(
      (db.prepare(`SELECT id, name FROM tags`).all() as Array<{ id: number; name: string }>).map(
        (t) => [t.name.toLowerCase(), t.id]
      )
    );
    const insertTag = db.prepare(`INSERT OR IGNORE INTO tags (name, color) VALUES (?, ?)`);
    for (const tag of payload.tags) {
      if (!existingTags.has(tag.name.toLowerCase())) {
        const res = insertTag.run(tag.name, tag.color ?? null);
        if (res.changes > 0) {
          tagsAdded++;
          existingTags.set(tag.name.toLowerCase(), Number(res.lastInsertRowid));
        }
      }
    }

    const existingCols = db.prepare(`SELECT id, name, parent_id FROM collections`).all() as Array<{
      id: number;
      name: string;
      parent_id: number | null;
    }>;
    const colKeyPaths = buildCollectionKeyPaths(existingCols);
    const keyPathToId = new Map<string, number>();
    for (const [id, kp] of colKeyPaths.entries()) {
      keyPathToId.set(kp, id);
    }

    const sortedCols = [...payload.collections].sort(
      (a, b) => a.keyPath.split('::').length - b.keyPath.split('::').length
    );
    const insertCol = db.prepare(`INSERT INTO collections (name, parent_id) VALUES (?, ?)`);
    for (const col of sortedCols) {
      if (keyPathToId.has(col.keyPath)) continue;
      const parentId =
        col.parentKeyPath && keyPathToId.has(col.parentKeyPath)
          ? keyPathToId.get(col.parentKeyPath)!
          : null;
      const res = insertCol.run(col.name, parentId);
      const newId = Number(res.lastInsertRowid);
      keyPathToId.set(col.keyPath, newId);
      collectionsAdded++;
    }

    const insertColFont = db.prepare(
      `INSERT OR IGNORE INTO collection_fonts (collection_id, font_id) VALUES (?, ?)`
    );
    for (const item of payload.collectionMemberships) {
      const colId = keyPathToId.get(item.collectionKeyPath);
      if (!colId) continue;
      for (const fontId of resolveFontIds(item)) {
        const res = insertColFont.run(colId, fontId);
        if (res.changes > 0) linksRestored++;
      }
    }

    const insertFontTag = db.prepare(
      `INSERT OR IGNORE INTO font_tags (font_id, tag_id) VALUES (?, ?)`
    );
    for (const item of payload.tagAssignments) {
      const tagId = existingTags.get(item.tagName.toLowerCase());
      if (!tagId) continue;
      for (const fontId of resolveFontIds(item)) {
        const res = insertFontTag.run(fontId, tagId);
        if (res.changes > 0) linksRestored++;
      }
    }

    const insertFav = db.prepare(`INSERT OR IGNORE INTO favorites (font_id) VALUES (?)`);
    for (const item of payload.favoriteFonts) {
      for (const fontId of resolveFontIds(item)) {
        const res = insertFav.run(fontId);
        if (res.changes > 0) linksRestored++;
      }
    }

    const insertGFav = db.prepare(`INSERT OR IGNORE INTO google_favorites (family) VALUES (?)`);
    for (const fam of payload.googleFavorites) {
      const res = insertGFav.run(fam);
      if (res.changes > 0) googleFavoritesRestored++;
    }

    const upsertLicense = db.prepare(`
      INSERT INTO font_licenses (
        font_family, license_type, seats_total, seats_used, expires_at, vendor, notes, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))
      ON CONFLICT(font_family) DO UPDATE SET
        license_type = excluded.license_type,
        seats_total = excluded.seats_total,
        seats_used = excluded.seats_used,
        expires_at = excluded.expires_at,
        vendor = excluded.vendor,
        notes = excluded.notes,
        updated_at = excluded.updated_at
      WHERE font_licenses.updated_at < excluded.updated_at
    `);
    for (const lic of payload.licenses) {
      const res = upsertLicense.run(
        lic.font_family,
        lic.license_type,
        lic.seats_total,
        lic.seats_used,
        lic.expires_at,
        lic.vendor,
        lic.notes,
        lic.updated_at ?? null
      );
      if (res.changes > 0) licensesRestored++;
    }
  });

  tx();

  return {
    collectionsAdded,
    tagsAdded,
    linksRestored,
    licensesRestored,
    googleFavoritesRestored,
  };
}

export function writeBackupToFile(db: Database.Database, filePath: string): LibraryBackupPayload {
  const payload = exportLibraryBackup(db);
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const json = JSON.stringify(payload, null, 2);
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, json, 'utf8');
  try {
    fs.renameSync(tmpPath, filePath);
  } catch {
    fs.writeFileSync(filePath, json, 'utf8');
    try {
      fs.unlinkSync(tmpPath);
    } catch {
      // ignore temp cleanup failure
    }
  }
  return payload;
}

export function readBackupFromFile(db: Database.Database, filePath: string): LibraryBackupSummary {
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(raw) as unknown;
  return importLibraryBackup(db, parsed);
}

/**
 * Merges any remote collections/tags/favorites/licenses from `syncFilePath` (e.g. Dropbox/OneDrive/Drive folder)
 * and writes back the unified local snapshot atomically.
 */
export function syncWithFile(db: Database.Database, filePath: string): LibraryBackupSummary {
  let summary: LibraryBackupSummary = {
    collectionsAdded: 0,
    tagsAdded: 0,
    linksRestored: 0,
    licensesRestored: 0,
    googleFavoritesRestored: 0,
  };

  if (fs.existsSync(filePath)) {
    try {
      summary = readBackupFromFile(db, filePath);
    } catch (err) {
      logWarn('Could not merge existing sync file before writing:', err);
    }
  }

  writeBackupToFile(db, filePath);
  return summary;
}
