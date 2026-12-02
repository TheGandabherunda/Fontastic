import type { FontItem } from '@shared/types';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

const FEATURE_LABELS: Record<string, string> = {
  liga: 'Standard Ligatures',
  dlig: 'Discretionary Ligatures',
  clig: 'Contextual Ligatures',
  calt: 'Contextual Alternates',
  kern: 'Kerning',
  smcp: 'Small Capitals',
  c2sc: 'Capitals to Small Caps',
  tnum: 'Tabular Figures',
  pnum: 'Proportional Figures',
  onum: 'Oldstyle Figures',
  lnum: 'Lining Figures',
  frac: 'Fractions',
  ordn: 'Ordinals',
  sups: 'Superscript',
  subs: 'Subscript',
  zero: 'Slashed Zero',
  swsh: 'Swash',
  salt: 'Stylistic Alternates',
  case: 'Case-Sensitive Forms',
};

function parseFeatureMap(raw: string): Map<string, number> {
  const map = new Map<string, number>();
  const regex = /['"]([a-zA-Z0-9]{4})['"]\s*(\d+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    map.set(match[1], parseInt(match[2], 10));
  }
  return map;
}

function serializeFeatureMap(map: Map<string, number>): string {
  return Array.from(map.entries())
    .map(([tag, val]) => `'${tag}' ${val}`)
    .join(', ');
}

export function OpenTypeFeatures({ font }: { font: FontItem }) {
  const { featureSettings, setFeatureSettings } = useFontStore();

  let features: string[] = [];
  if (font.features) {
    try {
      features = JSON.parse(font.features) as string[];
    } catch {
      features = [];
    }
  }

  const activeMap = parseFeatureMap(featureSettings);

  const toggleFeature = (tag: string) => {
    const next = new Map(activeMap);
    if (next.get(tag) === 1) {
      next.delete(tag);
    } else {
      next.set(tag, 1);
    }
    setFeatureSettings(serializeFeatureMap(next));
  };

  if (features.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-center text-xs text-muted-foreground">
        No OpenType layout features reported in this font.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          Toggle OpenType features applied to the live preview.
        </p>
        {featureSettings && (
          <button
            onClick={() => setFeatureSettings('')}
            className="text-xs text-destructive hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {features.map((rawTag) => {
          const tag = rawTag.replace(/['"]/g, '');
          const isOn = activeMap.get(tag) === 1;
          const desc = FEATURE_LABELS[tag];
          return (
            <button
              key={tag}
              onClick={() => toggleFeature(tag)}
              className={cn(
                'flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors',
                isOn
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'bg-card hover:bg-accent'
              )}
            >
              <span className="font-mono text-xs font-semibold">{tag}</span>
              <span
                className={cn(
                  'truncate w-full text-[10px]',
                  isOn ? 'text-primary-foreground/80' : 'text-muted-foreground'
                )}
              >
                {desc || 'OpenType feature'}
              </span>
            </button>
          );
        })}
      </div>

      <div>
        <label className="text-xs font-medium text-muted-foreground">
          CSS font-feature-settings
        </label>
        <input
          type="text"
          value={featureSettings}
          onChange={(e) => setFeatureSettings(e.target.value)}
          placeholder="'liga' 1, 'smcp' 1"
          className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-1.5 font-mono text-xs outline-none focus:border-primary"
        />
      </div>
    </div>
  );
}
