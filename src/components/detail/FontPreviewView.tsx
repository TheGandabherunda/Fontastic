import React from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpToLine,
  ChevronDown,
  ChevronRight,
  Copy,
  GripVertical,
  MoveHorizontal,
  MoveVertical,
  Plus,
  RotateCcw,
  Trash2,
  Type,
  WifiOff,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import type { FontItem } from '@shared/types';
import { ColorSwatchPicker } from '@/components/ui/color-picker';
import { CustomDropdown } from '@/components/ui/custom-dropdown';
import { FigmaScrubInput } from '@/components/ui/figma-controls';
import { api } from '@/lib/api';
import { ensureGoogleFontStylesheet, loadFontFace } from '@/lib/fontPreview';
import {
  isColorDarkHex,
  PREVIEW_BG_COLORS,
  PREVIEW_TEXT_COLORS,
  resolvePreviewBgColor,
  resolvePreviewSelectionColors,
  resolvePreviewTextColor,
  useResolvedTheme,
} from '@/lib/themePalettes';
import { cn } from '@/lib/utils';
import { type PreviewBlock, type PreviewBlockRole, useFontStore } from '@/stores/fontStore';

const GOOGLE_OPTION_PREFIX = 'google:';

const ALIGN_OPTIONS = [
  { value: 'left', label: 'Left', Icon: AlignLeft },
  { value: 'center', label: 'Center', Icon: AlignCenter },
  { value: 'right', label: 'Right', Icon: AlignRight },
  { value: 'justify', label: 'Justify', Icon: AlignJustify },
] as const;

const ROLE_OPTIONS: Array<{ value: PreviewBlockRole; shortLabel: string; label: string }> = [
  { value: 'title', shortLabel: 'Title', label: 'Title' },
  { value: 'heading', shortLabel: 'H2', label: 'Heading' },
  { value: 'subheading', shortLabel: 'Sub', label: 'Subheading' },
  { value: 'paragraph', shortLabel: 'Text', label: 'Paragraph' },
];

const FONT_SIZE_PRESETS = [12, 14, 16, 20, 24, 32, 40, 48, 64, 72, 96, 128];
const LINE_HEIGHT_PRESETS = [1.0, 1.2, 1.4, 1.55, 1.75, 2.0, 2.4];
const MAX_WIDTH_PRESETS = [480, 640, 752, 900, 1080];

function getBlockDisplayLabel(blocks: PreviewBlock[], targetId: string): string {
  const target = blocks.find((b) => b.id === targetId);
  if (!target) return 'Paragraph';
  if (target.role === 'title') {
    const titleCount = blocks.filter((b) => b.role === 'title').length;
    if (titleCount <= 1) return 'Title';
  }
  const sameRole = blocks.filter((b) => b.role === target.role);
  const idx = sameRole.findIndex((b) => b.id === target.id) + 1;
  const roleLabel =
    target.role === 'title'
      ? 'Title'
      : target.role === 'heading'
        ? 'Heading'
        : target.role === 'subheading'
          ? 'Subheading'
          : 'Paragraph';
  return sameRole.length > 1 ? `${roleLabel} ${idx}` : roleLabel;
}

function SidebarSection({
  title,
  defaultOpen = true,
  action,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <section className="space-y-2.5 border-b border-border pb-4 last:border-b-0 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
        >
          {open ? (
            <ChevronDown className="h-3 w-3 shrink-0" />
          ) : (
            <ChevronRight className="h-3 w-3 shrink-0" />
          )}
          <span>{title}</span>
        </button>
        {action}
      </div>
      {open && <div className="space-y-2.5">{children}</div>}
    </section>
  );
}

const EditableTextBlock = React.forwardRef<
  HTMLElement,
  {
    role: PreviewBlockRole;
    value: string;
    resetVersion: number;
    onCommit: (nextValue: string) => void;
    onSelect: () => void;
    onKeyReorder?: (dir: -1 | 1) => void;
    style?: React.CSSProperties;
    className?: string;
    ariaLabel: string;
    placeholder: string;
  }
>(function EditableTextBlock(
  {
    role,
    value,
    resetVersion,
    onCommit,
    onSelect,
    onKeyReorder,
    style,
    className,
    ariaLabel,
    placeholder,
  },
  forwardedRef
) {
  const elRef = React.useRef<HTMLHeadingElement & HTMLParagraphElement>(null);

  React.useImperativeHandle(forwardedRef, () => elRef.current as HTMLElement);

  React.useLayoutEffect(() => {
    const el = elRef.current;
    if (el && el.textContent !== value) {
      el.textContent = value;
    }
    // Sync DOM text only when mounted, role switches, or reset triggers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetVersion, role]);

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const plain = e.clipboardData.getData('text/plain');
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    range.deleteContents();
    const node = document.createTextNode(plain);
    range.insertNode(node);
    range.setStartAfter(node);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    onCommit(elRef.current?.textContent ?? '');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.altKey && e.key === 'ArrowUp' && onKeyReorder) {
      e.preventDefault();
      onKeyReorder(-1);
    } else if (e.altKey && e.key === 'ArrowDown' && onKeyReorder) {
      e.preventDefault();
      onKeyReorder(1);
    }
  };

  const Tag = role === 'title' ? 'h1' : role === 'heading' ? 'h2' : 'p';

  return (
    <Tag
      ref={elRef}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline={Tag === 'p'}
      aria-label={ariaLabel}
      data-empty={value.length === 0 ? 'true' : 'false'}
      data-placeholder={placeholder}
      onFocus={onSelect}
      onMouseDown={onSelect}
      onInput={(e) => onCommit(e.currentTarget.textContent ?? '')}
      onPaste={handlePaste}
      onKeyDown={handleKeyDown}
      style={style}
      className={cn(
        'preview-editable-block m-0 outline-none rounded-md min-h-[1.2em] transition-colors',
        className
      )}
    />
  );
});

function buildSpecimenCss(params: {
  headingFamily: string;
  headingWeight: number;
  headingItalic: boolean;
  bodyFamily: string;
  bodyWeight: number;
  bodyItalic: boolean;
  fontSize: number;
  lineHeight: number;
  topSpace: number;
  blockSpacingAfter: number;
  maxWidth: number;
  align: string;
  textColor: string;
  bgColor: string;
  featureSettings: string;
  variationSettings: string;
  titleText: string;
}): string {
  const hFontDeclaration =
    params.headingFamily === 'system-ui'
      ? 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
      : `"${params.headingFamily}", sans-serif`;
  const bFontDeclaration =
    params.bodyFamily === 'system-ui'
      ? 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
      : `"${params.bodyFamily}", sans-serif`;

  const lines = [
    `/* Fontastic Specimen CSS — "${params.titleText.trim() || 'Typography Specimen'}" */`,
    `.specimen-canvas {`,
    `  color: ${params.textColor};`,
    `  background-color: ${params.bgColor};`,
    `}`,
    ``,
    `.specimen-container {`,
    `  max-width: ${params.maxWidth}px;`,
    `  margin: 0 auto;`,
    `  padding-top: ${params.topSpace}px;`,
    `  text-align: ${params.align};`,
    `}`,
    ``,
    `.specimen-heading {`,
    `  font-family: ${hFontDeclaration};`,
    `  font-weight: ${params.headingWeight};`,
    `  font-style: ${params.headingItalic ? 'italic' : 'normal'};`,
    `  font-size: ${Math.round(params.fontSize * 1.15)}px;`,
    `  line-height: ${params.lineHeight.toFixed(2)};`,
    `  margin-bottom: ${params.blockSpacingAfter}px;`,
    `}`,
    ``,
    `.specimen-body {`,
    `  font-family: ${bFontDeclaration};`,
    `  font-weight: ${params.bodyWeight};`,
    `  font-style: ${params.bodyItalic ? 'italic' : 'normal'};`,
    `  font-size: ${params.fontSize}px;`,
    `  line-height: ${params.lineHeight.toFixed(2)};`,
    `  margin-bottom: ${params.blockSpacingAfter}px;`,
    `  text-align: ${params.align};`,
  ];
  if (params.featureSettings) {
    lines.push(`  font-feature-settings: ${params.featureSettings};`);
  }
  if (params.variationSettings) {
    lines.push(`  font-variation-settings: ${params.variationSettings};`);
  }
  lines.push(`}`);
  return lines.join('\n');
}

export function FontPreviewView() {
  const resolvedTheme = useResolvedTheme();
  const {
    fonts,
    googleFonts,
    selectedFont,
    selectedGoogleFont,
    selectedFamilyFonts,
    previewSource,
    previewTargetGoogleVariant,
    googleFontsOffline,
    previewFontSize,
    previewLineHeight,
    previewTopSpace,
    previewMaxWidth,
    previewAlign,
    previewTextColorId,
    previewBgColorId,
    previewBlocks,
    previewResetVersion,
    variableAxes,
    featureSettings,
    loadGoogleFonts,
    setPreviewFontSize,
    setPreviewLineHeight,
    setPreviewTopSpace,
    setPreviewMaxWidth,
    setPreviewAlign,
    setPreviewTextColorId,
    setPreviewBgColorId,
    setPreviewBlockText,
    setPreviewBlockRole,
    setPreviewBlockSpaceAfter,
    addPreviewBlock,
    removePreviewBlock,
    reorderPreviewBlocks,
    resetPreviewState,
    showToast,
  } = useFontStore(
    useShallow((s) => ({
      fonts: s.fonts,
      googleFonts: s.googleFonts,
      selectedFont: s.selectedFont,
      selectedGoogleFont: s.selectedGoogleFont,
      selectedFamilyFonts: s.selectedFamilyFonts,
      previewSource: s.previewSource,
      previewTargetGoogleVariant: s.previewTargetGoogleVariant,
      googleFontsOffline: s.googleFontsOffline,
      previewFontSize: s.previewFontSize,
      previewLineHeight: s.previewLineHeight,
      previewTopSpace: s.previewTopSpace,
      previewMaxWidth: s.previewMaxWidth,
      previewAlign: s.previewAlign,
      previewTextColorId: s.previewTextColorId,
      previewBgColorId: s.previewBgColorId,
      previewBlocks: s.previewBlocks,
      previewResetVersion: s.previewResetVersion,
      variableAxes: s.variableAxes,
      featureSettings: s.featureSettings,
      loadGoogleFonts: s.loadGoogleFonts,
      setPreviewFontSize: s.setPreviewFontSize,
      setPreviewLineHeight: s.setPreviewLineHeight,
      setPreviewTopSpace: s.setPreviewTopSpace,
      setPreviewMaxWidth: s.setPreviewMaxWidth,
      setPreviewAlign: s.setPreviewAlign,
      setPreviewTextColorId: s.setPreviewTextColorId,
      setPreviewBgColorId: s.setPreviewBgColorId,
      setPreviewBlockText: s.setPreviewBlockText,
      setPreviewBlockRole: s.setPreviewBlockRole,
      setPreviewBlockSpaceAfter: s.setPreviewBlockSpaceAfter,
      addPreviewBlock: s.addPreviewBlock,
      removePreviewBlock: s.removePreviewBlock,
      reorderPreviewBlocks: s.reorderPreviewBlocks,
      resetPreviewState: s.resetPreviewState,
      showToast: s.showToast,
    }))
  );

  const defaultFontKey =
    previewSource === 'detail' && selectedFont
      ? String(selectedFont.id)
      : previewSource === 'detail' && selectedGoogleFont
        ? '__subject__'
        : '__system__';

  const defaultFontLabel =
    previewSource === 'detail' && selectedFont
      ? `${selectedFont.family} (${selectedFont.subfamily || 'Regular'})`
      : previewSource === 'detail' && selectedGoogleFont
        ? `${selectedGoogleFont.family} (${previewTargetGoogleVariant?.label || 'Regular'})`
        : 'System Font';

  const [libraryFonts, setLibraryFonts] = React.useState<FontItem[]>(fonts);
  const [headingFontKey, setHeadingFontKey] = React.useState(defaultFontKey);
  const [bodyFontKey, setBodyFontKey] = React.useState(defaultFontKey);
  const [headingLoadedFamily, setHeadingLoadedFamily] = React.useState('inherit');
  const [bodyLoadedFamily, setBodyLoadedFamily] = React.useState('inherit');

  const [selectedBlockId, setSelectedBlockId] = React.useState<string>(
    () => previewBlocks.find((b) => b.role === 'paragraph')?.id ?? previewBlocks[0]?.id ?? ''
  );

  const [dragState, setDragState] = React.useState<{
    sourceId: string;
    sourceIndex: number;
    dropSlot: number | null;
  } | null>(null);
  const dragStateRef = React.useRef(dragState);
  dragStateRef.current = dragState;

  const blockContainerRefs = React.useRef<Map<string, HTMLDivElement>>(new Map());
  const blockEditableRefs = React.useRef<Map<string, HTMLElement>>(new Map());
  const pendingFocusBlockIdRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!previewBlocks.some((b) => b.id === selectedBlockId)) {
      setSelectedBlockId(
        previewBlocks.find((b) => b.role === 'paragraph')?.id ?? previewBlocks[0]?.id ?? ''
      );
    }
  }, [previewBlocks, selectedBlockId]);

  React.useLayoutEffect(() => {
    const focusId = pendingFocusBlockIdRef.current;
    if (!focusId) return;
    const node = blockEditableRefs.current.get(focusId);
    if (node) {
      pendingFocusBlockIdRef.current = null;
      node.focus();
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(node);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
      }
    }
  }, [previewBlocks]);

  React.useEffect(() => {
    setHeadingFontKey(defaultFontKey);
    setBodyFontKey(defaultFontKey);
  }, [
    defaultFontKey,
    previewSource,
    selectedFont?.id,
    selectedGoogleFont?.family,
    previewTargetGoogleVariant?.raw,
  ]);

  React.useEffect(() => {
    if (selectedGoogleFont && !googleFontsOffline && !selectedGoogleFont.isActive) {
      ensureGoogleFontStylesheet(selectedGoogleFont.family, selectedGoogleFont.variants);
    }
  }, [selectedGoogleFont, googleFontsOffline]);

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

  const googleByFamily = React.useMemo(
    () => new Map(googleFonts.map((g) => [g.family, g])),
    [googleFonts]
  );

  const fontById = React.useMemo(() => {
    const map = new Map<string, FontItem>();
    for (const f of libraryFonts) map.set(String(f.id), f);
    for (const f of fonts) map.set(String(f.id), f);
    for (const f of selectedFamilyFonts) map.set(String(f.id), f);
    if (selectedFont) map.set(String(selectedFont.id), selectedFont);
    return map;
  }, [libraryFonts, fonts, selectedFamilyFonts, selectedFont]);

  React.useEffect(() => {
    if (headingFontKey === '__system__' || headingFontKey === '__subject__') return;
    if (headingFontKey.startsWith(GOOGLE_OPTION_PREFIX)) {
      const fam = headingFontKey.slice(GOOGLE_OPTION_PREFIX.length);
      const gItem = googleByFamily.get(fam);
      if (!googleFontsOffline && !gItem?.isActive) {
        ensureGoogleFontStylesheet(fam, gItem?.variants);
      }
      return;
    }
    const picked = fontById.get(headingFontKey);
    if (!picked) return;
    let active = true;
    void loadFontFace(picked.id, picked.file_path).then((familyName) => {
      if (active) setHeadingLoadedFamily(familyName);
    });
    return () => {
      active = false;
    };
  }, [headingFontKey, fontById, googleByFamily, googleFontsOffline]);

  React.useEffect(() => {
    if (bodyFontKey === '__system__' || bodyFontKey === '__subject__') return;
    if (bodyFontKey.startsWith(GOOGLE_OPTION_PREFIX)) {
      const fam = bodyFontKey.slice(GOOGLE_OPTION_PREFIX.length);
      const gItem = googleByFamily.get(fam);
      if (!googleFontsOffline && !gItem?.isActive) {
        ensureGoogleFontStylesheet(fam, gItem?.variants);
      }
      return;
    }
    const picked = fontById.get(bodyFontKey);
    if (!picked) return;
    let active = true;
    void loadFontFace(picked.id, picked.file_path).then((familyName) => {
      if (active) setBodyLoadedFamily(familyName);
    });
    return () => {
      active = false;
    };
  }, [bodyFontKey, fontById, googleByFamily, googleFontsOffline]);

  const fontDropdownOptions = React.useMemo(() => {
    const list: Array<{ value: string; label: string }> = [
      { value: '__system__', label: 'System Font (Default)' },
    ];
    if (previewSource === 'detail' && selectedGoogleFont) {
      list.push({
        value: '__subject__',
        label: `${selectedGoogleFont.family} — ${previewTargetGoogleVariant?.label || 'Regular'} (Google)`,
      });
    }
    const items = Array.from(fontById.values()).sort(
      (a, b) => a.family.localeCompare(b.family) || (a.weight || 400) - (b.weight || 400)
    );
    const activeGoogleFamilies = new Set<string>();
    for (const item of items) {
      list.push({
        value: String(item.id),
        label: `${item.family} — ${item.subfamily || 'Regular'}`,
      });
      if (item.is_google_font === 1) {
        activeGoogleFamilies.add((item.google_family || item.family).toLowerCase());
      }
    }
    for (const g of googleFonts) {
      if (activeGoogleFamilies.has(g.family.toLowerCase())) continue;
      list.push({
        value: `${GOOGLE_OPTION_PREFIX}${g.family}`,
        label: `${g.family} · Google Fonts`,
      });
    }
    return list;
  }, [fontById, googleFonts, previewSource, selectedGoogleFont, previewTargetGoogleVariant]);

  const variationSettings = Object.entries(variableAxes)
    .map(([tag, val]) => `"${tag}" ${val}`)
    .join(', ');

  const resolveFontCss = (key: string, loadedCustomFamily: string): React.CSSProperties => {
    if (key === '__system__') {
      return {
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      };
    }
    if (key === '__subject__' && selectedGoogleFont) {
      const weight = previewTargetGoogleVariant?.weight ?? 400;
      const italic = previewTargetGoogleVariant?.italic ?? false;
      return {
        fontFamily: `"${selectedGoogleFont.family}", sans-serif`,
        fontWeight: weight,
        fontStyle: italic ? 'italic' : 'normal',
        fontFeatureSettings: featureSettings || undefined,
        fontVariationSettings: variationSettings || undefined,
      };
    }
    if (key.startsWith(GOOGLE_OPTION_PREFIX)) {
      const fam = key.slice(GOOGLE_OPTION_PREFIX.length);
      return {
        fontFamily: `"${fam}", sans-serif`,
        fontFeatureSettings: featureSettings || undefined,
        fontVariationSettings: variationSettings || undefined,
      };
    }
    return {
      fontFamily: `"${loadedCustomFamily}", sans-serif`,
      fontFeatureSettings: featureSettings || undefined,
      fontVariationSettings: variationSettings || undefined,
    };
  };

  const resolveFontMeta = (key: string) => {
    if (key === '__system__') {
      return {
        family: 'system-ui',
        weight: 400,
        italic: false,
      };
    }
    if (key === '__subject__' && selectedGoogleFont) {
      return {
        family: selectedGoogleFont.family,
        weight: previewTargetGoogleVariant?.weight ?? 400,
        italic: Boolean(previewTargetGoogleVariant?.italic),
      };
    }
    if (key.startsWith(GOOGLE_OPTION_PREFIX)) {
      return {
        family: key.slice(GOOGLE_OPTION_PREFIX.length),
        weight: 400,
        italic: false,
      };
    }
    const picked = fontById.get(key);
    return {
      family: picked?.family || 'system-ui',
      weight: picked?.weight || 400,
      italic: Boolean(picked?.italic),
    };
  };

  const headingCss = resolveFontCss(headingFontKey, headingLoadedFamily);
  const bodyCss = resolveFontCss(bodyFontKey, bodyLoadedFamily);

  const previewTextColor = resolvePreviewTextColor(previewTextColorId, resolvedTheme);
  const previewBgColor = resolvePreviewBgColor(previewBgColorId, resolvedTheme);
  const isDarkSurface = isColorDarkHex(previewBgColor);
  const selectionColors = resolvePreviewSelectionColors(previewBgColor);

  const alignStyle: React.CSSProperties = {
    textAlign: previewAlign,
    textJustify: previewAlign === 'justify' ? 'inter-word' : undefined,
  };

  const selectedIndex = Math.max(
    0,
    previewBlocks.findIndex((b) => b.id === selectedBlockId)
  );
  const selectedBlock = previewBlocks[selectedIndex] ?? previewBlocks[0];
  const selectedBlockLabel = selectedBlock
    ? getBlockDisplayLabel(previewBlocks, selectedBlock.id)
    : 'Paragraph';
  const spaceUp =
    selectedIndex === 0 ? previewTopSpace : (previewBlocks[selectedIndex - 1]?.spaceAfter ?? 0);
  const spaceDown = selectedBlock?.spaceAfter ?? 0;

  const handleSpaceUpChange = (next: number) => {
    if (!selectedBlock) return;
    if (selectedIndex === 0) {
      setPreviewTopSpace(next);
    } else {
      const prevBlock = previewBlocks[selectedIndex - 1];
      if (prevBlock) setPreviewBlockSpaceAfter(prevBlock.id, next);
    }
  };

  const handleSpaceDownChange = (next: number) => {
    if (!selectedBlock) return;
    setPreviewBlockSpaceAfter(selectedBlock.id, next);
  };

  const handleSelectBgColor = (nextBg: string) => {
    setPreviewBgColorId(nextBg);
    const nextBgHex = resolvePreviewBgColor(nextBg, resolvedTheme);
    const curTextHex = resolvePreviewTextColor(previewTextColorId, resolvedTheme);
    if (isColorDarkHex(nextBgHex) && isColorDarkHex(curTextHex)) {
      if (previewTextColorId === 'default' || previewTextColorId === 'black') {
        setPreviewTextColorId(resolvedTheme === 'dark' ? 'default' : 'white');
      }
    } else if (!isColorDarkHex(nextBgHex) && !isColorDarkHex(curTextHex)) {
      if (previewTextColorId === 'default' || previewTextColorId === 'white') {
        setPreviewTextColorId(resolvedTheme === 'light' ? 'default' : 'black');
      }
    }
  };

  const handleAddBlock = (role: PreviewBlockRole, afterId?: string | null, prepend = false) => {
    const newId = addPreviewBlock(role, afterId, prepend);
    pendingFocusBlockIdRef.current = newId;
    setSelectedBlockId(newId);
  };

  const startBlockDrag = (blockId: string, sourceIndex: number, e: React.PointerEvent) => {
    if (e.button !== 0 || previewBlocks.length < 2) return;
    e.preventDefault();
    e.stopPropagation();
    setSelectedBlockId(blockId);

    const initialState = { sourceId: blockId, sourceIndex, dropSlot: null as number | null };
    dragStateRef.current = initialState;
    setDragState(initialState);
    document.body.style.cursor = 'grabbing';

    const computeDropSlot = (clientY: number): number => {
      for (let i = 0; i < previewBlocks.length; i++) {
        const el = blockContainerRefs.current.get(previewBlocks[i].id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (clientY < rect.top + rect.height / 2) {
          return i;
        }
      }
      return previewBlocks.length;
    };

    const onMove = (ev: PointerEvent) => {
      const nextSlot = computeDropSlot(ev.clientY);
      const updated = {
        sourceId: blockId,
        sourceIndex,
        dropSlot: nextSlot === sourceIndex || nextSlot === sourceIndex + 1 ? null : nextSlot,
      };
      dragStateRef.current = updated;
      setDragState(updated);
    };

    const onUp = () => {
      document.body.style.cursor = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);

      const current = dragStateRef.current;
      dragStateRef.current = null;
      setDragState(null);

      if (current && current.dropSlot !== null) {
        const targetIndex =
          current.dropSlot > current.sourceIndex ? current.dropSlot - 1 : current.dropSlot;
        reorderPreviewBlocks(current.sourceId, targetIndex);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleResetFonts = () => {
    setHeadingFontKey(defaultFontKey);
    setBodyFontKey(defaultFontKey);
  };

  const handleResetAll = () => {
    handleResetFonts();
    resetPreviewState();
  };

  const hasFontOverride = headingFontKey !== defaultFontKey || bodyFontKey !== defaultFontKey;

  const handleCopyCss = async () => {
    const hMeta = resolveFontMeta(headingFontKey);
    const bMeta = resolveFontMeta(bodyFontKey);
    const titleBlock = previewBlocks.find((b) => b.role === 'title') ?? previewBlocks[0];
    const cssText = buildSpecimenCss({
      headingFamily: hMeta.family,
      headingWeight: hMeta.weight,
      headingItalic: hMeta.italic,
      bodyFamily: bMeta.family,
      bodyWeight: bMeta.weight,
      bodyItalic: bMeta.italic,
      fontSize: previewFontSize,
      lineHeight: previewLineHeight,
      topSpace: previewTopSpace,
      blockSpacingAfter: spaceDown,
      maxWidth: previewMaxWidth,
      align: previewAlign,
      textColor: previewTextColor,
      bgColor: previewBgColor,
      featureSettings,
      variationSettings,
      titleText: titleBlock?.text ?? 'Typography Specimen',
    });
    try {
      await navigator.clipboard.writeText(cssText);
      showToast('success', 'CSS copied to clipboard');
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = cssText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      showToast('success', 'CSS copied to clipboard');
    }
  };

  const resolveBlockStyle = (role: PreviewBlockRole): React.CSSProperties => {
    if (role === 'title') {
      return {
        ...headingCss,
        ...alignStyle,
        fontSize: `${Math.round(previewFontSize * 1.15)}px`,
        lineHeight: previewLineHeight,
      };
    }
    if (role === 'heading') {
      return {
        ...headingCss,
        ...alignStyle,
        fontSize: `${Math.round(previewFontSize * 1.05)}px`,
        lineHeight: previewLineHeight,
      };
    }
    if (role === 'subheading') {
      return {
        ...headingCss,
        ...alignStyle,
        fontSize: `${previewFontSize}px`,
        lineHeight: previewLineHeight,
        opacity: 0.88,
      };
    }
    return {
      ...bodyCss,
      ...alignStyle,
      fontSize: `${previewFontSize}px`,
      lineHeight: previewLineHeight,
    };
  };

  return (
    <div
      className="flex flex-1 min-h-0 flex-col md:flex-row overflow-hidden bg-background"
      data-testid="font-preview-view"
    >
      <aside
        aria-label="Preview controls"
        className="flex w-full md:w-[300px] shrink-0 flex-col border-b md:border-b-0 md:border-r border-border bg-sidebar"
      >
        <div className="flex flex-1 min-h-0 flex-col gap-4 overflow-y-auto p-4">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <span className="text-xs font-semibold text-foreground">Specimen Inspector</span>
            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-accent"
              aria-label="Reset preview"
              title="Reset typography, spacing, colors, and blocks"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          </div>

          <SidebarSection
            title="Fonts"
            action={
              <button
                type="button"
                onClick={handleResetFonts}
                disabled={!hasFontOverride}
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-[10.5px] font-medium transition-colors',
                  hasFontOverride
                    ? 'text-foreground bg-muted hover:bg-accent'
                    : 'text-muted-foreground/50 cursor-not-allowed'
                )}
                aria-label="Reset font"
                title={`Reset back to ${defaultFontLabel}`}
              >
                Reset font
              </button>
            }
          >
            <div className="space-y-1">
              <span className="block text-[10.5px] font-medium text-muted-foreground">Heading</span>
              <CustomDropdown
                value={headingFontKey}
                onChange={setHeadingFontKey}
                options={fontDropdownOptions}
                searchPlaceholder="Search local or Google Fonts..."
                ariaLabel="Heading font"
                maxVisibleOptions={150}
              />
            </div>

            <div className="space-y-1">
              <span className="block text-[10.5px] font-medium text-muted-foreground">Body</span>
              <CustomDropdown
                value={bodyFontKey}
                onChange={setBodyFontKey}
                options={fontDropdownOptions}
                searchPlaceholder="Search local or Google Fonts..."
                ariaLabel="Body font"
                maxVisibleOptions={150}
              />
            </div>
          </SidebarSection>

          <SidebarSection title="Typography">
            <div className="grid grid-cols-2 gap-2">
              <FigmaScrubInput
                label="Size"
                value={previewFontSize}
                onChange={setPreviewFontSize}
                min={8}
                max={180}
                step={1}
                unit="px"
                presets={FONT_SIZE_PRESETS}
                icon={<Type className="h-3.5 w-3.5" />}
                ariaLabel="Font size value"
              />

              <FigmaScrubInput
                label="Line height"
                value={previewLineHeight}
                onChange={setPreviewLineHeight}
                min={0.8}
                max={3.0}
                step={0.05}
                decimals={2}
                unit="×"
                presets={LINE_HEIGHT_PRESETS}
                icon={<MoveVertical className="h-3.5 w-3.5" />}
                ariaLabel="Line height value"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 items-end">
              <FigmaScrubInput
                label="Max width"
                value={previewMaxWidth}
                onChange={setPreviewMaxWidth}
                min={320}
                max={1200}
                step={8}
                unit="px"
                presets={MAX_WIDTH_PRESETS}
                icon={<MoveHorizontal className="h-3.5 w-3.5" />}
                ariaLabel="Max width value"
              />

              <div className="space-y-1">
                <span className="block text-[10.5px] font-medium text-muted-foreground">
                  Alignment
                </span>
                <div
                  role="group"
                  aria-label="Text alignment"
                  className="grid h-8 grid-cols-4 gap-0.5 rounded-lg bg-muted/80 p-0.5"
                >
                  {ALIGN_OPTIONS.map(({ value, label, Icon }) => {
                    const active = previewAlign === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setPreviewAlign(value)}
                        aria-label={`Align ${label.toLowerCase()}`}
                        aria-pressed={active}
                        title={`Align ${label}`}
                        className={cn(
                          'flex items-center justify-center rounded-md transition-colors',
                          active
                            ? 'bg-card text-foreground shadow-2xs'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </SidebarSection>

          <SidebarSection
            title="Paragraph Spacing"
            action={
              <span
                className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-foreground"
                data-testid="selected-paragraph-badge"
              >
                {selectedBlockLabel}
              </span>
            }
          >
            {selectedBlock && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <FigmaScrubInput
                    label="Space up"
                    value={spaceUp}
                    onChange={handleSpaceUpChange}
                    min={0}
                    max={120}
                    step={2}
                    unit="px"
                    icon={<ArrowUpToLine className="h-3.5 w-3.5" />}
                    ariaLabel="Space above selected paragraph"
                  />

                  <FigmaScrubInput
                    label="Space down"
                    value={spaceDown}
                    onChange={handleSpaceDownChange}
                    min={0}
                    max={120}
                    step={2}
                    unit="px"
                    icon={<ArrowDownToLine className="h-3.5 w-3.5" />}
                    ariaLabel="Space below selected paragraph"
                  />
                </div>

                <div className="space-y-1">
                  <span className="block text-[10.5px] font-medium text-muted-foreground">
                    Block style
                  </span>
                  <div
                    role="group"
                    aria-label="Selected block style"
                    className="grid grid-cols-4 gap-1 rounded-lg bg-muted/80 p-0.5"
                  >
                    {ROLE_OPTIONS.map((opt) => {
                      const active = selectedBlock.role === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setPreviewBlockRole(selectedBlock.id, opt.value)}
                          aria-pressed={active}
                          title={opt.label}
                          className={cn(
                            'rounded-md py-1 text-[10.5px] font-medium transition-colors',
                            active
                              ? 'bg-card text-foreground shadow-2xs'
                              : 'text-muted-foreground hover:text-foreground'
                          )}
                        >
                          {opt.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </SidebarSection>

          <SidebarSection title="Colors">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-muted-foreground">Text</span>
                <span className="font-mono text-[10px] uppercase text-muted-foreground">
                  {previewTextColor}
                </span>
              </div>
              <ColorSwatchPicker
                options={PREVIEW_TEXT_COLORS}
                value={
                  previewTextColorId === 'default'
                    ? resolvedTheme === 'dark'
                      ? 'white'
                      : 'black'
                    : previewTextColorId
                }
                resolvedTheme={resolvedTheme}
                onChange={setPreviewTextColorId}
                ariaLabel="Preview text color"
                size="sm"
                allowCustom
              />
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-muted-foreground">Background</span>
                <span className="font-mono text-[10px] uppercase text-muted-foreground">
                  {previewBgColor}
                </span>
              </div>
              <ColorSwatchPicker
                options={PREVIEW_BG_COLORS}
                value={
                  previewBgColorId === 'default'
                    ? resolvedTheme === 'dark'
                      ? 'black'
                      : 'white'
                    : previewBgColorId
                }
                resolvedTheme={resolvedTheme}
                onChange={handleSelectBgColor}
                ariaLabel="Preview background color"
                size="sm"
                allowCustom
              />
            </div>
          </SidebarSection>

          <div className="border-t border-border pt-3">
            <button
              type="button"
              onClick={() => void handleCopyCss()}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              aria-label="Copy CSS"
              title="Copy specimen CSS to clipboard"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy CSS</span>
            </button>
          </div>
        </div>
      </aside>

      <div
        className="preview-specimen-canvas flex-1 min-w-0 overflow-y-auto px-12 py-10 md:px-16 md:py-14 transition-colors"
        style={
          {
            backgroundColor: previewBgColor,
            color: previewTextColor,
            '--preview-sel-bg': selectionColors.bg,
            '--preview-sel-fg': selectionColors.fg,
          } as React.CSSProperties
        }
      >
        {selectedGoogleFont && !selectedGoogleFont.isActive && googleFontsOffline && (
          <div
            className="mx-auto mb-6 flex w-full items-center gap-2 rounded-xl bg-amber-500/15 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-300"
            style={{ maxWidth: `${previewMaxWidth}px` }}
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span>
              Offline mode: activate &quot;{selectedGoogleFont.family}&quot; while online to render
              it offline.
            </span>
          </div>
        )}

        <article
          className="mx-auto w-full break-words"
          style={{
            maxWidth: `${previewMaxWidth}px`,
            lineHeight: previewLineHeight,
            ...alignStyle,
          }}
        >
          <div className="flex flex-col">
            <div style={{ height: `${previewTopSpace}px` }} className="relative w-full select-none">
              <div
                data-testid="preview-canvas-top-add"
                style={{ height: `${Math.max(previewTopSpace, 28)}px` }}
                className="group/top absolute inset-x-0 bottom-0 z-20 flex items-center justify-center"
              >
                <div className="flex items-center justify-center opacity-0 transition-opacity group-hover/top:opacity-100 focus-within:opacity-100">
                  <button
                    type="button"
                    onClick={() => handleAddBlock('paragraph', null, true)}
                    aria-label="Add paragraph at top"
                    title="Add paragraph at top"
                    className={cn(
                      'pointer-events-none flex h-6 w-6 shrink-0 items-center justify-center rounded-full shadow-xs transition-colors group-hover/top:pointer-events-auto focus-visible:pointer-events-auto',
                      isDarkSurface
                        ? 'bg-white/15 text-white hover:bg-[#3b82f6] hover:text-white'
                        : 'bg-black/10 text-black hover:bg-[#3b82f6] hover:text-white'
                    )}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {previewBlocks.map((block, idx) => {
              const isSelected = block.id === selectedBlock?.id;
              const isDraggingThis = dragState?.sourceId === block.id;
              const showDropBefore = dragState?.dropSlot === idx;
              const showDropAfterLast =
                idx === previewBlocks.length - 1 && dragState?.dropSlot === previewBlocks.length;
              const label = getBlockDisplayLabel(previewBlocks, block.id);
              const isLast = idx === previewBlocks.length - 1;

              return (
                <React.Fragment key={block.id}>
                  <div
                    ref={(el) => {
                      if (el) blockContainerRefs.current.set(block.id, el);
                      else blockContainerRefs.current.delete(block.id);
                    }}
                    data-block-id={block.id}
                    data-selected={isSelected ? 'true' : 'false'}
                    onClick={() => setSelectedBlockId(block.id)}
                    className={cn(
                      'group relative rounded-lg px-2 py-1 -mx-2 transition-shadow',
                      isSelected && 'ring-1 ring-[#3b82f6]/75',
                      !isSelected &&
                        (isDarkSurface
                          ? 'hover:ring-1 hover:ring-white/15'
                          : 'hover:ring-1 hover:ring-black/15'),
                      isDraggingThis && 'opacity-50'
                    )}
                  >
                    {showDropBefore && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-1.5 left-0 right-0 h-0.5 rounded-full bg-[#3b82f6]"
                      />
                    )}

                    <button
                      type="button"
                      onPointerDown={(e) => startBlockDrag(block.id, idx, e)}
                      aria-label={`Drag ${label} to reorder`}
                      title="Drag up or down to move paragraph (or Alt+Up/Down)"
                      className={cn(
                        'absolute -left-8 inset-y-0 flex w-6 cursor-grab items-center justify-center rounded-md active:cursor-grabbing touch-none transition-opacity',
                        isSelected || isDraggingThis
                          ? 'opacity-100 pointer-events-auto'
                          : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto',
                        isDarkSurface
                          ? 'bg-white/10 text-white/80 hover:bg-white/20 hover:text-white'
                          : 'bg-black/6 text-black/70 hover:bg-black/14 hover:text-black'
                      )}
                    >
                      <GripVertical className="h-3.5 w-3.5" />
                    </button>

                    <EditableTextBlock
                      ref={(el) => {
                        if (el) blockEditableRefs.current.set(block.id, el);
                        else blockEditableRefs.current.delete(block.id);
                      }}
                      role={block.role}
                      value={block.text}
                      resetVersion={previewResetVersion}
                      onCommit={(val) => setPreviewBlockText(block.id, val)}
                      onSelect={() => setSelectedBlockId(block.id)}
                      onKeyReorder={(dir) => {
                        const nextIdx = Math.max(0, Math.min(previewBlocks.length - 1, idx + dir));
                        if (nextIdx !== idx) reorderPreviewBlocks(block.id, nextIdx);
                      }}
                      ariaLabel={`Editable ${label}`}
                      placeholder={
                        block.role === 'title' || block.role === 'heading'
                          ? 'Type a heading...'
                          : 'Type paragraph text...'
                      }
                      style={resolveBlockStyle(block.role)}
                    />

                    {previewBlocks.length > 1 && (
                      <div
                        className={cn(
                          'absolute -right-8 inset-y-0 flex items-center justify-center transition-opacity',
                          isSelected || isDraggingThis
                            ? 'opacity-100 pointer-events-auto'
                            : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto'
                        )}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removePreviewBlock(block.id);
                          }}
                          aria-label={`Remove ${label}`}
                          title={`Remove ${label}`}
                          className={cn(
                            'flex h-6 w-6 items-center justify-center rounded-md transition-colors',
                            isDarkSurface
                              ? 'text-white/60 hover:bg-red-500/25 hover:text-red-300'
                              : 'text-black/55 hover:bg-red-500/15 hover:text-red-600'
                          )}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    {showDropAfterLast && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-1.5 left-0 right-0 h-0.5 rounded-full bg-[#3b82f6]"
                      />
                    )}
                  </div>

                  {!isLast ? (
                    <div
                      data-block-gap-for={block.id}
                      style={{ height: `${block.spaceAfter}px` }}
                      className="group/between relative w-full"
                    >
                      <div
                        style={{ height: `${Math.max(block.spaceAfter, 14)}px` }}
                        className="absolute inset-x-0 top-1/2 z-20 flex -translate-y-1/2 items-center justify-center opacity-0 transition-opacity group-hover/between:opacity-100 focus-within:opacity-100"
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAddBlock('paragraph', block.id);
                          }}
                          aria-label={`Insert paragraph after ${label}`}
                          title="Add paragraph here"
                          className={cn(
                            'pointer-events-none flex h-6 w-6 shrink-0 items-center justify-center rounded-full shadow-xs transition-colors group-hover/between:pointer-events-auto focus-visible:pointer-events-auto',
                            isDarkSurface
                              ? 'bg-white/15 text-white hover:bg-[#3b82f6] hover:text-white'
                              : 'bg-black/10 text-black hover:bg-[#3b82f6] hover:text-white'
                          )}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      data-block-gap-for={block.id}
                      style={{ height: `${block.spaceAfter}px` }}
                      className="w-full"
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>

          <div
            className="group/bottom relative flex h-12 w-full items-center justify-center select-none"
            data-testid="preview-canvas-bottom-add"
          >
            <div className="flex items-center justify-center opacity-0 transition-opacity group-hover/bottom:opacity-100 focus-within:opacity-100">
              <button
                type="button"
                onClick={() => handleAddBlock('paragraph')}
                aria-label="Add paragraph"
                title="Add paragraph"
                className={cn(
                  'pointer-events-none flex h-7 w-7 shrink-0 items-center justify-center rounded-full shadow-xs transition-colors group-hover/bottom:pointer-events-auto focus-visible:pointer-events-auto',
                  isDarkSurface
                    ? 'bg-white/15 text-white hover:bg-[#3b82f6] hover:text-white'
                    : 'bg-black/10 text-black hover:bg-[#3b82f6] hover:text-white'
                )}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
