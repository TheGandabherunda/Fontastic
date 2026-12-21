import { LayoutGrid, LayoutList, SlidersHorizontal } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { CustomDropdown } from '@/components/ui/custom-dropdown';
import { resolveTagColor, useResolvedTheme } from '@/lib/themePalettes';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

export function FilterPanel() {
  const resolvedTheme = useResolvedTheme();
  const {
    filters,
    facets,
    tags,
    libraryViewMode,
    superSearchOpen,
    setFilters,
    resetFilters,
    setLibraryViewMode,
    setSuperSearchOpen,
    toggleTagFilter,
  } = useFontStore(
    useShallow((s) => ({
      filters: s.filters,
      facets: s.facets,
      tags: s.tags,
      libraryViewMode: s.libraryViewMode,
      superSearchOpen: s.superSearchOpen,
      setFilters: s.setFilters,
      resetFilters: s.resetFilters,
      setLibraryViewMode: s.setLibraryViewMode,
      setSuperSearchOpen: s.setSuperSearchOpen,
      toggleTagFilter: s.toggleTagFilter,
    }))
  );

  const selectedTagIds =
    Array.isArray(filters.tagIds) && filters.tagIds.length > 0
      ? filters.tagIds
      : filters.tagId != null
        ? [filters.tagId]
        : [];

  const superSearchActiveCount =
    (filters.xHeight ? 1 : 0) +
    (filters.capHeight ? 1 : 0) +
    (filters.contrast ? 1 : 0) +
    (filters.licenseFilter ? 1 : 0) +
    (selectedTagIds.length > 0 ? 1 : 0);

  const hasFilters =
    Boolean(filters.search) ||
    Boolean(filters.category) ||
    Boolean(filters.style) ||
    filters.weight !== null ||
    filters.width !== null ||
    filters.italic !== null ||
    filters.variable !== null ||
    Boolean(filters.language) ||
    Boolean(filters.foundry) ||
    superSearchActiveCount > 0;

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

  const xHeightOptions = [
    { value: '', label: 'Any x-Height' },
    { value: 'low', label: 'Low x-Height' },
    { value: 'medium', label: 'Medium x-Height' },
    { value: 'tall', label: 'Tall x-Height' },
  ];

  const capHeightOptions = [
    { value: '', label: 'Any Cap Height' },
    { value: 'short', label: 'Short Caps' },
    { value: 'standard', label: 'Standard Caps' },
    { value: 'tall', label: 'Tall Caps' },
  ];

  const contrastOptions = [
    { value: '', label: 'Any Contrast' },
    { value: 'monoline', label: 'Monoline Contrast' },
    { value: 'low', label: 'Low Contrast' },
    { value: 'medium', label: 'Medium Contrast' },
    { value: 'high', label: 'High Contrast' },
  ];

  const licenseFilterOptions = [
    { value: '', label: 'All Licenses' },
    { value: 'managed', label: 'Tracked Licenses' },
    { value: 'expiring', label: 'Expiring ≤ 30d' },
    { value: 'over-limit', label: 'Over Seat Limit' },
  ];

  return (
    <div className="flex flex-col gap-2 border-b border-border bg-sidebar/70 px-4 py-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-2">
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
          onClick={() => setSuperSearchOpen(!superSearchOpen)}
          aria-pressed={superSearchOpen}
          aria-label="SuperSearch filters"
          title="Filter by OpenType x-height, cap height, contrast, licenses, and multiple tags"
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors shrink-0',
            superSearchOpen || superSearchActiveCount > 0
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-foreground hover:bg-accent'
          )}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">SuperSearch</span>
          {superSearchActiveCount > 0 && (
            <span className="rounded-full bg-background/20 px-1.5 text-[10px] font-bold">
              {superSearchActiveCount}
            </span>
          )}
        </button>

        <div
          role="group"
          aria-label="Library view mode"
          className="inline-flex h-8 items-center rounded-xl bg-muted p-0.5 shrink-0"
        >
          <button
            type="button"
            onClick={() => setLibraryViewMode('list')}
            aria-label="List view"
            aria-pressed={libraryViewMode === 'list'}
            title="List view"
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded-lg transition-colors',
              libraryViewMode === 'list'
                ? 'bg-card text-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <LayoutList className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setLibraryViewMode('grid')}
            aria-label="Grid view"
            aria-pressed={libraryViewMode === 'grid'}
            title="Grid view"
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded-lg transition-colors',
              libraryViewMode === 'grid'
                ? 'bg-card text-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>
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

      {superSearchOpen && (
        <div
          data-testid="supersearch-panel"
          className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-2"
        >
          <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4 min-w-[300px]">
            <CustomDropdown
              value={filters.xHeight || ''}
              onChange={(val) =>
                void setFilters({ xHeight: val as '' | 'low' | 'medium' | 'tall' })
              }
              options={xHeightOptions}
              searchPlaceholder="Filter x-height..."
              ariaLabel="Filter by x-height"
            />
            <CustomDropdown
              value={filters.capHeight || ''}
              onChange={(val) =>
                void setFilters({ capHeight: val as '' | 'short' | 'standard' | 'tall' })
              }
              options={capHeightOptions}
              searchPlaceholder="Filter cap height..."
              ariaLabel="Filter by cap height"
            />
            <CustomDropdown
              value={filters.contrast || ''}
              onChange={(val) =>
                void setFilters({
                  contrast: val as '' | 'monoline' | 'low' | 'medium' | 'high',
                })
              }
              options={contrastOptions}
              searchPlaceholder="Filter stroke contrast..."
              ariaLabel="Filter by stroke contrast"
            />
            <CustomDropdown
              value={filters.licenseFilter || ''}
              onChange={(val) =>
                void setFilters({
                  licenseFilter: val as '' | 'managed' | 'expiring' | 'over-limit',
                })
              }
              options={licenseFilterOptions}
              searchPlaceholder="Filter license status..."
              ariaLabel="Filter by license status"
            />
          </div>

          {tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pl-1">
              <span className="text-[11px] font-medium text-muted-foreground">Tags:</span>
              {tags.map((tag) => {
                const active = selectedTagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => void toggleTagFilter(tag.id, true)}
                    aria-pressed={active}
                    className={cn(
                      'inline-flex h-6 items-center gap-1 rounded-full px-2 text-[11px] font-medium transition-colors',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-foreground hover:bg-accent'
                    )}
                  >
                    <span
                      className={cn(
                        'h-1.5 w-1.5 rounded-full',
                        active && (!tag.color || tag.color === 'neutral') && 'bg-primary-foreground'
                      )}
                      style={
                        active && (!tag.color || tag.color === 'neutral')
                          ? undefined
                          : { backgroundColor: resolveTagColor(tag.color, resolvedTheme) }
                      }
                    />
                    <span>{tag.name}</span>
                  </button>
                );
              })}

              {selectedTagIds.length > 1 && (
                <button
                  type="button"
                  aria-label="Tag match mode"
                  onClick={() =>
                    void setFilters({
                      tagMatchMode: filters.tagMatchMode === 'all' ? 'any' : 'all',
                    })
                  }
                  className="ml-1 rounded-lg bg-muted px-2 py-0.5 text-[10.5px] font-semibold uppercase text-foreground hover:bg-accent"
                  title="Switch between matching ANY selected tag or ALL selected tags"
                >
                  Match: {filters.tagMatchMode === 'all' ? 'ALL' : 'ANY'}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
