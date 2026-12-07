import React from 'react';
import { Power, Star } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import type { GoogleFontItem } from '@shared/types';
import { LogoSpinner } from '@/components/ui/Logo';
import { ensureGoogleFontStylesheet } from '@/lib/fontPreview';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

/**
 * Shared virtualized list row for Google Font families (used by Google Fonts Browser and Favorites).
 */
export const GoogleFontListRow = React.memo(function GoogleFontListRow({
  item,
  rowHeight,
}: {
  item: GoogleFontItem;
  rowHeight: number;
}) {
  const sampleText = useFontStore((s) => s.sampleText);
  const fontSize = useFontStore((s) => s.fontSize);
  const googleFontsOffline = useFontStore((s) => s.googleFontsOffline);
  const keepCache = useFontStore((s) => s.settings.keepGoogleFontsCachedAfterDeactivate);
  const isBusy = useFontStore((s) => s.downloadingGoogleFamily === item.family);
  const isSelected = useFontStore(
    (s) =>
      s.selectedGoogleFont?.family === item.family ||
      s.selectedFont?.google_family === item.family ||
      (s.selectedFont?.is_google_font === 1 && s.selectedFont.family === item.family)
  );
  const isActivated = useFontStore(
    (s) => item.isActive || item.activeFontIds.some((id) => s.activatedFonts.includes(id))
  );
  const isFavorite = useFontStore(
    (s) => s.favoriteGoogleFamilies.includes(item.family) || item.isFavorite
  );

  const { activateGoogleFont, deactivateGoogleFont, toggleGoogleFavorite, selectGoogleFont } =
    useFontStore(
      useShallow((s) => ({
        activateGoogleFont: s.activateGoogleFont,
        deactivateGoogleFont: s.deactivateGoogleFont,
        toggleGoogleFavorite: s.toggleGoogleFavorite,
        selectGoogleFont: s.selectGoogleFont,
      }))
    );

  React.useEffect(() => {
    if (!googleFontsOffline && !item.isActive) {
      ensureGoogleFontStylesheet(item.family);
    }
  }, [item.family, item.isActive, googleFontsOffline]);

  return (
    <div
      role="option"
      aria-selected={isSelected}
      tabIndex={0}
      onClick={() => void selectGoogleFont(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          void selectGoogleFont(item);
        }
      }}
      style={{ height: `${rowHeight}px` }}
      className={cn(
        'group flex items-center gap-4 border-b border-border px-4 transition-colors cursor-pointer select-none outline-none',
        isSelected ? 'bg-accent' : 'hover:bg-accent/50'
      )}
    >
      <div className="w-48 shrink-0 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold">{item.family}</span>
          {item.axes.length > 0 && (
            <span className="rounded bg-muted px-1 text-[10px] font-bold text-foreground">VAR</span>
          )}
        </div>
        <div className="truncate text-[11px] text-muted-foreground">
          {item.category} · {item.variants.length} {item.variants.length === 1 ? 'style' : 'styles'}
        </div>
      </div>

      <div className="flex-1 min-w-0 overflow-hidden">
        <div
          className="truncate leading-tight text-foreground"
          style={{
            fontFamily: `"${item.family}", sans-serif`,
            fontSize: `${fontSize}px`,
          }}
        >
          {sampleText || item.family}
        </div>
      </div>

      <div
        className={cn(
          'flex items-center gap-1.5 shrink-0 transition-opacity',
          isBusy
            ? 'visible opacity-100 pointer-events-auto'
            : 'invisible opacity-0 pointer-events-none group-hover:visible group-hover:opacity-100 group-hover:pointer-events-auto focus-within:visible focus-within:opacity-100 focus-within:pointer-events-auto'
        )}
      >
        <button
          type="button"
          disabled={isBusy}
          onClick={(e) => {
            e.stopPropagation();
            if (isActivated) {
              void deactivateGoogleFont(item.family);
            } else {
              void activateGoogleFont(item.family);
            }
          }}
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-60',
            isActivated
              ? 'bg-foreground text-background hover:opacity-90'
              : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
          )}
          title={
            isActivated
              ? keepCache
                ? 'Deactivate Google Font'
                : 'Deactivate and uninstall Google Font'
              : 'Activate Google Font in your session'
          }
        >
          {isBusy ? <LogoSpinner className="h-3 w-3" /> : <Power className="h-3 w-3" />}
          <span>
            {isBusy
              ? isActivated
                ? 'Deactivating...'
                : 'Activating...'
              : isActivated
                ? 'Active'
                : 'Activate'}
          </span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={(e) => {
            e.stopPropagation();
            void toggleGoogleFavorite(item);
          }}
          className={cn(
            'rounded-lg p-1.5 disabled:opacity-60',
            isFavorite ? 'text-foreground' : 'text-muted-foreground hover:bg-muted'
          )}
          aria-label="Toggle favorite"
          title={isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
        >
          <Star className={cn('h-3.5 w-3.5', isFavorite && 'fill-current')} />
        </button>
      </div>
    </div>
  );
});
