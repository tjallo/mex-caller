import { expect, test, type Page } from '@playwright/test';
import { BOTH, calls, open, show } from './table';

async function setUp(page: Page) {
  await page.getByRole('button', { name: 'Play a game' }).click();
  for (const name of ['Bob', 'Anna', 'Cas']) {
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Move Anna up' }).click();
  await page.getByRole('button', { name: "Let's play" }).click();
}
const tap = async (page: Page, ...names: string[]) => {
  for (const name of names) await page.getByRole('button', { name, exact: true }).click();
};
/** Taps two dice, for example "54". */
const dice = (page: Page, faces: string) => tap(page, ...[...faces].map((face) => `Die ${face}`));

test('plays a round with the Knight, a point, stuck, a correction and undo', async ({ page }) => {
  await open(page, './', setUp);
  const game = page.getByRole('region', { name: 'Game' });
  await expect(game).toContainText('Anna, throw 1 of 3');

  await dice(page, '11');
  await expect(game).toContainText('Anna is now the Knight');
  await expect(game).toContainText('You may keep one of the dice');
  await dice(page, '31');
  await expect(game).toContainText('point with your elbow');
  await tap(page, 'Cas');
  await expect(game).toContainText('Cas drinks 1 sip');
  await expect(game).toContainText('Anna, throw 2 of 3');
  await dice(page, '65');
  await tap(page, "I'm done");
  await expect(game).toContainText('Bob, throw 1 of 3');

  await dice(page, '55');
  await expect(game).toContainText('Anna is the Knight and drinks 5 sips');
  // It was 5-4: tap the score to correct it. Then nobody drinks.
  await page.getByRole('button', { name: '500, tap to correct' }).click();
  await dice(page, '54');
  await expect(game).toContainText('Bob, throw 2 of 3');
  await expect(game).not.toContainText('drinks');
  await tap(page, "I'm done");

  await dice(page, '32');
  await tap(page, 'Stuck!');
  await expect(game).toContainText('Cas loses and drinks 1 sip');
  await tap(page, 'Undo');
  await expect(game).toContainText('Cas, throw 2 of 3');
  await tap(page, 'Stuck!', 'Next round');
  await expect(game).toContainText('Cas, throw 1 of 3');

  // The game survives a reload.
  await page.reload();
  await tap(page, 'Continue the game');
  await expect(game).toContainText('Cas, throw 1 of 3');
  await expect(game).toContainText('Round 2');
});

test('counts throws of the camera, and not again after a reload', async ({ page }) => {
  await open(page, './', setUp);
  const game = page.getByRole('region', { name: 'Game' });
  await show(page, BOTH);
  await expect(game).toContainText('Anna has MEX');
  await expect(game).toContainText('Everyone gets 1 throw this round');
  await expect(game).toContainText('Bob, throw 1 of 1');

  // Bob leaves the 2 of Anna on the table, which is not allowed. His throw still counts.
  await show(page, { one: null, two: true });
  await page.waitForTimeout(700);
  await show(page, { one: [220, 20], two: true });
  await expect(game).toContainText('not allowed to stay');
  await expect(game).toContainText('Cas, throw 1 of 1');
  expect(await calls(page)).toBe(2);

  await page.reload();
  await tap(page, 'Continue the game');
  await expect(page.locator('video')).toBeVisible();
  await show(page, { one: [220, 20], two: true });
  await page.waitForTimeout(3000);
  await expect(game).toContainText('Cas, throw 1 of 1');
  expect(await calls(page)).toBe(0);

  await tap(page, 'End the game', 'Yes, end the game');
  await expect(game).toBeHidden();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Play a game' })).toBeVisible();
});
