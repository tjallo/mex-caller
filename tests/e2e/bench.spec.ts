import { expect, test } from '@playwright/test';

test('the speed test runs every model in a worker and lists the results', async ({ page }) => {
  test.setTimeout(180_000);
  const origin = new URL(test.info().project.use.baseURL ?? '').origin;
  const elsewhere: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith('http') && url.origin !== origin) elsewhere.push(url.href);
  });

  await page.goto('./#/bench?quick');
  await page.getByRole('button', { name: 'Start test' }).click();
  await expect(page.getByRole('status')).toContainText('Step');
  await expect(page.getByRole('button', { name: 'Copy results' })).toBeVisible({
    timeout: 170_000,
  });

  const text = (await page.locator('pre').textContent()) ?? '';
  test.info().annotations.push({ type: 'results', description: text });
  for (const phase of text.split('Long run')) {
    for (const size of [320, 416, 640]) {
      for (const precision of ['FP32', 'INT8']) {
        expect(phase).toMatch(new RegExp(`${size} px ${precision} CPU: median \\d+ ms`));
      }
    }
  }
  expect(elsewhere).toEqual([]);
});
