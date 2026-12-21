import { app, BrowserWindow, Menu, protocol } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import {
  cancelActiveBatchActivation,
  deactivateAllFonts,
  deactivateAllFontsAsync,
  reactivateSavedFontsAsync,
  refreshWindowsInstalledFlags,
} from './activation';
import { syncWithFile } from './backup';
import { closeDb, getDb, getSettings, runMigrations } from './db';
import { backfillFontCategoriesAsync } from './fonts';
import { pruneInactiveGoogleFontsCache } from './googleCache';
import { registerIpcHandlers } from './ipc';
import { initLogger, logError, logInfo, logWarn } from './logger';
import { getGoogleFontsCacheDir, hasStartupReactivateFlag, normalizeFsPath } from './paths';
import { hasDebugCliFlag, isProductionBuild } from './runtime';
import { runHeadlessStartupReactivation, syncLoginItemSettings } from './startup';
import { destroyTray, ensureTray } from './tray';
import { checkForUpdates, initAutoUpdater } from './updater';
import { startAllSavedWatchers, stopAllWatchers } from './watch';

app.commandLine.appendSwitch('high-dpi-support', '1');

if (process.env.FONTASTIC_USER_DATA_DIR) {
  app.setPath('userData', process.env.FONTASTIC_USER_DATA_DIR);
} else if (!app.isPackaged) {
  app.setPath('userData', path.join(app.getPath('appData'), 'Fontastic-Dev'));
}

process.env.FONTASTIC_APP_VERSION = app.getVersion();

initLogger();

if (isProductionBuild() && hasDebugCliFlag(process.argv)) {
  logWarn('Blocked inspection/debugging CLI arguments in production build');
  app.quit();
  process.exit(0);
}

process.on('uncaughtException', (err) => {
  logError('Uncaught exception in main process:', err);
});

process.on('unhandledRejection', (reason) => {
  logError('Unhandled rejection in main process:', reason);
});

// Register restricted custom protocol before app ready
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'fontastic-font',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

let mainWindow: BrowserWindow | null = null;
let isQuitting = false;

const isStartupReactivate = hasStartupReactivateFlag(process.argv);

const gotTheLock =
  isStartupReactivate || process.env.FONTASTIC_DISABLE_SINGLE_INSTANCE === '1'
    ? true
    : app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
}

function getFontMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.otf') return 'font/otf';
  if (ext === '.ttc' || ext === '.otc') return 'font/collection';
  return 'font/ttf';
}

function resolveAllowedFontPath(requestUrl: string): string | null {
  try {
    const url = new URL(requestUrl);
    const encodedPath = url.searchParams.get('path') || decodeURIComponent(url.pathname);
    // Strip leading slash before Windows drive letter (e.g. /C:/... -> C:/...)
    const cleaned = encodedPath.replace(/^\/+([A-Za-z]:)/, '$1');
    const resolved = path.resolve(cleaned);

    const db = getDb();
    const folders = db.prepare(`SELECT path FROM source_folders`).all() as Array<{ path: string }>;

    const allowedRoots = [
      ...folders.map((f) => normalizeFsPath(f.path)),
      normalizeFsPath(getGoogleFontsCacheDir()),
    ];

    const normalizedTarget = normalizeFsPath(resolved);
    const isAllowed = allowedRoots.some(
      (root) =>
        normalizedTarget === root ||
        normalizedTarget.startsWith(root.endsWith(path.sep) ? root : root + path.sep)
    );

    if (!isAllowed) {
      logWarn(`Blocked unauthorized fontastic-font:// request for: ${resolved}`);
      return null;
    }

    return resolved;
  } catch {
    return null;
  }
}

function registerFontProtocol() {
  protocol.handle('fontastic-font', async (request) => {
    const resolved = resolveAllowedFontPath(request.url);
    if (!resolved) {
      return new Response('Forbidden', { status: 403 });
    }

    try {
      const data = await fs.promises.readFile(resolved);
      return new Response(data, {
        status: 200,
        headers: {
          'Content-Type': getFontMimeType(resolved),
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    } catch {
      return new Response('Not Found', { status: 404 });
    }
  });
}

function getWindowIconPath(): string | undefined {
  const candidates = [
    path.join(__dirname, '../../assets/icon.png'),
    path.join(process.resourcesPath || '', 'assets/icon.png'),
    path.join(app.getAppPath(), 'assets/icon.png'),
  ];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return undefined;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    title: 'Fontastic',
    frame: false,
    show: true,
    autoHideMenuBar: true,
    icon: getWindowIconPath(),
    backgroundColor: '#0a0a0a',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: !isProductionBuild(),
    },
  });

  mainWindow.removeMenu();
  mainWindow.setMenuBarVisibility(false);

  mainWindow.on('maximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:maximized-changed', true);
    }
  });

  mainWindow.on('unmaximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:maximized-changed', false);
    }
  });

  mainWindow.webContents.on('devtools-opened', () => {
    if (isProductionBuild() && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.closeDevTools();
    }
  });

  // Block inspection/DevTools shortcuts in production; allow F12 / Ctrl+Shift+I in dev only
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const keyLower = input.key.toLowerCase();
    const hasAccel = input.control || input.meta;
    const isInspectShortcut =
      input.key === 'F12' ||
      (hasAccel && input.shift && (keyLower === 'i' || keyLower === 'j' || keyLower === 'c')) ||
      (hasAccel && input.alt && keyLower === 'i') ||
      (hasAccel && !input.shift && keyLower === 'u');

    if (isInspectShortcut && mainWindow && !mainWindow.isDestroyed()) {
      event.preventDefault();
      if (
        !isProductionBuild() &&
        (input.key === 'F12' || (hasAccel && input.shift && keyLower === 'i'))
      ) {
        mainWindow.webContents.toggleDevTools();
      }
    }
  });

  mainWindow.webContents.on('context-menu', (_event, params) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const template: Electron.MenuItemConstructorOptions[] = [];

    if (params.isEditable) {
      template.push(
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      );
    } else if (params.selectionText) {
      template.push({ role: 'copy' });
    }

    if (!isProductionBuild()) {
      if (template.length > 0) template.push({ type: 'separator' });
      template.push(
        {
          label: 'Inspect Element',
          click: () => {
            mainWindow?.webContents.inspectElement(params.x, params.y);
          },
        },
        {
          label: 'Toggle Developer Tools',
          accelerator: 'F12',
          click: () => {
            mainWindow?.webContents.toggleDevTools();
          },
        },
        { type: 'separator' },
        { role: 'reload' }
      );
    }

    if (template.length > 0) {
      Menu.buildFromTemplate(template).popup({ window: mainWindow });
    }
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      void mainWindow.webContents.setVisualZoomLevelLimits(1, 1);
      mainWindow.show();
      mainWindow.focus();
    }
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env.ELECTRON_RENDERER_URL;
    if (devUrl && url.startsWith(devUrl)) return;
    if (url.startsWith('file://')) return;
    event.preventDefault();
  });

  mainWindow.on('close', (event) => {
    if (isQuitting) return;
    try {
      const settings = getSettings(getDb());
      if (settings.minimizeToTray) {
        event.preventDefault();
        mainWindow?.hide();
        syncAppTray(true);
      }
    } catch {
      // Allow normal close if DB unavailable
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  initAutoUpdater(mainWindow);
}

function showOrCreateMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function syncAppTray(enabled: boolean) {
  if (!enabled) {
    destroyTray();
    return;
  }
  ensureTray(getWindowIconPath(), {
    onShow: () => showOrCreateMainWindow(),
    onDeactivateAll: () => {
      void deactivateAllFontsAsync({
        label: 'All active fonts',
        onProgress: (ev) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('activation:progress', ev);
          }
        },
      });
    },
    onQuit: () => {
      isQuitting = true;
      destroyTray();
      app.quit();
    },
  });
}

if (gotTheLock) {
  app.on('second-instance', () => {
    showOrCreateMainWindow();
  });

  app.whenReady().then(() => {
    if (isStartupReactivate) {
      isQuitting = true;
      runHeadlessStartupReactivation();
      setTimeout(() => app.quit(), 50);
      return;
    }

    runMigrations();
    const startupSettings = getSettings(getDb());
    syncLoginItemSettings(startupSettings);
    registerFontProtocol();
    registerIpcHandlers(() => mainWindow, { onTraySettingChange: syncAppTray });
    Menu.setApplicationMenu(null);
    createWindow();
    if (startupSettings.minimizeToTray) {
      syncAppTray(true);
    }

    const db = getDb();
    const settings = startupSettings;
    if (settings.autoSyncCollections && settings.syncFilePath) {
      try {
        syncWithFile(db, settings.syncFilePath);
      } catch (err) {
        logWarn('Startup collection sync skipped:', err);
      }
    }

    if (settings.reactivateOnLaunch && mainWindow) {
      const win = mainWindow;
      win.webContents.once('did-finish-load', () => {
        setTimeout(() => {
          if (!isQuitting && !win.isDestroyed()) {
            void reactivateSavedFontsAsync({
              label: 'Saved fonts',
              clearRemainingOnCancel: () => !isQuitting,
              onProgress: (ev) => {
                if (!win.isDestroyed()) {
                  win.webContents.send('activation:progress', ev);
                }
              },
            }).finally(() => {
              if (!isQuitting) {
                pruneInactiveGoogleFontsCache(getDb());
              }
            });
          }
        }, 300);
      });
    } else {
      pruneInactiveGoogleFontsCache(db);
    }
    refreshWindowsInstalledFlags();
    setTimeout(() => {
      if (!isQuitting) {
        void backfillFontCategoriesAsync().then((updatedCount) => {
          if (updatedCount > 0 && mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('watch:event', { type: 'change', folderId: 0 });
          }
        });
      }
    }, 600);

    startAllSavedWatchers((event) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('watch:event', event);
      }
    });

    if (settings.checkUpdatesOnStartup && app.isPackaged) {
      setTimeout(() => {
        void checkForUpdates();
      }, 5000);
    }

    logInfo(`Fontastic v${app.getVersion()} ready`);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('before-quit', () => {
  if (!gotTheLock || isQuitting) return;
  isQuitting = true;
  if (isStartupReactivate) {
    closeDb();
    return;
  }
  cancelActiveBatchActivation();
  destroyTray();

  try {
    const db = getDb();
    const settings = getSettings(db);
    if (settings.deactivateOnQuit) {
      deactivateAllFonts(true);
      logInfo('Deactivated all active fonts on quit per user setting');
    }
  } catch (err) {
    logWarn('Error during quit deactivation:', err);
  }

  stopAllWatchers();
  closeDb();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
