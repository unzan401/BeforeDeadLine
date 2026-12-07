import { expect, test } from '@playwright/test';

test('completes all 3 Minesweeper sprints catching NaN, unlock-after-mine, flag, flood-fill, and win-check bugs', async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== 'desktop-chrome',
    'Full 3-sprint Minesweeper QA flow.',
  );
  test.setTimeout(90_000);

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await page.waitForFunction(() => (window.__THREE_GAME_DIAGNOSTICS__?.frame ?? 0) > 10);

  const markPass = async (specIds: string[]) => {
    for (const id of specIds) {
      await page.locator(`#spec-row-${id}`).click();
    }
  };

  const markFail = async (specIds: string[]) => {
    for (const id of specIds) {
      const row = page.locator(`#spec-row-${id}`);
      await row.click();
      await row.click();
    }
  };

  // Select Minesweeper product from lineup
  await page.locator('[data-product-id="minesweeper"]').click();
  await page.locator('#btn-start-game').click();
  await expect(page.locator('#hud-build')).toHaveText('Build v0.1');

  // Day 1 v0.1: adjacent cell (0,0) shows NaN, mine (0,1) shows 💥 but does not lock (1,0)
  await page.locator('#ms-cell-0-0').click();
  await expect(page.locator('#ms-cell-0-0')).toHaveText('NaN');
  await page.locator('#ms-cell-0-1').click();
  await expect(page.locator('#ms-cell-0-1')).toHaveText('💥');
  await page.locator('#ms-cell-1-0').click();
  await expect(page.locator('#ms-cell-1-0')).toHaveText('NaN');

  await markPass(['MS-101', 'MS-104']);
  await markFail(['MS-102', 'MS-103']);
  await page.locator('#btn-reject').click();

  // Day 1 v0.2: Clean MVP (out-of-spec flag shows undefined)
  await expect(page.locator('#hud-build')).toHaveText('Build v0.2 (Hotfix)', { timeout: 6000 });
  await page.locator('#ms-cell-0-0').click();
  await expect(page.locator('#ms-cell-0-0')).toHaveText('1');
  await markPass(['MS-101', 'MS-102', 'MS-103', 'MS-104']);
  await page.locator('#btn-approve').click();
  await expect(page.locator('#modal-clear')).toBeVisible({ timeout: 6000 });
  await page.locator('#btn-next-level').click();

  // Day 2 v0.3: Flagging does not decrement counter & flagged cell can still be revealed
  await expect(page.locator('#hud-build')).toHaveText('Build v0.3');
  await page.locator('#ms-2d-mode').click(); // Flag mode
  await page.locator('#ms-cell-0-1').click();
  await expect(page.locator('#ms-cell-0-1')).toHaveText('🚩');
  await expect(page.locator('#ms-2d-counter')).toHaveText('💣 04');
  await page.locator('#ms-2d-mode').click(); // Back to Reveal mode
  await page.locator('#ms-cell-0-1').click();
  await expect(page.locator('#ms-cell-0-1')).toHaveText('💥');

  await markPass(['MS-201', 'MS-203']);
  await markFail(['MS-202', 'MS-204']);
  await page.locator('#btn-reject').click();

  // Day 2 v0.4: Clean
  await expect(page.locator('#hud-build')).toHaveText('Build v0.4 (Hotfix)', { timeout: 6000 });
  await page.locator('#ms-2d-mode').click();
  await page.locator('#ms-cell-0-1').click();
  await expect(page.locator('#ms-2d-counter')).toHaveText('💣 03');
  await markPass(['MS-201', 'MS-202', 'MS-203', 'MS-204']);
  await page.locator('#btn-approve').click();
  await expect(page.locator('#modal-clear')).toBeVisible({ timeout: 6000 });
  await page.locator('#btn-next-level').click();

  // Day 3 v0.5: First click on (0,0) explodes 💥 & no flood fill
  await expect(page.locator('#hud-build')).toHaveText('Build v0.5');
  await page.locator('#ms-cell-0-0').click();
  await expect(page.locator('#ms-cell-0-0')).toHaveText('💥');
  await markPass(['MS-303', 'MS-304']);
  await markFail(['MS-301', 'MS-302']);
  await page.locator('#btn-reject').click();

  // Day 3 v0.6: Regression on win check
  await expect(page.locator('#hud-build')).toHaveText('Build v0.6 (Hotfix)', { timeout: 6000 });
  await page.locator('#ms-cell-0-0').click();
  await expect(page.locator('#ms-cell-0-0')).not.toHaveText('💥');
  await markPass(['MS-301', 'MS-302', 'MS-303']);
  await markFail(['MS-304']);
  await page.locator('#btn-reject').click();

  // Day 3 v0.7: Gold Master
  await expect(page.locator('#hud-build')).toHaveText('Build v0.7 (Gold Master)', { timeout: 6000 });
  await markPass(['MS-301', 'MS-302', 'MS-303', 'MS-304']);
  await page.locator('#btn-approve').click();
  await expect(page.locator('#modal-victory')).toBeVisible({ timeout: 6000 });

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
