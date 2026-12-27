import { expect, test, type Page } from '@playwright/test';
import { pickDice, startCalling } from './table';

const start = async (page: Page) => {
  await page.goto('./');
  await startCalling(page);
};

const isPlaying = (page: Page) =>
  expect
    .poll(() => page.locator('video').evaluate((video: HTMLVideoElement) => video.videoWidth))
    .toBeGreaterThan(0);

test('shows the camera with the throwing area as the largest square', async ({ page }) => {
  await start(page);
  await isPlaying(page);
  const video = await page.locator('video').boundingBox();
  const area = await page.locator('.area').boundingBox();
  if (!video || !area) throw new Error('not visible');
  const side = Math.min(video.width, video.height);
  expect(area.width).toBeCloseTo(side, 0);
  expect(area.height).toBeCloseTo(side, 0);
  expect(area.x + area.width / 2).toBeCloseTo(video.x + video.width / 2, 0);
  await expect(page.getByRole('button', { name: 'Ready' })).toBeInViewport();
});

test('switches lens, and asks for it again next time', async ({ page, browserName }) => {
  test.skip(browserName === 'firefox', 'Firefox has only one fake camera');
  await page.addInitScript(() => {
    const devices = navigator.mediaDevices;
    const open = devices.getUserMedia.bind(devices);
    devices.getUserMedia = (constraints) => {
      document.title = `${document.title} ${JSON.stringify(constraints?.video)}`;
      return open(constraints);
    };
  });
  await start(page);
  await isPlaying(page);
  const lens = page.getByLabel('Lens');
  const wanted = (await lens.locator('option').nth(1).getAttribute('value')) ?? '';
  await lens.selectOption(wanted);
  await expect(lens).toHaveValue(wanted);
  await isPlaying(page);
  // The test browser gives the cameras new ids on every load, so only the request can be checked.
  await page.reload();
  await startCalling(page);
  await expect(page).toHaveTitle(new RegExp(`"deviceId":{"exact":"${wanted}"}`));
  await isPlaying(page); // that id is gone, so the main camera opens instead
});

test('zooms, and remembers it', async ({ page }) => {
  // The fake cameras cannot zoom, so pretend that they can.
  await page.addInitScript(() => {
    const track = MediaStreamTrack.prototype;
    track.getCapabilities = () => ({ zoom: { min: 0.5, max: 8, step: 0.5 } }) as never;
    track.applyConstraints = (constraints) => {
      document.title = JSON.stringify(constraints);
      return Promise.resolve();
    };
  });
  await start(page);
  await page.getByLabel('Zoom').fill('2.5');
  await expect(page).toHaveTitle('{"advanced":[{"zoom":2.5}]}');
  await page.reload();
  await startCalling(page);
  await expect(page.getByLabel('Zoom')).toHaveValue('2.5');
  await expect(page).toHaveTitle('{"advanced":[{"zoom":2.5}]}');
});

test('explains a refused camera, and the dice buttons still work', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('', 'NotAllowedError'));
  });
  await start(page);
  await expect(page.getByRole('alert')).toContainText('not allowed');
  await pickDice(page, '21');
  await expect(page.getByRole('status')).toContainText('MEX!');
});

test('stops the camera while the page is hidden', async ({ page }) => {
  await start(page);
  await isPlaying(page);
  const setVisibility = (state: string) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'visibilityState', { value, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await setVisibility('hidden');
  await expect(page.locator('video')).toHaveCount(0);
  await setVisibility('visible');
  await isPlaying(page);
});

test('aims the camera again without stopping it', async ({ page }) => {
  await start(page);
  await isPlaying(page);
  await page.locator('video').evaluate((video) => (video.dataset.first = 'yes'));
  await page.getByRole('button', { name: 'Ready' }).click();
  await expect(page.getByRole('button', { name: 'Ready' })).toBeHidden();
  await page.getByRole('button', { name: 'Aim the camera' }).click();
  await expect(page.getByRole('heading', { name: 'Aim the camera' })).toBeVisible();
  await expect(page.locator('video')).toHaveAttribute('data-first', 'yes');
  await isPlaying(page);
});
