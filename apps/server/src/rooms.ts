/** Which phones belong together. Kept in memory only, for as long as the phones are connected. */
import {
  ClientMessage,
  CLOSE,
  MAX_REMOTES,
  parseJson,
  type Role,
  type ServerMessage,
} from '@mex-caller/protocol';

export interface Phone {
  send(message: ServerMessage): void;
  close(code: number): void;
}

interface Room {
  main: Phone | null;
  remotes: Map<string, Phone>;
}

export interface Visit {
  receive(text: string): void;
  leave(): void;
}

export class Rooms {
  private readonly rooms = new Map<string, Room>();
  private readonly stun: string[];
  private nextId = 0;

  constructor(stun: string[]) {
    this.stun = stun;
  }

  get size(): number {
    return this.rooms.size;
  }

  /** Lets a phone in, or closes it and returns null when the room is full. */
  enter(name: string, role: Role, phone: Phone): Visit | null {
    const room = this.rooms.get(name) ?? { main: null, remotes: new Map<string, Phone>() };
    if (role === 'remote' && room.remotes.size >= MAX_REMOTES) {
      phone.close(CLOSE.full);
      return null;
    }
    this.rooms.set(name, room);
    return role === 'main'
      ? this.enterMain(name, room, phone)
      : this.enterRemote(name, room, phone);
  }

  private enterMain(name: string, room: Room, phone: Phone): Visit {
    room.main?.close(CLOSE.replaced);
    room.main = phone;
    phone.send({ type: 'welcome', stun: this.stun, mainOnline: true });
    for (const remote of room.remotes.values()) remote.send({ type: 'main', online: true });
    return {
      receive: (text) => {
        if (room.main !== phone) return;
        const message = parseJson(ClientMessage, text);
        if (!message || message.to === undefined) phone.close(CLOSE.badMessage);
        // The remote may have left just now.
        else room.remotes.get(message.to)?.send({ type: 'data', from: 'main', data: message.data });
      },
      leave: () => {
        if (room.main !== phone) return; // replaced
        room.main = null;
        for (const remote of room.remotes.values()) remote.send({ type: 'main', online: false });
        this.tidy(name, room);
      },
    };
  }

  private enterRemote(name: string, room: Room, phone: Phone): Visit {
    const id = String((this.nextId += 1));
    room.remotes.set(id, phone);
    phone.send({ type: 'welcome', stun: this.stun, mainOnline: room.main !== null });
    return {
      receive: (text) => {
        const message = parseJson(ClientMessage, text);
        if (!message) phone.close(CLOSE.badMessage);
        else room.main?.send({ type: 'data', from: id, data: message.data });
      },
      leave: () => {
        if (!room.remotes.delete(id)) return;
        room.main?.send({ type: 'leave', from: id });
        this.tidy(name, room);
      },
    };
  }

  private tidy(name: string, room: Room) {
    if (!room.main && room.remotes.size === 0) this.rooms.delete(name);
  }
}
