import { currentPlayer, mayKeep, throwsLeft, type GameEvent, type GameState } from './engine.ts';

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
        if (event.reason === 'knight') return `${name}, the Knight, ${drinks}`;
        if (event.reason === 'goodbye') return `${name}, no longer the Knight, ${drinks}`;
        if (event.reason === 'round') return `${name} loses and ${drinks}`;
        return `${name} ${drinks}`;
      }
      case 'newKnight':
        return `${nameOf(state, event.playerId)} is now the Knight`;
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

/** What the player can do next. */
export function hint(state: GameState): string {
  const { turn, phase } = state;
  const name = currentPlayer(state).name;
  if (phase === 'roundOver') return `${name} starts the next round`;
  if (phase === 'pointing') return `${name}, point with your elbow! At whom?`;
  if (turn.score?.kind === 'stuck') return 'Quick, grab both dice!';
  if (!turn.dice) return 'Throw both dice';
  if (turn.score?.kind === 'point') return 'Throw both dice again';
  const keep = mayKeep(state);
  if (keep.length === 0) return 'Throw both dice again, or stop';
  return keep.length === 2 ? 'You may keep one of the dice' : `You may keep the ${keep[0]?.face}`;
}

/** For example "throw 2 of 3". */
export const throwCount = (state: GameState): string =>
  `throw ${state.limit - throwsLeft(state) + 1} of ${state.limit}`;
