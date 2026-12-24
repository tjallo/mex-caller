import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset links, so the static build works under any path.
  base: './',
  publicDir: 'static',
  plugins: [svelte()],
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    coverage: {
      // The pure modules (see TECHNICAL.md).
      include: ['src/lib/{scoring,throws,game}/**/*.ts'],
      thresholds: { branches: 95 },
    },
  },
});
