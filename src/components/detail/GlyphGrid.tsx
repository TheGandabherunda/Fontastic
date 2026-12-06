import React from 'react';
import { ChevronLeft, ChevronRight, Copy, Search } from 'lucide-react';
import type { FontItem, GlyphInfo } from '@shared/types';
import { api } from '@/lib/api';
import { loadFontFace } from '@/lib/fontPreview';
import { cn } from '@/lib/utils';
import { useFontStore } from '@/stores/fontStore';

const PAGE_SIZE = 160;

export function GlyphGrid({ font }: { font: FontItem }) {
  const { showToast } = useFontStore();
  const [glyphs, setGlyphs] = React.useState<GlyphInfo[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(0);
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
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
      .getGlyphs(font.file_path, font.face_index || 0, page * PAGE_SIZE, PAGE_SIZE, debouncedSearch)
      .then((res) => {
        if (active) {
          setGlyphs(res.glyphs);
          setTotal(res.total);
        }
      });
    return () => {
      active = false;
    };
  }, [font.file_path, font.face_index, page, debouncedSearch]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const copyText = (text: string, label: string) => {
    void navigator.clipboard.writeText(text);
    showToast('success', `Copied ${label} to clipboard`);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(0);
              setSearch(e.target.value);
            }}
            placeholder="Filter by hex (0041), character, or block..."
            className="h-8 w-full rounded-xl bg-card pl-8 pr-3 text-xs outline-none focus:bg-muted"
          />
        </div>
        <span className="text-[11px] text-muted-foreground shrink-0">{total} chars</span>
      </div>

      <div className="grid grid-cols-8 gap-1 rounded-2xl bg-card p-2">
        {glyphs.map((glyph) => {
          const isSelected = selectedGlyph?.codePoint === glyph.codePoint;
          return (
            <button
              key={glyph.codePoint}
              onClick={() => setSelectedGlyph(glyph)}
              title={`${glyph.hex} (${glyph.category})`}
              className={cn(
                'flex aspect-square items-center justify-center rounded-lg text-base transition-colors',
                isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted/50 hover:bg-accent'
              )}
              style={{ fontFamily: `"${loadedFamily}", sans-serif` }}
            >
              {glyph.codePoint === 0x20 ? '␣' : glyph.char}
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
        <div className="flex items-center justify-between gap-4 rounded-xl bg-card p-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-xl bg-muted text-4xl"
              style={{ fontFamily: `"${loadedFamily}", sans-serif` }}
            >
              {selectedGlyph.char}
            </div>
            <div className="space-y-0.5 text-xs">
              <div className="font-mono font-semibold">{selectedGlyph.hex}</div>
              <div className="text-muted-foreground">{selectedGlyph.category}</div>
            </div>
          </div>
          <button
            onClick={() => copyText(selectedGlyph.char, selectedGlyph.hex)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Char
          </button>
        </div>
      )}
    </div>
  );
}
