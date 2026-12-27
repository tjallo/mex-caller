/** The table as phones show it, and the taps that change it. */
import { z } from 'zod';

export const MAX_PLAYERS = 20;
export const MAX_NAME = 20;

const Face = z.literal([1, 2, 3, 4, 5, 6]);
const Faces = z.tuple([Face, Face]).readonly();

export const Player = z.object({
  id: z.string().min(1).max(40),
  name: z.string().trim().min(1).max(MAX_NAME),
});
const Players = z
  .array(Player)
  .max(MAX_PLAYERS)
  .refine((players) => new Set(players.map((player) => player.id)).size === players.length)
  .readonly();

/** When a game stops: after a number of rounds, or when somebody has drunk a number of sips. */
export const Ending = z.object({
  type: z.enum(['rounds', 'sips']),
  count: z.number().int().min(1).max(100),
});
export type Ending = z.infer<typeof Ending>;

export const TapAction = z.discriminatedUnion('type', [
  z.object({ type: z.literal('point'), targetId: z.string() }),
  z.object({ type: z.literal('stuck') }),
  z.object({ type: z.literal('done') }),
  z.object({ type: z.literal('nextRound') }),
]);
export type TapAction = z.infer<typeof TapAction>;

const commands = [
  /** Two dice that were tapped in. They may replace the last throw. */
  z.object({ type: z.literal('dice'), faces: Faces, correcting: z.boolean() }),
  z.object({ type: z.literal('action'), action: TapAction }),
  z.object({ type: z.literal('undo') }),
  /** Without an ending, the game goes on until somebody ends it. */
  z.object({ type: z.literal('startGame'), players: Players, ending: Ending.optional() }),
  /** Shows the overview on every phone. A rematch is `startGame` with its players. */
  z.object({ type: z.literal('endGame') }),
  z.object({ type: z.literal('closeOverview') }),
  /** The next game counts from zero, also for the evening. */
  z.object({ type: z.literal('newEvening') }),
  /** Starts changing the players. Everything else then waits. */
  z.object({ type: z.literal('edit') }),
  z.object({ type: z.literal('savePlayers'), players: Players }),
  /** Any phone may do this, so a forgotten phone can't block the game. */
  z.object({ type: z.literal('cancelEdit') }),
] as const;

/** A change of the table. */
export const Command = z.discriminatedUnion('type', commands);
export type Command = z.infer<typeof Command>;

/** What a remote can ask: a change of the table, or something about the main phone. */
export const Request = z.discriminatedUnion('type', [
  ...commands,
  z.object({ type: z.literal('mute'), muted: z.boolean() }),
  z.object({ type: z.literal('camera'), on: z.boolean() }),
]);
export type Request = z.infer<typeof Request>;

const Score = z.object({
  key: z.enum([
    ...(['21', '31', '32', '41', '42', '43', '51', '52', '53', '54', '61', '62'] as const),
    ...(['63', '64', '65', '100', '200', '300', '400', '500', '600'] as const),
  ]),
  kind: z.enum(['mex', 'double', 'normal', 'stuck', 'point']),
  rank: z.number().nullable(),
});
const Die = z.object({ id: z.literal([0, 1]), face: Face, keptBefore: z.boolean() });

const GameEvent = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('drink'),
    playerId: z.string(),
    sips: z.number(),
    reason: z.enum(['knight', 'goodbye', 'point', 'round']),
  }),
  z.object({ type: z.literal('newKnight'), playerId: z.string() }),
  z.object({ type: z.literal('limit'), throws: z.number() }),
  z.object({ type: z.literal('illegalKeep') }),
  z.object({ type: z.literal('turnOver'), playerId: z.string(), score: Score }),
]);

const Tally = z.object({
  players: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        sips: z.number(),
        roundSips: z.number().optional(),
        mexes: z.number(),
        knightTurns: z.number(),
      }),
    )
    .readonly(),
  worst: z
    .object({ round: z.number(), sips: z.number(), names: z.array(z.string()).readonly() })
    .nullable(),
});

const Evening = z.object({
  games: z.number(),
  endedAt: z.number(),
  players: z.array(z.object({ name: z.string(), sips: z.number() })).readonly(),
});

/** The same as `GameState` of the game engine. The compiler complains when they differ. */
const Game = z.object({
  players: z.array(Player).readonly(),
  round: z.number(),
  starterId: z.string(),
  nextStarterId: z.string().optional(),
  limit: z.number(),
  mexes: z.number(),
  knightId: z.string().nullable(),
  results: z.array(z.object({ playerId: z.string(), score: Score })).readonly(),
  turn: z.object({
    throws: z.number(),
    dice: z.tuple([Die, Die]).readonly().nullable(),
    score: Score.nullable(),
  }),
  phase: z.enum(['throwing', 'pointing', 'roundOver']),
  events: z.array(GameEvent).readonly(),
  /** Missing when the main phone has an older version, or the game does. */
  tally: Tally.optional(),
  ending: Ending.optional(),
});

export const TableView = z.object({
  /** Goes up with every change. */
  rev: z.number(),
  /** Null when the app only calls the scores. */
  game: Game.nullable(),
  canUndo: z.boolean(),
  board: z.object({
    faces: Faces.nullable(),
    notice: z.enum(['unsure', 'tooManyDice']).nullable(),
  }),
  /** Of the game that just ended. Missing when the main phone has an older version. */
  overview: z
    .object({
      rounds: z.number(),
      players: z.array(Player).readonly(),
      tally: Tally,
      ending: Ending.optional(),
      evening: Evening.optional(),
    })
    .nullish(),
  /** The games before this one. Missing when the main phone has an older version. */
  evening: Evening.nullish(),
  /** Who changes the players. */
  editor: z.enum(['you', 'other']).nullable(),
});
export type TableView = z.infer<typeof TableView>;
