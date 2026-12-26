import { expect, test } from '@playwright/test';

test('the page loads with its assets', async ({ page }) => {
  const failed: string[] = [];
  page.on('response', (response) => {
    if (!response.ok()) failed.push(`${response.status()} ${response.url()}`);
  });

  await page.goto('./');

  await expect(page.getByRole('heading', { name: 'mex-caller' })).toBeVisible();
  await expect(page.getByText(/^Version \d+\.\d+\.\d+$/)).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(failed).toEqual([]);
});
