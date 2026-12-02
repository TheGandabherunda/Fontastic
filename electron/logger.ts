import logNode from 'electron-log/node';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const recentErrors: string[] = [];
const MAX_RECENT_ERRORS = 50;
let initialized = false;

function recordError(message: string) {
  const entry = `[${new Date().toISOString()}] ${message}`;
  recentErrors.unshift(entry);
  if (recentErrors.length > MAX_RECENT_ERRORS) {
    recentErrors.length = MAX_RECENT_ERRORS;
  }
}

export function getLogsDir(): string {
  if (process.env.FONTASTIC_LOG_DIR) {
    return process.env.FONTASTIC_LOG_DIR;
  }
  return path.join(
    process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'),
    'Fontastic',
    'logs'
  );
}

export function initLogger() {
  if (initialized) return logNode;
  initialized = true;

  const logsDir = getLogsDir();
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }

  let activeLog = logNode;
  if ((process as NodeJS.Process & { type?: string }).type === 'browser') {
    try {
      const logMain = require('electron-log/main') as typeof logNode & {
        initialize?: () => void;
      };
      activeLog = logMain;
    } catch {
      activeLog = logNode;
    }
  }

  activeLog.transports.file.resolvePathFn = () => path.join(logsDir, 'main.log');
  activeLog.transports.file.maxSize = 5 * 1024 * 1024; // 5 MB rotation
  activeLog.transports.file.format = '[{y}-{m}-{d} {h}:{i}:{s}.{ms}] [{level}] {text}';
  activeLog.transports.console.level = process.env.VITEST ? false : 'info';

  if (
    activeLog !== logNode &&
    typeof (activeLog as typeof logNode & { initialize?: () => void }).initialize === 'function'
  ) {
    (activeLog as typeof logNode & { initialize?: () => void }).initialize?.();
  }

  activeLog.hooks.push((message) => {
    if (message.level === 'error' || message.level === 'warn') {
      const text = message.data
        .map((d) => (d instanceof Error ? d.stack || d.message : String(d)))
        .join(' ');
      recordError(`[${message.level.toUpperCase()}] ${text}`);
    }
    return message;
  });

  return activeLog;
}

export function getRecentErrors(): string[] {
  return [...recentErrors];
}

export function logInfo(...args: unknown[]) {
  initLogger().info(...args);
}

export function logWarn(...args: unknown[]) {
  initLogger().warn(...args);
}

export function logError(...args: unknown[]) {
  initLogger().error(...args);
}
