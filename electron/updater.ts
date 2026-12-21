import { app, type BrowserWindow } from 'electron';
import { autoUpdater } from 'electron-updater';
import type { UpdateStatusEvent } from '@shared/types';
import { logError, logInfo, logWarn } from './logger';
import { isNewerSemver } from './version';

let mainWin: BrowserWindow | null = null;
let initialized = false;
let latestKnownVersion: string | undefined;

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
    latestKnownVersion = info.version;
    logInfo(`Update available: ${info.version}`);
    sendStatus({ status: 'available', version: info.version });
  });

  autoUpdater.on('update-not-available', () => {
    sendStatus({
      status: 'not-available',
      version: app.getVersion(),
      message: `You're already on the latest build (v${app.getVersion()})`,
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    sendStatus({
      status: 'downloading',
      version: latestKnownVersion,
      progress: Math.round(progress.percent),
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    latestKnownVersion = info.version;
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
      message: `You're already on the latest build (dev v${app.getVersion()} — automatic release downloads run in packaged builds).`,
    };
    sendStatus(status);
    return status;
  }

  try {
    sendStatus({ status: 'checking' });
    const result = await autoUpdater.checkForUpdates();
    const remoteVersion = result?.updateInfo?.version;
    if (remoteVersion && isNewerSemver(remoteVersion, app.getVersion())) {
      latestKnownVersion = remoteVersion;
      const status: UpdateStatusEvent = {
        status: 'available',
        version: remoteVersion,
      };
      sendStatus(status);
      return status;
    }
    const status: UpdateStatusEvent = {
      status: 'not-available',
      version: app.getVersion(),
      message: `You're already on the latest build (v${app.getVersion()})`,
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
    sendStatus({ status: 'downloading', version: latestKnownVersion, progress: 0 });
    await autoUpdater.downloadUpdate();
    const status: UpdateStatusEvent = { status: 'downloaded', version: latestKnownVersion };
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
