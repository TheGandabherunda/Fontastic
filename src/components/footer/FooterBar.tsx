import React from 'react';
import { Columns2, HelpCircle, Settings, Type } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { ThemeToggle } from '@/components/theme-toggle/ThemeToggle';
import { CustomDropdown } from '@/components/ui/custom-dropdown';
import { Slider } from '@/components/ui/slider';
import { StepperNumberInput } from '@/components/ui/specimen-controls';
import { buildFontDisplayEntries, filterFavoriteGoogleItems } from '@/lib/fontGroups';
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

function plural(n: number, singular: string, pluralWord: string): string {
  return n === 1 ? singular : pluralWord;
}

const SAMPLE_TEXT_PRESETS = [
  {
    value: 'The quick brown fox jumps over the lazy dog 0123456789',
    label: 'The quick brown fox jumps over the lazy dog 0123456789',
  },
  { value: '', label: 'Font Name (Default)' },
  {
    value: 'Sphinx of black quartz, judge my vow.',
    label: 'Sphinx of black quartz, judge my vow.',
  },
  { value: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', label: 'Uppercase (A–Z)' },
  { value: 'abcdefghijklmnopqrstuvwxyz', label: 'Lowercase (a–z)' },
  { value: '0123456789 !@#$%&*?', label: 'Numbers & Symbols (0–9)' },
];

export function FooterBar() {
  const {
    sidebarSection,
    filters,
    folders,
    collections,
    tags,
    fonts,
    corruptFonts,
    duplicateGroups,
    googleFonts,
    favoriteGoogleFamilies,
    settings,
    activatedFonts,
    sampleText,
    setSampleText,
    fontSize,
    setFontSize,
    pinnedFonts,
    previewOpen,
    compareOpen,
    settingsOpen,
    openCompare,
    openGeneralPreview,
    openSettings,
    closeSettings,
    setActiveModal,
  } = useFontStore(
    useShallow((s) => ({
      sidebarSection: s.sidebarSection,
      filters: s.filters,
      folders: s.folders,
      collections: s.collections,
      tags: s.tags,
      fonts: s.fonts,
      corruptFonts: s.corruptFonts,
      duplicateGroups: s.duplicateGroups,
      googleFonts: s.googleFonts,
      favoriteGoogleFamilies: s.favoriteGoogleFamilies,
      settings: s.settings,
      activatedFonts: s.activatedFonts,
      sampleText: s.sampleText,
      setSampleText: s.setSampleText,
      fontSize: s.fontSize,
      setFontSize: s.setFontSize,
      pinnedFonts: s.pinnedFonts,
      previewOpen: s.previewOpen,
      compareOpen: s.compareOpen,
      settingsOpen: s.settingsOpen,
      openCompare: s.openCompare,
      openGeneralPreview: s.openGeneralPreview,
      openSettings: s.openSettings,
      closeSettings: s.closeSettings,
      setActiveModal: s.setActiveModal,
    }))
  );

  const sampleBoxRef = React.useRef<HTMLDivElement>(null);

  const isPresetSample = SAMPLE_TEXT_PRESETS.some((p) => p.value === sampleText);
  const [customTextMode, setCustomTextMode] = React.useState(
    !isPresetSample && Boolean(sampleText)
  );

  const familyCount = settings.showVariantsSeparately
    ? fonts.length
    : buildFontDisplayEntries(fonts, false).length;

  const formatListCount = (totalFonts: number, totalSets: number) =>
    settings.showVariantsSeparately
      ? `${totalFonts} ${plural(totalFonts, 'font', 'fonts')}`
      : `${totalSets} ${plural(totalSets, 'set', 'sets')} (${totalFonts} ${plural(totalFonts, 'font', 'fonts')})`;

  const hasAttributeFilters = Boolean(
    filters.search ||
    filters.style ||
    filters.weight !== null ||
    filters.width !== null ||
    filters.italic !== null ||
    filters.variable !== null ||
    filters.language ||
    filters.foundry
  );

  let scopeLabel = SECTION_LABELS[sidebarSection] || 'All Fonts';
  let scopeCountText = formatListCount(fonts.length, familyCount);

  if (filters.folderId !== null) {
    const folder = folders.find((f) => f.id === filters.folderId);
    scopeLabel =
      sidebarSection === 'system'
        ? 'System Fonts'
        : folder?.path.split(/[\\/]/).filter(Boolean).pop() || 'Folder';
    scopeCountText = formatListCount(fonts.length, familyCount);
  } else if (filters.collectionId !== null) {
    scopeLabel = collections.find((c) => c.id === filters.collectionId)?.name || 'Collection';
    scopeCountText = formatListCount(fonts.length, familyCount);
  } else if (filters.tagId !== null) {
    scopeLabel = tags.find((t) => t.id === filters.tagId)?.name || 'Tag';
    scopeCountText = formatListCount(fonts.length, familyCount);
  } else if (sidebarSection === 'activated') {
    const activeTotal = hasAttributeFilters ? fonts.length : activatedFonts.length;
    scopeLabel = 'Active Fonts';
    scopeCountText = `${activeTotal} ${plural(activeTotal, 'active font', 'active fonts')}`;
  } else if (sidebarSection === 'favorites') {
    const extraGoogleFavs = filterFavoriteGoogleItems(
      googleFonts,
      favoriteGoogleFamilies,
      fonts,
      filters
    );
    const favTotalFonts = fonts.length + extraGoogleFavs.length;
    const favTotalSets = familyCount + extraGoogleFavs.length;
    scopeLabel = 'Favorites';
    scopeCountText = formatListCount(favTotalFonts, favTotalSets);
  } else if (sidebarSection === 'google') {
    scopeLabel = 'Google Fonts';
    scopeCountText = `${googleFonts.length} ${plural(googleFonts.length, 'family', 'families')}`;
  } else if (sidebarSection === 'duplicates') {
    scopeLabel = 'Duplicates';
    scopeCountText = `${duplicateGroups.length} ${plural(duplicateGroups.length, 'group', 'groups')}`;
  } else if (sidebarSection === 'corrupt') {
    scopeLabel = 'Corrupt Files';
    scopeCountText = `${corruptFonts.length} ${plural(corruptFonts.length, 'file', 'files')}`;
  }

  const activeSampleDisplay = isPresetSample
    ? SAMPLE_TEXT_PRESETS.find((p) => p.value === sampleText)?.label || 'Font Name (Default)'
    : sampleText || 'Custom text';

  return (
    <footer className="flex h-11 shrink-0 items-center justify-between gap-3 border-t border-border bg-sidebar px-3.5 select-none">
      <div
        className="flex items-center gap-1.5 text-[11px] text-muted-foreground shrink-0"
        data-testid="footer-fonts-count"
      >
        <span className="font-medium text-foreground">{scopeLabel}</span>
        <span className="opacity-40">·</span>
        <span className="tabular-nums">{scopeCountText}</span>
      </div>

      <div className="flex flex-1 items-center justify-center gap-2 min-w-0">
        {/* Sample Text container with presets dropdown + inline custom text option */}
        <div
          ref={sampleBoxRef}
          className="relative flex w-60 sm:w-72 items-center rounded-xl bg-card min-w-0"
        >
          {customTextMode ? (
            <>
              <input
                autoFocus
                type="text"
                value={sampleText}
                onChange={(e) => setSampleText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setCustomTextMode(false);
                  }
                }}
                placeholder="Type custom sample text..."
                aria-label="Sample preview text"
                className="h-8 flex-1 min-w-0 rounded-l-xl bg-transparent pl-3 pr-1 text-xs text-foreground outline-none placeholder:text-muted-foreground"
              />
              <CustomDropdown
                compactTrigger
                widthAnchorRef={sampleBoxRef}
                value={sampleText}
                onChange={(val) => {
                  setSampleText(val);
                  setCustomTextMode(false);
                }}
                options={SAMPLE_TEXT_PRESETS}
                searchPlaceholder="Search presets..."
                ariaLabel="Sample text presets"
                customActionLabel="Custom text..."
                onSelectCustom={() => setCustomTextMode(true)}
                className="w-7 shrink-0"
                triggerClassName="rounded-l-none bg-transparent"
              />
            </>
          ) : (
            <CustomDropdown
              widthAnchorRef={sampleBoxRef}
              value={sampleText}
              onChange={(val) => {
                setSampleText(val);
                setCustomTextMode(false);
              }}
              options={SAMPLE_TEXT_PRESETS}
              displayLabelOverride={activeSampleDisplay}
              searchPlaceholder="Search presets..."
              ariaLabel="Sample preview text"
              customActionLabel="Custom text..."
              onSelectCustom={() => setCustomTextMode(true)}
            />
          )}
        </div>

        {/* Font size slider + manual stepper input up to 180px */}
        <div className="flex h-8 w-48 sm:w-56 items-center gap-2 rounded-xl bg-card pl-3 pr-1.5 shrink-0">
          <Slider
            value={[fontSize]}
            onValueChange={([v]) => setFontSize(v)}
            min={8}
            max={180}
            step={1}
            ariaLabel="Preview font size"
            className="flex-1"
          />
          <StepperNumberInput
            value={fontSize}
            onChange={setFontSize}
            min={8}
            max={180}
            step={1}
            unit="px"
            ariaLabel="Preview font size"
            containerClassName="bg-muted/70"
          />
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={openCompare}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors ${
            compareOpen
              ? 'bg-accent text-foreground'
              : 'text-muted-foreground hover:bg-accent hover:text-foreground'
          }`}
          title="Compare fonts side by side"
        >
          <Columns2 className="h-3.5 w-3.5" />
          <span>{pinnedFonts.length > 0 ? `Compare (${pinnedFonts.length})` : 'Compare'}</span>
        </button>

        <button
          type="button"
          onClick={openGeneralPreview}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors ${
            previewOpen
              ? 'bg-accent text-foreground'
              : 'text-muted-foreground hover:bg-accent hover:text-foreground'
          }`}
          title="Open typography specimen preview"
        >
          <Type className="h-3.5 w-3.5" />
          <span>Preview</span>
        </button>

        <ThemeToggle />

        <button
          type="button"
          onClick={() => setActiveModal('help')}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          aria-label="Help & Shortcuts"
          title="Quick Guide & Shortcuts"
        >
          <HelpCircle className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => (settingsOpen ? closeSettings() : openSettings())}
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
            settingsOpen
              ? 'bg-accent text-foreground'
              : 'text-muted-foreground hover:bg-accent hover:text-foreground'
          }`}
          aria-label="Settings"
          title="Settings & Diagnostics (Ctrl+,)"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </footer>
  );
}
