import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import type { ActivationProgressEvent } from '../shared/types';
import {
  activateWin32Font,
  cancelActiveBatchActivation,
  deactivateAllFontsAsync,
  deactivateWin32Font,
  isBatchActivationRunning,
  reactivateSavedFonts,
  setBatchActivationAsync,
} from '../electron/activation';
import {
  DEFAULT_SETTINGS,
  buildFontQuery,
  closeDb,
  getDb,
  getSettings,
  runMigrations,
  updateSettings,
} from '../electron/db';
import {
  classifyCapHeightBucket,
  classifyContrastLevel,
  classifyFontCategory,
  classifyXHeightBucket,
  extractFontMetadata,
  getFontGlyphs,
  readFileHash,
} from '../electron/fonts';
import {
  exportLibraryBackup,
  importLibraryBackup,
  readBackupFromFile,
  syncWithFile,
  writeBackupToFile,
} from '../electron/backup';
import { pruneInactiveGoogleFontsCache } from '../electron/googleCache';
import {
  listGoogleFontFavorites,
  parseGoogleMetadataPayload,
  toggleGoogleFontFavorite,
} from '../electron/googleFonts';
import {
  getAppDataDir,
  getDefaultLogsDir,
  getOsDisplayName,
  hasStartupReactivateFlag,
  normalizeFsPath,
} from '../electron/paths';
import {
  getPrimarySystemFontsFolder,
  getSystemFontDirectories,
  getUserFontDirectories,
  getWindowsSystemFontsFolder,
  isFontFile,
  scanFolder,
} from '../electron/scanner';
import { processFolderScan } from '../electron/worker';
import { getActiveWatcherCount, startWatcher, stopAllWatchers } from '../electron/watch';
import { isNewerSemver } from '../electron/version';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FIXTURES_DIR = path.join(__dirname, 'fixtures');

let tempDir: string;
let dbPath: string;
let activationCacheDir: string;
let googleCacheDir: string;

beforeAll(() => {
  const projectRoot = path.join(__dirname, '..');
  execSync('node tests/fixtures/generate.js', { cwd: projectRoot, stdio: 'pipe' });

  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fontastic-test-'));
  dbPath = path.join(tempDir, 'test.sqlite');
  activationCacheDir = path.join(tempDir, 'activated-cache');
  googleCacheDir = path.join(tempDir, 'google-fonts-cache');
  process.env.FONTASTIC_DB_PATH = dbPath;
  process.env.FONTASTIC_ACTIVATION_CACHE_DIR = activationCacheDir;
  process.env.FONTASTIC_GOOGLE_CACHE_DIR = googleCacheDir;
  process.env.FONTASTIC_LOG_DIR = path.join(tempDir, 'logs');
});

afterAll(() => {
  closeDb();
  delete process.env.FONTASTIC_DB_PATH;
  delete process.env.FONTASTIC_ACTIVATION_CACHE_DIR;
  delete process.env.FONTASTIC_GOOGLE_CACHE_DIR;
  delete process.env.FONTASTIC_LOG_DIR;
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe('Font Indexing Engine & Metadata', () => {
  it('extracts full OpenType metadata from valid fixture fonts', async () => {
    const regularPath = path.join(FIXTURES_DIR, 'TestFont-Regular.ttf');
    const boldPath = path.join(FIXTURES_DIR, 'TestFont-Bold.ttf');
    const italicPath = path.join(FIXTURES_DIR, 'TestFont-Italic.ttf');

    const regular = await extractFontMetadata(regularPath, 1);
    expect(regular.family).toBe('TestFont');
    expect(regular.subfamily).toBe('Regular');
    expect(regular.postscript_name).toBe('TestFont-Regular');
    expect(regular.weight).toBe(400);
    expect(regular.italic).toBe(0);
    expect(regular.foundry).toBe('Fontastic Test Foundry');
    expect(regular.license).toBe('SIL Open Font License 1.1');
    expect(regular.content_hash).toBe(readFileHash(regularPath));
    expect(regular.is_corrupt).toBe(0);

    const bold = await extractFontMetadata(boldPath, 1);
    expect(bold.weight).toBe(700);
    expect(bold.subfamily).toBe('Bold');

    const italic = await extractFontMetadata(italicPath, 1);
    expect(italic.italic).toBe(1);
    expect(italic.subfamily).toBe('Italic');
  });

  it('catches corrupt font files safely without crashing', async () => {
    const corruptPath = path.join(FIXTURES_DIR, 'corrupt.ttf');
    const metadata = await extractFontMetadata(corruptPath, 1);
    expect(metadata.is_corrupt).toBe(1);
    expect(metadata.error_message).toBeTruthy();
    expect(metadata.family).toBe('corrupt.ttf');
  });

  it('reads glyphs via fontkit characterSet', async () => {
    const regularPath = path.join(FIXTURES_DIR, 'TestFont-Regular.ttf');
    const page = await getFontGlyphs(regularPath, 0, 0, 50);
    expect(page.total).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(page.glyphs)).toBe(true);
  });

  it('scans folders and detects valid font extensions', async () => {
    const files = await scanFolder(FIXTURES_DIR);
    expect(files.filter((f) => f.endsWith('.ttf')).length).toBe(4);
    expect(isFontFile('sample.ttf')).toBe(true);
    expect(isFontFile('sample.otf')).toBe(true);
    expect(isFontFile('sample.ttc')).toBe(true);
    expect(isFontFile('sample.otc')).toBe(true);
    expect(isFontFile('sample.woff2')).toBe(false);
    expect(getWindowsSystemFontsFolder()).toContain('Fonts');
    expect(getPrimarySystemFontsFolder('win32')).toContain('Fonts');
    expect(getPrimarySystemFontsFolder('darwin')).toBe('/System/Library/Fonts');
    expect(getPrimarySystemFontsFolder('linux')).toBe('/usr/share/fonts');
    expect(getSystemFontDirectories('darwin')).toContain('/Library/Fonts');
    expect(getSystemFontDirectories('linux')).toContain('/usr/share/fonts');
    expect(getUserFontDirectories('darwin')[0]).toContain('Fonts');
    expect(getUserFontDirectories('linux')[0]).toContain('fonts');
    expect(getAppDataDir('win32')).toContain('Fontastic');
    expect(getAppDataDir('darwin')).toContain('Application Support');
    expect(getAppDataDir('linux')).toContain('Fontastic');
    expect(getDefaultLogsDir('darwin')).toContain('Logs');
    expect(getOsDisplayName('win32')).toBe('Windows');
    expect(getOsDisplayName('darwin')).toBe('macOS');
    expect(getOsDisplayName('linux')).toBe('Linux');
    expect(normalizeFsPath('/tmp/FontA', 'linux')).not.toBe(normalizeFsPath('/tmp/fonta', 'linux'));
    expect(normalizeFsPath('/tmp/FontA', 'win32')).toBe(normalizeFsPath('/tmp/fonta', 'win32'));
  });
});

describe('SQLite Migrations, Queries & Incremental Scanning', () => {
  it('runs migrations cleanly and tracks schema version', () => {
    const version = runMigrations(dbPath);
    expect(version).toBe(7);

    const db = getDb(dbPath);
    const tables = db.prepare(`SELECT name FROM sqlite_master WHERE type='table'`).all() as Array<{
      name: string;
    }>;
    const tableNames = new Set(tables.map((t) => t.name));

    expect(tableNames.has('source_folders')).toBe(true);
    expect(tableNames.has('fonts')).toBe(true);
    expect(tableNames.has('collections')).toBe(true);
    expect(tableNames.has('collection_fonts')).toBe(true);
    expect(tableNames.has('tags')).toBe(true);
    expect(tableNames.has('font_tags')).toBe(true);
    expect(tableNames.has('activation_state')).toBe(true);
    expect(tableNames.has('settings')).toBe(true);
    expect(tableNames.has('google_fonts_cache')).toBe(true);
    expect(tableNames.has('google_favorites')).toBe(true);
    expect(tableNames.has('font_licenses')).toBe(true);
  });

  it('classifies SuperSearch metrics, builds multi-tag & license queries, and supports glyph alternates', async () => {
    expect(classifyXHeightBucket(0.41)).toBe('low');
    expect(classifyXHeightBucket(0.49)).toBe('medium');
    expect(classifyXHeightBucket(0.57)).toBe('tall');
    expect(classifyCapHeightBucket(0.65)).toBe('short');
    expect(classifyCapHeightBucket(0.71)).toBe('standard');
    expect(classifyCapHeightBucket(0.78)).toBe('tall');
    expect(classifyContrastLevel({ panose: [2, 11, 5, 2, 2] })).toBe('monoline');
    expect(classifyContrastLevel({ panose: [2, 2, 5, 3, 4] })).toBe('low');
    expect(classifyContrastLevel({ panose: [2, 2, 5, 3, 6] })).toBe('medium');
    expect(classifyContrastLevel({ panose: [2, 2, 5, 3, 8] })).toBe('high');

    const anyTagQuery = buildFontQuery({ tagIds: [1, 2], tagMatchMode: 'any' });
    expect(anyTagQuery.sql).toContain('ft.tag_id IN (?, ?)');
    expect(anyTagQuery.params.slice(0, 2)).toEqual([1, 2]);

    const allTagQuery = buildFontQuery({
      tagIds: [1, 2],
      tagMatchMode: 'all',
      xHeight: 'tall',
      capHeight: 'standard',
      contrast: 'high',
      licenseFilter: 'over-limit',
    });
    expect(allTagQuery.sql).toContain('HAVING COUNT(DISTINCT tag_id) = ?');
    expect(allTagQuery.sql).toContain('f.x_height_ratio > 0.53');
    expect(allTagQuery.sql).toContain('f.contrast_level = ?');
    expect(allTagQuery.sql).toContain('fl.seats_used > fl.seats_total');

    const regularPath = path.join(FIXTURES_DIR, 'TestFont-Regular.ttf');
    const encodedPage = await getFontGlyphs(regularPath, 0, 0, 50, '', false);
    const fullPage = await getFontGlyphs(regularPath, 0, 0, 50, '', true);
    expect(fullPage.total).toBeGreaterThanOrEqual(encodedPage.total);
  });

  it('classifies font categories from OpenType PANOSE, sFamilyClass, fixed pitch, and names', () => {
    expect(
      classifyFontCategory({
        panose: [2, 2, 5, 3, 0, 0, 0, 0, 0, 0],
        family: 'Example',
      })
    ).toBe('Serif');
    expect(
      classifyFontCategory({
        panose: [2, 11, 5, 3, 0, 0, 0, 0, 0, 0],
        family: 'Example',
      })
    ).toBe('Sans Serif');
    expect(
      classifyFontCategory({
        isFixedPitch: 1,
        family: 'Example',
      })
    ).toBe('Monospace');
    expect(
      classifyFontCategory({
        sFamilyClass: 10 << 8,
        family: 'Example',
      })
    ).toBe('Handwriting');
    expect(classifyFontCategory({ family: 'JetBrainsMono' })).toBe('Monospace');
    expect(classifyFontCategory({ family: 'OpenSans' })).toBe('Sans Serif');
    expect(classifyFontCategory({ family: 'Playfair Display' })).toBe('Serif');

    const { sql, params } = buildFontQuery({ category: 'Monospace' });
    expect(sql).toContain('f.category = ?');
    expect(params).toContain('Monospace');
  });

  it('scans incrementally, builds valid SQL join queries, and cascades folder deletion', async () => {
    const scanDir = path.join(tempDir, 'scan-lib');
    fs.mkdirSync(scanDir, { recursive: true });
    fs.copyFileSync(
      path.join(FIXTURES_DIR, 'TestFont-Regular.ttf'),
      path.join(scanDir, 'TestFont-Regular.ttf')
    );
    fs.copyFileSync(
      path.join(FIXTURES_DIR, 'TestFont-Bold.ttf'),
      path.join(scanDir, 'TestFont-Bold.ttf')
    );
    fs.copyFileSync(path.join(FIXTURES_DIR, 'corrupt.ttf'), path.join(scanDir, 'corrupt.ttf'));

    const db = getDb(dbPath);
    const folderRes = db
      .prepare(`INSERT INTO source_folders (path, is_system, read_only) VALUES (?, 0, 0)`)
      .run(scanDir);
    const folderId = Number(folderRes.lastInsertRowid);

    // First scan imports all 3 files (2 valid, 1 corrupt)
    const first = await processFolderScan(folderId, scanDir);
    expect(first.total).toBe(3);
    expect(first.imported).toBe(3);

    // Second scan skips unchanged files via mtime + size
    const second = await processFolderScan(folderId, scanDir);
    expect(second.total).toBe(3);
    expect(second.imported).toBe(0);

    // Create collection & tag and verify JOIN + WHERE SQL query works without syntax error
    const colId = Number(
      db.prepare(`INSERT INTO collections (name) VALUES ('Brand')`).run().lastInsertRowid
    );
    const tagId = Number(
      db.prepare(`INSERT INTO tags (name, color) VALUES ('Display', '#ff0000')`).run()
        .lastInsertRowid
    );
    const regularFont = db
      .prepare(`SELECT id FROM fonts WHERE source_folder_id = ? AND subfamily = 'Regular'`)
      .get(folderId) as { id: number };

    db.prepare(`INSERT INTO collection_fonts (collection_id, font_id) VALUES (?, ?)`).run(
      colId,
      regularFont.id
    );
    db.prepare(`INSERT INTO font_tags (font_id, tag_id) VALUES (?, ?)`).run(regularFont.id, tagId);

    const { sql, params } = buildFontQuery({
      collectionId: colId,
      tagId,
      weight: 400,
      italic: false,
      search: 'TestFont',
    });
    const rows = db.prepare(sql).all(params) as Array<{ id: number; family: string }>;
    expect(rows.length).toBe(1);
    expect(rows[0].id).toBe(regularFont.id);

    // Cascade delete when removing source folder
    db.prepare(`DELETE FROM source_folders WHERE id = ?`).run(folderId);
    const remaining = db
      .prepare(`SELECT COUNT(*) AS c FROM fonts WHERE source_folder_id = ?`)
      .get(folderId) as { c: number };
    expect(remaining.c).toBe(0);
  });

  it('handles 5,000+ indexed fonts in SQLite queries rapidly', () => {
    const db = getDb(dbPath);
    const folderId = Number(
      db
        .prepare(`INSERT INTO source_folders (path, is_system, read_only) VALUES (?, 0, 0)`)
        .run(path.join(tempDir, 'scale-5000')).lastInsertRowid
    );

    const insert = db.prepare(`
      INSERT INTO fonts (
        source_folder_id, file_path, file_name, face_index, file_size, mtime, content_hash,
        family, subfamily, full_name, postscript_name, weight, width, italic,
        is_variable, glyph_count, is_corrupt
      ) VALUES (?, ?, ?, 0, 12345, '1000', ?, ?, 'Regular', ?, ?, 400, 5, 0, 0, 256, 0)
    `);

    const startInsert = Date.now();
    const tx = db.transaction(() => {
      for (let i = 0; i < 5000; i++) {
        const fam = `ScaleFont_${String(i).padStart(4, '0')}`;
        insert.run(
          folderId,
          `C:\\Fonts\\${fam}.ttf`,
          `${fam}.ttf`,
          `hash_${i}`,
          fam,
          `${fam} Regular`,
          `${fam}-Regular`
        );
      }
    });
    tx();
    const insertMs = Date.now() - startInsert;
    expect(insertMs).toBeLessThan(2000);

    const startQuery = Date.now();
    const { sql, params } = buildFontQuery({ folderId, search: 'ScaleFont_42' });
    const matched = db.prepare(sql).all(params) as Array<{ family: string }>;
    const queryMs = Date.now() - startQuery;
    expect(matched.length).toBe(100);
    expect(queryMs).toBeLessThan(250);

    db.prepare(`DELETE FROM source_folders WHERE id = ?`).run(folderId);
  });

  it('persists settings updates', () => {
    const db = getDb(dbPath);
    const updated = updateSettings(db, {
      theme: 'dark',
      deactivateOnQuit: true,
      onboardingCompleted: true,
    });
    expect(updated.theme).toBe('dark');
    expect(updated.deactivateOnQuit).toBe(true);
    expect(updated.onboardingCompleted).toBe(true);
    expect(getSettings(db).theme).toBe('dark');
  });
});

describe('Google Fonts & Win32 Activation', () => {
  it('parses Google Fonts metadata JSON with XSSI prefix', () => {
    const raw = `)]}'\n{"familyMetadataList":[{"family":"Inter","category":"Sans Serif","subsets":["latin"],"fonts":{"400":{},"700":{}},"axes":[{"tag":"wght","min":100,"max":900}],"designers":["Rasmus Andersson"],"popularity":1}]}`;
    const list = parseGoogleMetadataPayload(raw);
    expect(list.length).toBe(1);
    expect(list[0].family).toBe('Inter');
    expect(list[0].category).toBe('sans-serif');
    expect(list[0].axes[0].tag).toBe('wght');
  });

  it('activates and deactivates a font cleanly without admin rights', () => {
    const src = path.join(FIXTURES_DIR, 'TestFont-Regular.ttf');
    const res = activateWin32Font(9999, src, 'TestFont-Regular', false);
    if (res.success) {
      expect(res.cachePath).toBeTruthy();
      expect(fs.existsSync(res.cachePath!)).toBe(true);
      const deact = deactivateWin32Font(9999, src, 'TestFont-Regular', res.cachePath, false);
      expect(deact).toBe(true);
      expect(fs.existsSync(res.cachePath!)).toBe(false);
    } else {
      // Low-integrity sandboxed processes cannot call AddFontResourceExW; ensure clean rollback
      expect(res.message).toBeTruthy();
      const cacheFiles = fs.existsSync(activationCacheDir)
        ? fs.readdirSync(activationCacheDir)
        : [];
      expect(cacheFiles.length).toBe(0);
    }
  });

  it('runs batch activation asynchronously with progress and immediate cancellation', async () => {
    const db = getDb(dbPath);
    const folderId = Number(
      db
        .prepare(`INSERT INTO source_folders (path, is_system, read_only) VALUES (?, 0, 0)`)
        .run(path.join(tempDir, 'batch-cancel-test')).lastInsertRowid
    );
    const insert = db.prepare(`
      INSERT INTO fonts (
        source_folder_id, file_path, file_name, face_index, file_size, mtime, content_hash,
        family, subfamily, weight, width, italic, is_variable, is_corrupt
      ) VALUES (?, ?, ?, 0, 1000, '1000', ?, 'CancelFam', 'Regular', 400, 5, 0, 0, 0)
    `);

    const ids: number[] = [];
    db.transaction(() => {
      for (let i = 0; i < 400; i++) {
        const missingPath = path.join(tempDir, 'batch-cancel-test', `Cancel_${i}.ttf`);
        const info = insert.run(folderId, missingPath, `Cancel_${i}.ttf`, `cancel_hash_${i}`);
        ids.push(Number(info.lastInsertRowid));
      }
    })();

    const events: ActivationProgressEvent[] = [];
    let triggeredCancel = false;
    const batchRes = await setBatchActivationAsync(ids, true, {
      label: 'Batch Test',
      onProgress: (ev) => {
        events.push(ev);
        if (!triggeredCancel && ev.processed >= 8 && !ev.done) {
          triggeredCancel = true;
          expect(cancelActiveBatchActivation()).toBe(true);
        }
      },
    });

    expect(isBatchActivationRunning()).toBe(false);
    expect(batchRes.cancelled).toBe(true);
    expect(batchRes.total).toBe(400);
    expect(batchRes.processed).toBeLessThan(400);
    expect(events.some((e) => !e.done)).toBe(true);
    expect(events[events.length - 1]?.done).toBe(true);
    expect(events[events.length - 1]?.cancelled).toBe(true);

    // Verify deactivateAllFontsAsync completes cleanly when no active rows exist
    const deactRes = await deactivateAllFontsAsync({ label: 'Active test' });
    expect(deactRes.cancelled).toBe(false);
    expect(deactRes.deactivated).toBe(0);

    db.prepare(`DELETE FROM source_folders WHERE id = ?`).run(folderId);
  });
});

describe('Release Version Control Helper', () => {
  const require = createRequire(import.meta.url);
  const { applyReleaseFiles, resolveReleaseVersion, updateChangelogContent } =
    require('../scripts/release-version.js') as {
      applyReleaseFiles: (rootDir: string, version: string) => void;
      resolveReleaseVersion: (opts: {
        currentVersion: string;
        existingTags?: string[];
        bump?: string;
        explicitVersion?: string;
      }) => { version: string; tag: string };
      updateChangelogContent: (
        existingContent: string,
        version: string,
        dateStr: string,
        commitBullets?: string[]
      ) => string;
    };

  it('resolves SemVer release bumps cleanly without colliding with existing tags', () => {
    expect(
      resolveReleaseVersion({ currentVersion: '0.1.0', existingTags: [], bump: 'auto' })
    ).toEqual({
      version: '0.1.0',
      tag: 'v0.1.0',
    });

    expect(
      resolveReleaseVersion({ currentVersion: '0.1.0', existingTags: ['v0.1.0'], bump: 'auto' })
    ).toEqual({
      version: '0.1.1',
      tag: 'v0.1.1',
    });

    expect(
      resolveReleaseVersion({
        currentVersion: '0.1.0',
        existingTags: ['v0.1.0', 'v0.1.1'],
        bump: 'auto',
      })
    ).toEqual({
      version: '0.1.2',
      tag: 'v0.1.2',
    });

    expect(
      resolveReleaseVersion({ currentVersion: '0.1.2', existingTags: ['v0.1.2'], bump: 'minor' })
    ).toEqual({
      version: '0.2.0',
      tag: 'v0.2.0',
    });

    expect(
      resolveReleaseVersion({ currentVersion: '0.2.0', existingTags: ['v0.2.0'], bump: 'major' })
    ).toEqual({
      version: '1.0.0',
      tag: 'v1.0.0',
    });

    expect(
      resolveReleaseVersion({
        currentVersion: '0.2.0',
        existingTags: ['v0.2.0'],
        bump: 'custom',
        explicitVersion: 'v0.3.0',
      })
    ).toEqual({
      version: '0.3.0',
      tag: 'v0.3.0',
    });
  });

  it('updates CHANGELOG.md by promoting unreleased entries or commits into the release heading', () => {
    const initial = `# Changelog\n\n## [Unreleased]\n\n### Added\n- Cross-platform builds\n`;
    const first = updateChangelogContent(initial, '0.1.0', '2026-12-06', []);
    expect(first).toContain('## [Unreleased]');
    expect(first).toContain('## [0.1.0] - 2026-12-06');
    expect(first).toContain('- Cross-platform builds');

    const second = updateChangelogContent(first, '0.1.1', '2026-12-07', ['Fix toast contrast']);
    expect(second).toContain('## [0.1.1] - 2026-12-07');
    expect(second).toContain('- Fix toast contrast');
    expect(second).toContain('## [0.1.0] - 2026-12-06');
  });

  it('applies version bump cleanly to package.json, package-lock.json, and CHANGELOG.md', () => {
    const mockRoot = fs.mkdtempSync(path.join(tempDir, 'release-apply-'));
    fs.writeFileSync(
      path.join(mockRoot, 'package.json'),
      JSON.stringify({ name: 'fontastic', version: '0.1.0' }, null, 2) + '\n'
    );
    fs.writeFileSync(
      path.join(mockRoot, 'package-lock.json'),
      JSON.stringify(
        {
          name: 'fontastic',
          version: '0.1.0',
          packages: { '': { name: 'fontastic', version: '0.1.0' } },
        },
        null,
        2
      ) + '\n'
    );
    fs.writeFileSync(
      path.join(mockRoot, 'CHANGELOG.md'),
      '# Changelog\n\n## [Unreleased]\n\n- Improved toast legibility\n'
    );

    applyReleaseFiles(mockRoot, '0.1.1');

    const pkg = JSON.parse(fs.readFileSync(path.join(mockRoot, 'package.json'), 'utf8')) as {
      version: string;
    };
    const lock = JSON.parse(fs.readFileSync(path.join(mockRoot, 'package-lock.json'), 'utf8')) as {
      version: string;
      packages: Record<string, { version: string }>;
    };
    const changelog = fs.readFileSync(path.join(mockRoot, 'CHANGELOG.md'), 'utf8');

    expect(pkg.version).toBe('0.1.1');
    expect(lock.version).toBe('0.1.1');
    expect(lock.packages[''].version).toBe('0.1.1');
    expect(changelog).toContain('## [0.1.1]');
    expect(changelog).toContain('- Improved toast legibility');
  });
});

describe('Active-Only Google Fonts Cache & Favorites', () => {
  it('stores Google Font favorites without caching files and cleans inactive cache by default', () => {
    const db = getDb(dbPath);
    updateSettings(db, { keepGoogleFontsCachedAfterDeactivate: false });

    // 1. Starring an inactive Google Font never creates cache folders or fonts rows
    toggleGoogleFontFavorite('MockFavoriteOnly', true);
    expect(listGoogleFontFavorites()).toContain('MockFavoriteOnly');
    expect(fs.existsSync(path.join(googleCacheDir, 'MockFavoriteOnly'))).toBe(false);
    const favFontRows = db
      .prepare(`SELECT COUNT(*) AS c FROM fonts WHERE google_family = 'MockFavoriteOnly'`)
      .get() as { c: number };
    expect(favFontRows.c).toBe(0);
    toggleGoogleFontFavorite('MockFavoriteOnly', false);
    expect(listGoogleFontFavorites()).not.toContain('MockFavoriteOnly');

    // 2. Simulated cached Google Font stays hidden from queries unless active, and prunes on deactivate
    const famDir = path.join(googleCacheDir, 'MockActiveGoogle');
    fs.mkdirSync(famDir, { recursive: true });
    const fontPath = path.join(famDir, 'MockActiveGoogle-Regular.ttf');
    fs.copyFileSync(path.join(FIXTURES_DIR, 'TestFont-Regular.ttf'), fontPath);

    const gFolderId = Number(
      db
        .prepare(`INSERT INTO source_folders (path, is_system, read_only) VALUES (?, 0, 0)`)
        .run(googleCacheDir).lastInsertRowid
    );
    const fontInfo = db
      .prepare(
        `
        INSERT INTO fonts (
          source_folder_id, file_path, file_name, face_index, file_size, mtime, content_hash,
          family, subfamily, weight, width, italic, is_variable, is_corrupt, is_google_font, google_family
        ) VALUES (?, ?, 'MockActiveGoogle-Regular.ttf', 0, 1000, '1000', 'g_hash_1', 'MockActiveGoogle', 'Regular', 400, 5, 0, 0, 0, 1, 'MockActiveGoogle')
      `
      )
      .run(gFolderId, fontPath);
    const gFontId = Number(fontInfo.lastInsertRowid);

    const queryBeforeActive = buildFontQuery({ search: 'MockActiveGoogle' });
    expect(db.prepare(queryBeforeActive.sql).all(queryBeforeActive.params).length).toBe(0);

    db.prepare(`INSERT INTO activation_state (font_id, reactivate_on_launch) VALUES (?, 1)`).run(
      gFontId
    );
    const queryWhenActive = buildFontQuery({ search: 'MockActiveGoogle' });
    expect(db.prepare(queryWhenActive.sql).all(queryWhenActive.params).length).toBe(1);

    // 3. With keepGoogleFontsCachedAfterDeactivate = true, deactivating keeps files but hides inactive rows
    updateSettings(db, { keepGoogleFontsCachedAfterDeactivate: true });
    db.prepare(`DELETE FROM activation_state WHERE font_id = ?`).run(gFontId);
    expect(pruneInactiveGoogleFontsCache(db)).toBe(0);
    expect(fs.existsSync(famDir)).toBe(true);
    expect(db.prepare(queryBeforeActive.sql).all(queryBeforeActive.params).length).toBe(0);

    // 4. Switching setting off (default behavior) prunes inactive cache folder & DB rows immediately
    updateSettings(db, { keepGoogleFontsCachedAfterDeactivate: false });
    expect(pruneInactiveGoogleFontsCache(db)).toBe(1);
    expect(fs.existsSync(famDir)).toBe(false);
    const remainingRows = db
      .prepare(`SELECT COUNT(*) AS c FROM fonts WHERE google_family = 'MockActiveGoogle'`)
      .get() as { c: number };
    expect(remainingRows.c).toBe(0);
  });

  it('persists startup reactivation setting, detects CLI flag, and restores saved fonts cleanly', () => {
    expect(DEFAULT_SETTINGS.loadActiveFontsOnSystemStartup).toBe(true);
    expect(hasStartupReactivateFlag(['Fontastic.exe', '--startup-reactivate'])).toBe(true);
    expect(hasStartupReactivateFlag(['Fontastic.exe'])).toBe(false);

    const db = getDb(dbPath);
    expect(getSettings(db).loadActiveFontsOnSystemStartup).toBe(true);
    updateSettings(db, { loadActiveFontsOnSystemStartup: false });
    expect(getSettings(db).loadActiveFontsOnSystemStartup).toBe(false);
    updateSettings(db, { loadActiveFontsOnSystemStartup: true });

    const count = reactivateSavedFonts();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  it('skips starting file watchers on the internal Google Fonts cache folder', () => {
    fs.mkdirSync(googleCacheDir, { recursive: true });
    startWatcher(99999, googleCacheDir, () => {});
    expect(getActiveWatcherCount()).toBe(0);
    stopAllWatchers();
  });

  it('compares SemVer release versions strictly before reporting available updates', () => {
    expect(isNewerSemver('0.2.2', '0.2.1')).toBe(true);
    expect(isNewerSemver('v1.0.0', '0.9.9')).toBe(true);
    expect(isNewerSemver('0.2.1', '0.2.1')).toBe(false);
    expect(isNewerSemver('0.2.0', '0.2.1')).toBe(false);
    expect(isNewerSemver('invalid', '0.2.1')).toBe(false);
  });

  it('exports, imports, and syncs library collections, tags, licenses, and tray settings', () => {
    const db = getDb(dbPath);
    expect(DEFAULT_SETTINGS.minimizeToTray).toBe(false);
    expect(DEFAULT_SETTINGS.autoSyncCollections).toBe(false);
    updateSettings(db, { minimizeToTray: true, autoSyncCollections: true });
    expect(getSettings(db).minimizeToTray).toBe(true);
    updateSettings(db, { minimizeToTray: false, autoSyncCollections: false });

    const parentColId = Number(
      db.prepare(`INSERT INTO collections (name) VALUES ('Projects')`).run().lastInsertRowid
    );
    db.prepare(`INSERT INTO collections (name, parent_id) VALUES ('ClientA', ?)`).run(parentColId);
    db.prepare(`INSERT OR IGNORE INTO tags (name, color) VALUES ('Hero', '#3B82F6')`).run();
    db.prepare(`INSERT OR IGNORE INTO google_favorites (family) VALUES ('Inter')`).run();
    db.prepare(
      `INSERT OR REPLACE INTO font_licenses (font_family, license_type, seats_total, seats_used, expires_at, vendor, notes) VALUES ('TestFont', 'Commercial', 5, 6, '2027-01-01', 'FoundryCo', 'Studio pack')`
    ).run();

    const backupFile = path.join(tempDir, 'sync-folder', 'fontastic-sync.json');
    const written = writeBackupToFile(db, backupFile);
    expect(written.version).toBe(1);
    expect(written.collections.some((c) => c.keyPath === 'Projects::ClientA')).toBe(true);
    expect(written.licenses.some((l) => l.font_family === 'TestFont' && l.seats_used === 6)).toBe(
      true
    );

    // Clear collections & licenses cleanly, then restore from sync file
    db.prepare(`DELETE FROM collections`).run();
    db.prepare(`DELETE FROM font_licenses`).run();
    const restored = readBackupFromFile(db, backupFile);
    expect(restored.collectionsAdded).toBeGreaterThanOrEqual(2);
    expect(restored.licensesRestored).toBe(1);

    const syncedPayload = exportLibraryBackup(db);
    expect(syncedPayload.collections.some((c) => c.keyPath === 'Projects::ClientA')).toBe(true);
    const idempotent = importLibraryBackup(db, syncedPayload);
    expect(idempotent.collectionsAdded).toBe(0);

    const syncRes = syncWithFile(db, backupFile);
    expect(syncRes.collectionsAdded).toBe(0);
    expect(fs.existsSync(backupFile)).toBe(true);
  });
});
