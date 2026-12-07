import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const FONT_EXTENSIONS = new Set(['.ttf', '.otf', '.ttc', '.otc']);

export function isFontFile(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return FONT_EXTENSIONS.has(ext);
}

async function* walkDirectory(dir: string): AsyncGenerator<string> {
  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch {
    // Gracefully skip unreadable directories (e.g. restricted Windows system subfolders)
    return;
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walkDirectory(fullPath);
    } else if (entry.isFile() && isFontFile(fullPath)) {
      yield fullPath;
    }
  }
}

export async function scanFolder(folderPath: string): Promise<string[]> {
  const files: string[] = [];
  for await (const file of walkDirectory(folderPath)) {
    files.push(file);
  }
  return files;
}

export function getWindowsSystemFontsFolder(): string {
  const windir = process.env.WINDIR || 'C:\\Windows';
  return path.join(windir, 'Fonts');
}

export function getWindowsUserFontsFolder(): string {
  const localAppData =
    process.env.LOCALAPPDATA ||
    path.join(process.env.USERPROFILE || 'C:\\Users\\Default', 'AppData', 'Local');
  return path.join(localAppData, 'Microsoft', 'Windows', 'Fonts');
}

export function getSystemFontDirectories(platform = process.platform): string[] {
  if (platform === 'win32') {
    return [getWindowsSystemFontsFolder()];
  }
  if (platform === 'darwin') {
    return ['/System/Library/Fonts', '/Library/Fonts'];
  }
  return ['/usr/share/fonts', '/usr/local/share/fonts'];
}

export function getUserFontDirectories(platform = process.platform): string[] {
  if (platform === 'win32') {
    return [getWindowsUserFontsFolder()];
  }
  if (platform === 'darwin') {
    return [path.join(os.homedir(), 'Library', 'Fonts')];
  }
  const dataHome = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
  return [path.join(dataHome, 'fonts'), path.join(os.homedir(), '.fonts')];
}

export function getPrimarySystemFontsFolder(platform = process.platform): string {
  if (platform === 'win32') {
    return getWindowsSystemFontsFolder();
  }
  if (platform === 'darwin') {
    return '/System/Library/Fonts';
  }
  return '/usr/share/fonts';
}
