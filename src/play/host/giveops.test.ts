// 💠 Give's clicks (giveops.ts): a double-click on a prize gives it once, though its ✓ comes where the button was. (The
// group itself is GiveRow.svelte; what it lists and gives is src/lib/prizes.test.ts.)
import { describe, expect, it } from 'vitest';
import { prizeShow } from '../../lib/prizes.fixtures';
import { prizeGiven } from '../../lib/prizes';
import { setStat } from '../../lib/toolset';
import { tokenCount } from '../../lib/tokens';
import { HOST_VIEWER } from '../../lib/visibility';
import { clickGuard } from './guard';
import { givePress, takePress } from './giveops';

/** A click at one spot (`detail`: which click of a press it is). */
const at = (detail: number, clientX = 300, clientY = 500) => ({ detail, clientX, clientY });

function panel() {
  const s = prizeShow();
  let now = 10_000;
  const guard = clickGuard(() => now);
  const peach = () => prizeGiven(s.session, 'p-peach');
  return {
    ...s,
    guard,
    wait: (ms: number) => (now += ms),
    give: (e = at(1)) => givePress(guard, e, s.game, s.session, s.peach, 'a', { viewer: HOST_VIEWER }),
    giveTix: (e = at(1)) => givePress(guard, e, s.game, s.session, s.tix, 'a', { viewer: HOST_VIEWER }),
    take: (e = at(1)) => takePress(guard, e, s.game, s.session, 'p-peach', peach()[0]),
    given: () => [peach().length, tokenCount(s.game, s.session, 'a', s.f.peach), s.session.actionLog?.length ?? 0],
  };
}

describe('💠 Give’s clicks', () => {
  it('a double-click gives once: its second click never takes it back', () => {
    const p = panel();
    expect(p.give()).toEqual({ did: 'given' });
    p.wait(150);
    expect(p.take(at(2))).toBeNull();
    expect(p.given()).toEqual([1, 1, 1]);
  });

  it('nor does a slow one, a fresh click on the same spot within a second; two seconds later it takes it back', () => {
    const p = panel();
    p.give();
    p.wait(800);
    expect(p.take()).toBeNull();
    expect(p.given()).toEqual([1, 1, 1]);
    p.wait(2000);
    expect(p.take()).toBe('');
    expect(p.given()).toEqual([0, 0, 2]);
    // The same the other way: the button that came back isn't pressed by the rest of that click.
    p.wait(200);
    expect(p.give(at(2))).toBeNull();
    expect(p.given()).toEqual([0, 0, 2]);
  });

  it('by the keys, two prizes one right after the other are both given: a key’s click has no place on screen', () => {
    const p = panel();
    const key = at(0, 0, 0);
    expect(p.give(key)).toEqual({ did: 'given' });
    p.wait(200);
    expect(p.giveTix(key)).toEqual({ did: 'given' });
    expect(tokenCount(p.game, p.session, 'a', p.f.tix)).toBe(3);
    // (And its ✓.)
    p.wait(200);
    expect(p.take(key)).toBe('');
  });

  it('Shift+click moves a one of a kind someone else holds, without asking; the rest of its double-click is dropped', () => {
    const p = panel();
    setStat(p.session, 'b', p.f.mario, 1);
    const shift = (detail: number) => ({ ...at(detail), shiftKey: true });
    expect(givePress(p.guard, shift(1), p.game, p.session, p.mario, 'a', { viewer: HOST_VIEWER })).toEqual({ did: 'given' });
    expect([tokenCount(p.game, p.session, 'a', p.f.mario), tokenCount(p.game, p.session, 'b', p.f.mario)]).toEqual([1, 0]);
    expect(prizeGiven(p.session, 'p-mario')[0]).toMatchObject({ to: 'a', from: 'b' });
    // (Its ✓ comes where the button was: the second click lands on it, and is dropped.)
    p.wait(150);
    expect(takePress(p.guard, shift(2), p.game, p.session, 'p-mario', prizeGiven(p.session, 'p-mario')[0])).toBeNull();
    expect(p.session.actionLog).toHaveLength(1);
    expect(tokenCount(p.game, p.session, 'a', p.f.mario)).toBe(1);
  });

  it('a plain click asks, and so does Shift with a key on the focused button (no mouse click)', () => {
    const p = panel();
    setStat(p.session, 'b', p.f.mario, 1);
    const ask = { did: 'ask', from: 'b', text: 'Bob has Mario: move to Ann?' };
    expect(givePress(p.guard, at(1), p.game, p.session, p.mario, 'a', { viewer: HOST_VIEWER })).toEqual(ask);
    p.wait(5000);
    expect(givePress(p.guard, { ...at(0, 0, 0), shiftKey: true }, p.game, p.session, p.mario, 'a', { viewer: HOST_VIEWER })).toEqual(ask);
    expect(p.session.actionLog ?? []).toEqual([]);
  });

  it('says what a take-back couldn’t do', () => {
    const p = panel();
    p.give();
    setStat(p.session, 'a', p.f.peach, 0);
    p.wait(5000);
    expect(p.take()).toBe('Ann no longer has it: nothing taken back');
  });
});
