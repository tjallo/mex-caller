/** The rules of Mexxen (RULES.md) as a pure reducer. Sips and other news of a step are in `events`. */
import { score, type Face, type Score } from '../scoring/score.ts';
import { count, newTally, withPlayers, type Tally } from './tally.ts';

export type PlayerId = string;

export interface Player {
  id: PlayerId;
  name: string;
}

export interface DieState {
  id: 0 | 1;
  face: Face;
  /** Left on the table for this throw. It may then not be kept again. */
  keptBefore: boolean;
}
export type Dice = readonly [DieState, DieState];

/** When the game stops. The round is always finished first. */
export interface Ending {
  type: 'rounds' | 'sips';
  count: number;
}

export type Action =
  | { type: 'throw'; dice: Dice }
  | { type: 'point'; targetId: PlayerId }
  | { type: 'stuck' }
  | { type: 'done' }
  | { type: 'nextRound' }
  | { type: 'players'; players: readonly Player[] };

export type GameEvent =
  | {
      type: 'drink';
      playerId: PlayerId;
      sips: number;
      reason: 'knight' | 'goodbye' | 'point' | 'round';
    }
  | { type: 'newKnight'; playerId: PlayerId }
  | { type: 'limit'; throws: number }
  | { type: 'illegalKeep' }
  | { type: 'turnOver'; playerId: PlayerId; score: Score };

export interface Result {
  playerId: PlayerId;
  score: Score;
}

export interface GameState {
  /** In the order in which they sit at the table. */
  players: readonly Player[];
  round: number;
  starterId: PlayerId;
  /** Throws per player in this round. */
  limit: number;
  mexes: number;
  knightId: PlayerId | null;
  /** Who starts the next round, when the player who should has left. */
  nextStarterId?: PlayerId;
  /** The finished turns of this round, in order. */
  results: readonly Result[];
  turn: {
    /** Throws that count. 3-1 does not. */
    throws: number;
    dice: Dice | null;
    score: Score | null;
  };
  phase: 'throwing' | 'pointing' | 'roundOver';
  /** What the last action caused. */
  events: readonly GameEvent[];
  /** Totals of the whole game. A game that was saved by an older version has none. */
  tally?: Tally;
  /** Without one, the game goes on until somebody ends it. */
  ending?: Ending | undefined;
}

const MAX_THROWS = 3;
const NEW_TURN: GameState['turn'] = { throws: 0, dice: null, score: null };

export function newGame(players: readonly Player[], ending?: Ending): GameState {
  const [first] = players;
  if (!first || players.length < 2) throw new Error('A game needs at least two players');
  return {
    players,
    round: 1,
    starterId: first.id,
    limit: MAX_THROWS,
    mexes: 0,
    knightId: null,
    results: [],
    turn: NEW_TURN,
    phase: 'throwing',
    events: [],
    tally: newTally(players),
    ending,
  };
}

/** Whose turn it is. When the round is over: who starts the next one. */
export function currentPlayer(state: GameState): Player {
  const { players, results } = state;
  const isOver = state.phase === 'roundOver';
  const starterId = isOver ? nextStarter(state) : state.starterId;
  const start = players.findIndex((player) => player.id === starterId);
  return players[(start + (isOver ? 0 : results.length)) % players.length] as Player;
}

export const throwsLeft = (state: GameState): number =>
  state.phase === 'roundOver' ? 0 : state.limit - state.turn.throws;

/** Whether the game stops after this round. */
export function isLastRound({ ending, round, tally }: GameState): boolean {
  if (!ending) return false;
  if (ending.type === 'rounds') return round >= ending.count;
  return !!tally?.players.some((total) => total.sips >= ending.count);
}

/** Whether the ending was reached. Then only undo, a correction and ending the game are left. */
export const isFinished = (state: GameState): boolean =>
  state.phase === 'roundOver' && isLastRound(state);

/** The dice that may stay on the table for the next throw. */
export function mayKeep(state: GameState): DieState[] {
  const { dice, score: last } = state.turn;
  // After 3-1, and after escaping Stuck (assumption A2), both dice are thrown again.
  if (!dice || last?.kind === 'point' || last?.kind === 'stuck') return [];
  return dice.filter((die) => die.face <= 2 && !die.keptBefore);
}

export const canStop = (state: GameState): boolean =>
  state.phase === 'throwing' && state.turn.score !== null && state.turn.score.rank !== null;

export const canBeStuck = (state: GameState): boolean =>
  canStop(state) && state.turn.score?.kind === 'stuck';

const rankOf = (result: Result) => result.score.rank as number;

/** The players with the lowest score, in the order in which they threw. */
export function losers(state: GameState): PlayerId[] {
  if (state.phase !== 'roundOver') return [];
  const lowest = Math.min(...state.results.map(rankOf));
  return state.results.filter((result) => rankOf(result) === lowest).map((each) => each.playerId);
}

// With a tie, the loser who threw first starts (assumption A3).
const nextStarter = (state: GameState): PlayerId =>
  state.nextStarterId ?? (losers(state)[0] as PlayerId);

/** Handles one action. Returns the same state when the action is not possible now. */
export function reduce(state: GameState, action: Action): GameState {
  const next = step(state, action);
  if (next === state || !state.tally) return next;
  // The events that are left after changing the players were counted before.
  const isCounted = action.type === 'players';
  const tally = isCounted
    ? withPlayers(state.tally, next.players)
    : count(state.tally, next, next.round !== state.round);
  return { ...next, tally };
}

function step(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'throw':
      if (isFinished(state)) return state;
      // Players throw on without tapping "Next round" first.
      return handleThrow(state.phase === 'roundOver' ? nextRound(state) : state, action.dice);
    case 'point': {
      const isOther =
        action.targetId !== currentPlayer(state).id &&
        state.players.some((player) => player.id === action.targetId);
      if (state.phase !== 'pointing' || !isOther) return state;
      const drink = { type: 'drink', playerId: action.targetId, sips: 1, reason: 'point' } as const;
      return { ...state, phase: 'throwing', events: [drink] };
    }
    case 'stuck':
      return canBeStuck(state) ? endTurn(state, []) : state;
    case 'done':
      return canStop(state) ? endTurn(state, []) : state;
    case 'nextRound':
      return state.phase === 'roundOver' && !isFinished(state) ? nextRound(state) : state;
    case 'players':
      return canChangePlayers(state) && isValid(action.players)
        ? changePlayers(state, action.players)
        : state;
  }
}

/** Only between rounds, so the turns and sips of a round stay right. */
export const canChangePlayers = (state: GameState): boolean => state.phase === 'roundOver';

const isValid = (players: readonly Player[]): boolean =>
  players.length >= 2 && new Set(players.map((player) => player.id)).size === players.length;

function changePlayers(state: GameState, players: readonly Player[]): GameState {
  const stays = (id: PlayerId) => players.some((player) => player.id === id);
  // When the player who should start has left, the next one at the table starts.
  const start = state.players.findIndex((player) => player.id === nextStarter(state));
  const order = [...state.players.slice(start), ...state.players.slice(0, start)];
  const starter = order.find((player) => stays(player.id)) ?? (players[0] as Player);
  return {
    ...state,
    players,
    nextStarterId: starter.id,
    knightId: state.knightId !== null && stays(state.knightId) ? state.knightId : null,
    events: state.events.filter((event) => !('playerId' in event) || stays(event.playerId)),
  };
}

function handleThrow(before: GameState, dice: Dice): GameState {
  const { id } = currentPlayer(before);
  const events: GameEvent[] = [];
  const thrown = score(dice[0].face, dice[1].face);

  const kept = dice.filter((die) => die.keptBefore);
  const allowed = mayKeep(before).map((die) => die.id);
  if (kept.length > 1 || kept.some((die) => !allowed.includes(die.id))) {
    events.push({ type: 'illegalKeep' });
  }

  let { knightId, limit, mexes } = before;
  if (thrown.kind === 'double') {
    // The Knight from before this throw drinks. 1-1 costs a Knight who leaves one sip as well.
    const isKnighted = thrown.key === '100' && knightId !== id;
    if (knightId !== null) {
      const reason = isKnighted ? 'goodbye' : 'knight';
      events.push({ type: 'drink', playerId: knightId, sips: dice[0].face, reason });
    }
    if (isKnighted) {
      knightId = id;
      events.push({ type: 'newKnight', playerId: id });
    }
  }

  if (thrown.kind === 'point') {
    const turn = { ...before.turn, dice, score: thrown };
    return { ...before, turn, phase: 'pointing', events };
  }

  const turn = { throws: before.turn.throws + 1, dice, score: thrown };
  if (thrown.kind === 'mex') {
    mexes += 1;
    if (before.results.length === 0) {
      if (turn.throws < limit) events.push({ type: 'limit', throws: turn.throws });
      limit = turn.throws;
    }
  }
  const state: GameState = { ...before, phase: 'throwing', turn, knightId, limit, mexes, events };
  // Nothing beats mex, so it ends the turn (assumption A1).
  return thrown.kind === 'mex' || turn.throws >= limit ? endTurn(state, events) : state;
}

function endTurn(state: GameState, events: readonly GameEvent[]): GameState {
  const { id } = currentPlayer(state);
  const last = state.turn.score as Score;
  const results = [...state.results, { playerId: id, score: last }];
  const over: GameEvent = { type: 'turnOver', playerId: id, score: last };
  if (results.length < state.players.length) {
    return { ...state, results, turn: NEW_TURN, events: [...events, over] };
  }
  const ended: GameState = { ...state, results, turn: NEW_TURN, phase: 'roundOver' };
  const sips = 2 ** state.mexes;
  const drinks = losers(ended).map((playerId): GameEvent => ({
    type: 'drink',
    playerId,
    sips,
    reason: 'round',
  }));
  return { ...ended, events: [...events, over, ...drinks] };
}

function nextRound(state: GameState): GameState {
  const next: GameState = {
    ...state,
    round: state.round + 1,
    starterId: nextStarter(state),
    limit: MAX_THROWS,
    mexes: 0,
    results: [],
    turn: NEW_TURN,
    phase: 'throwing',
    events: [],
  };
  delete next.nextStarterId;
  return next;
}
