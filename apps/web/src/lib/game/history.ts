import type { Face } from '../scoring/score.ts';
import { reduce, type Action, type Dice, type GameState } from './engine.ts';

/** A game with everything that happened, for undo and corrections. */
export interface Game {
  state: GameState;
  steps: readonly { before: GameState; action: Action }[];
}

export const startOf = (state: GameState): Game => ({ state, steps: [] });

/** Returns the same game when the action is not possible now. */
export function play(game: Game, action: Action): Game {
  const state = reduce(game.state, action);
  if (state === game.state) return game;
  return { state, steps: [...game.steps, { before: game.state, action }] };
}

export function undo(game: Game): Game {
  const last = game.steps.at(-1);
  return last ? { state: last.before, steps: game.steps.slice(0, -1) } : game;
}

/** The dice of the last throw, or null before the first one. */
export function lastDice(game: Game): Dice | null {
  const action = game.steps.findLast((step) => step.action.type === 'throw')?.action;
  return action?.type === 'throw' ? action.dice : null;
}

/** Changes the last throw. What was tapped after it no longer counts. */
export function correct(game: Game, faces: readonly [Face, Face]): Game {
  const index = game.steps.findLastIndex((step) => step.action.type === 'throw');
  const step = game.steps[index];
  if (step?.action.type !== 'throw') return game;
  const [first, second] = step.action.dice;
  // The user doesn't say which die is which. A face that was read right stays with its die.
  const swap =
    (faces[0] !== first.face && faces[1] === first.face) ||
    (faces[1] !== second.face && faces[0] === second.face);
  const [a, b] = swap ? [faces[1], faces[0]] : faces;
  const dice: Dice = [
    { ...first, face: a },
    { ...second, face: b },
  ];
  return play({ state: step.before, steps: game.steps.slice(0, index) }, { type: 'throw', dice });
}
