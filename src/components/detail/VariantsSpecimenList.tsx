import React from 'react';
import { Power } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import type { FontItem, VariableAxis } from '@shared/types';
import { VariantsTypographySliders } from '@/components/ui/specimen-controls';
import { loadFontFace } from '@/lib/fontPreview';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

const WEIGHT_STOPS: Array<{ weight: number; label: string }> = [
  { weight: 100, label: 'Thin' },
  { weight: 200, label: 'ExtraLight' },
  { weight: 300, label: 'Light' },
  { weight: 400, label: 'Regular' },
  { weight: 500, label: 'Medium' },
  { weight: 600, label: 'SemiBold' },
  { weight: 700, label: 'Bold' },
  { weight: 800, label: 'ExtraBold' },
  { weight: 900, label: 'Black' },
];

interface VariantRowProps {
  variant: FontItem;
  isSelected: boolean;
  sampleLine: string;
  fontSize: number;
  lineHeight: number;
  onSelect: (variant: FontItem) => void;
}

const VariantRow = React.memo(function VariantRow({
  variant,
  isSelected,
  sampleLine,
  fontSize,
  lineHeight,
  onSelect,
}: VariantRowProps) {
  const toggleActivation = useFontStore((s) => s.toggleActivation);
  const isActivated = useFontStore((s) => s.activatedFonts.includes(variant.id));

  const [loadedFamily, setLoadedFamily] = React.useState('inherit');

  React.useEffect(() => {
    let active = true;
    void loadFontFace(variant.id, variant.file_path).then((familyName) => {
      if (active) setLoadedFamily(familyName);
    });
    return () => {
      active = false;
    };
  }, [variant.id, variant.file_path]);

  const isWindowsInstalled = variant.installed_in_windows === 1;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(variant)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(variant);
        }
      }}
      className={cn(
        'group rounded-xl p-4 transition-colors cursor-pointer select-none outline-none',
        isSelected ? 'bg-accent' : 'bg-card hover:bg-accent/55'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground tabular-nums">
            {variant.weight || 400}
          </span>
          <span className="truncate text-xs font-semibold text-foreground">
            {variant.subfamily || 'Regular'}
          </span>
          {variant.italic === 1 && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] italic text-muted-foreground">
              Italic
            </span>
          )}
          {variant.is_variable === 1 && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold uppercase text-foreground">
              VAR
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void toggleActivation(variant.id);
            }}
            disabled={isWindowsInstalled}
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium transition-colors',
              isWindowsInstalled
                ? 'bg-muted text-muted-foreground cursor-not-allowed opacity-60'
                : isActivated
                  ? 'bg-foreground text-background hover:opacity-90'
                  : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
            )}
            title={
              isWindowsInstalled
                ? 'Already installed in Windows'
                : isActivated
                  ? 'Deactivate style'
                  : 'Activate style'
            }
          >
            <Power className="h-2.5 w-2.5" />
            <span>{isWindowsInstalled ? 'System' : isActivated ? 'Active' : 'Activate'}</span>
          </button>
        </div>
      </div>

      <div
        className="mt-3 overflow-x-auto break-words text-foreground"
        style={{
          fontFamily: `"${loadedFamily}", sans-serif`,
          fontSize: `${fontSize}px`,
          lineHeight,
        }}
      >
        {sampleLine}
      </div>
    </div>
  );
});

interface VariantsSpecimenListProps {
  selectedFont: FontItem;
  familyFonts: FontItem[];
}

export function VariantsSpecimenList({ selectedFont, familyFonts }: VariantsSpecimenListProps) {
  const {
    sampleText,
    detailFontSize,
    detailLineHeight,
    variableAxes,
    openFontPreview,
    setDetailFontSize,
    setDetailLineHeight,
    setVariableAxis,
  } = useFontStore(
    useShallow((s) => ({
      sampleText: s.sampleText,
      detailFontSize: s.detailFontSize,
      detailLineHeight: s.detailLineHeight,
      variableAxes: s.variableAxes,
      openFontPreview: s.openFontPreview,
      setDetailFontSize: s.setDetailFontSize,
      setDetailLineHeight: s.setDetailLineHeight,
      setVariableAxis: s.setVariableAxis,
    }))
  );
  const [selectedFamilyName, setSelectedFamilyName] = React.useState('inherit');

  React.useEffect(() => {
    let active = true;
    void loadFontFace(selectedFont.id, selectedFont.file_path).then((name) => {
      if (active) setSelectedFamilyName(name);
    });
    return () => {
      active = false;
    };
  }, [selectedFont.id, selectedFont.file_path]);

  const specimenLine = sampleText || selectedFont.family;

  const wghtAxis = React.useMemo(() => {
    if (!selectedFont.axes) return null;
    try {
      const parsed = JSON.parse(selectedFont.axes) as VariableAxis[];
      return parsed.find((a) => a.tag === 'wght') ?? null;
    } catch {
      return null;
    }
  }, [selectedFont.axes]);

  const variableStops = React.useMemo(() => {
    if (!wghtAxis || familyFonts.length > 1) return [];
    return WEIGHT_STOPS.filter((s) => s.weight >= wghtAxis.min && s.weight <= wghtAxis.max);
  }, [wghtAxis, familyFonts.length]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Weights & Variants ({familyFonts.length})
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
        {familyFonts.map((variant) => (
          <VariantRow
            key={variant.id}
            variant={variant}
            isSelected={variant.id === selectedFont.id}
            sampleLine={specimenLine}
            fontSize={detailFontSize}
            lineHeight={detailLineHeight}
            onSelect={(v) => void openFontPreview(v)}
          />
        ))}
      </div>

      {variableStops.length > 0 && (
        <div className="space-y-2 pt-3 border-t border-border">
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Variable Weight Stops ({wghtAxis?.min}–{wghtAxis?.max})
          </h4>
          <div className="space-y-2">
            {variableStops.map((stop) => {
              const currentWght = Math.round(variableAxes.wght ?? wghtAxis?.default ?? 400);
              const isActiveStop = Math.abs(currentWght - stop.weight) < 25;
              return (
                <button
                  key={stop.weight}
                  type="button"
                  onClick={() => setVariableAxis('wght', stop.weight)}
                  className={cn(
                    'w-full rounded-xl p-3 text-left transition-colors',
                    isActiveStop ? 'bg-accent' : 'bg-card hover:bg-accent/55'
                  )}
                >
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono font-semibold text-foreground tabular-nums">
                      {stop.weight}
                    </span>
                    <span className="font-medium text-foreground">{stop.label}</span>
                  </div>
                  <div
                    className="mt-2 overflow-x-auto break-words text-foreground"
                    style={{
                      fontFamily: `"${selectedFamilyName}", sans-serif`,
                      fontVariationSettings: `"wght" ${stop.weight}`,
                      fontSize: `${detailFontSize}px`,
                      lineHeight: detailLineHeight,
                    }}
                  >
                    {specimenLine}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
