import React from 'react';
import { Globe, Power, RotateCcw, WifiOff } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import type { GoogleFontItem } from '@shared/types';
import { LogoSpinner } from '@/components/ui/Logo';
import { Slider } from '@/components/ui/slider';
import { VariantsTypographySliders } from '@/components/ui/specimen-controls';
import { WaterfallView } from '@/components/detail/WaterfallView';
import { ensureGoogleFontStylesheet, parseGoogleVariants } from '@/lib/fontPreview';
import { cn } from '@/lib/utils';
import { useFontStore, type DetailTab } from '@/stores/fontStore';

interface GoogleFontDetailBodyProps {
  item: GoogleFontItem;
  activeTab: DetailTab;
}

export function GoogleFontDetailBody({ item, activeTab }: GoogleFontDetailBodyProps) {
  const {
    sampleText,
    detailFontSize,
    detailLineHeight,
    googleFontsOffline,
    downloadingGoogleFamily,
    activateGoogleFont,
    openGoogleFontPreview,
    variableAxes,
    setDetailFontSize,
    setDetailLineHeight,
    setVariableAxis,
  } = useFontStore(
    useShallow((s) => ({
      sampleText: s.sampleText,
      detailFontSize: s.detailFontSize,
      detailLineHeight: s.detailLineHeight,
      googleFontsOffline: s.googleFontsOffline,
      downloadingGoogleFamily: s.downloadingGoogleFamily,
      activateGoogleFont: s.activateGoogleFont,
      openGoogleFontPreview: s.openGoogleFontPreview,
      variableAxes: s.variableAxes,
      setDetailFontSize: s.setDetailFontSize,
      setDetailLineHeight: s.setDetailLineHeight,
      setVariableAxis: s.setVariableAxis,
    }))
  );

  const parsedVariants = React.useMemo(() => parseGoogleVariants(item.variants), [item.variants]);
  const [selectedVariantKey, setSelectedVariantKey] = React.useState<string>('regular');

  React.useEffect(() => {
    const def =
      parsedVariants.find((v) => v.weight === 400 && !v.italic) ?? parsedVariants[0] ?? null;
    setSelectedVariantKey(def ? def.raw : 'regular');
  }, [item.family, parsedVariants]);

  React.useEffect(() => {
    if (!googleFontsOffline && !item.isActive) {
      ensureGoogleFontStylesheet(item.family, item.variants);
    }
  }, [item.family, item.variants, item.isActive, googleFontsOffline]);

  const activeVariant =
    parsedVariants.find((v) => v.raw === selectedVariantKey) ?? parsedVariants[0];

  const specimenLine = sampleText || item.family;

  const isDownloading = downloadingGoogleFamily === item.family;

  if (activeTab === 'variants') {
    return (
      <div className="space-y-4">
        {googleFontsOffline && (
          <div className="flex items-center gap-2 rounded-xl bg-amber-500/12 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span>
              Offline catalog mode: connect to the internet to stream full preview weights.
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Weights & Variants ({parsedVariants.length})
            </h3>
            <span className="text-[11px] text-muted-foreground">
              Click a variant to open it in Preview
            </span>
          </div>

          <VariantsTypographySliders
            fontSize={detailFontSize}
            onFontSizeChange={setDetailFontSize}
            lineHeight={detailLineHeight}
            onLineHeightChange={setDetailLineHeight}
          />
        </div>

        <div className="space-y-2.5">
          {parsedVariants.map((variant) => {
            const isSelected = variant.raw === activeVariant.raw;
            return (
              <div
                key={variant.raw}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSelectedVariantKey(variant.raw);
                  openGoogleFontPreview(item, variant);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedVariantKey(variant.raw);
                    openGoogleFontPreview(item, variant);
                  }
                }}
                className={cn(
                  'w-full rounded-xl p-4 text-left transition-colors cursor-pointer select-none outline-none',
                  isSelected ? 'bg-accent' : 'bg-card hover:bg-accent/55'
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground tabular-nums">
                    {variant.weight}
                  </span>
                  <span className="truncate text-xs font-semibold text-foreground">
                    {variant.label}
                  </span>
                  {variant.italic && (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] italic text-muted-foreground">
                      Italic
                    </span>
                  )}
                </div>
                <div
                  className="mt-3 overflow-x-auto break-words text-foreground"
                  style={{
                    fontFamily: `"${item.family}", sans-serif`,
                    fontWeight: variant.weight,
                    fontStyle: variant.italic ? 'italic' : 'normal',
                    fontSize: `${detailFontSize}px`,
                    lineHeight: detailLineHeight,
                  }}
                >
                  {specimenLine}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (activeTab === 'waterfall') {
    return <WaterfallView googleItem={item} />;
  }

  if (activeTab === 'axes') {
    if (item.axes.length === 0) {
      return (
        <div className="flex h-40 items-center justify-center text-center text-xs text-muted-foreground">
          This Google Font does not report variable axes.
        </div>
      );
    }

    const resetGoogleAxes = () => {
      for (const axis of item.axes) {
        setVariableAxis(
          axis.tag,
          axis.tag === 'wght' ? Math.max(axis.min, Math.min(axis.max, 400)) : axis.min
        );
      }
    };

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Adjust variable axes for the live Google Font preview.
          </p>
          <button
            type="button"
            onClick={resetGoogleAxes}
            className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-1 text-[11px] hover:bg-accent"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
        <div className="space-y-4">
          {item.axes.map((axis) => {
            const fallback =
              axis.tag === 'wght' ? Math.max(axis.min, Math.min(axis.max, 400)) : axis.min;
            const val = variableAxes[axis.tag] ?? fallback;
            const step = Math.max(0.1, (axis.max - axis.min) / 100);
            return (
              <div key={axis.tag} className="space-y-1.5 rounded-xl bg-card p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-medium">{axis.tag}</span>
                  <span className="font-mono text-xs">{Number(val).toFixed(1)}</span>
                </div>
                <Slider
                  value={[val]}
                  onValueChange={([v]) => setVariableAxis(axis.tag, v)}
                  min={axis.min}
                  max={axis.max}
                  step={step}
                />
                <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                  <span>{axis.min}</span>
                  <span>{axis.max}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (activeTab === 'features' || activeTab === 'glyphs') {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-card p-8 text-center">
        <Globe className="h-6 w-6 text-foreground" />
        <div className="space-y-1 max-w-md">
          <p className="text-sm font-semibold text-foreground">
            Activate "{item.family}" to inspect{' '}
            {activeTab === 'glyphs' ? 'all glyphs' : 'OpenType features'}
          </p>
          <p className="text-xs text-muted-foreground">
            Fontastic reads complete OpenType tables, glyph maps, and font metadata once "
            {item.family}" is activated.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void activateGoogleFont(item.family)}
          disabled={isDownloading}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          {isDownloading ? (
            <LogoSpinner className="h-3.5 w-3.5" />
          ) : (
            <Power className="h-3.5 w-3.5" />
          )}
          <span>{isDownloading ? 'Activating...' : 'Activate Font'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 text-xs">
      <div className="space-y-1.5">
        <div className="font-semibold text-foreground">Supported Scripts / Subsets</div>
        <div className="flex flex-wrap gap-1">
          {item.subsets.map((subset) => (
            <span
              key={subset}
              className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
            >
              {subset}
            </span>
          ))}
        </div>
      </div>

      <dl className="divide-y divide-border rounded-xl bg-card">
        {[
          ['Family', item.family],
          ['Category', item.category],
          ['Designer', item.designer || 'Google Fonts'],
          ['License', item.license || 'Open Font License'],
          ['Popularity Rank', item.popularity ? `#${item.popularity}` : null],
          ['Catalog Variants', item.variants.join(', ')],
          ['Status', item.isActive ? 'Active' : 'Available on Google Fonts'],
        ].map(([label, val]) => (
          <div key={String(label)} className="grid grid-cols-3 gap-2 px-3 py-2">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="col-span-2 break-all font-mono text-[11px] text-foreground">
              {val || '—'}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
