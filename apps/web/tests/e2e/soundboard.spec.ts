import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { CALL_KEYS, FACES, score } from '../../src/lib/scoring/score';

/** Cheap fingerprint of a clip's bytes; the same code runs in the page. */
function fingerprint(bytes: Uint8Array): string {
  let hash = 0;
  for (const byte of bytes) hash = (hash * 31 + byte) | 0;
  return `${bytes.length}:${hash}`;
}

const clipId = new Map(
  CALL_KEYS.map((key) => [
    key,
    fingerprint(readFileSync(`static/sounds/en-placeholder/${key}-a.mp3`)),
  ]),
);

type Recorder = { played: string[]; context: AudioContext };

/** Records which clip each started audio source holds. */
async function recordPlayback(page: Page) {
  await page.addInitScript(`
    const fingerprint = ${fingerprint.toString()};
    const ids = new WeakMap();
    window.played = [];
    const decode = BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData = async function (data) {
      const id = fingerprint(new Uint8Array(data));
      const buffer = await decode.call(this, data);
      ids.set(buffer, id);
      return buffer;
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.played.push(ids.get(this.buffer));
      window.context = this.context;
      return start.apply(this, args);
    };
  `);
}

const recorded = (page: Page) =>
  page.evaluate(() => {
    const { played, context } = window as unknown as Recorder;
    return { played, contextState: context?.state };
  });

async function throwDice(page: Page, a: number, b: number) {
  await page.getByRole('button', { name: `Die ${a}` }).click();
  await page.getByRole('button', { name: `Die ${b}` }).click();
}

test.beforeEach(async ({ page }) => {
  await recordPlayback(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Start' }).click();
});

test('picking 2 and 1 shows MEX! and plays its clip', async ({ page }) => {
  await throwDice(page, 2, 1);

  await expect(page.getByRole('status')).toContainText('MEX!');
  expect((await recorded(page)).played).toEqual([clipId.get('21')]);
  // Resuming is asynchronous, so the context may still be starting at the first call.
  await expect.poll(async () => (await recorded(page)).contextState).toBe('running');
});

test('all 21 calls play their own clip, without network requests', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Die 1' })).toBeVisible();
  await expect(page.getByText('Loading the dice reader')).toBeHidden({ timeout: 30_000 });
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));

  const expected: (string | undefined)[] = [];
  for (const a of FACES) {
    for (const b of FACES.filter((face) => face <= a)) {
      await throwDice(page, a, b);
      expected.push(clipId.get(score(a, b).key));
    }
  }

  expect(new Set(expected).size).toBe(21);
  expect((await recorded(page)).played).toEqual(expected);
  expect(requests).toEqual([]);
});

test('the app still starts when the audio output never responds', async ({ page }) => {
  await page.addInitScript(() => {
    AudioContext.prototype.resume = () => new Promise<void>(() => {});
  });
  await page.reload();
  await page.getByRole('button', { name: 'Start' }).click();

  await throwDice(page, 5, 4);

  await expect(page.getByRole('status')).toContainText('54');
});
