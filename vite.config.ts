import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';
import { serviceWorkerPlugin } from './scripts/service-worker.ts';

export default defineConfig({
  // Relative asset links, so the static build works under any path.
  base: './',
  publicDir: 'static',
  plugins: [svelte(), serviceWorkerPlugin()],
  preview: {
    // The same policy as the live site, so the end-to-end tests notice what it blocks.
    headers: {
      'Content-Security-Policy':
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    coverage: {
      // The pure modules (see TECHNICAL.md).
      include: ['src/lib/{scoring,throws,game}/**/*.ts'],
      thresholds: { branches: 95 },
    },
  },
});
