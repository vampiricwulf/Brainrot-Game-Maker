// The guard (MERGES-3-SPEC §Z.5): a reader of every button of a board-game round goes through boardlists.ts
// (boardLists, boardActions, placeButtons, savedBoardLists), so an off-board zone's Buttons list is never left out. Only
// the files below name a space's two lists (`onPass`, `onLand`), because they mean one of those two on purpose.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, ROOT), 'utf8');

/** The files that may name a space's lists, and why. */
const ALLOWED: Record<string, string> = {
  'src/lib/model.ts': 'the BoardSpace type and its repair',
  'src/lib/boardlists.ts': 'the helper every other reader goes through',
  'src/lib/boardgame.ts': '“Make it a…”: the kinds of space fill in, and read, a space’s landing list',
  'src/lib/listedit.ts': 'a copied space’s own two lists (copySpaces)',
  'src/lib/historylabel.ts': 'a history path into a space’s two lists, and their names',
  'src/lib/samples.ts': 'the sample games',
  'src/lib/goldengames.ts': 'the golden old files',
  'src/editor/boardgame/BoardGameEditor.svelte': 'the space’s inspector, a duplicated space, “Make it a…”',
  'src/play/boardgame/SpaceCard.svelte': 'the space’s card',
  'src/play/boardgame/BoardSpaceButtons.svelte': '✎ Edit board’s space buttons (a zone’s aren’t edited in play)',
  'src/play/boardgame/bgops.ts': 'runSpace and runLanding: a space’s landing or passing',
  'src/play/boardgame/BoardHost.svelte': 'the turn’s first line about the landing',
  'src/play/boardgame/OwedList.svelte': 'the owed list by the blue button: the spaces passed and landed on, their buttons',
  'src/play/host/goon.ts': 'what the move owes, on the blue button',
  'src/play/host/midgame.svelte.ts': 'the blue button’s ▶ Run what the move owes',
  'src/play/Play.svelte': 'the stage menu’s ▶ Run its landing actions',
};

/** A space's list named: `onPass` or `onLand` (not `onPasses`, a room's message). */
const NAMED = /\bonPass\b|\bonLand\b/;

/** Every .ts and .svelte file under `path` but tests. */
const tree = (path: string): string[] =>
  readdirSync(new URL(path, ROOT), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? tree(`${path}${e.name}/`) : /\.(ts|svelte)$/.test(e.name) && !e.name.endsWith('.test.ts') ? [`${path}${e.name}`] : [],
  );

/** The file without its <style> block, nor its comments (they may name the lists). */
const code = (src: string) =>
  src
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('the guard: every reader of a board round’s buttons goes through boardlists.ts', () => {
  const files = tree('src/');

  it('no other file under src names a space’s two lists', () => {
    const bad = files
      .filter((f) => !Object.hasOwn(ALLOWED, f))
      .flatMap((file) =>
        code(read(file))
          .split('\n')
          .map((line, i) => ({ line, n: i + 1 }))
          .filter(({ line }) => NAMED.test(line))
          .map(({ line, n }) => `${file}:${n}: ${line.trim()}`),
      );
    expect(bad).toEqual([]);
  });

  it('each file let through still names them (a file that stopped comes off the list)', () => {
    for (const f of Object.keys(ALLOWED)) {
      expect(files, f).toContain(f);
      expect(NAMED.test(code(read(f))), f).toBe(true);
    }
  });

  it('would catch a reader, and lets a room’s passes through', () => {
    for (const line of ['for (const s of r.spaces) lists.push(s.onPass, s.onLand);', 'sp.onLand?.length']) expect(NAMED.test(line), line).toBe(true);
    for (const line of ['onPasses: (p) => passWatchers.forEach((fn) => fn(p)),', 'this.ev.onPasses?.(m);']) expect(NAMED.test(line), line).toBe(false);
    // (The readers that used to walk spaces only: they go through the helper now.)
    for (const f of [
      'src/lib/refs.ts',
      'src/lib/usage.ts',
      'src/lib/find.ts',
      'src/lib/validate.ts',
      'src/lib/ops.ts',
      'src/lib/session.ts',
      'src/lib/boardedit.ts',
    ])
      expect(Object.hasOwn(ALLOWED, f), f).toBe(false);
  });
});
