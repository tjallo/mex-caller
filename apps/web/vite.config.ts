import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import { serviceWorkerPlugin } from './scripts/service-worker.ts';

// The server in apps/server. The live site has it under the same path.
const proxy = { '/signal': { target: 'http://127.0.0.1:8787', ws: true } };

export default defineConfig({
  // Relative asset links, so the static build works under any path.
  base: './',
  publicDir: 'static',
  plugins: [svelte(), serviceWorkerPlugin()],
  server: { proxy },
  preview: {
    proxy,
    // The same policy as the live site, so the end-to-end tests notice what it blocks.
    headers: {
      'Content-Security-Policy':
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  },
});
