import fs from 'node:fs';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import type { ScanProgressEvent } from '@shared/types';
import { getDbPath } from './db';
import { logError, logInfo } from './logger';
import { processFolderScan } from './worker';

export function runScanInWorker(
  folderId: number,
  folderPath: string,
  onProgress?: (event: ScanProgressEvent) => void
): Promise<{ imported: number; total: number }> {
  const workerFile = path.join(__dirname, 'worker.js');

  // Fallback to async in-process scan if running outside bundled out/main (e.g. Vitest)
  if (!fs.existsSync(workerFile)) {
    logInfo(`Worker bundle not found at ${workerFile}; running scan directly`);
    return processFolderScan(folderId, folderPath, (scanned, total, imported) => {
      onProgress?.({ folderId, scanned, total, imported, done: false });
    }).then((res) => {
      onProgress?.({
        folderId,
        scanned: res.total,
        total: res.total,
        imported: res.imported,
        done: true,
      });
      return res;
    });
  }

  return new Promise((resolve, reject) => {
    const worker = new Worker(workerFile, {
      workerData: { dbPath: getDbPath() },
    });

    let settled = false;

    worker.on(
      'message',
      (msg: {
        type: string;
        folderId?: number;
        scanned?: number;
        total?: number;
        imported?: number;
        message?: string;
      }) => {
        if (msg.type === 'ready') {
          worker.postMessage({ type: 'scan', folderId, folderPath });
        } else if (msg.type === 'progress') {
          onProgress?.({
            folderId,
            scanned: msg.scanned ?? 0,
            total: msg.total ?? 0,
            imported: msg.imported ?? 0,
            done: false,
          });
        } else if (msg.type === 'done') {
          settled = true;
          const result = { imported: msg.imported ?? 0, total: msg.total ?? 0 };
          onProgress?.({
            folderId,
            scanned: result.total,
            total: result.total,
            imported: result.imported,
            done: true,
          });
          void worker.terminate();
          resolve(result);
        } else if (msg.type === 'error') {
          settled = true;
          const errMsg = msg.message || 'Worker scan failed';
          onProgress?.({
            folderId,
            scanned: 0,
            total: 0,
            imported: 0,
            done: true,
            error: errMsg,
          });
          void worker.terminate();
          reject(new Error(errMsg));
        }
      }
    );

    worker.on('error', (err: unknown) => {
      if (!settled) {
        settled = true;
        const message = err instanceof Error ? err.message : String(err);
        logError('Worker thread error:', err);
        onProgress?.({
          folderId,
          scanned: 0,
          total: 0,
          imported: 0,
          done: true,
          error: message,
        });
        reject(err instanceof Error ? err : new Error(message));
      }
    });

    worker.on('exit', (code) => {
      if (!settled && code !== 0) {
        settled = true;
        reject(new Error(`Scan worker exited with code ${code}`));
      }
    });
  });
}
