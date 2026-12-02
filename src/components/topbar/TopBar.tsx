import React from 'react';
import {
  Columns2,
  Filter,
  HelpCircle,
  LayoutGrid,
  List,
  Search,
  Settings,
  Type,
  X,
} from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle/ThemeToggle';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

interface TopBarProps {
  searchInputRef: React.RefObject<HTMLInputElement>;
}

export function TopBar({ searchInputRef }: TopBarProps) {
  const {
    viewMode,
    setViewMode,
    filters,
    setFilters,
    sampleText,
    setSampleText,
    fontSize,
    setFontSize,
    showFilterBar,
    setShowFilterBar,
    pinnedFonts,
    setActiveModal,
  } = useFontStore();

  const [localSearch, setLocalSearch] = React.useState(filters.search);

  React.useEffect(() => {
    setLocalSearch(filters.search);
  }, [filters.search]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== filters.search) {
        void setFilters({ search: localSearch });
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [localSearch, filters.search, setFilters]);

  const activeFilterCount =
    (filters.style ? 1 : 0) +
    (filters.weight !== null ? 1 : 0) +
    (filters.width !== null ? 1 : 0) +
    (filters.italic !== null ? 1 : 0) +
    (filters.variable !== null ? 1 : 0) +
    (filters.language ? 1 : 0) +
    (filters.foundry ? 1 : 0);

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background px-4">
      <div className="relative flex-1 max-w-sm">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          ref={searchInputRef}
          type="text"
          placeholder="Search fonts, styles, foundries... (Ctrl+F)"
          value={localSearch}
          onChange={(e) => setLocalSearch(e.target.value)}
          className="h-8 w-full rounded-lg border border-input bg-background pl-8 pr-7 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-ring"
        />
        {localSearch && (
          <button
            onClick={() => {
              setLocalSearch('');
              void setFilters({ search: '' });
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="relative hidden lg:block flex-1 max-w-xs">
        <Type className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          placeholder="Live sample text..."
          value={sampleText}
          onChange={(e) => setSampleText(e.target.value)}
          className="h-8 w-full rounded-lg border border-input bg-background pl-8 pr-3 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-ring"
          aria-label="Sample preview text"
        />
      </div>

      <div className="hidden sm:flex items-center gap-2 rounded-lg border px-2.5 h-8 bg-background">
        <span className="text-[11px] font-mono text-muted-foreground w-8 text-right">
          {fontSize}px
        </span>
        <input
          type="range"
          min={16}
          max={72}
          step={2}
          value={fontSize}
          onChange={(e) => setFontSize(parseInt(e.target.value, 10))}
          className="h-1.5 w-20 cursor-pointer accent-primary"
          aria-label="Preview font size"
        />
      </div>

      <div className="flex items-center gap-1 rounded-lg border p-0.5 bg-muted/40">
        <button
          onClick={() => setViewMode('grid')}
          className={cn(
            'rounded-md p-1.5 transition-colors',
            viewMode === 'grid'
              ? 'bg-background text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          )}
          aria-label="Grid view"
          title="Grid view"
        >
          <LayoutGrid className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => setViewMode('list')}
          className={cn(
            'rounded-md p-1.5 transition-colors',
            viewMode === 'list'
              ? 'bg-background text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          )}
          aria-label="List view"
          title="List view"
        >
          <List className="h-3.5 w-3.5" />
        </button>
      </div>

      <button
        onClick={() => setShowFilterBar(!showFilterBar)}
        className={cn(
          'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors',
          showFilterBar || activeFilterCount > 0
            ? 'border-primary bg-primary/10 text-primary'
            : 'hover:bg-accent text-muted-foreground hover:text-foreground'
        )}
        title="Toggle Filters"
      >
        <Filter className="h-3.5 w-3.5" />
        <span className="hidden md:inline">Filters</span>
        {activeFilterCount > 0 && (
          <span className="rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">
            {activeFilterCount}
          </span>
        )}
      </button>

      {pinnedFonts.length > 0 && (
        <button
          onClick={() => setActiveModal('compare')}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-primary/50 bg-primary/10 px-2.5 text-xs font-medium text-primary hover:bg-primary/20"
          title="Compare pinned fonts"
        >
          <Columns2 className="h-3.5 w-3.5" />
          <span>Compare ({pinnedFonts.length})</span>
        </button>
      )}

      <div className="flex items-center gap-1.5 ml-auto">
        <ThemeToggle />
        <button
          onClick={() => setActiveModal('help')}
          className="flex h-8 w-8 items-center justify-center rounded-lg border bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Help & Shortcuts"
          title="Quick Guide & Shortcuts"
        >
          <HelpCircle className="h-4 w-4" />
        </button>
        <button
          onClick={() => setActiveModal('settings')}
          className="flex h-8 w-8 items-center justify-center rounded-lg border bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Settings"
          title="Settings & Diagnostics"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
