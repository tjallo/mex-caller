/** Between the main phone and a remote. Encrypted, through the server or directly. */
import { z } from 'zod';
import { Request, TableView } from './table.ts';

/** Goes up when an old and a new version can't work together. */
export const PROTOCOL_VERSION = 1;

/** The first message of a remote. It proves that the remote knows the secret. */
export const Hello = z.object({
  version: z.number(),
  /** Stays the same while the page of the remote is open. */
  id: z.string(),
  nonce: z.string(),
});
export type Hello = z.infer<typeof Hello>;

export const Answer = z.object({
  version: z.number(),
  /** Changes when the main phone reloads the app. */
  id: z.string(),
  nonce: z.string(),
});
export type Answer = z.infer<typeof Answer>;

/** A part of the handshake for a direct connection. */
const RtcPart = z.object({
  description: z.object({ type: z.enum(['offer', 'answer']), sdp: z.string() }).optional(),
  candidate: z
    .object({
      candidate: z.string(),
      sdpMid: z.string().nullish(),
      sdpMLineIndex: z.number().nullish(),
      usernameFragment: z.string().nullish(),
    })
    .optional(),
});
export type RtcPart = z.infer<typeof RtcPart>;

/** `attempt` tells which direct connection it belongs to. */
const RtcMessage = RtcPart.extend({ type: z.literal('rtc'), attempt: z.number() });
export type RtcMessage = z.infer<typeof RtcMessage>;

export const RemoteView = z.object({
  /** Start was tapped on the main phone. */
  started: z.boolean(),
  table: TableView,
  muted: z.boolean(),
  /** Who sees the camera picture. */
  camera: z.enum(['you', 'other']).nullable(),
  /** The names of last time, for a new game. */
  names: z.array(z.string()).readonly(),
});
export type RemoteView = z.infer<typeof RemoteView>;

export const ToRemote = z.discriminatedUnion('type', [
  /** `count` goes up, because an older one can arrive later over the other path. */
  z.object({ type: z.literal('view'), count: z.number(), view: RemoteView }),
  z.object({ type: z.literal('reply'), id: z.number(), ok: z.boolean() }),
  RtcMessage,
]);
export type ToRemote = z.infer<typeof ToRemote>;

export const ToMain = z.discriminatedUnion('type', [
  /** `rev` is the table that the user saw. A tap on an older one is refused. */
  z.object({ type: z.literal('request'), id: z.number(), rev: z.number(), request: Request }),
  RtcMessage,
]);
export type ToMain = z.infer<typeof ToMain>;
