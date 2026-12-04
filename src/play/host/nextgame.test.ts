import { describe, expect, it } from 'vitest';
import { exitKeeps, LEAVE_RESULTS } from './nextgame';

describe('🚪 Exit: what it does with the game it leaves', () => {
  it('at the end of the show, the results stay viewable from the editor, whichever answer led there', () => {
    expect(exitKeeps('end', true)).toBe('results');
    expect(exitKeeps('end', false)).toBe('results');
    expect(LEAVE_RESULTS).toContain('They stay in the editor (🏁 Finished game › View results)');
  });

  it('mid-game, Keep & leave keeps it to resume and Discard & leave throws it away', () => {
    for (const phase of ['board', 'clue', 'final', 'slides', 'tiebreaker'] as const) {
      expect(exitKeeps(phase, true)).toBe('kept');
      expect(exitKeeps(phase, false)).toBe('gone');
    }
  });
});
