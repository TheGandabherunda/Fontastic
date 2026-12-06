import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FontItem, GoogleFontItem } from '@shared/types';
import { getDb } from './db';
import { classifyFontCategory, extractFontFacesMetadata, type ExtractedFontRecord } from './fonts';
import { logInfo, logWarn } from './logger';

export function getGoogleFontsCacheDir(): string {
  if (process.env.FONTASTIC_GOOGLE_CACHE_DIR) {
    return process.env.FONTASTIC_GOOGLE_CACHE_DIR;
  }
  return path.join(
    process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'),
    'Fontastic',
    'google-fonts-cache'
  );
}

const STARTER_CATALOG: Array<Omit<GoogleFontItem, 'isCached' | 'cachedFontIds'>> = [
  {
    family: 'Inter',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext', 'cyrillic', 'greek'],
    variants: ['100', '200', '300', '400', '500', '600', '700', '800', '900'],
    axes: [{ tag: 'wght', min: 100, max: 900 }],
    designer: 'Rasmus Andersson',
    license: 'OFL-1.1',
    popularity: 1,
  },
  {
    family: 'Roboto',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext', 'cyrillic', 'greek'],
    variants: ['100', '300', '400', '500', '700', '900', '400italic', '700italic'],
    axes: [
      { tag: 'wght', min: 100, max: 900 },
      { tag: 'wdth', min: 75, max: 100 },
    ],
    designer: 'Christian Robertson',
    license: 'Apache-2.0',
    popularity: 2,
  },
  {
    family: 'Open Sans',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext', 'cyrillic', 'greek', 'hebrew'],
    variants: ['300', '400', '500', '600', '700', '800', '400italic'],
    axes: [
      { tag: 'wght', min: 300, max: 800 },
      { tag: 'wdth', min: 75, max: 100 },
    ],
    designer: 'Steve Matteson',
    license: 'OFL-1.1',
    popularity: 3,
  },
  {
    family: 'Montserrat',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext', 'cyrillic'],
    variants: ['100', '200', '300', '400', '500', '600', '700', '800', '900'],
    axes: [{ tag: 'wght', min: 100, max: 900 }],
    designer: 'Julieta Ulanovsky',
    license: 'OFL-1.1',
    popularity: 4,
  },
  {
    family: 'Poppins',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext', 'devanagari'],
    variants: ['300', '400', '500', '600', '700', '800'],
    axes: [],
    designer: 'Indian Type Foundry',
    license: 'OFL-1.1',
    popularity: 5,
  },
  {
    family: 'Lato',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext'],
    variants: ['100', '300', '400', '700', '900', '400italic', '700italic'],
    axes: [],
    designer: 'Lukasz Dziedzic',
    license: 'OFL-1.1',
    popularity: 6,
  },
  {
    family: 'Playfair Display',
    category: 'serif',
    subsets: ['latin', 'latin-ext', 'cyrillic'],
    variants: ['400', '500', '600', '700', '800', '900', '400italic'],
    axes: [{ tag: 'wght', min: 400, max: 900 }],
    designer: 'Claus Eggers Sørensen',
    license: 'OFL-1.1',
    popularity: 7,
  },
  {
    family: 'Merriweather',
    category: 'serif',
    subsets: ['latin', 'latin-ext', 'cyrillic'],
    variants: ['300', '400', '700', '900', '400italic'],
    axes: [],
    designer: 'Sorkin Type',
    license: 'OFL-1.1',
    popularity: 8,
  },
  {
    family: 'Fira Code',
    category: 'monospace',
    subsets: ['latin', 'latin-ext', 'cyrillic', 'greek'],
    variants: ['300', '400', '500', '600', '700'],
    axes: [{ tag: 'wght', min: 300, max: 700 }],
    designer: 'Nikita Prokopov',
    license: 'OFL-1.1',
    popularity: 9,
  },
  {
    family: 'JetBrains Mono',
    category: 'monospace',
    subsets: ['latin', 'latin-ext', 'cyrillic', 'greek'],
    variants: ['100', '300', '400', '500', '700', '800', '400italic'],
    axes: [{ tag: 'wght', min: 100, max: 800 }],
    designer: 'JetBrains',
    license: 'OFL-1.1',
    popularity: 10,
  },
  {
    family: 'Source Sans 3',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext', 'cyrillic', 'greek'],
    variants: ['200', '300', '400', '600', '700', '900'],
    axes: [{ tag: 'wght', min: 200, max: 900 }],
    designer: 'Paul D. Hunt',
    license: 'OFL-1.1',
    popularity: 11,
  },
  {
    family: 'DM Sans',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext'],
    variants: ['400', '500', '700', '400italic'],
    axes: [
      { tag: 'wght', min: 100, max: 1000 },
      { tag: 'opsz', min: 9, max: 40 },
    ],
    designer: 'Colophon Foundry',
    license: 'OFL-1.1',
    popularity: 12,
  },
  {
    family: 'Plus Jakarta Sans',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext'],
    variants: ['200', '400', '500', '600', '700', '800'],
    axes: [{ tag: 'wght', min: 200, max: 800 }],
    designer: 'Tokotype',
    license: 'OFL-1.1',
    popularity: 13,
  },
  {
    family: 'Space Grotesk',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext'],
    variants: ['300', '400', '500', '600', '700'],
    axes: [{ tag: 'wght', min: 300, max: 700 }],
    designer: 'Florian Karsten',
    license: 'OFL-1.1',
    popularity: 14,
  },
  {
    family: 'Oswald',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext', 'cyrillic'],
    variants: ['200', '300', '400', '500', '600', '700'],
    axes: [{ tag: 'wght', min: 200, max: 700 }],
    designer: 'Vernon Adams',
    license: 'OFL-1.1',
    popularity: 15,
  },
  {
    family: 'Raleway',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext', 'cyrillic'],
    variants: ['100', '300', '400', '500', '700', '900'],
    axes: [{ tag: 'wght', min: 100, max: 900 }],
    designer: 'Matt McInerney',
    license: 'OFL-1.1',
    popularity: 16,
  },
  {
    family: 'Nunito',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext', 'cyrillic'],
    variants: ['200', '300', '400', '600', '700', '800', '900'],
    axes: [{ tag: 'wght', min: 200, max: 1000 }],
    designer: 'Vernon Adams',
    license: 'OFL-1.1',
    popularity: 17,
  },
  {
    family: 'Work Sans',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext'],
    variants: ['100', '300', '400', '500', '600', '700', '900'],
    axes: [{ tag: 'wght', min: 100, max: 900 }],
    designer: 'Wei Huang',
    license: 'OFL-1.1',
    popularity: 18,
  },
  {
    family: 'Lora',
    category: 'serif',
    subsets: ['latin', 'latin-ext', 'cyrillic'],
    variants: ['400', '500', '600', '700', '400italic'],
    axes: [{ tag: 'wght', min: 400, max: 700 }],
    designer: 'Cyreal',
    license: 'OFL-1.1',
    popularity: 19,
  },
  {
    family: 'Ubuntu',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext', 'cyrillic', 'greek'],
    variants: ['300', '400', '500', '700', '400italic'],
    axes: [],
    designer: 'Dalton Maag',
    license: 'UFL',
    popularity: 20,
  },
  {
    family: 'Noto Sans',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext', 'cyrillic', 'greek', 'devanagari'],
    variants: ['100', '300', '400', '500', '700', '900'],
    axes: [
      { tag: 'wght', min: 100, max: 900 },
      { tag: 'wdth', min: 62.5, max: 100 },
    ],
    designer: 'Google',
    license: 'OFL-1.1',
    popularity: 21,
  },
  {
    family: 'Crimson Pro',
    category: 'serif',
    subsets: ['latin', 'latin-ext'],
    variants: ['200', '300', '400', '500', '600', '700', '900'],
    axes: [{ tag: 'wght', min: 200, max: 900 }],
    designer: 'Jacques Le Bailly',
    license: 'OFL-1.1',
    popularity: 22,
  },
  {
    family: 'Inconsolata',
    category: 'monospace',
    subsets: ['latin', 'latin-ext'],
    variants: ['200', '400', '500', '700', '900'],
    axes: [
      { tag: 'wght', min: 200, max: 900 },
      { tag: 'wdth', min: 50, max: 200 },
    ],
    designer: 'Raph Levien',
    license: 'OFL-1.1',
    popularity: 23,
  },
  {
    family: 'Rubik',
    category: 'sans-serif',
    subsets: ['latin', 'latin-ext', 'cyrillic', 'hebrew', 'arabic'],
    variants: ['300', '400', '500', '700', '900'],
    axes: [{ tag: 'wght', min: 300, max: 900 }],
    designer: 'Hubert and Fischer',
    license: 'OFL-1.1',
    popularity: 24,
  },
];

export function parseGoogleMetadataPayload(
  rawText: string
): Array<Omit<GoogleFontItem, 'isCached' | 'cachedFontIds'>> {
  // Google Fonts metadata endpoint prepends XSSI prefix )]}'
  const cleaned = rawText.replace(/^\)\]\}'\s*\n?/, '').trim();
  const parsed = JSON.parse(cleaned) as {
    familyMetadataList?: Array<{
      family: string;
      category?: string;
      subsets?: string[];
      fonts?: Record<string, unknown>;
      axes?: Array<{ tag: string; min: number; max: number }>;
      designers?: string[];
      popularity?: number;
      license?: string;
    }>;
  };

  const list = parsed.familyMetadataList || [];
  return list.map((item, idx) => ({
    family: item.family,
    category: (item.category || 'sans-serif').toLowerCase().replace(/\s+/g, '-'),
    subsets: Array.isArray(item.subsets) ? item.subsets : [],
    variants: item.fonts ? Object.keys(item.fonts) : ['400'],
    axes: Array.isArray(item.axes)
      ? item.axes.map((a) => ({ tag: a.tag, min: Number(a.min), max: Number(a.max) }))
      : [],
    designer: Array.isArray(item.designers) ? item.designers.join(', ') : '',
    license: item.license || 'OFL-1.1',
    popularity: typeof item.popularity === 'number' ? item.popularity : idx + 1,
  }));
}

function ensureStarterCatalogSeeded() {
  const db = getDb();
  const count = (db.prepare(`SELECT COUNT(*) AS c FROM google_fonts_cache`).get() as { c: number })
    .c;
  if (count > 0) return;

  const insert = db.prepare(`
    INSERT OR IGNORE INTO google_fonts_cache
      (family, category, subsets, variants, axes, designer, license, popularity)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    for (const item of STARTER_CATALOG) {
      insert.run(
        item.family,
        item.category,
        JSON.stringify(item.subsets),
        JSON.stringify(item.variants),
        JSON.stringify(item.axes),
        item.designer,
        item.license,
        item.popularity
      );
    }
  });
  tx();
}

export async function listGoogleFonts(
  refresh = false
): Promise<{ fonts: GoogleFontItem[]; offline: boolean }> {
  const db = getDb();
  ensureStarterCatalogSeeded();

  const existingCount = (
    db.prepare(`SELECT COUNT(*) AS c FROM google_fonts_cache`).get() as { c: number }
  ).c;

  let offline = false;

  // Fetch full live catalog from Google Fonts public metadata endpoint (no API key needed)
  if (refresh || existingCount <= STARTER_CATALOG.length) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12_000);
      const res = await fetch('https://fonts.google.com/metadata/fonts', {
        signal: controller.signal,
        headers: { 'User-Agent': 'Fontastic/0.1.0' },
      });
      clearTimeout(timer);

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const text = await res.text();
      const parsed = parseGoogleMetadataPayload(text);
      if (parsed.length > 0) {
        const upsert = db.prepare(`
          INSERT INTO google_fonts_cache
            (family, category, subsets, variants, axes, designer, license, popularity, cached_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(family) DO UPDATE SET
            category = excluded.category,
            subsets = excluded.subsets,
            variants = excluded.variants,
            axes = excluded.axes,
            designer = excluded.designer,
            license = excluded.license,
            popularity = excluded.popularity,
            cached_at = datetime('now')
        `);
        const tx = db.transaction(() => {
          for (const item of parsed) {
            upsert.run(
              item.family,
              item.category,
              JSON.stringify(item.subsets),
              JSON.stringify(item.variants),
              JSON.stringify(item.axes),
              item.designer,
              item.license,
              item.popularity
            );
          }
        });
        tx();
        logInfo(`Refreshed Google Fonts catalog: ${parsed.length} families`);
      }
    } catch (err) {
      offline = true;
      logWarn('Google Fonts live catalog unavailable, using cached catalog:', err);
    }
  }

  const cachedGoogleRows = db
    .prepare(`SELECT id, google_family FROM fonts WHERE is_google_font = 1 AND is_corrupt = 0`)
    .all() as Array<{ id: number; google_family: string | null }>;

  const cachedMap = new Map<string, number[]>();
  for (const row of cachedGoogleRows) {
    if (!row.google_family) continue;
    const arr = cachedMap.get(row.google_family) || [];
    arr.push(row.id);
    cachedMap.set(row.google_family, arr);
  }

  const rows = db
    .prepare(`SELECT * FROM google_fonts_cache ORDER BY popularity ASC, family ASC`)
    .all() as Array<{
    family: string;
    category: string;
    subsets: string;
    variants: string;
    axes: string;
    designer: string;
    license: string;
    popularity: number;
  }>;

  const fonts: GoogleFontItem[] = rows.map((r) => {
    const cachedIds = cachedMap.get(r.family) || [];
    return {
      family: r.family,
      category: r.category,
      subsets: JSON.parse(r.subsets) as string[],
      variants: JSON.parse(r.variants) as string[],
      axes: JSON.parse(r.axes) as Array<{ tag: string; min: number; max: number }>,
      designer: r.designer,
      license: r.license,
      popularity: r.popularity,
      isCached: cachedIds.length > 0,
      cachedFontIds: cachedIds,
    };
  });

  return { fonts, offline };
}

function ensureGoogleSourceFolderId(): number {
  const db = getDb();
  const cacheDir = getGoogleFontsCacheDir();
  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }

  const existing = db.prepare(`SELECT id FROM source_folders WHERE path = ?`).get(cacheDir) as
    { id: number } | undefined;
  if (existing) return existing.id;

  const res = db
    .prepare(`INSERT INTO source_folders (path, is_system, read_only) VALUES (?, 0, 0)`)
    .run(cacheDir);
  return Number(res.lastInsertRowid);
}

function sanitizeFolderName(name: string): string {
  return name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
}

export async function downloadGoogleFont(
  family: string
): Promise<{ success: boolean; fonts: FontItem[]; error?: string }> {
  const db = getDb();
  const cacheDir = getGoogleFontsCacheDir();
  const familyDir = path.join(cacheDir, sanitizeFolderName(family));

  // If already downloaded locally, return existing cached fonts
  const existingCached = db
    .prepare(
      `SELECT * FROM fonts WHERE is_google_font = 1 AND google_family = ? AND is_corrupt = 0`
    )
    .all(family) as FontItem[];
  if (existingCached.length > 0 && fs.existsSync(familyDir)) {
    return { success: true, fonts: existingCached };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);
    const listUrl = `https://fonts.google.com/download/list?family=${encodeURIComponent(family)}`;
    const listRes = await fetch(listUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Fontastic/0.1.0' },
    });
    clearTimeout(timer);

    if (!listRes.ok) {
      throw new Error(`Google Fonts download manifest returned HTTP ${listRes.status}`);
    }

    const rawText = await listRes.text();
    const cleaned = rawText.replace(/^\)\]\}'\s*\n?/, '').trim();
    const data = JSON.parse(cleaned) as {
      manifest?: {
        fileRefs?: Array<{ filename: string; url: string }>;
      };
    };

    const fileRefs = data.manifest?.fileRefs || [];
    if (fileRefs.length === 0) {
      throw new Error(`No downloadable font files found for "${family}"`);
    }

    fs.mkdirSync(familyDir, { recursive: true });

    let licenseText: string | null = null;
    const downloadedFontPaths: string[] = [];

    for (const ref of fileRefs) {
      const safeName = path.basename(ref.filename);
      const ext = path.extname(safeName).toLowerCase();
      const isFont = ['.ttf', '.otf', '.ttc', '.otc'].includes(ext);
      const isLicense = /license|ofl|ufl/i.test(safeName) && ext === '.txt';

      if (!isFont && !isLicense) continue;

      const fileRes = await fetch(ref.url, {
        headers: { 'User-Agent': 'Fontastic/0.1.0' },
      });
      if (!fileRes.ok) continue;

      const destPath = path.join(familyDir, safeName);
      if (isLicense) {
        licenseText = await fileRes.text();
        fs.writeFileSync(destPath, licenseText, 'utf8');
      } else {
        const buf = Buffer.from(await fileRes.arrayBuffer());
        fs.writeFileSync(destPath, buf);
        downloadedFontPaths.push(destPath);
      }
    }

    if (downloadedFontPaths.length === 0) {
      throw new Error(`No TTF/OTF files were downloaded for "${family}"`);
    }

    const folderId = ensureGoogleSourceFolderId();
    const upsert = db.prepare(`
      INSERT INTO fonts (
        source_folder_id, file_path, file_name, face_index, file_size, mtime, content_hash,
        family, subfamily, full_name, postscript_name, weight, width, italic,
        is_variable, axes, glyph_count, foundry, license, designer, copyright, version_str,
        features, languages, category, is_corrupt, error_message, is_google_font, google_family, updated_at
      ) VALUES (
        @source_folder_id, @file_path, @file_name, @face_index, @file_size, @mtime, @content_hash,
        @family, @subfamily, @full_name, @postscript_name, @weight, @width, @italic,
        @is_variable, @axes, @glyph_count, @foundry, @license, @designer, @copyright, @version_str,
        @features, @languages, @category, @is_corrupt, @error_message, @is_google_font, @google_family, datetime('now')
      )
      ON CONFLICT(source_folder_id, file_path, face_index) DO UPDATE SET
        file_size = excluded.file_size,
        mtime = excluded.mtime,
        content_hash = excluded.content_hash,
        license = excluded.license,
        category = COALESCE(NULLIF(excluded.category, ''), fonts.category),
        is_google_font = 1,
        google_family = excluded.google_family,
        updated_at = datetime('now')
    `);

    const cachedMeta = db
      .prepare(`SELECT category FROM google_fonts_cache WHERE family = ?`)
      .get(family) as { category?: string } | undefined;

    const records: ExtractedFontRecord[] = [];
    for (const fp of downloadedFontPaths) {
      const faces = await extractFontFacesMetadata(fp, folderId);
      for (const face of faces) {
        face.is_google_font = 1;
        face.google_family = family;
        face.category =
          classifyFontCategory({
            googleCategory: cachedMeta?.category,
            family: face.family,
            fullName: face.full_name,
            postscriptName: face.postscript_name,
          }) ??
          face.category ??
          '';
        if (!face.license && licenseText) {
          face.license = licenseText.slice(0, 4000);
        }
        records.push(face);
      }
    }

    const tx = db.transaction(() => {
      for (const rec of records) {
        upsert.run(rec);
      }
    });
    tx();

    const indexed = db
      .prepare(
        `SELECT * FROM fonts WHERE is_google_font = 1 AND google_family = ? AND is_corrupt = 0`
      )
      .all(family) as FontItem[];

    logInfo(`Downloaded and indexed Google Font "${family}" (${indexed.length} faces)`);
    return { success: true, fonts: indexed };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logWarn(`Google Font download failed for "${family}":`, msg);
    return {
      success: false,
      fonts: [],
      error: `Could not download "${family}" (check internet connection): ${msg}`,
    };
  }
}

export function removeCachedGoogleFont(family: string): boolean {
  const db = getDb();
  const cacheDir = getGoogleFontsCacheDir();
  const familyDir = path.join(cacheDir, sanitizeFolderName(family));

  db.prepare(`DELETE FROM fonts WHERE is_google_font = 1 AND google_family = ?`).run(family);
  try {
    if (fs.existsSync(familyDir)) {
      fs.rmSync(familyDir, { recursive: true, force: true });
    }
  } catch (err) {
    logWarn(`Could not delete cached Google Font folder ${familyDir}:`, err);
  }
  return true;
}
