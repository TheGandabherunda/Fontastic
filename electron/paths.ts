import os from 'node:os';
import path from 'node:path';

/**
 * Returns the platform-appropriate application data directory for Fontastic
 * without requiring the Electron main module (safe for worker threads & Vitest).
 */
export function getAppDataDir(platform = process.platform): string {
  if (platform === 'win32') {
    return path.join(
      process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'),
      'Fontastic'
    );
  }
  if (platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Fontastic');
  }
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'Fontastic');
}

/**
 * Returns the default logs directory for the current platform.
 */
export function getDefaultLogsDir(platform = process.platform): string {
  if (platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Logs', 'Fontastic');
  }
  return path.join(getAppDataDir(platform), 'logs');
}

export function getGoogleFontsCacheDir(): string {
  if (process.env.FONTASTIC_GOOGLE_CACHE_DIR) {
    return process.env.FONTASTIC_GOOGLE_CACHE_DIR;
  }
  return path.join(getAppDataDir(), 'google-fonts-cache');
}

export function sanitizeGoogleFolderName(name: string): string {
  return name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
}

/**
 * Normalizes a filesystem path for prefix comparisons according to OS case rules.
 */
export function normalizeFsPath(targetPath: string, platform = process.platform): string {
  const resolved = path.resolve(targetPath);
  return platform === 'linux' ? resolved : resolved.toLowerCase();
}

export const STARTUP_REACTIVATE_FLAG = '--startup-reactivate';

/** Detects headless OS startup reactivation flag in process CLI arguments. */
export function hasStartupReactivateFlag(argv: readonly string[]): boolean {
  return argv.includes(STARTUP_REACTIVATE_FLAG);
}

/**
 * Returns a human-readable OS name for user-facing notifications and labels.
 */
export function getOsDisplayName(platform = process.platform): string {
  if (platform === 'win32') return 'Windows';
  if (platform === 'darwin') return 'macOS';
  if (platform === 'linux') return 'Linux';
  return platform;
}
