import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AppSettings,
  Collection,
  DuplicateGroup,
  FontFilterFacets,
  FontFilters,
  FontItem,
  GoogleFontItem,
  ScanProgressEvent,
  SourceFolder,
  Tag,
  UpdateStatusEvent,
} from '@shared/types';
import { api } from '@/lib/api';

export type SidebarSection =
  'all' | 'favorites' | 'activated' | 'google' | 'duplicates' | 'corrupt';
export type ActiveModal = null | 'settings' | 'onboarding' | 'help' | 'compare';

export interface ToastMessage {
  id: number;
  type: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

const defaultFilters: FontFilters = {
  search: '',
  style: '',
  weight: null,
  width: null,
  italic: null,
  variable: null,
  language: '',
  foundry: '',
  collectionId: null,
  tagId: null,
  folderId: null,
  favoritesOnly: false,
  activatedOnly: false,
  duplicatesOnly: false,
};

const defaultFacets: FontFilterFacets = {
  styles: [],
  weights: [],
  widths: [],
  foundries: [],
  languages: [],
  totalCount: 0,
  corruptCount: 0,
  duplicateCount: 0,
};

interface FontStoreState {
  fonts: FontItem[];
  corruptFonts: FontItem[];
  duplicateGroups: DuplicateGroup[];
  facets: FontFilterFacets;
  selectedFont: FontItem | null;
  selectedFamilyFonts: FontItem[];
  selectedFontTags: Tag[];
  viewMode: 'grid' | 'list';
  sampleText: string;
  fontSize: number;
  theme: 'light' | 'dark' | 'system';
  activatedFonts: number[];
  favoriteFonts: number[];
  pinnedFonts: number[];
  collections: Collection[];
  tags: Tag[];
  folders: SourceFolder[];
  filters: FontFilters;
  sidebarSection: SidebarSection;
  showFilterBar: boolean;
  previewText: string;
  previewFontSize: number;
  previewLineHeight: number;
  previewAlign: 'left' | 'center' | 'right' | 'justify';
  previewTextColor: string;
  previewBgColor: string;
  featureSettings: string;
  variableAxes: Record<string, number>;
  settings: AppSettings;
  googleFonts: GoogleFontItem[];
  googleFontsOffline: boolean;
  googleFontsLoading: boolean;
  downloadingGoogleFamily: string | null;
  scanProgress: ScanProgressEvent | null;
  updateStatus: UpdateStatusEvent | null;
  activeModal: ActiveModal;
  toast: ToastMessage | null;
  isLoading: boolean;
  error: string | null;

  showToast: (type: ToastMessage['type'], message: string) => void;
  clearToast: () => void;
  setActiveModal: (modal: ActiveModal) => void;
  setShowFilterBar: (show: boolean) => void;
  setViewMode: (mode: 'grid' | 'list') => void;
  setSampleText: (text: string) => void;
  setFontSize: (size: number) => void;
  setTheme: (theme: 'light' | 'dark' | 'system') => Promise<void>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;

  selectFont: (font: FontItem | null) => Promise<void>;
  setSidebarSection: (section: SidebarSection) => Promise<void>;
  setFilters: (partial: Partial<FontFilters>) => Promise<void>;
  resetFilters: () => Promise<void>;

  setPreviewText: (text: string) => void;
  setPreviewFontSize: (size: number) => void;
  setPreviewLineHeight: (height: number) => void;
  setPreviewAlign: (align: 'left' | 'center' | 'right' | 'justify') => void;
  setPreviewTextColor: (color: string) => void;
  setPreviewBgColor: (color: string) => void;
  setFeatureSettings: (settings: string) => void;
  setVariableAxis: (tag: string, value: number) => void;
  resetVariableAxes: (font: FontItem) => void;

  toggleActivation: (fontId: number) => Promise<void>;
  activateFamily: (family: string, active: boolean) => Promise<void>;
  activateCollection: (collectionId: number, active: boolean) => Promise<void>;
  activateFolder: (folderId: number, active: boolean) => Promise<void>;
  deactivateAllFonts: () => Promise<void>;
  toggleFavorite: (fontId: number) => Promise<void>;
  togglePin: (fontId: number) => void;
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
  downloadGoogleFont: (family: string) => Promise<void>;
  removeGoogleFontCache: (family: string) => Promise<void>;

  setScanProgress: (ev: ScanProgressEvent | null) => void;
  setUpdateStatus: (ev: UpdateStatusEvent | null) => void;
  loadFonts: () => Promise<void>;
  refreshSidebarData: () => Promise<void>;
  loadData: () => Promise<void>;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useFontStore = create<FontStoreState>()(
  persist(
    (set, get) => ({
      fonts: [],
      corruptFonts: [],
      duplicateGroups: [],
      facets: defaultFacets,
      selectedFont: null,
      selectedFamilyFonts: [],
      selectedFontTags: [],
      viewMode: 'grid',
      sampleText: 'The quick brown fox jumps over the lazy dog 0123456789',
      fontSize: 32,
      theme: 'system',
      activatedFonts: [],
      favoriteFonts: [],
      pinnedFonts: [],
      collections: [],
      tags: [],
      folders: [],
      filters: defaultFilters,
      sidebarSection: 'all',
      showFilterBar: false,
      previewText:
        'Sphinx of black quartz, judge my vow.\nABCDEFGHIJKLMNOPQRSTUVWXYZ\nabcdefghijklmnopqrstuvwxyz\n0123456789 !?&%$@',
      previewFontSize: 36,
      previewLineHeight: 1.4,
      previewAlign: 'left',
      previewTextColor: '#111827',
      previewBgColor: '#ffffff',
      featureSettings: '',
      variableAxes: {},
      settings: {
        theme: 'system',
        reactivateOnLaunch: true,
        deactivateOnQuit: false,
        onboardingCompleted: false,
        checkUpdatesOnStartup: false,
      },
      googleFonts: [],
      googleFontsOffline: false,
      googleFontsLoading: false,
      downloadingGoogleFamily: null,
      scanProgress: null,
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
      setShowFilterBar: (showFilterBar) => set({ showFilterBar }),
      setViewMode: (viewMode) => set({ viewMode }),
      setSampleText: (sampleText) => set({ sampleText }),
      setFontSize: (fontSize) => set({ fontSize }),

      setTheme: async (theme) => {
        const isDarkTheme =
          theme === 'dark' ||
          (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
        set((state) => ({
          theme,
          previewTextColor:
            isDarkTheme && state.previewTextColor === '#111827'
              ? '#f8fafc'
              : !isDarkTheme && state.previewTextColor === '#f8fafc'
                ? '#111827'
                : state.previewTextColor,
          previewBgColor:
            isDarkTheme && state.previewBgColor === '#ffffff'
              ? '#0f172a'
              : !isDarkTheme && state.previewBgColor === '#0f172a'
                ? '#ffffff'
                : state.previewBgColor,
        }));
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

        set({ selectedFont: font, variableAxes: initialAxes });
        try {
          const [familyFonts, fontTags] = await Promise.all([
            api.fonts.getFamily(font.family),
            api.fonts.getTags(font.id),
          ]);
          set({ selectedFamilyFonts: familyFonts, selectedFontTags: fontTags });
        } catch {
          set({ selectedFamilyFonts: [font], selectedFontTags: [] });
        }
      },

      setSidebarSection: async (section) => {
        const nextFilters: FontFilters = {
          ...get().filters,
          favoritesOnly: section === 'favorites',
          activatedOnly: section === 'activated',
          duplicatesOnly: section === 'duplicates',
          collectionId: section === 'all' ? null : get().filters.collectionId,
          folderId: section === 'all' ? null : get().filters.folderId,
          tagId: section === 'all' ? null : get().filters.tagId,
        };
        if (section === 'all') {
          nextFilters.collectionId = null;
          nextFilters.folderId = null;
          nextFilters.tagId = null;
        }
        set({ sidebarSection: section, filters: nextFilters });

        if (section === 'google') {
          if (get().googleFonts.length === 0) {
            await get().loadGoogleFonts();
          }
          return;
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

      setFilters: async (partial) => {
        const nextFilters = { ...get().filters, ...partial };
        set({ filters: nextFilters });
        if (get().sidebarSection === 'google' || get().sidebarSection === 'corrupt') {
          set({ sidebarSection: 'all' });
        }
        await get().loadFonts();
      },

      resetFilters: async () => {
        set({ filters: defaultFilters, sidebarSection: 'all' });
        await get().loadFonts();
      },

      setPreviewText: (previewText) => set({ previewText }),
      setPreviewFontSize: (previewFontSize) => set({ previewFontSize }),
      setPreviewLineHeight: (previewLineHeight) => set({ previewLineHeight }),
      setPreviewAlign: (previewAlign) => set({ previewAlign }),
      setPreviewTextColor: (previewTextColor) => set({ previewTextColor }),
      setPreviewBgColor: (previewBgColor) => set({ previewBgColor }),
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
            await api.activation.deactivateFont(fontId);
            set((state) => ({
              activatedFonts: state.activatedFonts.filter((id) => id !== fontId),
            }));
            get().showToast('info', 'Font deactivated');
          } else {
            const res = await api.activation.activateFont(fontId);
            if (res.alreadyInstalledInWindows) {
              get().showToast('warning', res.message || 'Already installed in Windows');
              await get().loadFonts();
              return;
            }
            if (res.success) {
              set((state) => ({
                activatedFonts: Array.from(new Set([...state.activatedFonts, fontId])),
              }));
              get().showToast('success', 'Font activated for Windows session');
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
        try {
          const res = await api.activation.activateFamily(family, active);
          const activated = await api.activation.listActivated();
          set({ activatedFonts: activated.map((f) => f.id) });
          if (active) {
            get().showToast(
              res.skippedWindowsInstalled > 0 ? 'warning' : 'success',
              `Activated ${res.activated} font(s) in "${family}"` +
                (res.skippedWindowsInstalled > 0
                  ? ` (${res.skippedWindowsInstalled} already installed in Windows)`
                  : '')
            );
          } else {
            get().showToast('info', `Deactivated ${res.deactivated} font(s) in "${family}"`);
          }
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Family activation failed');
        }
      },

      activateCollection: async (collectionId, active) => {
        try {
          const res = await api.activation.activateCollection(collectionId, active);
          const activated = await api.activation.listActivated();
          set({ activatedFonts: activated.map((f) => f.id) });
          get().showToast(
            active ? 'success' : 'info',
            active
              ? `Activated ${res.activated} font(s) in collection`
              : `Deactivated ${res.deactivated} font(s) in collection`
          );
        } catch (err) {
          get().showToast(
            'error',
            err instanceof Error ? err.message : 'Collection activation failed'
          );
        }
      },

      activateFolder: async (folderId, active) => {
        try {
          const res = await api.activation.activateFolder(folderId, active);
          const activated = await api.activation.listActivated();
          set({ activatedFonts: activated.map((f) => f.id) });
          get().showToast(
            active ? 'success' : 'info',
            active
              ? `Activated ${res.activated} font(s) in folder`
              : `Deactivated ${res.deactivated} font(s) in folder`
          );
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Folder activation failed');
        }
      },

      deactivateAllFonts: async () => {
        const res = await api.activation.deactivateAll();
        set({ activatedFonts: [] });
        get().showToast('info', `Deactivated ${res.deactivated} active font(s)`);
        if (get().sidebarSection === 'activated') {
          await get().loadFonts();
        }
      },

      toggleFavorite: async (fontId) => {
        const isFav = get().favoriteFonts.includes(fontId);
        try {
          await api.fonts.toggleFavorite(fontId, !isFav);
          set((state) => ({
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

      clearPinned: () => set({ pinnedFonts: [] }),

      deleteFont: async (fontId) => {
        try {
          await api.fonts.deleteFromLibrary(fontId);
          set((state) => ({
            fonts: state.fonts.filter((f) => f.id !== fontId),
            activatedFonts: state.activatedFonts.filter((id) => id !== fontId),
            favoriteFonts: state.favoriteFonts.filter((id) => id !== fontId),
            pinnedFonts: state.pinnedFonts.filter((id) => id !== fontId),
            selectedFont: state.selectedFont?.id === fontId ? null : state.selectedFont,
          }));
          const facets = await api.fonts.facets();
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
            err instanceof Error ? err.message : 'Could not index Windows Fonts'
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
          await api.folders.remove(folderId);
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

      createTag: async (name, color = '#6366f1') => {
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

      downloadGoogleFont: async (family) => {
        set({ downloadingGoogleFamily: family });
        try {
          const res = await api.googleFonts.download(family);
          if (!res.success) {
            get().showToast('error', res.error || `Could not download ${family}`);
            return;
          }
          await get().loadGoogleFonts(false);
          await get().refreshSidebarData();
          await get().loadFonts();
          get().showToast(
            'success',
            `Downloaded and cached "${family}" (${res.fonts.length} styles)`
          );
        } catch (err) {
          get().showToast('error', err instanceof Error ? err.message : 'Download failed');
        } finally {
          set({ downloadingGoogleFamily: null });
        }
      },

      removeGoogleFontCache: async (family) => {
        await api.googleFonts.removeCache(family);
        await get().loadGoogleFonts(false);
        await get().refreshSidebarData();
        await get().loadFonts();
        get().showToast('info', `Removed cached Google Font "${family}"`);
      },

      setScanProgress: (scanProgress) => set({ scanProgress }),
      setUpdateStatus: (updateStatus) => set({ updateStatus }),

      loadFonts: async () => {
        set({ isLoading: true, error: null });
        try {
          const [fonts, facets] = await Promise.all([
            api.fonts.list(get().filters),
            api.fonts.facets(),
          ]);
          set({ fonts, facets, isLoading: false });
        } catch (err) {
          set({
            error: err instanceof Error ? err.message : 'Failed to load fonts',
            isLoading: false,
          });
        }
      },

      refreshSidebarData: async () => {
        const [folders, collections, tags, activated, favorites, facets] = await Promise.all([
          api.folders.list(),
          api.collections.list(),
          api.tags.list(),
          api.activation.listActivated(),
          api.fonts.listFavorites(),
          api.fonts.facets(),
        ]);
        set({
          folders,
          collections,
          tags,
          activatedFonts: activated.map((f) => f.id),
          favoriteFonts: favorites.map((f) => f.id),
          facets,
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
        viewMode: state.viewMode,
        sampleText: state.sampleText,
        fontSize: state.fontSize,
        pinnedFonts: state.pinnedFonts,
        previewText: state.previewText,
        previewFontSize: state.previewFontSize,
        previewLineHeight: state.previewLineHeight,
        previewAlign: state.previewAlign,
        previewTextColor: state.previewTextColor,
        previewBgColor: state.previewBgColor,
      }),
    }
  )
);
