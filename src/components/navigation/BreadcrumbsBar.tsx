import { useShallow } from 'zustand/react/shallow';
import { useFontStore } from '@/stores/fontStore';

const SECTION_LABELS: Record<string, string> = {
  all: 'All Fonts',
  system: 'System Fonts',
  favorites: 'Favorites',
  activated: 'Active Fonts',
  google: 'Google Fonts',
  duplicates: 'Duplicates',
  corrupt: 'Corrupt Files',
};

const TAB_LABELS: Record<string, string> = {
  variants: 'Variants',
  waterfall: 'Waterfall',
  axes: 'Variable Axes',
  features: 'OpenType Features',
  glyphs: 'Glyphs',
  info: 'Info',
};

export function BreadcrumbsBar() {
  const {
    sidebarSection,
    filters,
    folders,
    collections,
    tags,
    detailOpen,
    detailTab,
    compareOpen,
    settingsOpen,
    previewOpen,
    previewSource,
    previewTargetGoogleVariant,
    selectedFont,
    selectedGoogleFont,
    closeDetail,
    closeCompare,
    closeSettings,
    closePreview,
    resetFilters,
    setSidebarSection,
  } = useFontStore(
    useShallow((s) => ({
      sidebarSection: s.sidebarSection,
      filters: s.filters,
      folders: s.folders,
      collections: s.collections,
      tags: s.tags,
      detailOpen: s.detailOpen,
      detailTab: s.detailTab,
      compareOpen: s.compareOpen,
      settingsOpen: s.settingsOpen,
      previewOpen: s.previewOpen,
      previewSource: s.previewSource,
      previewTargetGoogleVariant: s.previewTargetGoogleVariant,
      selectedFont: s.selectedFont,
      selectedGoogleFont: s.selectedGoogleFont,
      closeDetail: s.closeDetail,
      closeCompare: s.closeCompare,
      closeSettings: s.closeSettings,
      closePreview: s.closePreview,
      resetFilters: s.resetFilters,
      setSidebarSection: s.setSidebarSection,
    }))
  );

  const inSubView = settingsOpen || previewOpen || compareOpen || detailOpen;

  const sectionLabel = SECTION_LABELS[sidebarSection] || 'All Fonts';

  let scopeLabel: string | null = null;
  if (filters.collectionId !== null) {
    scopeLabel = collections.find((c) => c.id === filters.collectionId)?.name || 'Collection';
  } else if (filters.folderId !== null && sidebarSection !== 'system') {
    const fp = folders.find((f) => f.id === filters.folderId)?.path;
    scopeLabel = fp ? fp.split(/[\\/]/).filter(Boolean).pop() || fp : 'Folder';
  } else if (filters.tagId !== null) {
    scopeLabel = tags.find((t) => t.id === filters.tagId)?.name || 'Tag';
  }

  const handleGoRoot = () => {
    if (inSubView) {
      closeDetail();
      return;
    }
    if (scopeLabel || sidebarSection !== 'all') {
      void resetFilters();
    }
  };

  const handleGoSection = () => {
    if (inSubView) {
      closeDetail();
      return;
    }
    void setSidebarSection(sidebarSection);
  };

  const handleBack = () => {
    if (settingsOpen) {
      closeSettings();
      return;
    }
    if (previewOpen) {
      closePreview();
      return;
    }
    if (compareOpen) {
      closeCompare();
      return;
    }
    closeDetail();
  };

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-border bg-background px-4 text-xs select-none"
    >
      <div className="flex items-center gap-1.5 min-w-0">
        {inSubView && (
          <button
            type="button"
            onClick={handleBack}
            className="mr-1.5 inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent"
            aria-label="Back"
            title={
              previewOpen && previewSource === 'detail'
                ? 'Back to font details'
                : 'Back to font list'
            }
          >
            <span aria-hidden="true">←</span>
            <span>Back</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleGoRoot}
          className="rounded-md px-1.5 py-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <span
            className={
              !inSubView && !scopeLabel && sidebarSection === 'all'
                ? 'font-semibold text-foreground'
                : ''
            }
          >
            {sidebarSection === 'all' ? 'All Fonts' : 'Home'}
          </span>
        </button>

        {sidebarSection !== 'all' && (
          <>
            <span className="text-muted-foreground/60" aria-hidden="true">
              /
            </span>
            <button
              type="button"
              onClick={handleGoSection}
              className={`rounded-md px-1.5 py-1 transition-colors hover:bg-muted hover:text-foreground truncate ${
                !inSubView && !scopeLabel
                  ? 'font-semibold text-foreground'
                  : 'text-muted-foreground'
              }`}
            >
              {sectionLabel}
            </button>
          </>
        )}

        {scopeLabel && (
          <>
            <span className="text-muted-foreground/60" aria-hidden="true">
              /
            </span>
            <button
              type="button"
              onClick={closeDetail}
              className={`rounded-md px-1.5 py-1 transition-colors hover:bg-muted hover:text-foreground truncate ${
                !inSubView ? 'font-semibold text-foreground' : 'text-muted-foreground'
              }`}
            >
              {scopeLabel}
            </button>
          </>
        )}

        {inSubView &&
          (settingsOpen || previewOpen || compareOpen || selectedFont || selectedGoogleFont) && (
            <>
              <span className="text-muted-foreground/60" aria-hidden="true">
                /
              </span>
              {settingsOpen ? (
                <span className="truncate font-semibold text-foreground">
                  Settings &amp; Diagnostics
                </span>
              ) : previewOpen &&
                previewSource === 'detail' &&
                (selectedFont || selectedGoogleFont) ? (
                <>
                  <button
                    type="button"
                    onClick={closePreview}
                    className="rounded-md px-1.5 py-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground truncate"
                  >
                    {selectedFont ? selectedFont.family : selectedGoogleFont?.family}
                  </button>
                  {(selectedFont || previewTargetGoogleVariant) && (
                    <>
                      <span className="text-muted-foreground/60" aria-hidden="true">
                        /
                      </span>
                      <span className="truncate text-muted-foreground">
                        {selectedFont
                          ? selectedFont.subfamily || 'Regular'
                          : previewTargetGoogleVariant?.label}
                      </span>
                    </>
                  )}
                  <span className="text-muted-foreground/60" aria-hidden="true">
                    /
                  </span>
                  <span className="truncate font-semibold text-foreground">Preview</span>
                </>
              ) : previewOpen ? (
                <span className="truncate font-semibold text-foreground">Specimen Preview</span>
              ) : compareOpen ? (
                <span className="truncate font-semibold text-foreground">Compare Fonts</span>
              ) : (
                <>
                  <span className="truncate font-semibold text-foreground">
                    {selectedFont ? selectedFont.family : selectedGoogleFont?.family}
                  </span>
                  <span className="text-muted-foreground/60" aria-hidden="true">
                    /
                  </span>
                  <span className="truncate text-muted-foreground">
                    {TAB_LABELS[detailTab] || 'Variants'}
                  </span>
                </>
              )}
            </>
          )}
      </div>
    </nav>
  );
}
