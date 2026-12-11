// The guard (consolidation spec C.4): only hidden.ts reads what the host showed or hid. The stage, the panel and the
// steps ask it (hiddenNow, itemHidden, objectHidden, spaceHidden, audienceSees…), never the old stores (a session's
// `uncovered`, a board's `revealed`, an object override's `shown`, a board round's `winPublic`, which only says how its
// How to win starts: MERGES-3-SPEC §W.5) nor the record's entries themselves. Nor does what viewers get read a tile's
// 🙈 Hidden in play (`hideValue`): it asks valueHidden, or one of the tile's names (session.ts). And a world's
// `knowledge` (where the party has stood) is read only in rpg.ts: the rest ask mapState and screenVisited (merges spec
// round 2, §M.7).
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, ROOT), 'utf8');
const dir = (path: string) =>
  readdirSync(new URL(path, ROOT))
    .filter((f) => /\.(ts|svelte)$/.test(f) && !f.endsWith('.test.ts'))
    .map((f) => `${path}${f}`);

/** What draws or words a slide item, an RPG object or a board space for viewers, the panel or a step. */
const FILES = [
  ...dir('src/play/rpg/'),
  ...dir('src/play/boardgame/'),
  'src/lib/boardgame/BoardSpaces.svelte',
  'src/play/host/CoverRow.svelte',
  'src/play/host/GiveRow.svelte',
  'src/play/host/stageops.ts',
  'src/lib/stageitems.ts',
  'src/lib/slide/SlideView.svelte',
  'src/play/AudienceView.svelte',
  'src/lib/buzz.ts',
  'src/play/stagewords.ts',
  'src/lib/onair.ts',
  'src/lib/joinspot.ts',
  'src/lib/rpg.ts',
  'src/lib/boardgame.ts',
  'src/lib/actions.ts',
  'src/lib/prizes.ts',
];

/**
 * A read of an old store (`.uncovered`; `.revealed` on anything but the session's answer and a question pop-up's (`asked`); an object override's `.shown`)
 * or of the record's entries (`reveals[…]`), or of How to win's tick (`.winPublic`: WIN).
 */
const READ =
  /\.uncovered\b|(?<!\b(?:session|asked)\??)\.revealed\b|\.objects\[[^\]]*\]\??\.shown\b|\bo\??\.shown\b|override\([^)]*\)\.shown\b|\breveals\??\.?\[|\.winPublic\b/;

/** A read of How to win's tick: nothing under src/play reads it (the stage and the panel ask hidden.ts' winHidden). */
const WIN = /\.winPublic\b/;

/**
 * A read of a tile's 🙈 Hidden in play: nothing that draws or words a tile in a show reads it (hidden.ts' valueHidden says
 * whether viewers see its value; session.ts' clueNameSeen, clueNameHere and clueSaid name the tile).
 */
const HIDE_VALUE = /\.hideValue\b|\{[^}]*\bhideValue\b[^}]*\}\s*=/;

/** Every file under `path`, its folders' too. */
const tree = (path: string): string[] =>
  readdirSync(new URL(path, ROOT), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? tree(`${path}${e.name}/`) : /\.(ts|svelte)$/.test(e.name) && !e.name.endsWith('.test.ts') ? [`${path}${e.name}`] : [],
  );

/** The file without its <style> block, nor its comments (they may name the old stores). */
const code = (src: string) =>
  src
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

/** A read of a world's `knowledge` (only rpg.ts reads it: discover, screenVisited, mapState). */
const KNOWLEDGE = /\.knowledge\b/;

describe('the guard: only hidden.ts reads what the host showed or hid', () => {
  it.each(FILES)('%s asks hidden.ts', (file) => {
    const bad = code(read(file))
      .split('\n')
      .map((line, i) => ({ line, n: i + 1 }))
      .filter(({ line }) => READ.test(line))
      .map(({ line, n }) => `${file}:${n}: ${line.trim()}`);
    expect(bad).toEqual([]);
  });

  it.each(FILES.filter((f) => f !== 'src/lib/rpg.ts'))('%s asks rpg.ts where the party has stood', (file) => {
    const bad = code(read(file))
      .split('\n')
      .map((line, i) => ({ line, n: i + 1 }))
      .filter(({ line }) => KNOWLEDGE.test(line))
      .map(({ line, n }) => `${file}:${n}: ${line.trim()}`);
    expect(bad).toEqual([]);
  });

  it('nothing under src/play reads How to win’s tick (it says how the rule starts: hidden.ts says what viewers see)', () => {
    const files = tree('src/play/');
    for (const f of ['src/play/boardgame/BoardHost.svelte', 'src/play/boardgame/BoardGameStage.svelte', 'src/play/host/Peek.svelte'])
      expect(files).toContain(f);
    const bad = files.flatMap((file) =>
      code(read(file))
        .split('\n')
        .map((line, i) => ({ line, n: i + 1 }))
        .filter(({ line }) => WIN.test(line))
        .map(({ line, n }) => `${file}:${n}: ${line.trim()}`),
    );
    expect(bad).toEqual([]);
    expect(WIN.test('{#if round.winPublic && round.winNotes}')).toBe(true);
  });

  it('nothing in a show reads a tile’s 🙈 Hidden in play (hidden.ts and the tile’s names say what viewers see)', () => {
    const files = [...tree('src/play/'), ...tree('src/audience/'), 'src/lib/buzz.ts', 'src/lib/onair.ts', 'src/lib/stageitems.ts'];
    for (const f of ['src/play/Board.svelte', 'src/play/HostPanel.svelte', 'src/play/host/goon.ts', 'src/play/AudienceView.svelte']) expect(files).toContain(f);
    const bad = files.flatMap((file) =>
      code(read(file))
        .split('\n')
        .map((line, i) => ({ line, n: i + 1 }))
        .filter(({ line }) => HIDE_VALUE.test(line))
        .map(({ line, n }) => `${file}:${n}: ${line.trim()}`),
    );
    expect(bad).toEqual([]);
    for (const line of ['{#if clue.hideValue}', 'const { hideValue } = clue;']) expect(HIDE_VALUE.test(line), line).toBe(true);
  });

  it('covers the files it means to, and would catch a read', () => {
    for (const f of [
      'src/play/rpg/RpgStage.svelte',
      'src/play/rpg/hostops.ts',
      'src/play/boardgame/bgops.ts',
      'src/play/boardgame/SpaceCard.svelte',
      'src/play/boardgame/BoardHost.svelte',
      'src/play/boardgame/BoardGameStage.svelte',
      'src/play/host/GiveRow.svelte',
      'src/lib/prizes.ts',
    ])
      expect(FILES).toContain(f);
    for (const line of [
      'round.winPublic && round.winNotes',
      'session.uncovered?.[id]',
      'bs.revealed?.includes(s.id)',
      'st.objects[el.id]?.shown',
      'if (o?.shown !== undefined)',
      'override(st, id).shown = true',
      'session.reveals?.[key]',
      'reveals[`item:${id}`]',
    ])
      expect(READ.test(line), line).toBe(true);
    // (Not the answer on stage, nor a deal's or a token's shown.)
    for (const line of ['session.revealed', 'session.shown?.[id]', 'session.dd.shown', 'f.shown[id]']) expect(READ.test(line), line).toBe(false);
    for (const f of ['src/play/rpg/MapView.svelte', 'src/play/rpg/MapJump.svelte']) expect(FILES).toContain(f);
    expect(KNOWLEDGE.test('st.knowledge[s.id]')).toBe(true);
  });
});
