import React from 'react';
import { AlignCenter, AlignJustify, AlignLeft, AlignRight } from 'lucide-react';
import type { FontItem } from '@shared/types';
import { ColorPicker } from '@/components/ui/color-picker';
import { Slider } from '@/components/ui/slider';
import { loadFontFace } from '@/lib/fontPreview';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

export function PreviewControls({ font }: { font: FontItem }) {
  const {
    previewText,
    previewFontSize,
    previewLineHeight,
    previewAlign,
    previewTextColor,
    previewBgColor,
    featureSettings,
    variableAxes,
    setPreviewText,
    setPreviewFontSize,
    setPreviewLineHeight,
    setPreviewAlign,
    setPreviewTextColor,
    setPreviewBgColor,
  } = useFontStore();

  const [loadedFamily, setLoadedFamily] = React.useState('inherit');

  React.useEffect(() => {
    let active = true;
    void loadFontFace(font.id, font.file_path).then((familyName) => {
      if (active) setLoadedFamily(familyName);
    });
    return () => {
      active = false;
    };
  }, [font.id, font.file_path]);

  const variationSettings = Object.entries(variableAxes)
    .map(([tag, val]) => `"${tag}" ${val}`)
    .join(', ');

  const previewStyle: React.CSSProperties = {
    fontFamily: `"${loadedFamily}", sans-serif`,
    fontSize: `${previewFontSize}px`,
    lineHeight: previewLineHeight,
    textAlign: previewAlign,
    color: previewTextColor,
    backgroundColor: previewBgColor,
    fontFeatureSettings: featureSettings || undefined,
    fontVariationSettings: variationSettings || undefined,
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        className="min-h-[160px] max-h-[260px] overflow-auto rounded-xl border p-5 whitespace-pre-wrap break-words"
        style={previewStyle}
      >
        {previewText}
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-xs font-medium text-muted-foreground">Custom Preview Text</label>
          <textarea
            rows={3}
            value={previewText}
            onChange={(e) => setPreviewText(e.target.value)}
            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-ring"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium">Size</span>
              <span className="font-mono text-muted-foreground">{previewFontSize}px</span>
            </div>
            <Slider
              value={[previewFontSize]}
              onValueChange={([v]) => setPreviewFontSize(v)}
              min={12}
              max={120}
              step={2}
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium">Line Height</span>
              <span className="font-mono text-muted-foreground">
                {previewLineHeight.toFixed(1)}
              </span>
            </div>
            <Slider
              value={[previewLineHeight]}
              onValueChange={([v]) => setPreviewLineHeight(v)}
              min={0.9}
              max={2.8}
              step={0.1}
            />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs font-medium">Alignment</span>
          <div className="flex gap-1 rounded-lg border p-0.5 bg-muted/40">
            {(
              [
                ['left', AlignLeft],
                ['center', AlignCenter],
                ['right', AlignRight],
                ['justify', AlignJustify],
              ] as const
            ).map(([align, Icon]) => (
              <button
                key={align}
                onClick={() => setPreviewAlign(align)}
                className={cn(
                  'rounded-md p-1.5 transition-colors',
                  previewAlign === align
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
                aria-label={`Align ${align}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="space-y-1">
            <span className="text-xs font-medium">Text Color</span>
            <ColorPicker color={previewTextColor} onChange={setPreviewTextColor} />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium">Background Color</span>
            <ColorPicker color={previewBgColor} onChange={setPreviewBgColor} />
          </div>
        </div>
      </div>
    </div>
  );
}
