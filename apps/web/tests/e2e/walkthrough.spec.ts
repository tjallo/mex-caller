import { expect, test, type Page } from '@playwright/test';
import { enterDice, pickDice } from './table';

/**
 * A whole game with fixed throws, tapped in by hand. It passes through every rule, checks what the
 * screen says, and saves a screenshot of every step in `test-results`, to judge how clear it is.
 */
test.use({ viewport: { width: 390, height: 800 }, contextOptions: { reducedMotion: 'reduce' } });

test('a whole game, step by step', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const game = page.getByRole('region', { name: 'Game' });
  const overview = page.getByRole('dialog', { name: 'Overview' });
  let step = 0;
  let round = 0;

  const shot = async (name: string) => {
    step += 1;
    const file = `${String(step).padStart(2, '0')}-round-${round}-${name}.png`;
    await page.screenshot({ path: testInfo.outputPath(file) });
  };
  /** Checks what the screen says, and what it doesn't say. */
  const see = async (name: string, texts: string[], missing: string[] = []) => {
    for (const text of texts) await expect(game).toContainText(text);
    for (const text of missing) await expect(game).not.toContainText(text);
    await shot(name);
  };
  const dice = async (faces: string, ...texts: string[]) => {
    await enterDice(page, faces);
    await see(`throws-${faces}`, texts);
  };
  const tap = async (name: string, ...texts: string[]) => {
    await page.getByRole('button', { name, exact: true }).click();
    await see(name.toLowerCase().replaceAll(/[^a-z]+/g, '-'), texts);
  };
  const sipsOf = async (target: Page, expected: Record<string, number>) => {
    const rows = await target.getByRole('dialog', { name: 'Overview' }).getByRole('listitem').all();
    const found = await Promise.all(rows.map((row) => row.innerText()));
    const sips = found.map((text) => /^(\S+)\s+(\d+) sips?$/.exec(text.trim()) ?? []);
    expect(Object.fromEntries(sips.map(([, name, count]) => [name, Number(count)]))).toEqual(
      expected,
    );
  };
  /** The table between two rounds: score, sips of this round, and total. */
  const table = async (...rows: string[]) => {
    const list = page.getByRole('list', { name: 'Scores of this round' }).getByRole('listitem');
    const texts = await list.allInnerTexts();
    expect(texts.map((text) => text.trim().split(/\s+/).join(' '))).toEqual(rows);
  };
  const lookBack = async (expected: Record<string, number>) => {
    // Between rounds there is a button for it.
    await page.getByRole('button', { name: 'Who drank what?' }).click();
    await sipsOf(page, expected);
    await shot('who-drank-what');
    await page.getByRole('button', { name: 'Close' }).click();
  };

  await page.goto('./');
  await expect(page.getByRole('button', { name: 'Play a game' })).toBeVisible();
  await shot('start');
  await page.getByRole('button', { name: 'Play a game' }).click();
  for (const name of ['Anna', 'Bob', 'Cas']) {
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
  }
  await shot('players');
  await page.getByRole('button', { name: "Let's play" }).click();
  await shot('aim');
  await page.getByRole('button', { name: 'Ready' }).click();
  await expect(page.getByText('Loading the dice reader')).toBeHidden({ timeout: 30_000 });

  await test.step('round 1: no Knight, a point, and a turn of three throws', async () => {
    round = 1;
    await see('begins', ['Anna, throw 1 of 3']);
    await dice('54', 'Anna, throw 2 of 3', '2 throws left', 'or stop with 54');
    await dice('62', 'Anna, throw 3 of 3', '1 throw left', 'You may keep the 2');
    await tap("I'm done", 'Bob, throw 1 of 3', 'Anna has 62');
    await dice('31', 'point with your elbow');
    await tap('Cas', 'Cas drinks 1 sip', 'Bob, throw 1 of 3');
    await dice('43', 'Bob, throw 2 of 3');
    await dice('41', 'Bob, throw 3 of 3', 'You may keep the 1');
    await dice('51', 'Bob has 51', 'Cas, throw 1 of 3', 'lowest');
    // A double without a Knight: nobody drinks.
    await enterDice(page, '66');
    await see('throws-66', ['Cas, throw 2 of 3'], ['drinks']);
    await tap("I'm done", 'Round 1 is over', 'Bob', 'loses and drinks 1 sip');
    await table('Anna 62 0 0', 'Bob 51 +1 1', 'Cas 600 +1 1');
    await expect(game).toContainText('51 was the lowest score');
    await lookBack({ Anna: 0, Bob: 1, Cas: 1 });
  });

  await test.step('round 2: the starter throws mex on throw 2, and Cas becomes the Knight', async () => {
    round = 2;
    await tap('Next round', 'Bob, throw 1 of 3');
    await dice('64', 'Bob, throw 2 of 3');
    await dice('21', 'Bob has MEX', 'Everyone gets 2 throws', 'Cas, throw 1 of 2');
    await dice('11', 'Cas is now the Knight', 'Cas, throw 2 of 2');
    await dice('55', 'Double 5: Cas, the Knight, drinks 5 sips', 'Anna, throw 1 of 2');
    // Anna grabs the dice in time.
    await dice('32', 'Quick, grab both dice', 'Anna, throw 2 of 2');
    await dice('62', 'Round 2 is over', 'Anna', 'loses and drinks 2 sips');
    await table('Bob MEX 0 1', 'Cas 500 +5 6', 'Anna 62 +2 2');
    await expect(game).toContainText('1 mex, so the sip doubled');
    await lookBack({ Anna: 2, Bob: 1, Cas: 6 });
  });

  await test.step('round 3: the Knight drinks for others, and is replaced', async () => {
    round = 3;
    // Throwing on also starts the next round.
    await dice('33', 'Cas, the Knight, drinks 3 sips', 'Anna, throw 2 of 3');
    await tap("I'm done", 'Bob, throw 1 of 3');
    await dice('11', 'Cas, no longer the Knight, drinks 1 sip', 'Bob is now the Knight');
    await dice('22', 'Bob, the Knight, drinks 2 sips');
    await tap("I'm done", 'Cas, throw 1 of 3');
    await dice('32', 'Quick, grab both dice');
    await tap('Stuck!', 'Round 3 is over', 'Cas', 'loses and drinks 1 sip');
    await table('Anna 300 0 2', 'Bob 200 +2 3', 'Cas 32 +5 11');
    await lookBack({ Anna: 2, Bob: 3, Cas: 11 });
  });

  await test.step('round 4: mex on the first throw, and two losers', async () => {
    round = 4;
    await tap('Next round', 'Cas, throw 1 of 3');
    await dice('21', 'Cas has MEX', 'Everyone gets 1 throw', 'Anna, throw 1 of 1');
    await dice('41', 'Anna has 41', 'Bob, throw 1 of 1');
    await dice('41', 'Round 4 is over', 'Anna and Bob', 'lose and drink 2 sips each');
    await table('Cas MEX 0 11', 'Anna 41 +2 4', 'Bob 41 +2 5');
    await lookBack({ Anna: 4, Bob: 5, Cas: 11 });
  });

  await test.step('round 5: a mex that shortens nothing, a correction and undo', async () => {
    round = 5;
    await tap('Next round', 'Anna, throw 1 of 3');
    await dice('54', 'Anna, throw 2 of 3');
    await tap("I'm done", 'Bob, throw 1 of 3');
    await dice('11', 'Bob, the Knight, drinks 1 sip');
    await enterDice(page, '21');
    await see(
      'throws-21',
      ['Bob has MEX', 'Cas, throw 1 of 3', '2 sips at stake'],
      ['Everyone gets'],
    );
    await dice('44', 'Bob, the Knight, drinks 4 sips');
    // It was 6-4.
    await page.getByRole('button', { name: '400, tap to correct' }).click();
    await shot('corrects');
    await pickDice(page, '64');
    await see('corrected-to-64', ['Cas, throw 2 of 3'], ['drinks']);
    await tap("I'm done", 'Round 5 is over', 'Anna', 'loses and drinks 2 sips');
    await tap('Undo', 'Cas, throw 2 of 3');
    await tap("I'm done", 'Round 5 is over');
    await table('Anna 54 +2 6', 'Bob MEX +1 6', 'Cas 64 0 11');
    await lookBack({ Anna: 6, Bob: 6, Cas: 11 });
  });

  await test.step('round 6: the Knight has left, and Dirk has joined', async () => {
    await page.getByRole('button', { name: 'Menu' }).click();
    await shot('menu');
    await page.getByRole('button', { name: 'Rules' }).click();
    const rules = page.getByRole('dialog', { name: 'Rules' });
    await expect(rules).toContainText('the Knight drinks the number on one die');
    await expect(rules.getByRole('heading', { name: 'Rules' })).toBeInViewport();
    await shot('rules');
    await rules.getByRole('button', { name: 'Back to the game' }).click();
    await expect(rules).toBeHidden();
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: 'Change players' }).click();
    await page.getByRole('button', { name: 'Remove Bob' }).click();
    await page.getByLabel('Name').fill('Dirk');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await shot('change-players');
    await tap('Save', 'Round 5 is over');
    round = 6;
    await tap('Next round', 'Anna, throw 1 of 3');
    await dice('63', 'Anna, throw 2 of 3');
    await tap("I'm done", 'Cas, throw 1 of 3');
    await enterDice(page, '55');
    await see('throws-55', ['Cas, throw 2 of 3'], ['drinks']);
    await tap("I'm done", 'Dirk, throw 1 of 3');
    await dice('42', 'Dirk, throw 2 of 3');
    await tap("I'm done", 'Round 6 is over', 'Dirk', 'loses and drinks 1 sip');
    await table('Anna 63 0 6', 'Cas 500 0 11', 'Dirk 42 +1 1');
  });

  await test.step('the end', async () => {
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: 'End the game' }).click();
    await shot('ends');
    await page.getByRole('button', { name: 'Yes, end the game' }).click();
    await sipsOf(page, { Anna: 6, Bob: 6, Cas: 11, Dirk: 1 });
    for (const text of ['6 rounds', 'Bob, 2', 'Bob, 8 turns', 'Anna, 2 sips in round 2']) {
      await expect(overview).toContainText(text);
    }
    await shot('overview');
  });
});
