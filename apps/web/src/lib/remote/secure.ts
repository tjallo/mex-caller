/**
 * Encryption between paired phones. The key comes from the secret in the QR code, which never
 * reaches the server: it is in the part of the address after `#`.
 */
const encoder = new TextEncoder();
const decoder = new TextDecoder();

type Bytes = Uint8Array<ArrayBuffer>;
const random = (length: number): Bytes => crypto.getRandomValues(new Uint8Array(length));

function toBase64(bytes: Bytes): string {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}
const fromBase64 = (text: string): Bytes =>
  Uint8Array.from(atob(text), (character) => character.charCodeAt(0));

/** 128 random bits, safe to put in an address. */
export const newSecret = (): string =>
  toBase64(random(16)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
export const isSecret = (value: unknown): value is string =>
  typeof value === 'string' && /^[\w-]{22}$/.test(value);
export const newNonce = (): string => toBase64(random(16));

export interface Keys {
  /** The name under which the server brings the phones together. It says nothing about the key. */
  room: string;
  key: CryptoKey;
}

export async function keysOf(secret: string): Promise<Keys> {
  const base = await crypto.subtle.importKey('raw', encoder.encode(secret), 'HKDF', false, [
    'deriveBits',
    'deriveKey',
  ]);
  const purpose = (info: string) => ({
    name: 'HKDF',
    hash: 'SHA-256',
    salt: encoder.encode('mex-caller'),
    info: encoder.encode(info),
  });
  const [room, key] = await Promise.all([
    crypto.subtle.deriveBits(purpose('room'), base, 128),
    crypto.subtle.deriveKey(purpose('messages'), base, { name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]),
  ]);
  const hex = [...new Uint8Array(room)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return { room: hex, key };
}

/** The label is not secret, but opening only works with the same one. */
export async function seal(key: CryptoKey, label: string, value: unknown): Promise<string> {
  const iv = random(12);
  const algorithm = { name: 'AES-GCM', iv, additionalData: encoder.encode(label) };
  const sealed = await crypto.subtle.encrypt(algorithm, key, encoder.encode(JSON.stringify(value)));
  const whole = new Uint8Array(iv.length + sealed.byteLength);
  whole.set(iv);
  whole.set(new Uint8Array(sealed), iv.length);
  return toBase64(whole);
}

/** Throws when the text was made with another key or label, or changed on the way. */
export async function open(key: CryptoKey, label: string, text: string): Promise<unknown> {
  const whole = fromBase64(text);
  const algorithm = {
    name: 'AES-GCM',
    iv: whole.slice(0, 12),
    additionalData: encoder.encode(label),
  };
  return JSON.parse(decoder.decode(await crypto.subtle.decrypt(algorithm, key, whole.slice(12))));
}

export interface ChannelOptions {
  key: CryptoKey;
  /** Random numbers of both phones, so messages of an earlier connection don't fit. */
  context: string;
  role: 'main' | 'remote';
  transmit: (text: string) => void;
  onvalue: (value: unknown) => void;
  /** A message was changed, repeated or left out. */
  onbroken: () => void;
}

/** Encrypted messages in a fixed order: the server can't change, repeat or swap them. */
export class Channel {
  private readonly options: ChannelOptions;
  private sent = 0;
  private received = 0;
  private sending = Promise.resolve();
  private receiving = Promise.resolve();
  private isClosed = false;

  constructor(options: ChannelOptions) {
    this.options = options;
  }

  private label(role: string, count: number) {
    return `${role} ${count} ${this.options.context}`;
  }

  send(value: unknown): void {
    const { key, role, transmit } = this.options;
    const label = this.label(role, (this.sent += 1));
    this.sending = this.sending.then(async () => {
      const text = await seal(key, label, value);
      if (!this.isClosed) transmit(text);
    });
  }

  receive(text: string): void {
    const { key, role, onvalue, onbroken } = this.options;
    const label = this.label(role === 'main' ? 'remote' : 'main', (this.received += 1));
    this.receiving = this.receiving.then(async () => {
      if (this.isClosed) return;
      let value: unknown;
      try {
        value = await open(key, label, text);
      } catch {
        this.close();
        onbroken();
        return;
      }
      if (!this.isClosed) onvalue(value);
    });
  }

  close(): void {
    this.isClosed = true;
  }
}
