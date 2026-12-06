import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';

interface StepperNumberInputProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  unit?: string;
  decimals?: number;
  ariaLabel: string;
  inputClassName?: string;
  containerClassName?: string;
}

function roundToPrecision(val: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

export function StepperNumberInput({
  value,
  onChange,
  min,
  max,
  step,
  unit,
  decimals = 0,
  ariaLabel,
  inputClassName,
  containerClassName,
}: StepperNumberInputProps) {
  const [focused, setFocused] = React.useState(false);
  const [draft, setDraft] = React.useState(() =>
    decimals > 0 ? value.toFixed(decimals) : String(Math.round(value))
  );

  React.useEffect(() => {
    if (!focused) {
      setDraft(decimals > 0 ? value.toFixed(decimals) : String(Math.round(value)));
    }
  }, [value, decimals, focused]);

  const commit = (rawValue: string) => {
    const parsed = decimals > 0 ? parseFloat(rawValue) : parseInt(rawValue, 10);
    if (!Number.isNaN(parsed)) {
      const clamped = roundToPrecision(Math.min(max, Math.max(min, parsed)), decimals);
      onChange(clamped);
      setDraft(decimals > 0 ? clamped.toFixed(decimals) : String(clamped));
    } else {
      setDraft(decimals > 0 ? value.toFixed(decimals) : String(Math.round(value)));
    }
  };

  const stepBy = (delta: number) => {
    const next = roundToPrecision(Math.min(max, Math.max(min, value + delta)), decimals);
    onChange(next);
    setDraft(decimals > 0 ? next.toFixed(decimals) : String(next));
  };

  return (
    <div
      className={cn(
        'inline-flex h-6 items-center overflow-hidden rounded-lg bg-muted/85 transition-colors focus-within:bg-accent/70',
        containerClassName
      )}
    >
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={draft}
        aria-label={`${ariaLabel} value`}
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
            onChange(roundToPrecision(parsed, decimals));
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit(draft);
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setDraft(decimals > 0 ? value.toFixed(decimals) : String(Math.round(value)));
            e.currentTarget.blur();
          }
        }}
        className={cn(
          'no-native-spin h-full w-10 bg-transparent pl-1.5 pr-0.5 text-right font-mono text-[11px] font-medium text-foreground outline-none tabular-nums',
          inputClassName
        )}
      />
      {unit && <span className="pr-1 font-mono text-[10px] text-muted-foreground">{unit}</span>}
      <div className="flex h-full flex-col border-l border-border/70">
        <button
          type="button"
          tabIndex={-1}
          onClick={() => stepBy(step)}
          aria-label={`Increase ${ariaLabel.toLowerCase()}`}
          className="flex flex-1 items-center justify-center px-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <ChevronUp className="h-2.5 w-2.5" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          onClick={() => stepBy(-step)}
          aria-label={`Decrease ${ariaLabel.toLowerCase()}`}
          className="flex flex-1 items-center justify-center px-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <ChevronDown className="h-2.5 w-2.5" />
        </button>
      </div>
    </div>
  );
}

interface LabeledSliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  unit?: string;
  decimals?: number;
  ariaLabel: string;
  className?: string;
}

export function LabeledSlider({
  label,
  value,
  onChange,
  min,
  max,
  step,
  unit,
  decimals = 0,
  ariaLabel,
  className,
}: LabeledSliderProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{label}</span>
        <StepperNumberInput
          value={value}
          onChange={onChange}
          min={min}
          max={max}
          step={step}
          unit={unit}
          decimals={decimals}
          ariaLabel={ariaLabel}
        />
      </div>
      <Slider
        value={[value]}
        onValueChange={([v]) => onChange(v)}
        min={min}
        max={max}
        step={step}
        ariaLabel={ariaLabel}
      />
    </div>
  );
}

interface VariantsTypographySlidersProps {
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  lineHeight: number;
  onLineHeightChange: (height: number) => void;
}

export function VariantsTypographySliders({
  fontSize,
  onFontSizeChange,
  lineHeight,
  onLineHeightChange,
}: VariantsTypographySlidersProps) {
  return (
    <div className="flex flex-wrap items-center gap-5">
      <LabeledSlider
        label="Size"
        value={fontSize}
        onChange={onFontSizeChange}
        min={8}
        max={180}
        step={1}
        unit="px"
        ariaLabel="Variants font size"
        className="w-40 sm:w-48"
      />
      <LabeledSlider
        label="Line height"
        value={lineHeight}
        onChange={onLineHeightChange}
        min={0.8}
        max={3.0}
        step={0.05}
        decimals={2}
        ariaLabel="Variants line height"
        className="w-40 sm:w-48"
      />
    </div>
  );
}
