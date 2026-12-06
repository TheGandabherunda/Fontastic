import React from 'react';
import { Check, Plus } from 'lucide-react';
import { isColorDarkHex, type AdaptiveColorToken } from '@/lib/themePalettes';
import { cn } from '@/lib/utils';

interface ColorSwatchPickerProps {
  options: AdaptiveColorToken[];
  value: string;
  resolvedTheme: 'light' | 'dark';
  onChange: (colorValue: string) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
  allowCustom?: boolean;
}

export function ColorSwatchPicker({
  options,
  value,
  resolvedTheme,
  onChange,
  ariaLabel,
  size = 'md',
  allowCustom = true,
}: ColorSwatchPickerProps) {
  const normalized = value.trim().toLowerCase();
  const isCustomHex =
    /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(normalized) &&
    !options.some(
      (t) => t.light.toLowerCase() === normalized || t.dark.toLowerCase() === normalized
    );

  const [customOpen, setCustomOpen] = React.useState(false);
  const currentActiveHex = isCustomHex
    ? normalized
    : (options.find((t) => t.id === normalized)?.[resolvedTheme] ?? options[0][resolvedTheme]);
  const [hexDraft, setHexDraft] = React.useState(currentActiveHex);

  React.useEffect(() => {
    setHexDraft(currentActiveHex);
  }, [currentActiveHex]);

  const applyHexDraft = (raw: string) => {
    setHexDraft(raw);
    const cleaned = raw.startsWith('#') ? raw : `#${raw}`;
    if (/^#([0-9a-f]{6})$/i.test(cleaned)) {
      onChange(cleaned.toLowerCase());
    }
  };

  return (
    <div className="space-y-2">
      <div role="radiogroup" aria-label={ariaLabel} className="flex flex-wrap items-center gap-1.5">
        {options.map((token) => {
          const hex = token[resolvedTheme];
          const isSelected = token.id === normalized;
          const darkCircle = isColorDarkHex(hex);

          return (
            <button
              key={token.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={token.label}
              title={token.label}
              onClick={() => {
                setCustomOpen(false);
                onChange(token.id);
              }}
              className={cn(
                'relative flex items-center justify-center rounded-full transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                size === 'sm' ? 'h-5 w-5' : 'h-6 w-6',
                isSelected && 'ring-2 ring-foreground ring-offset-2 ring-offset-sidebar'
              )}
              style={{
                backgroundColor: hex,
                boxShadow:
                  resolvedTheme === 'dark'
                    ? 'inset 0 0 0 1px rgba(255,255,255,0.16)'
                    : 'inset 0 0 0 1px rgba(0,0,0,0.12)',
              }}
            >
              {isSelected && (
                <Check className={cn('h-3 w-3', darkCircle ? 'text-white' : 'text-black')} />
              )}
            </button>
          );
        })}

        {allowCustom && (
          <button
            type="button"
            onClick={() => setCustomOpen((prev) => !prev)}
            aria-label={`Custom ${ariaLabel.toLowerCase()}`}
            aria-expanded={customOpen}
            title="Select custom color"
            className={cn(
              'relative flex items-center justify-center rounded-full transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              size === 'sm' ? 'h-5 w-5' : 'h-6 w-6',
              !isCustomHex && 'bg-muted text-muted-foreground hover:text-foreground',
              (isCustomHex || customOpen) &&
                'ring-2 ring-foreground ring-offset-2 ring-offset-sidebar'
            )}
            style={
              isCustomHex
                ? {
                    backgroundColor: normalized,
                    boxShadow: 'inset 0 0 0 1px rgba(128,128,128,0.25)',
                  }
                : undefined
            }
          >
            {isCustomHex ? (
              <Check
                className={cn('h-3 w-3', isColorDarkHex(normalized) ? 'text-white' : 'text-black')}
              />
            ) : (
              <Plus className="h-3 w-3" />
            )}
          </button>
        )}
      </div>

      {allowCustom && customOpen && (
        <div className="flex items-center gap-2 rounded-xl bg-muted/70 px-2.5 py-1.5">
          <label className="relative flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full">
            <span
              className="h-full w-full rounded-full"
              style={{
                backgroundColor: currentActiveHex,
                boxShadow: 'inset 0 0 0 1px rgba(128,128,128,0.28)',
              }}
            />
            <input
              type="color"
              value={currentActiveHex.length === 7 ? currentActiveHex : '#2563eb'}
              onChange={(e) => {
                const next = e.target.value.toLowerCase();
                setHexDraft(next);
                onChange(next);
              }}
              aria-label={`Custom ${ariaLabel.toLowerCase()} picker`}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
          <input
            type="text"
            value={hexDraft}
            onChange={(e) => applyHexDraft(e.target.value)}
            placeholder="#2563EB"
            aria-label={`Custom ${ariaLabel.toLowerCase()} hex`}
            className="h-6 flex-1 min-w-0 bg-transparent font-mono text-[11px] uppercase text-foreground outline-none placeholder:text-muted-foreground"
          />
        </div>
      )}
    </div>
  );
}
