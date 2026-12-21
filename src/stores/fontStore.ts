import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ActivationProgressEvent,
  AppSettings,
  BatchActivationResult,
  Collection,
  DuplicateGroup,
  FontFilterFacets,
  FontFilters,
  FontItem,
  FontLicense,
  GoogleFontItem,
  ScanProgressEvent,
  SourceFolder,
  Tag,
  UpdateStatusEvent,
} from '@shared/types';
import { api } from '@/lib/api';

export type SidebarSection =
  'all' | 'system' | 'favorites' | 'activated' | 'google' | 'duplicates' | 'corrupt';
export type ActiveModal = null | 'onboarding' | 'help';
export type DetailTab = 'variants' | 'waterfall' | 'axes' | 'features' | 'glyphs' | 'info';
export type LibraryViewMode = 'list' | 'grid';
export type PreviewSource = 'footer' | 'detail';

export interface GooglePreviewVariant {
  raw: string;
  weight: number;
  italic: boolean;
  label: string;
}

export type PreviewBlockRole = 'title' | 'heading' | 'subheading' | 'paragraph';

export interface PreviewBlock {
  id: string;
  role: PreviewBlockRole;
  text: string;
  spaceAfter: number;
}

export const DEFAULT_PREVIEW_BLOCKS: PreviewBlock[] = [
  {
    id: 'title',
    role: 'title',
    text: 'Principles of Digital Typography',
    spaceAfter: 22,
  },
  {
    id: 'craft-heading',
    role: 'heading',
    text: 'Optical balance across screens',
    spaceAfter: 8,
  },
  {
    id: 'craft-subheading',
    role: 'subheading',
    text: 'Evaluating stem weight, aperture clarity, and rhythm at reading scales',
    spaceAfter: 16,
  },
  {
    id: 'craft-body',
    role: 'paragraph',
    text: 'Every typeface carries a distinct voice shaped by counter proportions, stroke contrast, and subtle terminal details. When letterforms maintain generous open apertures alongside steady horizontal spacing, long-form reading stays comfortable across high-density displays and crisp print proofs alike. Careful inspection reveals how uppercase titles anchor page hierarchy without overpowering surrounding body columns.',
    spaceAfter: 28,
  },
  {
    id: 'hierarchy-heading',
    role: 'heading',
    text: 'Structuring multi-scale layouts',
    spaceAfter: 8,
  },
  {
    id: 'hierarchy-subheading',
    role: 'subheading',
    text: 'Pairing expressive display headings with neutral body proportions',
    spaceAfter: 16,
  },
  {
    id: 'hierarchy-body',
    role: 'paragraph',
    text: 'Effective editorial systems rely on clear visual cadence between titles, lead captions, and sustained prose. Testing pangrams like “Sphinx of black quartz, judge my vow” next to 2026 metrics ($1,480.90 / 97.5% — #42) exposes how numerals, quotation marks, brackets [a–z], and italic emphasis interact before committing a family to production layouts.',
    spaceAfter: 16,
  },
];

function clampPreviewSpacing(val: number, fallback = 16): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.round(Math.min(120, Math.max(0, val)));
}

export interface ToastMessage {
  id: number;
  type: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

const defaultFilters: FontFilters = {
  search: '',
  category: '',
  style: '',
  weight: null,
  width: null,
  italic: null,
  variable: null,
  language: '',
  foundry: '',
  collectionId: null,
  tagId: null,
  tagIds: [],
  tagMatchMode: 'any',
  folderId: null,
  xHeight: '',
  capHeight: '',
  contrast: '',
  licenseFilter: '',
  favoritesOnly: false,
  activatedOnly: false,
  duplicatesOnly: false,
};

const defaultFacets: FontFilterFacets = {
  categories: [],
  styles: [],
  weights: [],
  widths: [],
  foundries: [],
  languages: [],
  contrastLevels: [],
  totalCount: 0,
  corruptCount: 0,
  duplicateCount: 0,
};

function normalizeFacets(raw: Partial<FontFilterFacets> | null | undefined): FontFilterFacets {
  return {
    categories: Array.isArray(raw?.categories) ? raw.categories : [],
    styles: Array.isArray(raw?.styles) ? raw.styles : [],
    weights: Array.isArray(raw?.weights) ? raw.weights : [],
    widths: Array.isArray(raw?.widths) ? raw.widths : [],
    foundries: Array.isArray(raw?.foundries) ? raw.foundries : [],
    languages: Array.isArray(raw?.languages) ? raw.languages : [],
    contrastLevels: Array.isArray(raw?.contrastLevels) ? raw.contrastLevels : [],
    totalCount: typeof raw?.totalCount === 'number' ? raw.totalCount : 0,
    corruptCount: typeof raw?.corruptCount === 'number' ? raw.corruptCount : 0,
    duplicateCount: typeof raw?.duplicateCount === 'number' ? raw.duplicateCount : 0,
  };
}

interface FontStoreState {
  fonts: FontItem[];
  corruptFonts: FontItem[];
  duplicateGroups: DuplicateGroup[];
  facets: FontFilterFacets;
  selectedFont: FontItem | null;
  selectedGoogleFont: GoogleFontItem | null;
  selectedFamilyFonts: FontItem[];
  selectedFontTags: Tag[];
  sampleText: string;
  fontSize: number;
  detailFontSize: number;
  detailLineHeight: number;
  theme: 'light' | 'dark' | 'system';
  activatedFonts: number[];
  favoriteFonts: number[];
  favoriteGoogleFamilies: string[];
  pinnedFonts: number[];
  pinnedGoogleFonts: string[];
  collections: Collection[];
  tags: Tag[];
  fontLicenses: FontLicense[];
  folders: SourceFolder[];
  filters: FontFilters;
  sidebarSection: SidebarSection;
  libraryViewMode: LibraryViewMode;
  superSearchOpen: boolean;
  detailOpen: boolean;
  detailTab: DetailTab;
  compareOpen: boolean;
  settingsOpen: boolean;
  previewOpen: boolean;
  previewSource: PreviewSource;
  previewTargetGoogleVariant: GooglePreviewVariant | null;
  previewFontSize: number;
  previewLineHeight: number;
  previewTopSpace: number;
  previewMaxWidth: number;
  previewAlign: 'left' | 'center' | 'right' | 'justify';
  previewTextColorId: string;
  previewBgColorId: string;
  previewBlocks: PreviewBlock[];
  previewResetVersion: number;
  featureSettings: string;
  variableAxes: Record<string, number>;
  settings: AppSettings;
  googleFonts: GoogleFontItem[];
  googleFontsOffline: boolean;
  googleFontsLoading: boolean;
  downloadingGoogleFamily: string | null;
  scanProgress: ScanProgressEvent | null;
  activationProgress: ActivationProgressEvent | null;
  updateStatus: UpdateStatusEvent | null;
  activeModal: ActiveModal;
  toast: ToastMessage | null;
  isLoading: boolean;
  error: string | null;

  showToast: (type: ToastMessage['type'], message: string) => void;
  clearToast: () => void;
  setActiveModal: (modal: ActiveModal) => void;
  openDetail: (tab?: DetailTab) => void;
  closeDetail: () => void;
  setDetailTab: (tab: DetailTab) => void;
  openCompare: () => void;
  closeCompare: () => void;
  openSettings: () => void;
  closeSettings: () => void;
  openGeneralPreview: () => void;
  openFontPreview: (font: FontItem) => Promise<void>;
  openGoogleFontPreview: (item: GoogleFontItem, variant: GooglePreviewVariant) => void;
  closePreview: () => void;
  setSampleText: (text: string) => void;
  setFontSize: (size: number) => void;
  setDetailFontSize: (size: number) => void;
  setDetailLineHeight: (height: number) => void;
  setTheme: (theme: 'light' | 'dark' | 'system') => Promise<void>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;

  selectFont: (font: FontItem | null) => Promise<void>;
  selectGoogleFont: (item: GoogleFontItem | null) => Promise<void>;
  setSidebarSection: (section: SidebarSection) => Promise<void>;
  setLibraryViewMode: (mode: LibraryViewMode) => void;
  setSuperSearchOpen: (open: boolean) => void;
  toggleTagFilter: (tagId: number, multi: boolean) => Promise<void>;
  setFilters: (partial: Partial<FontFilters>) => Promise<void>;
  resetFilters: () => Promise<void>;
  upsertLicense: (license: FontLicense) => Promise<void>;
  removeLicense: (fontFamily: string) => Promise<void>;
  exportBackup: () => Promise<void>;
  importBackup: () => Promise<void>;
  pickSyncFile: () => Promise<void>;
  syncLibraryNow: () => Promise<void>;

  setPreviewFontSize: (size: number) => void;
  setPreviewLineHeight: (height: number) => void;
  setPreviewTopSpace: (space: number) => void;
  setPreviewMaxWidth: (width: number) => void;
  setPreviewAlign: (align: 'left' | 'center' | 'right' | 'justify') => void;
  setPreviewTextColorId: (colorId: string) => void;
  setPreviewBgColorId: (colorId: string) => void;
  setPreviewBlockText: (id: string, text: string) => void;
  setPreviewBlockRole: (id: string, role: PreviewBlockRole) => void;
  setPreviewBlockSpaceAfter: (id: string, space: number) => void;
  addPreviewBlock: (role?: PreviewBlockRole, afterId?: string | null, prepend?: boolean) => string;
  removePreviewBlock: (id: string) => void;
  reorderPreviewBlocks: (sourceId: string, targetIndex: number) => void;
  resetPreviewState: () => void;
  setFeatureSettings: (settings: string) => void;
  setVariableAxis: (tag: string, value: number) => void;
  resetVariableAxes: (font: FontItem) => void;

  toggleActivation: (fontId: number) => Promise<void>;
  activateFamily: (family: string, active: boolean) => Promise<void>;
  activateCollection: (collectionId: number, active: boolean) => Promise<void>;
  activateFolder: (folderId: number, active: boolean) => Promise<void>;
  deactivateAllFonts: () => Promise<void>;
  cancelActivation: () => Promise<void>;
  toggleFavorite: (fontId: number) => Promise<void>;
  togglePin: (fontId: number) => void;
  addCompareFont: (fontId: number) => void;
  togglePinGoogle: (family: string) => void;
  addCompareGoogleFont: (family: string) => void;
  addCompareSelection: (fontIds: number[], googleFamilies: string[]) => void;
  clearPinned: () => void;
  deleteFont: (fontId: number) => Promise<void>;

  addFolderByPath: (folderPath: string, isSystem?: boolean) => Promise<void>;
  pickAndAddFolder: () => Promise<void>;
  addWindowsSystemFonts: () => Promise<void>;
  rescanFolder: (folder: SourceFolder) => Promise<void>;
  removeFolder: (folderId: number) => Promise<void>;

  createCollection: (name: string, parentId?: number | null) => Promise<void>;
  updateCollection: (id: number, name?: string, parentId?: number | null) => Promise<void>;
  removeCollection: (id: number) => Promise<void>;
  addFontToCollection: (collectionId: number, fontId: number) => Promise<void>;
  removeFontFromCollection: (collectionId: number, fontId: number) => Promise<void>;

  createTag: (name: string, color?: string | null) => Promise<void>;
  updateTag: (id: number, name?: string, color?: string | null) => Promise<void>;
  removeTag: (id: number) => Promise<void>;
  addTagToFont: (fontId: number, tagId: number) => Promise<void>;
  removeTagFromFont: (fontId: number, tagId: number) => Promise<void>;

  loadGoogleFonts: (refresh?: boolean) => Promise<void>;
  activateGoogleFont: (family: string) => Promise<void>;
  deactivateGoogleFont: (family: string) => Promise<void>;
  toggleGoogleFavorite: (item: GoogleFontItem) => Promise<void>;

  setScanProgress: (ev: ScanProgressEvent | null) => void;
  setActivationProgress: (ev: ActivationProgressEvent | null) => void;
  setUpdateStatus: (ev: UpdateStatusEvent | null) => void;
  loadFonts: () => Promise<void>;
  refreshSidebarData: () => Promise<void>;
  loadData: () => Promise<void>;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

async function runBatchActivation(
  get: () => FontStoreState,
  set: (partial: Partial<FontStoreState>) => void,
  mode: 'activate' | 'deactivate',
  label: string,
  invoke: () => Promise<BatchActivationResult>,
  formatToast: (res: BatchActivationResult) => { type: ToastMessage['type']; message: string }
): Promise<void> {
  const activeJob = get().activationProgress;
  if (activeJob && !activeJob.done) {
    get().showToast('info', 'Another activation operation is already in progress');
    return;
  }

  set({
    activationProgress: {
      jobId: `pending-${Date.now()}`,
      mode,
      label,
      processed: 0,
      total: 0,
      activated: 0,
      deactivated: 0,
      skippedWindowsInstalled: 0,
      failed: 0,
      cancelling: false,
      cancelled: false,
      done: false,
    },
  });

  try {
    const res = await invoke();
    const activated = await api.activation.listActivated();
    set({ activatedFonts: activated.map((f) => f.id) });
    if (get().sidebarSection === 'activated') {
      await get().loadFonts();
    }
    if (res.cancelled) {
      const doneCount = mode === 'activate' ? res.activated : res.deactivated;
      get().showToast(
        'info',
        `${mode === 'activate' ? 'Activation' : 'Deactivation'} cancelled (${doneCount} of ${res.total} ${mode === 'activate' ? 'activated' : 'deactivated'})`
      );
    } else if (res.total === 0) {
      get().showToast(
        'info',
        mode === 'activate' ? 'No eligible fonts to activate' : 'No active fonts to deactivate'
      );
    } else {
      const toastMsg = formatToast(res);
      get().showToast(toastMsg.type, toastMsg.message);
    }
    if (mode === 'deactivate' && !get().settings.keepGoogleFontsCachedAfterDeactivate) {
      const curFont = get().selectedFont;
      await Promise.all([
        get().refreshSidebarData(),
        get().loadFonts(),
        get().loadGoogleFonts(false),
      ]);
      if (curFont?.is_google_font === 1 && !get().activatedFonts.includes(curFont.id)) {
        const gFam = curFont.google_family || curFont.family;
        const catalogItem = get().googleFonts.find((g) => g.family === gFam) ?? null;
        if (!catalogItem?.isActive) {
          set({
            selectedFont: null,
            selectedFamilyFonts: [],
            selectedGoogleFont: catalogItem,
            detailOpen: Boolean(catalogItem && get().detailOpen),
          });
        }
      }
    } else if (mode === 'deactivate' && get().sidebarSection === 'google') {
      await get().loadGoogleFonts(false);
    }
  } catch (err) {
    get().showToast('error', err instanceof Error ? err.message : 'Activation operation failed');
  } finally {
    set({ activationProgress: null });
  }
}

function formatBatchActivationToast(
  scope: string,
  active: boolean,
  res: BatchActivationResult
): { type: ToastMessage['type']; message: string } {
  return {
    type: active ? (res.skippedWindowsInstalled > 0 ? 'warning' : 'success') : 'info',
    message: active
      ? `Activated ${res.activated} font(s) in ${scope}` +
        (res.skippedWindowsInstalled > 0
          ? ` (${res.skippedWindowsInstalled} already installed on system)`
          : '')
      : `Deactivated ${res.deactivated} font(s) in ${scope}`,
  };
}

export const useFontStore = create<FontStoreState>()(
  persist(
    (set, get) => ({
      fonts: [],
      corruptFonts: [],
      duplicateGroups: [],
      facets: defaultFacets,
      selectedFont: null,
      selectedGoogleFont: null,
      selectedFamilyFonts: [],
      selectedFontTags: [],
      sampleText: 'The quick brown fox jumps over the lazy dog 0123456789',
      fontSize: 32,
      detailFontSize: 28,
      detailLineHeight: 1.4,
      theme: 'system',
      activatedFonts: [],
      favoriteFonts: [],
      favoriteGoogleFamilies: [],
      pinnedFonts: [],
      pinnedGoogleFonts: [],
      collections: [],
      tags: [],
      fontLicenses: [],
      folders: [],
      filters: defaultFilters,
      sidebarSection: 'all',
      libraryViewMode: 'list',
      superSearchOpen: false,
      detailOpen: false,
      detailTab: 'variants',
      compareOpen: false,
      settingsOpen: false,
      previewOpen: false,
      previewSource: 'footer',
      previewTargetGoogleVariant: null,
      previewFontSize: 20,
      previewLineHeight: 1.55,
      previewTopSpace: 0,
      previewMaxWidth: 752,
      previewAlign: 'left',
      previewTextColorId: 'default',
      previewBgColorId: 'default',
      previewBlocks: DEFAULT_PREVIEW_BLOCKS,
      previewResetVersion: 0,
      featureSettings: '',
      variableAxes: {},
      settings: {
        theme: 'system',
        reactivateOnLaunch: true,
        loadActiveFontsOnSystemStartup: true,
        deactivateOnQuit: false,
        onboardingCompleted: false,
        checkUpdatesOnStartup: false,
        showVariantsSeparately: false,
        keepGoogleFontsCachedAfterDeactivate: false,
        minimizeToTray: false,
        syncFilePath: '',
        autoSyncCollections: false,
      },
      googleFonts: [],
      googleFontsOffline: false,
      googleFontsLoading: false,
      downloadingGoogleFamily: null,
      scanProgress: null,
      activationProgress: null,
      updateStatus: null,
      activeModal: null,
      toast: null,
      isLoading: false,
      error: null,

      showToast: (type, message) => {
        if (toastTimer) clearTimeout(toastTimer);
        set({ toast: { id: Date.now(), type, message } });
        toastTimer = setTimeout(() => {
          set({ toast: null });
        }, 4500);
      },

      clearToast: () => set({ toast: null }),
      setActiveModal: (activeModal) => set({ activeModal }),
      openDetail: (tab) =>
        set((state) => ({
          settingsOpen: false,
          previewOpen: false,
          previewSource: 'footer',
          previewTargetGoogleVariant: null,
          compareOpen: false,
          detailOpen: true,
          detailTab: tab ?? state.detailTab,
        })),
      closeDetail: () =>
        set({
          settingsOpen: false,
          previewOpen: false,
          previewSource: 'footer',
          previewTargetGoogleVariant: null,
          compareOpen: false,
          detailOpen: false,
          selectedFont: null,
          selectedGoogleFont: null,
          selectedFamilyFonts: [],
          selectedFontTags: [],
        }),
      setDetailTab: (detailTab) =>
        set({
          detailTab,
          settingsOpen: false,
          previewOpen: false,
          previewSource: 'footer',
          previewTargetGoogleVariant: null,
          compareOpen: false,
        }),
      openCompare: () =>
        set({
          selectedFont: null,
          selectedGoogleFont: null,
          selectedFamilyFonts: [],
          selectedFontTags: [],
          detailOpen: false,
          settingsOpen: false,
          previewOpen: false,
          previewSource: 'footer',
          previewTargetGoogleVariant: null,
          compareOpen: true,
        }),
      closeCompare: () => set({ compareOpen: false }),
      openSettings: () =>
        set({
          settingsOpen: true,
          previewOpen: false,
          previewSource: 'footer',
          previewTargetGoogleVariant: null,
          compareOpen: false,
        }),
      closeSettings: () => set({ settingsOpen: false }),
      openGeneralPreview: () =>
        set({
          selectedFont: null,
          selectedGoogleFont: null,
          selectedFamilyFonts: [],
          selectedFontTags: [],
          variableAxes: {},
          detailOpen: false,
          settingsOpen: false,
          compareOpen: false,
          previewOpen: true,
          previewSource: 'footer',
          previewTargetGoogleVariant: null,
        }),
      openFontPreview: async (font) => {
        const initialAxes: Record<string, number> = {};
        if (font.axes) {
          try {
            const parsed = JSON.parse(font.axes) as Array<{ tag: string; default: number }>;
            for (const a of parsed) {
              initialAxes[a.tag] = a.default;
            }
          } catch {
            // ignore
          }
        }
        const state = get();
        const sameFamily =
          state.selectedFont?.family === font.family && state.selectedFamilyFonts.length > 0;
        set({
          selectedFont: font,
          selectedGoogleFont: null,
          selectedFamilyFonts: sameFamily ? state.selectedFamilyFonts : [font],
          selectedFontTags: sameFamily ? state.selectedFontTags : [],
          variableAxes: initialAxes,
          detailOpen: true,
          settingsOpen: false,
          compareOpen: false,
          previewOpen: true,
          previewSource: 'detail',
          previewTargetGoogleVariant: null,
        });
        if (!sameFamily) {
          try {
            const [familyFonts, fontTags] = await Promise.all([
              api.fonts.getFamily(font.family),
              api.fonts.getTags(font.id),
            ]);
            const sorted = [...familyFonts].sort(
              (a, b) =>
                (a.weight || 400) - (b.weight || 400) ||
                (a.italic || 0) - (b.italic || 0) ||
                (a.subfamily || '').localeCompare(b.subfamily || '')
            );
            set({ selectedFamilyFonts: sorted, selectedFontTags: fontTags });
          } catch {
            set({ selectedFamilyFonts: [font], selectedFontTags: [] });
          }
        }
      },
      openGoogleFontPreview: (item, variant) => {
        const initialAxes: Record<string, number> = {};
        for (const axis of item.axes) {
          initialAxes[axis.tag] =
            axis.tag === 'wght' ? Math.max(axis.min, Math.min(axis.max, variant.weight)) : axis.min;
        }
        set({
          selectedFont: null,
          selectedGoogleFont: item,
          selectedFamilyFonts: [],
          selectedFontTags: [],
          variableAxes: initialAxes,
          detailOpen: true,
          settingsOpen: false,
          compareOpen: false,
          previewOpen: true,
          previewSource: 'detail',
          previewTargetGoogleVariant: variant,
        });
      },
      closePreview: () =>
        set((state) => ({
          previewOpen: false,
          previewSource: 'footer',
          previewTargetGoogleVariant: null,
          detailOpen:
            state.previewSource === 'detail' &&
            Boolean(state.selectedFont || state.selectedGoogleFont),
        })),
      setSampleText: (sampleText) => set({ sampleText }),
      setFontSize: (fontSize) =>
        set({
          fontSize: Math.min(180, Math.max(8, Number.isFinite(fontSize) ? fontSize : 24)),
        }),
      setDetailFontSize: (detailFontSize) =>
        set({
          detailFontSize: Math.min(
            180,
            Math.max(8, Number.isFinite(detailFontSize) ? detailFontSize : 28)
          ),
        }),
      setDetailLineHeight: (detailLineHeight) =>
        set({
          detailLineHeight:
            Math.round(
              Math.min(
                3.0,
                Math.max(0.8, Number.isFinite(detailLineHeight) ? detailLineHeight : 1.4)
              ) * 20
            ) / 20,
        }),

      setTheme: async (theme) => {
        set({ theme });
        try {
          const updated = await api.settings.update({ theme });
          set({ settings: updated });
        } catch {
          // Ignore settings sync failure
        }
      },

      updateSettings: async (partial) => {
        try {
          const updated = await api.settings.update(partial);
          set({ settings: updated });
          if (partial.theme) {
            set({ theme: partial.theme });
          }
          if (partial.keepGoogleFontsCachedAfterDeactivate === false) {
            await Promise.all([
              get().refreshSidebarData(),
              get().loadFonts(),
              get().loadGoogleFonts(false),
            ]);
          }
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Failed to save settings');
        }
      },

      selectFont: async (font) => {
        if (!font) {
          set({
            selectedFont: null,
            selectedFamilyFonts: [],
            selectedFontTags: [],
            variableAxes: {},
          });
          return;
        }
        const initialAxes: Record<string, number> = {};
        if (font.axes) {
          try {
            const parsed = JSON.parse(font.axes) as Array<{ tag: string; default: number }>;
            for (const a of parsed) {
              initialAxes[a.tag] = a.default;
            }
          } catch {
            // ignore
          }
        }

        const sameFamily = get().selectedFont?.family === font.family;
        set((state) => ({
          selectedFont: font,
          selectedGoogleFont: null,
          variableAxes: initialAxes,
          detailOpen: true,
          settingsOpen: false,
          compareOpen: false,
          previewOpen: false,
          previewSource: 'footer',
          previewTargetGoogleVariant: null,
          detailTab: sameFamily && state.detailOpen ? state.detailTab : 'variants',
        }));
        try {
          const [familyFonts, fontTags] = await Promise.all([
            api.fonts.getFamily(font.family),
            api.fonts.getTags(font.id),
          ]);
          const sorted = [...familyFonts].sort(
            (a, b) =>
              (a.weight || 400) - (b.weight || 400) ||
              (a.italic || 0) - (b.italic || 0) ||
              (a.subfamily || '').localeCompare(b.subfamily || '')
          );
          set({ selectedFamilyFonts: sorted, selectedFontTags: fontTags });
        } catch {
          set({ selectedFamilyFonts: [font], selectedFontTags: [] });
        }
      },

      selectGoogleFont: async (item) => {
        if (!item) {
          set({ selectedGoogleFont: null });
          return;
        }
        if (item.isActive) {
          try {
            const familyFonts = await api.fonts.getFamily(item.family);
            if (familyFonts.length > 0) {
              const regular =
                familyFonts.find((f) => (f.weight || 400) === 400 && f.italic === 0) ??
                familyFonts[0];
              await get().selectFont(regular);
              return;
            }
          } catch {
            // fallback to online preview
          }
        }
        const initialAxes: Record<string, number> = {};
        for (const axis of item.axes) {
          initialAxes[axis.tag] =
            axis.tag === 'wght' ? Math.max(axis.min, Math.min(axis.max, 400)) : axis.min;
        }
        set({
          selectedFont: null,
          selectedGoogleFont: item,
          selectedFamilyFonts: [],
          selectedFontTags: [],
          variableAxes: initialAxes,
          detailOpen: true,
          settingsOpen: false,
          compareOpen: false,
          previewOpen: false,
          previewSource: 'footer',
          previewTargetGoogleVariant: null,
          detailTab: 'variants',
        });
      },

      setSidebarSection: async (section) => {
        if (section === 'system') {
          let sysFolder = get().folders.find((f) => f.is_system === 1);
          if (!sysFolder) {
            await get().addWindowsSystemFonts();
            sysFolder = get().folders.find((f) => f.is_system === 1);
          }
          set({
            sidebarSection: 'system',
            filters: {
              ...defaultFilters,
              folderId: sysFolder?.id ?? null,
            },
            detailOpen: false,
            settingsOpen: false,
            compareOpen: false,
            previewOpen: false,
            previewSource: 'footer',
            previewTargetGoogleVariant: null,
            selectedFont: null,
            selectedGoogleFont: null,
          });
          await get().loadFonts();
          return;
        }

        const nextFilters: FontFilters = {
          ...get().filters,
          favoritesOnly: section === 'favorites',
          activatedOnly: section === 'activated',
          duplicatesOnly: section === 'duplicates',
          collectionId: section === 'all' ? null : get().filters.collectionId,
          folderId: section === 'all' ? null : get().filters.folderId,
          tagId: section === 'all' ? null : get().filters.tagId,
          tagIds: section === 'all' ? [] : get().filters.tagIds,
        };
        if (section === 'all') {
          nextFilters.collectionId = null;
          nextFilters.folderId = null;
          nextFilters.tagId = null;
          nextFilters.tagIds = [];
        }
        set({
          sidebarSection: section,
          filters: nextFilters,
          detailOpen: false,
          settingsOpen: false,
          compareOpen: false,
          previewOpen: false,
          previewSource: 'footer',
          previewTargetGoogleVariant: null,
          selectedFont: null,
          selectedGoogleFont: null,
        });

        if (section === 'google') {
          if (get().googleFonts.length === 0) {
            await get().loadGoogleFonts();
          }
          return;
        }
        if (
          section === 'favorites' &&
          get().favoriteGoogleFamilies.length > 0 &&
          get().googleFonts.length === 0
        ) {
          await get().loadGoogleFonts();
        }
        if (section === 'corrupt') {
          const corruptFonts = await api.fonts.corrupt();
          set({ corruptFonts });
          return;
        }
        if (section === 'duplicates') {
          const duplicateGroups = await api.fonts.duplicates();
          set({ duplicateGroups });
        }
        await get().loadFonts();
      },

      setLibraryViewMode: (libraryViewMode) => set({ libraryViewMode }),

      setSuperSearchOpen: (superSearchOpen) => set({ superSearchOpen }),

      toggleTagFilter: async (tagId, multi) => {
        const curFilters = get().filters;
        const currentIds =
          Array.isArray(curFilters.tagIds) && curFilters.tagIds.length > 0
            ? curFilters.tagIds
            : curFilters.tagId != null
              ? [curFilters.tagId]
              : [];

        let nextIds: number[];
        if (multi) {
          nextIds = currentIds.includes(tagId)
            ? currentIds.filter((id) => id !== tagId)
            : [...currentIds, tagId];
        } else {
          nextIds = currentIds.length === 1 && currentIds[0] === tagId ? [] : [tagId];
        }

        await get().setFilters({
          tagIds: nextIds,
          tagId: nextIds.length === 1 ? nextIds[0] : null,
          collectionId: null,
          folderId: null,
        });
      },

      setFilters: async (partial) => {
        const nextFilters = { ...get().filters, ...partial };
        set({
          filters: nextFilters,
          detailOpen: false,
          settingsOpen: false,
          compareOpen: false,
          previewOpen: false,
          previewSource: 'footer',
          previewTargetGoogleVariant: null,
          selectedFont: null,
          selectedGoogleFont: null,
        });
        const switchingScope =
          partial.folderId !== undefined ||
          partial.collectionId !== undefined ||
          partial.tagId !== undefined ||
          partial.tagIds !== undefined;
        if (
          get().sidebarSection === 'google' ||
          get().sidebarSection === 'corrupt' ||
          (get().sidebarSection === 'system' && switchingScope)
        ) {
          set({ sidebarSection: 'all' });
        }
        await get().loadFonts();
      },

      upsertLicense: async (license) => {
        try {
          const saved = await api.licenses.upsert(license);
          set((state) => {
            const exists = state.fontLicenses.some((l) => l.font_family === saved.font_family);
            return {
              fontLicenses: exists
                ? state.fontLicenses.map((l) => (l.font_family === saved.font_family ? saved : l))
                : [...state.fontLicenses, saved],
            };
          });
          get().showToast('success', `Saved license tracking for "${saved.font_family}"`);
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Could not save license');
        }
      },

      removeLicense: async (fontFamily) => {
        try {
          await api.licenses.remove(fontFamily);
          set((state) => ({
            fontLicenses: state.fontLicenses.filter((l) => l.font_family !== fontFamily),
          }));
          get().showToast('info', `Removed license record for "${fontFamily}"`);
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Could not remove license');
        }
      },

      exportBackup: async () => {
        try {
          const res = await api.backup.exportToFile();
          if (!res.canceled && res.path) {
            get().showToast('success', 'Library backup exported');
          }
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Backup export failed');
        }
      },

      importBackup: async () => {
        try {
          const res = await api.backup.importFromFile();
          if (res.canceled || !res.summary) return;
          await get().refreshSidebarData();
          await get().loadFonts();
          const s = res.summary;
          get().showToast(
            'success',
            `Restored ${s.collectionsAdded} collections, ${s.tagsAdded} tags, ${s.linksRestored} links`
          );
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Backup import failed');
        }
      },

      pickSyncFile: async () => {
        try {
          const res = await api.backup.pickSyncFile();
          if (res.canceled || !res.path) return;
          const settings = await api.settings.getAll();
          set({ settings });
          const syncRes = await api.backup.syncNow();
          if (syncRes.success) {
            await get().refreshSidebarData();
            await get().loadFonts();
            get().showToast('success', 'Cloud sync file linked and synced');
          }
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Could not set sync file');
        }
      },

      syncLibraryNow: async () => {
        try {
          const res = await api.backup.syncNow();
          if (!res.success) {
            get().showToast('info', res.message || 'Select a sync file first');
            return;
          }
          await get().refreshSidebarData();
          await get().loadFonts();
          get().showToast('success', 'Collections & tags synced cleanly');
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Sync failed');
        }
      },

      resetFilters: async () => {
        set({
          filters: defaultFilters,
          sidebarSection: 'all',
          detailOpen: false,
          settingsOpen: false,
          compareOpen: false,
          previewOpen: false,
          previewSource: 'footer',
          previewTargetGoogleVariant: null,
          selectedFont: null,
          selectedGoogleFont: null,
        });
        await get().loadFonts();
      },

      setPreviewFontSize: (previewFontSize) =>
        set({
          previewFontSize: Math.min(
            180,
            Math.max(8, Number.isFinite(previewFontSize) ? previewFontSize : 36)
          ),
        }),
      setPreviewLineHeight: (previewLineHeight) =>
        set({
          previewLineHeight:
            Math.round(
              Math.min(
                3.0,
                Math.max(0.8, Number.isFinite(previewLineHeight) ? previewLineHeight : 1.55)
              ) * 20
            ) / 20,
        }),
      setPreviewTopSpace: (previewTopSpace) =>
        set({
          previewTopSpace: clampPreviewSpacing(previewTopSpace, 0),
        }),
      setPreviewMaxWidth: (previewMaxWidth) =>
        set({
          previewMaxWidth: Math.min(
            1200,
            Math.max(320, Number.isFinite(previewMaxWidth) ? previewMaxWidth : 752)
          ),
        }),
      setPreviewAlign: (previewAlign) => set({ previewAlign }),
      setPreviewTextColorId: (previewTextColorId) => set({ previewTextColorId }),
      setPreviewBgColorId: (previewBgColorId) => set({ previewBgColorId }),
      setPreviewBlockText: (id, text) =>
        set((state) => ({
          previewBlocks: state.previewBlocks.map((b) => (b.id === id ? { ...b, text } : b)),
        })),
      setPreviewBlockRole: (id, role) =>
        set((state) => ({
          previewBlocks: state.previewBlocks.map((b) => (b.id === id ? { ...b, role } : b)),
        })),
      setPreviewBlockSpaceAfter: (id, space) =>
        set((state) => ({
          previewBlocks: state.previewBlocks.map((b) =>
            b.id === id ? { ...b, spaceAfter: clampPreviewSpacing(space, b.spaceAfter) } : b
          ),
        })),
      addPreviewBlock: (role = 'paragraph', afterId = null, prepend = false) => {
        const newId = `block-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const defaultSpaceAfter = role === 'heading' ? 8 : role === 'subheading' ? 14 : 18;
        set((state) => {
          const nextBlock: PreviewBlock = {
            id: newId,
            role,
            text: '',
            spaceAfter: defaultSpaceAfter,
          };
          if (prepend) {
            return { previewBlocks: [nextBlock, ...state.previewBlocks] };
          }
          if (afterId) {
            const idx = state.previewBlocks.findIndex((b) => b.id === afterId);
            if (idx >= 0) {
              const copy = [...state.previewBlocks];
              copy.splice(idx + 1, 0, nextBlock);
              return { previewBlocks: copy };
            }
          }
          return { previewBlocks: [...state.previewBlocks, nextBlock] };
        });
        return newId;
      },
      removePreviewBlock: (id) =>
        set((state) => {
          if (state.previewBlocks.length <= 1) return state;
          return {
            previewBlocks: state.previewBlocks.filter((b) => b.id !== id),
          };
        }),
      reorderPreviewBlocks: (sourceId, targetIndex) =>
        set((state) => {
          const fromIdx = state.previewBlocks.findIndex((b) => b.id === sourceId);
          if (fromIdx < 0) return state;
          const clampedTarget = Math.max(0, Math.min(state.previewBlocks.length - 1, targetIndex));
          if (fromIdx === clampedTarget) return state;
          const copy = [...state.previewBlocks];
          const [moved] = copy.splice(fromIdx, 1);
          copy.splice(clampedTarget, 0, moved);
          return { previewBlocks: copy };
        }),
      resetPreviewState: () =>
        set((state) => ({
          previewFontSize: 20,
          previewLineHeight: 1.55,
          previewTopSpace: 0,
          previewMaxWidth: 752,
          previewAlign: 'left',
          previewTextColorId: 'default',
          previewBgColorId: 'default',
          previewBlocks: DEFAULT_PREVIEW_BLOCKS,
          previewResetVersion: state.previewResetVersion + 1,
        })),
      setFeatureSettings: (featureSettings) => set({ featureSettings }),
      setVariableAxis: (tag, value) =>
        set((state) => ({ variableAxes: { ...state.variableAxes, [tag]: value } })),
      resetVariableAxes: (font) => {
        const defaults: Record<string, number> = {};
        if (font.axes) {
          try {
            const parsed = JSON.parse(font.axes) as Array<{ tag: string; default: number }>;
            for (const a of parsed) defaults[a.tag] = a.default;
          } catch {
            // ignore
          }
        }
        set({ variableAxes: defaults });
      },

      toggleActivation: async (fontId) => {
        const isCurrentlyActive = get().activatedFonts.includes(fontId);
        try {
          if (isCurrentlyActive) {
            const targetFont =
              get().fonts.find((f) => f.id === fontId) ??
              (get().selectedFont?.id === fontId ? get().selectedFont : null);
            await api.activation.deactivateFont(fontId);
            set((state) => ({
              activatedFonts: state.activatedFonts.filter((id) => id !== fontId),
            }));
            if (targetFont?.is_google_font === 1) {
              await Promise.all([
                get().refreshSidebarData(),
                get().loadFonts(),
                get().loadGoogleFonts(false),
              ]);
              if (
                !get().settings.keepGoogleFontsCachedAfterDeactivate &&
                get().selectedFont?.id === fontId
              ) {
                const gFam = targetFont.google_family || targetFont.family;
                const remaining = await api.fonts.getFamily(targetFont.family);
                if (remaining.length > 0) {
                  await get().selectFont(remaining[0]);
                } else {
                  const catalogItem = get().googleFonts.find((g) => g.family === gFam) ?? null;
                  set({
                    selectedFont: null,
                    selectedFamilyFonts: [],
                    selectedGoogleFont: catalogItem,
                    detailOpen: Boolean(catalogItem && get().detailOpen),
                  });
                }
              }
            }
            get().showToast('info', 'Font deactivated');
          } else {
            const res = await api.activation.activateFont(fontId);
            if (res.alreadyInstalledInWindows) {
              get().showToast('warning', res.message || 'Already installed on system');
              await get().loadFonts();
              return;
            }
            if (res.success) {
              set((state) => ({
                activatedFonts: Array.from(new Set([...state.activatedFonts, fontId])),
              }));
              get().showToast('success', 'Font activated for system session');
            } else {
              get().showToast('error', res.message || 'Could not activate font');
            }
          }
          if (get().sidebarSection === 'activated') {
            await get().loadFonts();
          }
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Activation error');
        }
      },

      activateFamily: async (family, active) => {
        await runBatchActivation(
          get,
          set,
          active ? 'activate' : 'deactivate',
          family,
          () => api.activation.activateFamily(family, active),
          (res) => formatBatchActivationToast(`"${family}"`, active, res)
        );
      },

      activateCollection: async (collectionId, active) => {
        const colName = get().collections.find((c) => c.id === collectionId)?.name || 'collection';
        await runBatchActivation(
          get,
          set,
          active ? 'activate' : 'deactivate',
          colName,
          () => api.activation.activateCollection(collectionId, active),
          (res) => formatBatchActivationToast('collection', active, res)
        );
      },

      activateFolder: async (folderId, active) => {
        const folderPath = get().folders.find((f) => f.id === folderId)?.path;
        const folderName = folderPath?.split(/[\\/]/).filter(Boolean).pop() || 'folder';
        await runBatchActivation(
          get,
          set,
          active ? 'activate' : 'deactivate',
          folderName,
          () => api.activation.activateFolder(folderId, active),
          (res) => formatBatchActivationToast('folder', active, res)
        );
      },

      deactivateAllFonts: async () => {
        if (get().activatedFonts.length === 0) {
          get().showToast('info', 'No active fonts to deactivate');
          return;
        }
        await runBatchActivation(
          get,
          set,
          'deactivate',
          'all active fonts',
          () => api.activation.deactivateAll(),
          (res) => ({
            type: 'info',
            message: `Deactivated ${res.deactivated} active font(s)`,
          })
        );
      },

      cancelActivation: async () => {
        const cur = get().activationProgress;
        if (!cur || cur.cancelling) return;
        set({ activationProgress: { ...cur, cancelling: true } });
        try {
          await api.activation.cancel();
        } catch (err) {
          get().showToast(
            'error',
            err instanceof Error ? err.message : 'Failed to cancel activation'
          );
        }
      },

      toggleFavorite: async (fontId) => {
        const isFav = get().favoriteFonts.includes(fontId);
        try {
          await api.fonts.toggleFavorite(fontId, !isFav);
          const favoriteGoogleFamilies = await api.googleFonts.listFavorites();
          set((state) => ({
            favoriteGoogleFamilies,
            favoriteFonts: isFav
              ? state.favoriteFonts.filter((id) => id !== fontId)
              : [...state.favoriteFonts, fontId],
          }));
          if (get().sidebarSection === 'favorites') {
            await get().loadFonts();
          }
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Favorite toggle failed');
        }
      },

      togglePin: (fontId) =>
        set((state) => ({
          pinnedFonts: state.pinnedFonts.includes(fontId)
            ? state.pinnedFonts.filter((id) => id !== fontId)
            : [...state.pinnedFonts, fontId],
        })),

      addCompareFont: (fontId) =>
        set((state) => ({
          pinnedFonts: state.pinnedFonts.includes(fontId)
            ? state.pinnedFonts
            : [...state.pinnedFonts, fontId],
        })),

      togglePinGoogle: (family) =>
        set((state) => ({
          pinnedGoogleFonts: state.pinnedGoogleFonts.includes(family)
            ? state.pinnedGoogleFonts.filter((f) => f !== family)
            : [...state.pinnedGoogleFonts, family],
        })),

      addCompareGoogleFont: (family) =>
        set((state) => ({
          pinnedGoogleFonts: state.pinnedGoogleFonts.includes(family)
            ? state.pinnedGoogleFonts
            : [...state.pinnedGoogleFonts, family],
        })),

      addCompareSelection: (fontIds, googleFamilies) =>
        set((state) => {
          const nextFonts = [...state.pinnedFonts];
          for (const id of fontIds) {
            if (!nextFonts.includes(id)) nextFonts.push(id);
          }
          const nextGoogle = [...state.pinnedGoogleFonts];
          for (const fam of googleFamilies) {
            if (!nextGoogle.includes(fam)) nextGoogle.push(fam);
          }
          return { pinnedFonts: nextFonts, pinnedGoogleFonts: nextGoogle };
        }),

      clearPinned: () => set({ pinnedFonts: [], pinnedGoogleFonts: [] }),

      deleteFont: async (fontId) => {
        try {
          await api.fonts.deleteFromLibrary(fontId);
          set((state) => ({
            fonts: state.fonts.filter((f) => f.id !== fontId),
            activatedFonts: state.activatedFonts.filter((id) => id !== fontId),
            favoriteFonts: state.favoriteFonts.filter((id) => id !== fontId),
            pinnedFonts: state.pinnedFonts.filter((id) => id !== fontId),
            selectedFont: state.selectedFont?.id === fontId ? null : state.selectedFont,
            previewOpen: state.selectedFont?.id === fontId ? false : state.previewOpen,
            detailOpen: state.selectedFont?.id === fontId ? false : state.detailOpen,
            previewSource: state.selectedFont?.id === fontId ? 'footer' : state.previewSource,
            previewTargetGoogleVariant:
              state.selectedFont?.id === fontId ? null : state.previewTargetGoogleVariant,
          }));
          const facets = normalizeFacets(await api.fonts.facets());
          set({ facets });
          get().showToast('info', 'Removed font from library (original file kept untouched)');
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Failed to remove font');
        }
      },

      addFolderByPath: async (folderPath, isSystem = false) => {
        try {
          const added = await api.folders.add(folderPath, isSystem);
          await get().rescanFolder(added);
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Could not add folder');
        }
      },

      pickAndAddFolder: async () => {
        const picked = await api.folders.pick();
        if (picked.canceled || !picked.path) return;
        await get().addFolderByPath(picked.path, false);
      },

      addWindowsSystemFonts: async () => {
        try {
          const folder = await api.folders.addSystemFonts();
          await get().rescanFolder(folder);
        } catch (err) {
          get().showToast(
            'error',
            err instanceof Error ? err.message : 'Could not index System Fonts'
          );
        }
      },

      rescanFolder: async (folder) => {
        set({
          scanProgress: { folderId: folder.id, scanned: 0, total: 0, imported: 0, done: false },
        });
        try {
          const res = await api.folders.scan(folder.id, folder.path);
          await get().refreshSidebarData();
          await get().loadFonts();
          get().showToast('success', `Indexed ${res.total} font file(s) from ${folder.path}`);
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Folder scan failed');
        } finally {
          set({ scanProgress: null });
        }
      },

      removeFolder: async (folderId) => {
        try {
          const res = await api.folders.remove(folderId);
          if (!res.success) {
            await get().refreshSidebarData();
            get().showToast('info', 'Folder removal cancelled');
            return;
          }
          if (get().filters.folderId === folderId) {
            set((state) => ({ filters: { ...state.filters, folderId: null } }));
          }
          await get().refreshSidebarData();
          await get().loadFonts();
          get().showToast('info', 'Removed folder from Fontastic library');
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Failed to remove folder');
        }
      },

      createCollection: async (name, parentId = null) => {
        try {
          await api.collections.create(name, parentId);
          const collections = await api.collections.list();
          set({ collections });
        } catch (err) {
          get().showToast(
            'error',
            err instanceof Error ? err.message : 'Failed to create collection'
          );
        }
      },

      updateCollection: async (id, name, parentId) => {
        try {
          await api.collections.update(id, name, parentId);
          const collections = await api.collections.list();
          set({ collections });
        } catch (err) {
          get().showToast(
            'error',
            err instanceof Error ? err.message : 'Failed to update collection'
          );
        }
      },

      removeCollection: async (id) => {
        try {
          await api.collections.remove(id);
          const collections = await api.collections.list();
          set({ collections });
          if (get().filters.collectionId === id) {
            await get().setFilters({ collectionId: null });
          }
        } catch (err) {
          get().showToast(
            'error',
            err instanceof Error ? err.message : 'Failed to remove collection'
          );
        }
      },

      addFontToCollection: async (collectionId, fontId) => {
        try {
          await api.collections.addFont(collectionId, fontId);
          const collections = await api.collections.list();
          set({ collections });
          get().showToast('success', 'Added font to collection');
        } catch (err) {
          get().showToast(
            'error',
            err instanceof Error ? err.message : 'Failed to add font to collection'
          );
        }
      },

      removeFontFromCollection: async (collectionId, fontId) => {
        try {
          await api.collections.removeFont(collectionId, fontId);
          const collections = await api.collections.list();
          set({ collections });
          if (get().filters.collectionId === collectionId) {
            await get().loadFonts();
          }
        } catch (err) {
          get().showToast(
            'error',
            err instanceof Error ? err.message : 'Failed to remove font from collection'
          );
        }
      },

      createTag: async (name, color = 'neutral') => {
        try {
          await api.tags.create(name, color);
          const tags = await api.tags.list();
          set({ tags });
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Failed to create tag');
        }
      },

      updateTag: async (id, name, color) => {
        try {
          await api.tags.update(id, name, color);
          const tags = await api.tags.list();
          set({ tags });
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Failed to update tag');
        }
      },

      removeTag: async (id) => {
        try {
          await api.tags.remove(id);
          const tags = await api.tags.list();
          set({ tags });
          if (get().filters.tagId === id) {
            await get().setFilters({ tagId: null });
          }
          if (get().selectedFont) {
            const selectedFontTags = await api.fonts.getTags(get().selectedFont!.id);
            set({ selectedFontTags });
          }
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Failed to delete tag');
        }
      },

      addTagToFont: async (fontId, tagId) => {
        try {
          await api.tags.addToFont(fontId, tagId);
          if (get().selectedFont?.id === fontId) {
            const selectedFontTags = await api.fonts.getTags(fontId);
            set({ selectedFontTags });
          }
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Failed to tag font');
        }
      },

      removeTagFromFont: async (fontId, tagId) => {
        try {
          await api.tags.removeFromFont(fontId, tagId);
          if (get().selectedFont?.id === fontId) {
            const selectedFontTags = await api.fonts.getTags(fontId);
            set({ selectedFontTags });
          }
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Failed to untag font');
        }
      },

      loadGoogleFonts: async (refresh = false) => {
        set({ googleFontsLoading: true });
        try {
          const res = await api.googleFonts.list(refresh);
          set({
            googleFonts: res.fonts,
            googleFontsOffline: res.offline,
            googleFontsLoading: false,
          });
        } catch (err) {
          set({ googleFontsLoading: false });
          get().showToast(
            'error',
            err instanceof Error ? err.message : 'Failed to load Google Fonts'
          );
        }
      },

      activateGoogleFont: async (family) => {
        if (get().activationProgress) {
          get().showToast('info', 'Another activation operation is already in progress');
          return;
        }
        set({ downloadingGoogleFamily: family });
        try {
          const res = await api.googleFonts.download(family);
          if (!res.success) {
            get().showToast('error', res.error || `Could not activate "${family}"`);
            return;
          }
          const actRes = await api.activation.activateFamily(family, true);
          if (actRes.activated === 0 && !get().settings.keepGoogleFontsCachedAfterDeactivate) {
            await api.googleFonts.removeCache(family);
          }
          await Promise.all([
            get().loadGoogleFonts(false),
            get().refreshSidebarData(),
            get().loadFonts(),
          ]);
          if (
            actRes.activated > 0 &&
            get().selectedGoogleFont?.family === family &&
            res.fonts.length > 0
          ) {
            const regular =
              res.fonts.find((f) => (f.weight || 400) === 400 && f.italic === 0) ?? res.fonts[0];
            await get().selectFont(regular);
          }
          if (actRes.activated > 0) {
            get().showToast('success', `Activated "${family}" (${actRes.activated} styles)`);
          } else if (actRes.skippedWindowsInstalled > 0) {
            get().showToast('warning', `"${family}" is already installed on your system`);
          } else {
            get().showToast('error', `Could not activate "${family}"`);
          }
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Activation failed');
        } finally {
          set({ downloadingGoogleFamily: null });
        }
      },

      deactivateGoogleFont: async (family) => {
        set({ downloadingGoogleFamily: family });
        try {
          const keepCache = get().settings.keepGoogleFontsCachedAfterDeactivate;
          if (keepCache) {
            await api.activation.activateFamily(family, false);
          } else {
            await api.googleFonts.removeCache(family);
          }
          await Promise.all([
            get().loadGoogleFonts(false),
            get().refreshSidebarData(),
            get().loadFonts(),
          ]);
          const curFont = get().selectedFont;
          if (curFont && (curFont.google_family === family || curFont.family === family)) {
            const catalogItem = get().googleFonts.find((g) => g.family === family) ?? null;
            set({
              selectedFont: null,
              selectedFamilyFonts: [],
              selectedGoogleFont: catalogItem,
              detailOpen: Boolean(catalogItem && get().detailOpen),
              settingsOpen: false,
              previewOpen: false,
              previewSource: 'footer',
              previewTargetGoogleVariant: null,
              detailTab: 'variants',
            });
          }
          get().showToast(
            'info',
            keepCache ? `Deactivated "${family}"` : `Deactivated and uninstalled "${family}"`
          );
        } catch (err) {
          get().showToast(
            'error',
            err instanceof Error ? err.message : `Could not deactivate "${family}"`
          );
        } finally {
          set({ downloadingGoogleFamily: null });
        }
      },

      toggleGoogleFavorite: async (item) => {
        const isFav = get().favoriteGoogleFamilies.includes(item.family) || item.isFavorite;
        const nextFav = !isFav;
        try {
          await api.googleFonts.toggleFavorite(item.family, nextFav);
          const [favoriteGoogleFamilies, favoriteItems] = await Promise.all([
            api.googleFonts.listFavorites(),
            api.fonts.listFavorites(),
          ]);
          set((state) => ({
            favoriteGoogleFamilies,
            favoriteFonts: favoriteItems.map((f) => f.id),
            googleFonts: state.googleFonts.map((g) =>
              g.family === item.family ? { ...g, isFavorite: nextFav } : g
            ),
            selectedGoogleFont:
              state.selectedGoogleFont?.family === item.family
                ? { ...state.selectedGoogleFont, isFavorite: nextFav }
                : state.selectedGoogleFont,
          }));
          if (get().sidebarSection === 'favorites') {
            await get().loadFonts();
          }
          get().showToast(
            nextFav ? 'success' : 'info',
            nextFav
              ? `Added "${item.family}" to Favorites`
              : `Removed "${item.family}" from Favorites`
          );
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Favorite toggle failed');
        }
      },

      setScanProgress: (scanProgress) => set({ scanProgress }),
      setActivationProgress: (activationProgress) => set({ activationProgress }),
      setUpdateStatus: (updateStatus) => set({ updateStatus }),

      loadFonts: async () => {
        set({ isLoading: true, error: null });
        try {
          const [fonts, facets] = await Promise.all([
            api.fonts.list(get().filters),
            api.fonts.facets(),
          ]);
          set({ fonts, facets: normalizeFacets(facets), isLoading: false });
        } catch (err) {
          set({
            error: err instanceof Error ? err.message : 'Failed to load fonts',
            isLoading: false,
          });
        }
      },

      refreshSidebarData: async () => {
        const [
          folders,
          collections,
          tags,
          fontLicenses,
          activated,
          favorites,
          favoriteGoogleFamilies,
          facets,
        ] = await Promise.all([
          api.folders.list(),
          api.collections.list(),
          api.tags.list(),
          api.licenses.list(),
          api.activation.listActivated(),
          api.fonts.listFavorites(),
          api.googleFonts.listFavorites(),
          api.fonts.facets(),
        ]);
        set({
          folders,
          collections,
          tags,
          fontLicenses,
          activatedFonts: activated.map((f) => f.id),
          favoriteFonts: favorites.map((f) => f.id),
          favoriteGoogleFamilies,
          facets: normalizeFacets(facets),
        });
      },

      loadData: async () => {
        set({ isLoading: true, error: null });
        try {
          const settings = await api.settings.getAll();
          set({ settings, theme: settings.theme });
          await get().refreshSidebarData();
          await get().loadFonts();
          if (!settings.onboardingCompleted) {
            set({ activeModal: 'onboarding' });
          }
        } catch (err) {
          set({
            error: err instanceof Error ? err.message : 'Failed to initialize library',
            isLoading: false,
          });
        }
      },
    }),
    {
      name: 'fontastic-ui-prefs',
      partialize: (state) => ({
        sampleText: state.sampleText,
        fontSize: state.fontSize,
        detailFontSize: state.detailFontSize,
        detailLineHeight: state.detailLineHeight,
        libraryViewMode: state.libraryViewMode,
        pinnedFonts: state.pinnedFonts,
        pinnedGoogleFonts: state.pinnedGoogleFonts,
        previewFontSize: state.previewFontSize,
        previewLineHeight: state.previewLineHeight,
        previewTopSpace: state.previewTopSpace,
        previewMaxWidth: state.previewMaxWidth,
        previewAlign: state.previewAlign,
        previewTextColorId: state.previewTextColorId,
        previewBgColorId: state.previewBgColorId,
        previewBlocks: state.previewBlocks,
      }),
      merge: (persisted, current) => {
        const raw = (persisted as Partial<FontStoreState> | undefined) ?? {};
        const candidateBlocks = raw.previewBlocks;
        const hasValidBlocks =
          Array.isArray(candidateBlocks) &&
          candidateBlocks.length > 0 &&
          candidateBlocks.every(
            (b) =>
              b &&
              typeof b.id === 'string' &&
              (b.role === 'title' ||
                b.role === 'heading' ||
                b.role === 'subheading' ||
                b.role === 'paragraph') &&
              typeof b.text === 'string' &&
              typeof b.spaceAfter === 'number'
          );
        const mergedBlocks: PreviewBlock[] = hasValidBlocks
          ? (candidateBlocks as PreviewBlock[])
          : DEFAULT_PREVIEW_BLOCKS;
        return {
          ...current,
          ...raw,
          libraryViewMode:
            raw.libraryViewMode === 'grid' || raw.libraryViewMode === 'list'
              ? raw.libraryViewMode
              : current.libraryViewMode,
          previewTopSpace:
            typeof raw.previewTopSpace === 'number' ? raw.previewTopSpace : current.previewTopSpace,
          previewBlocks: mergedBlocks,
        };
      },
    }
  )
);
