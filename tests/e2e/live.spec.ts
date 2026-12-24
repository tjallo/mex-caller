import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/** Rendered by training/synthesize.py: a 1 at the top left and a 2 at the bottom right. */
const PICTURE = readFileSync('tests/e2e/fixtures/mex.jpg').toString('base64');

interface Scene {
  /** Where the 1 lies, as a shift in pixels. Null when it is not on the table. */
  one: [number, number] | null;
  two: boolean;
  third?: boolean;
}
type Stage = { scene: Scene; calls: number };

/** Replaces the camera by a video of a table that the test controls, and counts the shouts. */
async function open(page: Page, path = './') {
  await page.addInitScript(
    ({ picture }) => {
      const stage: Stage = { scene: { one: null, two: false }, calls: 0 };
      Object.assign(window, { stage });

      const play = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        stage.calls += 1;
        return play.apply(this, args);
      };

      const image = new Image();
      image.src = `data:image/jpeg;base64,${picture}`;
      const canvas = document.createElement('canvas');
      canvas.width = 854;
      canvas.height = 480;
      const context = canvas.getContext('2d') as CanvasRenderingContext2D;
      const left = (854 - 480) / 2;
      const draw = () => {
        // Bare cloth from the picture, stretched over the whole table.
        context.drawImage(image, 300, 20, 160, 90, 0, 0, 854, 480);
        const { one, two, third } = stage.scene;
        const put = (x: number, y: number, dx: number, dy: number) =>
          context.drawImage(image, x, y, 116, 130, left + x + dx, y + dy, 116, 130);
        if (one) put(58, 85, ...one);
        if (two) put(188, 278, 0, 0);
        if (third) put(58, 85, 250, 40);
        requestAnimationFrame(draw);
      };
      navigator.mediaDevices.getUserMedia = async () => {
        await image.decode();
        draw();
        return canvas.captureStream(30);
      };
    },
    { picture: PICTURE },
  );
  await page.goto(path);
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByText('Loading the dice reader')).toBeHidden({ timeout: 30_000 });
}

const show = (page: Page, scene: Scene) =>
  page.evaluate((next) => {
    (window as unknown as { stage: Stage }).stage.scene = next;
  }, scene);
const calls = (page: Page) =>
  page.evaluate(() => (window as unknown as { stage: Stage }).stage.calls);

const BOTH: Scene = { one: [0, 0], two: true };

test('calls a throw once, a kept die, and not a hand passing over', async ({ page }) => {
  await open(page);
  const status = page.getByRole('status').first();
  await expect(status).toContainText('Throw the dice');

  await show(page, BOTH);
  await expect(status).toContainText('MEX!');
  await page.waitForTimeout(1500);
  expect(await calls(page)).toBe(1);

  // A hand covers one die for a moment.
  await show(page, { one: null, two: true });
  await page.waitForTimeout(700);
  await show(page, BOTH);
  await page.waitForTimeout(2000);
  expect(await calls(page)).toBe(1);

  // The 2 stays, the 1 is thrown again and lands elsewhere: the same score, a new call.
  await show(page, { one: null, two: true });
  await page.waitForTimeout(700);
  await show(page, { one: [220, 20], two: true });
  await expect.poll(() => calls(page)).toBe(2);
});

test('keeps a correction until the next throw', async ({ page }) => {
  await open(page);
  const status = page.getByRole('status').first();
  await show(page, BOTH);
  await page.getByRole('button', { name: 'MEX, tap to correct' }).click();
  await expect(status).toContainText('Tap the first die');
  await page.getByRole('button', { name: 'Die 5' }).click();
  await page.getByRole('button', { name: 'Die 3' }).click();
  await expect(status).toContainText('53');
  await page.waitForTimeout(1500);
  await expect(status).toContainText('53');
  expect(await calls(page)).toBe(2);

  await show(page, { one: null, two: false });
  await page.waitForTimeout(1500);
  await show(page, BOTH);
  await expect(status).toContainText('MEX!');
  expect(await calls(page)).toBe(3);
});

test('stays silent with three dice', async ({ page }) => {
  await open(page);
  const status = page.getByRole('status').first();
  await show(page, { ...BOTH, third: true });
  await expect(status).toContainText('more than two dice');
  expect(await calls(page)).toBe(0);
  await show(page, BOTH);
  await expect(status).toContainText('MEX!');
});

test('the debug view shows what the model sees, and saves a picture', async ({ page }) => {
  await open(page, './?debug=1');
  await show(page, BOTH);
  const debug = page.getByRole('region', { name: 'Debug' });
  await expect(page.locator('.box')).toHaveCount(2);
  await expect(debug).toContainText('called');
  await expect(debug).toContainText(/[1-9]\d* ms/);
  test.info().annotations.push({ type: 'debug', description: await debug.innerText() });

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save this picture' }).click();
  expect((await download).suggestedFilename()).toMatch(/^mex-.*-read-(12|21)\.jpg$/);
});
