/** The first messages between two phones. They prove that both have the secret of the QR code. */
import { Answer, Hello, parse, PROTOCOL_VERSION } from '@mex-caller/protocol';
import { open, seal } from './secure.ts';

/** Before an encrypted text: whether it is a hello or a numbered message. */
export const HELLO = 'h';
export const NUMBERED = 'm';

export const sealHello = async (key: CryptoKey, id: string, nonce: string) =>
  HELLO + (await seal(key, 'hello', { version: PROTOCOL_VERSION, id, nonce } satisfies Hello));

export const openHello = (key: CryptoKey, text: string) =>
  open(key, 'hello', text.slice(1)).then(
    (value) => parse(Hello, value),
    () => null,
  );

/** Only fits the hello with this nonce. */
export const sealAnswer = async (key: CryptoKey, helloNonce: string, id: string, nonce: string) =>
  HELLO +
  (await seal(key, `answer ${helloNonce}`, {
    version: PROTOCOL_VERSION,
    id,
    nonce,
  } satisfies Answer));

export const openAnswer = (key: CryptoKey, helloNonce: string, text: string) =>
  open(key, `answer ${helloNonce}`, text.slice(1)).then(
    (value) => parse(Answer, value),
    () => null,
  );
