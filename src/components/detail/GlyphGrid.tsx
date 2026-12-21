import React from 'react';
import { ChevronLeft, ChevronRight, Copy, Search } from 'lucide-react';
import type { FontItem, GlyphInfo } from '@shared/types';
import { api } from '@/lib/api';
import { loadFontFace } from '@/lib/fontPreview';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

const PAGE_SIZE = 160;

function UnencodedGlyphSvg({ glyph, className }: { glyph: GlyphInfo; className?: string }) {
  if (!glyph.svgPath || !glyph.bbox) return null;
  const { minX, minY, maxX, maxY, unitsPerEm } = glyph.bbox;
  const rawW = Math.max(1, maxX - minX);
  const rawH = Math.max(1, maxY - minY);
  const span = Math.max(rawW, rawH, unitsPerEm * 0.5);
  const pad = Math.round(span * 0.14);
  const viewBox = `${minX - pad} ${-maxY - pad} ${rawW + pad * 2} ${rawH + pad * 2}`;

  return (
    <svg
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      shapeRendering="geometricPrecision"
      className={cn('h-5 w-5', className)}
      aria-hidden="true"
    >
      <path d={glyph.svgPath} fill="currentColor" transform="scale(1, -1)" />
    </svg>
  );
}

export function GlyphGrid({ font }: { font: FontItem }) {
  const { showToast } = useFontStore();
  const [glyphs, setGlyphs] = React.useState<GlyphInfo[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(0);
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [includeUnencoded, setIncludeUnencoded] = React.useState(false);
  const [selectedGlyph, setSelectedGlyph] = React.useState<GlyphInfo | null>(null);
  const [loadedFamily, setLoadedFamily] = React.useState('inherit');

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 120);
    return () => clearTimeout(t);
  }, [search]);

  React.useEffect(() => {
    setPage(0);
    setSelectedGlyph(null);
  }, [font.id]);

  React.useEffect(() => {
    let active = true;
    void loadFontFace(font.id, font.file_path).then((f) => {
      if (active) setLoadedFamily(f);
    });
    return () => {
      active = false;
    };
  }, [font.id, font.file_path]);

  React.useEffect(() => {
    let active = true;
    void api.fonts
      .getGlyphs(
        font.file_path,
        font.face_index || 0,
        page * PAGE_SIZE,
        PAGE_SIZE,
        debouncedSearch,
        includeUnencoded
      )
      .then((res) => {
        if (active) {
          setGlyphs(res.glyphs);
          setTotal(res.total);
        }
      });
    return () => {
      active = false;
    };
  }, [font.file_path, font.face_index, page, debouncedSearch, includeUnencoded]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const copyText = (text: string, label: string) => {
    void navigator.clipboard.writeText(text);
    showToast('success', `Copied ${label} to clipboard`);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(0);
              setSearch(e.target.value);
            }}
            placeholder="Filter by hex (0041), character, glyph name (ampersand), or block..."
            className="h-8 w-full rounded-xl bg-card pl-8 pr-3 text-xs outline-none focus:bg-muted"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setPage(0);
            setIncludeUnencoded((prev) => !prev);
          }}
          aria-pressed={includeUnencoded}
          aria-label="Include unencoded alternate glyphs"
          className={cn(
            'inline-flex h-8 items-center rounded-xl px-3 text-xs font-medium transition-colors',
            includeUnencoded
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-foreground hover:bg-accent'
          )}
        >
          Include Alternates
        </button>

        <span className="text-[11px] text-muted-foreground shrink-0">{total} glyphs</span>
      </div>

      <div className="grid grid-cols-8 gap-1 rounded-2xl bg-card p-2">
        {glyphs.map((glyph) => {
          const key = glyph.isUnencoded ? `u-${glyph.glyphId}` : `cp-${glyph.codePoint}`;
          const isSelected = selectedGlyph?.codePoint === glyph.codePoint;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedGlyph(glyph)}
              title={`${glyph.hex}${glyph.name ? ` · ${glyph.name}` : ''} (${glyph.category})`}
              className={cn(
                'relative flex aspect-square items-center justify-center rounded-lg text-base transition-colors',
                isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted/50 hover:bg-accent'
              )}
              style={
                !glyph.isUnencoded ? { fontFamily: `"${loadedFamily}", sans-serif` } : undefined
              }
            >
              {glyph.isUnencoded ? (
                <>
                  <UnencodedGlyphSvg glyph={glyph} className="h-6 w-6" />
                  <span className="absolute bottom-0.5 right-0.5 rounded bg-background/80 px-0.5 text-[7px] font-bold uppercase text-muted-foreground">
                    ALT
                  </span>
                </>
              ) : glyph.codePoint === 0x20 ? (
                '␣'
              ) : (
                glyph.char
              )}
            </button>
          );
        })}
        {glyphs.length === 0 && (
          <div className="col-span-8 py-8 text-center text-xs text-muted-foreground">
            No matching glyphs found.
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs">
          <button
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-1 disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>
          <span className="text-muted-foreground">
            Page {page + 1} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1}
            className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-1 disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {selectedGlyph && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-card p-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-xl bg-muted text-4xl"
              style={
                !selectedGlyph.isUnencoded
                  ? { fontFamily: `"${loadedFamily}", sans-serif` }
                  : undefined
              }
            >
              {selectedGlyph.isUnencoded ? (
                <UnencodedGlyphSvg glyph={selectedGlyph} className="h-9 w-9" />
              ) : (
                selectedGlyph.char
              )}
            </div>
            <div className="space-y-0.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold">{selectedGlyph.hex}</span>
                {selectedGlyph.name && (
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                    {selectedGlyph.name}
                  </span>
                )}
              </div>
              <div className="text-muted-foreground">{selectedGlyph.category}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!selectedGlyph.isUnencoded && (
              <button
                type="button"
                onClick={() => copyText(selectedGlyph.char, selectedGlyph.hex)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Char
              </button>
            )}
            {selectedGlyph.svgPath && (
              <button
                type="button"
                onClick={() =>
                  copyText(selectedGlyph.svgPath || '', `${selectedGlyph.hex} SVG path`)
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy SVG Path
              </button>
            )}
            {selectedGlyph.name && (
              <button
                type="button"
                onClick={() =>
                  copyText(selectedGlyph.name || '', selectedGlyph.name || 'glyph name')
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Name
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
