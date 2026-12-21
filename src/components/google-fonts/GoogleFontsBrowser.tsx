import React from 'react';
import { Globe, RefreshCw, Search, WifiOff } from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { GoogleFontListRow } from '@/components/google-fonts/GoogleFontListRow';
import { CustomDropdown } from '@/components/ui/custom-dropdown';
import { LogoSpinner } from '@/components/ui/Logo';
import { useShallow } from 'zustand/react/shallow';
import { useFontStore } from '@/stores/fontStore';

export function GoogleFontsBrowser() {
  const {
    googleFonts,
    googleFontsOffline,
    googleFontsLoading,
    activatedFonts,
    fontSize,
    selectedGoogleFont,
    selectedFont,
    loadGoogleFonts,
    selectGoogleFont,
  } = useFontStore(
    useShallow((s) => ({
      googleFonts: s.googleFonts,
      googleFontsOffline: s.googleFontsOffline,
      googleFontsLoading: s.googleFontsLoading,
      activatedFonts: s.activatedFonts,
      fontSize: s.fontSize,
      selectedGoogleFont: s.selectedGoogleFont,
      selectedFont: s.selectedFont,
      loadGoogleFonts: s.loadGoogleFonts,
      selectGoogleFont: s.selectGoogleFont,
    }))
  );
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [category, setCategory] = React.useState('all');
  const [activeOnly, setActiveOnly] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 120);
    return () => window.clearTimeout(timer);
  }, [search]);

  const containerRef = React.useRef<HTMLDivElement>(null);
  const rowHeight = Math.max(68, Math.round(fontSize * 1.35 + 24));

  const filtered = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const activeSet = new Set(activatedFonts);
    return googleFonts.filter((g) => {
      if (activeOnly && !g.isActive && !g.activeFontIds.some((id) => activeSet.has(id))) {
        return false;
      }
      if (category !== 'all' && g.category !== category) return false;
      if (q && !g.family.toLowerCase().includes(q) && !g.designer.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [googleFonts, debouncedSearch, category, activeOnly, activatedFonts]);

  const rowVirtualizer = useVirtualizer({
    count: filtered.length,
    getScrollElement: () => containerRef.current,
    estimateSize: () => rowHeight,
    overscan: 8,
  });

  React.useEffect(() => {
    rowVirtualizer.measure();
  }, [rowHeight, rowVirtualizer]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (filtered.length === 0) return;
    const selectedFamily = selectedGoogleFont?.family || selectedFont?.google_family || null;
    const currentIdx = selectedFamily
      ? filtered.findIndex((item) => item.family === selectedFamily)
      : -1;
    let nextIdx = currentIdx;
    if (e.key === 'ArrowDown') nextIdx = Math.min(filtered.length - 1, currentIdx + 1);
    else if (e.key === 'ArrowUp') nextIdx = Math.max(0, currentIdx - 1);
    else return;

    if (nextIdx !== currentIdx && filtered[nextIdx]) {
      e.preventDefault();
      void selectGoogleFont(filtered[nextIdx]);
      rowVirtualizer.scrollToIndex(nextIdx, { align: 'auto' });
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/20 px-4 py-3">
        <div className="flex items-center gap-2 mr-2">
          <Globe className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold">Google Fonts</span>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
            {filtered.length}
          </span>
        </div>

        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Google Fonts..."
            className="h-8 w-full rounded-xl bg-card pl-8 pr-3 text-xs outline-none focus:bg-muted"
          />
        </div>

        <div className="w-44 shrink-0">
          <CustomDropdown
            value={category}
            onChange={setCategory}
            options={[
              { value: 'all', label: 'All Categories' },
              { value: 'sans-serif', label: 'Sans Serif' },
              { value: 'serif', label: 'Serif' },
              { value: 'display', label: 'Display' },
              { value: 'handwriting', label: 'Handwriting' },
              { value: 'monospace', label: 'Monospace' },
            ]}
            searchPlaceholder="Search categories..."
            ariaLabel="Filter Google Fonts by category"
          />
        </div>

        <label className="flex items-center gap-1.5 text-xs cursor-pointer px-2">
          <input
            type="checkbox"
            checked={activeOnly}
            onChange={(e) => setActiveOnly(e.target.checked)}
            className="accent-primary"
          />
          <span>Active only</span>
        </label>

        {googleFontsOffline && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
            <WifiOff className="h-3 w-3" />
            Offline Catalog
          </span>
        )}

        <button
          onClick={() => void loadGoogleFonts(true)}
          disabled={googleFontsLoading}
          className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-xl bg-card px-3 text-xs font-medium hover:bg-accent disabled:opacity-50"
        >
          {googleFontsLoading ? (
            <LogoSpinner className="h-3.5 w-3.5" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          <span>Refresh Catalog</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-1 items-center justify-center p-8 text-xs text-muted-foreground">
          {googleFontsLoading
            ? 'Loading Google Fonts...'
            : 'No Google Fonts match your current selection.'}
        </div>
      ) : (
        <div
          ref={containerRef}
          role="listbox"
          aria-label="Google Fonts list"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          className="flex-1 overflow-y-auto outline-none"
        >
          <div className="relative w-full" style={{ height: `${rowVirtualizer.getTotalSize()}px` }}>
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const item = filtered[virtualRow.index];
              return (
                <div
                  key={item.family}
                  className="absolute left-0 top-0 w-full"
                  style={{ transform: `translateY(${Math.round(virtualRow.start)}px)` }}
                >
                  <GoogleFontListRow item={item} rowHeight={rowHeight} />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
