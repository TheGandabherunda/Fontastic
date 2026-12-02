import React from 'react';
import { Columns2, Globe, Monitor, Power, Star } from 'lucide-react';
import type { FontItem } from '@shared/types';
import { loadFontFace } from '@/lib/fontPreview';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

interface FontCardProps {
  font: FontItem;
}

export function FontCard({ font }: FontCardProps) {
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

  const [loadedFamily, setLoadedFamily] = React.useState<string>('inherit');

  React.useEffect(() => {
    let active = true;
    if (font.is_corrupt === 0) {
      void loadFontFace(font.id, font.file_path).then((familyName) => {
        if (active) setLoadedFamily(familyName);
      });
    }
    return () => {
      active = false;
    };
  }, [font.id, font.file_path, font.is_corrupt]);

  const isSelected = selectedFont?.id === font.id;
  const isFavorite = favoriteFonts.includes(font.id);
  const isActivated = activatedFonts.includes(font.id);
  const isPinned = pinnedFonts.includes(font.id);
  const isWindowsInstalled = font.installed_in_windows === 1;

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
        'group flex h-[176px] flex-col justify-between rounded-xl border p-3 transition-all cursor-pointer select-none outline-none',
        isSelected
          ? 'border-primary bg-primary/8 ring-1 ring-primary shadow-xs'
          : 'border-border bg-card hover:border-primary/40 hover:shadow-xs'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{font.family}</div>
          <div className="truncate text-[11px] text-muted-foreground">
            {font.subfamily || 'Regular'} · {font.weight || 400}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {font.is_variable === 1 && (
            <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary">
              VAR
            </span>
          )}
          {font.is_google_font === 1 && (
            <span
              className="rounded bg-sky-500/15 p-1 text-sky-600 dark:text-sky-400"
              title="Google Font (Cached)"
            >
              <Globe className="h-2.5 w-2.5" />
            </span>
          )}
          {isWindowsInstalled && (
            <span
              className="rounded bg-amber-500/15 p-1 text-amber-600 dark:text-amber-400"
              title="Already installed in Windows"
            >
              <Monitor className="h-2.5 w-2.5" />
            </span>
          )}
        </div>
      </div>

      <div className="my-2 flex flex-1 items-center overflow-hidden rounded-lg bg-muted/40 px-2.5">
        <div
          className="w-full truncate leading-tight text-foreground"
          style={{
            fontFamily: `"${loadedFamily}", sans-serif`,
            fontSize: `${Math.min(fontSize, 42)}px`,
          }}
        >
          {sampleText || font.family}
        </div>
      </div>

      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void toggleActivation(font.id);
          }}
          disabled={isWindowsInstalled}
          className={cn(
            'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors',
            isWindowsInstalled
              ? 'bg-muted text-muted-foreground cursor-not-allowed opacity-60'
              : isActivated
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
          )}
          title={
            isWindowsInstalled
              ? 'Already installed in Windows'
              : isActivated
                ? 'Deactivate font'
                : 'Activate font'
          }
        >
          <Power className="h-3 w-3" />
          <span>{isWindowsInstalled ? 'System' : isActivated ? 'Active' : 'Activate'}</span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              togglePin(font.id);
            }}
            className={cn(
              'rounded-md p-1.5 transition-colors',
              isPinned
                ? 'bg-primary/15 text-primary'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            )}
            aria-label="Pin for compare"
            title={isPinned ? 'Unpin from Compare' : 'Pin for Compare'}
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
              'rounded-md p-1.5 transition-colors',
              isFavorite
                ? 'text-amber-500'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            )}
            aria-label="Toggle favorite"
            title={isFavorite ? 'Remove favorite' : 'Add to favorites'}
          >
            <Star className={cn('h-3.5 w-3.5', isFavorite && 'fill-current')} />
          </button>
        </div>
      </div>
    </div>
  );
}
