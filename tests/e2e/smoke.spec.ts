import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';

test('Electron app launches, indexes fonts in worker, supports UI workflows, and runs cleanly', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fontastic-e2e-'));
  const userDataDir = path.join(tempDir, 'userdata');
  fs.mkdirSync(userDataDir, { recursive: true });

  const fixturesDir = path.resolve(__dirname, '../fixtures');

  const env: Record<string, string> = {};
  for (const [key, val] of Object.entries(process.env)) {
    if (val !== undefined && key !== 'ELECTRON_RUN_AS_NODE') {
      env[key] = val;
    }
  }
  env.APPDATA = tempDir;
  env.FONTASTIC_USER_DATA_DIR = userDataDir;
  env.FONTASTIC_DB_PATH = path.join(tempDir, 'e2e.sqlite');
  env.FONTASTIC_LOG_DIR = path.join(tempDir, 'logs');
  env.FONTASTIC_DISABLE_SINGLE_INSTANCE = '1';

  const electronApp = await electron.launch({
    args: ['.', `--user-data-dir=${userDataDir}`, '--no-sandbox', '--disable-gpu'],
    env,
  });

  try {
    const page = await electronApp.firstWindow();
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveTitle(/Fontastic/);

    // Complete onboarding flow
    const getStartedBtn = page.getByRole('button', { name: 'Get Started' });
    await expect(getStartedBtn).toBeVisible({ timeout: 10_000 });
    await getStartedBtn.click();

    await expect(page.getByRole('button', { name: /All Fonts/i })).toBeVisible();
    await expect(page.getByPlaceholder(/Search fonts/i)).toBeVisible();

    // Index fixture fonts via IPC + worker thread
    const scanRes = await page.evaluate(async (dirPath) => {
      const folder = await window.electronAPI.folders.add(dirPath, false);
      return await window.electronAPI.folders.scan(folder.id, folder.path);
    }, fixturesDir);
    expect(scanRes.total).toBe(4);
    expect(scanRes.imported).toBe(4);

    // Reload UI to reflect newly indexed data cleanly
    await page.reload();
    await page.waitForLoadState('domcontentloaded');

    // Verify indexed TestFont cards appear and corrupt.ttf is flagged in sidebar
    await expect(page.getByText('TestFont').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: /Corrupt Files/i })).toBeVisible();

    // Click a font card and verify Family Weights & Styles in Detail Pane
    await page.getByText('TestFont').first().click();
    await expect(page.getByText(/Family Weights & Styles/i)).toBeVisible();

    // Verify Glyphs and Info & Tags tabs
    await page.getByRole('button', { name: 'Glyphs', exact: true }).click();
    await expect(page.getByPlaceholder(/Filter by hex/i)).toBeVisible();

    await page.getByRole('button', { name: 'Info & Tags', exact: true }).click();
    await expect(page.getByText('Fontastic Test Foundry')).toBeVisible();

    // Create a collection via Radix PromptDialog (no window.prompt!)
    await page.getByRole('button', { name: 'New Collection', exact: true }).click();
    await page.getByPlaceholder(/Display Sans/i).fill('E2E Collection');
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByText('E2E Collection')).toBeVisible();

    // Verify Google Fonts Browser view works offline
    await page.getByRole('button', { name: /Google Fonts/i }).click();
    await expect(page.getByPlaceholder('Search Google Fonts...')).toBeVisible();
    await expect(page.getByText('Inter').first()).toBeVisible();

    // Verify Settings & Diagnostics modal
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByText('Settings & Diagnostics')).toBeVisible();
    await expect(page.getByText(/Re-activate fonts on launch/i)).toBeVisible();
    await expect(page.getByText(/Deactivate all fonts on quit/i)).toBeVisible();
    await page.getByRole('button', { name: 'Close settings' }).click();

    // Verify Corrupt Files view shows corrupt.ttf
    await page.getByRole('button', { name: /Corrupt Files/i }).click();
    await expect(page.getByText('corrupt.ttf', { exact: true })).toBeVisible();

    expect(pageErrors).toEqual([]);
  } finally {
    await electronApp.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
