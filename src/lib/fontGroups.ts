import type { FontItem } from '@shared/types';

export interface FontDisplayEntry {
  key: string;
  family: string;
  representative: FontItem;
  variants: FontItem[];
  isGroupedSet: boolean;
}

function pickRepresentativeFont(sortedVariants: FontItem[]): FontItem {
  return (
    sortedVariants.find((f) => (f.weight || 400) === 400 && f.italic === 0) ??
    sortedVariants.find((f) => f.italic === 0) ??
    sortedVariants[0]
  );
}

/**
 * Groups indexed font rows into family sets by default, or returns each weight/style
 * as an individual entry when showVariantsSeparately is enabled.
 */
export function buildFontDisplayEntries(
  fonts: FontItem[],
  showVariantsSeparately: boolean
): FontDisplayEntry[] {
  if (showVariantsSeparately) {
    return fonts.map((font) => ({
      key: String(font.id),
      family: font.family,
      representative: font,
      variants: [font],
      isGroupedSet: false,
    }));
  }

  const buckets = new Map<string, FontItem[]>();
  for (const font of fonts) {
    const key = font.family.trim().toLowerCase() || `__font_${font.id}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.push(font);
    } else {
      buckets.set(key, [font]);
    }
  }

  const entries: FontDisplayEntry[] = [];
  for (const [key, group] of buckets.entries()) {
    const sorted = [...group].sort(
      (a, b) =>
        (a.weight || 400) - (b.weight || 400) ||
        (a.italic || 0) - (b.italic || 0) ||
        (a.subfamily || '').localeCompare(b.subfamily || '')
    );
    const representative = pickRepresentativeFont(sorted);
    entries.push({
      key,
      family: representative.family,
      representative,
      variants: sorted,
      isGroupedSet: true,
    });
  }

  return entries;
}
