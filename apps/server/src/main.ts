import { createSignalServer } from './server.ts';

const { HOST = '127.0.0.1', PORT = '8787', STUN_URLS = '' } = process.env;
const stun = STUN_URLS.split(',')
  .map((url) => url.trim())
  .filter(Boolean);
const wrong = stun.find((url) => !/^stun:[\w.-]+(:\d+)?$/.test(url));
if (wrong) {
  // No relays (`turn:`): the camera picture must never pass through a server.
  console.error(`STUN_URLS has "${wrong}". Only stun:HOST or stun:HOST:PORT is allowed.`);
  process.exit(1);
}

const server = createSignalServer({ stun });
server.listen(Number(PORT), HOST, () => console.log(`Listening on ${HOST}:${PORT}`));
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
