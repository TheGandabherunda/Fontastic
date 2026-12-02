import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { GlyphInfo, GlyphPage, VariableAxis } from '@shared/types';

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
    fsSelection?: {
      italic?: boolean;
      oblique?: boolean;
      bold?: boolean;
    };
  };
  post?: { italicAngle?: number };
  GSUB?: { scriptList?: Array<{ tag: string }> };
  GPOS?: { scriptList?: Array<{ tag: string }> };
}

interface FontkitCollection {
  fonts?: FontkitFace[];
}

interface FontkitModule {
  openSync: (filePath: string) => FontkitFace & FontkitCollection;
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
    is_corrupt: 0,
    error_message: null,
  };
}

export async function extractFontFacesMetadata(
  filePath: string,
  sourceFolderId: number
): Promise<ExtractedFontRecord[]> {
  const stat = fs.statSync(filePath);
  const fileName = path.basename(filePath);
  const contentHash = readFileHash(filePath);

  let opened: FontkitFace & FontkitCollection;
  try {
    const fontkit = await getFontkit();
    opened = fontkit.openSync(filePath);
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

export async function getFontGlyphs(
  filePath: string,
  faceIndex = 0,
  offset = 0,
  limit = 256,
  search = ''
): Promise<GlyphPage> {
  const fontkit = await getFontkit();
  const opened = fontkit.openSync(filePath);
  const face =
    Array.isArray(opened.fonts) && opened.fonts.length > 0
      ? opened.fonts[faceIndex] || opened.fonts[0]
      : opened;

  const rawSet = Array.isArray(face.characterSet) ? face.characterSet : [];
  let codePoints = rawSet.filter((cp) => cp >= 0x0020 && cp <= 0x10ffff).sort((a, b) => a - b);

  if (search && search.trim() !== '') {
    const q = search.trim().toLowerCase();
    const cleanHex = q.startsWith('u+') ? q.slice(2) : q;
    codePoints = codePoints.filter((cp) => {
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
