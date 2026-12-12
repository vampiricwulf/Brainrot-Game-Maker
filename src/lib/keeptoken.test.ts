// 💾 Keep for next time on a token made in a show (docs/HOST-UX-SPEC.md 2.6).
import { describe, expect, it } from 'vitest';
import { keepToken, keptNow } from './keeptoken';
import { newImageEl, newGame, newShapeEl, type Game } from './model';
import { clone } from './ops';
import { prizeShow } from './prizes.fixtures';
import { ensureWorld, newRpgRound } from './rpg';
import { goToRound, migrateSession, newSession, rebaseSession } from './session';
import { changeTonight, liveGame, makeUpToken } from './tokens';
import { draftOf, tokenDraft } from './newtoken';

describe('keeping a token made tonight', () => {
  it('writes it as it is now, with its picture’s file; nobody’s count; a second press writes the same one again', () => {
    const { game, session } = prizeShow();
    game.media.push({ id: 'm_boss', name: 'boss.png', mime: 'image/png', size: 1, kind: 'image' });
    const editing: Game = clone(game);
    editing.media = editing.media.filter((m) => m.id !== 'm_boss');
    const f = makeUpToken(session, { ...tokenDraft(), name: 'Boss', look: 'picture', icon: 'm_boss', unique: true }, game);
    session.stats = { a: { [f.id]: 1 } };
    expect(keptNow(session, editing, f.id)).toBe(false);
    const kept = keepToken(game, session, editing, f.id)!;
    expect(kept).toMatchObject({ name: 'Boss', icon: 'm_boss', unique: true });
    expect(kept.id).not.toBe(f.id);
    expect(editing.statFields!.at(-1)).toEqual(kept);
    expect(editing.media.map((m) => m.id)).toContain('m_boss');
    expect(session.keptTokens).toEqual({ [f.id]: kept.id });
    expect(keptNow(session, editing, f.id)).toBe(true);
    changeTonight(game, session, f.id, { ...draftOf(session.madeUp![0]), name: 'Big boss' });
    expect(keptNow(session, editing, f.id)).toBe(false);
    keepToken(game, session, editing, f.id);
    expect(editing.statFields!.filter((x) => x.name === 'Boss' || x.name === 'Big boss')).toEqual([{ ...kept, name: 'Big boss' }]);
    expect(keptNow(session, editing, f.id)).toBe(true);
    // (Taken out of the game in the editor: kept again, it's back.)
    editing.statFields = editing.statFields!.filter((x) => x.id !== kept.id);
    expect(keepToken(game, session, editing, f.id)?.name).toBe('Big boss');
    expect(keepToken(game, session, editing, 'nothing')).toBeNull();
  });

  it('the picture placed on a slide it was made from gives it next time', () => {
    const { game, session, clue, dud } = prizeShow();
    const editing: Game = clone(game);
    const f = makeUpToken(session, { ...tokenDraft(), name: 'Dud', look: 'picture', icon: 'm3' }, game);
    session.madeFrom = { [f.id]: { slide: `q:${clue.id}:0`, el: dud.id } };
    const kept = keepToken(game, session, editing, f.id)!;
    const there = editing.rounds
      .flatMap((r) => ('categories' in r ? r.categories : []))
      .flatMap((c) => c.clues)
      .find((c) => c.id === clue.id)!;
    expect(there.questionSlide.elements.find((e) => e.id === dud.id)?.gives).toEqual({ token: kept.id });
  });

  it('a picture that is a 💠 Prize already keeps its own: the token is kept, the picture still gives Mario', () => {
    const { game, session, clue, mario } = prizeShow();
    const editing: Game = clone(game);
    const f = makeUpToken(session, { ...tokenDraft(), name: 'Star', look: 'picture', icon: 'm1' }, game);
    session.madeFrom = { [f.id]: { slide: `q:${clue.id}:0`, el: mario.id } };
    const kept = keepToken(game, session, editing, f.id)!;
    expect(editing.statFields!.some((x) => x.id === kept.id)).toBe(true);
    const there = editing.rounds
      .flatMap((r) => ('categories' in r ? r.categories : []))
      .flatMap((c) => c.clues)
      .find((c) => c.id === clue.id)!;
    expect(there.questionSlide.elements.find((e) => e.id === mario.id)?.gives).toEqual({ token: 'mario' });
  });

  it('an adventure’s object gives it as a pile of one; a door stays a door; one dropped tonight gives nothing', () => {
    const game = newGame();
    game.players = [{ id: 'p0', name: 'Ann', color: '#e6194b' }];
    const round = newRpgRound(game);
    game.rounds = [round];
    const session = newSession(game);
    goToRound(session, game, 0);
    ensureWorld(session, game, round);
    const world = game.worlds![0];
    const statue = { ...newImageEl('m1'), name: 'Statue' };
    const door = { ...newShapeEl('rect'), name: 'Door', role: { class: 'doorway' as const } };
    world.maps[0].screens[0].slide.elements.push(statue, door);
    const editing = clone(game);
    const a = makeUpToken(session, { ...tokenDraft(), name: 'Statue' }, game);
    const b = makeUpToken(session, { ...tokenDraft(), name: 'Door' }, game);
    const c = makeUpToken(session, { ...tokenDraft(), name: 'Loose' }, game);
    session.madeFrom = { [a.id]: { world: world.id, el: statue.id }, [b.id]: { world: world.id, el: door.id } };
    const ka = keepToken(game, session, editing, a.id)!;
    keepToken(game, session, editing, b.id);
    keepToken(game, session, editing, c.id);
    const els = editing.worlds![0].maps[0].screens[0].slide.elements;
    expect(els.find((e) => e.id === statue.id)?.role).toEqual({ class: 'item', item: ka.id, qty: 1 });
    expect(els.find((e) => e.id === door.id)?.role).toEqual({ class: 'doorway' });
  });

  it('a token undone after it was made from a picture and kept: the next one made gets another id, and keeping it leaves the first alone', () => {
    const { game, session, clue, dud } = prizeShow();
    const editing: Game = clone(game);
    const boss = makeUpToken(session, { ...tokenDraft(), name: 'Boss', look: 'picture', icon: 'm3', unique: true }, game);
    session.madeFrom = { [boss.id]: { slide: `q:${clue.id}:0`, el: dud.id } };
    const kept = keepToken(game, session, editing, boss.id)!;
    // (Undo of the make takes tonight's token back; what it was made from and kept as stay.)
    session.madeUp = [];
    const coin = makeUpToken(session, 'Coin');
    expect(coin.id).not.toBe(boss.id);
    keepToken(game, session, editing, coin.id);
    expect(editing.statFields!.find((x) => x.id === kept.id)?.name).toBe('Boss');
    const there = editing.rounds
      .flatMap((r) => ('categories' in r ? r.categories : []))
      .flatMap((c) => c.clues)
      .find((c) => c.id === clue.id)!;
    expect(there.questionSlide.elements.find((e) => e.id === dud.id)?.gives).toEqual({ token: kept.id });
    // (Only made from: not taken either.)
    const other = prizeShow();
    other.session.madeFrom = { mu_1: { slide: `q:${other.clue.id}:0`, el: other.dud.id } };
    expect(makeUpToken(other.session, 'Coin').id).toBe('mu_2');
  });

  it('Resume with my edits after a keep: one token of that name in the show, tonight’s, which the kept picture gives', () => {
    const { game, session, clue, dud } = prizeShow();
    const editing: Game = clone(game);
    const boss = makeUpToken(session, { ...tokenDraft(), name: 'Boss', look: 'picture', icon: 'm3', unique: true }, game);
    session.stats = { b: { [boss.id]: 1 } };
    session.madeFrom = { [boss.id]: { slide: `q:${clue.id}:0`, el: dud.id } };
    const kept = keepToken(game, session, editing, boss.id)!;
    const resumed = clone(editing);
    rebaseSession(session, game, resumed);
    expect(
      liveGame(resumed, session)
        .statFields!.filter((f) => f.name === 'Boss')
        .map((f) => f.id),
    ).toEqual([boss.id]);
    const there = resumed.rounds
      .flatMap((r) => ('categories' in r ? r.categories : []))
      .flatMap((c) => c.clues)
      .find((c) => c.id === clue.id)!;
    expect(there.questionSlide.elements.find((e) => e.id === dud.id)?.gives).toEqual({ token: boss.id });
    // (The editor's game keeps it as kept, so the 💾 line still knows it's kept.)
    expect(editing.statFields!.some((f) => f.id === kept.id)).toBe(true);
    expect(keptNow(session, editing, boss.id)).toBe(true);
  });

  it('an older or broken save: what it came from and what it was kept as, for tonight’s tokens only', () => {
    const game = newGame();
    const session = newSession(game);
    const f = makeUpToken(session, 'Mushroom');
    Object.assign(session, {
      madeFrom: { [f.id]: { slide: 'q:x:0', el: 'e1' }, gone: { slide: 'q:x:0', el: 'e2' }, [`${f.id}x`]: 3 },
      keptTokens: { [f.id]: 'k1', gone: 'k2' },
    });
    migrateSession(session, game);
    expect(session.madeFrom).toEqual({ [f.id]: { slide: 'q:x:0', el: 'e1' } });
    expect(session.keptTokens).toEqual({ [f.id]: 'k1' });
    Object.assign(session, { madeFrom: 'nonsense', keptTokens: { [f.id]: 7 } });
    migrateSession(session, game);
    expect(session.madeFrom).toBeUndefined();
    expect(session.keptTokens).toBeUndefined();
  });
});
