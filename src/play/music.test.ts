// Playing now's RPG music row (MERGES-2 §P.3): which track plays (musicAt, as the stage and the host work it out), and
// the host's say over it in Live.music: ⏸, how loud, and ■ (a track silenced until another one plays).
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { musicTrack, newLive, setMusic } from '../lib/live';
import { newGame, newRound, type Game, type Session, type World } from '../lib/model';
import { ensureWorld, musicAt, newRpgRound, newScreen, newWorld, splitParty } from '../lib/rpg';
import { newSession } from '../lib/session';

/** A board round, then an RPG round in a world of two screens, A and B, the party on A. */
function setup(): { game: Game; session: Session; world: World } {
  const game = newGame();
  game.rounds = [newRound('Jeopardy!')];
  game.players = [
    { id: 'a', name: 'Ann', color: '#e6194b' },
    { id: 'b', name: 'Bob', color: '#3cb44b' },
  ];
  const world = newWorld('Land');
  world.maps[0].screens = [newScreen(0, 0, 'A'), newScreen(1, 0, 'B')];
  world.maps[0].cols = 2;
  game.worlds = [world];
  const round = newRpgRound(game, 'Quest');
  game.rounds.push(round);
  const session = newSession(game);
  session.currentRound = game.rounds.length - 1;
  ensureWorld(session, game, round);
  return { game, session, world };
}
const screen = (world: World, name: string) => world.maps[0].screens.find((s) => s.name === name)!;
/** Put player `id` on screen `name` (by hand: how they got there doesn't matter here). */
function stand(session: Session, world: World, id: string, name: string): void {
  const st = session.worlds![world.id];
  st.positions[id] = { ...st.positions[id], screen: screen(world, name).id };
}

describe('the RPG music playing now (musicAt)', () => {
  it('the party’s screen’s own track beats its map’s; none with neither, or outside an RPG round', () => {
    const { game, session, world } = setup();
    expect(musicAt(game, session)).toBeUndefined();
    world.maps[0].music = 'm_map';
    expect(musicAt(game, session)).toEqual({ media: 'm_map', from: 'map' });
    screen(world, 'A').music = 'm_a';
    expect(musicAt(game, session)).toEqual({ media: 'm_a', from: 'screen' });
    for (const p of ['a', 'b']) stand(session, world, p, 'B');
    expect(musicAt(game, session)).toEqual({ media: 'm_map', from: 'map' });
    session.currentRound = 0;
    expect(musicAt(game, session)).toBeUndefined();
  });

  it('in split view, the first pane’s: the followed party’s screen', () => {
    const { game, session, world } = setup();
    screen(world, 'B').music = 'm_b';
    const st = session.worlds![world.id];
    splitParty(st, ['b']);
    stand(session, world, 'b', 'B');
    st.split = true;
    // (Bob's party is followed now: its screen is the first pane.)
    expect(musicAt(game, session)).toEqual({ media: 'm_b', from: 'screen' });
    st.active = st.parties.find((p) => p.members.includes('a'))!.id;
    expect(musicAt(game, session)).toBeUndefined();
  });
});

describe('the host’s say over the RPG music (Live.music)', () => {
  it('setMusic sets and takes away its parts, and null forgets it all (a new round)', () => {
    const live = newLive();
    setMusic(live, { paused: true });
    setMusic(live, { volume: 0.3 });
    expect(live.music).toEqual({ paused: true, volume: 0.3 });
    setMusic(live, { paused: undefined });
    expect(live.music).toEqual({ volume: 0.3 });
    setMusic(live, { off: 'm_a' });
    setMusic(live, null);
    expect('music' in live).toBe(false);
    setMusic(live, { volume: undefined });
    expect('music' in live).toBe(false);
  });

  it('■ silences a track (by its media id) until another one plays: the same track keeps it, another or none clears it', () => {
    const live = newLive();
    setMusic(live, { off: 'm_a', volume: 0.4 });
    musicTrack(live, 'm_a');
    expect(live.music).toEqual({ off: 'm_a', volume: 0.4 });
    musicTrack(live, 'm_b');
    expect(live.music).toEqual({ volume: 0.4 });
    setMusic(live, { off: 'm_b' });
    musicTrack(live, undefined);
    expect(live.music).toEqual({ volume: 0.4 });
  });

  it('goes with the rest of Live to a window opened again (it isn’t the element’s: a reopened window follows it)', () => {
    const live = newLive();
    setMusic(live, { paused: true, volume: 0.2, off: 'm_a' });
    expect((JSON.parse(JSON.stringify(live)) as typeof live).music).toEqual({ paused: true, volume: 0.2, off: 'm_a' });
  });
});

// The guard: Live.music is the host's (the audience window's copy is overwritten by the next send), written by setMusic
// alone.
const ROOT = new URL('../../', import.meta.url);
function sources(dir: string): string[] {
  return readdirSync(new URL(dir, ROOT), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? sources(`${dir}${d.name}/`) : /\.(ts|svelte)$/.test(d.name) && !d.name.endsWith('.test.ts') ? [`${dir}${d.name}`] : [],
  );
}
/** A write to a Live's music: set, or deleted. */
const WRITE = /\blive\??\.music\s*(=(?!=)|\?\?=)|delete\s+[\w.]*live\.music\b|\blive\.music\.\w+\s*=(?!=)/i;

describe('the guard: only setMusic writes Live.music', () => {
  it('no file but live.ts writes it', () => {
    const bad = sources('src/').flatMap((f) =>
      f === 'src/lib/live.ts'
        ? []
        : readFileSync(new URL(f, ROOT), 'utf8')
            .split('\n')
            .map((line, i) => ({ line, n: i + 1 }))
            .filter(({ line }) => WRITE.test(line))
            .map(({ line, n }) => `${f}:${n}: ${line.trim()}`),
    );
    expect(bad).toEqual([]);
  });

  it('would catch one', () => {
    for (const line of ['app.live.music = { paused: true };', 'delete app.live.music;', 'live.music.off = id;', 'live.music ??= {};'])
      expect(WRITE.test(line)).toBe(true);
    for (const line of ['setMusic(app.live, { off: track });', 'const m = app.live.music;', 'if (live.music === x) return;'])
      expect(WRITE.test(line)).toBe(false);
  });
});
