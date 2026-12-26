/**
 * What the phones and the server say to each other. The server only passes on `data`, which the
 * phones encrypt with a key that it doesn't have.
 */

/** Goes up when an old and a new version can't work together. */
export const PROTOCOL_VERSION = 1;
/** The last part of the server's address. */
export const SIGNAL_PATH = 'signal';
export const SERVICE = 'mex-caller-signal';
export const MAX_REMOTES = 4;
/** Bytes. A connection offer with video is about 10 kB when encrypted. */
export const MAX_MESSAGE = 64 * 1024;

/** The main phone has the camera and the game. */
export type Role = 'main' | 'remote';

export const CLOSE = {
  /** Another main phone, or the same one after a reload, took over. */
  replaced: 4001,
  full: 4002,
  tooFast: 4003,
  badMessage: 4004,
} as const;

export type ClientMessage = {
  /** Only from the main phone. A remote always talks to the main phone. */
  to?: string;
  data: string;
};

export type ServerMessage =
  /** To everybody, first. `stun` are servers that tell a phone its public address. */
  | { type: 'welcome'; stun: string[]; mainOnline: boolean }
  /** To the main phone. */
  | { type: 'leave'; from: string }
  | { type: 'data'; from: string; data: string }
  /** To the remotes. */
  | { type: 'main'; online: boolean };

export const isRoom = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{32}$/.test(value);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function parseClientMessage(text: string): ClientMessage | null {
  const value = parseJson(text);
  if (!isRecord(value) || typeof value.data !== 'string') return null;
  if (value.to === undefined) return { data: value.data };
  return typeof value.to === 'string' ? { to: value.to, data: value.data } : null;
}

export function parseServerMessage(text: string): ServerMessage | null {
  const value = parseJson(text);
  if (!isRecord(value)) return null;
  const { type, from, data, online, stun, mainOnline } = value;
  if (type === 'welcome' && Array.isArray(stun) && typeof mainOnline === 'boolean') {
    return { type, stun: stun.filter((url) => typeof url === 'string'), mainOnline };
  }
  if (type === 'main' && typeof online === 'boolean') return { type, online };
  if (type === 'leave' && typeof from === 'string') return { type, from };
  if (type === 'data' && typeof from === 'string' && typeof data === 'string') {
    return { type, from, data };
  }
  return null;
}
