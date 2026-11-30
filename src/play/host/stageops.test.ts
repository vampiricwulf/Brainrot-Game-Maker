import { describe, expect, it, vi } from 'vitest';
import { announce } from '../../lib/announce';
import { newSession } from '../../lib/session';
import { setCover } from '../../lib/stageitems';
import { jeopardyGame } from '../../lib/testgame';
import { addText, coverAll, deleteItem, duplicate, nudgeItem, uncover, uncoverAll } from './stageops';

vi.mock('../../lib/announce', async (real) => ({ ...(await real<typeof import('../../lib/announce')>()), announce: vi.fn() }));

const said = () => vi.mocked(announce).mock.calls.map((c) => c[0]);

describe('stage items said to a screen reader', () => {
  it('says what was added, taken off, copied, moved and uncovered, by what it is and its cover, never its words', () => {
    const session = newSession(jeopardyGame());
    vi.mocked(announce).mockClear();
    const a = addText(session, 'k', 'The secret answer');
    const b = addText(session, 'k', 'Another secret');
    setCover(a, { look: 'card' });
    setCover(b, { look: 'card', label: 'Mystery' });
    expect(said()[0]).toMatch(/^Text box added to the stage, picked/);
    nudgeItem(session, a.id, 10, 0);
    expect(vi.mocked(announce)).toHaveBeenLastCalledWith('Moved', 'nudge');
    uncover(session, a.id, true, '1');
    expect(said().at(-1)).toBe('Uncovered 1');
    uncover(session, a.id, false);
    // (Its number isn't known here: a cover's own label is.)
    expect(said().at(-1)).toBe('Covered an item again');
    uncover(session, b.id);
    expect(said().at(-1)).toBe('Uncovered Mystery');
    uncover(session, b.id, false);
    expect(uncoverAll(session, undefined, [a, b])).toBe(2);
    expect(said().at(-1)).toBe('Uncovered all 2');
    expect(coverAll(session, undefined, [a, b])).toBe(2);
    expect(said().at(-1)).toBe('Covered all 2 again');
    duplicate(session, a.id, 'k');
    expect(said().at(-1)).toMatch(/copied/);
    expect(deleteItem(session, a.id)).toBe(true);
    expect(said().at(-1)).toMatch(/taken off the stage$/);
    expect(said().join(' ')).not.toMatch(/secret/i);
  });
});
