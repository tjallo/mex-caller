import { expect, test } from '@playwright/test';
import { BOTH, calls, open, pickDice, show, startCalling } from './table';

test('calls a throw once, a kept die, and not a hand passing over', async ({ page }) => {
  await open(page);
  const status = page.getByRole('status').first();
  await expect(status).toContainText('Throw the dice');

  await show(page, BOTH);
  await expect(status).toContainText('MEX!');
  await page.waitForTimeout(1500);
  expect(await calls(page)).toBe(1);

  // A hand covers one die for a moment.
  await show(page, { one: null, two: true });
  await page.waitForTimeout(700);
  await show(page, BOTH);
  await page.waitForTimeout(2000);
  expect(await calls(page)).toBe(1);

  // The 2 stays, the 1 is thrown again and lands elsewhere: the same score, a new call.
  await show(page, { one: null, two: true });
  await page.waitForTimeout(700);
  await show(page, { one: [220, 20], two: true });
  await expect.poll(() => calls(page)).toBe(2);
});

test('keeps a correction until the next throw', async ({ page }) => {
  await open(page);
  const status = page.getByRole('status').first();
  await show(page, BOTH);
  await page.getByRole('button', { name: 'MEX, tap to correct' }).click();
  await expect(page.getByRole('dialog')).toContainText('Tap the first die');
  await pickDice(page, '53');
  await expect(status).toContainText('53');
  await page.waitForTimeout(1500);
  await expect(status).toContainText('53');
  expect(await calls(page)).toBe(2);

  await show(page, { one: null, two: false });
  await page.waitForTimeout(1500);
  await show(page, BOTH);
  await expect(status).toContainText('MEX!');
  expect(await calls(page)).toBe(3);
});

test('stays silent with three dice', async ({ page }) => {
  await open(page);
  const status = page.getByRole('status').first();
  await show(page, { ...BOTH, third: true });
  await expect(status).toContainText('more than two dice');
  expect(await calls(page)).toBe(0);
  await show(page, BOTH);
  await expect(status).toContainText('MEX!');
});

test('the debug view shows what the model sees, and saves a picture', async ({ page }) => {
  await open(page, './?debug=1');
  await show(page, BOTH);
  const debug = page.getByRole('region', { name: 'Debug' });
  await expect(page.locator('.box')).toHaveCount(2);
  await expect(debug).toContainText('called');
  await expect(debug).toContainText(/[1-9]\d* ms/);
  test.info().annotations.push({ type: 'debug', description: await debug.innerText() });

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save this picture' }).click();
  expect((await download).suggestedFilename()).toMatch(/^mex-.*-read-(12|21)\.jpg$/);
});

test('muting stays on after a reload', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Mute' }).click();
  await show(page, BOTH);
  await expect(page.getByRole('status').first()).toContainText('MEX!');
  expect(await calls(page)).toBe(0);
  await page.reload();
  await startCalling(page);
  await page.getByRole('button', { name: 'Ready' }).click();
  await expect(page.getByRole('button', { name: 'Mute', pressed: true })).toBeVisible();
});

test('the acceptance test counts calls, and survives a reload', async ({ page }) => {
  await open(page, './#/test');
  const panel = page.getByRole('region', { name: 'Acceptance test' });
  await show(page, BOTH);
  await expect(panel).toContainText('Throw 1 of 100: 1 right, 0 not');
  await page.getByRole('button', { name: 'Wrong score' }).click();
  await page.getByRole('button', { name: 'No call or "?"' }).click();
  await expect(panel).toContainText('Throw 2 of 100: 0 right, 2 not');
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByRole('button', { name: 'Copy results' }).click();
  await expect(panel).toContainText('right 1 of 1 throws');
  await page.reload();
  await startCalling(page);
  await expect(panel).toContainText('Throw 1 of 100: 1 right');
});

test('the camera comes back after the phone took it away', async ({ page }) => {
  await open(page);
  const video = page.locator('video');
  await expect(video).toBeVisible();
  await video.evaluate((element: HTMLVideoElement) => {
    const track = (element.srcObject as MediaStream).getVideoTracks()[0];
    track?.stop();
    track?.dispatchEvent(new Event('ended'));
  });
  await show(page, BOTH);
  await expect(page.getByRole('status').first()).toContainText('MEX!');
});

test('the first throw ends the aiming', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 780 });
  await open(page);
  await page.getByRole('button', { name: 'Aim the camera' }).click();
  await expect(page.getByRole('button', { name: 'Ready' })).toBeVisible();
  await show(page, BOTH);
  await expect(page.getByRole('status').first()).toContainText('MEX!');
  await expect(page.getByRole('button', { name: 'Ready' })).toBeHidden();
});
