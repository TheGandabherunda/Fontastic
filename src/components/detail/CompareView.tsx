import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Check, Globe, Monitor, Plus, Search, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import type { FontItem, GoogleFontItem } from '@shared/types';
import { api } from '@/lib/api';
import { buildFontDisplayEntries, type FontDisplayEntry } from '@/lib/fontGroups';
import { ensureGoogleFontStylesheet, loadFontFace } from '@/lib/fontPreview';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

type PickerRow =
  | { kind: 'local'; key: string; entry: FontDisplayEntry }
  | { kind: 'google'; key: string; item: GoogleFontItem };

function CompareCardShell({
  title,
  subtitle,
  fontFamily,
  onRemove,
}: {
  title: string;
  subtitle: string;
  fontFamily: string;
  onRemove: () => void;
}) {
  const { sampleText, fontSize } = useFontStore(
    useShallow((s) => ({
      sampleText: s.sampleText,
      fontSize: s.fontSize,
    }))
  );

  return (
    <div className="flex flex-col rounded-2xl bg-card p-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold">{title}</div>
          <div className="truncate text-[10px] text-muted-foreground">{subtitle}</div>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label={`Remove ${title} from comparison`}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div
        className="min-h-[110px] flex-1 overflow-auto rounded-xl bg-muted/40 p-3 text-foreground whitespace-pre-wrap break-words"
        style={{
          fontFamily: `"${fontFamily}", sans-serif`,
          fontSize: `${fontSize}px`,
          lineHeight: 1.35,
        }}
      >
        {sampleText || title}
      </div>
    </div>
  );
}

function CompareFontCard({ font, onRemove }: { font: FontItem; onRemove: (id: number) => void }) {
  const [loadedFamily, setLoadedFamily] = React.useState('inherit');

  React.useEffect(() => {
    let active = true;
    void loadFontFace(font.id, font.file_path).then((f) => {
      if (active) setLoadedFamily(f);
    });
    return () => {
      active = false;
    };
  }, [font.id, font.file_path]);

  return (
    <CompareCardShell
      title={font.family}
      subtitle={`${font.subfamily || 'Regular'} · ${font.weight || 400}`}
      fontFamily={loadedFamily}
      onRemove={() => onRemove(font.id)}
    />
  );
}

function CompareGoogleFontCard({
  item,
  onRemove,
}: {
  item: GoogleFontItem;
  onRemove: (family: string) => void;
}) {
  const googleFontsOffline = useFontStore((s) => s.googleFontsOffline);

  React.useEffect(() => {
    if (!googleFontsOffline && !item.isActive) {
      ensureGoogleFontStylesheet(item.family, item.variants);
    }
  }, [item.family, item.variants, item.isActive, googleFontsOffline]);

  return (
    <CompareCardShell
      title={item.family}
      subtitle={`Google Fonts · ${item.category} · ${item.variants.length} ${item.variants.length === 1 ? 'style' : 'styles'}`}
      fontFamily={item.family}
      onRemove={() => onRemove(item.family)}
    />
  );
}

function PickerFontRowShell({
  name,
  subtitle,
  fontFamily,
  badges,
  rowHeight,
  previewSize,
  sampleText,
  alreadyPinned,
  isSelected,
  onToggle,
}: {
  name: string;
  subtitle: string;
  fontFamily: string;
  badges?: React.ReactNode;
  rowHeight: number;
  previewSize: number;
  sampleText: string;
  alreadyPinned: boolean;
  isSelected: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      role="option"
      aria-selected={isSelected || alreadyPinned}
      onClick={() => {
        if (!alreadyPinned) onToggle();
      }}
      style={{ height: `${rowHeight}px` }}
      className={cn(
        'flex items-center gap-4 border-b border-border px-4 transition-colors select-none',
        alreadyPinned
          ? 'bg-muted/30 opacity-75 cursor-default'
          : isSelected
            ? 'bg-accent/70 cursor-pointer'
            : 'hover:bg-accent/45 cursor-pointer'
      )}
    >
      <div className="w-48 shrink-0 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold">{name}</span>
          {badges}
        </div>
        <div className="truncate text-[11px] text-muted-foreground">{subtitle}</div>
      </div>

      <div className="flex-1 min-w-0 overflow-hidden">
        <div
          className="truncate leading-tight text-foreground"
          style={{
            fontFamily: `"${fontFamily}", sans-serif`,
            fontSize: `${previewSize}px`,
          }}
        >
          {sampleText || name}
        </div>
      </div>

      <button
        type="button"
        disabled={alreadyPinned}
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        aria-label={
          alreadyPinned
            ? `${name} already in compare`
            : isSelected
              ? `Deselect ${name}`
              : `Select ${name} for compare`
        }
        aria-pressed={isSelected || alreadyPinned}
        title={alreadyPinned ? 'Already in Compare' : isSelected ? 'Remove selection' : 'Add'}
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors',
          alreadyPinned
            ? 'bg-muted text-muted-foreground cursor-not-allowed'
            : isSelected
              ? 'bg-primary text-primary-foreground hover:opacity-90'
              : 'bg-muted text-foreground hover:bg-accent'
        )}
      >
        {isSelected || alreadyPinned ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
      </button>
    </div>
  );
}

const PickerLocalRow = React.memo(function PickerLocalRow({
  entry,
  rowHeight,
  previewSize,
  sampleText,
  alreadyPinned,
  isSelected,
  onToggle,
}: {
  entry: FontDisplayEntry;
  rowHeight: number;
  previewSize: number;
  sampleText: string;
  alreadyPinned: boolean;
  isSelected: boolean;
  onToggle: (fontId: number) => void;
}) {
  const font = entry.representative;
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

  const isVariable = entry.variants.some((v) => v.is_variable === 1);
  const isGoogle = entry.variants.some((v) => v.is_google_font === 1);
  const isWin = entry.variants.every((v) => v.installed_in_windows === 1);
  const weights = entry.variants.map((v) => v.weight || 400);
  const minW = Math.min(...weights);
  const maxW = Math.max(...weights);
  const weightRangeLabel = minW === maxW ? `${minW}` : `${minW}–${maxW}`;
  const subtitle = entry.isGroupedSet
    ? `${entry.variants.length} ${entry.variants.length === 1 ? 'style' : 'styles'} · ${weightRangeLabel}`
    : `${font.subfamily || 'Regular'} · ${font.weight || 400}`;

  return (
    <PickerFontRowShell
      name={entry.family}
      subtitle={subtitle}
      fontFamily={loadedFamily}
      rowHeight={rowHeight}
      previewSize={previewSize}
      sampleText={sampleText}
      alreadyPinned={alreadyPinned}
      isSelected={isSelected}
      onToggle={() => onToggle(font.id)}
      badges={
        <>
          {isVariable && (
            <span className="rounded bg-muted px-1 text-[10px] font-bold text-foreground">VAR</span>
          )}
          {isGoogle && <Globe className="h-3 w-3 text-muted-foreground shrink-0" />}
          {isWin && (
            <span title="Already installed on system">
              <Monitor className="h-3 w-3 text-muted-foreground shrink-0" />
            </span>
          )}
        </>
      }
    />
  );
});

const PickerGoogleRow = React.memo(function PickerGoogleRow({
  item,
  rowHeight,
  previewSize,
  sampleText,
  googleFontsOffline,
  alreadyPinned,
  isSelected,
  onToggle,
}: {
  item: GoogleFontItem;
  rowHeight: number;
  previewSize: number;
  sampleText: string;
  googleFontsOffline: boolean;
  alreadyPinned: boolean;
  isSelected: boolean;
  onToggle: (family: string) => void;
}) {
  React.useEffect(() => {
    if (!googleFontsOffline && !item.isActive) {
      ensureGoogleFontStylesheet(item.family);
    }
  }, [item.family, item.isActive, googleFontsOffline]);

  return (
    <PickerFontRowShell
      name={item.family}
      subtitle={`${item.category} · ${item.variants.length} ${item.variants.length === 1 ? 'style' : 'styles'}`}
      fontFamily={item.family}
      rowHeight={rowHeight}
      previewSize={previewSize}
      sampleText={sampleText}
      alreadyPinned={alreadyPinned}
      isSelected={isSelected}
      onToggle={() => onToggle(item.family)}
      badges={
        <>
          {item.axes.length > 0 && (
            <span className="rounded bg-muted px-1 text-[10px] font-bold text-foreground">VAR</span>
          )}
          <Globe className="h-3 w-3 text-muted-foreground shrink-0" />
        </>
      }
    />
  );
});

function CompareFontPickerModal({
  open,
  onClose,
  allKnownFonts,
  googleFonts,
  pinnedFonts,
  pinnedGoogleFonts,
  onConfirmSelection,
}: {
  open: boolean;
  onClose: () => void;
  allKnownFonts: FontItem[];
  googleFonts: GoogleFontItem[];
  pinnedFonts: number[];
  pinnedGoogleFonts: string[];
  onConfirmSelection: (fontIds: number[], googleFamilies: string[]) => void;
}) {
  const { showVariantsSeparately, sampleText, fontSize, googleFontsOffline } = useFontStore(
    useShallow((s) => ({
      showVariantsSeparately: s.settings.showVariantsSeparately,
      sampleText: s.sampleText,
      fontSize: s.fontSize,
      googleFontsOffline: s.googleFontsOffline,
    }))
  );

  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [draftFontIds, setDraftFontIds] = React.useState<number[]>([]);
  const [draftGoogleFamilies, setDraftGoogleFamilies] = React.useState<string[]>([]);
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (open) {
      setSearch('');
      setDebouncedSearch('');
      setDraftFontIds([]);
      setDraftGoogleFamilies([]);
    }
  }, [open]);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 100);
    return () => window.clearTimeout(timer);
  }, [search]);

  const rows = React.useMemo<PickerRow[]>(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const localEntries = buildFontDisplayEntries(allKnownFonts, showVariantsSeparately);
    const activeGoogleFamilies = new Set(
      allKnownFonts
        .filter((f) => f.is_google_font === 1)
        .map((f) => (f.google_family || f.family).toLowerCase())
    );

    const list: PickerRow[] = [];
    for (const entry of localEntries) {
      if (
        q &&
        !entry.family.toLowerCase().includes(q) &&
        !(entry.representative.subfamily || '').toLowerCase().includes(q)
      ) {
        continue;
      }
      list.push({ kind: 'local', key: `local-${entry.key}`, entry });
    }

    for (const item of googleFonts) {
      if (activeGoogleFamilies.has(item.family.toLowerCase())) continue;
      if (q && !item.family.toLowerCase().includes(q) && !item.designer.toLowerCase().includes(q)) {
        continue;
      }
      list.push({ kind: 'google', key: `google-${item.family}`, item });
    }

    return list;
  }, [allKnownFonts, googleFonts, showVariantsSeparately, debouncedSearch]);

  const previewSize = Math.min(fontSize, 48);
  const rowHeight = Math.max(68, Math.round(previewSize * 1.35 + 24));

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => rowHeight,
    overscan: 8,
  });

  React.useEffect(() => {
    rowVirtualizer.measure();
  }, [rowHeight, open, rows.length, rowVirtualizer]);

  const toggleDraftLocal = React.useCallback((fontId: number) => {
    setDraftFontIds((prev) =>
      prev.includes(fontId) ? prev.filter((id) => id !== fontId) : [...prev, fontId]
    );
  }, []);

  const toggleDraftGoogle = React.useCallback((family: string) => {
    setDraftGoogleFamilies((prev) =>
      prev.includes(family) ? prev.filter((f) => f !== family) : [...prev, family]
    );
  }, []);

  const selectedCount = draftFontIds.length + draftGoogleFamilies.length;
  const pinnedLocalSet = React.useMemo(() => new Set(pinnedFonts), [pinnedFonts]);
  const pinnedGoogleSet = React.useMemo(() => new Set(pinnedGoogleFonts), [pinnedGoogleFonts]);
  const draftLocalSet = React.useMemo(() => new Set(draftFontIds), [draftFontIds]);
  const draftGoogleSet = React.useMemo(() => new Set(draftGoogleFamilies), [draftGoogleFamilies]);

  const handleConfirm = () => {
    if (selectedCount === 0) return;
    onConfirmSelection(draftFontIds, draftGoogleFamilies);
    onClose();
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs" />
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
          <Dialog.Content
            aria-label="Select fonts to compare"
            className="pointer-events-auto relative flex h-[min(82vh,680px)] w-[min(92vw,860px)] flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl outline-none"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5 shrink-0">
              <div className="min-w-0">
                <Dialog.Title className="text-base font-semibold tracking-tight">
                  Select Fonts to Compare
                </Dialog.Title>
                <Dialog.Description className="text-xs text-muted-foreground">
                  Pick multiple local or Google Fonts ({rows.length} available)
                </Dialog.Description>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-8 items-center rounded-xl bg-muted px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={selectedCount === 0}
                  className="inline-flex h-8 items-center rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span>{selectedCount > 0 ? `Compare (${selectedCount})` : 'Compare'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2.5 border-b border-border bg-muted/25 px-5 py-2.5 shrink-0">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search local or Google Fonts..."
                  aria-label="Search fonts to compare"
                  className="h-8 w-full rounded-xl bg-background pl-8 pr-8 text-xs text-foreground outline-none ring-1 ring-border focus:ring-foreground/35"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear compare font search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div
              ref={scrollContainerRef}
              role="listbox"
              aria-label="Available fonts to compare"
              aria-multiselectable="true"
              className="flex-1 overflow-y-auto bg-background/40"
            >
              {rows.length === 0 ? (
                <div className="flex h-48 items-center justify-center p-6 text-xs text-muted-foreground">
                  No fonts match &ldquo;{debouncedSearch}&rdquo;.
                </div>
              ) : (
                <div
                  className="relative w-full"
                  style={{ height: `${rowVirtualizer.getTotalSize()}px` }}
                >
                  {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                    const row = rows[virtualRow.index];
                    return (
                      <div
                        key={row.key}
                        className="absolute left-0 top-0 w-full"
                        style={{ transform: `translateY(${Math.round(virtualRow.start)}px)` }}
                      >
                        {row.kind === 'local' ? (
                          <PickerLocalRow
                            entry={row.entry}
                            rowHeight={rowHeight}
                            previewSize={previewSize}
                            sampleText={sampleText}
                            alreadyPinned={row.entry.variants.some((v) => pinnedLocalSet.has(v.id))}
                            isSelected={draftLocalSet.has(row.entry.representative.id)}
                            onToggle={toggleDraftLocal}
                          />
                        ) : (
                          <PickerGoogleRow
                            item={row.item}
                            rowHeight={rowHeight}
                            previewSize={previewSize}
                            sampleText={sampleText}
                            googleFontsOffline={googleFontsOffline}
                            alreadyPinned={pinnedGoogleSet.has(row.item.family)}
                            isSelected={draftGoogleSet.has(row.item.family)}
                            onToggle={toggleDraftGoogle}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function CompareView() {
  const {
    fonts,
    googleFonts,
    pinnedFonts,
    pinnedGoogleFonts,
    loadGoogleFonts,
    addCompareSelection,
    togglePin,
    togglePinGoogle,
    clearPinned,
  } = useFontStore(
    useShallow((s) => ({
      fonts: s.fonts,
      googleFonts: s.googleFonts,
      pinnedFonts: s.pinnedFonts,
      pinnedGoogleFonts: s.pinnedGoogleFonts,
      loadGoogleFonts: s.loadGoogleFonts,
      addCompareSelection: s.addCompareSelection,
      togglePin: s.togglePin,
      togglePinGoogle: s.togglePinGoogle,
      clearPinned: s.clearPinned,
    }))
  );

  const [libraryFonts, setLibraryFonts] = React.useState<FontItem[]>(fonts);
  const [resolvedPinned, setResolvedPinned] = React.useState<FontItem[]>([]);
  const [pickerOpen, setPickerOpen] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    void api.fonts
      .list({})
      .then((all) => {
        if (active && all.length > 0) setLibraryFonts(all);
      })
      .catch(() => {});
    if (googleFonts.length === 0) {
      void loadGoogleFonts();
    }
    return () => {
      active = false;
    };
  }, [googleFonts.length, loadGoogleFonts]);

  const allKnownFonts = React.useMemo(() => {
    const byId = new Map<number, FontItem>();
    for (const f of libraryFonts) byId.set(f.id, f);
    for (const f of fonts) byId.set(f.id, f);
    return Array.from(byId.values()).sort(
      (a, b) => a.family.localeCompare(b.family) || (a.weight || 400) - (b.weight || 400)
    );
  }, [libraryFonts, fonts]);

  React.useEffect(() => {
    let active = true;
    const byId = new Map(allKnownFonts.map((f) => [f.id, f]));
    const resolved = pinnedFonts.map((id) => byId.get(id)).filter((f): f is FontItem => Boolean(f));
    if (resolved.length === pinnedFonts.length) {
      setResolvedPinned(resolved);
      return;
    }
    void Promise.all(pinnedFonts.map((id) => api.fonts.getById(id))).then((items) => {
      if (active) setResolvedPinned(items.filter((x): x is FontItem => x !== null));
    });
    return () => {
      active = false;
    };
  }, [allKnownFonts, pinnedFonts]);

  const googleByFamily = React.useMemo(
    () => new Map(googleFonts.map((g) => [g.family, g])),
    [googleFonts]
  );

  const resolvedGooglePinned = React.useMemo(
    () =>
      pinnedGoogleFonts
        .map((fam) => googleByFamily.get(fam))
        .filter((g): g is GoogleFontItem => Boolean(g)),
    [pinnedGoogleFonts, googleByFamily]
  );

  const hasAnyPinned = resolvedPinned.length > 0 || resolvedGooglePinned.length > 0;

  return (
    <div
      className="flex flex-1 flex-col overflow-hidden bg-background"
      data-testid="compare-screen-view"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5 shrink-0">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">Compare Fonts</h1>
          <p className="text-xs text-muted-foreground">
            Compare local fonts and Google Fonts side by side using the footer sample text.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex h-8 items-center rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            aria-label="Add fonts to compare"
          >
            <span>Add Fonts</span>
          </button>

          {hasAnyPinned && (
            <button
              type="button"
              onClick={clearPinned}
              className="h-8 rounded-xl bg-muted px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        {!hasAnyPinned ? (
          <div className="flex h-44 flex-col items-center justify-center rounded-2xl bg-card/60 p-6 text-center text-xs text-muted-foreground">
            <p className="font-medium text-foreground">No fonts added yet</p>
            <p className="mt-1">
              Click &ldquo;Add Fonts&rdquo; above to pick multiple fonts and compare them side by
              side.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {resolvedPinned.map((font) => (
              <CompareFontCard key={`local-${font.id}`} font={font} onRemove={togglePin} />
            ))}
            {resolvedGooglePinned.map((gItem) => (
              <CompareGoogleFontCard
                key={`google-${gItem.family}`}
                item={gItem}
                onRemove={togglePinGoogle}
              />
            ))}
          </div>
        )}
      </div>

      <CompareFontPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        allKnownFonts={allKnownFonts}
        googleFonts={googleFonts}
        pinnedFonts={pinnedFonts}
        pinnedGoogleFonts={pinnedGoogleFonts}
        onConfirmSelection={addCompareSelection}
      />
    </div>
  );
}
