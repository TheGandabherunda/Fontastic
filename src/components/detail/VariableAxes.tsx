import { RotateCcw } from 'lucide-react';
import type { FontItem, VariableAxis } from '@shared/types';
import { Slider } from '@/components/ui/slider';
import { useFontStore } from '@/stores/fontStore';

export function VariableAxes({ font }: { font: FontItem }) {
  const { variableAxes, setVariableAxis, resetVariableAxes } = useFontStore();

  let axes: VariableAxis[] = [];
  if (font.axes) {
    try {
      axes = JSON.parse(font.axes) as VariableAxis[];
    } catch {
      axes = [];
    }
  }

  if (axes.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-center text-xs text-muted-foreground">
        This font does not have variable axes.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">Adjust variable axes in the live preview.</p>
        <button
          onClick={() => resetVariableAxes(font)}
          className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] hover:bg-accent"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>

      <div className="space-y-4">
        {axes.map((axis) => {
          const val = variableAxes[axis.tag] ?? axis.default;
          const step = Math.max(0.1, (axis.max - axis.min) / 100);
          return (
            <div key={axis.tag} className="space-y-1.5 rounded-lg border p-3 bg-muted/20">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">
                  {axis.name} <span className="font-mono text-muted-foreground">({axis.tag})</span>
                </span>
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
                <span>default {axis.default}</span>
                <span>{axis.max}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
