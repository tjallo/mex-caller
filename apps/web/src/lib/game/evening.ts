/** The games that belong together. Only the sips per name are kept, on the main phone. */
import type { Tally } from './tally.ts';

export interface Evening {
  /** Games that ended. */
  games: number;
  /** When the last one ended, in milliseconds since 1970. */
  endedAt: number;
  players: readonly { name: string; sips: number }[];
}

/** After this long, the next game starts a new evening. */
const PAUSE_MS = 12 * 60 * 60 * 1000;

export const isSameName = (a: string, b: string): boolean =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/** The evening that a game which starts now belongs to. */
export const goingOn = (evening: Evening | null, now: number): Evening | null =>
  evening && Math.abs(now - evening.endedAt) < PAUSE_MS ? evening : null;

/** Adds a game. Players are recognised by their name, because each game gives them new ids. */
export function withGame(evening: Evening | null, tally: Tally, now: number): Evening {
  const players = (evening?.players ?? []).map((player) => ({ ...player }));
  for (const { name, sips } of tally.players) {
    const known = players.find((player) => isSameName(player.name, name));
    if (known) known.sips += sips;
    else players.push({ name, sips });
  }
  return { games: (evening?.games ?? 0) + 1, endedAt: now, players };
}
