import React from 'react';
import { Check, Download, Globe, Power, RefreshCw, Search, Trash2, WifiOff } from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { GoogleFontItem } from '@shared/types';
import { CustomDropdown } from '@/components/ui/custom-dropdown';
import { LogoSpinner } from '@/components/ui/Logo';
import { ensureGoogleFontStylesheet } from '@/lib/fontPreview';
import { cn } from '@/lib/utils';
import { useShallow } from 'zustand/react/shallow';
import { useFontStore } from '@/stores/fontStore';

const GoogleFontCard = React.memo(function GoogleFontCard({ item }: { item: GoogleFontItem }) {
  const sampleText = useFontStore((s) => s.sampleText);
  const googleFontsOffline = useFontStore((s) => s.googleFontsOffline);
  const isDownloading = useFontStore((s) => s.downloadingGoogleFamily === item.family);
  const isSelected = useFontStore((s) => s.selectedGoogleFont?.family === item.family);
  const isActivated = useFontStore((s) =>
    item.cachedFontIds.some((id) => s.activatedFonts.includes(id))
  );
  const { downloadGoogleFont, removeGoogleFontCache, activateFamily, selectGoogleFont } =
    useFontStore(
      useShallow((s) => ({
        downloadGoogleFont: s.downloadGoogleFont,
        removeGoogleFontCache: s.removeGoogleFontCache,
        activateFamily: s.activateFamily,
        selectGoogleFont: s.selectGoogleFont,
      }))
    );

  React.useEffect(() => {
    if (!googleFontsOffline && !item.isCached) {
      ensureGoogleFontStylesheet(item.family);
    }
  }, [item.family, item.isCached, googleFontsOffline]);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => void selectGoogleFont(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          void selectGoogleFont(item);
        }
      }}
      className={cn(
        'flex flex-col justify-between rounded-2xl p-4 transition-colors cursor-pointer select-none outline-none',
        isSelected ? 'bg-accent' : 'bg-card hover:bg-accent/55'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-semibold">{item.family}</h3>
            {item.axes.length > 0 && (
              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold text-foreground">
                VAR
              </span>
            )}
          </div>
          <p className="truncate text-[11px] text-muted-foreground">
            {item.category} · {item.variants.length} styles · {item.license}
          </p>
        </div>
        {item.isCached && (
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-foreground">
            <Check className="h-3 w-3" />
            Cached
          </span>
        )}
      </div>

      <div
        className="my-3 truncate rounded-lg bg-muted/40 px-3 py-3 text-xl text-foreground"
        style={{ fontFamily: `"${item.family}", sans-serif` }}
      >
        {sampleText || item.family}
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <span className="truncate text-[11px] text-muted-foreground">
          {item.designer || 'Google Fonts'}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          {item.isCached ? (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  void activateFamily(item.family, !isActivated);
                }}
                className={cn(
                  'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                  isActivated
                    ? 'bg-foreground text-background hover:opacity-90'
                    : 'bg-primary text-primary-foreground hover:opacity-90'
                )}
              >
                <Power className="h-3 w-3" />
                <span>{isActivated ? 'Active' : 'Activate'}</span>
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  void removeGoogleFontCache(item.family);
                }}
                className="rounded-lg bg-muted p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                title="Remove cached files"
                aria-label="Remove cached font"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <button
              onClick={(e) => {
                e.stopPropagation();
                void downloadGoogleFont(item.family);
              }}
              disabled={isDownloading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
            >
              {isDownloading ? (
                <LogoSpinner className="h-3.5 w-3.5" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>{isDownloading ? 'Downloading...' : 'Download & Cache'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

export function GoogleFontsBrowser() {
  const { googleFonts, googleFontsOffline, googleFontsLoading, loadGoogleFonts } = useFontStore(
    useShallow((s) => ({
      googleFonts: s.googleFonts,
      googleFontsOffline: s.googleFontsOffline,
      googleFontsLoading: s.googleFontsLoading,
      loadGoogleFonts: s.loadGoogleFonts,
    }))
  );
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [category, setCategory] = React.useState('all');
  const [cachedOnly, setCachedOnly] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 120);
    return () => window.clearTimeout(timer);
  }, [search]);

  const containerRef = React.useRef<HTMLDivElement>(null);
  const [columns, setColumns] = React.useState(2);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateCols = () => {
      const w = el.clientWidth - 32;
      setColumns(Math.max(1, Math.floor((w + 12) / 340)));
    };
    updateCols();
    const ro = new ResizeObserver(updateCols);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const filtered = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return googleFonts.filter((g) => {
      if (cachedOnly && !g.isCached) return false;
      if (category !== 'all' && g.category !== category) return false;
      if (q && !g.family.toLowerCase().includes(q) && !g.designer.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [googleFonts, debouncedSearch, category, cachedOnly]);

  const rowCount = Math.ceil(filtered.length / columns);
  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => containerRef.current,
    estimateSize: () => 182,
    overscan: 3,
  });

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b bg-muted/20 px-4 py-3">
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
            checked={cachedOnly}
            onChange={(e) => setCachedOnly(e.target.checked)}
            className="accent-primary"
          />
          <span>Cached offline only</span>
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

      <div ref={containerRef} className="flex-1 overflow-y-auto p-4">
        <div className="relative w-full" style={{ height: `${virtualizer.getTotalSize()}px` }}>
          {virtualizer.getVirtualItems().map((row) => {
            const start = row.index * columns;
            const rowItems = filtered.slice(start, start + columns);
            return (
              <div
                key={row.key}
                className="absolute left-0 top-0 grid w-full gap-3 pb-3"
                style={{
                  transform: `translateY(${row.start}px)`,
                  gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                }}
              >
                {rowItems.map((item) => (
                  <GoogleFontCard key={item.family} item={item} />
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
