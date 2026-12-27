import { expect, test, type Browser, type Page } from '@playwright/test';
import { BOTH, calls, enterDice as dice, open, show, startCalling } from './table';

const tap = async (page: Page, ...names: string[]) => {
  for (const name of names) await page.getByRole('button', { name, exact: true }).click();
};
const gameOf = (page: Page) => page.getByRole('region', { name: 'Game' });

/** Opens the pairing screen, and returns the address in the QR code. */
async function pair(main: Page): Promise<string> {
  await main.getByRole('button', { name: 'Connect a remote' }).click();
  const dialog = main.getByRole('dialog', { name: 'Connect a remote' });
  await expect(dialog.getByRole('img', { name: 'QR code' })).toBeVisible();
  await expect(dialog).toContainText('Waiting for a phone');
  const secret = await main.evaluate(
    () =>
      (JSON.parse(localStorage.getItem('mex-caller.remote') ?? '{}') as { secret: string }).secret,
  );
  await tap(main, 'Done');
  return `./#/remote/${secret}`;
}

/** Another phone. Without WebRTC it can only use the server. */
async function openRemote(browser: Browser, address: string, { direct = true } = {}) {
  const page = await (await browser.newContext()).newPage();
  if (!direct) {
    await page.addInitScript(() => Reflect.deleteProperty(window, 'RTCPeerConnection'));
  }
  await page.goto(address);
  return page;
}

test('a remote starts a game, throws, changes the players and sees the camera', async ({
  page: main,
  browser,
}) => {
  test.setTimeout(90_000);
  const requests: string[] = [];
  await open(main);
  const address = await pair(main);
  const remote = await openRemote(browser, address);
  // Between two Firefox windows this takes three seconds.
  await expect(remote.getByText('Connected directly')).toBeVisible({ timeout: 15_000 });
  await expect(main.getByRole('button', { name: '1 connected' })).toBeVisible();
  await remote.evaluate(() => document.fonts.ready.then(() => undefined));
  remote.on('request', (request) => requests.push(request.url()));

  // Without a game: the main phone shouts what the remote taps.
  await dice(remote, '54');
  await expect(main.getByRole('status').first()).toContainText('54');
  expect(await calls(main)).toBe(1);

  await tap(remote, 'Play a game');
  for (const name of ['Anna', 'Bob']) {
    await remote.getByLabel('Name').fill(name);
    await tap(remote, 'Add');
  }
  await tap(remote, "Let's play");
  await expect(gameOf(main)).toContainText('Anna, throw 1 of 3');
  await expect(gameOf(remote)).toContainText('Anna, throw 1 of 3');

  // The camera counts a throw, and the remote shows it.
  await show(main, BOTH);
  await expect(gameOf(remote)).toContainText('Anna has MEX');
  await dice(remote, '41');
  await expect(gameOf(main)).toContainText('Bob loses and drinks 2 sips');

  // While the remote changes the players, nothing else is possible.
  await tap(remote, 'Menu', 'Change players');
  await expect(main.getByText('Someone is changing the players')).toBeVisible();
  await expect(main.getByRole('button', { name: 'Enter dice' })).toBeDisabled();
  const before = await calls(main);
  await show(main, { one: null, two: false });
  await main.waitForTimeout(700);
  await show(main, { one: [220, 20], two: true });
  await main.waitForTimeout(1500);
  expect(await calls(main)).toBe(before);
  await remote.getByLabel('Name').fill('Cas');
  await tap(remote, 'Add', 'Remove Bob', 'Save');
  await expect(gameOf(main)).toContainText('Cas');
  await tap(main, 'Next round');
  // Bob lost and left, so the next player starts.
  await expect(gameOf(remote)).toContainText('Anna, throw 1 of 3');

  await tap(remote, 'Show the camera');
  const width = () =>
    remote.locator('video').evaluate((video: HTMLVideoElement) => video.videoWidth);
  await expect.poll(width, { timeout: 15_000 }).toBeGreaterThan(100);
  await expect(main.getByRole('button', { name: 'Camera is being viewed' })).toBeVisible();
  await tap(remote, 'Hide the camera');
  await expect(remote.locator('video')).toBeHidden();
  await expect(main.getByRole('button', { name: '1 connected' })).toBeVisible();

  await tap(remote, 'Mute');
  await expect(main.getByRole('button', { name: 'Mute', pressed: true })).toBeVisible();
  expect(requests).toEqual([]);

  // After a reload of the main phone, the remote comes back by itself. Until then it says so,
  // also when a panel was open.
  await tap(remote, 'Menu');
  await main.goto('about:blank');
  await expect(remote.getByText('The main phone is not there')).toBeVisible({ timeout: 15_000 });
  await main.goto('./');
  await expect(remote.getByText('Now choose on the main phone')).toBeVisible();
  await tap(main, 'Continue the game', 'Ready');
  await expect(gameOf(remote)).toContainText('Anna, throw 1 of 3');

  // Both phones show the overview, and a rematch from the remote closes it on both.
  await tap(remote, 'Menu', 'End the game', 'Yes, end the game');
  await expect(main.getByRole('dialog', { name: 'Overview' })).toContainText('Bob');
  await tap(remote, 'Rematch');
  await expect(main.getByRole('dialog', { name: 'Overview' })).toBeHidden();
  await expect(gameOf(main)).toContainText('Anna, throw 1 of 3');

  await main.getByRole('button', { name: '1 connected' }).click();
  await tap(main, 'Disconnect all');
  await expect(remote.getByText('The main phone is not there')).toBeVisible();
});

test('works through the server when a direct connection is not possible', async ({
  page: main,
  browser,
}) => {
  await main.goto('./');
  const address = await pair(main);
  const remote = await openRemote(browser, address, { direct: false });
  await expect(remote.getByText('Now choose on the main phone')).toBeVisible();
  await startCalling(main);
  await expect(remote.getByText('Connected through the server')).toBeVisible();
  await expect(remote.getByRole('button', { name: 'Show the camera' })).toBeHidden();
  await dice(remote, '21');
  await expect(main.getByRole('status').first()).toContainText('MEX!');
  await expect(remote.getByRole('status').first()).toContainText('MEX!');

  // The game goes on after the remote was away for a moment.
  await remote.reload();
  await expect(remote.getByRole('status').first()).toContainText('MEX!');
});

test('two remotes see the same table', async ({ page: main, browser }) => {
  await main.goto('./');
  await startCalling(main);
  const address = await pair(main);
  const one = await openRemote(browser, address);
  const two = await openRemote(browser, address);
  await expect(main.getByRole('button', { name: '2 connected' })).toBeVisible();
  await dice(one, '65');
  await expect(two.getByRole('status').first()).toContainText('65');
  await one.context().close();
  await dice(two, '64');
  await expect(main.getByRole('status').first()).toContainText('64');
});

test('an incomplete link says so', async ({ page }) => {
  await page.goto('./#/remote/short');
  await expect(page.getByRole('alert')).toContainText('not complete');
});
