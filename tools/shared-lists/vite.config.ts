/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained file, dist/index.html: opened as it is in a browser, and wrapped by src-tauri as the desktop app.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [svelte(), viteSingleFile()],
  // The main app's dev server has 5173 (and insists on it).
  server: { port: 5174, strictPort: true },
  build: { outDir: 'dist', assetsInlineLimit: 100_000_000 },
  test: {
    // `npm run test:live` also runs the checks that read real accounts from MyAnimeList, Kitsu and AniList.
    include: mode === 'live' ? ['src/**/*.test.ts', 'src/**/*.live.ts'] : ['src/**/*.test.ts'],
    testTimeout: mode === 'live' ? 120_000 : 5_000,
  },
}));
