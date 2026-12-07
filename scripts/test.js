const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const root = path.resolve(__dirname, '..');
const vitestEntry = path.resolve(root, 'node_modules/vitest/vitest.mjs');
const electronExe = (() => {
  try {
    return require('electron');
  } catch {
    return '';
  }
})();
const extraArgs = process.argv.slice(2);

function canLoadSqliteInCurrentNode() {
  try {
    const Database = require('better-sqlite3');
    const db = new Database(':memory:');
    db.close();
    return true;
  } catch {
    return false;
  }
}

let runtime = process.execPath;
const env = { ...process.env };

if (!canLoadSqliteInCurrentNode() && electronExe && fs.existsSync(electronExe)) {
  runtime = electronExe;
  env.ELECTRON_RUN_AS_NODE = '1';
}

const result = spawnSync(runtime, [vitestEntry, 'run', ...extraArgs], {
  cwd: root,
  stdio: 'inherit',
  env,
});

process.exit(result.status ?? 1);
