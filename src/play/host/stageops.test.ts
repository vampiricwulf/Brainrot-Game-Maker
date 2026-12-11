import { describe, expect, it, vi } from 'vitest';
import { announce } from '../../lib/announce';
import { clipboard } from '../../lib/clipboard.svelte';
import { newSession } from '../../lib/session';
import { livePictureItem, liveTextItem, setCover } from '../../lib/stageitems';
import { jeopardyGame } from '../../lib/testgame';
import { addText, deleteItem, duplicate, hideAllAgain, nudgeItem, pasteItems, rankHook, showAll, showNext, uncover } from './stageops';

vi.mock('../../lib/announce', async (real) => ({ ...(await real<typeof import('../../lib/announce')>()), announce: vi.fn() }));

const said = () => vi.mocked(announce).mock.calls.map((c) => c[0]);

describe('stage items said to a screen reader', () => {
  it('says what was added, taken off, copied, moved and uncovered, by what it is and its cover, never its words', () => {
    const game = jeopardyGame();
    const session = newSession(game);
    vi.mocked(announce).mockClear();
    const a = addText(session, 'k', 'The secret answer');
    const b = addText(session, 'k', 'Another secret');
    setCover(a, { look: 'card' });
    setCover(b, { look: 'card', label: 'Mystery' });
    expect(said()[0]).toMatch(/^Text box added to the stage, picked/);
    nudgeItem(session, a.id, 10, 0);
    expect(vi.mocked(announce)).toHaveBeenLastCalledWith('Moved', 'nudge');
    uncover(session, a.id, true, '1');
    expect(said().at(-1)).toBe('Shown 1');
    uncover(session, a.id, false);
    // (Its number isn't known here: a cover's own label is.)
    expect(said().at(-1)).toBe('Hidden an item again');
    uncover(session, b.id);
    expect(said().at(-1)).toBe('Shown Mystery');
    uncover(session, b.id, false);
    expect(showAll(game, session, undefined, [a, b])).toBe(2);
    expect(said().at(-1)).toBe('Shown all 2');
    expect(hideAllAgain(game, session, undefined, [a, b])).toBe(2);
    expect(said().at(-1)).toBe('Hidden all 2 again');
    duplicate(session, a.id, 'k');
    expect(said().at(-1)).toMatch(/copied/);
    expect(deleteItem(session, a.id)).toBe(true);
    expect(said().at(-1)).toMatch(/taken off the stage$/);
    expect(said().join(' ')).not.toMatch(/secret/i);
  });
});

describe('items pasted on the stage', () => {
  it('names a pasted picture by what it is, never its file or an editor’s layer name, and a text box gets no name', () => {
    const game = jeopardyGame();
    const session = newSession(game);
    const was = clipboard.elements;
    // (As copied in the editor: the picture named after its file, the text box renamed in Layers.)
    clipboard.elements = [
      { ...livePictureItem('m_secret', { w: 400, h: 300 }), name: 'secret-zqxw.png', gives: { token: 'prize-zqxw' } },
      { ...liveTextItem('The answer'), name: 'The answer layer' },
    ];
    try {
      expect(pasteItems(game, session, 'k')).toBeTruthy();
      const pasted = session.stageItems?.k ?? [];
      expect(pasted.map((el) => el.kind)).toEqual(['image', 'text']);
      expect(pasted[0].name).toBe('Picture');
      expect(pasted[1].name).toBeUndefined();
      // (Nor what a tile's picture gives, its 💠 Prize.)
      expect(pasted[0].gives).toBeUndefined();
      expect(JSON.stringify(pasted)).not.toMatch(/zqxw|layer/);
    } finally {
      clipboard.elements = was;
    }
  });
});

describe('🏅 a ranked cover uncovered', () => {
  it('opens 🏅 Rank on it by its label: one uncovered (Q, its button, a click), not all at once, nor one covered again', () => {
    const game = jeopardyGame();
    const session = newSession(game);
    const a = addText(session, 'k', 'Under it');
    const b = addText(session, 'k', 'Another');
    const c = addText(session, 'k', 'Plain');
    setCover(a, { look: 'card', label: 'Scenario 1', ranked: true });
    setCover(b, { look: 'card', ranked: true });
    setCover(c, { look: 'card' });
    const asked: string[] = [];
    rankHook.open = (r) => asked.push(`${r.id} ${r.label}`);
    try {
      showNext(game, session, undefined, [a, b, c]);
      expect(asked).toEqual([`${a.id} Scenario 1`]);
      uncover(session, a.id, false, 'Scenario 1', true);
      expect(asked).toHaveLength(1);
      uncover(session, c.id, true, '3');
      expect(asked).toHaveLength(1);
      uncover(session, b.id, true, '2', true);
      expect(asked.at(-1)).toBe(`${b.id} 2`);
      uncover(session, b.id, false);
      expect(showAll(game, session, undefined, [a, b, c])).toBe(2);
      expect(asked).toHaveLength(2);
    } finally {
      rankHook.open = undefined;
    }
  });
});
