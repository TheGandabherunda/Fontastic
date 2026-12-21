import { app } from 'electron';
import type { AppSettings } from '@shared/types';
import { reactivateSavedFonts } from './activation';
import { closeDb, getDb, getSettings, runMigrations } from './db';
import { pruneInactiveGoogleFontsCache } from './googleCache';
import { logInfo, logWarn } from './logger';
import { STARTUP_REACTIVATE_FLAG } from './paths';

const WINDOWS_LOGIN_ITEM_NAME = 'Fontastic';

/**
 * Registers or removes the silent Windows sign-in task via Electron login items so session
 * fonts restore automatically after OS restarts without opening the app window.
 */
export function syncLoginItemSettings(settings: AppSettings): void {
  if (process.platform !== 'win32' || !app.isPackaged || process.env.FONTASTIC_DISABLE_LOGIN_ITEM) {
    return;
  }

  const shouldAutoStart = settings.loadActiveFontsOnSystemStartup && !settings.deactivateOnQuit;

  try {
    if (shouldAutoStart) {
      app.setLoginItemSettings({
        openAtLogin: true,
        path: process.execPath,
        args: [STARTUP_REACTIVATE_FLAG],
        name: WINDOWS_LOGIN_ITEM_NAME,
        enabled: true,
      });
    } else {
      app.setLoginItemSettings({
        openAtLogin: false,
        path: process.execPath,
        args: [STARTUP_REACTIVATE_FLAG],
        name: WINDOWS_LOGIN_ITEM_NAME,
      });
    }
  } catch (err) {
    logWarn('Could not update Windows startup login item settings:', err);
  }
}

/**
 * Runs headless font restoration on OS sign-in and returns the number of reactivated fonts.
 */
export function runHeadlessStartupReactivation(): number {
  runMigrations();
  const db = getDb();
  let restored = 0;

  try {
    const settings = getSettings(db);
    if (settings.loadActiveFontsOnSystemStartup && !settings.deactivateOnQuit) {
      restored = reactivateSavedFonts();
      logInfo(`Startup reactivation restored ${restored} font(s) silently`);
    } else {
      logInfo('Startup reactivation skipped per user settings');
    }
    pruneInactiveGoogleFontsCache(db);
  } catch (err) {
    logWarn('Headless startup reactivation failed:', err);
  } finally {
    closeDb();
  }

  return restored;
}
