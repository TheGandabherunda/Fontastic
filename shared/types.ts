export interface VariableAxis {
  tag: string;
  name: string;
  min: number;
  max: number;
  default: number;
}

export interface SourceFolder {
  id: number;
  path: string;
  is_system: number;
  read_only: number;
  added_at: string;
  last_scanned_at: string | null;
}

export interface FontItem {
  id: number;
  source_folder_id: number;
  file_path: string;
  file_name: string;
  face_index: number;
  file_size: number;
  mtime: string;
  content_hash: string;
  family: string;
  subfamily: string;
  full_name: string | null;
  postscript_name: string | null;
  weight: number | null;
  width: number | null;
  italic: number;
  is_variable: number;
  axes: string | null;
  glyph_count: number | null;
  foundry: string | null;
  license: string | null;
  designer: string | null;
  copyright: string | null;
  version_str: string | null;
  features: string | null;
  languages: string | null;
  is_corrupt: number;
  error_message: string | null;
  is_google_font: number;
  google_family: string | null;
  installed_in_windows: number;
  category?: string | null;
  x_height_ratio?: number | null;
  cap_height_ratio?: number | null;
  contrast_level?: string | null;
}

export interface FontLicense {
  font_family: string;
  license_type: 'Open Source' | 'Commercial' | 'Trial' | 'Custom';
  seats_total: number | null;
  seats_used: number | null;
  expires_at: string | null;
  vendor: string | null;
  notes: string | null;
  updated_at?: string;
}

export interface LibraryBackupSummary {
  collectionsAdded: number;
  tagsAdded: number;
  linksRestored: number;
  licensesRestored: number;
  googleFavoritesRestored: number;
}

export interface Collection {
  id: number;
  name: string;
  parent_id: number | null;
  font_count?: number;
}

export interface Tag {
  id: number;
  name: string;
  color: string | null;
}

export interface FontFilters {
  search: string;
  category: string;
  style: string;
  weight: number | null;
  width: number | null;
  italic: boolean | null;
  variable: boolean | null;
  language: string;
  foundry: string;
  collectionId: number | null;
  tagId: number | null;
  tagIds?: number[];
  tagMatchMode?: 'any' | 'all';
  folderId: number | null;
  xHeight?: 'low' | 'medium' | 'tall' | '';
  capHeight?: 'short' | 'standard' | 'tall' | '';
  contrast?: 'monoline' | 'low' | 'medium' | 'high' | '';
  licenseFilter?: 'managed' | 'expiring' | 'over-limit' | '';
  favoritesOnly?: boolean;
  activatedOnly?: boolean;
  duplicatesOnly?: boolean;
  limit?: number;
  offset?: number;
}

export interface FontFilterFacets {
  categories: string[];
  styles: string[];
  weights: number[];
  widths: number[];
  foundries: string[];
  languages: string[];
  contrastLevels?: string[];
  totalCount: number;
  corruptCount: number;
  duplicateCount: number;
}

export interface ActivatedFont extends FontItem {
  activated_at: string;
}

export interface ActivationResult {
  success: boolean;
  cachePath?: string;
  alreadyInstalledInWindows?: boolean;
  message?: string;
}

export interface BatchActivationResult {
  activated: number;
  deactivated: number;
  skippedWindowsInstalled: number;
  failed: number;
  total: number;
  processed: number;
  cancelled: boolean;
}

export interface ActivationProgressEvent {
  jobId: string;
  mode: 'activate' | 'deactivate';
  label: string;
  processed: number;
  total: number;
  activated: number;
  deactivated: number;
  skippedWindowsInstalled: number;
  failed: number;
  cancelling: boolean;
  cancelled: boolean;
  done: boolean;
}

export interface GlyphBBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  unitsPerEm: number;
}

export interface GlyphInfo {
  codePoint: number;
  char: string;
  hex: string;
  category: string;
  glyphId?: number;
  name?: string | null;
  isUnencoded?: boolean;
  svgPath?: string | null;
  bbox?: GlyphBBox | null;
}

export interface GlyphPage {
  total: number;
  glyphs: GlyphInfo[];
}

export interface DuplicateGroup {
  content_hash: string;
  count: number;
  fonts: FontItem[];
}

export interface ScanProgressEvent {
  folderId: number;
  scanned: number;
  total: number;
  imported: number;
  done: boolean;
  error?: string;
}

export interface WatchEvent {
  type: 'add' | 'change' | 'remove' | 'error';
  folderId: number;
  filePath?: string;
  message?: string;
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  reactivateOnLaunch: boolean;
  loadActiveFontsOnSystemStartup: boolean;
  deactivateOnQuit: boolean;
  onboardingCompleted: boolean;
  checkUpdatesOnStartup: boolean;
  showVariantsSeparately: boolean;
  keepGoogleFontsCachedAfterDeactivate: boolean;
  minimizeToTray: boolean;
  syncFilePath: string;
  autoSyncCollections: boolean;
}

export interface DiagnosticsInfo {
  appVersion: string;
  electronVersion: string;
  nodeVersion: string;
  osVersion: string;
  arch: string;
  folderCount: number;
  totalFonts: number;
  activatedCount: number;
  favoriteCount: number;
  corruptCount: number;
  logsDir: string;
  recentErrors: string[];
}

export interface GoogleFontItem {
  family: string;
  category: string;
  subsets: string[];
  variants: string[];
  axes: Array<{ tag: string; min: number; max: number }>;
  designer: string;
  license: string;
  popularity: number;
  isActive: boolean;
  activeFontIds: number[];
  isFavorite: boolean;
}

export interface UpdateStatusEvent {
  status: 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error';
  version?: string;
  progress?: number;
  message?: string;
}

export interface FontasticAPI {
  app: {
    getVersion: () => Promise<{ app: string; electron: string; node: string; chrome: string }>;
    ping: () => Promise<string>;
    openLogsFolder: () => Promise<{ success: boolean; path: string }>;
    getDiagnostics: () => Promise<DiagnosticsInfo>;
    copyDiagnostics: () => Promise<{ success: boolean; text: string }>;
    reportIssue: () => Promise<{ success: boolean; url: string }>;
    openExternal: (url: string) => Promise<boolean>;
    checkForUpdates: () => Promise<UpdateStatusEvent>;
    downloadUpdate: () => Promise<UpdateStatusEvent>;
    installUpdate: () => Promise<boolean>;
    isDevToolsEnabled: () => Promise<boolean>;
    toggleDevTools: () => Promise<boolean>;
  };
  window: {
    minimize: () => Promise<void>;
    maximizeToggle: () => Promise<boolean>;
    close: () => Promise<void>;
    isMaximized: () => Promise<boolean>;
  };
  settings: {
    getAll: () => Promise<AppSettings>;
    update: (partial: Partial<AppSettings>) => Promise<AppSettings>;
  };
  folders: {
    list: () => Promise<SourceFolder[]>;
    pick: () => Promise<{ canceled: boolean; path?: string }>;
    add: (folderPath: string, isSystem?: boolean) => Promise<SourceFolder>;
    addSystemFonts: () => Promise<SourceFolder>;
    remove: (id: number) => Promise<{ success: boolean }>;
    scan: (folderId: number, folderPath: string) => Promise<{ imported: number; total: number }>;
  };
  fonts: {
    list: (filters?: Partial<FontFilters>) => Promise<FontItem[]>;
    count: (filters?: Partial<FontFilters>) => Promise<number>;
    facets: () => Promise<FontFilterFacets>;
    getById: (id: number) => Promise<FontItem | null>;
    getFamily: (family: string) => Promise<FontItem[]>;
    getGlyphs: (
      filePath: string,
      faceIndex?: number,
      offset?: number,
      limit?: number,
      search?: string,
      includeUnencoded?: boolean
    ) => Promise<GlyphPage>;
    corrupt: () => Promise<FontItem[]>;
    duplicates: () => Promise<DuplicateGroup[]>;
    getTags: (fontId: number) => Promise<Tag[]>;
    listFavorites: () => Promise<FontItem[]>;
    toggleFavorite: (fontId: number, add: boolean) => Promise<{ success: boolean }>;
    deleteFromLibrary: (fontId: number) => Promise<{ success: boolean }>;
    checkWindowsInstalled: () => Promise<number>;
  };
  activation: {
    activateFont: (fontId: number) => Promise<ActivationResult>;
    deactivateFont: (fontId: number) => Promise<{ success: boolean }>;
    activateFamily: (family: string, active: boolean) => Promise<BatchActivationResult>;
    activateCollection: (collectionId: number, active: boolean) => Promise<BatchActivationResult>;
    activateFolder: (folderId: number, active: boolean) => Promise<BatchActivationResult>;
    deactivateAll: () => Promise<BatchActivationResult>;
    cancel: () => Promise<{ cancelling: boolean }>;
    listActivated: () => Promise<ActivatedFont[]>;
  };
  collections: {
    list: () => Promise<Collection[]>;
    create: (name: string, parentId?: number | null) => Promise<Collection>;
    update: (id: number, name?: string, parentId?: number | null) => Promise<{ success: boolean }>;
    remove: (id: number) => Promise<{ success: boolean }>;
    getFonts: (collectionId: number) => Promise<FontItem[]>;
    addFont: (collectionId: number, fontId: number) => Promise<{ success: boolean }>;
    removeFont: (collectionId: number, fontId: number) => Promise<{ success: boolean }>;
  };
  tags: {
    list: () => Promise<Tag[]>;
    create: (name: string, color?: string | null) => Promise<Tag>;
    update: (id: number, name?: string, color?: string | null) => Promise<{ success: boolean }>;
    remove: (id: number) => Promise<{ success: boolean }>;
    addToFont: (fontId: number, tagId: number) => Promise<{ success: boolean }>;
    removeFromFont: (fontId: number, tagId: number) => Promise<{ success: boolean }>;
  };
  googleFonts: {
    list: (refresh?: boolean) => Promise<{ fonts: GoogleFontItem[]; offline: boolean }>;
    download: (family: string) => Promise<{ success: boolean; fonts: FontItem[]; error?: string }>;
    removeCache: (family: string) => Promise<{ success: boolean }>;
    listFavorites: () => Promise<string[]>;
    toggleFavorite: (family: string, add: boolean) => Promise<{ success: boolean }>;
  };
  licenses: {
    list: () => Promise<FontLicense[]>;
    get: (fontFamily: string) => Promise<FontLicense | null>;
    upsert: (license: FontLicense) => Promise<FontLicense>;
    remove: (fontFamily: string) => Promise<{ success: boolean }>;
  };
  backup: {
    exportToFile: () => Promise<{ canceled: boolean; path?: string }>;
    importFromFile: () => Promise<{ canceled: boolean; summary?: LibraryBackupSummary }>;
    pickSyncFile: () => Promise<{ canceled: boolean; path?: string }>;
    syncNow: () => Promise<{ success: boolean; summary?: LibraryBackupSummary; message?: string }>;
  };
  on: {
    scanProgress: (cb: (event: ScanProgressEvent) => void) => () => void;
    activationProgress: (cb: (event: ActivationProgressEvent) => void) => () => void;
    watchEvent: (cb: (event: WatchEvent) => void) => () => void;
    updateStatus: (cb: (event: UpdateStatusEvent) => void) => () => void;
    menuAction: (cb: (action: string) => void) => () => void;
    windowMaximized: (cb: (maximized: boolean) => void) => () => void;
  };
}
