import React from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ChevronDown,
  ChevronRight,
  Copy,
  RotateCcw,
  WifiOff,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import type { FontItem } from '@shared/types';
import { ColorSwatchPicker } from '@/components/ui/color-picker';
import { CustomDropdown } from '@/components/ui/custom-dropdown';
import { LabeledSlider } from '@/components/ui/specimen-controls';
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
import { useFontStore } from '@/stores/fontStore';

const GOOGLE_OPTION_PREFIX = 'google:';

const ALIGN_OPTIONS = [
  { value: 'left', label: 'Left', Icon: AlignLeft },
  { value: 'center', label: 'Center', Icon: AlignCenter },
  { value: 'right', label: 'Right', Icon: AlignRight },
  { value: 'justify', label: 'Justify', Icon: AlignJustify },
] as const;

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
    <section className="space-y-3 border-b border-border pb-4 last:border-b-0 last:pb-0">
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
      {open && <div className="space-y-3">{children}</div>}
    </section>
  );
}

function EditableTextBlock({
  tag: Tag,
  value,
  resetVersion,
  onCommit,
  style,
  className,
  ariaLabel,
}: {
  tag: 'h1' | 'h2' | 'p';
  value: string;
  resetVersion: number;
  onCommit: (nextValue: string) => void;
  style?: React.CSSProperties;
  className?: string;
  ariaLabel: string;
}) {
  const elRef = React.useRef<HTMLHeadingElement & HTMLParagraphElement>(null);

  React.useLayoutEffect(() => {
    const el = elRef.current;
    if (el && el.textContent !== value) {
      el.textContent = value;
    }
    // Sync DOM text only when mounted or reset
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetVersion]);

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

  return (
    <Tag
      ref={elRef}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline={Tag === 'p'}
      aria-label={ariaLabel}
      onInput={(e) => onCommit(e.currentTarget.textContent ?? '')}
      onPaste={handlePaste}
      style={style}
      className={cn(
        'preview-editable-block outline-none rounded-md min-h-[1em] transition-colors',
        className
      )}
    />
  );
}

function buildSpecimenCss(params: {
  headingFamily: string;
  headingWeight: number;
  headingItalic: boolean;
  bodyFamily: string;
  bodyWeight: number;
  bodyItalic: boolean;
  fontSize: number;
  lineHeight: number;
  linePadding: number;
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
    `  text-align: ${params.align};`,
    `}`,
    ``,
    `.specimen-heading {`,
    `  font-family: ${hFontDeclaration};`,
    `  font-weight: ${params.headingWeight};`,
    `  font-style: ${params.headingItalic ? 'italic' : 'normal'};`,
    `  font-size: ${Math.round(params.fontSize * 1.15)}px;`,
    `  line-height: ${params.lineHeight.toFixed(2)};`,
    `  margin-bottom: ${params.linePadding}px;`,
    `}`,
    ``,
    `.specimen-body {`,
    `  font-family: ${bFontDeclaration};`,
    `  font-weight: ${params.bodyWeight};`,
    `  font-style: ${params.bodyItalic ? 'italic' : 'normal'};`,
    `  font-size: ${params.fontSize}px;`,
    `  line-height: ${params.lineHeight.toFixed(2)};`,
    `  margin-bottom: ${params.linePadding}px;`,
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
    previewLinePadding,
    previewMaxWidth,
    previewAlign,
    previewTextColorId,
    previewBgColorId,
    previewTitle,
    previewSections,
    previewResetVersion,
    variableAxes,
    featureSettings,
    loadGoogleFonts,
    setPreviewFontSize,
    setPreviewLineHeight,
    setPreviewLinePadding,
    setPreviewMaxWidth,
    setPreviewAlign,
    setPreviewTextColorId,
    setPreviewBgColorId,
    setPreviewTitle,
    setPreviewSectionField,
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
      previewLinePadding: s.previewLinePadding,
      previewMaxWidth: s.previewMaxWidth,
      previewAlign: s.previewAlign,
      previewTextColorId: s.previewTextColorId,
      previewBgColorId: s.previewBgColorId,
      previewTitle: s.previewTitle,
      previewSections: s.previewSections,
      previewResetVersion: s.previewResetVersion,
      variableAxes: s.variableAxes,
      featureSettings: s.featureSettings,
      loadGoogleFonts: s.loadGoogleFonts,
      setPreviewFontSize: s.setPreviewFontSize,
      setPreviewLineHeight: s.setPreviewLineHeight,
      setPreviewLinePadding: s.setPreviewLinePadding,
      setPreviewMaxWidth: s.setPreviewMaxWidth,
      setPreviewAlign: s.setPreviewAlign,
      setPreviewTextColorId: s.setPreviewTextColorId,
      setPreviewBgColorId: s.setPreviewBgColorId,
      setPreviewTitle: s.setPreviewTitle,
      setPreviewSectionField: s.setPreviewSectionField,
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
  const selectionColors = resolvePreviewSelectionColors(previewBgColor);

  const alignStyle: React.CSSProperties = {
    textAlign: previewAlign,
    textJustify: previewAlign === 'justify' ? 'inter-word' : undefined,
  };

  const handleSelectBgColor = (nextBg: string) => {
    setPreviewBgColorId(nextBg);
    const nextBgHex = resolvePreviewBgColor(nextBg, resolvedTheme);
    if (
      isColorDarkHex(nextBgHex) &&
      previewTextColorId === 'default' &&
      resolvedTheme === 'light'
    ) {
      setPreviewTextColorId('white');
    } else if (!isColorDarkHex(nextBgHex) && previewTextColorId === 'white') {
      setPreviewTextColorId('default');
    }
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
    const cssText = buildSpecimenCss({
      headingFamily: hMeta.family,
      headingWeight: hMeta.weight,
      headingItalic: hMeta.italic,
      bodyFamily: bMeta.family,
      bodyWeight: bMeta.weight,
      bodyItalic: bMeta.italic,
      fontSize: previewFontSize,
      lineHeight: previewLineHeight,
      linePadding: previewLinePadding,
      maxWidth: previewMaxWidth,
      align: previewAlign,
      textColor: previewTextColor,
      bgColor: previewBgColor,
      featureSettings,
      variationSettings,
      titleText: previewTitle,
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

  return (
    <div
      className="flex flex-1 min-h-0 flex-col md:flex-row overflow-hidden bg-background"
      data-testid="font-preview-view"
    >
      <aside
        aria-label="Preview controls"
        className="flex w-full md:w-72 shrink-0 flex-col border-b md:border-b-0 md:border-r border-border bg-sidebar"
      >
        <div className="flex flex-1 min-h-0 flex-col gap-4 overflow-y-auto p-4">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <span className="text-xs font-semibold text-foreground">Specimen Controls</span>
            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-accent"
              aria-label="Reset preview"
              title="Reset typography, colors, and sample text"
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
              <span className="block text-[11px] text-muted-foreground">Heading</span>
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
              <span className="block text-[11px] text-muted-foreground">Body</span>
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
            <LabeledSlider
              label="Font size"
              value={previewFontSize}
              onChange={setPreviewFontSize}
              min={8}
              max={180}
              step={1}
              unit="px"
              ariaLabel="Paragraph preview font size"
            />

            <LabeledSlider
              label="Line height"
              value={previewLineHeight}
              onChange={setPreviewLineHeight}
              min={0.8}
              max={3.0}
              step={0.05}
              decimals={2}
              ariaLabel="Paragraph preview line height"
            />

            <LabeledSlider
              label="Paragraph spacing"
              value={previewLinePadding}
              onChange={setPreviewLinePadding}
              min={0}
              max={72}
              step={2}
              unit="px"
              ariaLabel="Paragraph preview line padding"
            />

            <LabeledSlider
              label="Max width"
              value={previewMaxWidth}
              onChange={setPreviewMaxWidth}
              min={320}
              max={1200}
              step={8}
              unit="px"
              ariaLabel="Paragraph preview max width"
            />

            <div className="space-y-1.5 pt-0.5">
              <span className="block text-xs text-muted-foreground">Alignment</span>
              <div
                role="group"
                aria-label="Text alignment"
                className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1"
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
                        'flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium transition-colors',
                        active
                          ? 'bg-card text-foreground'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </SidebarSection>

          <SidebarSection title="Colors">
            <div className="space-y-2">
              <span className="block text-[11px] font-medium text-muted-foreground">Text</span>
              <ColorSwatchPicker
                options={PREVIEW_TEXT_COLORS}
                value={previewTextColorId}
                resolvedTheme={resolvedTheme}
                onChange={setPreviewTextColorId}
                ariaLabel="Preview text color"
                size="sm"
                allowCustom
              />
            </div>

            <div className="space-y-2 pt-1">
              <span className="block text-[11px] font-medium text-muted-foreground">
                Background
              </span>
              <ColorSwatchPicker
                options={PREVIEW_BG_COLORS}
                value={previewBgColorId}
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
        className="preview-specimen-canvas flex-1 min-w-0 overflow-y-auto px-8 py-10 md:px-14 md:py-14 transition-colors"
        style={
          {
            backgroundColor: previewBgColor,
            color: previewTextColor,
            '--preview-sel-bg': selectionColors.bg,
            '--preview-sel-fg': selectionColors.fg,
            '--preview-line-padding': `${previewLinePadding}px`,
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
          title="Click any heading or paragraph to edit"
        >
          <EditableTextBlock
            tag="h1"
            value={previewTitle}
            resetVersion={previewResetVersion}
            onCommit={setPreviewTitle}
            ariaLabel="Editable preview title"
            style={{
              ...headingCss,
              ...alignStyle,
              fontSize: `${Math.round(previewFontSize * 1.15)}px`,
              lineHeight: previewLineHeight,
              marginBottom: `${Math.round(previewLinePadding * 1.4)}px`,
            }}
          />

          <div
            className="flex flex-col"
            style={{ rowGap: `${Math.round(previewLinePadding * 1.8)}px` }}
          >
            {previewSections.map((sec) => (
              <section key={sec.id}>
                <EditableTextBlock
                  tag="h2"
                  value={sec.heading}
                  resetVersion={previewResetVersion}
                  onCommit={(val) => setPreviewSectionField(sec.id, 'heading', val)}
                  ariaLabel={`Editable heading ${sec.id}`}
                  style={{
                    ...headingCss,
                    ...alignStyle,
                    fontSize: `${Math.round(previewFontSize * 1.05)}px`,
                    lineHeight: previewLineHeight,
                    marginBottom: `${Math.max(4, Math.round(previewLinePadding * 0.55))}px`,
                  }}
                />
                <EditableTextBlock
                  tag="p"
                  value={sec.subheading}
                  resetVersion={previewResetVersion}
                  onCommit={(val) => setPreviewSectionField(sec.id, 'subheading', val)}
                  ariaLabel={`Editable subheading ${sec.id}`}
                  style={{
                    ...headingCss,
                    ...alignStyle,
                    fontSize: `${previewFontSize}px`,
                    lineHeight: previewLineHeight,
                    marginBottom: `${previewLinePadding}px`,
                    opacity: 0.88,
                  }}
                />
                <EditableTextBlock
                  tag="p"
                  value={sec.body}
                  resetVersion={previewResetVersion}
                  onCommit={(val) => setPreviewSectionField(sec.id, 'body', val)}
                  ariaLabel={`Editable paragraph ${sec.id}`}
                  style={{
                    ...bodyCss,
                    ...alignStyle,
                    fontSize: `${previewFontSize}px`,
                    lineHeight: previewLineHeight,
                  }}
                />
              </section>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}
