import type { FontasticAPI } from '@shared/types';

declare global {
  interface Window {
    electronAPI: FontasticAPI;
  }
}

export const api: FontasticAPI = window.electronAPI;
