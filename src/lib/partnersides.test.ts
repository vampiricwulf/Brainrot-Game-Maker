// 🤝 Partner clues played by sides (PartnerRules.sides): the picker against everyone, partners the wheel picks, teams
// the host makes. Each side has several players; either side can be the giver.
import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import { gameRules, migrateGame, newTextEl, setSlideText, type BoardRound, type PartnerRules } from './model';
import { buzzVerdicts, hostState, legacyVerdicts, newBuzz, partnerAnswerAsk, phoneStatus, questionText, raceGuesses, seatResults } from './buzz';
import { phoneView } from './buzzproto';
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
  manyWord,
  partHeading,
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
  partsLine,
  resultLine,
  rivalIds,
  rivalPart,
  rivalsOn,
  raceOn,
  guessOn,
  guessersNow,
  guessMates,
} from './partner';
import {
  applyScore,
  clueMarks,
  judgePartner,
  migrateSession,
  newSession,
  openClue,
  partnerSteal,
  removePlayer,
  restorePlayer,
  switchPast,
  switchVerdict,
  undo,
} from './session';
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

  it('a part’s word for several, as the ✍ box’s heading: an s only where the word ends in a small letter', () => {
    expect(['Guesser', 'Answerer', 'Half B', 'Spy', 'Boss', 'Team 2'].map((w) => manyWord(w, true))).toEqual([
      'Guessers',
      'Answerers',
      'Half B',
      'Spies',
      'Bosses',
      'Team 2',
    ]);
    expect(manyWord('Guesser', false)).toBe('Guesser');
  });

  it('the ✍ box’s heading: the game’s own guesser word, its plural for several; a host’s own word as typed', () => {
    const own = (guesser: string): PartnerRules => ({ ...gameRules('describe'), words: { guesser } });
    expect(partHeading(gameRules('describe'), 'guesser', true)).toBe('Guessers');
    expect(partHeading(gameRules('describe'), 'guesser', false)).toBe('Guesser');
    // (A host's word that is plural already, a phrase, another language: never "Guesserses".)
    expect(['Guessers', 'Everyone else', 'Detectives', 'Spy'].map((w) => partHeading(own(w), 'guesser', true))).toEqual([
      'Guessers',
      'Everyone else',
      'Detectives',
      'Spy',
    ]);
    // (A blank one is the game's.)
    expect(partHeading(own('  '), 'guesser', true)).toBe('Guessers');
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
    expect(questionText(slide, { [`item:${slide.elements[1].id}`]: true })).toBe('Seen\nSecret');
    expect(slideWords(slide)).toBe('Seen.');
    expect(slideWords(slide, { [`item:${slide.elements[1].id}`]: true })).toBe('Seen. Secret.');
  });
});

describe('the picker against everyone, each for themselves', () => {
  /** Ann describes (the picker gives), the others race to guess: the describer 50%, whoever gets it 100%. */
  function race(more: Partial<PartnerRules> = {}) {
    const t = setup({ sides: 'everyone', rivals: true, giver: 'picker', got: { giver: 50, guesser: 100 }, points: 'custom', ...more });
    t.s.stage = 'live';
    return t;
  }
  const marks = (t: ReturnType<typeof race>) => clueMarks(t.session, t.s.clue, t.s.at ?? 0);
  const nameIn = (t: ReturnType<typeof race>) => (id: string) => t.session.players.find((p) => p.id === id)!.name;

  it('copies the rule into the play, and only with the picker against everyone', () => {
    expect(race().s.rivals).toBe(true);
    expect(rivalsOn(race().s)).toBe(true);
    expect(rivalIds(race().s)).toEqual(['b', 'c', 'd', 'e']);
    expect(setup({ sides: 'teams', rivals: true }).s.rivals).toBeUndefined();
  });

  it('✔ for one of the others: they alone get the guesser’s share, the rest 0 marked wrong, the picker theirs, and the board', () => {
    const t = race();
    expect(partnerShares(400, t.clue.partner!, t.s, true, {}, ['c']).map((x) => [x.id, x.points])).toEqual([
      ['a', 200],
      ['b', 0],
      ['c', 400],
      ['d', 0],
      ['e', 0],
    ]);
    const events = judgePartner(t.session, t.g, true, 400, undefined, 'c');
    expect(events.map((e) => [e.playerId, e.delta])).toEqual([
      ['a', 200],
      ['b', 0],
      ['c', 400],
      ['d', 0],
      ['e', 0],
    ]);
    const m = marks(t);
    expect(['b', 'd', 'e'].map((id) => m[id])).toEqual([
      { right: false, delta: 0 },
      { right: false, delta: 0 },
      { right: false, delta: 0 },
    ]);
    expect(m.c).toEqual({ right: true, delta: 400 });
    expect(partnerVerdict(t.s, m)).toEqual({ judged: true, got: true });
    expect(t.session.currentPickerId).toBe('c');
    // One undo step, and the log says who got it first.
    expect(new Set(events.map((e) => e.batchId)).size).toBe(1);
    expect(events[0].reason).toContain('(partner clue: Ann described, Cat guessed it first)');
    // No steal: the ones who lost the race aren't stealers.
    expect(partnerSteal(t.session)).toBeNull();
    // How it went, the winner first.
    expect(resultLine(t.s, m, nameIn(t), '$')).toBe('✔ Cat got it! Cat +$400 · Ann +$200');
  });

  it('✔ needs who got it: nothing without one, unless one is marked right already', () => {
    const t = race();
    expect(judgePartner(t.session, t.g, true, 400)).toEqual([]);
    expect(t.session.scoreLog).toHaveLength(0);
    // (A ✔ on Dan's score chip first, as partnerQuick gives it: Dan alone, the rest still open.)
    applyScore(t.session, t.g, ['d'], 400, 'Movies $400', t.s.clue);
    expect(partnerVerdict(t.s, marks(t))).toEqual({ judged: false, got: true });
    const events = judgePartner(t.session, t.g, true, 400);
    expect(events.map((e) => [e.playerId, e.delta])).toEqual([
      ['a', 200],
      ['b', 0],
      ['c', 0],
      ['e', 0],
    ]);
    expect(partnerVerdict(t.s, marks(t))).toEqual({ judged: true, got: true });
    expect(t.session.currentPickerId).toBe('d');
  });

  it('a tie: a second one marked right after (their ✘ 0 switched) gets the full share, never split', () => {
    const t = race();
    judgePartner(t.session, t.g, true, 400, undefined, 'c');
    const share = partnerShares(400, t.clue.partner!, t.s, true, {}, ['e']).find((x) => x.id === 'e')!.points;
    expect(share).toBe(400);
    switchVerdict(t.session, t.g, 'e', t.s.clue, t.s.at ?? 0, true, share, 'Movies $400');
    const m = marks(t);
    expect([m.c, m.e]).toEqual([
      { right: true, delta: 400 },
      { right: true, delta: 400 },
    ]);
    expect(resultLine(t.s, m, nameIn(t), '$')).toBe('✔ Cat & Eve got it! Cat +$400 · Eve +$400 · Ann +$200');
  });

  it('Change to ✔ on the log row of one who lost the race: the full share, as their chip’s ✔, and the board', () => {
    const t = race();
    t.session.currentPickerId = 'a';
    judgePartner(t.session, t.g, true, 400, undefined, 'c');
    const row = t.session.scoreLog.find((e) => e.playerId === 'b' && !e.undone)!;
    const made = switchPast(t.session, t.g, row.id)!;
    expect(made.map((e) => [e.playerId, e.delta, e.right ?? e.delta > 0])).toEqual([['b', 400, true]]);
    expect(marks(t).b).toEqual({ right: true, delta: 400 });
    expect(t.session.currentPickerId).toBe('b');
    // (An Undo gives the board back.)
    undo(t.session);
    expect(marks(t).b).toEqual({ right: false, delta: 0 });
    expect(t.session.currentPickerId).toBe('c');
  });

  it('✘ Missed: each of the others gets their missed share in full, never split, the partner kept at 0 or more', () => {
    const t = race({ missed: { giver: -50, guesser: -50 } });
    // (☑ The partner never loses points: the others play the partner's part, so they're kept at 0.)
    expect(partnerShares(400, t.clue.partner!, t.s, false).map((x) => x.points)).toEqual([-200, 0, 0, 0, 0]);
    const lose = race({ missed: { giver: -50, guesser: -50 }, partnerSafe: false, sideScore: 'split' });
    expect(partnerShares(400, lose.clue.partner!, lose.s, false).map((x) => x.points)).toEqual([-200, -200, -200, -200, -200]);
    judgePartner(t.session, t.g, false, 400);
    const m = marks(t);
    expect(Object.values(m).every((x) => !x.right)).toBe(true);
    expect(partnerVerdict(t.s, m)).toEqual({ judged: true, got: false });
  });

  it('a steal after ✘ Missed only for the players left out: everyone else played it', () => {
    const all = race({ steal: true });
    expect(judgePartner(all.session, all.g, false, 400).some((e) => e.steal)).toBe(false);
    expect(partnerSteal(all.session)).toBeNull();
    const out = race({ steal: true });
    out.s.stage = 'pick';
    setSide(out.session, out.s, 'e', null);
    out.s.stage = 'live';
    expect(judgePartner(out.session, out.g, false, 400).every((e) => e.steal)).toBe(true);
    expect(partnerSteal(out.session)).toEqual({ out: ['a', 'b', 'c', 'd'] });
  });

  it('swapped: the others each give the clues, the picker guesses; the board goes to the picker', () => {
    const t = race();
    swapParts(t.s);
    t.session.currentPickerId = 'b';
    expect(rivalPart(t.s)).toBe('giver');
    const events = judgePartner(t.session, t.g, true, 400, undefined, 'd');
    expect(events.map((e) => [e.playerId, e.delta])).toEqual([
      ['b', 0],
      ['c', 0],
      ['d', 200],
      ['e', 0],
      ['a', 400],
    ]);
    expect(events[0].reason).toContain('(partner clue: Dan described first, Ann guessed)');
    expect(t.session.currentPickerId).toBe('a');
    expect(resultLine(t.s, marks(t), nameIn(t), '$')).toBe('✔ Got it! Dan +$200 · Ann +$400');
  });

  it('in words: each of the others, everyone racing to guess, or each describing for themselves', () => {
    const t = race();
    expect(sidesText(t.session, t.s)).toBe('Ann vs each of the others');
    const n = partNames(t.session, t.s);
    expect(n).toMatchObject({ giver: 'Ann', guesser: 'everyone', race: 'guesser' });
    expect(partsLine(t.clue.partner!, n, { icons: true })).toBe('🗣️ Ann describes → 🎯 everyone races to guess');
    swapParts(t.s);
    expect(partsLine(t.clue.partner!, partNames(t.session, t.s), { icons: true })).toBe('🗣️ everyone describes, each for themselves → 🎯 Ann guesses');
    // One left out: by name.
    const out = race();
    out.s.stage = 'pick';
    setSide(out.session, out.s, 'e', null);
    expect(partsLine(out.clue.partner!, partNames(out.session, out.s))).toBe('Ann describes → Bob, Cat & Dan race to guess');
    // (The panel's line matches the stage's: by name.)
    expect(sidesText(out.session, out.s)).toBe('Ann vs each of Bob, Cat, Dan');
  });

  it('phones: the others are told to race, each for themselves; the picker their own part', () => {
    const t = race();
    expect(phoneStatus(t.g, t.session)).toEqual({
      text: '🤝 Ann describes → everyone races to guess',
      seats: ['b', 'c', 'd', 'e'],
      seatsText: '🎯 Race to guess! First right answer scores',
      also: { seats: ['a'], text: '🗣️ You’re describing!' },
    });
    expect(phoneStatus(t.g, t.session, false, { cards: true })).toMatchObject({
      seats: ['b', 'c', 'd', 'e'],
      seatsText: '🎯 Race to guess! First right answer scores',
      seatsSub: 'Ann is describing: say it out loud',
      also: { seats: ['a'], text: '🗣️ You’re describing!', sub: 'You’re the describer: the others race to guess' },
    });
    swapParts(t.s);
    expect(phoneStatus(t.g, t.session)).toMatchObject({ seats: ['b', 'c', 'd', 'e'], seatsText: '🗣️ You’re describing!' });
    // (With cards: the picker guessing, the others each their own line.)
    expect(phoneStatus(t.g, t.session, false, { cards: true })).toMatchObject({
      seats: ['a'],
      seatsText: '🎯 You’re guessing!',
      also: { seats: ['b', 'c', 'd', 'e'], text: '🗣️ You’re describing!', sub: 'Each for themselves: you score if Ann gets it from you' },
    });
    // (One of them judged: left out of "You're describing!", with cards or without: their phone says how it went.)
    applyScore(t.session, t.g, ['c'], 200, 'Movies $400', t.s.clue);
    expect(phoneStatus(t.g, t.session)).toMatchObject({ seats: ['b', 'd', 'e'] });
    expect(phoneStatus(t.g, t.session, false, { cards: true })?.also?.seats).toEqual(['b', 'd', 'e']);
  });

  it('phones: each racer sees their own ✔ or ✘ as they’re judged, the others still racing; never a plain partner clue', () => {
    const t = race();
    const cards = { cards: true };
    expect(buzzVerdicts(t.g, t.session)).toBeNull();
    // (Cat's chip ✔ first: Cat alone is judged, the rest race on.)
    applyScore(t.session, t.g, ['c'], 400, 'Movies $400', t.s.clue);
    expect(buzzVerdicts(t.g, t.session)).toEqual({ c: { right: true, delta: 400 } });
    expect(phoneStatus(t.g, t.session, false, cards)).toMatchObject({ seats: ['b', 'd', 'e'], also: { seats: ['a'] } });
    // ✔ for Cat: the others 0, marked wrong; the picker's share isn't a racer's verdict.
    judgePartner(t.session, t.g, true, 400);
    expect(buzzVerdicts(t.g, t.session)).toEqual({
      b: { right: false, delta: 0 },
      c: { right: true, delta: 400 },
      d: { right: false, delta: 0 },
      e: { right: false, delta: 0 },
    });
    expect(legacyVerdicts(t.g, t.session)).toMatchObject({ c: { right: true, delta: 400 } });
    // (With what changed on the plate in the same step, as the stream's pop says it.)
    expect(legacyVerdicts(t.g, t.session, 0, (id) => (id === 'c' ? ['🎟 +1'] : []))?.c).toEqual({ right: true, delta: 400, extra: ['🎟 +1'] });
    // Results: each racer's as buzz-in, and the picker's own share of the pair's ✔ Got it.
    expect(seatResults(t.g, t.session)).toMatchObject({
      a: { kind: 'partner', right: true, delta: 200 },
      b: { kind: 'buzz', right: false, delta: 0 },
      c: { kind: 'buzz', right: true, delta: 400 },
    });
    expect(seatResults(t.g, t.session, 0, (id) => (id === 'c' ? ['🎟 +1'] : []))?.c).toMatchObject({ right: true, delta: 400, extra: ['🎟 +1'] });
    // The room gets them though nobody buzzes (the buzzers stay closed), and each phone its own.
    const st = phoneStatus(t.g, t.session, false, cards);
    const room = hostState(t.g, t.session, newBuzz(), 0, { status: st, verdicts: legacyVerdicts(t.g, t.session) });
    expect(room.phase).toBe('lobby');
    expect(phoneView(room, 'c').verdict).toEqual({ right: true, delta: 400 });
    expect(phoneView(room, 'b').verdict).toEqual({ right: false, delta: 0 });
    expect(phoneView(room, 'a').verdict).toBeUndefined();
    expect(phoneView(room, 'c').status).toBe('✔ Cat got it! Cat +$400 · Ann +$200');
    // (Not each for themselves: how it went is the status line's, no verdicts.)
    const plain = setup({ sides: 'everyone' });
    plain.s.stage = 'live';
    judgePartner(plain.session, plain.g, true, 400);
    expect(buzzVerdicts(plain.g, plain.session)).toBeNull();
  });

  it('results: each fixed part has its own share of how the pair did, once it’s judged; none before', () => {
    const t = setup({ sides: 'everyone' });
    t.s.stage = 'live';
    expect(seatResults(t.g, t.session)).toBeNull();
    judgePartner(t.session, t.g, true, 400);
    const marks = clueMarks(t.session, t.s.clue, t.s.at ?? 0);
    const got = seatResults(t.g, t.session)!;
    // (Everyone's on a side: each "✔ Got it!" with their own points, one ruling, one key for all.)
    for (const id of ['a', 'b', 'c', 'd', 'e']) expect(got[id]).toMatchObject({ kind: 'partner', right: true, delta: marks[id].delta });
    expect(new Set(Object.values(got).map((r) => r.key)).size).toBe(1);
    undo(t.session);
    expect(seatResults(t.g, t.session)).toBeNull();
    judgePartner(t.session, t.g, false, 400);
    expect(seatResults(t.g, t.session)!.a).toMatchObject({ kind: 'partner', right: false });
    // (Never in the old field: a phone page from before has the status line.)
    expect(legacyVerdicts(t.g, t.session)).toBeNull();
  });

  it('phones: the picker sees their own line through the room, the racers the race, anyone left out the clue', () => {
    const t = race();
    t.s.stage = 'pick';
    setSide(t.session, t.s, 'e', null);
    t.s.stage = 'live';
    const room = hostState(t.g, t.session, newBuzz(), 0, { status: phoneStatus(t.g, t.session, false, { cards: true }) });
    expect(phoneView(room, 'a')).toMatchObject({
      status: '🗣️ You’re describing!',
      statusSub: 'You’re the describer: the others race to guess',
      statusMine: true,
    });
    expect(phoneView(room, 'b')).toMatchObject({ status: '🎯 Race to guess! First right answer scores', statusMine: true });
    expect(phoneView(room, 'e')).toMatchObject({ status: '🤝 Ann describes → Bob, Cat & Dan race to guess', statusSub: 'Nobody buzzes on this one' });
    expect(phoneView(room, 'e').statusMine).toBeUndefined();
    // (An older room drops the second group: the picker sees the clue's line.)
    const { also: _, ...old } = room.status!;
    expect(phoneView({ ...room, status: old }, 'a').status).toBe('🤝 Ann describes → Bob, Cat & Dan race to guess');
  });

  it('typed guesses: a racer judged is closed, the others type on; the stage’s ✍ dots say whose is in, never the words', () => {
    const t = race({ typeGuess: true });
    expect(raceGuesses(t.g, t.session)).toEqual({ of: ['b', 'c', 'd', 'e'], in: [] });
    expect(raceGuesses(t.g, t.session, { c: { n: 1 } })).toEqual({ of: ['b', 'c', 'd', 'e'], in: ['c'] });
    applyScore(t.session, t.g, ['c'], 400, 'Movies $400', t.s.clue);
    const ask = partnerAnswerAsk(t.g, t.session, { c: { n: 1 } })!;
    expect(ask.open).toBe(true);
    expect(ask.seats).toEqual([{ id: 'b' }, { id: 'c', got: 1, closed: true }, { id: 'd' }, { id: 'e' }]);
    // (Judged, Cat keeps his filled dot; one judged with no guess in has none: their box is closed.)
    expect(raceGuesses(t.g, t.session, { c: { n: 1 } })).toEqual({ of: ['b', 'c', 'd', 'e'], in: ['c'] });
    applyScore(t.session, t.g, ['d'], -400, 'Movies $400', t.s.clue, true);
    expect(raceGuesses(t.g, t.session, { c: { n: 1 } })).toEqual({ of: ['b', 'c', 'e'], in: ['c'] });
    judgePartner(t.session, t.g, true, 400);
    expect(raceGuesses(t.g, t.session)).toBeNull();
    // (Swapped, the picker guessing alone: no race to show.)
    const swapped = race({ typeGuess: true });
    swapParts(swapped.s);
    expect(raceGuesses(swapped.g, swapped.session)).toBeNull();
    // (Not each for themselves: none either.)
    const plain = setup({ sides: 'everyone', giver: 'picker', typeGuess: true });
    plain.s.stage = 'live';
    expect(raceGuesses(plain.g, plain.session)).toBeNull();
  });

  it('keeps the rule when the game changes; a saved game or session drops it without the picker against everyone', () => {
    const { clue } = setup({ sides: 'everyone', rivals: true });
    setPartnerGame(clue, 'draw');
    expect(clue.partner).toMatchObject({ game: 'draw', sides: 'everyone', rivals: true });
    // (The race to guess stays one: the picker still gives.)
    const r0 = setup({ sides: 'everyone', rivals: true, giver: 'picker' });
    setPartnerGame(r0.clue, 'draw');
    expect(r0.clue.partner).toMatchObject({ game: 'draw', rivals: true, giver: 'picker' });
    const reload = (g: ReturnType<typeof setup>['g']) => (migrateGame(JSON.parse(JSON.stringify(g))).rounds[0] as BoardRound).categories[0].clues[1];
    expect(reload(setup({ sides: 'pick', rivals: true }).g).partner!.rivals).toBe(true);
    expect(reload(setup({ sides: 'teams', rivals: true }).g).partner!.rivals).toBeUndefined();
    expect(reload(setup({ sides: 'everyone', rivals: true }).g).partner!.rivals).toBe(true);
    expect(reload(setup({ sides: 'everyone', rivals: 'yes' as unknown as true }).g).partner!.rivals).toBeUndefined();
    const t = setup({ sides: 'teams' });
    Object.assign(t.session.partner!, { rivals: true });
    migrateSession(t.session, t.g);
    expect(t.session.partner!.rivals).toBeUndefined();
    const r = race();
    migrateSession(r.session, r.g);
    expect(r.session.partner!.rivals).toBe(true);
  });
});

describe('buzzers, races and selections: the model', () => {
  it('each for themselves with partners picked: rivalsOn and rivalIds, and the play copies it', () => {
    const t = setup({ sides: 'pick', sideCount: 2, rivals: true, giver: 'picker' });
    expect(t.s.rivals).toBe(true);
    setSide(t.session, t.s, 'b', 'partner');
    setSide(t.session, t.s, 'c', 'partner');
    expect(rivalsOn(t.s)).toBe(true);
    expect(rivalIds(t.s)).toEqual(['b', 'c']);
  });

  it('startPartner copies race and sets buzz for a race (dropping rivals), and copies buzz', () => {
    const r = setup({ sides: 'everyone', race: true, rivals: true });
    expect(r.s.race).toBe(true);
    expect(r.s.buzz).toBe(true);
    expect(r.s.rivals).toBeUndefined();
    expect(raceOn(r.s)).toBe(true);
    expect(guessOn(r.s)).toBe(true);
    const b = setup({ sides: 'everyone', buzz: true });
    expect(b.s.buzz).toBe(true);
    expect(b.s.race).toBeUndefined();
    expect(guessOn(b.s)).toBe(true);
    // (A race needs sides: none on a clue played one each.)
    const one = setup({ race: true });
    expect(one.s.race).toBeUndefined();
    expect(one.s.buzz).toBeUndefined();
    const plain = setup({ sides: 'everyone' });
    expect(guessOn(plain.s)).toBe(false);
  });

  it('guessersNow and guessMates per Who plays; partSides is unchanged in a race', () => {
    // The picker against everyone, the partner describing: the picker guesses alone.
    const e = setup({ sides: 'everyone', buzz: true });
    expect(guessersNow(e.s)).toEqual(['a']);
    expect(guessMates(e.s, 'a')).toEqual([]);
    // The picker describing: everyone else guesses.
    const p = setup({ sides: 'everyone', buzz: true, giver: 'picker' });
    expect(guessersNow(p.s)).toEqual(['b', 'c', 'd', 'e']);
    expect(guessMates(p.s, 'c')).toEqual(['b', 'd', 'e']);
    expect(guessMates(p.s, 'a')).toEqual([]);
    // A race: both sides, the picker's first; mates are the guesser's own side.
    const r = setup({ sides: 'everyone', race: true });
    expect(guessersNow(r.s)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(guessMates(r.s, 'c')).toEqual(['b', 'd', 'e']);
    expect(guessMates(r.s, 'a')).toEqual([]);
    expect(partSides(r.s)).toEqual({ givers: ['b', 'c', 'd', 'e'], guessers: ['a'] });
  });
});

describe('each for themselves with partners picked', () => {
  it('reads "Ann vs each of Bob, Cat", and scores the one marked as getting it alone', () => {
    const t = setup({ sides: 'pick', sideCount: 2, rivals: true, giver: 'picker', got: { giver: 50, guesser: 100 }, points: 'custom' });
    setSide(t.session, t.s, 'b', 'partner');
    setSide(t.session, t.s, 'c', 'partner');
    expect(sidesText(t.session, t.s)).toBe('Ann vs each of Bob, Cat');
    t.s.stage = 'live';
    judgePartner(t.session, t.g, true, 400, undefined, 'c');
    const marks = clueMarks(t.session, t.s.clue, t.s.at ?? 0);
    expect(marks.c).toMatchObject({ right: true, delta: 400 });
    expect(marks.b).toMatchObject({ right: false, delta: 0 });
    expect(marks.a).toMatchObject({ delta: 200 });
    expect(marks.d).toBeUndefined();
  });
});
