import { expect, it } from 'vitest';
import { Channel, isSecret, keysOf, newSecret, open, seal } from './secure.ts';

it('makes a new secret every time, and the same keys from the same secret', async () => {
  const secret = newSecret();
  expect(isSecret(secret)).toBe(true);
  expect(newSecret()).not.toBe(secret);
  const [one, two, other] = await Promise.all([
    keysOf(secret),
    keysOf(secret),
    keysOf(newSecret()),
  ]);
  expect(one.room).toMatch(/^[0-9a-f]{32}$/);
  expect(two.room).toBe(one.room);
  expect(other.room).not.toBe(one.room);
  const text = await seal(one.key, 'label', { a: 'é' });
  expect(await open(two.key, 'label', text)).toEqual({ a: 'é' });
  await expect(open(other.key, 'label', text)).rejects.toThrow();
  await expect(open(two.key, 'other', text)).rejects.toThrow();
});

it('does not accept other texts as a secret', () => {
  for (const value of [null, '', 'short', 'a'.repeat(23), '!'.repeat(22)]) {
    expect(isSecret(value)).toBe(false);
  }
});

async function pair() {
  const { key } = await keysOf(newSecret());
  const sent: string[] = [];
  const values: unknown[] = [];
  const state = { isBroken: false };
  const common = { key, context: 'x' };
  const main = new Channel({
    ...common,
    role: 'main',
    transmit: (text) => sent.push(text),
    onvalue: () => {},
    onbroken: () => {},
  });
  const remote = new Channel({
    ...common,
    role: 'remote',
    transmit: () => {},
    onvalue: (value) => values.push(value),
    onbroken: () => (state.isBroken = true),
  });
  for (const value of [1, 2, 3]) main.send(value);
  await expect.poll(() => sent.length).toBe(3);
  return { sent: sent as [string, string, string], values, state, remote };
}

it('delivers messages in order', async () => {
  const { sent, values, remote } = await pair();
  for (const text of sent) remote.receive(text);
  await expect.poll(() => values).toEqual([1, 2, 3]);
});

it('stops when the server repeats, skips, swaps or changes a message', async () => {
  for (const change of [
    ([a]: string[]) => [a, a],
    ([a, , c]: string[]) => [a, c],
    ([a, b, c]: string[]) => [a, c, b],
    ([a, b]: string[]) => [a, `AAAA${b?.slice(4)}`],
    ([a]: string[]) => [a, 'no base64!'],
  ]) {
    const { sent, values, state, remote } = await pair();
    for (const text of change(sent)) remote.receive(text as string);
    await expect.poll(() => state.isBroken).toBe(true);
    expect(values).toEqual([1]);
  }
});
