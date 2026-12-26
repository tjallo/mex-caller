/** What a remote and the main phone say to each other, over either path. */
import type { Player } from '../game/engine.ts';
import { FACES, type Face } from '../scoring/score.ts';
import type { Command, TableView, TapAction } from '../table/table.ts';
import type { RtcPart } from './direct.ts';

export type Request = Command | { type: 'mute'; muted: boolean } | { type: 'camera'; on: boolean };

export interface RemoteView {
  /** Start was tapped on the main phone. */
  started: boolean;
  table: TableView;
  muted: boolean;
  /** Who sees the camera picture. */
  camera: 'you' | 'other' | null;
  /** The names of last time, for a new game. */
  names: readonly string[];
}

/** `attempt` tells which direct connection a part belongs to. */
export type RtcMessage = { type: 'rtc'; attempt: number } & RtcPart;
export type ToRemote =
  | { type: 'view'; count: number; view: RemoteView }
  | { type: 'reply'; id: number; ok: boolean }
  | RtcMessage;
export type ToMain =
  /** `rev` is the table that the user saw. A tap on an older one is refused. */
  { type: 'request'; id: number; rev: number; request: Request } | RtcMessage;

export const MAX_PLAYERS = 20;
export const MAX_NAME = 20;

type Fields = Record<string, unknown>;
const isRecord = (value: unknown): value is Fields => typeof value === 'object' && value !== null;
const isFace = (value: unknown): value is Face => (FACES as readonly unknown[]).includes(value);
const isId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 40;

function parsePlayers(value: unknown): Player[] | null {
  if (!Array.isArray(value) || value.length > MAX_PLAYERS) return null;
  const players: Player[] = [];
  for (const each of value as unknown[]) {
    if (!isRecord(each) || !isId(each.id) || typeof each.name !== 'string') return null;
    const name = each.name.trim().slice(0, MAX_NAME);
    if (!name || players.some((player) => player.id === each.id)) return null;
    players.push({ id: each.id, name });
  }
  return players;
}

function parseAction(value: unknown): TapAction | null {
  if (!isRecord(value)) return null;
  const { type, targetId } = value;
  if (type === 'point') return isId(targetId) ? { type, targetId } : null;
  return type === 'stuck' || type === 'done' || type === 'nextRound' ? { type } : null;
}

/** A remote may run another version, so nothing is taken for granted. */
export function parseRequest(value: unknown): Request | null {
  if (!isRecord(value)) return null;
  switch (value.type) {
    case 'dice': {
      const [first, second] = Array.isArray(value.faces) ? (value.faces as unknown[]) : [];
      if (!isFace(first) || !isFace(second)) return null;
      return { type: 'dice', faces: [first, second], correcting: value.correcting === true };
    }
    case 'action': {
      const action = parseAction(value.action);
      return action && { type: 'action', action };
    }
    case 'startGame':
    case 'savePlayers': {
      const players = parsePlayers(value.players);
      return players && { type: value.type, players };
    }
    case 'undo':
    case 'endGame':
    case 'edit':
    case 'cancelEdit':
      return { type: value.type };
    case 'mute':
      return typeof value.muted === 'boolean' ? { type: 'mute', muted: value.muted } : null;
    case 'camera':
      return typeof value.on === 'boolean' ? { type: 'camera', on: value.on } : null;
    default:
      return null;
  }
}

function parseRtc(value: Fields): RtcMessage | null {
  if (typeof value.attempt !== 'number') return null;
  const message: RtcMessage = { type: 'rtc', attempt: value.attempt };
  if (isRecord(value.description)) {
    message.description = value.description as unknown as RTCSessionDescriptionInit;
  }
  if (isRecord(value.candidate)) message.candidate = value.candidate as RTCIceCandidateInit;
  return message;
}

export function parseToMain(value: unknown): ToMain | null {
  if (!isRecord(value)) return null;
  if (value.type === 'rtc') return parseRtc(value);
  const { type, id, rev } = value;
  const request = parseRequest(value.request);
  if (type !== 'request' || typeof id !== 'number' || typeof rev !== 'number' || !request) {
    return null;
  }
  return { type, id, rev, request };
}

/** The main phone has the same version of these messages, or the connection stops at the hello. */
export function parseToRemote(value: unknown): ToRemote | null {
  if (!isRecord(value)) return null;
  if (value.type === 'rtc') return parseRtc(value);
  return value.type === 'view' || value.type === 'reply' ? (value as unknown as ToRemote) : null;
}
