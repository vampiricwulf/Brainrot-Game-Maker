// 🤝 Partner clues played by sides (PartnerRules.sides): the picker against everyone, partners the wheel picks, teams
// the host makes. Each side has several players; either side can be the giver.
import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import { migrateGame, newTextEl, setSlideText, type BoardRound, type PartnerRules } from './model';
import { partnerAnswerAsk, phoneStatus, questionText } from './buzz';
import { slideWords } from '../play/stagewords';
import {
  cardLines,
  defaultRecipients,
  partnerCandidates,
  partnerPickStep,
  partnerPlayers,
  partnerShares,
  partnerVerdict,
  manyVerb,
  partNames,
  partOfTo,
  partSides,
  setPartner,
  setPartnerGame,
  setPartnerPicker,
  setSide,
  sideIds,
  sideMoveLabel,
  sidesText,
  swapParts,
} from './partner';
import { judgePartner, migrateSession, newSession, openClue, removePlayer, restorePlayer } from './session';
import { logged, undoAction } from './toolset';

const REF = { round: 0, cat: 0, row: 1 };

/** Ann, Bob, Cat, Dan and Eve, Ann picking; Movies $400 a Describe it partner clue played by sides. */
function setup(sides: Partial<PartnerRules>) {
  const g = jeopardyGame();
  g.players = ['Ann', 'Bob', 'Cat', 'Dan', 'Eve'].map((name, i) => ({
    id: name[0].toLowerCase(),
    name,
    color: ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4'][i],
  }));
  const r = g.rounds[0] as BoardRound;
  const clue = r.categories[0].clues[1];
  clue.type = 'partner';
  setPartnerGame(clue, 'describe');
  Object.assign(clue.partner!, sides);
  setSlideText(clue.questionSlide, 'Describe it!');
  const session = newSession(g);
  session.currentPickerId = 'a';
  openClue(session, REF, g);
  return { g, clue, session, s: session.partner! };
}

describe('the picker against everyone', () => {
  it('puts every other player on the partner’s side as it opens, ready for the question', () => {
    const { session, s } = setup({ sides: 'everyone' });
    expect(sideIds(s)).toEqual({ picker: ['a'], partner: ['b', 'c', 'd', 'e'] });
    expect(partnerPickStep(session, s, 0)).toBe('show');
    // The partner (the describer, by default) side gives; the picker guesses.
    expect(partSides(s)).toEqual({ givers: ['b', 'c', 'd', 'e'], guessers: ['a'] });
    swapParts(s);
    expect(partSides(s)).toEqual({ givers: ['a'], guessers: ['b', 'c', 'd', 'e'] });
  });

  it('follows the players: one taken out leaves the side, the lead too; put back, they’re on it again', () => {
    const { session, s } = setup({ sides: 'everyone' });
    removePlayer(session, 'c');
    expect(sideIds(s).partner).toEqual(['b', 'd', 'e']);
    removePlayer(session, 'b');
    expect(s.partnerId).toBe('d');
    expect(s.stage).toBe('pick');
    restorePlayer(session, 'c');
    expect(sideIds(s).partner).toEqual(['d', 'e', 'c']);
  });

  it('scores everyone on the side its share, or splits it; any guesser right is got', () => {
    // (The describer gets half the tile, a guesser all of it.)
    const { g, session, s, clue } = setup({ sides: 'everyone', got: { giver: 50, guesser: 100 }, points: 'custom' });
    swapParts(s);
    const rules = clue.partner!;
    const each = partnerShares(400, rules, s, true);
    expect(each.map((x) => [x.id, x.role, x.points])).toEqual([
      ['a', 'giver', 200],
      ['b', 'guesser', 400],
      ['c', 'guesser', 400],
      ['d', 'guesser', 400],
      ['e', 'guesser', 400],
    ]);
    const split = partnerShares(400, { ...rules, sideScore: 'split' }, s, true);
    expect(split.map((x) => x.points)).toEqual([200, 100, 100, 100, 100]);
    expect(partnerVerdict(s, { a: { right: true, delta: 0 }, b: { right: false, delta: 0 } })).toEqual({ judged: false, got: false });
    const marks = Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((id) => [id, { right: id === 'd', delta: 0 }]));
    expect(partnerVerdict(s, marks)).toEqual({ judged: true, got: true });
    // ✔ Got it scores the whole of both sides in one go; the guessers' lead picks next.
    s.stage = 'live';
    const events = judgePartner(session, g, true, 400);
    expect(events.map((e) => [e.playerId, e.delta])).toEqual([
      ['a', 200],
      ['b', 400],
      ['c', 400],
      ['d', 400],
      ['e', 400],
    ]);
    expect(session.currentPickerId).toBe('b');
    // The score log names everyone on each side, on every row.
    expect(new Set(events.map((e) => e.reason.replace(/^.*\(/, '(')))).toEqual(new Set(['(partner clue: Ann described, Bob, Cat, Dan & Eve guessed)']));
  });

  it('sends a part’s cards to everyone on that side, and “everyone else” to nobody left', () => {
    const { session, s } = setup({ sides: 'everyone' });
    const seats = (to: 'giver' | 'guesser' | 'both' | 'others') => defaultRecipients(session, s, to).map((t) => t.seat);
    expect(seats('giver')).toEqual(['b', 'c', 'd', 'e']);
    expect(seats('guesser')).toEqual(['a']);
    expect(seats('others')).toEqual([]);
    expect(partOfTo(s, { seat: 'c' })).toBe('giver');
  });
});

describe('partners the wheel picks', () => {
  it('spins until there are as many partners as wanted, nobody twice, never the picker', () => {
    const { session, s } = setup({ sides: 'pick', sideCount: 3 });
    expect(partnerPickStep(session, s, 0)).toBe('spin');
    expect(setPartner(session, s, 'c', 'wheel')).toBe(true);
    expect(partnerPickStep(session, s, 0)).toBe('spin');
    expect(partnerCandidates(session, s).map((p) => p.id)).toEqual(['b', 'd', 'e']);
    expect(setPartner(session, s, 'a', 'host')).toBe(false);
    setPartner(session, s, 'e', 'wheel');
    setPartner(session, s, 'b', 'host');
    expect(sideIds(s).partner).toEqual(['c', 'e', 'b']);
    expect(partnerPickStep(session, s, 0)).toBe('show');
    // The host takes one off again: the next leads.
    setSide(session, s, 'c', null);
    expect(sideIds(s).partner).toEqual(['e', 'b']);
    expect(partnerPickStep(session, s, 0)).toBe('spin');
  });
});

describe('teams the host makes', () => {
  it('puts players on either side; everyone on neither is “everyone else”', () => {
    const { session, s } = setup({ sides: 'teams' });
    expect(s.partnerId).toBeUndefined();
    setSide(session, s, 'b', 'picker');
    setSide(session, s, 'c', 'partner');
    setSide(session, s, 'd', 'partner');
    expect(sideIds(s)).toEqual({ picker: ['a', 'b'], partner: ['c', 'd'] });
    expect(partnerPlayers(s).map((p) => `${p.id}:${p.role}`)).toEqual(['c:giver', 'd:giver', 'a:guesser', 'b:guesser']);
    expect(defaultRecipients(session, s, 'others').map((t) => t.seat)).toEqual(['e']);
    // Moving a player across: off one side, onto the other.
    setSide(session, s, 'b', 'partner');
    expect(sideIds(s)).toEqual({ picker: ['a'], partner: ['c', 'd', 'b'] });
    // The picker never leaves their own side.
    expect(setSide(session, s, 'a', 'partner')).toBe(false);
  });

  it('is one undo step a side change at a time, sides and all', () => {
    const { session, s } = setup({ sides: 'teams' });
    logged(session, 'Team', () => setSide(session, s, 'b', 'picker'));
    logged(session, 'Team', () => setSide(session, s, 'c', 'partner'));
    undoAction(session);
    expect(sideIds(session.partner!)).toEqual({ picker: ['a', 'b'], partner: [] });
    undoAction(session);
    expect(sideIds(session.partner!)).toEqual({ picker: ['a'], partner: [] });
  });
});

describe('saved games and sessions', () => {
  it('keeps the sides that check, and drops what doesn’t', () => {
    const { g, clue } = setup({});
    Object.assign(clue.partner!, { sides: 'nonsense', sideCount: 99, sideScore: 'halves' });
    const c2 = (migrateGame(JSON.parse(JSON.stringify(g))).rounds[0] as BoardRound).categories[0].clues[1];
    expect(c2.partner!.sides).toBeUndefined();
    expect(c2.partner!.sideCount).toBe(12);
    expect(c2.partner!.sideScore).toBeUndefined();
  });

  it('never has sides with Solo, nor lists of things that aren’t ids', () => {
    const { g, session } = setup({ sides: 'pick' });
    Object.assign(session.partner!, { partnerId: 'a', pickerSide: [1, 'b', 'b'], partnerSide: 'x', member: { id: 'm', name: 'M' } });
    migrateSession(session, g);
    expect(session.partner!.partnerId).toBeUndefined();
    expect(session.partner!.pickerSide).toEqual(['b']);
    expect(session.partner!.partnerSide).toBeUndefined();
    expect(session.partner!.member).toBeUndefined();
  });
});

describe('in words', () => {
  it('names a side of several, the picker against everyone as everyone else, the verb to match', () => {
    const { session, s } = setup({ sides: 'everyone' });
    expect(partNames(session, s)).toEqual({ giver: 'everyone else', guesser: 'Ann', solo: false, givers: false, guessers: false });
    const t = setup({ sides: 'teams' });
    setSide(t.session, t.s, 'b', 'partner');
    setSide(t.session, t.s, 'c', 'partner');
    setSide(t.session, t.s, 'd', 'partner');
    expect(partNames(t.session, t.s)).toMatchObject({ giver: 'Bob, Cat & Dan', guesser: 'Ann', givers: true });
    expect(['describes', 'guesses', 'has half A', 'acts it out'].map((v) => manyVerb(v, true))).toEqual(['describe', 'guess', 'have half A', 'act it out']);
  });
});

describe('keeping the sides as the host made them', () => {
  it('a player left out of everyone stays out as others come and go; a joiner after the question stays off', () => {
    const { session, s } = setup({ sides: 'everyone' });
    setSide(session, s, 'd', null);
    removePlayer(session, 'e');
    restorePlayer(session, 'e');
    expect(sideIds(s).partner).toEqual(['b', 'c', 'e']);
    expect(partNames(session, s).giver).toBe('Bob, Cat & Eve');
    s.stage = 'live';
    removePlayer(session, 'c');
    restorePlayer(session, 'c');
    expect(sideIds(s).partner).toEqual(['b', 'e']);
  });

  it('who picked it corrected: picked from the other side, the sides change places; the picker’s teammate leads theirs', () => {
    const { session, s } = setup({ sides: 'teams' });
    setSide(session, s, 'b', 'picker');
    setSide(session, s, 'c', 'partner');
    setSide(session, s, 'd', 'partner');
    setPartnerPicker(session, s, 'c');
    expect(sideIds(s)).toEqual({ picker: ['c', 'd'], partner: ['a', 'b'] });
    setPartnerPicker(session, s, 'd');
    expect(sideIds(s)).toEqual({ picker: ['d', 'c'], partner: ['a', 'b'] });
  });

  it('the picker against everyone, who picked it corrected: the new picker alone, everyone not left out against them', () => {
    // Picked from the other side: the old picker joins it.
    const { session, s } = setup({ sides: 'everyone' });
    setSide(session, s, 'e', null);
    setPartnerPicker(session, s, 'c');
    expect(sideIds(s)).toEqual({ picker: ['c'], partner: ['a', 'b', 'd'] });
    expect(s.sideOut).toEqual(['e']);
    expect(sidesText(session, s)).toBe('Cat vs Ann, Bob, Dan');
    // One who was left out picked it: they're in, alone on their side.
    setPartnerPicker(session, s, 'e');
    expect(sideIds(s)).toEqual({ picker: ['e'], partner: ['a', 'b', 'c', 'd'] });
    expect(s.sideOut).toBeUndefined();
    expect(sidesText(session, s)).toBe('Eve vs everyone else');
    expect(partNames(session, s).giver).toBe('everyone else');
  });

  it('teams: the score log names everyone on each side', () => {
    const { g, session, s } = setup({ sides: 'teams' });
    setSide(session, s, 'c', 'picker');
    setSide(session, s, 'b', 'partner');
    setSide(session, s, 'd', 'partner');
    s.stage = 'live';
    const events = judgePartner(session, g, true, 400);
    expect(events).toHaveLength(4);
    for (const e of events) expect(e.reason).toContain('(partner clue: Bob & Dan described, Ann & Cat guessed)');
  });

  it('says what a press on a player will do, as their chip does it', () => {
    const { session, s } = setup({ sides: 'teams' });
    expect(sideMoveLabel(s, 'b', 'Bob', 'Ann')).toBe('Bob → the other side');
    setSide(session, s, 'b', 'partner');
    expect(sideMoveLabel(s, 'b', 'Bob', 'Ann')).toBe('Bob → Ann’s side');
    setSide(session, s, 'b', 'picker');
    expect(sideMoveLabel(s, 'b', 'Bob', 'Ann')).toBe('Leave Bob out');
    const pick = setup({ sides: 'pick' });
    setPartner(pick.session, pick.s, 'b', 'host');
    expect(sideMoveLabel(pick.s, 'b', 'Bob', 'Ann')).toBe('Leave Bob out');
    expect(sideMoveLabel(pick.s, 'c', 'Cat', 'Ann')).toBe('Cat → the other side');
  });

  it('the picker taken out: choosing starts again from scratch', () => {
    const { session, s } = setup({ sides: 'pick', sideCount: 3 });
    setPartner(session, s, 'b', 'host');
    setPartner(session, s, 'c', 'host');
    removePlayer(session, 'a');
    expect(s.pickerId).toBeUndefined();
    expect(s.partnerId).toBeUndefined();
    expect(s.partnerSide).toBeUndefined();
  });

  it('says several doing it in their own words', () => {
    expect(manyVerb('is describing', true)).toBe('are describing');
    expect(manyVerb('is describing', false)).toBe('is describing');
  });

  it('keeps Who plays when the partner game changes', () => {
    const { clue } = setup({ sides: 'pick', sideCount: 4, sideScore: 'split' });
    setPartnerGame(clue, 'draw');
    expect(clue.partner).toMatchObject({ game: 'draw', sides: 'pick', sideCount: 4, sideScore: 'split' });
  });
});

describe('phones and cards with sides', () => {
  it('every phone on a side is told it plays, then every guesser that they guess, in words for several', () => {
    const { g, session, s } = setup({ sides: 'teams' });
    setSide(session, s, 'b', 'picker');
    setSide(session, s, 'c', 'partner');
    setSide(session, s, 'd', 'partner');
    expect(phoneStatus(g, session)).toEqual({
      text: '🤝 Partner clue: Ann, Bob vs Cat, Dan',
      seats: ['a', 'b', 'c', 'd'],
      seatsText: '🤝 You’re playing this one!',
    });
    s.stage = 'live';
    expect(phoneStatus(g, session)).toEqual({ text: '🤝 Cat & Dan describe → Ann & Bob guess', seats: ['c', 'd'], seatsText: '🗣️ Your team is describing!' });
    const off = phoneStatus(g, session, false, { cards: true });
    expect(off).toMatchObject({ seats: ['a', 'b'], seatsText: '🎯 Your side is guessing!', seatsSub: 'Cat & Dan are describing: say it out loud' });
  });

  it('asks every guesser for a typed guess', () => {
    const { g, session, s, clue } = setup({ sides: 'everyone', typeGuess: true });
    swapParts(s);
    s.stage = 'live';
    expect(partnerAnswerAsk(g, session)?.seats.map((x) => x.id)).toEqual(['b', 'c', 'd', 'e']);
    void clue;
  });

  it('a card’s hint names the whole side it’s about', () => {
    const { session, clue, s } = setup({ sides: 'teams' });
    setSide(session, s, 'b', 'picker');
    setSide(session, s, 'c', 'partner');
    const name = (id: string) => session.players.find((p) => p.id === id)!.name;
    const lines = cardLines(clue.partner!, s, { hint: 'Describe it to {guesser}' }, ['c'], name);
    expect(lines.hint).toBe('Describe it to Ann & Bob');
  });
});

describe('covered text stays off phones and screen readers', () => {
  it('until it’s uncovered', () => {
    const slide = { background: {}, elements: [newTextEl('Seen'), { ...newTextEl('Secret'), y: 600, cover: { look: 'card' as const } }] };
    expect(questionText(slide)).toBe('Seen');
    expect(questionText(slide, { [slide.elements[1].id]: true })).toBe('Seen\nSecret');
    expect(slideWords(slide)).toBe('Seen.');
    expect(slideWords(slide, { [slide.elements[1].id]: true })).toBe('Seen. Secret.');
  });
});
