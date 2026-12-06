import { app } from 'electron';

const DEBUG_FLAG_RE =
  /^--(?:remote-debugging-port|remote-debugging-pipe|inspect|inspect-brk|inspect-port)(?:=|$)/i;

/** Returns true for packaged production binaries or explicit production lockdown tests. */
export function isProductionBuild(): boolean {
  return Boolean(app?.isPackaged) || process.env.FONTASTIC_PRODUCTION === '1';
}

/** Detects Chromium remote-debugging or Node inspector flags on process arguments. */
export function hasDebugCliFlag(argv: readonly string[]): boolean {
  return argv.some((arg) => DEBUG_FLAG_RE.test(arg));
}
