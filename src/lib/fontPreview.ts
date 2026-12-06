const MAX_LOADED_FACES = 240;
const loadedFaces = new Map<string, { face: FontFace; familyName: string }>();
const loadingPromises = new Map<string, Promise<string>>();

export function getFontUrl(filePath: string): string {
  return `fontastic-font://local/font?path=${encodeURIComponent(filePath)}`;
}

export function getFontFaceFamily(fontId: number, filePath: string): string {
  const key = `${fontId}:${filePath}`;
  const existing = loadedFaces.get(key);
  if (existing) return existing.familyName;
  return `FontasticFace_${fontId}`;
}

export async function loadFontFace(fontId: number, filePath: string): Promise<string> {
  const key = `${fontId}:${filePath}`;
  const cached = loadedFaces.get(key);
  if (cached) {
    // Refresh LRU position
    loadedFaces.delete(key);
    loadedFaces.set(key, cached);
    return cached.familyName;
  }

  const inflight = loadingPromises.get(key);
  if (inflight) return inflight;

  const familyName = `FontasticFace_${fontId}`;
  const url = getFontUrl(filePath);

  const promise = (async () => {
    try {
      const face = new FontFace(familyName, `url("${url}")`);
      const loaded = await face.load();
      document.fonts.add(loaded);

      // Evict oldest FontFace if cache exceeds limit
      if (loadedFaces.size >= MAX_LOADED_FACES) {
        const oldestKey = loadedFaces.keys().next().value;
        if (oldestKey) {
          const oldest = loadedFaces.get(oldestKey);
          if (oldest) {
            document.fonts.delete(oldest.face);
          }
          loadedFaces.delete(oldestKey);
        }
      }

      loadedFaces.set(key, { face: loaded, familyName });
      return familyName;
    } catch {
      return 'inherit';
    } finally {
      loadingPromises.delete(key);
    }
  })();

  loadingPromises.set(key, promise);
  return promise;
}

export interface ParsedGoogleVariant {
  raw: string;
  weight: number;
  italic: boolean;
  label: string;
}

const WEIGHT_NAMES: Record<number, string> = {
  100: 'Thin',
  200: 'ExtraLight',
  300: 'Light',
  400: 'Regular',
  500: 'Medium',
  600: 'SemiBold',
  700: 'Bold',
  800: 'ExtraBold',
  900: 'Black',
};

export function parseGoogleVariants(variants: string[]): ParsedGoogleVariant[] {
  const seen = new Set<string>();
  const parsed: ParsedGoogleVariant[] = [];

  for (const raw of variants) {
    const clean = raw.trim().toLowerCase();
    let weight = 400;
    let italic = false;

    if (clean === 'italic' || clean === '400italic') {
      weight = 400;
      italic = true;
    } else if (clean === 'regular' || clean === '400') {
      weight = 400;
      italic = false;
    } else {
      const m = /^(\d{3})(italic)?$/.exec(clean);
      if (m) {
        weight = Math.min(1000, Math.max(100, parseInt(m[1], 10)));
        italic = Boolean(m[2]);
      }
    }

    const key = `${italic ? 1 : 0}:${weight}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const baseName = WEIGHT_NAMES[weight] || `${weight}`;
    const label = italic ? (weight === 400 ? 'Italic' : `${baseName} Italic`) : baseName;
    parsed.push({ raw, weight, italic, label });
  }

  if (parsed.length === 0) {
    parsed.push({ raw: 'regular', weight: 400, italic: false, label: 'Regular' });
  }

  return parsed.sort((a, b) => a.weight - b.weight || Number(a.italic) - Number(b.italic));
}

const loadedGoogleUrls = new Set<string>();

export function ensureGoogleFontStylesheet(family: string, variants?: string[]): void {
  const encFamily = encodeURIComponent(family).replace(/%20/g, '+');
  let familyParam = encFamily;

  if (variants && variants.length > 0) {
    const parsed = parseGoogleVariants(variants);
    const hasItalic = parsed.some((v) => v.italic);
    const hasNonRegular = parsed.some((v) => v.weight !== 400 || v.italic);

    if (hasItalic) {
      const tuples = [...parsed]
        .sort((a, b) => Number(a.italic) - Number(b.italic) || a.weight - b.weight)
        .map((v) => `${v.italic ? 1 : 0},${v.weight}`);
      familyParam = `${encFamily}:ital,wght@${tuples.join(';')}`;
    } else if (hasNonRegular) {
      const weights = parsed.map((v) => v.weight);
      familyParam = `${encFamily}:wght@${weights.join(';')}`;
    }
  }

  const href = `https://fonts.googleapis.com/css2?family=${familyParam}&display=swap`;
  if (loadedGoogleUrls.has(href)) return;
  loadedGoogleUrls.add(href);

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}
