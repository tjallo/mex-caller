/**
 * Everything on the table: the game, and what the score display shows. Taps on any phone and the
 * camera change it only through this module.
 */
import { readDice, tappedDice } from '../game/dice.ts';
import {
  canChangePlayers,
  newGame,
  type Action,
  type Dice,
  type GameState,
  type Player,
} from '../game/engine.ts';
import { correct, lastDice, play, startOf, undo, type Game } from '../game/history.ts';
import { afterReading, EMPTY_BOARD, type Board } from '../live/board.ts';
import { score, type CallKey, type Face } from '../scoring/score.ts';
import type { ThrowEvent } from '../throws/throwDetector.ts';

/** The phone with the camera, or the id of a remote. */
export type PhoneId = string;
export const MAIN: PhoneId = 'main';

export interface Table {
  /** Goes up with every change, but not with notices of the camera. */
  rev: number;
  /** Null when the app only calls the scores. */
  game: Game | null;
  board: Board;
  /** The phone that changes the players. Everything else waits for it. */
  editor: PhoneId | null;
  /** After a reload, the last throw may still lie on the table. It must not count again. */
  isResumed: boolean;
}

export type TapAction = Exclude<Action, { type: 'throw' | 'players' }>;

export type Command =
  /** Two dice that were tapped in. They may replace the last throw. */
  | { type: 'dice'; faces: readonly [Face, Face]; correcting: boolean }
  | { type: 'action'; action: TapAction }
  | { type: 'undo' }
  | { type: 'startGame'; players: readonly Player[] }
  | { type: 'endGame' }
  /** Starts changing the players. */
  | { type: 'edit' }
  | { type: 'savePlayers'; players: readonly Player[] }
  /** Any phone may do this, so a forgotten phone can't block the game. */
  | { type: 'cancelEdit' };

export interface Outcome {
  table: Table;
  /** What must be shouted. */
  call: CallKey | null;
}

const facesOf = (dice: Dice) => [dice[0].face, dice[1].face] as const;

function boardOf(game: Game | null): Board {
  const dice = game && lastDice(game);
  return dice ? { faces: facesOf(dice), notice: null } : EMPTY_BOARD;
}

export function tableOf(game: Game | null): Table {
  const board = boardOf(game);
  return { rev: 0, game, board, editor: null, isResumed: board.faces !== null };
}

const change = (table: Table, changes: Partial<Table>): Table => ({
  ...table,
  ...changes,
  rev: table.rev + 1,
});
const silent = (table: Table): Outcome => ({ table, call: null });

/** Handles a tap on one of the phones. Returns the same table when it is not possible now. */
export function tap(table: Table, command: Command, phone: PhoneId): Outcome {
  const { game, editor } = table;
  if (editor !== null) {
    if (command.type === 'cancelEdit') return silent(change(table, { editor: null }));
    if (command.type !== 'savePlayers' || phone !== editor || !game) return silent(table);
    const next = play(game, { type: 'players', players: command.players });
    return silent(next === game ? table : change(table, { game: next, editor: null }));
  }
  switch (command.type) {
    case 'dice': {
      const { faces, correcting } = command;
      const next =
        game &&
        (correcting
          ? correct(game, faces)
          : play(game, { type: 'throw', dice: tappedDice(faces) }));
      const board: Board = { faces, notice: null };
      return {
        table: change(table, { game: next, board, isResumed: false }),
        call: score(...faces).key,
      };
    }
    case 'action': {
      const next = game && play(game, command.action);
      return silent(next === game ? table : change(table, { game: next }));
    }
    case 'undo': {
      if (!game || game.steps.length === 0) return silent(table);
      const next = undo(game);
      return silent(change(table, { game: next, board: boardOf(next) }));
    }
    case 'startGame': {
      if (game || command.players.length < 2) return silent(table);
      const next = startOf(newGame(command.players));
      return silent(change(table, { game: next, board: EMPTY_BOARD, isResumed: false }));
    }
    case 'endGame':
      return silent(game ? change(table, { game: null }) : table);
    case 'edit':
      return silent(
        game && canChangePlayers(game.state) ? change(table, { editor: phone }) : table,
      );
    case 'savePlayers':
    case 'cancelEdit':
      return silent(table);
  }
}

/** Handles one reading of the camera. */
export function read(table: Table, event: ThrowEvent | null, diceInView: number): Outcome {
  if (table.editor !== null) return silent(table);
  const { game, board } = table;

  if (event?.type === 'settled') {
    const { faces, kept } = event;
    const isSame = board.faces && score(...board.faces).key === score(...faces).key;
    if (table.isResumed && isSame) {
      return silent({ ...table, isResumed: false, board: { ...board, notice: null } });
    }
    const dice = game && readDice(game.state.turn.dice, faces, kept);
    const called = dice ? facesOf(dice) : faces;
    return {
      table: change(table, {
        game: game && dice && play(game, { type: 'throw', dice }),
        board: { faces: called, notice: null },
        isResumed: false,
      }),
      call: score(...called).key,
    };
  }
  const next = afterReading(board, event, diceInView);
  return silent(next === board ? table : { ...table, board: next });
}

/** Frees the table when the phone that changes the players is gone. */
export const release = (table: Table, phone: PhoneId): Table =>
  table.editor === phone ? change(table, { editor: null }) : table;

/** What a phone needs to show the table. */
export interface TableView {
  rev: number;
  game: GameState | null;
  canUndo: boolean;
  board: Board;
  /** Who changes the players. */
  editor: 'you' | 'other' | null;
}

export const viewOf = (table: Table, phone: PhoneId): TableView => ({
  rev: table.rev,
  game: table.game?.state ?? null,
  canUndo: (table.game?.steps.length ?? 0) > 0,
  board: table.board,
  editor: table.editor === null ? null : table.editor === phone ? 'you' : 'other',
});
