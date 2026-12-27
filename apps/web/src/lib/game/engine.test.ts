import { describe, expect, it } from 'vitest';
import type { Face } from '../scoring/score.ts';
import {
  canBeStuck,
  canStop,
  currentPlayer,
  isFinished,
  isLastRound,
  losers,
  mayKeep,
  newGame,
  reduce,
  throwsLeft,
  type Action,
  type GameState,
} from './engine.ts';

const player = (id: string) => ({ id, name: id.toUpperCase() });
const three = () => newGame(['a', 'b', 'c'].map(player));
const two = () => newGame(['a', 'b'].map(player));

/** A throw written as "52". A star marks a die that was left on the table: "5*2" keeps the 5. */
function thrown(text: string): Action {
  const [, a, keptA, b, keptB] = /^(\d)(\*?)(\d)(\*?)$/.exec(text) ?? [];
  return {
    type: 'throw',
    dice: [
      { id: 0, face: Number(a) as Face, keptBefore: keptA === '*' },
      { id: 1, face: Number(b) as Face, keptBefore: keptB === '*' },
    ],
  };
}

/** Plays throws, "done", "stuck", "next" and "point:b". */
const run = (state: GameState, ...steps: string[]): GameState =>
  steps.reduce((before, step) => {
    if (step === 'done' || step === 'stuck') return reduce(before, { type: step });
    if (step === 'next') return reduce(before, { type: 'nextRound' });
    if (step.startsWith('point:'))
      return reduce(before, { type: 'point', targetId: step.slice(6) });
    return reduce(before, thrown(step));
  }, state);

const drinks = (state: GameState) =>
  state.events.flatMap((event) =>
    event.type === 'drink' ? [`${event.playerId} ${event.sips} ${event.reason}`] : [],
  );
const types = (state: GameState) => state.events.map((event) => event.type);
const keys = (state: GameState) => state.results.map((each) => each.score.key);

describe('a turn', () => {
  it('has three throws, and the last one counts', () => {
    const state = run(three(), '65', '43');
    expect(currentPlayer(state).id).toBe('a');
    expect(throwsLeft(state)).toBe(1);
    const after = run(state, '41');
    expect(keys(after)).toEqual(['41']);
    expect(currentPlayer(after).id).toBe('b');
    expect(throwsLeft(after)).toBe(3);
  });

  it('may stop early, which does not change the limit', () => {
    const state = run(three(), '65', 'done');
    expect(keys(state)).toEqual(['65']);
    expect(state.limit).toBe(3);
  });

  it('cannot stop before the first throw, or on 3-1', () => {
    const start = three();
    expect(run(start, 'done')).toBe(start);
    const pointed = run(start, '65', '31', 'point:b');
    expect(canStop(pointed)).toBe(false);
    expect(run(pointed, 'done')).toBe(pointed);
  });

  it('ends on mex', () => {
    const state = run(three(), '65', 'done', '21');
    expect(keys(state)).toEqual(['65', '21']);
    expect(currentPlayer(state).id).toBe('c');
  });
});

describe('the limit', () => {
  it.each([
    [['21'], 1],
    [['65', '21'], 2],
    [['65', '64', '21'], 3],
  ])('is set by a mex of the first player: %j', (steps, limit) => {
    const state = run(three(), ...steps);
    expect(state.limit).toBe(limit);
    expect(types(state).includes('limit')).toBe(limit < 3);
    expect(throwsLeft(state)).toBe(limit);
  });

  it('does not count a 3-1 before that mex', () => {
    expect(run(three(), '31', 'point:b', '21').limit).toBe(1);
  });

  it('is not changed by a mex of another player', () => {
    expect(run(three(), '65', 'done', '21').limit).toBe(3);
  });

  it('ends the turns of the others sooner', () => {
    const state = run(three(), '21', '65');
    expect(currentPlayer(state).id).toBe('c');
  });
});

describe('keeping a die', () => {
  const kept = (state: GameState) => mayKeep(state).map((die) => die.face);

  it('is allowed for a 1 or a 2', () => {
    expect(kept(three())).toEqual([]);
    expect(kept(run(three(), '52'))).toEqual([2]);
    expect(kept(run(three(), '61'))).toEqual([1]);
    expect(kept(run(three(), '65'))).toEqual([]);
    expect(kept(run(three(), '11'))).toEqual([1, 1]);
    expect(types(run(three(), '52', '42*'))).toEqual([]);
  });

  it('example A: the new 2 may be kept, the old one not', () => {
    const state = run(three(), '52', '22*');
    expect(mayKeep(state).map((die) => die.id)).toEqual([0]);
    const after = run(state, '2*5');
    expect(types(after)).toEqual(['turnOver']);
    expect(keys(after)).toEqual(['52']);
    expect(types(run(state, '52*'))).toContain('illegalKeep');
  });

  it('example B: both dice must be thrown again', () => {
    const state = run(three(), '52', '62*');
    expect(kept(state)).toEqual([]);
    expect(types(run(state, '42*'))).toContain('illegalKeep');
    expect(types(run(state, '42'))).not.toContain('illegalKeep');
  });

  it.each([
    ['a die of 3 or more', ['53'], '5*2'],
    ['both dice', ['22'], '2*2*'],
    ['a die of the player before', ['52', 'done'], '42*'],
    ['a die after 3-1', ['31', 'point:b'], '51*'],
    ['the 2 after escaping Stuck', ['32'], '52*'],
  ])('warns about %s, but the throw counts', (_, before, next) => {
    const state = run(three(), ...before);
    const after = run(state, next);
    expect(types(after)).toContain('illegalKeep');
    expect(after.turn.throws).toBe(state.turn.throws + 1);
  });
});

describe('3-1: point', () => {
  it('gives someone else a sip and does not use a throw', () => {
    const state = run(three(), '65', '31');
    expect(state.phase).toBe('pointing');
    expect(throwsLeft(state)).toBe(2);
    expect(run(state, 'point:a')).toBe(state);
    expect(run(state, 'point:x')).toBe(state);
    const after = run(state, 'point:c');
    expect(drinks(after)).toEqual(['c 1 point']);
    expect(after.phase).toBe('throwing');
    expect(run(after, 'point:c')).toBe(after);
  });

  it('allows another throw after the last one', () => {
    const state = run(three(), '65', '64', '31', 'point:b');
    expect(currentPlayer(state).id).toBe('a');
    expect(keys(run(state, '43'))).toEqual(['43']);
  });

  it('is skipped when the player throws on without choosing', () => {
    const state = run(three(), '31', '65');
    expect(state.phase).toBe('throwing');
    expect(state.turn.throws).toBe(1);
  });
});

describe('3-2: stuck', () => {
  it('ends the turn when someone shouts in time', () => {
    const state = run(three(), '32');
    expect(canBeStuck(state)).toBe(true);
    expect(keys(run(state, 'stuck'))).toEqual(['32']);
  });

  it('lets a quick player throw on', () => {
    expect(run(three(), '32', '65').turn.throws).toBe(2);
  });

  it('is only possible right after 3-2', () => {
    const state = run(three(), '65');
    expect(run(state, 'stuck')).toBe(state);
  });
});

describe('the Knight', () => {
  it('is whoever throws 1-1, and drinks nothing for that', () => {
    const state = run(three(), '11');
    expect(state.knightId).toBe('a');
    expect(types(state)).toEqual(['newKnight']);
  });

  it('drinks for every double, also a thrown one that is not final', () => {
    const state = run(three(), '11', '55');
    expect(drinks(state)).toEqual(['a 5 knight']);
    expect(drinks(run(state, 'done', '33'))).toEqual(['a 3 knight']);
  });

  it('does not exist at first: nobody drinks', () => {
    expect(drinks(run(three(), '55'))).toEqual([]);
  });

  it('drinks a goodbye sip when someone else takes over', () => {
    const state = run(three(), '11', 'done', '11');
    expect(drinks(state)).toEqual(['a 1 goodbye']);
    expect(state.knightId).toBe('b');
  });

  it('stays and drinks one sip after throwing 1-1 again', () => {
    const state = run(three(), '11', '11');
    expect(drinks(state)).toEqual(['a 1 knight']);
    expect(types(state)).not.toContain('newKnight');
    expect(state.knightId).toBe('a');
  });
});

describe('the end of a round', () => {
  it('lets the lowest score drink, who then starts', () => {
    const state = run(three(), '65', 'done', '41', 'done', '11', 'done');
    expect(state.phase).toBe('roundOver');
    expect(losers(state)).toEqual(['b']);
    expect(drinks(state)).toEqual(['b 1 round']);
    expect(currentPlayer(state).id).toBe('b');
    expect(throwsLeft(state)).toBe(0);
    const next = run(state, 'next');
    expect(next.round).toBe(2);
    expect(currentPlayer(next).id).toBe('b');
    expect(currentPlayer(run(next, '65', 'done')).id).toBe('c');
    expect(currentPlayer(run(next, '65', 'done', '64', 'done')).id).toBe('a');
  });

  it('doubles the sips for every mex', () => {
    expect(drinks(run(three(), '21', '21', '65'))).toEqual(['c 4 round']);
  });

  it('makes everyone drink who ties, and the first of them starts', () => {
    const state = run(three(), '65', 'done', '41', 'done', '41', 'done');
    expect(drinks(state)).toEqual(['b 1 round', 'c 1 round']);
    expect(currentPlayer(run(state, 'next')).id).toBe('b');
    const all = run(three(), '54', 'done', '54', 'done', '54', 'done');
    expect(losers(all)).toEqual(['a', 'b', 'c']);
  });

  it('works when everyone throws mex', () => {
    expect(drinks(run(three(), '21', '21', '21'))).toEqual(['a 8 round', 'b 8 round', 'c 8 round']);
  });

  it('keeps the Knight, but not the mexes and the limit', () => {
    const state = run(two(), '11', '21', '65', '64', 'next');
    expect(state).toMatchObject({ knightId: 'a', mexes: 0, limit: 3, results: [] });
  });

  it('starts the next round by itself when someone throws', () => {
    const state = run(two(), '65', 'done', '41', 'done', '54');
    expect(state).toMatchObject({ round: 2, starterId: 'b', turn: { throws: 1 } });
  });

  it('cannot be skipped', () => {
    const state = run(three(), '65');
    expect(run(state, 'next')).toBe(state);
    expect(losers(state)).toEqual([]);
  });
});

it('needs two players', () => {
  expect(() => newGame([player('a')])).toThrow('at least two');
  expect(() => newGame([])).toThrow('at least two');
});

describe('an ending', () => {
  const players = ['a', 'b'].map(player);
  const round = ['65', 'done', '64', 'done'];

  it('does not exist by default', () => {
    const over = run(two(), ...round);
    expect(isLastRound(over)).toBe(false);
    expect(isFinished(over)).toBe(false);
  });

  it('comes after a number of rounds', () => {
    const start = newGame(players, { type: 'rounds', count: 2 });
    const first = run(start, ...round);
    expect(isFinished(first)).toBe(false);
    const last = run(first, 'next');
    expect(isLastRound(last)).toBe(true);
    expect(isFinished(last)).toBe(false);
    expect(isFinished(run(last, ...round))).toBe(true);
  });

  it('comes after the round in which somebody has enough sips', () => {
    const start = newGame(players, { type: 'sips', count: 10 });
    const early = run(start, '11', '55');
    expect(isLastRound(early)).toBe(false);
    const enough = run(early, '55');
    expect(isLastRound(enough)).toBe(true);
    // Bob still has a turn.
    expect(enough.phase).toBe('throwing');
    const over = run(enough, '65', 'done');
    expect(isFinished(over)).toBe(true);
  });

  it('starts no other round, but the players can still change', () => {
    const over = run(newGame(players, { type: 'rounds', count: 1 }), ...round);
    expect(run(over, 'next')).toBe(over);
    expect(run(over, '65')).toBe(over);
    const three = [...players, player('c')];
    expect(isFinished(reduce(over, { type: 'players', players: three }))).toBe(true);
  });
});
