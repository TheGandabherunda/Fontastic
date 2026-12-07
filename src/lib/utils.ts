import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /mac/i.test(navigator.platform || navigator.userAgent);
}

export function getSystemFontsPathHint(): string {
  if (typeof navigator === 'undefined') return 'System Fonts folder';
  const ua = `${navigator.platform} ${navigator.userAgent}`.toLowerCase();
  if (ua.includes('win')) return 'C:\\Windows\\Fonts';
  if (ua.includes('mac')) return '/System/Library/Fonts';
  return '/usr/share/fonts';
}
