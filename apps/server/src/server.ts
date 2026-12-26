/** The server for `/signal`: passes encrypted messages between phones, and stores nothing. */
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { Duplex } from 'node:stream';
import {
  CLOSE,
  isRoom,
  MAX_MESSAGE,
  PROTOCOL_VERSION,
  SERVICE,
  SIGNAL_PATH,
} from '@mex-caller/protocol';
import { WebSocketServer, type WebSocket } from 'ws';
import { Budget } from './budget.ts';
import { Rooms } from './rooms.ts';

export interface Options {
  /** For example `stun:stun.example.com:3478`. */
  stun: string[];
  /** Finds phones that are gone without saying so. */
  pingMs?: number;
  maxPhones?: number;
  maxPhonesPerAddress?: number;
}

/** Bytes that may wait for a slow phone. */
const MAX_WAITING = 1024 * 1024;

const refuse = (socket: Duplex, status: string) =>
  socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);

/** Other websites may not use this server from their visitors' browsers. */
function isSameSite(request: IncomingMessage): boolean {
  try {
    return new URL(request.headers.origin ?? '').host === request.headers.host;
  } catch {
    return false;
  }
}

/** The address of the phone. Only the proxy on this machine can reach the server directly. */
function addressOf(request: IncomingMessage): string {
  const forwarded = String(request.headers['x-forwarded-for'] ?? '')
    .split(',')
    .at(-1)
    ?.trim();
  return forwarded || (request.socket.remoteAddress ?? '');
}

export function createSignalServer(options: Options): Server {
  const { stun, pingMs = 25_000, maxPhones = 2000, maxPhonesPerAddress = 50 } = options;
  const rooms = new Rooms(stun);
  const phones = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE });
  /** How many phones are connected from each address. In memory only, and never logged. */
  const perAddress = new Map<string, number>();
  const alive = new WeakSet<WebSocket>();

  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://server');
    const isKnown = request.method === 'GET' && pathname === `/${SIGNAL_PATH}`;
    response.writeHead(isKnown ? 200 : 404, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    });
    response.end(JSON.stringify(isKnown ? { service: SERVICE, version: PROTOCOL_VERSION } : {}));
  });

  server.on('upgrade', (request, socket, head) => {
    socket.on('error', () => socket.destroy());
    const url = new URL(request.url ?? '/', 'http://server');
    const room = url.searchParams.get('room');
    const role = url.searchParams.get('role');
    if (url.pathname !== `/${SIGNAL_PATH}`) return refuse(socket, '404 Not Found');
    if (!isSameSite(request)) return refuse(socket, '403 Forbidden');
    if (!isRoom(room) || (role !== 'main' && role !== 'remote')) {
      return refuse(socket, '400 Bad Request');
    }
    const address = addressOf(request);
    const count = perAddress.get(address) ?? 0;
    if (phones.clients.size >= maxPhones || count >= maxPhonesPerAddress) {
      return refuse(socket, '503 Service Unavailable');
    }

    phones.handleUpgrade(request, socket, head, (phone) => {
      perAddress.set(address, (perAddress.get(address) ?? 0) + 1);
      alive.add(phone);
      phone.on('pong', () => alive.add(phone));
      phone.on('error', () => phone.terminate());
      const budget = new Budget(200, 30, performance.now());
      const visit = rooms.enter(room, role, {
        send: (message) => {
          if (phone.bufferedAmount > MAX_WAITING) phone.terminate();
          else phone.send(JSON.stringify(message));
        },
        close: (code) => phone.close(code),
      });
      phone.on('message', (data, isBinary) => {
        if (isBinary) phone.close(CLOSE.badMessage);
        // Closing is better than dropping one message: the phones number them.
        else if (!budget.spend(performance.now())) phone.close(CLOSE.tooFast);
        else visit?.receive(String(data));
      });
      phone.on('close', () => {
        visit?.leave();
        const left = (perAddress.get(address) ?? 1) - 1;
        if (left > 0) perAddress.set(address, left);
        else perAddress.delete(address);
      });
    });
  });

  const pinging = setInterval(() => {
    for (const phone of phones.clients) {
      if (!alive.has(phone)) phone.terminate();
      else {
        alive.delete(phone);
        phone.ping();
      }
    }
  }, pingMs);
  server.on('close', () => clearInterval(pinging));
  const close = server.close.bind(server);
  // Open phones would keep the server running. They connect again by themselves.
  server.close = (done) => {
    for (const phone of phones.clients) phone.terminate();
    return close(done);
  };
  return server;
}
