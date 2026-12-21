import { Menu, nativeImage, Tray } from 'electron';
import fs from 'node:fs';
import { logWarn } from './logger';

let trayInstance: Tray | null = null;

export interface TrayActions {
  onShow: () => void;
  onDeactivateAll: () => void;
  onQuit: () => void;
}

export function ensureTray(iconPath: string | undefined, actions: TrayActions): void {
  if (trayInstance && !trayInstance.isDestroyed()) return;
  try {
    const img =
      iconPath && fs.existsSync(iconPath)
        ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
        : nativeImage.createEmpty();
    const tray = new Tray(img);
    tray.setToolTip('Fontastic — Running in background');
    const menu = Menu.buildFromTemplate([
      { label: 'Open Fontastic', click: actions.onShow },
      { label: 'Deactivate All Active Fonts', click: actions.onDeactivateAll },
      { type: 'separator' },
      { label: 'Quit Fontastic', click: actions.onQuit },
    ]);
    tray.setContextMenu(menu);
    tray.on('click', actions.onShow);
    tray.on('double-click', actions.onShow);
    trayInstance = tray;
  } catch (err) {
    logWarn('Could not initialize system tray icon:', err);
  }
}

export function destroyTray(): void {
  if (trayInstance && !trayInstance.isDestroyed()) {
    trayInstance.destroy();
  }
  trayInstance = null;
}
