/**
 * Everything on the table: the game, and what the score display shows. Taps on any phone and the
 * camera change it only through this module.
 */
import type { Command, TableView } from '@mex-caller/protocol';
import { readDice, tappedDice } from '../game/dice.ts';
import { canChangePlayers, isFinished, newGame, type Dice } from '../game/engine.ts';
import { goingOn, withGame, type Evening } from '../game/evening.ts';
import { overviewOf, type Overview } from '../game/overview.ts';
import { correct, lastDice, play, startOf, undo, type Game } from '../game/history.ts';
import { afterReading, EMPTY_BOARD, type Board } from '../live/board.ts';
import { score, type CallKey } from '../scoring/score.ts';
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
  /** Of the game that just ended, until somebody closes it or a new game starts. */
  overview: Overview | null;
  /** The games that ended this evening. */
  evening: Evening | null;
}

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

export function tableOf(game: Game | null, evening: Evening | null = null): Table {
  const board = boardOf(game);
  const isResumed = board.faces !== null;
  return { rev: 0, game, board, editor: null, isResumed, overview: null, evening };
}

const change = (table: Table, changes: Partial<Table>): Table => ({
  ...table,
  ...changes,
  rev: table.rev + 1,
});
const silent = (table: Table): Outcome => ({ table, call: null });

/** Handles a tap on one of the phones. Returns the same table when it is not possible now. */
export function tap(
  table: Table,
  command: Command,
  phone: PhoneId,
  now: number = Date.now(),
): Outcome {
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
      if (game && !correcting && isFinished(game.state)) return silent(table);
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
      const next = startOf(newGame(command.players, command.ending));
      return silent(
        change(table, {
          game: next,
          board: EMPTY_BOARD,
          isResumed: false,
          overview: null,
          evening: goingOn(table.evening, now),
        }),
      );
    }
    case 'endGame': {
      if (!game) return silent(table);
      const overview = overviewOf(game.state, table.evening);
      const evening = overview ? withGame(table.evening, overview.tally, now) : table.evening;
      return silent(change(table, { game: null, overview, evening }));
    }
    case 'newEvening': {
      if (game || !table.evening) return silent(table);
      const overview = table.overview && { ...table.overview, evening: undefined };
      return silent(change(table, { overview, evening: null }));
    }
    case 'closeOverview':
      return silent(table.overview ? change(table, { overview: null }) : table);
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
  // Dice that are thrown now are not part of the game.
  if (game && isFinished(game.state)) return silent(table);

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
export const viewOf = (table: Table, phone: PhoneId): TableView => ({
  rev: table.rev,
  game: table.game?.state ?? null,
  canUndo: (table.game?.steps.length ?? 0) > 0,
  board: table.board,
  overview: table.overview,
  evening: table.evening,
  editor: table.editor === null ? null : table.editor === phone ? 'you' : 'other',
});
