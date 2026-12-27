import {
  currentPlayer,
  isLastRound,
  mayKeep,
  throwsLeft,
  type GameEvent,
  type GameState,
} from './engine.ts';

export const sips = (count: number): string => `${count} ${count === 1 ? 'sip' : 'sips'}`;

export const nameOf = (state: GameState, id: string | null): string =>
  state.players.find((player) => player.id === id)?.name ?? '';

/** What the last action caused, one sentence each. By default everything. */
export function news(state: GameState, events: readonly GameEvent[] = state.events): string[] {
  return events.map((event) => {
    switch (event.type) {
      case 'drink': {
        const name = nameOf(state, event.playerId);
        const drinks = `drinks ${sips(event.sips)}`;
        if (event.reason === 'knight')
          return `Double ${event.sips}: ${name}, the Knight, ${drinks}`;
        if (event.reason === 'goodbye') return `${name}, no longer the Knight, ${drinks}`;
        if (event.reason === 'round') return `${name} loses and ${drinks}`;
        return `${name} ${drinks}`;
      }
      case 'newKnight':
        return `${nameOf(state, event.playerId)} is now the Knight, and drinks at every double`;
      case 'limit':
        return `Everyone gets ${event.throws} ${event.throws === 1 ? 'throw' : 'throws'} this round`;
      case 'illegalKeep':
        return 'That die was not allowed to stay on the table';
      case 'turnOver': {
        const { key, kind } = event.score;
        return `${nameOf(state, event.playerId)} has ${kind === 'mex' ? 'MEX' : key}`;
      }
    }
  });
}

/** For example "Round 3 of 10". */
export function roundTitle(state: GameState): string {
  const { round, ending } = state;
  if (!ending) return `Round ${round}`;
  if (isLastRound(state)) return `Round ${round}, the last one`;
  return ending.type === 'rounds'
    ? `Round ${round} of ${ending.count}`
    : `Round ${round}, until ${sips(ending.count)}`;
}

/** Why the game has finished. */
export function endingReached({ ending, tally }: GameState): string {
  if (ending?.type !== 'sips') return `You played ${ending?.count} rounds`;
  const names = tally?.players.filter((total) => total.sips >= ending.count) ?? [];
  const who =
    names.length > 3 ? `${names.length} players` : names.map(({ name }) => name).join(' and ');
  return `${who} reached ${sips(ending.count)}`;
}

/** What the player can do next. */
export function hint(state: GameState): string {
  const { turn, phase } = state;
  const name = currentPlayer(state).name;
  if (phase === 'roundOver') return `${name} starts the next round`;
  if (phase === 'pointing') return `${name}, point with your elbow! At whom?`;
  if (turn.score?.kind === 'stuck') return 'Quick, grab both dice!';
  if (!turn.dice) return 'Throw both dice';
  if (turn.score?.kind === 'point') return 'Throw both dice again';
  const stop = `or stop with ${turn.score?.key}`;
  const keep = mayKeep(state);
  if (keep.length === 0) return `Throw both dice, ${stop}`;
  const which = keep.length === 2 ? 'one of the dice' : `the ${keep[0]?.face}`;
  return `You may keep ${which}, ${stop}`;
}

/** Before the first throw "Throw 1 of 3", and then "2 throws left". The big score is of a throw that is over. */
export function throwsText(state: GameState): string {
  const left = throwsLeft(state);
  if (state.turn.throws === 0) return `Throw 1 of ${state.limit}`;
  return `${left} ${left === 1 ? 'throw' : 'throws'} left`;
}

/** For example "throw 2 of 3". */
export const throwCount = (state: GameState): string =>
  `throw ${state.limit - throwsLeft(state) + 1} of ${state.limit}`;
