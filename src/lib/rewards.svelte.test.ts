// 🎁 Question rewards on a session kept as Svelte state, as play keeps it: the score log holds its events as state
// proxies, so a reward attached after the event went in (and was read there) must reach the log's copy.
import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import { newId, type BoardRound } from './model';
import { applyScore, attachGains, newSession, openClue } from './session';
import { newStatField, statNumber } from './toolset';

describe('a reward on a session in Svelte state', () => {
  it('reaches the score log’s own copy of the event, so the counter counts it', () => {
    const g = jeopardyGame();
    g.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const tix = { ...newStatField('Tickets'), id: 'tix' };
    g.statFields = [tix];
    (g.rounds[0] as BoardRound).rowOnRight = [[{ id: newId(), do: 'stat', field: 'tix', op: 'add', amount: 1 }]];
    const session = $state(newSession(g));
    openClue(session, { round: 0, cat: 0, row: 0 }, g);
    const id = (g.rounds[0] as BoardRound).categories[0].clues[0].id;
    const events = applyScore(session, g, ['a'], 200, 'Memes', id);
    // (Read through the log first, as the panel's derived state would.)
    expect(session.scoreLog.at(-1)?.gain).toBeUndefined();
    attachGains(session, g, events);
    expect(events[0].gain).toBeDefined();
    expect(session.scoreLog.at(-1)?.gain).toEqual({ stats: [{ field: 'tix', amount: 1 }] });
    expect(statNumber(g, session, 'a', tix)).toBe(1);
  });
});
