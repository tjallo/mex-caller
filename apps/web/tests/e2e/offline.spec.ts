import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });

test('works without internet after the first visit', async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.goto('./');
  await expect(page.getByText('works without internet')).toBeVisible({ timeout: 60_000 });

  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('button', { name: 'Die 1' })).toBeVisible();
  await expect(page.getByText('Loading the dice reader')).toBeHidden({ timeout: 30_000 });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Die 2' }).click();
  await page.getByRole('button', { name: 'Die 1' }).click();
  await expect(page.getByRole('status').first()).toContainText('MEX!');

  await page.goto('./#/bench'); // the app reloads itself
  await expect(page.getByRole('heading', { name: 'Speed test' })).toBeVisible();
});
