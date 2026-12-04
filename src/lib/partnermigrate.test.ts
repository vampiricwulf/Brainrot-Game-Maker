// An older save's 🤝 partner clue sends (kept on its partner state, `partner.sent`) move to the cards out
// (Session.cards, each with `partner`): the session's, and a closed clue's in the step log (OpenClue.cards, which Undo
// puts back). The same `at`, so the same ids on the wire; nothing to move once they're there.
import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import { setSlideText, type ActionEvent, type BoardRound, type CardSend, type OpenClue, type SentCard, type Session } from './model';
import { addCard, cardHash, cardId, partnerSendsToCards, sendCards, setPartner, setRecipients, type LegacyPartner } from './partner';
import { migrateSession, newSession, openClue } from './session';
import { wireId } from './sentcards';
import { partnerCards } from './buzz';
import { OLD_FILE_LIMITS } from './buzzproto';

const ROOM = { fileBytes: OLD_FILE_LIMITS.fileBytes, files: {} };

/** Ann (a), Bob (b) and Cat (c); Movies $400 a partner clue with two cards, Ann picking it, Bob her partner. */
function setup() {
  const g = jeopardyGame();
  g.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] }));
  const clue = (g.rounds[0] as BoardRound).categories[0].clues[1];
  clue.type = 'partner';
  if (!clue.cards?.length) addCard(clue);
  setSlideText(clue.cards![0], 'CARD-ONE');
  const two = addCard(clue)!;
  setSlideText(two, 'CARD-TWO');
  const session = newSession(g);
  session.currentPickerId = 'a';
  openClue(session, { round: 0, cat: 0, row: 1 }, g);
  const s = session.partner!;
  setPartner(session, s, 'b', 'wheel');
  s.stage = 'distribute';
  return { g, session, s, clue, one: clue.cards![0], two };
}

/** A session as an older app saved it: its partner clue's sends on its partner state (`sent`), not in the cards out. */
function legacy(session: Session): Session {
  const old: Session = JSON.parse(JSON.stringify(session));
  const sent: CardSend[] = (old.cards ?? []).flatMap((c) =>
    c.partner && 'card' in c.content ? [{ card: c.content.card, to: c.to, at: c.at, hash: c.hash }] : [],
  );
  old.cards = (old.cards ?? []).filter((c) => !c.partner);
  if (!old.cards.length) delete old.cards;
  if (old.partner && sent.length) (old.partner as LegacyPartner).sent = sent;
  return old;
}

describe('partnerSendsToCards', () => {
  it('moves the partner state’s sends to the cards out: each its `at`, `hash` and recipients (parts and all), no label', () => {
    const { session, s, clue, one, two } = setup();
    setRecipients(session, s, one, ['b', 'c']);
    sendCards(session, s, [one, two], 1000);
    const old = legacy(session);
    expect((old.partner as LegacyPartner).sent).toHaveLength(2);
    partnerSendsToCards(old);
    expect(old.partner).not.toHaveProperty('sent');
    expect(old.cards!.map((c) => ({ ...c, id: '' }))).toEqual([
      {
        id: '',
        at: 1000,
        label: '',
        to: [
          { seat: 'b', part: 'giver' },
          { seat: 'c', part: 'other' },
        ],
        content: { clue: clue.id, card: one.id },
        hash: cardHash(one),
        until: 'tile',
        tile: clue.id,
        partner: clue.id,
      },
      {
        id: '',
        at: 1000,
        label: '',
        to: [{ seat: 'b', part: 'giver' }],
        content: { clue: clue.id, card: two.id },
        hash: cardHash(two),
        until: 'tile',
        tile: clue.id,
        partner: clue.id,
      },
    ]);
    // (Their ids on the wire are the ones the room had.)
    expect(old.cards!.map(wireId)).toEqual([cardId(clue.id, { card: one.id, at: 1000 }), cardId(clue.id, { card: two.id, at: 1000 })]);
  });

  it('keeps the cards out already there first, and moves a closed clue’s sends in the step log to that step', () => {
    const { session, s, clue, one } = setup();
    session.cards = [
      { id: 'q1', at: 500, label: 'Card 1', to: [{ seat: 'c' }], content: { slide: { background: {}, elements: [] } }, hash: 'h', until: 'host' },
    ];
    session.lastCard = 1;
    sendCards(session, s, [one], 1000);
    const old = legacy(session);
    const closed: OpenClue = {
      ref: { round: 0, cat: 0, row: 1 },
      clueId: clue.id,
      revealed: false,
      dd: null,
      partner: JSON.parse(JSON.stringify(old.partner)),
    };
    const step = (e: Partial<ActionEvent>): ActionEvent => ({ id: 'e', ts: 1, text: 'x', before: '{}', ...e });
    old.actionLog = [step({ closed }), step({})];
    old.actionRedo = [step({ opened: JSON.parse(JSON.stringify(closed)) })];
    partnerSendsToCards(old);
    expect(old.cards!.map((c) => [c.label, c.partner, c.at])).toEqual([
      ['Card 1', undefined, 500],
      ['', clue.id, 1000],
    ]);
    for (const c of [old.actionLog[0].closed!, old.actionRedo[0].opened!]) {
      expect(c.partner).not.toHaveProperty('sent');
      expect(c.cards!.map(wireId)).toEqual([cardId(clue.id, { card: one.id, at: 1000 })]);
    }
    expect(old.actionLog[1]).not.toHaveProperty('closed');
  });

  it('runs twice to the same result: once they’re moved, there’s nothing to move', () => {
    const { session, s, one, two } = setup();
    sendCards(session, s, [one, two], 1000);
    const old = legacy(session);
    old.actionLog = [
      {
        id: 'e',
        ts: 1,
        text: 'x',
        before: '{}',
        closed: { ref: { round: 0, cat: 0, row: 1 }, clueId: s.clue, revealed: false, dd: null, partner: JSON.parse(JSON.stringify(old.partner)) },
      },
    ];
    partnerSendsToCards(old);
    const once = JSON.stringify(old);
    partnerSendsToCards(old);
    expect(JSON.stringify(old)).toBe(once);
    // (A session saved by this app: nothing to move.)
    const now = JSON.stringify(session);
    partnerSendsToCards(session);
    expect(JSON.stringify(session)).toBe(now);
  });
});

describe('migrateSession', () => {
  it('checks the sends first (a damaged one dropped, never widened), moves them, then checks them as cards out', () => {
    const { g, session, s, one, two } = setup();
    sendCards(session, s, [one, two], 1000);
    const want = partnerCards(g, session, ROOM);
    const old = legacy(session);
    const sent = (old.partner as LegacyPartner).sent!;
    // One person on a team that doesn't check (it would read as the whole team): repairPartnerState drops that send.
    sent.push({ card: two.id, to: [{ seat: 'c', member: 'mZoe' as never }], at: 900, hash: cardHash(two) });
    // A card deleted from the clue: moved, then not out (dropOverCards).
    sent.push({ card: 'gone', to: [{ seat: 'c' }], at: 800, hash: 'h' });
    migrateSession(old, g);
    expect(old.partner).not.toHaveProperty('sent');
    expect(old.cards!.map((c) => c.at)).toEqual([1000, 1000]);
    expect(partnerCards(g, old, ROOM)).toEqual(want);
  });

  it('checks a closed clue’s sends in the step log too, older and newer shape: a damaged recipient is dropped, so Undo never sends it to the whole team', () => {
    const { g, session, s, clue, one, two } = setup();
    sendCards(session, s, [one], 1000);
    const old = legacy(session);
    // (One person on a team that doesn't check: `member` a string, so on the wire it would be the whole seat.)
    const bad = { seat: 'b', member: 'bob' as never };
    const legacyClosed: OpenClue = {
      ref: { round: 0, cat: 0, row: 1 },
      clueId: clue.id,
      revealed: false,
      dd: null,
      partner: { ...JSON.parse(JSON.stringify(old.partner)), sent: [{ card: two.id, to: [bad], at: 900, hash: cardHash(two) }] },
    };
    const sends = JSON.parse(JSON.stringify(session.cards)) as SentCard[];
    const newClosed: OpenClue = {
      ref: { round: 0, cat: 0, row: 1 },
      clueId: clue.id,
      revealed: false,
      dd: null,
      partner: JSON.parse(JSON.stringify(session.partner)),
      // (A well-formed send kept beside it.)
      cards: [...sends, { ...sends[0], id: 'x', at: 900, to: [bad] }],
    };
    const onlyBad: OpenClue = { ...JSON.parse(JSON.stringify(newClosed)), cards: [{ ...sends[0], id: 'y', at: 900, to: [bad] }] };
    const step = (e: Partial<ActionEvent>): ActionEvent => ({ id: 'e', ts: 1, text: 'x', before: '{}', ...e });
    old.actionLog = [step({ closed: legacyClosed }), step({ closed: newClosed })];
    old.actionRedo = [step({ opened: onlyBad })];
    migrateSession(old, g);
    const [a, b] = old.actionLog.slice(-2);
    expect(a.closed!.partner).not.toHaveProperty('sent');
    expect(a.closed).not.toHaveProperty('cards');
    expect(b.closed!.cards!.map(wireId)).toEqual([cardId(clue.id, { card: one.id, at: 1000 })]);
    expect(old.actionRedo![0].opened).not.toHaveProperty('cards');
  });

  it('a send left from an earlier time the clue was open isn’t out when it opens afresh', () => {
    const { g, session, s, one } = setup();
    sendCards(session, s, [one], 1000);
    // (Saved off the clue with the send still kept, as Undo of opening it would leave it.)
    session.phase = 'board';
    const saved: Session = JSON.parse(JSON.stringify(session));
    migrateSession(saved, g);
    expect(saved.cards).toBeUndefined();
    openClue(session, { round: 0, cat: 0, row: 1 }, g);
    expect(session.cards).toBeUndefined();
    expect(partnerCards(g, session, ROOM)).toBeNull();
  });
});
