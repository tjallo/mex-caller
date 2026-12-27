import type { Player } from './engine.ts';
import type { Evening } from './evening.ts';
import type { Game } from './history.ts';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const GAME_KEY = 'mex-caller.game.1';
const NAMES_KEY = 'mex-caller.players';
const EVENING_KEY = 'mex-caller.evening.1';
/** Enough to undo several turns, and small enough to save after every throw. */
const MAX_STEPS = 50;

/** Saves the game, so it survives a reload. Storage may be blocked; then it is only in memory. */
export function saveGame(game: Game | null, store: () => Store = () => localStorage): void {
  try {
    if (!game) store().removeItem(GAME_KEY);
    else {
      const recent = { ...game, steps: game.steps.slice(-MAX_STEPS) };
      store().setItem(GAME_KEY, JSON.stringify(recent));
    }
  } catch {
    // not saved
  }
}

export function loadGame(store: () => Store = () => localStorage): Game | null {
  try {
    const game = JSON.parse(store().getItem(GAME_KEY) ?? 'null') as Game | null;
    return game && Array.isArray(game.steps) && game.state.players.length >= 2 ? game : null;
  } catch {
    return null;
  }
}

/** The names of last time, for the next game. */
export function savePlayers(players: readonly Player[], store: () => Store = () => localStorage) {
  try {
    store().setItem(NAMES_KEY, JSON.stringify(players.map((player) => player.name)));
  } catch {
    // not saved
  }
}

export function loadNames(store: () => Store = () => localStorage): string[] {
  try {
    const names: unknown = JSON.parse(store().getItem(NAMES_KEY) ?? '[]');
    return Array.isArray(names) ? names.filter((name) => typeof name === 'string') : [];
  } catch {
    return [];
  }
}

export function saveEvening(evening: Evening | null, store: () => Store = () => localStorage) {
  try {
    if (evening) store().setItem(EVENING_KEY, JSON.stringify(evening));
    else store().removeItem(EVENING_KEY);
  } catch {
    // not saved
  }
}

export function loadEvening(store: () => Store = () => localStorage): Evening | null {
  try {
    const evening = JSON.parse(store().getItem(EVENING_KEY) ?? 'null') as Evening | null;
    const isValid =
      typeof evening?.games === 'number' &&
      typeof evening.endedAt === 'number' &&
      evening.players.every(({ name, sips }) => typeof name === 'string' && Number.isFinite(sips));
    return isValid ? evening : null;
  } catch {
    return null;
  }
}
