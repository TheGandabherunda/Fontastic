import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { FontItem, GoogleFontItem } from '@shared/types';
import { CustomDropdown } from '@/components/ui/custom-dropdown';
import { ensureGoogleFontStylesheet, loadFontFace, parseGoogleVariants } from '@/lib/fontPreview';
import { useFontStore } from '@/stores/fontStore';

const WATERFALL_SIZES = [10, 12, 14, 16, 18, 21, 24, 30, 36, 48, 60, 72];

interface WaterfallViewProps {
  localFont?: FontItem;
  familyFonts?: FontItem[];
  googleItem?: GoogleFontItem;
}

export function WaterfallView({ localFont, familyFonts, googleItem }: WaterfallViewProps) {
  const { sampleText, variableAxes, featureSettings, googleFontsOffline } = useFontStore(
    useShallow((s) => ({
      sampleText: s.sampleText,
      variableAxes: s.variableAxes,
      featureSettings: s.featureSettings,
      googleFontsOffline: s.googleFontsOffline,
    }))
  );

  const [customText, setCustomText] = React.useState('');
  const [selectedLocalId, setSelectedLocalId] = React.useState<string>(() =>
    localFont ? String(localFont.id) : ''
  );
  const [loadedFamily, setLoadedFamily] = React.useState('inherit');

  const parsedGoogleVariants = React.useMemo(
    () => (googleItem ? parseGoogleVariants(googleItem.variants) : []),
    [googleItem]
  );
  const [selectedGoogleVariant, setSelectedGoogleVariant] = React.useState<string>(() => {
    const def = parsedGoogleVariants.find((v) => v.weight === 400 && !v.italic);
    return def?.raw ?? parsedGoogleVariants[0]?.raw ?? 'regular';
  });

  React.useEffect(() => {
    if (localFont) setSelectedLocalId(String(localFont.id));
  }, [localFont]);

  const activeLocal = React.useMemo(() => {
    if (!localFont) return null;
    const list = familyFonts && familyFonts.length > 0 ? familyFonts : [localFont];
    return list.find((f) => String(f.id) === selectedLocalId) ?? localFont;
  }, [localFont, familyFonts, selectedLocalId]);

  React.useEffect(() => {
    if (!activeLocal) return;
    let active = true;
    void loadFontFace(activeLocal.id, activeLocal.file_path).then((name) => {
      if (active) setLoadedFamily(name);
    });
    return () => {
      active = false;
    };
  }, [activeLocal]);

  React.useEffect(() => {
    if (googleItem && !googleFontsOffline && !googleItem.isActive) {
      ensureGoogleFontStylesheet(googleItem.family, googleItem.variants);
    }
  }, [googleItem, googleFontsOffline]);

  const activeGoogleVariant =
    parsedGoogleVariants.find((v) => v.raw === selectedGoogleVariant) ?? parsedGoogleVariants[0];

  const variationSettings = Object.entries(variableAxes)
    .map(([tag, val]) => `"${tag}" ${val}`)
    .join(', ');

  const displayText =
    customText.trim() || sampleText || activeLocal?.family || googleItem?.family || 'Fontastic';

  const specimenCss: React.CSSProperties = activeLocal
    ? {
        fontFamily: `"${loadedFamily}", sans-serif`,
        fontFeatureSettings: featureSettings || undefined,
        fontVariationSettings: variationSettings || undefined,
      }
    : {
        fontFamily: `"${googleItem?.family || 'sans-serif'}", sans-serif`,
        fontWeight: activeGoogleVariant?.weight ?? 400,
        fontStyle: activeGoogleVariant?.italic ? 'italic' : 'normal',
        fontVariationSettings: variationSettings || undefined,
      };

  return (
    <div className="space-y-4" data-testid="waterfall-view">
      <div className="flex flex-wrap items-center gap-2.5">
        <input
          type="text"
          value={customText}
          onChange={(e) => setCustomText(e.target.value)}
          placeholder={sampleText || 'Type waterfall preview text...'}
          aria-label="Waterfall custom sample text"
          className="h-8 flex-1 min-w-[200px] rounded-xl bg-card px-3 text-xs text-foreground outline-none ring-1 ring-border focus:ring-foreground/30"
        />

        {activeLocal && familyFonts && familyFonts.length > 1 && (
          <div className="w-48 shrink-0">
            <CustomDropdown
              value={String(activeLocal.id)}
              onChange={setSelectedLocalId}
              options={familyFonts.map((v) => ({
                value: String(v.id),
                label: `${v.subfamily || 'Regular'} (${v.weight || 400})`,
              }))}
              searchPlaceholder="Select style..."
              ariaLabel="Waterfall style"
            />
          </div>
        )}

        {googleItem && parsedGoogleVariants.length > 1 && (
          <div className="w-48 shrink-0">
            <CustomDropdown
              value={activeGoogleVariant?.raw ?? 'regular'}
              onChange={setSelectedGoogleVariant}
              options={parsedGoogleVariants.map((v) => ({
                value: v.raw,
                label: `${v.label} (${v.weight})`,
              }))}
              searchPlaceholder="Select style..."
              ariaLabel="Waterfall Google style"
            />
          </div>
        )}
      </div>

      <div className="divide-y divide-border rounded-2xl bg-card px-4 py-1">
        {WATERFALL_SIZES.map((px) => (
          <div key={px} className="flex items-baseline gap-4 py-2.5">
            <span className="w-11 shrink-0 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
              {px}px
            </span>
            <div
              className="flex-1 min-w-0 truncate text-foreground"
              style={{
                ...specimenCss,
                fontSize: `${px}px`,
                lineHeight: 1.35,
              }}
            >
              {displayText}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
