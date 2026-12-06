import React from 'react';
import { X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import type { FontItem } from '@shared/types';
import { CustomDropdown } from '@/components/ui/custom-dropdown';
import { api } from '@/lib/api';
import { loadFontFace } from '@/lib/fontPreview';
import { useFontStore } from '@/stores/fontStore';

function CompareCard({ font, onRemove }: { font: FontItem; onRemove: (id: number) => void }) {
  const { sampleText, fontSize } = useFontStore(
    useShallow((s) => ({
      sampleText: s.sampleText,
      fontSize: s.fontSize,
    }))
  );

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
    <div className="flex flex-col rounded-2xl bg-card p-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold">{font.family}</div>
          <div className="truncate text-[10px] text-muted-foreground">
            {font.subfamily || 'Regular'} · {font.weight || 400}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onRemove(font.id)}
          className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label={`Remove ${font.family} from comparison`}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div
        className="min-h-[110px] flex-1 overflow-auto rounded-xl bg-muted/40 p-3 text-foreground whitespace-pre-wrap break-words"
        style={{
          fontFamily: `"${loadedFamily}", sans-serif`,
          fontSize: `${fontSize}px`,
          lineHeight: 1.35,
        }}
      >
        {sampleText || font.family}
      </div>
    </div>
  );
}

export function CompareView() {
  const { fonts, pinnedFonts, addCompareFont, togglePin, clearPinned } = useFontStore(
    useShallow((s) => ({
      fonts: s.fonts,
      pinnedFonts: s.pinnedFonts,
      addCompareFont: s.addCompareFont,
      togglePin: s.togglePin,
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
    return () => {
      active = false;
    };
  }, []);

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

  const addableOptions = React.useMemo(
    () =>
      allKnownFonts
        .filter((f) => !pinnedFonts.includes(f.id))
        .map((f) => ({
          value: String(f.id),
          label: `${f.family} — ${f.subfamily || 'Regular'}`,
        })),
    [allKnownFonts, pinnedFonts]
  );

  return (
    <div
      className="flex flex-1 flex-col overflow-hidden bg-background"
      data-testid="compare-screen-view"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5 shrink-0">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">Compare Fonts</h1>
          <p className="text-xs text-muted-foreground">
            Add fonts from your library to inspect them side by side using the footer sample text.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="w-60 sm:w-72">
            <CustomDropdown
              value=""
              placeholder={
                addableOptions.length > 0 ? 'Add font to compare...' : 'All library fonts added'
              }
              onChange={(val) => {
                if (val) addCompareFont(parseInt(val, 10));
              }}
              options={addableOptions}
              searchPlaceholder="Search library fonts..."
              ariaLabel="Add font to compare"
            />
          </div>

          {resolvedPinned.length > 0 && (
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
        {resolvedPinned.length === 0 ? (
          <div className="flex h-44 flex-col items-center justify-center rounded-2xl bg-card/60 p-6 text-center text-xs text-muted-foreground">
            <p className="font-medium text-foreground">No fonts added yet</p>
            <p className="mt-1">
              Use &ldquo;Add font to compare...&rdquo; above to select fonts for side-by-side
              comparison.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {resolvedPinned.map((font) => (
              <CompareCard key={font.id} font={font} onRemove={togglePin} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
