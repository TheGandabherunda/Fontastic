import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { FontItem } from '@shared/types';
import { api } from '@/lib/api';
import { loadFontFace } from '@/lib/fontPreview';
import { useFontStore } from '@/stores/fontStore';

function CompareCard({ font, onUnpin }: { font: FontItem; onUnpin: (id: number) => void }) {
  const {
    previewText,
    previewFontSize,
    previewLineHeight,
    previewAlign,
    previewTextColor,
    previewBgColor,
    featureSettings,
    variableAxes,
  } = useFontStore();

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

  const variationSettings = Object.entries(variableAxes)
    .map(([tag, val]) => `"${tag}" ${val}`)
    .join(', ');

  return (
    <div className="flex flex-col rounded-xl border bg-card p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold">{font.family}</div>
          <div className="truncate text-[10px] text-muted-foreground">
            {font.subfamily || 'Regular'} · {font.weight || 400}
          </div>
        </div>
        <button
          onClick={() => onUnpin(font.id)}
          className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          aria-label="Unpin font"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div
        className="min-h-[110px] flex-1 overflow-auto rounded-lg border p-3 whitespace-pre-wrap break-words"
        style={{
          fontFamily: `"${loadedFamily}", sans-serif`,
          fontSize: `${previewFontSize}px`,
          lineHeight: previewLineHeight,
          textAlign: previewAlign,
          color: previewTextColor,
          backgroundColor: previewBgColor,
          fontFeatureSettings: featureSettings || undefined,
          fontVariationSettings: variationSettings || undefined,
        }}
      >
        {previewText}
      </div>
    </div>
  );
}

export function CompareView({ expanded = false }: { expanded?: boolean }) {
  const {
    fonts,
    pinnedFonts,
    togglePin,
    clearPinned,
    previewText,
    previewFontSize,
    previewLineHeight,
    setPreviewText,
    setPreviewFontSize,
    setPreviewLineHeight,
  } = useFontStore();

  const [resolvedPinned, setResolvedPinned] = React.useState<FontItem[]>([]);

  React.useEffect(() => {
    let active = true;
    const fromCurrent = fonts.filter((f) => pinnedFonts.includes(f.id));
    if (fromCurrent.length === pinnedFonts.length) {
      setResolvedPinned(fromCurrent);
      return;
    }
    void Promise.all(pinnedFonts.map((id) => api.fonts.getById(id))).then((items) => {
      if (active) setResolvedPinned(items.filter((x): x is FontItem => x !== null));
    });
    return () => {
      active = false;
    };
  }, [fonts, pinnedFonts]);

  if (pinnedFonts.length === 0) {
    return (
      <div className="flex h-40 flex-col items-center justify-center text-center text-xs text-muted-foreground">
        <p className="font-medium text-foreground">No pinned fonts to compare</p>
        <p className="mt-1">Click the compare icon on any font card to pin it side by side.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold">Pinned Fonts ({resolvedPinned.length})</span>
        <button onClick={clearPinned} className="text-xs text-destructive hover:underline">
          Unpin all
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2 rounded-lg border bg-muted/30 p-3 text-xs sm:grid-cols-3">
        <div className="sm:col-span-1">
          <label className="text-[11px] font-medium text-muted-foreground">Text</label>
          <input
            type="text"
            value={previewText}
            onChange={(e) => setPreviewText(e.target.value)}
            className="mt-1 w-full rounded border border-input bg-background px-2 py-1 text-xs outline-none focus:border-primary"
          />
        </div>
        <div>
          <label className="text-[11px] font-medium text-muted-foreground">Size (px)</label>
          <input
            type="number"
            min={12}
            max={120}
            value={previewFontSize}
            onChange={(e) => setPreviewFontSize(parseInt(e.target.value, 10) || 36)}
            className="mt-1 w-full rounded border border-input bg-background px-2 py-1 text-xs outline-none focus:border-primary"
          />
        </div>
        <div>
          <label className="text-[11px] font-medium text-muted-foreground">Line Height</label>
          <input
            type="number"
            step={0.1}
            min={0.8}
            max={3}
            value={previewLineHeight}
            onChange={(e) => setPreviewLineHeight(parseFloat(e.target.value) || 1.4)}
            className="mt-1 w-full rounded border border-input bg-background px-2 py-1 text-xs outline-none focus:border-primary"
          />
        </div>
      </div>

      <div
        className={expanded ? 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3' : 'space-y-3'}
      >
        {resolvedPinned.map((font) => (
          <CompareCard key={font.id} font={font} onUnpin={togglePin} />
        ))}
      </div>
    </div>
  );
}

export function CompareModal() {
  const { activeModal, setActiveModal } = useFontStore();
  const open = activeModal === 'compare';

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && setActiveModal(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[88vh] w-[92vw] max-w-5xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border bg-card p-6 text-card-foreground shadow-2xl">
          <div className="flex items-center justify-between border-b pb-3 mb-4">
            <Dialog.Title className="text-base font-semibold">
              Side-by-Side Font Comparison
            </Dialog.Title>
            <button
              onClick={() => setActiveModal(null)}
              className="rounded-lg p-1 text-muted-foreground hover:bg-accent"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <CompareView expanded />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
