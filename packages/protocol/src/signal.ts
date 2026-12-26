/**
 * Between a phone and the server. The server only passes on `data`, which the phones encrypt with
 * a key that it doesn't have.
 */
import { z } from 'zod';

/** The last part of the server's address. */
export const SIGNAL_PATH = 'signal';
export const SERVICE = 'mex-caller-signal';
export const MAX_REMOTES = 4;
/** Bytes. A connection offer with video is about 10 kB when encrypted. */
export const MAX_MESSAGE = 64 * 1024;

/** Why the server closed the connection. */
export const CLOSE = {
  /** Another main phone, or the same one after a reload, took over. */
  replaced: 4001,
  full: 4002,
  tooFast: 4003,
  badMessage: 4004,
} as const;

/** The address of a connection: `/signal?room=…&role=…`. */
export const SignalQuery = z.object({
  /** Made from the secret, but the secret can't be found from it. */
  room: z.string().regex(/^[0-9a-f]{32}$/),
  /** The main phone has the camera and the game. */
  role: z.enum(['main', 'remote']),
});
export type Role = z.infer<typeof SignalQuery>['role'];

/** The answer to a plain request for `/signal`. */
export const ServiceInfo = z.object({ service: z.literal(SERVICE), version: z.number() });

export const ClientMessage = z.object({
  /** Only from the main phone. A remote always talks to the main phone. */
  to: z.string().optional(),
  data: z.string(),
});
export type ClientMessage = z.infer<typeof ClientMessage>;

export const ServerMessage = z.discriminatedUnion('type', [
  /** To everybody, first. `stun` are servers that tell a phone its public address. */
  z.object({ type: z.literal('welcome'), stun: z.array(z.string()), mainOnline: z.boolean() }),
  z.object({ type: z.literal('data'), from: z.string(), data: z.string() }),
  /** To the main phone: a remote is gone. */
  z.object({ type: z.literal('leave'), from: z.string() }),
  /** To the remotes: the main phone came or went. */
  z.object({ type: z.literal('main'), online: z.boolean() }),
]);
export type ServerMessage = z.infer<typeof ServerMessage>;
