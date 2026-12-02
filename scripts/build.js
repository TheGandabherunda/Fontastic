const esbuild = require('esbuild');
const path = require('node:path');
const fs = require('node:fs');
const { build: viteBuild } = require('vite');

const root = path.resolve(__dirname, '..');

async function buildElectron() {
  const outMain = path.join(root, 'out/main');
  const outPreload = path.join(root, 'out/preload');
  fs.mkdirSync(outMain, { recursive: true });
  fs.mkdirSync(outPreload, { recursive: true });

  const sharedAlias = {
    '@shared': path.join(root, 'shared'),
  };

  const externals = [
    'electron',
    'better-sqlite3',
    'koffi',
    'chokidar',
    'electron-log',
    'electron-log/main',
    'electron-log/node',
    'electron-updater',
    'fontkit',
    'zod',
  ];

  await esbuild.build({
    entryPoints: {
      index: path.join(root, 'electron/main.ts'),
      worker: path.join(root, 'electron/worker.ts'),
    },
    outdir: outMain,
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    sourcemap: true,
    alias: sharedAlias,
    external: externals,
  });

  await esbuild.build({
    entryPoints: {
      index: path.join(root, 'electron/preload.ts'),
    },
    outdir: outPreload,
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    sourcemap: true,
    alias: sharedAlias,
    external: ['electron'],
  });
}

async function main() {
  console.log('Building Electron main, worker, and preload...');
  await buildElectron();
  console.log('Building React renderer with Vite...');
  await viteBuild({ configFile: path.join(root, 'vite.config.ts') });
  console.log('Build complete: out/');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
