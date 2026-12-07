import React from 'react';
import { Globe, Monitor, Power, Star } from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useShallow } from 'zustand/react/shallow';
import type { FontItem, GoogleFontItem } from '@shared/types';
import { GoogleFontListRow } from '@/components/google-fonts/GoogleFontListRow';
import { LogoSpinner } from '@/components/ui/Logo';
import {
  buildFontDisplayEntries,
  filterFavoriteGoogleItems,
  type FontDisplayEntry,
} from '@/lib/fontGroups';
import { loadFontFace } from '@/lib/fontPreview';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

const FontListRow = React.memo(function FontListRow({
  entry,
  rowHeight,
}: {
  entry: FontDisplayEntry;
  rowHeight: number;
}) {
  const font = entry.representative;

  const { selectFont, toggleActivation, activateFamily, toggleFavorite } = useFontStore(
    useShallow((s) => ({
      selectFont: s.selectFont,
      toggleActivation: s.toggleActivation,
      activateFamily: s.activateFamily,
      toggleFavorite: s.toggleFavorite,
    }))
  );

  const sampleText = useFontStore((s) => s.sampleText);
  const fontSize = useFontStore((s) => s.fontSize);

  const isSelected = useFontStore(
    (s) => s.selectedFont !== null && entry.variants.some((v) => v.id === s.selectedFont!.id)
  );
  const activeCount = useFontStore((s) => {
    let count = 0;
    for (const v of entry.variants) {
      if (s.activatedFonts.includes(v.id)) count++;
    }
    return count;
  });
  const isFavorite = useFontStore((s) =>
    entry.variants.some((v) => s.favoriteFonts.includes(v.id))
  );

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

  const isActivated = activeCount > 0;
  const isVariable = entry.variants.some((v) => v.is_variable === 1);
  const isGoogle = entry.variants.some((v) => v.is_google_font === 1);
  const isWin = entry.variants.every((v) => v.installed_in_windows === 1);

  const weights = entry.variants.map((v) => v.weight || 400);
  const minW = Math.min(...weights);
  const maxW = Math.max(...weights);
  const weightRangeLabel = minW === maxW ? `${minW}` : `${minW}–${maxW}`;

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
      style={{ height: `${rowHeight}px` }}
      className={cn(
        'group flex items-center gap-4 border-b border-border px-4 transition-colors cursor-pointer select-none',
        isSelected ? 'bg-accent' : 'hover:bg-accent/50'
      )}
    >
      <div className="w-48 shrink-0 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold">{entry.family}</span>
          {isVariable && (
            <span className="rounded bg-muted px-1 text-[10px] font-bold text-foreground">VAR</span>
          )}
          {isGoogle && <Globe className="h-3 w-3 text-muted-foreground shrink-0" />}
          {isWin && (
            <span title="Already installed on system">
              <Monitor className="h-3 w-3 text-muted-foreground shrink-0" />
            </span>
          )}
        </div>
        <div className="truncate text-[11px] text-muted-foreground">
          {entry.isGroupedSet
            ? `${entry.variants.length} ${entry.variants.length === 1 ? 'style' : 'styles'} · ${weightRangeLabel}`
            : `${font.subfamily || 'Regular'} · ${font.weight || 400}`}
        </div>
      </div>

      <div className="flex-1 min-w-0 overflow-hidden">
        <div
          className="truncate leading-tight text-foreground"
          style={{
            fontFamily: `"${loadedFamily}", sans-serif`,
            fontSize: `${fontSize}px`,
          }}
        >
          {sampleText || entry.family}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0 invisible opacity-0 pointer-events-none transition-opacity group-hover:visible group-hover:opacity-100 group-hover:pointer-events-auto focus-within:visible focus-within:opacity-100 focus-within:pointer-events-auto">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (entry.isGroupedSet && entry.variants.length > 1) {
              void activateFamily(entry.family, !isActivated);
            } else {
              void toggleActivation(font.id);
            }
          }}
          disabled={isWin}
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
            isWin
              ? 'bg-muted text-muted-foreground cursor-not-allowed opacity-60'
              : isActivated
                ? 'bg-foreground text-background hover:opacity-90'
                : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
          )}
        >
          <Power className="h-3 w-3" />
          <span>
            {isWin
              ? 'System'
              : isActivated
                ? entry.isGroupedSet && entry.variants.length > 1
                  ? `${activeCount}/${entry.variants.length} Active`
                  : 'Active'
                : 'Activate'}
          </span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void toggleFavorite(font.id);
          }}
          className={cn(
            'rounded-lg p-1.5',
            isFavorite ? 'text-foreground' : 'text-muted-foreground hover:bg-muted'
          )}
          aria-label="Toggle favorite"
        >
          <Star className={cn('h-3.5 w-3.5', isFavorite && 'fill-current')} />
        </button>
      </div>
    </div>
  );
});

export function FontList({ fonts }: { fonts: FontItem[] }) {
  const {
    showVariantsSeparately,
    sidebarSection,
    filters,
    googleFonts,
    favoriteGoogleFamilies,
    selectedFont,
    selectedGoogleFont,
    selectFont,
    selectGoogleFont,
    isLoading,
    fontSize,
  } = useFontStore(
    useShallow((s) => ({
      showVariantsSeparately: s.settings.showVariantsSeparately,
      sidebarSection: s.sidebarSection,
      filters: s.filters,
      googleFonts: s.googleFonts,
      favoriteGoogleFamilies: s.favoriteGoogleFamilies,
      selectedFont: s.selectedFont,
      selectedGoogleFont: s.selectedGoogleFont,
      selectFont: s.selectFont,
      selectGoogleFont: s.selectGoogleFont,
      isLoading: s.isLoading,
      fontSize: s.fontSize,
    }))
  );
  const containerRef = React.useRef<HTMLDivElement>(null);

  const rowHeight = Math.max(68, Math.round(fontSize * 1.35 + 24));

  const entries = React.useMemo(
    () => buildFontDisplayEntries(fonts, showVariantsSeparately),
    [fonts, showVariantsSeparately]
  );

  const favoriteGoogleItems = React.useMemo(() => {
    if (sidebarSection !== 'favorites') return [];
    return filterFavoriteGoogleItems(googleFonts, favoriteGoogleFamilies, fonts, filters);
  }, [sidebarSection, googleFonts, favoriteGoogleFamilies, fonts, filters]);

  const listItems = React.useMemo<
    Array<{ kind: 'local'; entry: FontDisplayEntry } | { kind: 'google'; item: GoogleFontItem }>
  >(
    () => [
      ...entries.map((entry) => ({ kind: 'local' as const, entry })),
      ...favoriteGoogleItems.map((item) => ({ kind: 'google' as const, item })),
    ],
    [entries, favoriteGoogleItems]
  );

  const rowVirtualizer = useVirtualizer({
    count: listItems.length,
    getScrollElement: () => containerRef.current,
    estimateSize: () => rowHeight,
    overscan: 8,
  });

  React.useEffect(() => {
    rowVirtualizer.measure();
  }, [rowHeight, rowVirtualizer]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (listItems.length === 0) return;
    const currentIdx = listItems.findIndex((row) =>
      row.kind === 'local'
        ? selectedFont !== null && row.entry.variants.some((v) => v.id === selectedFont.id)
        : selectedGoogleFont?.family === row.item.family
    );
    let nextIdx = currentIdx;
    if (e.key === 'ArrowDown') nextIdx = Math.min(listItems.length - 1, currentIdx + 1);
    else if (e.key === 'ArrowUp') nextIdx = Math.max(0, currentIdx - 1);
    else return;

    if (nextIdx !== currentIdx && listItems[nextIdx]) {
      e.preventDefault();
      const target = listItems[nextIdx];
      if (target.kind === 'local') {
        void selectFont(target.entry.representative);
      } else {
        void selectGoogleFont(target.item);
      }
      rowVirtualizer.scrollToIndex(nextIdx, { align: 'auto' });
    }
  };

  if (listItems.length === 0) {
    if (isLoading) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
          <LogoSpinner className="h-7 w-7 text-foreground" />
          <p className="text-xs font-medium text-muted-foreground">Loading fonts...</p>
        </div>
      );
    }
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
          const row = listItems[virtualRow.index];
          return (
            <div
              key={row.kind === 'local' ? row.entry.key : `gf-${row.item.family}`}
              className="absolute left-0 top-0 w-full"
              style={{ transform: `translateY(${virtualRow.start}px)` }}
            >
              {row.kind === 'local' ? (
                <FontListRow entry={row.entry} rowHeight={rowHeight} />
              ) : (
                <GoogleFontListRow item={row.item} rowHeight={rowHeight} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
