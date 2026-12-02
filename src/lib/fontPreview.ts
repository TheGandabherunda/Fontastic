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

const loadedGoogleStyles = new Set<string>();

export function ensureGoogleFontStylesheet(family: string): void {
  if (loadedGoogleStyles.has(family)) return;
  loadedGoogleStyles.add(family);

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}&display=swap`;
  document.head.appendChild(link);
}
