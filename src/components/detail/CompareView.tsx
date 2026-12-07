import React from 'react';
import { X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import type { FontItem, GoogleFontItem } from '@shared/types';
import { CustomDropdown } from '@/components/ui/custom-dropdown';
import { api } from '@/lib/api';
import { ensureGoogleFontStylesheet, loadFontFace } from '@/lib/fontPreview';
import { useFontStore } from '@/stores/fontStore';

const GOOGLE_OPTION_PREFIX = 'google:';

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

export function CompareView() {
  const {
    fonts,
    googleFonts,
    pinnedFonts,
    pinnedGoogleFonts,
    loadGoogleFonts,
    addCompareFont,
    togglePin,
    addCompareGoogleFont,
    togglePinGoogle,
    clearPinned,
  } = useFontStore(
    useShallow((s) => ({
      fonts: s.fonts,
      googleFonts: s.googleFonts,
      pinnedFonts: s.pinnedFonts,
      pinnedGoogleFonts: s.pinnedGoogleFonts,
      loadGoogleFonts: s.loadGoogleFonts,
      addCompareFont: s.addCompareFont,
      togglePin: s.togglePin,
      addCompareGoogleFont: s.addCompareGoogleFont,
      togglePinGoogle: s.togglePinGoogle,
      clearPinned: s.clearPinned,
    }))
  );

  const [libraryFonts, setLibraryFonts] = React.useState<FontItem[]>(fonts);
  const [resolvedPinned, setResolvedPinned] = React.useState<FontItem[]>([]);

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

  const addableOptions = React.useMemo(() => {
    const localOptions = allKnownFonts
      .filter((f) => !pinnedFonts.includes(f.id))
      .map((f) => ({
        value: String(f.id),
        label: `${f.family} — ${f.subfamily || 'Regular'}`,
      }));
    const activeGoogleFamilies = new Set(
      allKnownFonts
        .filter((f) => f.is_google_font === 1)
        .map((f) => (f.google_family || f.family).toLowerCase())
    );
    const googleOptions = googleFonts
      .filter(
        (g) =>
          !pinnedGoogleFonts.includes(g.family) && !activeGoogleFamilies.has(g.family.toLowerCase())
      )
      .map((g) => ({
        value: `${GOOGLE_OPTION_PREFIX}${g.family}`,
        label: `${g.family} · Google Fonts`,
      }));
    return [...localOptions, ...googleOptions];
  }, [allKnownFonts, pinnedFonts, googleFonts, pinnedGoogleFonts]);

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
            Search and compare local fonts and Google Fonts side by side using the footer sample
            text.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="w-64 sm:w-80">
            <CustomDropdown
              value=""
              placeholder={
                addableOptions.length > 0
                  ? 'Search & add local or Google Fonts...'
                  : 'All available fonts added'
              }
              onChange={(val) => {
                if (!val) return;
                if (val.startsWith(GOOGLE_OPTION_PREFIX)) {
                  addCompareGoogleFont(val.slice(GOOGLE_OPTION_PREFIX.length));
                } else {
                  addCompareFont(parseInt(val, 10));
                }
              }}
              options={addableOptions}
              searchPlaceholder="Search local or Google Fonts..."
              ariaLabel="Add font to compare"
              maxVisibleOptions={150}
            />
          </div>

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
              Click &ldquo;Search &amp; add local or Google Fonts...&rdquo; above to search and
              compare fonts side by side.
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
    </div>
  );
}
