import React from 'react';
import { Columns2, Globe, Monitor, Power, Star } from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { FontItem } from '@shared/types';
import { loadFontFace } from '@/lib/fontPreview';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

function FontListRow({ font }: { font: FontItem }) {
  const {
    selectedFont,
    selectFont,
    toggleActivation,
    toggleFavorite,
    togglePin,
    favoriteFonts,
    activatedFonts,
    pinnedFonts,
    sampleText,
    fontSize,
  } = useFontStore();

  const [loadedFamily, setLoadedFamily] = React.useState('inherit');

  React.useEffect(() => {
    let active = true;
    void loadFontFace(font.id, font.file_path).then((familyName) => {
      if (active) setLoadedFamily(familyName);
    });
    return () => {
      active = false;
    };
  }, [font.id, font.file_path]);

  const isSelected = selectedFont?.id === font.id;
  const isFavorite = favoriteFonts.includes(font.id);
  const isActivated = activatedFonts.includes(font.id);
  const isPinned = pinnedFonts.includes(font.id);
  const isWin = font.installed_in_windows === 1;

  return (
    <div
      role="option"
      aria-selected={isSelected}
      tabIndex={0}
      onClick={() => void selectFont(font)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          void selectFont(font);
        }
      }}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/fontastic-font', String(font.id));
        e.dataTransfer.effectAllowed = 'move';
      }}
      className={cn(
        'flex h-[68px] items-center gap-4 border-b px-4 transition-colors cursor-pointer select-none',
        isSelected ? 'bg-primary/10' : 'hover:bg-accent/50'
      )}
    >
      <div className="w-44 shrink-0 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold">{font.family}</span>
          {font.is_variable === 1 && (
            <span className="rounded bg-primary/15 px-1 text-[9px] font-bold text-primary">
              VAR
            </span>
          )}
          {font.is_google_font === 1 && <Globe className="h-3 w-3 text-sky-500 shrink-0" />}
          {isWin && <Monitor className="h-3 w-3 text-amber-500 shrink-0" />}
        </div>
        <div className="truncate text-[11px] text-muted-foreground">
          {font.subfamily || 'Regular'} · {font.weight || 400}
        </div>
      </div>

      <div className="flex-1 min-w-0 overflow-hidden">
        <div
          className="truncate text-foreground"
          style={{
            fontFamily: `"${loadedFamily}", sans-serif`,
            fontSize: `${Math.min(fontSize, 36)}px`,
          }}
        >
          {sampleText || font.family}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void toggleActivation(font.id);
          }}
          disabled={isWin}
          className={cn(
            'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors',
            isWin
              ? 'bg-muted text-muted-foreground cursor-not-allowed opacity-60'
              : isActivated
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
          )}
        >
          <Power className="h-3 w-3" />
          <span>{isWin ? 'System' : isActivated ? 'Active' : 'Activate'}</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            togglePin(font.id);
          }}
          className={cn(
            'rounded-md p-1.5',
            isPinned
              ? 'bg-primary/15 text-primary'
              : 'text-muted-foreground hover:bg-accent hover:text-foreground'
          )}
          aria-label="Pin for compare"
        >
          <Columns2 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void toggleFavorite(font.id);
          }}
          className={cn(
            'rounded-md p-1.5',
            isFavorite ? 'text-amber-500' : 'text-muted-foreground hover:bg-accent'
          )}
          aria-label="Toggle favorite"
        >
          <Star className={cn('h-3.5 w-3.5', isFavorite && 'fill-current')} />
        </button>
      </div>
    </div>
  );
}

export function FontList({ fonts }: { fonts: FontItem[] }) {
  const { selectedFont, selectFont } = useFontStore();
  const containerRef = React.useRef<HTMLDivElement>(null);

  const rowVirtualizer = useVirtualizer({
    count: fonts.length,
    getScrollElement: () => containerRef.current,
    estimateSize: () => 68,
    overscan: 8,
  });

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (fonts.length === 0) return;
    const currentIdx = selectedFont ? fonts.findIndex((f) => f.id === selectedFont.id) : -1;
    let nextIdx = currentIdx;
    if (e.key === 'ArrowDown') nextIdx = Math.min(fonts.length - 1, currentIdx + 1);
    else if (e.key === 'ArrowUp') nextIdx = Math.max(0, currentIdx - 1);
    else return;

    if (nextIdx !== currentIdx && fonts[nextIdx]) {
      e.preventDefault();
      void selectFont(fonts[nextIdx]);
      rowVirtualizer.scrollToIndex(nextIdx, { align: 'auto' });
    }
  };

  if (fonts.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-xs text-muted-foreground">
        No fonts match your current selection.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="listbox"
      aria-label="Fonts list"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="flex-1 overflow-y-auto outline-none"
    >
      <div className="relative w-full" style={{ height: `${rowVirtualizer.getTotalSize()}px` }}>
        {rowVirtualizer.getVirtualItems().map((virtualRow) => {
          const font = fonts[virtualRow.index];
          return (
            <div
              key={virtualRow.key}
              className="absolute left-0 top-0 w-full"
              style={{ transform: `translateY(${virtualRow.start}px)` }}
            >
              <FontListRow font={font} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
