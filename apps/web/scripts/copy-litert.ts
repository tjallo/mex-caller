// Copies the LiteRT.js runtime from node_modules to static/litert/, so the site serves it itself.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = new URL('.', import.meta.resolve('@litertjs/core/wasm/litert_wasm_internal.js'));
const target = new URL('../static/litert/', import.meta.url);

// Single-threaded builds: with relaxed SIMD, and a fallback for browsers without it.
const FILES = ['litert_wasm_internal', 'litert_wasm_compat_internal'];

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
for (const file of FILES.flatMap((name) => [`${name}.js`, `${name}.wasm`])) {
  cpSync(new URL(file, source), new URL(file, target));
}
console.log(`LiteRT.js runtime copied to ${fileURLToPath(target)}`);
