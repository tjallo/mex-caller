import { expect, test } from '@playwright/test';
import { enterDice, startCalling } from './table';

test.use({ serviceWorkers: 'allow' });

test('works without internet after the first visit', async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.goto('./');
  await expect(page.getByText('works without internet')).toBeVisible({ timeout: 60_000 });

  await context.setOffline(true);
  await page.reload();
  await startCalling(page);
  await page.getByRole('button', { name: 'Ready' }).click();
  await expect(page.getByRole('button', { name: 'Enter dice' })).toBeVisible();
  await expect(page.getByText('Loading the dice reader')).toBeHidden({ timeout: 30_000 });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await enterDice(page, '21');
  expect(await page.evaluate(() => document.fonts.check('800 20px "Barlow Condensed"'))).toBe(true);
  await expect(page.getByRole('status').first()).toContainText('MEX!');

  await page.goto('./#/rules');
  await expect(page.getByRole('heading', { name: 'Rules of Mexxen' })).toBeVisible();
  await page.goto('./#/bench'); // the app reloads itself
  await expect(page.getByRole('heading', { name: 'Speed test' })).toBeVisible();
});
