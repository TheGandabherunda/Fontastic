const { spawn } = require('node:child_process');
const path = require('node:path');
const esbuild = require('esbuild');
const { createServer } = require('vite');

const root = path.resolve(__dirname, '..');
const electronExe = path.resolve(root, 'node_modules/electron/dist/electron.exe');

async function start() {
  // Compile main, worker, and preload first
  await esbuild.build({
    entryPoints: {
      index: path.join(root, 'electron/main.ts'),
      worker: path.join(root, 'electron/worker.ts'),
    },
    outdir: path.join(root, 'out/main'),
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    sourcemap: true,
    alias: { '@shared': path.join(root, 'shared') },
    external: [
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
    ],
  });

  await esbuild.build({
    entryPoints: { index: path.join(root, 'electron/preload.ts') },
    outdir: path.join(root, 'out/preload'),
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'cjs',
    sourcemap: true,
    alias: { '@shared': path.join(root, 'shared') },
    external: ['electron'],
  });

  const server = await createServer({
    configFile: path.join(root, 'vite.config.ts'),
  });
  await server.listen();
  const localUrl = server.resolvedUrls?.local?.[0];
  const port = server.config.server.port || 5124;
  const rendererUrl = localUrl ? localUrl.replace(/\/$/, '') : `http://localhost:${port}`;
  console.log(`Vite dev server listening at ${rendererUrl}`);

  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  env.ELECTRON_RENDERER_URL = rendererUrl;

  const child = spawn(electronExe, ['.'], {
    cwd: root,
    stdio: 'inherit',
    windowsHide: false,
    env,
  });

  child.on('close', async (code) => {
    await server.close();
    process.exit(code ?? 0);
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
