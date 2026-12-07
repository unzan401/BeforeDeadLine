import { expect, test } from '@playwright/test';

test('completes all 4 sprints using 2D app, 3-state specs, and stamp popup', async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name !== 'desktop-chrome',
    'Full 4-sprint desktop keyboard & 3-state checklist QA flow.',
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

  const pressSeq = async (keys: string[]) => {
    for (const k of keys) await page.keyboard.press(k);
  };

  const markPass = async (specIds: string[]) => {
    for (const id of specIds) {
      await page.locator(`#spec-row-${id}`).click();
    }
  };

  const markFail = async (specIds: string[]) => {
    for (const id of specIds) {
      const row = page.locator(`#spec-row-${id}`);
      await row.click(); // pass
      await row.click(); // fail
    }
  };

  // Start Calculator Day 1
  await page.locator('#btn-start-game').click();
  await expect(page.locator('#hud-build')).toHaveText('Build v0.1');

  // Day 1 Build v0.1: 1+1=11, C fails
  await pressSeq(['1', '+', '1', 'Enter']);
  await expect(page.locator('#calc-2d-display')).toHaveText('11');
  await pressSeq(['c']);
  await expect(page.locator('#calc-2d-display')).toHaveText('ERR: C_UNDEF');

  await markPass(['SPEC-101', 'SPEC-102']);
  await markFail(['SPEC-103', 'SPEC-104']);
  await page.locator('#btn-reject').click();
  await expect(page.locator('#stamp-popup')).toBeVisible();

  // Wait for Build v0.2
  await expect(page.locator('#hud-build')).toHaveText('Build v0.2 (Hotfix)', { timeout: 6000 });

  // Verify 1+2=NaN (out of spec!), 1+1=2 (in spec!)
  await pressSeq(['1', '+', '2', 'Enter']);
  await expect(page.locator('#calc-2d-display')).toHaveText('NaN');
  await pressSeq(['c', '1', '+', '1', 'Enter']);
  await expect(page.locator('#calc-2d-display')).toHaveText('2');

  // Approve is disabled until all 4 are marked pass!
  await markPass(['SPEC-101', 'SPEC-102', 'SPEC-103']);
  await expect(page.locator('#btn-approve')).toBeDisabled();
  await markPass(['SPEC-104']);
  await expect(page.locator('#btn-approve')).toBeEnabled();
  await page.locator('#btn-approve').click();
  await expect(page.locator('#stamp-popup')).toBeVisible();

  await expect(page.locator('#modal-clear')).toBeVisible({ timeout: 6000 });
  await page.locator('#btn-next-level').click();

  // Day 2 Build v0.3: 7+8=NaN, 0=undefined
  await expect(page.locator('#hud-build')).toHaveText('Build v0.3');
  await pressSeq(['7', '+', '8', 'Enter']);
  await expect(page.locator('#calc-2d-display')).toHaveText('NaN');
  await pressSeq(['c', '0']);
  await expect(page.locator('#calc-2d-display')).toHaveText('undefined');

  await markPass(['SPEC-203']);
  await markFail(['SPEC-201', 'SPEC-202', 'SPEC-204']);
  await page.locator('#btn-reject').click();

  await expect(page.locator('#hud-build')).toHaveText('Build v0.4 (Hotfix)', { timeout: 6000 });
  await pressSeq(['7', '+', '8', 'Enter']);
  await expect(page.locator('#calc-2d-display')).toHaveText('15');
  await markPass(['SPEC-201', 'SPEC-202', 'SPEC-203', 'SPEC-204']);
  await page.locator('#btn-approve').click();
  await expect(page.locator('#modal-clear')).toBeVisible({ timeout: 6000 });
  await page.locator('#btn-next-level').click();

  // Day 3 Build v0.5
  await expect(page.locator('#hud-build')).toHaveText('Build v0.5');
  await pressSeq(['0', '.', '1', '+', '0', '.', '2', 'Enter']);
  await expect(page.locator('#calc-2d-display')).toHaveText('0.30000000000000004');
  await markFail(['SPEC-302', 'SPEC-303', 'SPEC-304']);
  await page.locator('#btn-reject').click();

  // Day 3 Build v0.6: Regression on multiply!
  await expect(page.locator('#hud-build')).toHaveText('Build v0.6 (Hotfix)', { timeout: 6000 });
  await pressSeq(['1', '2', '*', '3', 'Enter']);
  await expect(page.locator('#calc-2d-display')).toHaveText('15');
  await markFail(['SPEC-301']);
  await page.locator('#btn-reject').click();

  // Day 3 Build v0.7: Clean!
  await expect(page.locator('#hud-build')).toHaveText('Build v0.7 (RC1)', { timeout: 6000 });
  await markPass(['SPEC-301', 'SPEC-302', 'SPEC-303', 'SPEC-304', 'SPEC-305']);
  await page.locator('#btn-approve').click();
  await expect(page.locator('#modal-clear')).toBeVisible({ timeout: 6000 });
  await page.locator('#btn-next-level').click();

  // Day 4 Build v0.8
  await expect(page.locator('#hud-build')).toHaveText('Build v0.8');
  await pressSeq(['5', '0', '%']);
  await expect(page.locator('#calc-2d-display')).toHaveText('5000');
  await markFail(['SPEC-401', 'SPEC-402']);
  await page.locator('#btn-reject').click();

  // Day 4 Build v1.0 Gold Master
  await expect(page.locator('#hud-build')).toHaveText('Build v1.0 (Gold Master)', { timeout: 6000 });
  await pressSeq(['5', '0', '%']);
  await expect(page.locator('#calc-2d-display')).toHaveText('0.5');
  await markPass(['SPEC-401', 'SPEC-402', 'SPEC-403', 'SPEC-404', 'SPEC-405']);
  await page.locator('#btn-approve').click();
  await expect(page.locator('#modal-victory')).toBeVisible({ timeout: 6000 });

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
