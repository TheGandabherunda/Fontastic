import React from 'react';
import {
  Check,
  Download,
  Globe,
  Loader2,
  Power,
  RefreshCw,
  Search,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { GoogleFontItem } from '@shared/types';
import { ensureGoogleFontStylesheet } from '@/lib/fontPreview';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

function GoogleFontCard({ item }: { item: GoogleFontItem }) {
  const {
    downloadingGoogleFamily,
    downloadGoogleFont,
    removeGoogleFontCache,
    activateFamily,
    activatedFonts,
    sampleText,
    googleFontsOffline,
  } = useFontStore();

  const isDownloading = downloadingGoogleFamily === item.family;
  const isActivated = item.cachedFontIds.some((id) => activatedFonts.includes(id));

  React.useEffect(() => {
    if (!googleFontsOffline && !item.isCached) {
      ensureGoogleFontStylesheet(item.family);
    }
  }, [item.family, item.isCached, googleFontsOffline]);

  return (
    <div className="flex flex-col justify-between rounded-xl border bg-card p-4 shadow-2xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-semibold">{item.family}</h3>
            {item.axes.length > 0 && (
              <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[9px] font-bold text-primary">
                VAR
              </span>
            )}
          </div>
          <p className="truncate text-[11px] text-muted-foreground">
            {item.category} · {item.variants.length} styles · {item.license}
          </p>
        </div>
        {item.isCached && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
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
                onClick={() => void activateFamily(item.family, !isActivated)}
                className={cn(
                  'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                  isActivated
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-primary text-primary-foreground hover:opacity-90'
                )}
              >
                <Power className="h-3 w-3" />
                <span>{isActivated ? 'Active' : 'Activate'}</span>
              </button>
              <button
                onClick={() => void removeGoogleFontCache(item.family)}
                className="rounded-lg border p-1.5 text-muted-foreground hover:border-destructive hover:text-destructive"
                title="Remove cached files"
                aria-label="Remove cached font"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <button
              onClick={() => void downloadGoogleFont(item.family)}
              disabled={isDownloading}
              className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium hover:border-primary hover:bg-accent disabled:opacity-50"
            >
              {isDownloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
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
}

export function GoogleFontsBrowser() {
  const { googleFonts, googleFontsOffline, googleFontsLoading, loadGoogleFonts } = useFontStore();
  const [search, setSearch] = React.useState('');
  const [category, setCategory] = React.useState('all');
  const [cachedOnly, setCachedOnly] = React.useState(false);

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
    const q = search.trim().toLowerCase();
    return googleFonts.filter((g) => {
      if (cachedOnly && !g.isCached) return false;
      if (category !== 'all' && g.category !== category) return false;
      if (q && !g.family.toLowerCase().includes(q) && !g.designer.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [googleFonts, search, category, cachedOnly]);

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
            className="h-8 w-full rounded-lg border border-input bg-background pl-8 pr-3 text-xs outline-none focus:border-primary"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-8 rounded-lg border border-input bg-background px-2 text-xs outline-none focus:border-primary"
        >
          <option value="all">All Categories</option>
          <option value="sans-serif">Sans Serif</option>
          <option value="serif">Serif</option>
          <option value="display">Display</option>
          <option value="handwriting">Handwriting</option>
          <option value="monospace">Monospace</option>
        </select>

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
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
            <WifiOff className="h-3 w-3" />
            Offline Catalog
          </span>
        )}

        <button
          onClick={() => void loadGoogleFonts(true)}
          disabled={googleFontsLoading}
          className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', googleFontsLoading && 'animate-spin')} />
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
