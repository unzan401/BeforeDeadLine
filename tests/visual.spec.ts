import { expect, test } from '@playwright/test';
import { PNG } from 'pngjs';

type CanvasSample = {
  ok: boolean;
  reason: string;
  variance?: number;
  colorBuckets?: number;
};

async function sampleCanvas(page: import('@playwright/test').Page): Promise<CanvasSample> {
  const canvas = page.locator('#game-canvas');
  const box = await canvas.boundingBox();
  if (!box || box.width < 32 || box.height < 32) {
    return { ok: false, reason: 'canvas-too-small' };
  }

  const buffer = await canvas.screenshot();
  const png = PNG.sync.read(buffer);
  let min = 255;
  let max = 0;
  let alphaPixels = 0;
  const buckets = new Set<string>();
  const stride = Math.max(1, Math.floor((png.width * png.height) / 4096));

  for (let pixel = 0; pixel < png.width * png.height; pixel += stride) {
    const offset = pixel * 4;
    const r = png.data[offset];
    const g = png.data[offset + 1];
    const b = png.data[offset + 2];
    const a = png.data[offset + 3];
    min = Math.min(min, r, g, b);
    max = Math.max(max, r, g, b);
    if (a > 0) alphaPixels += 1;
    buckets.add(`${r >> 4},${g >> 4},${b >> 4},${a >> 6}`);
  }

  const variance = max - min;
  return {
    ok: alphaPixels > 256 && (variance > 8 || buckets.size > 3),
    reason: 'sampled',
    variance,
    colorBuckets: buckets.size,
  };
}

test('renders 3D desk backdrop, 2D app UI, 3-state specs, and mobile auto-shrink', async ({ page }, testInfo) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await expect(page.locator('#game-canvas')).toBeVisible();
  await page.waitForFunction(() => (window.__THREE_GAME_DIAGNOSTICS__?.frame ?? 0) > 10);

  const sample = await sampleCanvas(page);
  expect(sample, JSON.stringify(sample)).toMatchObject({ ok: true });

  // Product lineup visible on title screen
  await expect(page.locator('[data-product-id="calculator"]')).toBeVisible();
  await expect(page.locator('[data-product-id="minesweeper"]')).toBeEnabled();
  await expect(page.locator('[data-product-id="pomodoro"]')).toBeDisabled();

  // Start Day 1
  await page.locator('#btn-start-game').click();
  await expect(page.locator('#qa-workspace')).toBeVisible();
  await expect(page.locator('#btn-approve')).toBeDisabled();

  // Click 2D calculator key '5'
  await page.locator('[data-calc-key="5"]').click();
  await expect(page.locator('#calc-2d-display')).toHaveText('5');

  const isMobile = testInfo.project.name.includes('mobile');
  if (isMobile) {
    // Tapping the 2D tablet keeps the spec drawer open until user clicks collapse
    await expect(page.locator('#qa-workspace')).not.toHaveClass(/mob-collapsed/);

    // Explicit collapse / restore via button
    await page.locator('#btn-mob-collapse').click();
    await expect(page.locator('#qa-workspace')).toHaveClass(/mob-collapsed/);
    await page.locator('#btn-mob-collapse').click();
    await expect(page.locator('#qa-workspace')).not.toHaveClass(/mob-collapsed/);

    // Expand spec drawer to max height so player can read all items without scrolling
    await page.locator('#btn-mob-expand').click();
    await expect(page.locator('#qa-workspace')).toHaveClass(/mob-expanded/);
    await page.locator('#btn-mob-expand').click();
    await expect(page.locator('#qa-workspace')).not.toHaveClass(/mob-expanded/);
  }

  // Test 3-state cycle on SPEC-101: none -> pass -> fail -> none
  const row101 = page.locator('#spec-row-SPEC-101');
  await row101.click();
  await expect(row101).toHaveClass(/state-pass/);
  await row101.click();
  await expect(row101).toHaveClass(/state-fail/);
  await row101.click();
  await expect(row101).toHaveClass(/state-none/);

  // Approve stays disabled until ALL items are marked pass
  await expect(page.locator('#btn-approve')).toBeDisabled();

  const screenshot = await page.screenshot({ fullPage: true });
  await testInfo.attach(`${testInfo.project.name}-active-play`, {
    body: screenshot,
    contentType: 'image/png',
  });

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
