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

test('the licences are one tap away', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Licences' }).click();
  await expect(page.getByRole('heading', { name: 'Licences' })).toBeVisible();
  await expect(page.getByText('Photos by mso3255')).toBeVisible();
  await page.getByText('MIT', { exact: true }).first().click();
  await expect(page.getByText('Permission is hereby granted').first()).toBeVisible();
  const files = await page
    .locator('a[href$=".txt"]')
    .evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href));
  expect(files.length).toBeGreaterThan(1);
  for (const file of new Set(files)) {
    expect((await page.request.get(file)).headers()['content-type']).toContain('text/plain');
  }
  await page.getByRole('link', { name: 'Back' }).click();
  await expect(page.getByRole('button', { name: 'Play a game' })).toBeVisible();
});

test('the rules are one tap away', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Rules' }).click();
  await expect(page.getByRole('heading', { name: 'Rules of Mexxen' })).toBeVisible();
  await expect(page.getByText('Mex, beats everything')).toBeVisible();
  await page.getByRole('link', { name: 'Back' }).click();
  await expect(page.getByRole('button', { name: 'Play a game' })).toBeVisible();
});
