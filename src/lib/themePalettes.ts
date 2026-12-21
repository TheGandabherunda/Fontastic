import React from 'react';
import { useFontStore } from '@/stores/fontStore';

export interface AdaptiveColorToken {
  id: string;
  label: string;
  light: string;
  dark: string;
}

export const TAG_COLOR_TOKENS: AdaptiveColorToken[] = [
  { id: 'neutral', label: 'Neutral', light: '#18181B', dark: '#FAFAFA' },
  { id: 'red', label: 'Crimson', light: '#DC2626', dark: '#EF4444' },
  { id: 'orange', label: 'Orange', light: '#EA580C', dark: '#F97316' },
  { id: 'amber', label: 'Gold', light: '#D97706', dark: '#F59E0B' },
  { id: 'green', label: 'Emerald', light: '#15803D', dark: '#22C55E' },
  { id: 'teal', label: 'Teal', light: '#0F766E', dark: '#14B8A6' },
  { id: 'blue', label: 'Cobalt', light: '#1D4ED8', dark: '#3B82F6' },
  { id: 'purple', label: 'Violet', light: '#6D28D9', dark: '#8B5CF6' },
  { id: 'pink', label: 'Magenta', light: '#BE185D', dark: '#EC4899' },
];

export const PREVIEW_TEXT_COLORS: AdaptiveColorToken[] = [
  { id: 'white', label: 'White', light: '#FFFFFF', dark: '#FFFFFF' },
  { id: 'black', label: 'Black', light: '#000000', dark: '#000000' },
  { id: 'red', label: 'Crimson', light: '#DC2626', dark: '#EF4444' },
  { id: 'orange', label: 'Orange', light: '#EA580C', dark: '#F97316' },
  { id: 'amber', label: 'Gold', light: '#D97706', dark: '#F59E0B' },
  { id: 'green', label: 'Emerald', light: '#15803D', dark: '#22C55E' },
  { id: 'teal', label: 'Teal', light: '#0F766E', dark: '#14B8A6' },
  { id: 'blue', label: 'Cobalt', light: '#1D4ED8', dark: '#3B82F6' },
  { id: 'purple', label: 'Violet', light: '#6D28D9', dark: '#8B5CF6' },
  { id: 'pink', label: 'Magenta', light: '#BE185D', dark: '#EC4899' },
];

export const PREVIEW_BG_COLORS: AdaptiveColorToken[] = [
  { id: 'white', label: 'White', light: '#FFFFFF', dark: '#FFFFFF' },
  { id: 'black', label: 'Black', light: '#000000', dark: '#000000' },
  { id: 'navy', label: 'Royal Navy', light: '#1E3A8A', dark: '#172554' },
  { id: 'blue', label: 'Cobalt', light: '#2563EB', dark: '#1D4ED8' },
  { id: 'emerald', label: 'Forest', light: '#14532D', dark: '#064E3B' },
  { id: 'crimson', label: 'Crimson', light: '#991B1B', dark: '#7F1D1D' },
  { id: 'purple', label: 'Plum', light: '#5B21B6', dark: '#4C1D95' },
  { id: 'amber', label: 'Ochre', light: '#D97706', dark: '#92400E' },
  { id: 'teal', label: 'Deep Teal', light: '#115E59', dark: '#134E4A' },
];

const LEGACY_NEUTRAL_HEXES = new Set(['#171717', '#0a0a0a', '#0d0d0d', '#ffffff', '#fafafa']);

export function isColorDarkHex(hex: string): boolean {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return true;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 140;
}

export function resolveTagColor(
  stored: string | null | undefined,
  resolvedTheme: 'light' | 'dark'
): string {
  if (!stored) return TAG_COLOR_TOKENS[0][resolvedTheme];
  const normalized = stored.trim().toLowerCase();
  const byId = TAG_COLOR_TOKENS.find((t) => t.id === normalized);
  if (byId) return byId[resolvedTheme];
  if (LEGACY_NEUTRAL_HEXES.has(normalized)) {
    return TAG_COLOR_TOKENS[0][resolvedTheme];
  }
  const byHex = TAG_COLOR_TOKENS.find(
    (t) => t.light.toLowerCase() === normalized || t.dark.toLowerCase() === normalized
  );
  if (byHex) return byHex[resolvedTheme];
  return stored;
}

export function resolvePreviewTextColor(
  value: string | null | undefined,
  resolvedTheme: 'light' | 'dark'
): string {
  const adaptiveDefault = resolvedTheme === 'dark' ? '#FAFAFA' : '#09090B';
  if (!value || value === 'default') return adaptiveDefault;
  const byId = PREVIEW_TEXT_COLORS.find((t) => t.id === value);
  if (byId) return byId[resolvedTheme];
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim())) return value.trim();
  return adaptiveDefault;
}

export function resolvePreviewBgColor(
  value: string | null | undefined,
  resolvedTheme: 'light' | 'dark'
): string {
  const adaptiveDefault = resolvedTheme === 'dark' ? '#141414' : '#FFFFFF';
  if (!value || value === 'default') return adaptiveDefault;
  if (value === 'ink') return resolvedTheme === 'dark' ? '#050507' : '#09090B';
  const byId = PREVIEW_BG_COLORS.find((t) => t.id === value);
  if (byId) return byId[resolvedTheme];
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim())) return value.trim();
  return adaptiveDefault;
}

export function resolvePreviewSelectionColors(bgHex: string): { bg: string; fg: string } {
  const normalized = bgHex.trim().toLowerCase();
  // Use crisp Cobalt highlight on light or warm/ochre surfaces, vibrant Gold on dark/cool bold surfaces
  if (
    !isColorDarkHex(normalized) ||
    normalized === '#d97706' ||
    normalized === '#92400e' ||
    normalized === '#991b1b' ||
    normalized === '#7f1d1d'
  ) {
    return isColorDarkHex(normalized)
      ? { bg: '#fbbf24', fg: '#09090b' }
      : { bg: '#2563eb', fg: '#ffffff' };
  }
  return { bg: '#f59e0b', fg: '#09090b' };
}

export function useResolvedTheme(): 'light' | 'dark' {
  const theme = useFontStore((s) => s.theme);
  const [systemDark, setSystemDark] = React.useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );

  React.useEffect(() => {
    if (theme !== 'system' || typeof window === 'undefined') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemDark(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [theme]);

  if (theme === 'dark') return 'dark';
  if (theme === 'light') return 'light';
  return systemDark ? 'dark' : 'light';
}
