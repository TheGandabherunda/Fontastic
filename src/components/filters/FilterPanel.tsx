import { useShallow } from 'zustand/react/shallow';
import { CustomDropdown } from '@/components/ui/custom-dropdown';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

export function FilterPanel() {
  const { filters, facets, setFilters, resetFilters } = useFontStore(
    useShallow((s) => ({
      filters: s.filters,
      facets: s.facets,
      setFilters: s.setFilters,
      resetFilters: s.resetFilters,
    }))
  );

  const hasFilters =
    Boolean(filters.search) ||
    Boolean(filters.category) ||
    Boolean(filters.style) ||
    filters.weight !== null ||
    filters.width !== null ||
    filters.italic !== null ||
    filters.variable !== null ||
    Boolean(filters.language) ||
    Boolean(filters.foundry);

  const categoryOptions = [
    { value: '', label: 'All Categories' },
    ...(facets.categories ?? []).map((c) => ({ value: c, label: c })),
  ];

  const styleOptions = [
    { value: '', label: 'All Styles' },
    ...(facets.styles ?? []).map((s) => ({ value: s, label: s })),
  ];

  const weightOptions = [
    { value: '', label: 'All Weights' },
    ...(facets.weights ?? []).map((w) => ({ value: String(w), label: `Weight ${w}` })),
  ];

  const widthOptions = [
    { value: '', label: 'All Widths' },
    ...(facets.widths ?? []).map((w) => ({ value: String(w), label: `Width ${w}` })),
  ];

  const postureOptions = [
    { value: '', label: 'Upright & Italic' },
    { value: 'false', label: 'Upright Only' },
    { value: 'true', label: 'Italic Only' },
  ];

  const variableOptions = [
    { value: '', label: 'Static & Variable' },
    { value: 'true', label: 'Variable Only' },
    { value: 'false', label: 'Static Only' },
  ];

  const languageOptions = [
    { value: '', label: 'All Scripts' },
    ...(facets.languages ?? []).map((lang) => ({ value: lang, label: lang })),
  ];

  const foundryOptions = [
    { value: '', label: 'All Foundries' },
    ...(facets.foundries ?? []).map((f) => ({ value: f, label: f })),
  ];

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border bg-sidebar/70 px-4 py-2.5 text-xs">
      <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8 min-w-0">
        <CustomDropdown
          value={filters.category}
          onChange={(val) => void setFilters({ category: val })}
          options={categoryOptions}
          searchPlaceholder="Search categories..."
          ariaLabel="Filter by category"
        />

        <CustomDropdown
          value={filters.style}
          onChange={(val) => void setFilters({ style: val })}
          options={styleOptions}
          searchPlaceholder="Search styles..."
          ariaLabel="Filter by style"
        />

        <CustomDropdown
          value={filters.weight === null ? '' : String(filters.weight)}
          onChange={(val) => void setFilters({ weight: val ? parseInt(val, 10) : null })}
          options={weightOptions}
          searchPlaceholder="Search weights..."
          ariaLabel="Filter by weight"
        />

        <CustomDropdown
          value={filters.width === null ? '' : String(filters.width)}
          onChange={(val) => void setFilters({ width: val ? parseInt(val, 10) : null })}
          options={widthOptions}
          searchPlaceholder="Search widths..."
          ariaLabel="Filter by width"
        />

        <CustomDropdown
          value={filters.italic === null ? '' : filters.italic ? 'true' : 'false'}
          onChange={(val) =>
            void setFilters({
              italic: val === 'true' ? true : val === 'false' ? false : null,
            })
          }
          options={postureOptions}
          searchPlaceholder="Search posture..."
          ariaLabel="Filter by posture"
        />

        <CustomDropdown
          value={filters.variable === null ? '' : filters.variable ? 'true' : 'false'}
          onChange={(val) =>
            void setFilters({
              variable: val === 'true' ? true : val === 'false' ? false : null,
            })
          }
          options={variableOptions}
          searchPlaceholder="Search type..."
          ariaLabel="Filter by variable fonts"
        />

        <CustomDropdown
          value={filters.language}
          onChange={(val) => void setFilters({ language: val })}
          options={languageOptions}
          searchPlaceholder="Search scripts..."
          ariaLabel="Filter by script or language"
        />

        <CustomDropdown
          value={filters.foundry}
          onChange={(val) => void setFilters({ foundry: val })}
          options={foundryOptions}
          searchPlaceholder="Search foundries..."
          ariaLabel="Filter by foundry"
        />
      </div>

      <button
        type="button"
        disabled={!hasFilters}
        onClick={() => void resetFilters()}
        className={cn(
          'inline-flex h-8 items-center rounded-xl px-3 text-xs font-medium transition-colors shrink-0',
          hasFilters
            ? 'bg-foreground text-background hover:opacity-90'
            : 'bg-muted/50 text-muted-foreground/45 cursor-not-allowed'
        )}
        aria-label="Clear filters"
      >
        Clear
      </button>
    </div>
  );
}
