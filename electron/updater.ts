import { app, type BrowserWindow } from 'electron';
import { autoUpdater } from 'electron-updater';
import type { UpdateStatusEvent } from '@shared/types';
import { logError, logInfo, logWarn } from './logger';

let mainWin: BrowserWindow | null = null;
let initialized = false;

function sendStatus(event: UpdateStatusEvent) {
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('updater:status', event);
  }
}

export function initAutoUpdater(win: BrowserWindow): void {
  mainWin = win;
  if (initialized || !app.isPackaged) return;
  initialized = true;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    sendStatus({ status: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    logInfo(`Update available: ${info.version}`);
    sendStatus({ status: 'available', version: info.version });
  });

  autoUpdater.on('update-not-available', () => {
    sendStatus({ status: 'not-available', version: app.getVersion() });
  });

  autoUpdater.on('download-progress', (progress) => {
    sendStatus({
      status: 'downloading',
      progress: Math.round(progress.percent),
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    logInfo(`Update downloaded: ${info.version}`);
    sendStatus({ status: 'downloaded', version: info.version });
  });

  autoUpdater.on('error', (err) => {
    logWarn('Auto-updater error:', err.message);
    sendStatus({ status: 'error', message: err.message });
  });
}

export async function checkForUpdates(): Promise<UpdateStatusEvent> {
  if (!app.isPackaged) {
    const status: UpdateStatusEvent = {
      status: 'not-available',
      version: app.getVersion(),
      message: 'Update checks run in packaged release builds.',
    };
    sendStatus(status);
    return status;
  }

  try {
    sendStatus({ status: 'checking' });
    const result = await autoUpdater.checkForUpdates();
    if (result && result.updateInfo && result.updateInfo.version !== app.getVersion()) {
      const status: UpdateStatusEvent = {
        status: 'available',
        version: result.updateInfo.version,
      };
      sendStatus(status);
      return status;
    }
    const status: UpdateStatusEvent = {
      status: 'not-available',
      version: app.getVersion(),
    };
    sendStatus(status);
    return status;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logError('Update check failed:', msg);
    const status: UpdateStatusEvent = { status: 'error', message: msg };
    sendStatus(status);
    return status;
  }
}

export async function downloadUpdate(): Promise<UpdateStatusEvent> {
  if (!app.isPackaged) {
    const status: UpdateStatusEvent = {
      status: 'not-available',
      version: app.getVersion(),
      message: 'Update downloads run in packaged release builds.',
    };
    sendStatus(status);
    return status;
  }

  try {
    sendStatus({ status: 'downloading', progress: 0 });
    await autoUpdater.downloadUpdate();
    const status: UpdateStatusEvent = { status: 'downloaded' };
    return status;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logError('Update download failed:', msg);
    const status: UpdateStatusEvent = { status: 'error', message: msg };
    sendStatus(status);
    return status;
  }
}

export function installUpdate(): boolean {
  if (!app.isPackaged) return false;
  autoUpdater.quitAndInstall();
  return true;
}
