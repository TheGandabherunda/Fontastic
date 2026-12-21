import { contextBridge, ipcRenderer } from 'electron';
import type {
  ActivationProgressEvent,
  AppSettings,
  FontasticAPI,
  FontFilters,
  FontLicense,
  ScanProgressEvent,
  UpdateStatusEvent,
  WatchEvent,
} from '@shared/types';

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, data: T) => cb(data);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

const api: FontasticAPI = {
  app: {
    getVersion: () => ipcRenderer.invoke('app:get-version'),
    ping: () => ipcRenderer.invoke('app:ping'),
    openLogsFolder: () => ipcRenderer.invoke('app:open-logs-folder'),
    getDiagnostics: () => ipcRenderer.invoke('app:get-diagnostics'),
    copyDiagnostics: () => ipcRenderer.invoke('app:copy-diagnostics'),
    reportIssue: () => ipcRenderer.invoke('app:report-issue'),
    openExternal: (url: string) => ipcRenderer.invoke('app:open-external', url),
    checkForUpdates: () => ipcRenderer.invoke('app:check-for-updates'),
    downloadUpdate: () => ipcRenderer.invoke('app:download-update'),
    installUpdate: () => ipcRenderer.invoke('app:install-update'),
    isDevToolsEnabled: () => ipcRenderer.invoke('app:is-devtools-enabled'),
    toggleDevTools: () => ipcRenderer.invoke('app:toggle-devtools'),
  },
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    maximizeToggle: () => ipcRenderer.invoke('window:maximize-toggle'),
    close: () => ipcRenderer.invoke('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  },
  settings: {
    getAll: () => ipcRenderer.invoke('settings:get-all'),
    update: (partial: Partial<AppSettings>) => ipcRenderer.invoke('settings:update', partial),
  },
  folders: {
    list: () => ipcRenderer.invoke('folders:list'),
    pick: () => ipcRenderer.invoke('folders:pick'),
    add: (folderPath: string, isSystem?: boolean) =>
      ipcRenderer.invoke('folders:add', { path: folderPath, isSystem }),
    addSystemFonts: () => ipcRenderer.invoke('folders:add-system'),
    remove: (id: number) => ipcRenderer.invoke('folders:remove', { id }),
    scan: (folderId: number, folderPath: string) =>
      ipcRenderer.invoke('folders:scan', { folderId, path: folderPath }),
  },
  fonts: {
    list: (filters?: Partial<FontFilters>) => ipcRenderer.invoke('fonts:list', filters || {}),
    count: (filters?: Partial<FontFilters>) => ipcRenderer.invoke('fonts:count', filters || {}),
    facets: () => ipcRenderer.invoke('fonts:facets'),
    getById: (id: number) => ipcRenderer.invoke('fonts:get-by-id', id),
    getFamily: (family: string) => ipcRenderer.invoke('fonts:get-family', family),
    getGlyphs: (
      filePath: string,
      faceIndex = 0,
      offset = 0,
      limit = 256,
      search = '',
      includeUnencoded = false
    ) =>
      ipcRenderer.invoke('fonts:get-glyphs', {
        filePath,
        faceIndex,
        offset,
        limit,
        search,
        includeUnencoded,
      }),
    corrupt: () => ipcRenderer.invoke('fonts:corrupt'),
    duplicates: () => ipcRenderer.invoke('fonts:duplicates'),
    getTags: (fontId: number) => ipcRenderer.invoke('fonts:get-tags', fontId),
    listFavorites: () => ipcRenderer.invoke('fonts:list-favorites'),
    toggleFavorite: (fontId: number, add: boolean) =>
      ipcRenderer.invoke('fonts:toggle-favorite', { fontId, add }),
    deleteFromLibrary: (fontId: number) => ipcRenderer.invoke('fonts:delete', { fontId }),
    checkWindowsInstalled: () => ipcRenderer.invoke('fonts:check-windows-installed'),
  },
  activation: {
    activateFont: (id: number) => ipcRenderer.invoke('activation:activate-font', { id }),
    deactivateFont: (id: number) => ipcRenderer.invoke('activation:deactivate-font', { id }),
    activateFamily: (family: string, active: boolean) =>
      ipcRenderer.invoke('activation:activate-family', { family, active }),
    activateCollection: (collectionId: number, active: boolean) =>
      ipcRenderer.invoke('activation:activate-collection', { collectionId, active }),
    activateFolder: (folderId: number, active: boolean) =>
      ipcRenderer.invoke('activation:activate-folder', { folderId, active }),
    deactivateAll: () => ipcRenderer.invoke('activation:deactivate-all'),
    cancel: () => ipcRenderer.invoke('activation:cancel'),
    listActivated: () => ipcRenderer.invoke('activation:list-activated'),
  },
  collections: {
    list: () => ipcRenderer.invoke('collections:list'),
    create: (name: string, parentId?: number | null) =>
      ipcRenderer.invoke('collections:create', { name, parentId: parentId ?? null }),
    update: (id: number, name?: string, parentId?: number | null) =>
      ipcRenderer.invoke('collections:update', { id, name, parentId }),
    remove: (id: number) => ipcRenderer.invoke('collections:remove', { id }),
    getFonts: (collectionId: number) => ipcRenderer.invoke('collections:get-fonts', collectionId),
    addFont: (collectionId: number, fontId: number) =>
      ipcRenderer.invoke('collections:add-font', { collectionId, fontId }),
    removeFont: (collectionId: number, fontId: number) =>
      ipcRenderer.invoke('collections:remove-font', { collectionId, fontId }),
  },
  tags: {
    list: () => ipcRenderer.invoke('tags:list'),
    create: (name: string, color?: string | null) =>
      ipcRenderer.invoke('tags:create', { name, color: color ?? null }),
    update: (id: number, name?: string, color?: string | null) =>
      ipcRenderer.invoke('tags:update', { id, name, color }),
    remove: (id: number) => ipcRenderer.invoke('tags:remove', { id }),
    addToFont: (fontId: number, tagId: number) =>
      ipcRenderer.invoke('tags:add-to-font', { fontId, tagId }),
    removeFromFont: (fontId: number, tagId: number) =>
      ipcRenderer.invoke('tags:remove-from-font', { fontId, tagId }),
  },
  googleFonts: {
    list: (refresh = false) => ipcRenderer.invoke('google-fonts:list', refresh),
    download: (family: string) => ipcRenderer.invoke('google-fonts:download', family),
    removeCache: (family: string) => ipcRenderer.invoke('google-fonts:remove-cache', family),
    listFavorites: () => ipcRenderer.invoke('google-fonts:list-favorites'),
    toggleFavorite: (family: string, add: boolean) =>
      ipcRenderer.invoke('google-fonts:toggle-favorite', { family, add }),
  },
  licenses: {
    list: () => ipcRenderer.invoke('licenses:list'),
    get: (fontFamily: string) => ipcRenderer.invoke('licenses:get', fontFamily),
    upsert: (license: FontLicense) => ipcRenderer.invoke('licenses:upsert', license),
    remove: (fontFamily: string) => ipcRenderer.invoke('licenses:remove', fontFamily),
  },
  backup: {
    exportToFile: () => ipcRenderer.invoke('backup:export'),
    importFromFile: () => ipcRenderer.invoke('backup:import'),
    pickSyncFile: () => ipcRenderer.invoke('backup:pick-sync-file'),
    syncNow: () => ipcRenderer.invoke('backup:sync-now'),
  },
  on: {
    scanProgress: (cb: (ev: ScanProgressEvent) => void) => subscribe('scan:progress', cb),
    activationProgress: (cb: (ev: ActivationProgressEvent) => void) =>
      subscribe('activation:progress', cb),
    watchEvent: (cb: (ev: WatchEvent) => void) => subscribe('watch:event', cb),
    updateStatus: (cb: (ev: UpdateStatusEvent) => void) => subscribe('updater:status', cb),
    menuAction: (cb: (action: string) => void) => subscribe('menu:action', cb),
    windowMaximized: (cb: (maximized: boolean) => void) =>
      subscribe('window:maximized-changed', cb),
  },
};

contextBridge.exposeInMainWorld('electronAPI', api);
