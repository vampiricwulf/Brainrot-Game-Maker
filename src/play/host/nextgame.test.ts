import { describe, expect, it } from 'vitest';
import { exitKeeps, LEAVE_RESULTS, leaveResultsAsk } from './nextgame';

describe('🚪 Exit: what it does with the game it leaves', () => {
  it('at the end of the show, the results stay viewable from the editor, whichever answer led there', () => {
    expect(exitKeeps('end', true)).toBe('results');
    expect(exitKeeps('end', false)).toBe('results');
    expect(LEAVE_RESULTS).toContain('They stay in the editor (🏁 Finished game › View results)');
  });

  it('asks in words that fit the copy: the editor’s 🏁 Finished game line, or a player-only file’s own start screen', () => {
    expect(leaveResultsAsk(false)).toBe(LEAVE_RESULTS);
    expect(leaveResultsAsk(true)).toBe('Leave the results? They stay here (View results) until you press New game');
    expect(leaveResultsAsk(true)).not.toMatch(/editor|🏁/);
  });

  it('mid-game, Keep & leave keeps it to resume and Discard & leave throws it away', () => {
    for (const phase of ['board', 'clue', 'final', 'slides', 'tiebreaker'] as const) {
      expect(exitKeeps(phase, true)).toBe('kept');
      expect(exitKeeps(phase, false)).toBe('gone');
    }
  });
});
