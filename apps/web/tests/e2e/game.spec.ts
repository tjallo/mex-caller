import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { BOTH, calls, enterDice as dice, open, pickDice, show } from './table';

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
  await expect(game).toContainText('Anna, the Knight, drinks 5 sips');
  // It was 5-4: tap the score to correct it. Then nobody drinks.
  await page.getByRole('button', { name: '500, tap to correct' }).click();
  await pickDice(page, '54');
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
  await tap(page, 'Continue the game', 'Ready');
  await expect(game).toContainText('Cas, throw 1 of 3');
  await expect(game).toContainText('Round 2');
});

test('ends by itself after the round in which somebody has 20 sips', async ({ page }) => {
  await open(page, './', async () => {
    await page.getByRole('button', { name: 'Play a game' }).click();
    for (const name of ['Anna', 'Bob']) {
      await page.getByLabel('Name').fill(name);
      await tap(page, 'Add');
    }
    await page.getByLabel('The game ends').selectOption('when someone has 20 sips');
    await tap(page, "Let's play");
  });
  const game = page.getByRole('region', { name: 'Game' });
  await expect(game).toContainText('Round 1, until 20 sips');
  await dice(page, '11');
  await dice(page, '66');
  await dice(page, '66');
  await dice(page, '66');
  await expect(game).not.toContainText('the last one');
  await dice(page, '66');
  // Anna has 24, but the round goes on.
  await expect(game).toContainText('Round 1, the last one');
  await tap(page, "I'm done");
  await expect(game).toContainText('The game is over');
  await expect(game).toContainText('Anna and Bob');
  await expect(game).toContainText('Anna reached 20 sips');
  await expect(page.getByRole('button', { name: 'Next round' })).toBeHidden();

  // The last throw was wrong: it was 6-5.
  await tap(page, 'Correct the last throw');
  await pickDice(page, '65');
  await expect(game).toContainText('Bob, throw 3 of 3');
  await tap(page, "I'm done");
  // 18 sips, so there is another round.
  await tap(page, 'Next round');
  await expect(game).toContainText('Round 2, until 20 sips');
  await dice(page, '66');
  await tap(page, "I'm done");
  await dice(page, '65');
  await tap(page, "I'm done", 'See the final score');

  await expect(page.getByRole('dialog', { name: 'Overview' })).toContainText('2 rounds');
  await tap(page, 'Rematch');
  await expect(game).toContainText('Round 1, until 20 sips');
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
  await tap(page, 'Continue the game', 'Ready');
  await expect(page.locator('video')).toBeVisible();
  await show(page, { one: [220, 20], two: true });
  await page.waitForTimeout(3000);
  await expect(game).toContainText('Cas, throw 1 of 1');
  expect(await calls(page)).toBe(0);

  await tap(page, 'Menu', 'End the game', 'Yes, end the game');
  await expect(game).toBeHidden();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Play a game' })).toBeVisible();
});

test('shows who drank what, shares it as a picture and starts a rematch', async ({ page }) => {
  // Without a share menu, the picture is saved.
  await page.addInitScript(() => Reflect.deleteProperty(Navigator.prototype, 'canShare'));
  await open(page, './', setUp);
  const game = page.getByRole('region', { name: 'Game' });
  const overview = page.getByRole('dialog', { name: 'Overview' });

  await tap(page, 'Menu');
  await expect(page.getByRole('button', { name: 'Who drank what?' })).toBeDisabled();
  await tap(page, 'Close');
  // Anna throws mex, so everybody has one throw. Bob is stuck and drinks 2.
  await dice(page, '21');
  await dice(page, '32');
  await dice(page, '65');
  await tap(page, 'Menu');
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await menu.getByRole('button', { name: 'Who drank what?' }).click();
  await expect(overview.getByRole('listitem').first()).toHaveText('Bob 2 sips');
  await expect(overview).toContainText('Most mexes');
  await tap(page, 'Close');
  await expect(overview).toBeHidden();

  await tap(page, 'Menu', 'End the game', 'Yes, end the game');
  await expect(overview).toContainText('1 round');
  await expect(overview).toContainText('Bob, 2 sips in round 1');
  const saved = page.waitForEvent('download');
  await tap(page, 'Share as a picture');
  const picture = readFileSync(await (await saved).path());
  expect(picture.subarray(1, 4).toString()).toBe('PNG');
  expect(picture.length).toBeGreaterThan(10_000);

  await tap(page, 'Rematch');
  await expect(overview).toBeHidden();
  await expect(game).toContainText('Bob, throw 1 of 3');
  await expect(game).toContainText('Round 1');

  // The second game of the evening: Bob is stuck again, and drinks 1.
  await dice(page, '32');
  await tap(page, 'Stuck!');
  for (const faces of ['65', '64']) {
    await dice(page, faces);
    await tap(page, "I'm done");
  }
  await tap(page, 'Who drank what?');
  await expect(overview.getByRole('listitem').first()).toHaveText(/^Bob\s*1\s*3$/);
  await expect(page.getByRole('button', { name: 'Start a new evening' })).toBeHidden();
  await tap(page, 'Close', 'Menu', 'End the game', 'Yes, end the game');
  await expect(overview).toContainText('Bob, 3 sips in 2 games');
  await tap(page, 'Close');

  // Without a rematch and after a reload, the evening still goes on.
  await page.reload();
  await tap(page, 'Play a game', "Let's play", 'Ready');
  await expect(page.getByText('Loading the dice reader')).toBeHidden({ timeout: 30_000 });
  await dice(page, '11');
  await dice(page, '22');
  await tap(page, 'Menu', 'End the game', 'Yes, end the game');
  await expect(overview).toContainText('in 3 games');
  await tap(page, 'Start a new evening', 'Yes, count from zero');
  await expect(overview).not.toContainText('evening');
});
