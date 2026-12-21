import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron, expect, type Locator, test } from '@playwright/test';

async function readToastAppearance(toastStatus: Locator) {
  return await toastStatus.evaluate((el) => {
    const style = window.getComputedStyle(el);
    const bodyStyle = window.getComputedStyle(document.body);
    const toRgba = (color: string) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      const ctx = canvas.getContext('2d');
      if (!ctx) return [0, 0, 0, 0];
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      return Array.from(ctx.getImageData(0, 0, 1, 1).data);
    };
    return {
      bg: style.backgroundColor,
      bodyBg: bodyStyle.backgroundColor,
      rgba: toRgba(style.backgroundColor),
      textRgba: toRgba(style.color),
    };
  });
}

async function launchIsolatedApp(extraEnv: Record<string, string> = {}) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fontastic-e2e-'));
  const userDataDir = path.join(tempDir, 'userdata');
  fs.mkdirSync(userDataDir, { recursive: true });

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
  env.FONTASTIC_ACTIVATION_CACHE_DIR = path.join(tempDir, 'activated-fonts');
  env.FONTASTIC_GOOGLE_CACHE_DIR = path.join(tempDir, 'google-fonts-cache');
  env.FONTASTIC_DISABLE_SINGLE_INSTANCE = '1';
  Object.assign(env, extraEnv);

  const electronApp = await electron.launch({
    args: ['.', `--user-data-dir=${userDataDir}`, '--no-sandbox', '--disable-gpu'],
    env,
  });

  return { electronApp, tempDir };
}

test('Electron app launches, indexes fonts in worker, supports UI workflows, and runs cleanly', async () => {
  const fixturesDir = path.resolve(__dirname, '../fixtures');
  const { electronApp, tempDir } = await launchIsolatedApp();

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

    const libraryNav = page.getByRole('navigation', { name: 'Library Views' });
    await expect(libraryNav.getByRole('button', { name: 'All Fonts', exact: true })).toBeVisible();
    await expect(libraryNav.getByRole('button', { name: 'Favorites', exact: true })).toBeVisible();
    await expect(
      libraryNav.getByRole('button', { name: 'Active Fonts', exact: true })
    ).toBeVisible();
    await expect(page.getByPlaceholder(/Search fonts/i)).toBeVisible();

    // Verify Header & Footer controls (no right-side Font Inspector)
    await expect(page.getByRole('button', { name: 'Minimize window' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^(Maximize|Restore) window$/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Close window' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Toggle Developer Tools' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Toggle Font Inspector' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Filters', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Grid view' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'List view' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'SuperSearch filters' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear filters' })).toBeDisabled();
    await expect(
      page
        .getByRole('navigation', { name: 'Library Views' })
        .getByRole('button', { name: /System Fonts/i })
    ).toBeVisible();
    expect(
      await page.getByRole('navigation', { name: 'Library Views' }).locator('svg').count()
    ).toBe(0);
    await expect(page.getByTestId('footer-fonts-count')).toBeVisible();
    await expect(page.getByLabel('Sample preview text')).toBeVisible();
    await expect(page.getByRole('slider', { name: 'Preview font size' })).toBeVisible();
    await expect(page.locator('#theme-toggle')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Help & Shortcuts' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible();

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

    // Verify Breadcrumbs bar and grouped set card open inline in viewport (no BottomSheet/modal)
    const breadcrumb = page.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(breadcrumb).toBeVisible();
    // Verify toast notification is centered near bottom of viewport & Settings opens inline in main viewport
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByTestId('settings-screen-view')).toBeVisible();
    await page.getByRole('button', { name: 'Copy Diagnostics' }).click();
    const toastStatus = page.getByRole('status').filter({ hasText: /Diagnostics copied/i });
    await expect(toastStatus).toBeVisible();
    const lightToast = await readToastAppearance(toastStatus);
    expect(lightToast.bg.startsWith('rgba(')).toBe(false);
    expect(lightToast.bg).not.toBe(lightToast.bodyBg);
    expect(lightToast.rgba[3]).toBe(255);
    expect(lightToast.rgba[1]).toBeGreaterThan(lightToast.rgba[0]);
    expect(lightToast.rgba[1]).toBeGreaterThan(lightToast.rgba[2]);
    expect(lightToast.textRgba).toEqual([255, 255, 255, 255]);
    const toastBox = await toastStatus.boundingBox();
    const winWidth = await page.evaluate(() => window.innerWidth);
    expect(toastBox && Math.abs(toastBox.x + toastBox.width / 2 - winWidth / 2) < 24).toBe(true);
    await toastStatus.getByRole('button', { name: 'Dismiss notification' }).click();
    await expect(toastStatus).toHaveCount(0);
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.getByTestId('settings-screen-view')).toHaveCount(0);

    // Wait for indexed library fonts to finish loading, then test Footer general Preview button
    await expect(page.getByText('TestFont').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: /Corrupt Files/i })).toBeVisible();
    // Verify Footer Compare button appears left of Footer Preview button
    const footerCompareBtn = page.locator('footer').getByRole('button', { name: /Compare/i });
    const footerPreviewBtn = page
      .locator('footer')
      .getByRole('button', { name: 'Preview', exact: true });
    await expect(footerCompareBtn).toBeVisible();
    await expect(footerPreviewBtn).toBeVisible();
    const compareBox = await footerCompareBtn.boundingBox();
    const footerPreviewBox = await footerPreviewBtn.boundingBox();
    expect(compareBox && footerPreviewBox && compareBox.x < footerPreviewBox.x).toBe(true);

    // Verify Footer Compare opens Compare screen with Add Fonts button + centered multi-select modal
    await footerCompareBtn.click();
    const comparePane = page.getByTestId('compare-screen-view');
    await expect(comparePane).toBeVisible();
    await expect(comparePane.getByRole('textbox')).toHaveCount(0);
    await expect(comparePane.getByRole('slider')).toHaveCount(0);
    await expect(comparePane.getByText('No fonts added yet')).toBeVisible();

    const addFontsBtn = comparePane.getByRole('button', { name: 'Add fonts to compare' });
    await expect(addFontsBtn.locator('svg')).toHaveCount(0);
    await addFontsBtn.click();
    const pickerDialog = page.getByRole('dialog', { name: 'Select fonts to compare' });
    await expect(pickerDialog).toBeVisible();
    const dialogBox = await pickerDialog.boundingBox();
    expect(dialogBox && Math.abs(dialogBox.x + dialogBox.width / 2 - winWidth / 2) < 24).toBe(true);
    const modalCompareBtn = pickerDialog.getByRole('button', { name: /^Compare$/ });
    await expect(modalCompareBtn).toBeDisabled();
    await expect(modalCompareBtn.locator('svg')).toHaveCount(0);
    const modalCompareBox = await modalCompareBtn.boundingBox();
    expect(
      dialogBox &&
        modalCompareBox &&
        modalCompareBox.x > dialogBox.x + dialogBox.width / 2 &&
        modalCompareBox.y < dialogBox.y + 80
    ).toBe(true);

    // Select multiple fonts via circular add buttons across local + Google search
    await pickerDialog.getByRole('button', { name: 'Select TestFont for compare' }).click();
    await expect(pickerDialog.getByRole('button', { name: 'Compare (1)' })).toBeVisible();
    await pickerDialog.getByRole('textbox', { name: 'Search fonts to compare' }).fill('Inter');
    await pickerDialog.getByRole('button', { name: 'Select Inter for compare' }).click();
    await pickerDialog.getByRole('button', { name: 'Compare (2)' }).click();
    await expect(pickerDialog).toHaveCount(0);

    await expect(comparePane.getByText('TestFont').first()).toBeVisible();
    await expect(comparePane.getByText('Inter').first()).toBeVisible();
    await expect(
      comparePane.getByText('The quick brown fox jumps over the lazy dog 0123456789').first()
    ).toBeVisible();
    await comparePane.getByRole('button', { name: 'Clear all' }).click();
    await expect(comparePane.getByText('No fonts added yet')).toBeVisible();
    const backBtn = page.getByRole('button', { name: 'Back', exact: true });
    await backBtn.click();
    await expect(comparePane).toHaveCount(0);

    // Verify list row options appear only on hover and contain Activate/Favorite (no Preview or Compare pin buttons!)
    const firstListRow = page
      .getByRole('listbox', { name: 'Fonts list' })
      .getByRole('option')
      .first();
    const rowActivateBtn = firstListRow.getByRole('button', { name: /Activate/i });
    await expect(rowActivateBtn).toBeHidden();
    await firstListRow.hover();
    await expect(rowActivateBtn).toBeVisible();
    await expect(firstListRow.getByRole('button', { name: 'Preview', exact: true })).toHaveCount(0);
    await expect(firstListRow.getByRole('button', { name: /Pin for compare/i })).toHaveCount(0);

    // Open general Preview screen from Footer, pick font, verify Figma-style controls & features
    await footerPreviewBtn.click();
    const previewPane = page.getByTestId('font-preview-view');
    await expect(previewPane).toBeVisible();
    await expect(page.getByRole('button', { name: 'Heading font' })).toContainText(
      'System Font (Default)'
    );
    await page.getByRole('button', { name: 'Heading font' }).click();
    await page
      .getByRole('option', { name: /TestFont/i })
      .first()
      .click();
    await expect(page.getByRole('button', { name: 'Heading font' })).toContainText('TestFont');
    await page.getByRole('button', { name: 'Body font' }).click();
    await page.getByRole('textbox', { name: 'Body font search' }).fill('Inter');
    await page.getByRole('option', { name: /Inter · Google Fonts/i }).click();
    await expect(page.getByRole('button', { name: 'Body font' })).toContainText('Inter');
    await page.getByRole('button', { name: 'Reset font' }).click();
    await expect(page.getByRole('button', { name: 'Heading font' })).toContainText(
      'System Font (Default)'
    );
    await expect(previewPane.getByText('Principles of Digital Typography')).toBeVisible();
    await expect(previewPane.getByText('Optical balance across screens')).toBeVisible();
    await expect(previewPane.getByText('Structuring multi-scale layouts')).toBeVisible();
    await expect(previewPane.locator('input[type="color"]')).toHaveCount(0);
    await expect(previewPane.getByRole('slider')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Heading font' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Body font' })).toBeVisible();

    // Test Figma numeric inputs (Size, Line height, Max width, Space Up, Space Down)
    const previewSizeInput = previewPane.getByRole('spinbutton', {
      name: 'Font size value',
      exact: true,
    });
    await previewSizeInput.fill('24');
    await previewSizeInput.press('Enter');
    await expect(previewSizeInput).toHaveValue('24');
    await expect(
      previewPane.getByRole('spinbutton', { name: 'Line height value', exact: true })
    ).toBeVisible();
    await expect(
      previewPane.getByRole('spinbutton', { name: 'Max width value', exact: true })
    ).toBeVisible();

    // Verify independent Up and Down paragraph spacing controls + full-height left grab & right delete
    await expect(previewPane.locator('[data-block-id]').getByText(/↑|↓/)).toHaveCount(0);
    const bodyPara = page.getByRole('textbox', { name: 'Editable Paragraph 1' });
    await bodyPara.click();
    await expect(previewPane.getByTestId('selected-paragraph-badge')).toHaveText('Paragraph 1');
    const spaceUpInput = page.getByRole('spinbutton', {
      name: 'Space above selected paragraph',
    });
    const spaceDownInput = page.getByRole('spinbutton', {
      name: 'Space below selected paragraph',
    });
    await spaceUpInput.fill('36');
    await spaceUpInput.press('Enter');
    await spaceDownInput.fill('44');
    await spaceDownInput.press('Enter');
    const prevGapHeight = await previewPane
      .locator('[data-block-gap-for="craft-subheading"]')
      .evaluate((el) => window.getComputedStyle(el).height);
    const bodyGapHeight = await previewPane
      .locator('[data-block-gap-for="craft-body"]')
      .evaluate((el) => window.getComputedStyle(el).height);
    expect(prevGapHeight).toBe('36px');
    expect(bodyGapHeight).toBe('44px');

    const bodyBlockEl = previewPane.locator('[data-block-id="craft-body"]');
    const bodyBlockBox = await bodyBlockEl.boundingBox();
    const dragHandle = previewPane.getByRole('button', {
      name: 'Drag Paragraph 1 to reorder',
    });
    const removeBtn = previewPane.getByRole('button', {
      name: 'Remove Paragraph 1',
    });
    const handleBox = await dragHandle.boundingBox();
    const removeBox = await removeBtn.boundingBox();
    expect(bodyBlockBox && handleBox && removeBox).toBeTruthy();
    expect(Math.abs(handleBox!.height - bodyBlockBox!.height) <= 2).toBe(true);
    expect(handleBox!.x < bodyBlockBox!.x).toBe(true);
    expect(removeBox!.x >= bodyBlockBox!.x + bodyBlockBox!.width).toBe(true);

    // Drag Paragraph 1 down past Paragraph 2 and verify DOM order reorders cleanly
    const targetBlockBox = await previewPane
      .locator('[data-block-id="hierarchy-body"]')
      .boundingBox();
    expect(targetBlockBox).toBeTruthy();
    await page.mouse.move(
      handleBox!.x + handleBox!.width / 2,
      handleBox!.y + handleBox!.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      handleBox!.x + handleBox!.width / 2,
      targetBlockBox!.y + targetBlockBox!.height - 6,
      { steps: 12 }
    );
    await page.mouse.up();
    const reorderedIds = await previewPane
      .locator('[data-block-id]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-block-id')));
    expect(reorderedIds.indexOf('craft-body')).toBeGreaterThan(
      reorderedIds.indexOf('hierarchy-body')
    );

    // Hover at top, between paragraphs, and at bottom (only add icon buttons, no side lines)
    const topZone = previewPane.getByTestId('preview-canvas-top-add');
    const topAddBtn = topZone.getByRole('button', { name: 'Add paragraph at top' });
    await expect(topZone.locator('.h-px')).toHaveCount(0);
    await topZone.hover();
    await expect(topAddBtn).toBeVisible();
    await topAddBtn.click();
    await expect(previewPane.locator('[data-selected="true"] [role="textbox"]')).toBeFocused();
    await page.keyboard.type('Top Inserted Paragraph');
    await expect(previewPane.getByText('Top Inserted Paragraph')).toBeVisible();
    const firstBlockText = await previewPane.locator('[data-block-id]').first().innerText();
    expect(firstBlockText).toContain('Top Inserted Paragraph');

    const betweenGap = previewPane.locator('[data-block-gap-for="craft-heading"]');
    await expect(betweenGap.locator('.h-px')).toHaveCount(0);
    await betweenGap.hover();
    const betweenAddBtn = betweenGap.getByRole('button', {
      name: 'Insert paragraph after Heading 1',
    });
    await expect(betweenAddBtn).toBeVisible();
    await betweenAddBtn.click();
    await expect(previewPane.locator('[data-selected="true"] [role="textbox"]')).toBeFocused();
    await page.keyboard.type('Inserted Between Headings');
    await expect(previewPane.getByText('Inserted Between Headings')).toBeVisible();
    const idsAfterBetween = await previewPane
      .locator('[data-block-id]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-block-id')));
    expect(idsAfterBetween.indexOf('craft-heading') + 2).toBe(
      idsAfterBetween.indexOf('craft-subheading')
    );

    // Bottom add button: only icon-only Add paragraph button exists and stays hidden until hovered
    await expect(previewPane.getByRole('button', { name: 'Add heading' })).toHaveCount(0);
    const bottomZone = previewPane.getByTestId('preview-canvas-bottom-add');
    await expect(bottomZone.locator('.h-px')).toHaveCount(0);
    const bottomAddBtn = bottomZone.getByRole('button', { name: 'Add paragraph' });
    await expect(bottomAddBtn).toHaveText('');
    await expect(bottomAddBtn.locator('svg')).toHaveCount(1);
    await previewSizeInput.hover();
    const unhoveredOpacity = await bottomAddBtn.evaluate((el) =>
      parseFloat(window.getComputedStyle(el.parentElement!).opacity)
    );
    expect(unhoveredOpacity).toBe(0);

    await bottomZone.hover();
    await expect(bottomAddBtn).toBeVisible();
    await bottomAddBtn.click();
    await expect(previewPane.locator('[data-selected="true"] [role="textbox"]')).toBeFocused();
    await page.keyboard.type('New Added Specimen Paragraph');
    await expect(previewPane.getByText('New Added Specimen Paragraph')).toBeVisible();

    // Verify White and Black swatches exist in both Text and Background palettes without duplicate visual swatches + Custom color
    const textColorGroup = page.getByRole('radiogroup', { name: 'Preview text color' });
    const bgColorGroup = page.getByRole('radiogroup', { name: 'Preview background color' });
    await expect(textColorGroup.getByRole('radio', { name: 'White' })).toBeVisible();
    await expect(textColorGroup.getByRole('radio', { name: 'Black' })).toBeVisible();
    await expect(bgColorGroup.getByRole('radio', { name: 'White' })).toBeVisible();
    await expect(bgColorGroup.getByRole('radio', { name: 'Black' })).toBeVisible();

    for (const group of [textColorGroup, bgColorGroup]) {
      const swatchPaints = await group
        .getByRole('radio')
        .evaluateAll((els) => els.map((el) => window.getComputedStyle(el).backgroundColor));
      expect(new Set(swatchPaints).size).toBe(swatchPaints.length);
    }

    await bgColorGroup.getByRole('radio', { name: 'Black' }).click();
    await textColorGroup.getByRole('radio', { name: 'White' }).click();
    await textColorGroup.getByRole('radio', { name: 'Cobalt' }).click();
    await bgColorGroup.getByRole('radio', { name: 'Royal Navy' }).click();
    await page.getByRole('button', { name: 'Custom preview background color' }).click();
    const customBgHex = page.getByRole('textbox', {
      name: 'Custom preview background color hex',
    });
    await expect(customBgHex).toBeVisible();
    await customBgHex.fill('#112233');

    // Copy CSS button sits at bottom of Preview sidebar and copies specimen rules
    const copyCssBtn = page.getByRole('button', { name: 'Copy CSS' });
    const resetBtn = page.getByRole('button', { name: 'Reset preview' });
    const copyBox = await copyCssBtn.boundingBox();
    const resetBox = await resetBtn.boundingBox();
    expect(copyBox && resetBox && copyBox.y > resetBox.y).toBe(true);
    await copyCssBtn.click();
    await expect(page.getByRole('status').filter({ hasText: /CSS copied/i })).toBeVisible();

    // Verify Justify alignment aligns wrapped lines in the body paragraph
    await page.getByRole('button', { name: 'Align justify', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Align justify', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    const justifyBlock = previewPane.locator('[data-block-id="hierarchy-body"] p');
    const justifyCheck = await justifyBlock.evaluate((el) => {
      const style = window.getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = Array.from(range.getClientRects()).filter((r) => r.width > 120);
      return {
        textAlign: style.textAlign,
        firstLineRightGap: rects.length > 0 ? Math.abs(box.right - rects[0].right) : 999,
      };
    });
    expect(justifyCheck.textAlign).toBe('justify');
    expect(justifyCheck.firstLineRightGap).toBeLessThan(8);

    // Edit text inline directly inside the preview specimen canvas, then Reset everything cleanly
    const editableTitle = page.getByRole('textbox', { name: 'Editable Title' });
    await editableTitle.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('Custom Headline Edit');
    await expect(previewPane.getByText('Custom Headline Edit')).toBeVisible();

    await page.getByRole('button', { name: 'Reset preview' }).click();
    await expect(previewPane.getByText('Principles of Digital Typography')).toBeVisible();
    await expect(previewPane.getByText('New Added Specimen Paragraph')).toHaveCount(0);
    await expect(previewSizeInput).toHaveValue('20');
    await expect(page.getByRole('button', { name: 'Align left', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(
      page
        .getByRole('radiogroup', { name: 'Preview text color' })
        .getByRole('radio', { name: 'Black' })
    ).toHaveAttribute('aria-checked', 'true');
    await expect(
      page
        .getByRole('radiogroup', { name: 'Preview background color' })
        .getByRole('radio', { name: 'White' })
    ).toHaveAttribute('aria-checked', 'true');

    await backBtn.click();
    await expect(previewPane).toHaveCount(0);

    // Verify grouped TestFont set opens Variants only (no Compare tab/pins, no Preview buttons)
    await page.getByText('TestFont').first().click();
    await expect(backBtn).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Preview & Variants', exact: true })).toHaveCount(
      0
    );
    await expect(
      page.getByRole('button', { name: /^Compare/i }).filter({ hasText: 'Compare' })
    ).toHaveCount(
      1 // Only in footer
    );
    await expect(page.getByRole('button', { name: 'Preview font', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Toggle pin for compare/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Variants', exact: true })).toBeVisible();
    await expect(page.getByText(/Weights & Variants/i)).toBeVisible();
    await expect(page.getByRole('slider', { name: 'Variants font size' })).toBeVisible();
    await expect(page.getByRole('slider', { name: 'Variants line height' })).toBeVisible();

    // Clicking variant tile inside Font Details opens Preview loaded with that variant & Reset font restores it
    await page.getByText('Bold').first().click();
    await expect(previewPane).toBeVisible();
    await expect(breadcrumb).toContainText('TestFont');
    await expect(breadcrumb).toContainText('Bold');
    await expect(breadcrumb).toContainText('Preview');
    await expect(page.getByRole('button', { name: 'Heading font' })).toContainText(
      /TestFont — Bold/i
    );
    await expect(page.getByRole('button', { name: 'Body font' })).toContainText(/TestFont — Bold/i);
    await expect(page.getByRole('button', { name: 'Reset font' })).toBeDisabled();

    await page.getByRole('button', { name: 'Heading font' }).click();
    await page.getByRole('option', { name: 'System Font (Default)' }).click();
    await expect(page.getByRole('button', { name: 'Heading font' })).toContainText(
      'System Font (Default)'
    );
    await page.getByRole('button', { name: 'Reset font' }).click();
    await expect(page.getByRole('button', { name: 'Heading font' })).toContainText(
      /TestFont — Bold/i
    );

    // Back returns cleanly from variant Preview back to Font Details -> Variants
    await backBtn.click();
    await expect(previewPane).toHaveCount(0);
    await expect(page.getByText(/Weight 700/i).first()).toBeVisible();
    await expect(page.getByText(/Weights & Variants/i)).toBeVisible();

    await page.getByRole('button', { name: 'Waterfall', exact: true }).click();
    const waterfallPane = page.getByTestId('waterfall-view');
    await expect(waterfallPane).toBeVisible();
    await expect(waterfallPane.getByText('10px', { exact: true })).toBeVisible();
    await expect(waterfallPane.getByText('72px', { exact: true })).toBeVisible();
    await page.getByLabel('Waterfall custom sample text').fill('Waterfall Scale Check');
    await expect(waterfallPane.getByText('Waterfall Scale Check').first()).toBeVisible();

    await page.getByRole('button', { name: 'Glyphs', exact: true }).click();
    await expect(page.getByPlaceholder(/Filter by hex/i)).toBeVisible();
    const alternatesBtn = page.getByRole('button', { name: 'Include unencoded alternate glyphs' });
    await expect(alternatesBtn).toBeVisible();
    await alternatesBtn.click();
    await expect(alternatesBtn).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: 'Info', exact: true }).click();
    await expect(page.getByText('Fontastic Test Foundry', { exact: true })).toBeVisible();
    const licenseSection = page.getByTestId('font-license-tracker');
    await licenseSection.getByRole('button', { name: 'Track License' }).click();
    await licenseSection.getByLabel('Seats used').fill('6');
    await licenseSection.getByLabel('Total seats').fill('5');
    await licenseSection.getByRole('button', { name: 'Save License' }).click();
    await expect(licenseSection.getByText('Over Seat Limit (6/5)')).toBeVisible();

    await backBtn.click();
    await expect(backBtn).toHaveCount(0);
    await expect(page.getByText('TestFont').first()).toBeVisible();

    // Verify Grid view <-> List view toggle and SuperSearch metric filters
    await page.getByRole('button', { name: 'Grid view' }).click();
    await expect(page.getByTestId('fonts-grid-view')).toBeVisible();
    await page.getByRole('button', { name: 'List view' }).click();
    await expect(page.getByTestId('fonts-list-view')).toBeVisible();

    await page.getByRole('button', { name: 'SuperSearch filters' }).click();
    const superSearchPanel = page.getByTestId('supersearch-panel');
    await expect(superSearchPanel).toBeVisible();
    await expect(
      superSearchPanel.getByRole('button', { name: 'Filter by x-height' })
    ).toBeVisible();
    await expect(
      superSearchPanel.getByRole('button', { name: 'Filter by stroke contrast' })
    ).toBeVisible();
    await superSearchPanel.getByRole('button', { name: 'Filter by license status' }).click();
    await page.getByRole('option', { name: 'Over Seat Limit' }).click();
    await expect(page.getByText('TestFont').first()).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await page.getByRole('button', { name: 'SuperSearch filters' }).click();
    await expect(superSearchPanel).toHaveCount(0);

    // Verify Breadcrumbs contain zero icons
    expect(await breadcrumb.locator('svg').count()).toBe(0);

    // FilterPanel sits below BreadcrumbsBar; CustomDropdown searches + matches width; Clear activates on selection
    const categoryTrigger = page.getByRole('button', { name: 'Filter by category' });
    await expect(categoryTrigger).toBeVisible();
    const styleTrigger = page.getByRole('button', { name: 'Filter by style' });
    await expect(styleTrigger).toBeVisible();
    const filterBox = await styleTrigger.boundingBox();
    const crumbBox = await breadcrumb.boundingBox();
    expect(filterBox && crumbBox && filterBox.y > crumbBox.y).toBe(true);

    // Verify Footer Sample Text presets + custom text & Font Size slider up to 180px
    const sampleTrigger = page.getByRole('button', { name: 'Sample preview text' });
    await sampleTrigger.click();
    await page.getByRole('option', { name: /Uppercase/i }).click();
    await expect(sampleTrigger).toContainText('Uppercase');

    await sampleTrigger.click();
    await page.getByRole('button', { name: 'Custom text...' }).click();
    const customSampleInput = page.getByRole('textbox', { name: 'Sample preview text' });
    await expect(customSampleInput).toBeVisible();
    await customSampleInput.fill('Hello Type');

    const sizeSlider = page.getByRole('slider', { name: 'Preview font size' });
    await expect(sizeSlider).toBeVisible();
    await expect(sizeSlider).toHaveAttribute('aria-valuemax', '180');
    const footerSizeInput = page.getByRole('spinbutton', { name: 'Preview font size value' });
    await footerSizeInput.fill('220');
    await footerSizeInput.press('Enter');
    await expect(footerSizeInput).toHaveValue('180');
    await sizeSlider.focus();
    await sizeSlider.press('Home');
    await sizeSlider.press('ArrowRight');
    await sizeSlider.press('PageUp');

    await styleTrigger.click();
    const ddSearch = page.getByLabel('Filter by style search');
    await expect(ddSearch).toBeVisible();
    const ddListbox = page.getByRole('listbox', { name: 'Filter by style' });
    const ddBox = await ddListbox.boundingBox();
    expect(filterBox && ddBox && Math.abs(ddBox.width - filterBox.width) <= 2).toBe(true);
    await ddSearch.fill('All');
    await ddListbox.getByRole('option', { name: 'All Styles' }).click();
    await expect(ddListbox).toHaveCount(0);

    const postureTrigger = page.getByRole('button', { name: 'Filter by posture' });
    await postureTrigger.click();
    await page.getByRole('option', { name: 'Italic Only' }).click();
    const clearBtn = page.getByRole('button', { name: 'Clear filters' });
    await expect(clearBtn).toBeEnabled();
    await clearBtn.click();
    await expect(clearBtn).toBeDisabled();

    // Create a collection and a curated-color tag via Radix PromptDialog (no window.prompt or OS color picker!)
    await page.getByRole('button', { name: 'New Collection', exact: true }).click();
    await page.getByPlaceholder(/Display Sans/i).fill('E2E Collection');
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByText('E2E Collection')).toBeVisible();

    await page.getByRole('button', { name: 'New Tag', exact: true }).click();
    await expect(page.getByRole('dialog').locator('input[type="color"]')).toHaveCount(0);
    await page.getByPlaceholder(/Serif, Headline/i).fill('Display Tag');
    await page
      .getByRole('radiogroup', { name: 'Tag color' })
      .getByRole('radio', { name: 'Crimson' })
      .click();
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByText('Display Tag')).toBeVisible();

    // Verify Collections and Tags menu tiles open text-only dropdowns without icons or search bars
    await page.getByRole('button', { name: 'More actions for E2E Collection' }).click();
    const colMenu = page.getByRole('menu', { name: 'Actions for E2E Collection' });
    await expect(colMenu).toBeVisible();
    await expect(colMenu.locator('svg')).toHaveCount(0);
    await expect(colMenu.getByRole('textbox')).toHaveCount(0);
    await expect(colMenu.getByRole('menuitem', { name: 'Rename collection' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(colMenu).toHaveCount(0);

    await page.getByRole('button', { name: 'More actions for Display Tag' }).click();
    const tagMenu = page.getByRole('menu', { name: 'Actions for Display Tag' });
    await expect(tagMenu).toBeVisible();
    await expect(tagMenu.locator('svg')).toHaveCount(0);
    await expect(tagMenu.getByRole('textbox')).toHaveCount(0);
    await expect(tagMenu.getByRole('menuitem', { name: 'Edit tag' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tagMenu).toHaveCount(0);

    // Verify Google Fonts List view, Activate/Favorite controls (no Download), scroll logo rotation, and Detail
    await page.getByRole('button', { name: /Google Fonts/i }).click();
    await expect(page.getByPlaceholder('Search Google Fonts...')).toBeVisible();
    const googleListbox = page.getByRole('listbox', { name: 'Google Fonts list' });
    await expect(googleListbox).toBeVisible();
    const interRow = googleListbox.getByRole('option', { name: /Inter/i }).first();
    await expect(interRow).toBeVisible();
    await expect(page.getByRole('button', { name: /Download/i })).toHaveCount(0);
    await interRow.hover();
    await expect(interRow.getByRole('button', { name: /Activate/i })).toBeVisible();
    await expect(interRow.getByRole('button', { name: 'Toggle favorite' })).toBeVisible();
    await interRow.getByRole('button', { name: 'Toggle favorite' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: /Added "Inter" to Favorites/i })
    ).toBeVisible();
    expect(fs.existsSync(path.join(tempDir, 'google-fonts-cache', 'Inter'))).toBe(false);
    await libraryNav.getByRole('button', { name: 'Favorites', exact: true }).click();
    const favListbox = page.getByRole('listbox', { name: 'Fonts list' });
    await expect(favListbox.getByRole('option', { name: /Inter/i })).toBeVisible();
    await page.getByRole('button', { name: /Google Fonts/i }).click();
    await expect(googleListbox).toBeVisible();
    const logoSpinnerEl = page.getByTestId('header-logo-spinner');
    const googleScrollBox = googleListbox;
    const gBox = await googleScrollBox.boundingBox();
    expect(gBox).not.toBeNull();
    const readLogoAngle = async () =>
      await logoSpinnerEl.evaluate((el) => {
        const m = el.style.transform.match(/rotate\(([-\d.]+)deg\)/);
        return m ? parseFloat(m[1]) : 0;
      });
    await page.mouse.move(gBox!.x + gBox!.width / 2, gBox!.y + gBox!.height / 2);
    await page.mouse.wheel(0, 360);
    await page.waitForTimeout(250);
    await expect.poll(readLogoAngle, { timeout: 3000 }).toBeGreaterThan(20);
    const angleAfterDown = await readLogoAngle();
    await page.mouse.wheel(0, -360);
    await expect.poll(readLogoAngle, { timeout: 3000 }).toBeLessThan(angleAfterDown);
    await page.getByText('Inter').first().click();
    await expect(backBtn).toBeVisible();
    await expect(page.getByRole('button', { name: 'Activate', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Toggle favorite' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Download/i })).toHaveCount(0);
    await expect(page.getByText(/Weights & Variants/i)).toBeVisible();
    await expect(page.getByText('Hello Type').first()).toBeVisible();
    await page.getByRole('button', { name: 'Info', exact: true }).click();
    await expect(page.getByText(/Catalog Variants/i)).toBeVisible();
    await backBtn.click();
    await expect(backBtn).toHaveCount(0);
    await expect(page.getByPlaceholder('Search Google Fonts...')).toBeVisible();

    // Verify Settings & Diagnostics screen renders in main viewport (not modal) and returns cleanly via Back
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const settingsPane = page.getByTestId('settings-screen-view');
    await expect(settingsPane).toBeVisible();
    await expect(breadcrumb).toContainText('Settings & Diagnostics');
    await expect(settingsPane.getByText(/Re-activate fonts on launch/i)).toBeVisible();
    await expect(settingsPane.getByText(/Load active fonts on system startup/i)).toBeVisible();
    await expect(settingsPane.getByText(/Deactivate all fonts on quit/i)).toBeVisible();
    await expect(settingsPane.getByText(/Show weights & styles separately/i)).toBeVisible();
    await expect(settingsPane.getByText(/Keep deactivated Google Fonts cached/i)).toBeVisible();
    await expect(settingsPane.getByText(/Minimize to system tray on close/i)).toBeVisible();
    const backupSyncSection = settingsPane.getByTestId('backup-sync-section');
    await expect(backupSyncSection).toBeVisible();
    await expect(backupSyncSection.getByRole('button', { name: 'Export Backup' })).toBeVisible();
    await expect(backupSyncSection.getByRole('button', { name: 'Import Backup' })).toBeVisible();
    await expect(backupSyncSection.getByRole('button', { name: 'Choose Sync File' })).toBeVisible();
    await expect(backupSyncSection.getByRole('button', { name: 'Sync Now' })).toBeDisabled();
    await expect(settingsPane.getByText(/^Fontastic v/i)).toBeVisible();
    await expect(settingsPane.getByText(/Folders: \d+/i)).toHaveCount(0);
    await settingsPane.getByRole('button', { name: 'dark', exact: true }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    const checkedSwitch = settingsPane.locator('[role="switch"][aria-checked="true"]').first();
    const switchColors = await checkedSwitch.evaluate((el) => {
      const thumb = el.firstElementChild as HTMLElement | null;
      return {
        track: window.getComputedStyle(el).backgroundColor,
        thumb: thumb ? window.getComputedStyle(thumb).backgroundColor : '',
      };
    });
    expect(switchColors.track).not.toBe(switchColors.thumb);
    await settingsPane.getByRole('button', { name: 'Copy Diagnostics' }).click();
    await expect(toastStatus).toBeVisible();
    const darkToast = await readToastAppearance(toastStatus);
    expect(darkToast.bg).not.toBe(darkToast.bodyBg);
    expect(darkToast.rgba[3]).toBe(255);
    expect(darkToast.rgba[1]).toBeGreaterThan(darkToast.rgba[0]);
    expect(darkToast.rgba[1]).toBeGreaterThan(darkToast.rgba[2]);
    await toastStatus.getByRole('button', { name: 'Dismiss notification' }).click();
    await expect(toastStatus).toHaveCount(0);
    await settingsPane.getByRole('button', { name: 'Check for Updates' }).click();
    await expect(settingsPane.getByText(/already on the latest build/i)).toBeVisible();
    const updateToast = page
      .getByRole('status')
      .filter({ hasText: /already on the latest build/i });
    await expect(updateToast).toBeVisible();
    await updateToast.getByRole('button', { name: 'Dismiss notification' }).click();
    await settingsPane.getByRole('button', { name: 'light', exact: true }).click();
    await expect(page.locator('html')).toHaveClass(/light/);
    await backBtn.click();
    await expect(settingsPane).toHaveCount(0);

    // Active Fonts section shows active fonts count in Footer
    await page
      .getByRole('navigation', { name: 'Library Views' })
      .getByRole('button', { name: 'Active Fonts', exact: true })
      .click();
    await expect(page.getByTestId('footer-fonts-count')).toContainText(
      /Active Fonts.*0 active fonts/
    );

    // Verify Corrupt Files view shows corrupt.ttf
    await page.getByRole('button', { name: /Corrupt Files/i }).click();
    await expect(page.getByText('corrupt.ttf', { exact: true })).toBeVisible();

    // Test bulk folder activation shows live indicator with LogoSpinner + Cancel button and cancels cleanly
    const bulkDir = path.join(tempDir, 'bulk-fonts');
    fs.mkdirSync(bulkDir, { recursive: true });
    const fixtureBytes = fs.readFileSync(path.join(fixturesDir, 'TestFont-Regular.ttf'));
    for (let i = 0; i < 1200; i++) {
      fs.writeFileSync(
        path.join(bulkDir, `BulkTestFont-${String(i).padStart(4, '0')}.ttf`),
        fixtureBytes
      );
    }
    const bulkScanRes = await page.evaluate(async (dirPath) => {
      const folder = await window.electronAPI.folders.add(dirPath, false);
      return await window.electronAPI.folders.scan(folder.id, folder.path);
    }, bulkDir);
    expect(bulkScanRes.total).toBe(1200);

    await page.reload();
    await page.waitForLoadState('domcontentloaded');

    const bulkFolderBtn = page
      .locator('aside')
      .getByRole('button', { name: 'bulk-fonts', exact: true });
    await expect(bulkFolderBtn).toBeVisible({ timeout: 10_000 });
    await bulkFolderBtn.click();
    await expect(page.getByTestId('footer-fonts-count')).toContainText('bulk-fonts');
    await expect(page.getByTestId('footer-fonts-count')).toContainText('1200 fonts');
    await page
      .locator('aside')
      .getByRole('button', { name: 'More actions for bulk-fonts' })
      .click();
    const folderMenu = page.getByRole('menu', { name: 'Actions for bulk-fonts' });
    await expect(folderMenu).toBeVisible();
    await expect(folderMenu.locator('svg')).toHaveCount(0);
    await expect(folderMenu.getByRole('textbox')).toHaveCount(0);
    await folderMenu.getByRole('menuitem', { name: 'Activate fonts' }).click();

    const activationBanner = page.getByTestId('activation-progress-banner');
    await expect(activationBanner).toBeVisible();
    await expect(activationBanner.getByRole('status', { name: 'Loading' })).toBeVisible();
    const cancelActivationBtn = activationBanner.getByRole('button', {
      name: 'Cancel font activation',
    });
    await expect(cancelActivationBtn).toBeVisible();
    await cancelActivationBtn.click();
    await expect(activationBanner).toHaveCount(0, { timeout: 10_000 });
    const cancelToast = page.getByRole('status').filter({ hasText: /Activation cancelled/i });
    await expect(cancelToast).toBeVisible();
    const infoToast = await readToastAppearance(cancelToast);
    expect(infoToast.bg).not.toBe(infoToast.bodyBg);
    expect(infoToast.rgba[3]).toBe(255);

    expect(pageErrors).toEqual([]);
  } finally {
    await electronApp.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('Production lockdown blocks DevTools button, IPC, shortcuts, and programmatic opening', async () => {
  const { electronApp, tempDir } = await launchIsolatedApp({ FONTASTIC_PRODUCTION: '1' });

  try {
    const page = await electronApp.firstWindow();
    await page.waitForLoadState('domcontentloaded');

    const getStartedBtn = page.getByRole('button', { name: 'Get Started' });
    await expect(getStartedBtn).toBeVisible({ timeout: 10_000 });
    await getStartedBtn.click();

    await expect(page.getByRole('button', { name: 'Toggle Developer Tools' })).toHaveCount(0);
    await expect(page.getByPlaceholder(/Search fonts/i)).toBeVisible();
    await expect(page.getByTestId('footer-fonts-count')).toBeVisible();

    const apiEnabled = await page.evaluate(() => window.electronAPI.app.isDevToolsEnabled());
    expect(apiEnabled).toBe(false);

    const apiToggle = await page.evaluate(() => window.electronAPI.app.toggleDevTools());
    expect(apiToggle).toBe(false);

    await page.keyboard.press('F12');
    await page.keyboard.press('Control+Shift+I');
    await page.keyboard.press('Control+Shift+J');
    await page.keyboard.press('Control+Shift+C');

    const isOpened = await electronApp.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows()[0];
      win?.webContents.openDevTools();
      return Boolean(win?.webContents.isDevToolsOpened());
    });
    expect(isOpened).toBe(false);
  } finally {
    await electronApp.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('Headless --startup-reactivate mode exits cleanly without creating a window', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fontastic-startup-e2e-'));
  const userDataDir = path.join(tempDir, 'userdata');
  const logDir = path.join(tempDir, 'logs');
  fs.mkdirSync(userDataDir, { recursive: true });

  const env: Record<string, string> = {};
  for (const [key, val] of Object.entries(process.env)) {
    if (val !== undefined && key !== 'ELECTRON_RUN_AS_NODE') {
      env[key] = val;
    }
  }
  env.APPDATA = tempDir;
  env.FONTASTIC_USER_DATA_DIR = userDataDir;
  env.FONTASTIC_DB_PATH = path.join(tempDir, 'startup.sqlite');
  env.FONTASTIC_LOG_DIR = logDir;
  env.FONTASTIC_ACTIVATION_CACHE_DIR = path.join(tempDir, 'activated-fonts');
  env.FONTASTIC_GOOGLE_CACHE_DIR = path.join(tempDir, 'google-fonts-cache');

  const req = createRequire(path.join(process.cwd(), 'package.json'));
  const electronBinary = req('electron') as unknown as string;

  try {
    const out = execFileSync(
      electronBinary,
      [
        '.',
        '--startup-reactivate',
        `--user-data-dir=${userDataDir}`,
        '--no-sandbox',
        '--disable-gpu',
      ],
      { env, timeout: 15_000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    );
    expect(fs.existsSync(path.join(tempDir, 'startup.sqlite'))).toBe(true);
    const logPath = path.join(logDir, 'main.log');
    const logContent = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '';
    expect(`${out}\n${logContent}`).toMatch(/Startup reactivation restored/i);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
