import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [svelte()],
  test: {
    include: ['{apps,packages}/*/{src,scripts}/**/*.test.ts', 'scripts/**/*.test.ts'],
    coverage: {
      // The pure modules (see TECHNICAL.md).
      include: ['apps/web/src/lib/{scoring,throws,game,table}/**/*.ts'],
      thresholds: { branches: 95 },
    },
  },
});
