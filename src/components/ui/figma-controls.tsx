import React from 'react';
import { ChevronDown } from 'lucide-react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

function roundPrecision(val: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

interface FigmaScrubInputProps {
  label?: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  unit?: string;
  decimals?: number;
  icon: React.ReactNode;
  ariaLabel: string;
  presets?: number[];
  className?: string;
}

/**
 * Figma-style compact property input with an interactive horizontal drag-scrub icon,
 * inline numeric editing, ArrowUp/ArrowDown stepping, and optional quick presets.
 */
export function FigmaScrubInput({
  label,
  value,
  onChange,
  min,
  max,
  step,
  unit,
  decimals = 0,
  icon,
  ariaLabel,
  presets,
  className,
}: FigmaScrubInputProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const presetMenuRef = React.useRef<HTMLDivElement>(null);
  const [focused, setFocused] = React.useState(false);
  const [scrubbing, setScrubbing] = React.useState(false);
  const [presetsOpen, setPresetsOpen] = React.useState(false);
  const [presetCoords, setPresetCoords] = React.useState<{
    left: number;
    top: number;
    width: number;
  } | null>(null);
  const [draft, setDraft] = React.useState(() =>
    decimals > 0 ? value.toFixed(decimals) : String(Math.round(value))
  );

  React.useEffect(() => {
    if (!focused) {
      setDraft(decimals > 0 ? value.toFixed(decimals) : String(Math.round(value)));
    }
  }, [value, decimals, focused]);

  const clampValue = React.useCallback(
    (rawNum: number) => roundPrecision(Math.min(max, Math.max(min, rawNum)), decimals),
    [min, max, decimals]
  );

  const commit = (raw: string) => {
    const parsed = decimals > 0 ? parseFloat(raw) : parseInt(raw, 10);
    if (!Number.isNaN(parsed)) {
      const next = clampValue(parsed);
      onChange(next);
      setDraft(decimals > 0 ? next.toFixed(decimals) : String(next));
    } else {
      setDraft(decimals > 0 ? value.toFixed(decimals) : String(Math.round(value)));
    }
  };

  const handleScrubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX;
    const startVal = value;
    const pixelsPerStep = decimals > 0 ? 6 : 3;
    setScrubbing(true);
    document.body.style.cursor = 'ew-resize';

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const multiplier = ev.shiftKey ? 5 : 1;
      const stepsDelta = Math.round(dx / pixelsPerStep) * multiplier;
      const next = clampValue(startVal + stepsDelta * step);
      onChange(next);
    };

    const onUp = () => {
      setScrubbing(false);
      document.body.style.cursor = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  React.useEffect(() => {
    if (!presetsOpen) return;
    const updateRect = () => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) {
        setPresetCoords({
          left: rect.left,
          top: rect.bottom + 4,
          width: Math.max(rect.width, 84),
        });
      }
    };
    updateRect();
    const onDown = (ev: MouseEvent) => {
      const t = ev.target as Node | null;
      if (t && !containerRef.current?.contains(t) && !presetMenuRef.current?.contains(t)) {
        setPresetsOpen(false);
      }
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setPresetsOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect, true);
    };
  }, [presetsOpen]);

  return (
    <div className={cn('space-y-1', className)}>
      {label && (
        <span className="block text-[10.5px] font-medium text-muted-foreground">{label}</span>
      )}
      <div
        ref={containerRef}
        className={cn(
          'flex h-8 items-center overflow-hidden rounded-lg bg-muted/80 transition-colors hover:bg-muted focus-within:bg-background focus-within:ring-1 focus-within:ring-foreground/35',
          scrubbing && 'bg-background ring-1 ring-foreground/40'
        )}
      >
        <div
          onPointerDown={handleScrubPointerDown}
          title={`Drag horizontally to scrub ${ariaLabel.toLowerCase()}`}
          aria-hidden="true"
          className="flex h-full shrink-0 cursor-ew-resize items-center justify-center pl-2 pr-1.5 text-muted-foreground transition-colors hover:text-foreground select-none touch-none"
        >
          {icon}
        </div>

        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={draft}
          aria-label={ariaLabel}
          onFocus={(e) => {
            setFocused(true);
            e.currentTarget.select();
          }}
          onBlur={() => {
            setFocused(false);
            commit(draft);
          }}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            const parsed = decimals > 0 ? parseFloat(raw) : parseInt(raw, 10);
            if (!Number.isNaN(parsed) && parsed >= min && parsed <= max) {
              onChange(clampValue(parsed));
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commit(draft);
              e.currentTarget.blur();
            } else if (e.key === 'Escape') {
              setDraft(decimals > 0 ? value.toFixed(decimals) : String(Math.round(value)));
              e.currentTarget.blur();
            } else if (e.key === 'ArrowUp' && e.shiftKey) {
              e.preventDefault();
              onChange(clampValue(value + step * 5));
            } else if (e.key === 'ArrowDown' && e.shiftKey) {
              e.preventDefault();
              onChange(clampValue(value - step * 5));
            }
          }}
          className="no-native-spin h-full min-w-0 flex-1 bg-transparent pr-1 font-mono text-[11.5px] font-medium text-foreground outline-none tabular-nums"
        />

        {unit && (
          <span className="shrink-0 pr-1.5 font-mono text-[10px] text-muted-foreground select-none">
            {unit}
          </span>
        )}

        {presets && presets.length > 0 && (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setPresetsOpen((prev) => !prev)}
            aria-label={`${ariaLabel} presets`}
            aria-expanded={presetsOpen}
            className="flex h-full shrink-0 items-center justify-center border-l border-border/60 px-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ChevronDown className="h-3 w-3" />
          </button>
        )}
      </div>

      {presets &&
        presets.length > 0 &&
        presetsOpen &&
        presetCoords &&
        createPortal(
          <div
            ref={presetMenuRef}
            style={{
              position: 'fixed',
              left: `${presetCoords.left}px`,
              top: `${presetCoords.top}px`,
              width: `${presetCoords.width}px`,
              zIndex: 70,
            }}
            className="max-h-48 overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl"
          >
            {presets.map((preset) => {
              const formatted =
                decimals > 0 ? preset.toFixed(decimals) : String(Math.round(preset));
              const active = Math.abs(preset - value) < 0.001;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    onChange(clampValue(preset));
                    setPresetsOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center justify-between rounded-lg px-2 py-1 font-mono text-[11px] transition-colors',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'text-foreground hover:bg-accent'
                  )}
                >
                  <span>{formatted}</span>
                  {unit && <span className="text-[10px] opacity-70">{unit}</span>}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
