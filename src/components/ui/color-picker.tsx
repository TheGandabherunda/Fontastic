import { cn } from '@/lib/utils';

interface ColorPickerProps {
  color: string;
  onChange: (color: string) => void;
}

export function ColorPicker({ color, onChange }: ColorPickerProps) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="color"
        value={color}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          'h-7 w-9 rounded border border-input bg-transparent cursor-pointer p-0.5',
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
        )}
      />
      <span className="text-xs font-mono text-muted-foreground uppercase">{color}</span>
    </div>
  );
}
