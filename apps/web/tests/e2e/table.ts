import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

/** Starts the mode without players. */
export const startCalling = (page: Page) =>
  page.getByRole('button', { name: 'Just call scores' }).click();

/** Taps two dice, for example "54". The buttons are in a panel, unless the camera doesn't work. */
export async function enterDice(page: Page, faces: string) {
  await page.getByRole('button', { name: 'Enter dice' }).click();
  await pickDice(page, faces);
}
export async function pickDice(page: Page, faces: string) {
  for (const face of faces) {
    await page.getByRole('button', { name: `Die ${face}`, exact: true }).click();
  }
}

/** Rendered by training/synthesize.py: a 1 at the top left and a 2 at the bottom right. */
const PICTURE = readFileSync('tests/e2e/fixtures/mex.jpg').toString('base64');

export interface Scene {
  /** Where the 1 lies, as a shift in pixels. Null when it is not on the table. */
  one: [number, number] | null;
  two: boolean;
  third?: boolean;
}
type Stage = { scene: Scene; calls: number };

/** Replaces the camera by a video of a table that the test controls, and counts the shouts. */
export async function open(page: Page, path = './', begin = startCalling) {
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
      const left = (854 - 480) / 2;
      const draw = (context: CanvasRenderingContext2D) => {
        // Bare cloth from the picture, stretched over the whole table.
        context.drawImage(image, 300, 20, 160, 90, 0, 0, 854, 480);
        const { one, two, third } = stage.scene;
        const put = (x: number, y: number, dx: number, dy: number) =>
          context.drawImage(image, x, y, 116, 130, left + x + dx, y + dy, 116, 130);
        if (one) put(58, 85, ...one);
        if (two) put(188, 278, 0, 0);
        if (third) put(58, 85, 250, 40);
        requestAnimationFrame(() => draw(context));
      };
      navigator.mediaDevices.getUserMedia = async () => {
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 854;
        canvas.height = 480;
        draw(canvas.getContext('2d') as CanvasRenderingContext2D);
        return canvas.captureStream(30);
      };
    },
    { picture: PICTURE },
  );
  await page.goto(path);
  await begin(page);
  // The acceptance test has no step to aim the camera.
  if (!path.includes('test')) await page.getByRole('button', { name: 'Ready' }).click();
  await expect(page.getByRole('button', { name: 'Enter dice' })).toBeVisible();
  await expect(page.getByText('Loading the dice reader')).toBeHidden({ timeout: 30_000 });
}

export const show = (page: Page, scene: Scene) =>
  page.evaluate((next) => {
    (window as unknown as { stage: Stage }).stage.scene = next;
  }, scene);
export const calls = (page: Page) =>
  page.evaluate(() => (window as unknown as { stage: Stage }).stage.calls);

export const BOTH: Scene = { one: [0, 0], two: true };
