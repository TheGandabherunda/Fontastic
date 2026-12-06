import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { GlyphInfo, GlyphPage, VariableAxis } from '@shared/types';
import { getDb } from './db';

interface FontkitNameRecords {
  [key: string]: Record<string, string> | string | undefined;
}

interface FontkitAxis {
  name?: string;
  min?: number;
  max?: number;
  default?: number;
}

interface FontkitFace {
  familyName?: string | null;
  subfamilyName?: string | null;
  fullName?: string | null;
  postscriptName?: string | null;
  numGlyphs?: number;
  variationAxes?: Record<string, FontkitAxis>;
  availableFeatures?: string[];
  characterSet?: number[];
  name?: { records?: FontkitNameRecords };
  'OS/2'?: {
    usWeightClass?: number;
    usWidthClass?: number;
    sFamilyClass?: number;
    panose?: number[] | Uint8Array;
    fsSelection?: {
      italic?: boolean;
      oblique?: boolean;
      bold?: boolean;
    };
  };
  post?: { italicAngle?: number; isFixedPitch?: number };
  GSUB?: { scriptList?: Array<{ tag: string }> };
  GPOS?: { scriptList?: Array<{ tag: string }> };
}

interface FontkitCollection {
  fonts?: FontkitFace[];
}

interface FontkitModule {
  openSync: (filePath: string) => FontkitFace & FontkitCollection;
  create?: (buffer: Buffer | Uint8Array) => FontkitFace & FontkitCollection;
}

let cachedFontkit: FontkitModule | null = null;

async function getFontkit(): Promise<FontkitModule> {
  if (cachedFontkit) return cachedFontkit;
  if (process.env.VITEST) {
    const mod = (await import('fontkit')) as unknown as FontkitModule & {
      default?: FontkitModule;
    };
    cachedFontkit = mod.default ?? mod;
    return cachedFontkit;
  }
  const nativeImport = new Function('s', 'return import(s)') as (
    s: string
  ) => Promise<FontkitModule & { default?: FontkitModule }>;
  const mod = await nativeImport('fontkit');
  cachedFontkit = mod.default ?? mod;
  return cachedFontkit;
}

export interface ExtractedFontRecord {
  source_folder_id: number;
  file_path: string;
  file_name: string;
  face_index: number;
  file_size: number;
  mtime: string;
  content_hash: string;
  family: string;
  subfamily: string;
  full_name: string | null;
  postscript_name: string | null;
  weight: number | null;
  width: number | null;
  italic: number;
  is_variable: number;
  axes: string | null;
  glyph_count: number | null;
  foundry: string | null;
  license: string | null;
  designer: string | null;
  copyright: string | null;
  version_str: string | null;
  features: string | null;
  languages: string | null;
  category?: string | null;
  is_corrupt: number;
  error_message: string | null;
  is_google_font?: number;
  google_family?: string | null;
  installed_in_windows?: number;
}

const SCRIPT_NAMES: Record<string, string> = {
  latn: 'Latin',
  cyrl: 'Cyrillic',
  grek: 'Greek',
  arab: 'Arabic',
  hebr: 'Hebrew',
  deva: 'Devanagari',
  beng: 'Bengali',
  taml: 'Tamil',
  telu: 'Telugu',
  knda: 'Kannada',
  mlym: 'Malayalam',
  thai: 'Thai',
  hang: 'Hangul',
  kana: 'Kana',
  hani: 'CJK',
  bopo: 'Bopomofo',
  armn: 'Armenian',
  geor: 'Georgian',
  ethi: 'Ethiopic',
  mymr: 'Myanmar',
  khmr: 'Khmer',
  laoo: 'Lao',
  sinh: 'Sinhala',
};

function pickNameRecord(records: FontkitNameRecords | undefined, key: string): string | null {
  if (!records) return null;
  const val = records[key];
  if (!val) return null;
  if (typeof val === 'string') return val.trim() || null;
  if (typeof val === 'object') {
    const preferred = val.en || val['en-US'] || val['0-0'] || Object.values(val)[0];
    return typeof preferred === 'string' ? preferred.trim() || null : null;
  }
  return null;
}

export const FONT_CATEGORIES = [
  'Serif',
  'Sans Serif',
  'Monospace',
  'Display',
  'Handwriting',
  'Symbol',
] as const;

export type FontCategory = (typeof FONT_CATEGORIES)[number];

export interface FontClassificationInput {
  panose?: number[] | Uint8Array | null;
  sFamilyClass?: number | null;
  isFixedPitch?: number | boolean | null;
  family?: string | null;
  fullName?: string | null;
  postscriptName?: string | null;
  googleCategory?: string | null;
}

const GOOGLE_CATEGORY_MAP: Record<string, FontCategory> = {
  serif: 'Serif',
  'sans-serif': 'Sans Serif',
  sans: 'Sans Serif',
  monospace: 'Monospace',
  mono: 'Monospace',
  display: 'Display',
  handwriting: 'Handwriting',
};

const MONO_NAME_RE =
  /\b(mono|monospace|code|coding|console|consolas|courier|typewriter|fixed|menlo|monaco|inconsolata|jetbrains)\b/i;
const HANDWRITING_NAME_RE =
  /\b(script|handwriting|handwritten|brush|cursive|calligraph|signature|chalk|hand)\b/i;
const SYMBOL_NAME_RE = /\b(symbol|symbols|icon|icons|dingbat|dingbats|emoji|wingding|webding)\b/i;
const SANS_NAME_RE =
  /\b(sans\s*serif|sans|grotesk|grotesque|gothic|helvetica|arial|verdana|tahoma|calibri|segoe|roboto|inter|lato|montserrat|poppins|ubuntu|nunito|raleway|futura|avenir|frutiger|univers|myriad|trebuchet)\b/i;
const SERIF_NAME_RE =
  /\b(serif|slab|antiqua|garamond|baskerville|bodoni|didot|caslon|century|clarendon|times|georgia|cambria|palatino|bookman|rockwell|merriweather|playfair|lora|charter|minion|jenson|clearface|cheltenham|centaur|centennial|cochin)\b/i;
const DISPLAY_NAME_RE =
  /\b(display|decorative|ornament|ornamental|poster|stencil|blackletter|fraktur|inline|outline|pixel|arcade|graffiti|comic|chiller)\b/i;

export function classifyFontCategory(input: FontClassificationInput): FontCategory | null {
  const gCat = input.googleCategory?.trim().toLowerCase();
  if (gCat && GOOGLE_CATEGORY_MAP[gCat]) {
    return GOOGLE_CATEGORY_MAP[gCat];
  }

  const fixed = input.isFixedPitch;
  if (fixed === true || (typeof fixed === 'number' && fixed !== 0)) {
    return 'Monospace';
  }

  const p = input.panose;
  if (p && p.length >= 4) {
    const familyType = Number(p[0]);
    const serifStyle = Number(p[1]);
    const proportion = Number(p[3]);

    if (familyType === 2 && proportion === 9) {
      return 'Monospace';
    }
    if (familyType === 3) return 'Handwriting';
    if (familyType === 4) return 'Display';
    if (familyType === 5) return 'Symbol';
    if (familyType === 2) {
      if (serifStyle >= 11 && serifStyle <= 13) return 'Sans Serif';
      if (serifStyle >= 2 && serifStyle <= 10) return 'Serif';
    }
  }

  if (typeof input.sFamilyClass === 'number' && input.sFamilyClass > 0) {
    const classId = (input.sFamilyClass >> 8) & 0xff;
    if (
      classId === 1 ||
      classId === 2 ||
      classId === 3 ||
      classId === 4 ||
      classId === 5 ||
      classId === 7
    ) {
      return 'Serif';
    }
    if (classId === 8) return 'Sans Serif';
    if (classId === 9) return 'Display';
    if (classId === 10) return 'Handwriting';
    if (classId === 12) return 'Symbol';
  }

  const normalizedName =
    `${input.family || ''} ${input.fullName || ''} ${input.postscriptName || ''}`
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[-_]+/g, ' ');

  if (MONO_NAME_RE.test(normalizedName)) return 'Monospace';
  if (HANDWRITING_NAME_RE.test(normalizedName)) return 'Handwriting';
  if (SYMBOL_NAME_RE.test(normalizedName)) return 'Symbol';
  if (SANS_NAME_RE.test(normalizedName)) return 'Sans Serif';
  if (SERIF_NAME_RE.test(normalizedName)) return 'Serif';
  if (DISPLAY_NAME_RE.test(normalizedName)) return 'Display';

  return null;
}

async function readSfntClassificationFromFile(
  filePath: string,
  faceIndex = 0
): Promise<{ sFamilyClass: number | null; panose: number[] | null; isFixedPitch: number | null }> {
  let fh: fs.promises.FileHandle | null = null;
  try {
    fh = await fs.promises.open(filePath, 'r');
    const headBuf = Buffer.alloc(16);
    const headRead = await fh.read(headBuf, 0, 16, 0);
    if (headRead.bytesRead < 12) {
      return { sFamilyClass: null, panose: null, isFixedPitch: null };
    }

    let offsetTablePos = 0;
    if (headBuf.toString('ascii', 0, 4) === 'ttcf') {
      const numFonts = headBuf.readUInt32BE(8);
      if (faceIndex >= numFonts || numFonts > 128) {
        return { sFamilyClass: null, panose: null, isFixedPitch: null };
      }
      const idxBuf = Buffer.alloc(4);
      const idxRead = await fh.read(idxBuf, 0, 4, 12 + faceIndex * 4);
      if (idxRead.bytesRead < 4) {
        return { sFamilyClass: null, panose: null, isFixedPitch: null };
      }
      offsetTablePos = idxBuf.readUInt32BE(0);
    }

    const sfntBuf = Buffer.alloc(12);
    const sfntRead = await fh.read(sfntBuf, 0, 12, offsetTablePos);
    if (sfntRead.bytesRead < 12) {
      return { sFamilyClass: null, panose: null, isFixedPitch: null };
    }

    const numTables = sfntBuf.readUInt16BE(4);
    if (numTables === 0 || numTables > 128) {
      return { sFamilyClass: null, panose: null, isFixedPitch: null };
    }

    const dirSize = numTables * 16;
    const dirBuf = Buffer.alloc(dirSize);
    const dirRead = await fh.read(dirBuf, 0, dirSize, offsetTablePos + 12);
    if (dirRead.bytesRead < 16) {
      return { sFamilyClass: null, panose: null, isFixedPitch: null };
    }

    let os2Offset = 0;
    let os2Length = 0;
    let postOffset = 0;
    let postLength = 0;

    const recordCount = Math.floor(dirRead.bytesRead / 16);
    for (let i = 0; i < recordCount; i++) {
      const base = i * 16;
      const tag = dirBuf.toString('ascii', base, base + 4);
      if (tag === 'OS/2') {
        os2Offset = dirBuf.readUInt32BE(base + 8);
        os2Length = dirBuf.readUInt32BE(base + 12);
      } else if (tag === 'post') {
        postOffset = dirBuf.readUInt32BE(base + 8);
        postLength = dirBuf.readUInt32BE(base + 12);
      }
    }

    let sFamilyClass: number | null = null;
    let panose: number[] | null = null;
    let isFixedPitch: number | null = null;

    if (os2Offset > 0 && os2Length >= 42) {
      const os2Slice = Buffer.alloc(12);
      const os2Read = await fh.read(os2Slice, 0, 12, os2Offset + 30);
      if (os2Read.bytesRead === 12) {
        sFamilyClass = os2Slice.readInt16BE(0);
        panose = Array.from(os2Slice.subarray(2, 12));
      }
    }

    if (postOffset > 0 && postLength >= 16) {
      const postSlice = Buffer.alloc(4);
      const postRead = await fh.read(postSlice, 0, 4, postOffset + 12);
      if (postRead.bytesRead === 4) {
        isFixedPitch = postSlice.readUInt32BE(0);
      }
    }

    return { sFamilyClass, panose, isFixedPitch };
  } catch {
    return { sFamilyClass: null, panose: null, isFixedPitch: null };
  } finally {
    if (fh) {
      await fh.close().catch(() => {});
    }
  }
}

export async function backfillFontCategoriesAsync(): Promise<number> {
  const db = getDb();
  if (!db.open) return 0;

  const pending = db
    .prepare(
      `
      SELECT
        f.id, f.file_path, f.face_index, f.family, f.full_name, f.postscript_name,
        g.category AS google_category
      FROM fonts f
      LEFT JOIN google_fonts_cache g
        ON g.family = COALESCE(f.google_family, f.family)
      WHERE f.is_corrupt = 0 AND f.category IS NULL
    `
    )
    .all() as Array<{
    id: number;
    file_path: string;
    face_index: number;
    family: string;
    full_name: string | null;
    postscript_name: string | null;
    google_category: string | null;
  }>;

  if (pending.length === 0) return 0;

  const updateStmt = db.prepare(`UPDATE fonts SET category = ? WHERE id = ?`);
  const flushUpdates = db.transaction((items: Array<{ id: number; category: string }>) => {
    for (const item of items) {
      updateStmt.run(item.category, item.id);
    }
  });

  let updatedWithCategory = 0;
  let chunk: Array<{ id: number; category: string }> = [];

  for (let i = 0; i < pending.length; i++) {
    if (!db.open) break;
    const row = pending[i];
    const sfnt = await readSfntClassificationFromFile(row.file_path, row.face_index);
    const cat = classifyFontCategory({
      panose: sfnt.panose,
      sFamilyClass: sfnt.sFamilyClass,
      isFixedPitch: sfnt.isFixedPitch,
      family: row.family,
      fullName: row.full_name,
      postscriptName: row.postscript_name,
      googleCategory: row.google_category,
    });
    if (cat) updatedWithCategory++;
    // Store '' for unclassified fonts so future launches don't re-scan their SFNT headers repeatedly.
    chunk.push({ id: row.id, category: cat ?? '' });

    if (chunk.length >= 40) {
      if (db.open) {
        flushUpdates(chunk);
      }
      chunk = [];
      await new Promise<void>((resolve) => setTimeout(resolve, 2));
    }
  }

  if (chunk.length > 0 && db.open) {
    flushUpdates(chunk);
  }

  return updatedWithCategory;
}

function inferWeightFromStyle(style: string): number {
  const s = style.toLowerCase();
  if (s.includes('thin') || s.includes('hairline')) return 100;
  if (s.includes('extralight') || s.includes('ultralight')) return 200;
  if (s.includes('light')) return 300;
  if (s.includes('medium')) return 500;
  if (s.includes('semibold') || s.includes('demibold')) return 600;
  if (s.includes('extrabold') || s.includes('ultrabold')) return 800;
  if (s.includes('bold')) return 700;
  if (s.includes('black') || s.includes('heavy')) return 900;
  return 400;
}

function detectLanguages(face: FontkitFace): string[] {
  const detected = new Set<string>();
  const scriptLists = [...(face.GSUB?.scriptList || []), ...(face.GPOS?.scriptList || [])];
  for (const s of scriptLists) {
    const tag = s.tag?.toLowerCase();
    if (tag && SCRIPT_NAMES[tag]) {
      detected.add(SCRIPT_NAMES[tag]);
    }
  }

  // Fallback / augment from Unicode ranges present in characterSet
  const chars = face.characterSet;
  if (Array.isArray(chars) && chars.length > 0) {
    let hasLatin = false;
    let hasGreek = false;
    let hasCyrillic = false;
    let hasArabic = false;
    let hasHebrew = false;
    let hasCjk = false;
    let hasDevanagari = false;

    for (let i = 0; i < chars.length; i++) {
      const cp = chars[i];
      if (!hasLatin && ((cp >= 0x0041 && cp <= 0x007a) || (cp >= 0x00c0 && cp <= 0x024f))) {
        hasLatin = true;
      } else if (!hasGreek && cp >= 0x0370 && cp <= 0x03ff) {
        hasGreek = true;
      } else if (!hasCyrillic && cp >= 0x0400 && cp <= 0x04ff) {
        hasCyrillic = true;
      } else if (!hasHebrew && cp >= 0x0590 && cp <= 0x05ff) {
        hasHebrew = true;
      } else if (!hasArabic && cp >= 0x0600 && cp <= 0x06ff) {
        hasArabic = true;
      } else if (!hasDevanagari && cp >= 0x0900 && cp <= 0x097f) {
        hasDevanagari = true;
      } else if (!hasCjk && cp >= 0x4e00 && cp <= 0x9fff) {
        hasCjk = true;
      }
      if (
        hasLatin &&
        hasGreek &&
        hasCyrillic &&
        hasHebrew &&
        hasArabic &&
        hasDevanagari &&
        hasCjk
      ) {
        break;
      }
    }

    if (hasLatin) detected.add('Latin');
    if (hasGreek) detected.add('Greek');
    if (hasCyrillic) detected.add('Cyrillic');
    if (hasHebrew) detected.add('Hebrew');
    if (hasArabic) detected.add('Arabic');
    if (hasDevanagari) detected.add('Devanagari');
    if (hasCjk) detected.add('CJK');
  }

  return Array.from(detected).sort();
}

export function readFileHash(filePath: string): string {
  const hash = crypto.createHash('sha256');
  const data = fs.readFileSync(filePath);
  hash.update(data);
  return hash.digest('hex');
}

function extractSingleFace(
  face: FontkitFace,
  filePath: string,
  fileName: string,
  faceIndex: number,
  sourceFolderId: number,
  stat: fs.Stats,
  contentHash: string
): ExtractedFontRecord {
  const records = face.name?.records;
  const rawFamily =
    pickNameRecord(records, 'preferredFamily') ||
    face.familyName ||
    pickNameRecord(records, 'fontFamily') ||
    face.postscriptName ||
    path.basename(fileName, path.extname(fileName));

  const rawSubfamily =
    pickNameRecord(records, 'preferredSubfamily') ||
    face.subfamilyName ||
    pickNameRecord(records, 'fontSubfamily') ||
    'Regular';

  const fullName =
    face.fullName || pickNameRecord(records, 'fullName') || `${rawFamily} ${rawSubfamily}`.trim();
  const postScriptName = face.postscriptName || pickNameRecord(records, 'postscriptName');

  const os2 = face['OS/2'];
  const weight = os2?.usWeightClass || inferWeightFromStyle(rawSubfamily);
  const width = os2?.usWidthClass || 5;
  const italic =
    os2?.fsSelection?.italic ||
    os2?.fsSelection?.oblique ||
    (face.post?.italicAngle !== undefined && face.post.italicAngle !== 0) ||
    /italic|oblique/i.test(rawSubfamily)
      ? 1
      : 0;

  let isVariable = 0;
  let axesJson: string | null = null;
  if (face.variationAxes && Object.keys(face.variationAxes).length > 0) {
    isVariable = 1;
    const axes: VariableAxis[] = Object.entries(face.variationAxes).map(([tag, axis]) => ({
      tag,
      name: axis.name || tag,
      min: Number(axis.min ?? 0),
      max: Number(axis.max ?? 1000),
      default: Number(axis.default ?? 400),
    }));
    axesJson = JSON.stringify(axes);
  }

  const featuresList = Array.isArray(face.availableFeatures)
    ? Array.from(new Set(face.availableFeatures)).sort()
    : [];

  const langsList = detectLanguages(face);
  const category =
    classifyFontCategory({
      panose: os2?.panose,
      sFamilyClass: os2?.sFamilyClass,
      isFixedPitch: face.post?.isFixedPitch,
      family: rawFamily,
      fullName,
      postscriptName: postScriptName,
    }) ?? '';

  return {
    source_folder_id: sourceFolderId,
    file_path: filePath,
    file_name: fileName,
    face_index: faceIndex,
    file_size: stat.size,
    mtime: String(stat.mtimeMs),
    content_hash: contentHash,
    family: rawFamily,
    subfamily: rawSubfamily,
    full_name: fullName,
    postscript_name: postScriptName,
    weight,
    width,
    italic,
    is_variable: isVariable,
    axes: axesJson,
    glyph_count: typeof face.numGlyphs === 'number' ? face.numGlyphs : null,
    foundry: pickNameRecord(records, 'manufacturer'),
    license: pickNameRecord(records, 'license'),
    designer: pickNameRecord(records, 'designer'),
    copyright: pickNameRecord(records, 'copyright'),
    version_str: pickNameRecord(records, 'version'),
    features: featuresList.length > 0 ? JSON.stringify(featuresList) : null,
    languages: langsList.length > 0 ? JSON.stringify(langsList) : null,
    category,
    is_corrupt: 0,
    error_message: null,
  };
}

export async function extractFontFacesMetadata(
  filePath: string,
  sourceFolderId: number
): Promise<ExtractedFontRecord[]> {
  const [stat, data] = await Promise.all([
    fs.promises.stat(filePath),
    fs.promises.readFile(filePath),
  ]);
  const fileName = path.basename(filePath);
  const contentHash = crypto.createHash('sha256').update(data).digest('hex');

  let opened: FontkitFace & FontkitCollection;
  try {
    const fontkit = await getFontkit();
    opened =
      typeof fontkit.create === 'function' ? fontkit.create(data) : fontkit.openSync(filePath);
  } catch (err) {
    return [
      {
        source_folder_id: sourceFolderId,
        file_path: filePath,
        file_name: fileName,
        face_index: 0,
        file_size: stat.size,
        mtime: String(stat.mtimeMs),
        content_hash: contentHash,
        family: fileName,
        subfamily: '',
        full_name: null,
        postscript_name: null,
        weight: null,
        width: null,
        italic: 0,
        is_variable: 0,
        axes: null,
        glyph_count: null,
        foundry: null,
        license: null,
        designer: null,
        copyright: null,
        version_str: null,
        features: null,
        languages: null,
        category: null,
        is_corrupt: 1,
        error_message: err instanceof Error ? err.message : String(err),
      },
    ];
  }

  const faces = Array.isArray(opened.fonts) && opened.fonts.length > 0 ? opened.fonts : [opened];
  return faces.map((face, index) => {
    try {
      return extractSingleFace(face, filePath, fileName, index, sourceFolderId, stat, contentHash);
    } catch (err) {
      return {
        source_folder_id: sourceFolderId,
        file_path: filePath,
        file_name: fileName,
        face_index: index,
        file_size: stat.size,
        mtime: String(stat.mtimeMs),
        content_hash: contentHash,
        family: fileName,
        subfamily: '',
        full_name: null,
        postscript_name: null,
        weight: null,
        width: null,
        italic: 0,
        is_variable: 0,
        axes: null,
        glyph_count: null,
        foundry: null,
        license: null,
        designer: null,
        copyright: null,
        version_str: null,
        features: null,
        languages: null,
        category: null,
        is_corrupt: 1,
        error_message: err instanceof Error ? err.message : String(err),
      };
    }
  });
}

export async function extractFontMetadata(
  filePath: string,
  sourceFolderId: number
): Promise<ExtractedFontRecord> {
  const faces = await extractFontFacesMetadata(filePath, sourceFolderId);
  return faces[0];
}

function classifyCodePoint(cp: number): string {
  if (cp < 0x0020 || (cp >= 0x007f && cp <= 0x009f)) return 'Control';
  if (cp === 0x0020) return 'Space';
  if (cp >= 0x0021 && cp <= 0x007e) return 'Basic Latin';
  if (cp >= 0x00a0 && cp <= 0x00ff) return 'Latin-1 Supplement';
  if (cp >= 0x0100 && cp <= 0x024f) return 'Latin Extended';
  if (cp >= 0x0370 && cp <= 0x03ff) return 'Greek';
  if (cp >= 0x0400 && cp <= 0x04ff) return 'Cyrillic';
  if (cp >= 0x2000 && cp <= 0x206f) return 'Punctuation';
  if (cp >= 0x20a0 && cp <= 0x20cf) return 'Currency';
  if (cp >= 0x2190 && cp <= 0x21ff) return 'Arrows';
  if (cp >= 0x2200 && cp <= 0x22ff) return 'Math';
  return 'Other';
}

const MAX_GLYPH_CACHE = 16;
const glyphCodePointCache = new Map<string, number[]>();

export async function getFontGlyphs(
  filePath: string,
  faceIndex = 0,
  offset = 0,
  limit = 256,
  search = ''
): Promise<GlyphPage> {
  const cacheKey = `${filePath}:${faceIndex}`;
  let baseCodePoints = glyphCodePointCache.get(cacheKey);

  if (!baseCodePoints) {
    const fontkit = await getFontkit();
    const opened = fontkit.openSync(filePath);
    const face =
      Array.isArray(opened.fonts) && opened.fonts.length > 0
        ? opened.fonts[faceIndex] || opened.fonts[0]
        : opened;

    const rawSet = Array.isArray(face.characterSet) ? face.characterSet : [];
    baseCodePoints = rawSet.filter((cp) => cp >= 0x0020 && cp <= 0x10ffff).sort((a, b) => a - b);

    if (glyphCodePointCache.size >= MAX_GLYPH_CACHE) {
      const oldest = glyphCodePointCache.keys().next().value;
      if (oldest) glyphCodePointCache.delete(oldest);
    }
    glyphCodePointCache.set(cacheKey, baseCodePoints);
  } else {
    // Refresh LRU order
    glyphCodePointCache.delete(cacheKey);
    glyphCodePointCache.set(cacheKey, baseCodePoints);
  }

  let codePoints = baseCodePoints;

  if (search && search.trim() !== '') {
    const q = search.trim().toLowerCase();
    const cleanHex = q.startsWith('u+') ? q.slice(2) : q;
    codePoints = baseCodePoints.filter((cp) => {
      const hex = cp.toString(16).toLowerCase().padStart(4, '0');
      const ch = String.fromCodePoint(cp).toLowerCase();
      return hex.includes(cleanHex) || ch === q || classifyCodePoint(cp).toLowerCase().includes(q);
    });
  }

  const total = codePoints.length;
  const slice = codePoints.slice(offset, offset + limit);
  const glyphs: GlyphInfo[] = slice.map((cp) => ({
    codePoint: cp,
    char: String.fromCodePoint(cp),
    hex: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
    category: classifyCodePoint(cp),
  }));

  return { total, glyph_count: total, glyphs } as GlyphPage;
}
