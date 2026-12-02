import { app, BrowserWindow, Menu, protocol } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import {
  deactivateAllFonts,
  reactivateSavedFonts,
  refreshWindowsInstalledFlags,
} from './activation';
import { closeDb, getDb, getSettings, runMigrations } from './db';
import { getGoogleFontsCacheDir } from './googleFonts';
import { registerIpcHandlers } from './ipc';
import { initLogger, logError, logInfo, logWarn } from './logger';
import { checkForUpdates, initAutoUpdater } from './updater';
import { startAllSavedWatchers, stopAllWatchers } from './watch';

if (process.env.FONTASTIC_USER_DATA_DIR) {
  app.setPath('userData', process.env.FONTASTIC_USER_DATA_DIR);
} else if (!app.isPackaged) {
  app.setPath('userData', path.join(app.getPath('appData'), 'Fontastic-Dev'));
}

initLogger();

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

const gotTheLock =
  process.env.FONTASTIC_DISABLE_SINGLE_INSTANCE === '1' ? true : app.requestSingleInstanceLock();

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
      ...folders.map((f) => path.resolve(f.path).toLowerCase()),
      path.resolve(getGoogleFontsCacheDir()).toLowerCase(),
    ];

    const normalizedTarget = resolved.toLowerCase();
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
    show: true,
    autoHideMenuBar: true,
    icon: getWindowIconPath(),
    backgroundColor: '#11131a',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow.removeMenu();
  mainWindow.setMenuBarVisibility(false);

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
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

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  initAutoUpdater(mainWindow);
}

if (gotTheLock) {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    runMigrations();
    registerFontProtocol();
    registerIpcHandlers(() => mainWindow);
    Menu.setApplicationMenu(null);
    createWindow();

    const db = getDb();
    const settings = getSettings(db);

    if (settings.reactivateOnLaunch) {
      reactivateSavedFonts();
    }
    refreshWindowsInstalledFlags();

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
