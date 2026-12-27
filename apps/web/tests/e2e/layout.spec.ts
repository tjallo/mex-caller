import { expect, test, type Page } from '@playwright/test';
import { enterDice, pickDice, startCalling } from './table';

/** Portrait phones, a scoreboard on a laptop, and one on a tablet. */
const SIZES = [
  { width: 360, height: 640 },
  { width: 412, height: 780 },
  { width: 1024, height: 768 },
  { width: 1366, height: 720 },
];
const LONG = 'Jan-Willem de Groot';

// Text that is still growing would look cut off.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

/** At every size, nothing scrolls, and nothing that can be tapped or must be read is cut off. */
async function expectToFit(page: Page, screen: string) {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expectToFitNow(page, `${screen} at ${size.width}x${size.height}`);
  }
}

async function expectToFitNow(page: Page, screen: string) {
  const problems = await page.evaluate(() => {
    const found: string[] = [];
    const root = document.documentElement;
    if (root.scrollHeight > innerHeight || root.scrollWidth > innerWidth) {
      found.push(`the page is ${root.scrollWidth}x${root.scrollHeight}`);
    }
    const display = document.querySelector('.display');
    const height = display?.getBoundingClientRect().height ?? Infinity;
    if (height < 88) found.push(`the display is only ${height} high`);
    for (const element of document.querySelectorAll('button, .display b, section p, header *')) {
      // These lists scroll by themselves.
      if (element.closest('ol, .targets')) continue;
      const box = element.getBoundingClientRect();
      if (box.width === 0) continue;
      const isCut =
        box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1;
      if (isCut) found.push(`cut off: ${element.outerHTML.slice(0, 80)}`);
    }
    return found;
  });
  expect(problems, screen).toEqual([]);
}

async function startGame(page: Page, players: string[]) {
  await page.addInitScript((names) => {
    localStorage.setItem('mex-caller.players', JSON.stringify(names));
  }, players);
  await page.goto('./');
  await expectToFit(page, 'start');
  await page.getByRole('button', { name: 'Play a game' }).click();
  await expectToFit(page, 'players');
  await page.getByRole('button', { name: "Let's play" }).click();
}

test('calling scores fits', async ({ page }) => {
  await page.goto('./');
  await startCalling(page);
  await expect(page.locator('video')).toBeVisible();
  await expectToFit(page, 'aim');
  await page.getByRole('button', { name: 'Ready' }).click();
  await expectToFit(page, 'ready');
  await enterDice(page, '21');
  await expectToFit(page, 'mex');
  await page.getByRole('button', { name: 'Enter dice' }).click();
  await expectToFit(page, 'dice');
});

for (const count of [2, 20]) {
  test(`a game with ${count} players fits`, async ({ page }) => {
    const others = Array.from({ length: count - 1 }, (_, index) => `${LONG}${index}`.slice(-20));
    await startGame(page, [LONG, ...others]);
    await page.getByRole('button', { name: 'Ready' }).click();
    await expect(page.getByText('Loading the dice reader')).toBeHidden({ timeout: 30_000 });
    await expectToFit(page, 'first throw');
    await enterDice(page, '11');
    await enterDice(page, '55');
    await expectToFit(page, 'the Knight drinks');
    await enterDice(page, '31');
    await expectToFit(page, 'point');
    await page.locator('.targets button').first().click();
    await enterDice(page, '32');
    for (let turn = 1; turn < count; turn += 1) {
      await enterDice(page, '32');
      if (turn === 1) await expectToFit(page, 'stuck');
      await page.getByRole('button', { name: 'Stuck!' }).click();
    }
    await expect(page.getByRole('button', { name: 'Next round' })).toBeVisible();
    await expectToFit(page, 'round over');
    await page.getByRole('button', { name: 'Menu' }).click();
    await expectToFit(page, 'menu');
    await page.getByRole('button', { name: 'Rules' }).click();
    await page.getByRole('button', { name: 'Back to the game' }).click();
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: 'End the game' }).click();
    await page.getByRole('button', { name: 'Yes, end the game' }).click();
    await expect(page.getByRole('button', { name: 'Rematch' })).toBeVisible();
    await expectToFit(page, 'overview');
    // The second game of an evening has more to show.
    await page.getByRole('button', { name: 'Rematch' }).click();
    await enterDice(page, '11');
    await enterDice(page, '66');
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: 'End the game' }).click();
    await page.getByRole('button', { name: 'Yes, end the game' }).click();
    await page.getByRole('button', { name: 'Start a new evening' }).click();
    await expectToFit(page, 'evening');
  });
}

test('a game without a camera fits', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('', 'NotAllowedError'));
  });
  await startGame(page, [LONG, 'Bob', 'Cas', 'Daan']);
  await expect(page.getByRole('alert')).toContainText('not allowed');
  await expect(page.getByText('Loading the dice reader')).toBeHidden({ timeout: 30_000 });
  await pickDice(page, '32');
  await expectToFit(page, 'stuck');
});
