import React from 'react';
import { Power, Star, Trash2 } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { FontMetadataTab } from '@/components/detail/FontMetadataTab';
import { GlyphGrid } from '@/components/detail/GlyphGrid';
import { GoogleFontDetailBody } from '@/components/detail/GoogleFontDetailBody';
import { OpenTypeFeatures } from '@/components/detail/OpenTypeFeatures';
import { VariantsSpecimenList } from '@/components/detail/VariantsSpecimenList';
import { VariableAxes } from '@/components/detail/VariableAxes';
import { WaterfallView } from '@/components/detail/WaterfallView';
import { ConfirmDialog } from '@/components/modals/ConfirmDialog';
import { LogoSpinner } from '@/components/ui/Logo';
import { cn } from '@/lib/utils';
import { useFontStore, type DetailTab } from '@/stores/fontStore';

export function FontDetail() {
  const {
    selectedFont,
    selectedGoogleFont,
    selectedFamilyFonts,
    toggleActivation,
    activateFamily,
    toggleFavorite,
    activatedFonts,
    activationProgress,
    favoriteFonts,
    favoriteGoogleFamilies,
    deleteFont,
    downloadingGoogleFamily,
    activateGoogleFont,
    deactivateGoogleFont,
    toggleGoogleFavorite,
    detailTab,
    setDetailTab,
    closeDetail,
  } = useFontStore(
    useShallow((s) => ({
      selectedFont: s.selectedFont,
      selectedGoogleFont: s.selectedGoogleFont,
      selectedFamilyFonts: s.selectedFamilyFonts,
      toggleActivation: s.toggleActivation,
      activateFamily: s.activateFamily,
      toggleFavorite: s.toggleFavorite,
      activatedFonts: s.activatedFonts,
      activationProgress: s.activationProgress,
      favoriteFonts: s.favoriteFonts,
      favoriteGoogleFamilies: s.favoriteGoogleFamilies,
      deleteFont: s.deleteFont,
      downloadingGoogleFamily: s.downloadingGoogleFamily,
      activateGoogleFont: s.activateGoogleFont,
      deactivateGoogleFont: s.deactivateGoogleFont,
      toggleGoogleFavorite: s.toggleGoogleFavorite,
      detailTab: s.detailTab,
      setDetailTab: s.setDetailTab,
      closeDetail: s.closeDetail,
    }))
  );

  const [confirmDeleteOpen, setConfirmDeleteOpen] = React.useState(false);

  const font = selectedFont;
  const gFont = !font ? selectedGoogleFont : null;
  if (!font && !gFont) return null;

  const tabs: Array<{ id: DetailTab; label: string }> = [
    { id: 'variants', label: 'Variants' },
    { id: 'waterfall', label: 'Waterfall' },
    { id: 'axes', label: 'Variable Axes' },
    { id: 'features', label: 'Features' },
    { id: 'glyphs', label: 'Glyphs' },
    { id: 'info', label: 'Info' },
  ];

  const activeTab: DetailTab = detailTab;
  const isActivated = font ? activatedFonts.includes(font.id) : false;
  const isFavorite = font ? favoriteFonts.includes(font.id) : false;
  const isWindowsInstalled = font ? font.installed_in_windows === 1 : false;
  const familyHasActive = selectedFamilyFonts.some((f) => activatedFonts.includes(f.id));
  const isBusyGoogle = gFont ? downloadingGoogleFamily === gFont.family : false;
  const isGoogleCatalogActive = gFont
    ? gFont.isActive || gFont.activeFontIds.some((id) => activatedFonts.includes(id))
    : false;
  const isGoogleCatalogFavorite = gFont
    ? favoriteGoogleFamilies.includes(gFont.family) || gFont.isFavorite
    : false;
  const isGoogleLocalFont = Boolean(font && font.is_google_font === 1);
  const googleFamilyName = font?.google_family || font?.family || '';

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-background">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5 shrink-0">
        {font ? (
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-lg font-semibold tracking-tight text-foreground">
                {font.family}
              </h1>
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground shrink-0">
                {selectedFamilyFonts.length}{' '}
                {selectedFamilyFonts.length === 1 ? 'variant' : 'variants'}
              </span>
              {font.is_variable === 1 && (
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-[10px] font-bold uppercase text-foreground shrink-0">
                  Variable
                </span>
              )}
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {font.subfamily || 'Regular'} · Weight {font.weight || 400}
              {font.glyph_count ? ` · ${font.glyph_count} glyphs` : ''}
              {font.foundry ? ` · ${font.foundry}` : ''}
            </p>
          </div>
        ) : (
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-lg font-semibold tracking-tight text-foreground">
                {gFont!.family}
              </h1>
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground shrink-0">
                {gFont!.variants.length} {gFont!.variants.length === 1 ? 'variant' : 'variants'}
              </span>
              {gFont!.axes.length > 0 && (
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-[10px] font-bold uppercase text-foreground shrink-0">
                  Variable
                </span>
              )}
            </div>
            <p className="truncate text-xs text-muted-foreground">
              Google Fonts · {gFont!.category} · {gFont!.license}
              {gFont!.designer ? ` · ${gFont!.designer}` : ''}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {font && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (isGoogleLocalFont) {
                    if (isActivated || familyHasActive) {
                      void deactivateGoogleFont(googleFamilyName);
                    } else {
                      void activateGoogleFont(googleFamilyName);
                    }
                    return;
                  }
                  void toggleActivation(font.id);
                }}
                disabled={isWindowsInstalled || downloadingGoogleFamily === googleFamilyName}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors',
                  isWindowsInstalled
                    ? 'bg-muted text-muted-foreground cursor-not-allowed opacity-60'
                    : isActivated
                      ? 'bg-foreground text-background hover:opacity-90'
                      : 'bg-primary text-primary-foreground hover:opacity-90'
                )}
              >
                {isGoogleLocalFont && downloadingGoogleFamily === googleFamilyName ? (
                  <LogoSpinner className="h-3.5 w-3.5" />
                ) : (
                  <Power className="h-3.5 w-3.5" />
                )}
                <span>
                  {isWindowsInstalled
                    ? 'Installed on System'
                    : isGoogleLocalFont
                      ? isActivated || familyHasActive
                        ? 'Deactivate'
                        : 'Activate'
                      : isActivated
                        ? 'Deactivate Style'
                        : 'Activate Style'}
                </span>
              </button>

              {!isGoogleLocalFont && selectedFamilyFonts.length > 1 && (
                <button
                  type="button"
                  onClick={() => void activateFamily(font.family, !familyHasActive)}
                  disabled={Boolean(activationProgress)}
                  className="h-8 rounded-xl bg-muted px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Activate or deactivate all styles in this family"
                >
                  {familyHasActive
                    ? 'Deactivate Family'
                    : `Activate Family (${selectedFamilyFonts.length})`}
                </button>
              )}

              <button
                type="button"
                onClick={() => void toggleFavorite(font.id)}
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-xl transition-colors',
                  isFavorite
                    ? 'bg-accent text-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
                aria-label="Toggle favorite"
                title="Favorite"
              >
                <Star className={cn('h-3.5 w-3.5', isFavorite && 'fill-current')} />
              </button>

              {!isGoogleLocalFont && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-muted text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  aria-label="Remove from library"
                  title="Remove from Fontastic library"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </>
          )}

          {gFont && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (isGoogleCatalogActive) {
                    void deactivateGoogleFont(gFont.family);
                  } else {
                    void activateGoogleFont(gFont.family);
                  }
                }}
                disabled={isBusyGoogle}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors disabled:opacity-50',
                  isGoogleCatalogActive
                    ? 'bg-foreground text-background hover:opacity-90'
                    : 'bg-primary text-primary-foreground hover:opacity-90'
                )}
              >
                {isBusyGoogle ? (
                  <LogoSpinner className="h-3.5 w-3.5" />
                ) : (
                  <Power className="h-3.5 w-3.5" />
                )}
                <span>
                  {isBusyGoogle
                    ? isGoogleCatalogActive
                      ? 'Deactivating...'
                      : 'Activating...'
                    : isGoogleCatalogActive
                      ? 'Deactivate'
                      : 'Activate'}
                </span>
              </button>

              <button
                type="button"
                disabled={isBusyGoogle}
                onClick={() => void toggleGoogleFavorite(gFont)}
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-xl transition-colors disabled:opacity-50',
                  isGoogleCatalogFavorite
                    ? 'bg-accent text-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
                aria-label="Toggle favorite"
                title={isGoogleCatalogFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
              >
                <Star className={cn('h-3.5 w-3.5', isGoogleCatalogFavorite && 'fill-current')} />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="border-b border-border px-5 py-2 shrink-0">
        <nav className="inline-flex items-center gap-0.5 rounded-xl bg-muted p-0.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDetailTab(tab.id)}
              className={cn(
                'rounded-[9px] px-3 py-1 text-xs font-medium transition-colors',
                activeTab === tab.id
                  ? 'bg-card text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        {font && (
          <>
            {activeTab === 'variants' && (
              <VariantsSpecimenList
                selectedFont={font}
                familyFonts={selectedFamilyFonts.length > 0 ? selectedFamilyFonts : [font]}
              />
            )}
            {activeTab === 'waterfall' && (
              <WaterfallView
                localFont={font}
                familyFonts={selectedFamilyFonts.length > 0 ? selectedFamilyFonts : [font]}
              />
            )}
            {activeTab === 'axes' && <VariableAxes font={font} />}
            {activeTab === 'features' && <OpenTypeFeatures font={font} />}
            {activeTab === 'glyphs' && <GlyphGrid font={font} />}
            {activeTab === 'info' && <FontMetadataTab font={font} />}
          </>
        )}
        {gFont && <GoogleFontDetailBody item={gFont} activeTab={activeTab} />}
      </div>

      {font && (
        <ConfirmDialog
          open={confirmDeleteOpen}
          title="Remove Font from Library"
          message={`Remove "${font.family} (${font.subfamily || 'Regular'})" from Fontastic's index? The font file on disk will not be deleted.`}
          confirmLabel="Remove"
          destructive
          onConfirm={() => {
            void deleteFont(font.id);
            closeDetail();
          }}
          onClose={() => setConfirmDeleteOpen(false)}
        />
      )}
    </div>
  );
}
