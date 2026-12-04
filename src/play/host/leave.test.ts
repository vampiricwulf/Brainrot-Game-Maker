// Leaving a round early: the strip's question and its answers (leave.ts), one name with the blue button's.
import { describe, expect, it } from 'vitest';
import { leaveAsk } from './leave';

describe('the strip’s question for leaving a round', () => {
  it('a board with clues left, a round after it: Go on to it, Next: <round> ▶', () => {
    expect(leaveAsk({ board: true, left: 12, here: 'Jeopardy!', to: 'Double Jeopardy!', next: true })).toEqual({
      text: '12 clues are left in Jeopardy! Go on to Double Jeopardy!?',
      ok: 'Next: Double Jeopardy! ▶',
      cancel: 'Keep playing',
    });
    // (A name without its own full stop gets one; one clue is.)
    expect(leaveAsk({ board: true, left: 1, here: 'Round 1', to: 'Round 2', next: true }).text).toBe('1 clue is left in Round 1. Go on to Round 2?');
  });

  it('a board with clues left, no round after: the results', () => {
    expect(leaveAsk({ board: true, left: 12, here: 'Jeopardy!', to: null, next: true })).toEqual({
      text: 'Go to the results now? 12 clues are left in Jeopardy!',
      ok: '🏆 Results ▶',
      cancel: 'Keep playing',
    });
  });

  it('a board played out, a round picked with the arrow keys: Go to <round> ▶ / Stay (Next: when it is the next one)', () => {
    expect(leaveAsk({ board: true, left: 0, here: 'Jeopardy!', to: 'Round 4', next: false })).toEqual({
      text: 'Go to Round 4?',
      ok: 'Go to Round 4 ▶',
      cancel: 'Stay',
    });
    expect(leaveAsk({ board: true, left: 0, here: 'Jeopardy!', to: 'Round 2', next: true }).ok).toBe('Next: Round 2 ▶');
  });

  it('an RPG, a board game or a slides round not done: Leave it for the next round, or for the results', () => {
    expect(leaveAsk({ board: false, left: 0, here: 'Adventure', to: 'Board game', next: true })).toEqual({
      text: 'Leave Adventure for Board game?',
      ok: 'Next: Board game ▶',
      cancel: 'Keep playing',
    });
    expect(leaveAsk({ board: false, left: 0, here: 'Adventure', to: null, next: true })).toEqual({
      text: 'Leave Adventure for the results?',
      ok: '🏆 Results ▶',
      cancel: 'Keep playing',
    });
  });

  it('a round picked in Go to round that isn’t the next one: a jump, Go to <round> ▶', () => {
    expect(leaveAsk({ board: true, left: 3, here: 'Jeopardy!', to: 'Round 4', next: false })).toEqual({
      text: '3 clues are left in Jeopardy! Go to Round 4?',
      ok: 'Go to Round 4 ▶',
      cancel: 'Keep playing',
    });
    expect(leaveAsk({ board: false, left: 0, here: 'Adventure', to: 'Round 4', next: false })).toEqual({
      text: 'Leave Adventure for Round 4?',
      ok: 'Go to Round 4 ▶',
      cancel: 'Keep playing',
    });
  });
});
