import { X } from 'lucide-react';
import { useFontStore } from '@/stores/fontStore';

export function FilterPanel() {
  const { filters, facets, setFilters, resetFilters } = useFontStore();

  const hasFilters =
    Boolean(filters.style) ||
    filters.weight !== null ||
    filters.width !== null ||
    filters.italic !== null ||
    filters.variable !== null ||
    Boolean(filters.language) ||
    Boolean(filters.foundry);

  return (
    <div className="flex flex-wrap items-center gap-2 border-b bg-muted/30 px-4 py-2.5 text-xs">
      <select
        value={filters.style}
        onChange={(e) => void setFilters({ style: e.target.value })}
        className="h-7 rounded-md border border-input bg-background px-2 outline-none focus:border-primary"
        aria-label="Filter by style"
      >
        <option value="">All Styles</option>
        {facets.styles.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>

      <select
        value={filters.weight === null ? '' : String(filters.weight)}
        onChange={(e) =>
          void setFilters({ weight: e.target.value ? parseInt(e.target.value, 10) : null })
        }
        className="h-7 rounded-md border border-input bg-background px-2 outline-none focus:border-primary"
        aria-label="Filter by weight"
      >
        <option value="">All Weights</option>
        {facets.weights.map((w) => (
          <option key={w} value={String(w)}>
            Weight {w}
          </option>
        ))}
      </select>

      <select
        value={filters.width === null ? '' : String(filters.width)}
        onChange={(e) =>
          void setFilters({ width: e.target.value ? parseInt(e.target.value, 10) : null })
        }
        className="h-7 rounded-md border border-input bg-background px-2 outline-none focus:border-primary"
        aria-label="Filter by width"
      >
        <option value="">All Widths</option>
        {facets.widths.map((w) => (
          <option key={w} value={String(w)}>
            Width {w}
          </option>
        ))}
      </select>

      <select
        value={filters.italic === null ? '' : filters.italic ? 'true' : 'false'}
        onChange={(e) =>
          void setFilters({
            italic: e.target.value === 'true' ? true : e.target.value === 'false' ? false : null,
          })
        }
        className="h-7 rounded-md border border-input bg-background px-2 outline-none focus:border-primary"
        aria-label="Filter by posture"
      >
        <option value="">Upright & Italic</option>
        <option value="false">Upright Only</option>
        <option value="true">Italic Only</option>
      </select>

      <select
        value={filters.variable === null ? '' : filters.variable ? 'true' : 'false'}
        onChange={(e) =>
          void setFilters({
            variable: e.target.value === 'true' ? true : e.target.value === 'false' ? false : null,
          })
        }
        className="h-7 rounded-md border border-input bg-background px-2 outline-none focus:border-primary"
        aria-label="Filter by variable fonts"
      >
        <option value="">Static & Variable</option>
        <option value="true">Variable Only</option>
        <option value="false">Static Only</option>
      </select>

      <select
        value={filters.language}
        onChange={(e) => void setFilters({ language: e.target.value })}
        className="h-7 rounded-md border border-input bg-background px-2 outline-none focus:border-primary"
        aria-label="Filter by script or language"
      >
        <option value="">All Scripts</option>
        {facets.languages.map((lang) => (
          <option key={lang} value={lang}>
            {lang}
          </option>
        ))}
      </select>

      <select
        value={filters.foundry}
        onChange={(e) => void setFilters({ foundry: e.target.value })}
        className="h-7 max-w-[180px] rounded-md border border-input bg-background px-2 outline-none focus:border-primary"
        aria-label="Filter by foundry"
      >
        <option value="">All Foundries</option>
        {facets.foundries.map((f) => (
          <option key={f} value={f}>
            {f}
          </option>
        ))}
      </select>

      {hasFilters && (
        <button
          onClick={() => void resetFilters()}
          className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-destructive hover:bg-destructive/10"
        >
          <X className="h-3 w-3" />
          Clear
        </button>
      )}
    </div>
  );
}
