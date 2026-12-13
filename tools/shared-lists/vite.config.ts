/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The version (the app's: scripts/version.mjs stamps this package.json too), shown in ⓘ About and checked against
// GitHub's releases.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// One self-contained file, dist/index.html: opened as it is in a browser, and wrapped by src-tauri as the desktop app.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [svelte(), viteSingleFile()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    // A published release (CI sets it): only then does it check for updates on its own. Other builds (tests, local
    // ones) check when ⓘ About is asked.
    __RELEASE__: JSON.stringify(process.env.SHARED_LISTS_RELEASE === '1'),
  },
  // The main app's dev server has 5173 (and insists on it). The release parsing and versions are the main app's
  // (../../src/shared/release.ts and semver.ts), imported by a relative path: the dev server serves them from there.
  server: { port: 5174, strictPort: true, fs: { allow: ['.', '../../src/shared'] } },
  build: { outDir: 'dist', assetsInlineLimit: 100_000_000 },
  test: {
    testTimeout: mode === 'live' ? 120_000 : 5_000,
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          // `npm run test:live` also runs the checks that read real accounts from MyAnimeList, Kitsu and AniList.
          include: mode === 'live' ? ['src/**/*.test.ts', 'src/**/*.live.ts'] : ['src/**/*.test.ts'],
          exclude: ['src/**/*.svelte.test.ts'],
        },
      },
      // Runes code (*.svelte.test.ts), compiled for the browser as in the page (the main app's src/test/client-env.ts).
      {
        extends: true,
        resolve: { conditions: ['browser'] },
        test: { name: 'runes', include: ['src/**/*.svelte.test.ts'], environment: '../../src/test/client-env.ts' },
      },
    ],
  },
}));
