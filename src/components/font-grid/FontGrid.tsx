import React from 'react';
import { FolderPlus, Globe, Monitor, SearchX } from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { FontItem } from '@shared/types';
import { FontCard } from '@/components/font-card/FontCard';
import { useFontStore } from '@/stores/fontStore';

interface FontGridProps {
  fonts: FontItem[];
}

export function FontGrid({ fonts }: FontGridProps) {
  const {
    folders,
    selectedFont,
    selectFont,
    pickAndAddFolder,
    addWindowsSystemFonts,
    setSidebarSection,
    resetFilters,
    sidebarSection,
  } = useFontStore();

  const containerRef = React.useRef<HTMLDivElement>(null);
  const [columns, setColumns] = React.useState(3);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateCols = () => {
      const width = el.clientWidth - 32;
      const nextCols = Math.max(1, Math.floor((width + 12) / 248));
      setColumns(nextCols);
    };
    updateCols();
    const ro = new ResizeObserver(updateCols);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rowCount = Math.ceil(fonts.length / columns);
  const rowVirtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => containerRef.current,
    estimateSize: () => 188,
    overscan: 4,
  });

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (fonts.length === 0) return;
    const currentIdx = selectedFont ? fonts.findIndex((f) => f.id === selectedFont.id) : -1;
    let nextIdx = currentIdx;

    if (e.key === 'ArrowRight') nextIdx = Math.min(fonts.length - 1, currentIdx + 1);
    else if (e.key === 'ArrowLeft') nextIdx = Math.max(0, currentIdx - 1);
    else if (e.key === 'ArrowDown') nextIdx = Math.min(fonts.length - 1, currentIdx + columns);
    else if (e.key === 'ArrowUp') nextIdx = Math.max(0, currentIdx - columns);
    else return;

    if (nextIdx !== currentIdx && fonts[nextIdx]) {
      e.preventDefault();
      void selectFont(fonts[nextIdx]);
      rowVirtualizer.scrollToIndex(Math.floor(nextIdx / columns), { align: 'auto' });
    }
  };

  if (fonts.length === 0) {
    if (folders.length === 0 && sidebarSection === 'all') {
      return (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <div className="max-w-md space-y-4 rounded-2xl border bg-card p-8 shadow-xs">
            <h2 className="text-lg font-semibold">Your font library is empty</h2>
            <p className="text-xs text-muted-foreground">
              Add a local folder containing TTF, OTF, or TTC fonts, drag-and-drop folders anywhere
              onto this window, or browse Google Fonts.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                onClick={() => void pickAndAddFolder()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                Add Font Folder
              </button>
              <button
                onClick={() => void addWindowsSystemFonts()}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium hover:bg-accent"
              >
                <Monitor className="h-3.5 w-3.5" />
                Windows Fonts
              </button>
              <button
                onClick={() => void setSidebarSection('google')}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium hover:bg-accent"
              >
                <Globe className="h-3.5 w-3.5" />
                Google Fonts
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-muted-foreground">
        <SearchX className="h-10 w-10 mb-3 opacity-40" />
        <p className="text-sm font-medium text-foreground">No matching fonts</p>
        <p className="text-xs mt-1">Try adjusting your search or filter criteria.</p>
        <button
          onClick={() => void resetFilters()}
          className="mt-4 rounded-lg border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent"
        >
          Reset Filters
        </button>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="listbox"
      aria-label="Fonts grid"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="flex-1 overflow-y-auto p-4 outline-none"
    >
      <div
        className="relative w-full"
        style={{
          height: `${rowVirtualizer.getTotalSize()}px`,
        }}
      >
        {rowVirtualizer.getVirtualItems().map((virtualRow) => {
          const start = virtualRow.index * columns;
          const rowFonts = fonts.slice(start, start + columns);
          return (
            <div
              key={virtualRow.key}
              className="absolute left-0 top-0 grid w-full gap-3 pb-3"
              style={{
                transform: `translateY(${virtualRow.start}px)`,
                gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              }}
            >
              {rowFonts.map((font) => (
                <FontCard key={font.id} font={font} />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
