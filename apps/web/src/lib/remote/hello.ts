/** The first messages between two phones. They prove that both have the secret of the QR code. */
import { PROTOCOL_VERSION } from '@mex-caller/protocol';
import { open, seal } from './secure.ts';

/** Before an encrypted text: whether it is a hello or a numbered message. */
export const HELLO = 'h';
export const NUMBERED = 'm';

export interface Hello {
  version: number;
  /** Stays the same while the page of the remote is open. */
  id: string;
  nonce: string;
}
export interface Answer {
  version: number;
  /** Changes when the main phone reloads the app. */
  id: string;
  nonce: string;
}

const fieldsOf = (value: unknown) => (value ?? {}) as Record<string, unknown>;

export const sealHello = async (key: CryptoKey, id: string, nonce: string) =>
  HELLO + (await seal(key, 'hello', { version: PROTOCOL_VERSION, id, nonce } satisfies Hello));

export async function openHello(key: CryptoKey, text: string): Promise<Hello | null> {
  try {
    const { version, id, nonce } = fieldsOf(await open(key, 'hello', text.slice(1)));
    if (typeof version !== 'number' || typeof id !== 'string' || typeof nonce !== 'string') {
      return null;
    }
    return { version, id, nonce };
  } catch {
    return null;
  }
}

/** Only fits the hello with this nonce. */
export const sealAnswer = async (key: CryptoKey, helloNonce: string, id: string, nonce: string) =>
  HELLO +
  (await seal(key, `answer ${helloNonce}`, {
    version: PROTOCOL_VERSION,
    id,
    nonce,
  } satisfies Answer));

export async function openAnswer(
  key: CryptoKey,
  helloNonce: string,
  text: string,
): Promise<Answer | null> {
  try {
    const { version, id, nonce } = fieldsOf(await open(key, `answer ${helloNonce}`, text.slice(1)));
    if (typeof version !== 'number' || typeof id !== 'string' || typeof nonce !== 'string') {
      return null;
    }
    return { version, id, nonce };
  } catch {
    return null;
  }
}
