import React from 'react';
import { Columns2, Layers, Power, Star, Trash2 } from 'lucide-react';
import type { FontItem } from '@shared/types';
import { CompareView } from '@/components/detail/CompareView';
import { FontMetadataTab } from '@/components/detail/FontMetadataTab';
import { GlyphGrid } from '@/components/detail/GlyphGrid';
import { OpenTypeFeatures } from '@/components/detail/OpenTypeFeatures';
import { PreviewControls } from '@/components/detail/PreviewControls';
import { VariableAxes } from '@/components/detail/VariableAxes';
import { ConfirmDialog } from '@/components/modals/ConfirmDialog';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

type DetailTab = 'preview' | 'axes' | 'features' | 'glyphs' | 'info' | 'compare';

export function FontDetail({ font }: { font: FontItem | null }) {
  const {
    selectedFamilyFonts,
    selectFont,
    pinnedFonts,
    togglePin,
    toggleActivation,
    activateFamily,
    toggleFavorite,
    activatedFonts,
    favoriteFonts,
    deleteFont,
  } = useFontStore();

  const [activeTab, setActiveTab] = React.useState<DetailTab>('preview');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = React.useState(false);

  if (!font) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center text-muted-foreground">
        <Layers className="h-9 w-9 mb-2 opacity-30" />
        <p className="text-sm font-medium text-foreground">No font selected</p>
        <p className="mt-1 text-xs">
          Select a font from the library to preview, inspect glyphs, adjust variable axes, or
          activate it.
        </p>
      </div>
    );
  }

  const isPinned = pinnedFonts.includes(font.id);
  const isActivated = activatedFonts.includes(font.id);
  const isFavorite = favoriteFonts.includes(font.id);
  const isWindowsInstalled = font.installed_in_windows === 1;
  const familyHasActive = selectedFamilyFonts.some((f) => activatedFonts.includes(f.id));

  const tabs: Array<{ id: DetailTab; label: string }> = [
    { id: 'preview', label: 'Preview' },
    { id: 'axes', label: 'Axes' },
    { id: 'features', label: 'Features' },
    { id: 'glyphs', label: 'Glyphs' },
    { id: 'info', label: 'Info & Tags' },
    { id: 'compare', label: `Compare${pinnedFonts.length > 0 ? ` (${pinnedFonts.length})` : ''}` },
  ];

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background">
      <div className="border-b p-4 space-y-3 shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-semibold">{font.family}</h2>
            <p className="truncate text-xs text-muted-foreground">
              {font.subfamily || 'Regular'} · Weight {font.weight || 400}
              {font.glyph_count ? ` · ${font.glyph_count} glyphs` : ''}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => void toggleFavorite(font.id)}
              className={cn(
                'rounded-lg border p-1.5 transition-colors',
                isFavorite
                  ? 'text-amber-500 border-amber-500/40'
                  : 'text-muted-foreground hover:bg-accent'
              )}
              aria-label="Toggle favorite"
              title="Favorite"
            >
              <Star className={cn('h-3.5 w-3.5', isFavorite && 'fill-current')} />
            </button>
            <button
              onClick={() => togglePin(font.id)}
              className={cn(
                'rounded-lg border p-1.5 transition-colors',
                isPinned
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'text-muted-foreground hover:bg-accent'
              )}
              aria-label="Toggle pin for compare"
              title="Pin for side-by-side comparison"
            >
              <Columns2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setConfirmDeleteOpen(true)}
              className="rounded-lg border p-1.5 text-muted-foreground hover:border-destructive hover:text-destructive"
              aria-label="Remove from library"
              title="Remove from Fontastic library"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => void toggleActivation(font.id)}
            disabled={isWindowsInstalled}
            className={cn(
              'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
              isWindowsInstalled
                ? 'bg-muted text-muted-foreground cursor-not-allowed'
                : isActivated
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-primary text-primary-foreground hover:opacity-90'
            )}
          >
            <Power className="h-3.5 w-3.5" />
            <span>
              {isWindowsInstalled
                ? 'Installed in Windows'
                : isActivated
                  ? 'Deactivate Style'
                  : 'Activate Style'}
            </span>
          </button>

          {selectedFamilyFonts.length > 1 && (
            <button
              onClick={() => void activateFamily(font.family, !familyHasActive)}
              className="rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
              title="Activate or deactivate all styles in this family"
            >
              {familyHasActive
                ? 'Deactivate Family'
                : `Activate Family (${selectedFamilyFonts.length})`}
            </button>
          )}
        </div>

        {selectedFamilyFonts.length > 1 && (
          <div className="space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Family Weights & Styles ({selectedFamilyFonts.length})
            </div>
            <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
              {selectedFamilyFonts.map((variant) => {
                const isVarSelected = variant.id === font.id;
                const isVarActive = activatedFonts.includes(variant.id);
                return (
                  <button
                    key={variant.id}
                    onClick={() => void selectFont(variant)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] transition-colors',
                      isVarSelected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'bg-muted/50 text-foreground hover:bg-accent'
                    )}
                  >
                    {isVarActive && (
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          isVarSelected ? 'bg-white' : 'bg-emerald-500'
                        )}
                      />
                    )}
                    <span>{variant.subfamily || 'Regular'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <nav className="flex overflow-x-auto border-b px-2 shrink-0">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'shrink-0 border-b-2 px-2.5 py-2 text-xs font-medium transition-colors',
              activeTab === tab.id
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === 'preview' && <PreviewControls font={font} />}
        {activeTab === 'axes' && <VariableAxes font={font} />}
        {activeTab === 'features' && <OpenTypeFeatures font={font} />}
        {activeTab === 'glyphs' && <GlyphGrid font={font} />}
        {activeTab === 'info' && <FontMetadataTab font={font} />}
        {activeTab === 'compare' && <CompareView />}
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Remove Font from Library"
        message={`Remove "${font.family} (${font.subfamily || 'Regular'})" from Fontastic's index? The font file on disk will not be deleted.`}
        confirmLabel="Remove"
        destructive
        onConfirm={() => void deleteFont(font.id)}
        onClose={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
