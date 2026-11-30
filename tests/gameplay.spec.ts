import { expect, test } from '@playwright/test';

test('completes all 4 sprints with accurate bug rejections, out-of-spec NaN awareness, and citations', async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== 'desktop-chrome',
    'Full 4-sprint desktop keyboard & checklist QA flow.',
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

  // Start Day 1
  await page.locator('#btn-start-game').click();
  await expect(page.locator('#hud-build')).toHaveText('Build v0.1');

  // Day 1 Build v0.1: 1+1=11, C fails
  await pressSeq(['1', '+', '1', 'Enter']);
  await expect.poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay)).toBe('11');
  await pressSeq(['c']);
  await expect.poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay)).toBe('ERR: C_UNDEF');

  // Select SPEC-103 and SPEC-104 and Reject
  await page.locator('#chk-SPEC-103').check();
  await page.locator('#chk-SPEC-104').check();
  await page.locator('#btn-reject').click();

  // Wait for Build v0.2
  await expect(page.locator('#hud-build')).toHaveText('Build v0.2 (Hotfix)', { timeout: 6000 });

  // Verify 1+2=NaN (out of spec!), 1+1=2 (in spec!), C=0
  await pressSeq(['1', '+', '2', 'Enter']);
  await expect.poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay)).toBe('NaN');
  await pressSeq(['c', '1', '+', '1', 'Enter']);
  await expect.poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay)).toBe('2');

  // Test HR Citation on false reject before approving
  await page.locator('#chk-SPEC-103').check();
  await page.locator('#btn-reject').click();
  await expect(page.locator('#toast-banner')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.kpi)).toBe(2);
  await page.locator('#chk-SPEC-103').uncheck();

  // Approve Build v0.2
  await page.locator('#btn-approve').click();
  await expect(page.locator('#modal-clear')).toBeVisible({ timeout: 6000 });
  await page.locator('#btn-next-level').click();

  // Day 2 Build v0.3: 7+8=NaN, 0=undefined
  await expect(page.locator('#hud-build')).toHaveText('Build v0.3');
  await pressSeq(['7', '+', '8', 'Enter']);
  await expect.poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay)).toBe('NaN');
  await pressSeq(['c', '0']);
  await expect.poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay)).toBe('undefined');

  await page.locator('#chk-SPEC-201').check();
  await page.locator('#chk-SPEC-202').check();
  await page.locator('#chk-SPEC-204').check();
  await page.locator('#btn-reject').click();

  await expect(page.locator('#hud-build')).toHaveText('Build v0.4 (Hotfix)', { timeout: 6000 });
  await pressSeq(['7', '+', '8', 'Enter']);
  await expect.poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay)).toBe('15');
  await page.locator('#btn-approve').click();
  await expect(page.locator('#modal-clear')).toBeVisible({ timeout: 6000 });
  await page.locator('#btn-next-level').click();

  // Day 3 Build v0.5: 0.1+0.2, 8/0=Infinity, Backspace wipes all
  await expect(page.locator('#hud-build')).toHaveText('Build v0.5');
  await pressSeq(['0', '.', '1', '+', '0', '.', '2', 'Enter']);
  await expect
    .poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay))
    .toBe('0.30000000000000004');
  await pressSeq(['c', '8', '/', '0', 'Enter']);
  await expect.poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay)).toBe('Infinity');
  await pressSeq(['c', '1', '2', '3', 'Backspace']);
  await expect.poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay)).toBe('0');

  await page.locator('#chk-SPEC-302').check();
  await page.locator('#chk-SPEC-303').check();
  await page.locator('#chk-SPEC-304').check();
  await page.locator('#btn-reject').click();

  // Day 3 Build v0.6: Regression on multiply!
  await expect(page.locator('#hud-build')).toHaveText('Build v0.6 (Hotfix)', { timeout: 6000 });
  await pressSeq(['1', '2', '*', '3', 'Enter']);
  await expect.poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay)).toBe('15');
  await page.locator('#chk-SPEC-301').check();
  await page.locator('#btn-reject').click();

  // Day 3 Build v0.7: Clean!
  await expect(page.locator('#hud-build')).toHaveText('Build v0.7 (RC1)', { timeout: 6000 });
  await pressSeq(['1', '2', '*', '3', 'Enter']);
  await expect.poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay)).toBe('36');
  await page.locator('#btn-approve').click();
  await expect(page.locator('#modal-clear')).toBeVisible({ timeout: 6000 });
  await page.locator('#btn-next-level').click();

  // Day 4 Build v0.8: ± and % broken
  await expect(page.locator('#hud-build')).toHaveText('Build v0.8');
  await pressSeq(['5', '0', '%']);
  await expect.poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay)).toBe('5000');
  await page.locator('#chk-SPEC-401').check();
  await page.locator('#chk-SPEC-402').check();
  await page.locator('#btn-reject').click();

  // Day 4 Build v1.0 Gold Master
  await expect(page.locator('#hud-build')).toHaveText('Build v1.0 (Gold Master)', { timeout: 6000 });
  await pressSeq(['5', '0', '%']);
  await expect.poll(() => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.screenDisplay)).toBe('0.5');
  await page.locator('#btn-approve').click();
  await expect(page.locator('#modal-victory')).toBeVisible({ timeout: 6000 });

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
