import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import type { AppSettings, FontFilters } from '@shared/types';
import { getAppDataDir } from './paths';

let dbInstance: Database.Database | null = null;
let currentDbPath: string | null = null;

export function getDbPath(): string {
  if (process.env.FONTASTIC_DB_PATH) {
    return process.env.FONTASTIC_DB_PATH;
  }
  return path.join(getAppDataDir(), 'database.sqlite');
}

export function getDb(customPath?: string): Database.Database {
  const targetPath = customPath || getDbPath();
  if (dbInstance && currentDbPath === targetPath) {
    return dbInstance;
  }
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }

  if (targetPath !== ':memory:') {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new Database(targetPath);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('temp_store = MEMORY');
  db.pragma('cache_size = -16000');
  db.pragma('mmap_size = 67108864');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  dbInstance = db;
  currentDbPath = targetPath;
  return db;
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    currentDbPath = null;
  }
}

const MIGRATIONS: Array<(db: Database.Database) => void> = [
  // v1: Base schema
  (db) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS source_folders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        path TEXT NOT NULL UNIQUE,
        is_system INTEGER NOT NULL DEFAULT 0,
        read_only INTEGER NOT NULL DEFAULT 0,
        added_at TEXT NOT NULL DEFAULT (datetime('now')),
        last_scanned_at TEXT
      );

      CREATE TABLE IF NOT EXISTS fonts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source_folder_id INTEGER NOT NULL,
        file_path TEXT NOT NULL,
        file_name TEXT NOT NULL,
        face_index INTEGER NOT NULL DEFAULT 0,
        file_size INTEGER NOT NULL,
        mtime TEXT NOT NULL,
        content_hash TEXT NOT NULL,
        family TEXT NOT NULL,
        subfamily TEXT NOT NULL,
        full_name TEXT,
        postscript_name TEXT,
        weight INTEGER,
        width INTEGER,
        italic INTEGER NOT NULL DEFAULT 0,
        is_variable INTEGER NOT NULL DEFAULT 0,
        axes TEXT,
        glyph_count INTEGER,
        foundry TEXT,
        license TEXT,
        designer TEXT,
        copyright TEXT,
        version_str TEXT,
        features TEXT,
        languages TEXT,
        is_corrupt INTEGER NOT NULL DEFAULT 0,
        error_message TEXT,
        is_google_font INTEGER NOT NULL DEFAULT 0,
        google_family TEXT,
        installed_in_windows INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (source_folder_id) REFERENCES source_folders(id) ON DELETE CASCADE,
        UNIQUE (source_folder_id, file_path, face_index)
      );

      CREATE INDEX IF NOT EXISTS idx_fonts_family ON fonts(family);
      CREATE INDEX IF NOT EXISTS idx_fonts_hash ON fonts(content_hash);
      CREATE INDEX IF NOT EXISTS idx_fonts_corrupt ON fonts(is_corrupt);
      CREATE INDEX IF NOT EXISTS idx_fonts_folder ON fonts(source_folder_id);

      CREATE TABLE IF NOT EXISTS collections (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        parent_id INTEGER,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (parent_id) REFERENCES collections(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS collection_fonts (
        collection_id INTEGER NOT NULL,
        font_id INTEGER NOT NULL,
        added_at TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (collection_id, font_id),
        FOREIGN KEY (collection_id) REFERENCES collections(id) ON DELETE CASCADE,
        FOREIGN KEY (font_id) REFERENCES fonts(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS favorites (
        font_id INTEGER PRIMARY KEY,
        added_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (font_id) REFERENCES fonts(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS activation_state (
        font_id INTEGER PRIMARY KEY,
        cache_path TEXT,
        activated_at TEXT NOT NULL DEFAULT (datetime('now')),
        reactivate_on_launch INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (font_id) REFERENCES fonts(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS tags (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        color TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS font_tags (
        font_id INTEGER NOT NULL,
        tag_id INTEGER NOT NULL,
        added_at TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (font_id, tag_id),
        FOREIGN KEY (font_id) REFERENCES fonts(id) ON DELETE CASCADE,
        FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_font_tags_font ON font_tags(font_id);
      CREATE INDEX IF NOT EXISTS idx_font_tags_tag ON font_tags(tag_id);
    `);
  },
  // v2: Upgrade legacy pre-existing DBs from Kilo Code scaffold if needed
  (db) => {
    const columns = db.prepare(`PRAGMA table_info(fonts)`).all() as Array<{ name: string }>;
    const colNames = new Set(columns.map((c) => c.name));
    const fkRows = db.prepare(`PRAGMA foreign_key_list(fonts)`).all() as Array<{
      on_delete: string;
    }>;
    const needsRebuild =
      !colNames.has('face_index') || fkRows.some((fk) => fk.on_delete.toUpperCase() !== 'CASCADE');

    if (needsRebuild) {
      db.pragma('foreign_keys = OFF');
      db.exec(`
        CREATE TABLE fonts_v2 (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          source_folder_id INTEGER NOT NULL,
          file_path TEXT NOT NULL,
          file_name TEXT NOT NULL,
          face_index INTEGER NOT NULL DEFAULT 0,
          file_size INTEGER NOT NULL,
          mtime TEXT NOT NULL,
          content_hash TEXT NOT NULL,
          family TEXT NOT NULL,
          subfamily TEXT NOT NULL,
          full_name TEXT,
          postscript_name TEXT,
          weight INTEGER,
          width INTEGER,
          italic INTEGER NOT NULL DEFAULT 0,
          is_variable INTEGER NOT NULL DEFAULT 0,
          axes TEXT,
          glyph_count INTEGER,
          foundry TEXT,
          license TEXT,
          designer TEXT,
          copyright TEXT,
          version_str TEXT,
          features TEXT,
          languages TEXT,
          is_corrupt INTEGER NOT NULL DEFAULT 0,
          error_message TEXT,
          is_google_font INTEGER NOT NULL DEFAULT 0,
          google_family TEXT,
          installed_in_windows INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (source_folder_id) REFERENCES source_folders(id) ON DELETE CASCADE,
          UNIQUE (source_folder_id, file_path, face_index)
        );
        INSERT INTO fonts_v2 (
          id, source_folder_id, file_path, file_name, file_size, mtime, content_hash,
          family, subfamily, full_name, postscript_name, weight, width, italic,
          is_variable, axes, glyph_count, foundry, license, features, languages,
          is_corrupt, error_message, created_at, updated_at
        )
        SELECT
          id, source_folder_id, file_path, file_name, file_size, mtime, content_hash,
          family, subfamily, full_name, postscript_name, weight, width, italic,
          is_variable, axes, glyph_count, foundry, license, features, languages,
          is_corrupt, error_message, created_at, updated_at
        FROM fonts;
        DROP TABLE fonts;
        ALTER TABLE fonts_v2 RENAME TO fonts;
        CREATE INDEX IF NOT EXISTS idx_fonts_family ON fonts(family);
        CREATE INDEX IF NOT EXISTS idx_fonts_hash ON fonts(content_hash);
        CREATE INDEX IF NOT EXISTS idx_fonts_corrupt ON fonts(is_corrupt);
        CREATE INDEX IF NOT EXISTS idx_fonts_folder ON fonts(source_folder_id);
      `);
      db.pragma('foreign_keys = ON');
    }

    const actCols = db.prepare(`PRAGMA table_info(activation_state)`).all() as Array<{
      name: string;
    }>;
    if (!actCols.some((c) => c.name === 'cache_path')) {
      db.exec(`ALTER TABLE activation_state ADD COLUMN cache_path TEXT`);
    }
  },
  // v3: Settings & Google Fonts cache
  (db) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS google_fonts_cache (
        family TEXT PRIMARY KEY,
        category TEXT NOT NULL DEFAULT 'sans-serif',
        subsets TEXT NOT NULL DEFAULT '[]',
        variants TEXT NOT NULL DEFAULT '[]',
        axes TEXT NOT NULL DEFAULT '[]',
        designer TEXT NOT NULL DEFAULT '',
        license TEXT NOT NULL DEFAULT 'OFL',
        popularity INTEGER NOT NULL DEFAULT 9999,
        cached_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_fonts_weight ON fonts(weight);
      CREATE INDEX IF NOT EXISTS idx_fonts_variable ON fonts(is_variable);
      CREATE INDEX IF NOT EXISTS idx_fonts_italic ON fonts(italic);
    `);
  },
  // v4: Composite query & facet performance indexes
  (db) => {
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_fonts_corrupt_family
        ON fonts(is_corrupt, family COLLATE NOCASE, weight, subfamily COLLATE NOCASE);
      CREATE INDEX IF NOT EXISTS idx_fonts_corrupt_hash
        ON fonts(is_corrupt, content_hash);
      CREATE INDEX IF NOT EXISTS idx_fonts_subfamily ON fonts(subfamily);
      CREATE INDEX IF NOT EXISTS idx_fonts_foundry ON fonts(foundry);
    `);
  },
  // v5: Typographic category classification (Serif, Sans Serif, Monospace, Display, Handwriting, Symbol)
  (db) => {
    const cols = db.prepare(`PRAGMA table_info(fonts)`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === 'category')) {
      db.exec(`ALTER TABLE fonts ADD COLUMN category TEXT`);
    }
    db.exec(`CREATE INDEX IF NOT EXISTS idx_fonts_category ON fonts(category)`);
  },
  // v6: Lightweight Google Font family favorites (without downloading font files)
  (db) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS google_favorites (
        family TEXT PRIMARY KEY,
        added_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
    db.exec(`
      INSERT OR IGNORE INTO google_favorites (family)
      SELECT DISTINCT COALESCE(f.google_family, f.family)
      FROM favorites fav
      INNER JOIN fonts f ON f.id = fav.font_id
      WHERE f.is_google_font = 1;
    `);
  },
  // v7: SuperSearch OpenType metrics + local Font License & Seat tracker
  (db) => {
    const cols = db.prepare(`PRAGMA table_info(fonts)`).all() as Array<{ name: string }>;
    const colNames = new Set(cols.map((c) => c.name));
    if (!colNames.has('x_height_ratio')) {
      db.exec(`ALTER TABLE fonts ADD COLUMN x_height_ratio REAL`);
    }
    if (!colNames.has('cap_height_ratio')) {
      db.exec(`ALTER TABLE fonts ADD COLUMN cap_height_ratio REAL`);
    }
    if (!colNames.has('contrast_level')) {
      db.exec(`ALTER TABLE fonts ADD COLUMN contrast_level TEXT`);
    }
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_fonts_contrast ON fonts(contrast_level);
      CREATE INDEX IF NOT EXISTS idx_fonts_xheight ON fonts(x_height_ratio);
      CREATE INDEX IF NOT EXISTS idx_fonts_capheight ON fonts(cap_height_ratio);

      CREATE TABLE IF NOT EXISTS font_licenses (
        font_family TEXT PRIMARY KEY,
        license_type TEXT NOT NULL DEFAULT 'Commercial',
        seats_total INTEGER,
        seats_used INTEGER,
        expires_at TEXT,
        vendor TEXT,
        notes TEXT,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
  },
];

export function runMigrations(customPath?: string): number {
  const db = getDb(customPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  const row = db.prepare(`SELECT MAX(version) AS v FROM schema_migrations`).get() as {
    v: number | null;
  };
  let current = row?.v || 0;

  // Handle legacy DBs that had 13 individual SQL-string migrations in schema_migrations
  if (current > MIGRATIONS.length) {
    const txReset = db.transaction(() => {
      db.exec(`DELETE FROM schema_migrations`);
      db.prepare(`INSERT INTO schema_migrations (version) VALUES (1)`).run();
    });
    txReset();
    current = 1;
  }

  for (let i = current + 1; i <= MIGRATIONS.length; i++) {
    const migrate = MIGRATIONS[i - 1];
    const tx = db.transaction(() => {
      migrate(db);
      db.prepare(`INSERT INTO schema_migrations (version) VALUES (?)`).run(i);
    });
    tx();
  }

  const finalRow = db.prepare(`SELECT MAX(version) AS v FROM schema_migrations`).get() as {
    v: number | null;
  };
  return finalRow?.v || 0;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  reactivateOnLaunch: true,
  loadActiveFontsOnSystemStartup: true,
  deactivateOnQuit: false,
  onboardingCompleted: false,
  checkUpdatesOnStartup: false,
  showVariantsSeparately: false,
  keepGoogleFontsCachedAfterDeactivate: false,
  minimizeToTray: false,
  syncFilePath: '',
  autoSyncCollections: false,
};

export function getSettings(db: Database.Database): AppSettings {
  const rows = db.prepare(`SELECT key, value FROM settings`).all() as Array<{
    key: string;
    value: string;
  }>;
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    theme: (map.get('theme') as AppSettings['theme']) || DEFAULT_SETTINGS.theme,
    reactivateOnLaunch: map.has('reactivateOnLaunch')
      ? map.get('reactivateOnLaunch') === 'true'
      : DEFAULT_SETTINGS.reactivateOnLaunch,
    loadActiveFontsOnSystemStartup: map.has('loadActiveFontsOnSystemStartup')
      ? map.get('loadActiveFontsOnSystemStartup') === 'true'
      : DEFAULT_SETTINGS.loadActiveFontsOnSystemStartup,
    deactivateOnQuit: map.has('deactivateOnQuit')
      ? map.get('deactivateOnQuit') === 'true'
      : DEFAULT_SETTINGS.deactivateOnQuit,
    onboardingCompleted: map.has('onboardingCompleted')
      ? map.get('onboardingCompleted') === 'true'
      : DEFAULT_SETTINGS.onboardingCompleted,
    checkUpdatesOnStartup: map.has('checkUpdatesOnStartup')
      ? map.get('checkUpdatesOnStartup') === 'true'
      : DEFAULT_SETTINGS.checkUpdatesOnStartup,
    showVariantsSeparately: map.has('showVariantsSeparately')
      ? map.get('showVariantsSeparately') === 'true'
      : DEFAULT_SETTINGS.showVariantsSeparately,
    keepGoogleFontsCachedAfterDeactivate: map.has('keepGoogleFontsCachedAfterDeactivate')
      ? map.get('keepGoogleFontsCachedAfterDeactivate') === 'true'
      : DEFAULT_SETTINGS.keepGoogleFontsCachedAfterDeactivate,
    minimizeToTray: map.has('minimizeToTray')
      ? map.get('minimizeToTray') === 'true'
      : DEFAULT_SETTINGS.minimizeToTray,
    syncFilePath: map.get('syncFilePath') ?? DEFAULT_SETTINGS.syncFilePath,
    autoSyncCollections: map.has('autoSyncCollections')
      ? map.get('autoSyncCollections') === 'true'
      : DEFAULT_SETTINGS.autoSyncCollections,
  };
}

export function updateSettings(db: Database.Database, partial: Partial<AppSettings>): AppSettings {
  const upsert = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);
  const tx = db.transaction(() => {
    for (const [k, v] of Object.entries(partial)) {
      if (v !== undefined) {
        upsert.run(k, String(v));
      }
    }
  });
  tx();
  return getSettings(db);
}

export function buildFontQuery(
  filters: Partial<FontFilters> = {},
  options: { countOnly?: boolean } = {}
): { sql: string; params: unknown[] } {
  const joins: string[] = [];
  const conditions: string[] = [
    'f.is_corrupt = 0',
    '(f.is_google_font = 0 OR EXISTS (SELECT 1 FROM activation_state act_g WHERE act_g.font_id = f.id))',
  ];
  const params: unknown[] = [];

  if (filters.collectionId != null) {
    joins.push('INNER JOIN collection_fonts cf ON cf.font_id = f.id');
    conditions.push('cf.collection_id = ?');
    params.push(filters.collectionId);
  }
  const effectiveTagIds =
    Array.isArray(filters.tagIds) && filters.tagIds.length > 0
      ? filters.tagIds
      : filters.tagId != null
        ? [filters.tagId]
        : [];
  if (effectiveTagIds.length === 1) {
    joins.push('INNER JOIN font_tags ft ON ft.font_id = f.id');
    conditions.push('ft.tag_id = ?');
    params.push(effectiveTagIds[0]);
  } else if (effectiveTagIds.length > 1) {
    const placeholders = effectiveTagIds.map(() => '?').join(', ');
    if (filters.tagMatchMode === 'all') {
      conditions.push(
        `f.id IN (SELECT font_id FROM font_tags WHERE tag_id IN (${placeholders}) GROUP BY font_id HAVING COUNT(DISTINCT tag_id) = ?)`
      );
      params.push(...effectiveTagIds, effectiveTagIds.length);
    } else {
      joins.push('INNER JOIN font_tags ft ON ft.font_id = f.id');
      conditions.push(`ft.tag_id IN (${placeholders})`);
      params.push(...effectiveTagIds);
    }
  }
  if (filters.licenseFilter) {
    joins.push(
      'INNER JOIN font_licenses fl ON fl.font_family = COALESCE(f.google_family, f.family)'
    );
    if (filters.licenseFilter === 'expiring') {
      conditions.push(
        `fl.expires_at IS NOT NULL AND fl.expires_at != '' AND date(fl.expires_at) <= date('now', '+30 days')`
      );
    } else if (filters.licenseFilter === 'over-limit') {
      conditions.push(
        `fl.seats_total IS NOT NULL AND fl.seats_used IS NOT NULL AND fl.seats_used > fl.seats_total`
      );
    }
  }
  if (filters.xHeight === 'low') {
    conditions.push('f.x_height_ratio IS NOT NULL AND f.x_height_ratio < 0.45');
  } else if (filters.xHeight === 'medium') {
    conditions.push(
      'f.x_height_ratio IS NOT NULL AND f.x_height_ratio >= 0.45 AND f.x_height_ratio <= 0.53'
    );
  } else if (filters.xHeight === 'tall') {
    conditions.push('f.x_height_ratio IS NOT NULL AND f.x_height_ratio > 0.53');
  }
  if (filters.capHeight === 'short') {
    conditions.push('f.cap_height_ratio IS NOT NULL AND f.cap_height_ratio < 0.68');
  } else if (filters.capHeight === 'standard') {
    conditions.push(
      'f.cap_height_ratio IS NOT NULL AND f.cap_height_ratio >= 0.68 AND f.cap_height_ratio <= 0.74'
    );
  } else if (filters.capHeight === 'tall') {
    conditions.push('f.cap_height_ratio IS NOT NULL AND f.cap_height_ratio > 0.74');
  }
  if (filters.contrast) {
    conditions.push('f.contrast_level = ?');
    params.push(filters.contrast);
  }
  if (filters.favoritesOnly) {
    joins.push('INNER JOIN favorites fav ON fav.font_id = f.id');
  }
  if (filters.activatedOnly) {
    joins.push('INNER JOIN activation_state act ON act.font_id = f.id');
  }
  if (filters.duplicatesOnly) {
    conditions.push(
      'f.content_hash IN (SELECT content_hash FROM fonts WHERE is_corrupt = 0 GROUP BY content_hash HAVING COUNT(*) > 1)'
    );
  }
  if (filters.folderId != null) {
    conditions.push('f.source_folder_id = ?');
    params.push(filters.folderId);
  }
  if (filters.search && filters.search.trim() !== '') {
    const term = `%${filters.search.trim()}%`;
    conditions.push(
      '(f.family LIKE ? OR f.subfamily LIKE ? OR f.full_name LIKE ? OR f.postscript_name LIKE ? OR f.foundry LIKE ?)'
    );
    params.push(term, term, term, term, term);
  }
  if (filters.style && filters.style !== '') {
    conditions.push('f.subfamily LIKE ?');
    params.push(`%${filters.style}%`);
  }
  if (filters.category && filters.category !== '') {
    conditions.push('f.category = ?');
    params.push(filters.category);
  }
  if (filters.weight != null) {
    conditions.push('f.weight = ?');
    params.push(filters.weight);
  }
  if (filters.width != null) {
    conditions.push('f.width = ?');
    params.push(filters.width);
  }
  if (filters.italic !== null && filters.italic !== undefined) {
    conditions.push('f.italic = ?');
    params.push(filters.italic ? 1 : 0);
  }
  if (filters.variable !== null && filters.variable !== undefined) {
    conditions.push('f.is_variable = ?');
    params.push(filters.variable ? 1 : 0);
  }
  if (filters.language && filters.language !== '') {
    conditions.push('f.languages LIKE ?');
    params.push(`%${filters.language}%`);
  }
  if (filters.foundry && filters.foundry !== '') {
    conditions.push('f.foundry LIKE ?');
    params.push(`%${filters.foundry}%`);
  }

  const useDistinct = joins.length > 0;
  const selectClause = options.countOnly
    ? useDistinct
      ? 'SELECT COUNT(DISTINCT f.id) AS count'
      : 'SELECT COUNT(*) AS count'
    : useDistinct
      ? 'SELECT DISTINCT f.*'
      : 'SELECT f.*';

  let sql = `${selectClause} FROM fonts f ${joins.join(' ')} WHERE ${conditions.join(' AND ')}`;

  if (!options.countOnly) {
    sql += ' ORDER BY f.family COLLATE NOCASE, f.weight, f.subfamily COLLATE NOCASE';
    const limit = filters.limit && filters.limit > 0 ? filters.limit : 50000;
    const offset = filters.offset && filters.offset >= 0 ? filters.offset : 0;
    sql += ' LIMIT ? OFFSET ?';
    params.push(limit, offset);
  }

  return { sql, params };
}

/** Shared prepared statement for inserting/updating scanned local font faces with OpenType metrics. */
export function prepareUpsertFontStatement(db: Database.Database): Database.Statement {
  return db.prepare(`
    INSERT INTO fonts (
      source_folder_id, file_path, file_name, face_index, file_size, mtime, content_hash,
      family, subfamily, full_name, postscript_name, weight, width, italic,
      is_variable, axes, glyph_count, foundry, license, designer, copyright, version_str,
      features, languages, category, x_height_ratio, cap_height_ratio, contrast_level,
      is_corrupt, error_message, updated_at
    ) VALUES (
      @source_folder_id, @file_path, @file_name, @face_index, @file_size, @mtime, @content_hash,
      @family, @subfamily, @full_name, @postscript_name, @weight, @width, @italic,
      @is_variable, @axes, @glyph_count, @foundry, @license, @designer, @copyright, @version_str,
      @features, @languages, @category, @x_height_ratio, @cap_height_ratio, @contrast_level,
      @is_corrupt, @error_message, datetime('now')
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
      x_height_ratio = excluded.x_height_ratio,
      cap_height_ratio = excluded.cap_height_ratio,
      contrast_level = excluded.contrast_level,
      is_corrupt = excluded.is_corrupt,
      error_message = excluded.error_message,
      updated_at = datetime('now')
  `);
}
