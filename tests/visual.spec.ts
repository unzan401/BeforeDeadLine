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

test('renders a nonblank interactive 3D QA desk canvas and responds to input', async ({ page }, testInfo) => {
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

  // Enter Day 1 gameplay
  await page.locator('#btn-start-game').click();
  await expect(page.locator('#qa-workspace')).toBeVisible();

  // Exercise 3D calculator directly via canvas raycast click on key '5'
  const box = await page.locator('#game-canvas').boundingBox();
  expect(box).not.toBeNull();
  if (box) {
    const isMobile = testInfo.project.name.includes('mobile');
    const clickX = box.x + box.width * (isMobile ? 0.425 : 0.5);
    const clickY = box.y + box.height * (isMobile ? 0.365 : 0.58);
    if (isMobile) {
      await page.touchscreen.tap(clickX, clickY);
    } else {
      await page.mouse.click(clickX, clickY);
    }
    await expect
      .poll(async () => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay ?? '0'))
      .toBe('5');
  }

  // Reset run cleanly via menu so Build v0.1 starts from '0', then test 1 + 1 =
  await page.locator('#btn-menu').click();
  await page.locator('#btn-start-game').click();
  await page.keyboard.press('1');
  await page.keyboard.press('+');
  await page.keyboard.press('1');
  await page.keyboard.press('Enter');

  await expect
    .poll(async () => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay ?? ''))
    .toBe('11');

  const screenshot = await page.screenshot({ fullPage: true });
  await testInfo.attach(`${testInfo.project.name}-active-play`, {
    body: screenshot,
    contentType: 'image/png',
  });

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
