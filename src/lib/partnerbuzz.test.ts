// 🤝 A partner clue whose guessers buzz in (docs/SEVEN-CHANGES-SPEC.md 3.7–3.9): who may buzz (partnerBuzz), 0 keeping
// the others out (buzzResetOut), Pass offered to the guessers, each guesser's own verdict, no typed guesses, and the
// phones' lines with the buzzers out.
import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import { clueState } from './toolset';
import { setSlideText, type BoardRound, type PartnerRules } from './model';
import { setPartner, setPartnerGame } from './partner';
import { buzzKey, judgePartner, newSession, openClue, partnerBuzz, partnerSteal, undo, wrongGuess } from './session';
import { buzzArm, buzzMissed, buzzReset, buzzResetOut, buzzTake, buzzVerdicts, newBuzz, partnerAnswerAsk, passAsk, phoneStatus } from './buzz';

const REF = { round: 0, cat: 0, row: 1 };

/** Ann (a), Bob (b), Cat (c), Dan (d), Ann picking Movies $400, a partner clue with `more`, everyone on a side. */
function play(more: Partial<PartnerRules>, stage: 'pick' | 'distribute' | 'live' = 'live') {
  const g = jeopardyGame();
  g.players = ['Ann', 'Bob', 'Cat', 'Dan'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#e6194b', '#3cb44b', '#4363d8', '#f58231'][i] }));
  const r = g.rounds[0] as BoardRound;
  r.categories[0].title = 'Movies';
  const clue = r.categories[0].clues[1];
  clue.type = 'partner';
  setPartnerGame(clue, 'describe');
  Object.assign(clue.partner!, more);
  setSlideText(clue.answerSlide, 'Shrek');
  const session = newSession(g);
  session.currentPickerId = 'a';
  openClue(session, REF, g);
  const s = session.partner!;
  s.stage = stage;
  return { g, clue, session, s };
}
/** (b) Ann describes, the others each for themselves, buzzing in. */
const b = (stage?: 'pick' | 'distribute' | 'live') => play({ sides: 'everyone', rivals: true, giver: 'picker', buzz: true }, stage);
/** (c) Bob, Cat and Dan describe, Ann guesses alone and buzzes in. */
const c = (more: Partial<PartnerRules> = {}) => play({ sides: 'everyone', giver: 'partner', buzz: true, ...more });
/** A race, Ann against Bob, Cat and Dan. */
const race = () => play({ sides: 'everyone', race: true, giver: 'partner', wrong: 50 });

describe('partnerBuzz', () => {
  it('each for themselves, Ann describing: Bob, Cat and Dan buzz, Ann is out; from the question on', () => {
    expect(partnerBuzz(b('pick').session)).toBeNull();
    expect(partnerBuzz(b('distribute').session)).toEqual({ can: ['b', 'c', 'd'], wrong: [], out: ['a'], live: false });
    expect(partnerBuzz(b().session)).toEqual({ can: ['b', 'c', 'd'], wrong: [], out: ['a'], live: true });
  });

  it('a wrong guess moves the guesser to `wrong`; judged, it is null', () => {
    const t = b();
    wrongGuess(t.session, t.g, 'c', 400);
    expect(partnerBuzz(t.session)).toEqual({ can: ['b', 'd'], wrong: ['c'], out: ['a'], live: true });
    judgePartner(t.session, t.g, true, 400, undefined, 'b');
    expect(partnerBuzz(t.session)).toBeNull();
  });

  it('the buzzers’ saved key names who guesses, so a reload (or an Undo of ▦ Done) finds them as they were', () => {
    const t = b();
    expect(buzzKey(t.session)).toBe('0.0.1#guess:b,c,d');
    // (A mark doesn't change it: whoever missed still guesses, locked out.)
    wrongGuess(t.session, t.g, 'c', 400);
    expect(buzzKey(t.session)).toBe('0.0.1#guess:b,c,d');
    t.session.remote = { buzz: { ...newBuzz(), phase: 'answering', answering: 'b', clue: '0.0.1#guess:b,c,d', floor: 0 } } as never;
    expect(clueState(t.session, t.g)?.buzz?.answering).toBe('b');
    // Judged: the plain clue key again.
    judgePartner(t.session, t.g, true, 400, undefined, 'b');
    expect(buzzKey(t.session)).toBe('0.0.1');
    expect(buzzKey(play({ sides: 'everyone' }).session)).toBe('0.0.1');
  });

  it('the one guesser: Ann alone; a race: everyone', () => {
    expect(partnerBuzz(c().session)).toMatchObject({ can: ['a'], out: ['b', 'c', 'd'] });
    expect(partnerBuzz(race().session)).toMatchObject({ can: ['a', 'b', 'c', 'd'], out: [] });
  });

  it('null with a team’s own describer: the room locks out by seat, so that play is marked by hand', () => {
    const t = play({ giver: 'partner', buzz: true });
    setPartner(t.session, t.s, 'b', 'host');
    expect(partnerBuzz(t.session)).toMatchObject({ can: ['a'], out: ['b', 'c', 'd'] });
    // (Teams: the picker's own team plays it, one of them describing to the rest.)
    t.s.partnerId = 'a';
    t.s.member = { id: 'm1', name: 'Mia' };
    expect(partnerBuzz(t.session)).toBeNull();
  });

  it('null while a steal is open', () => {
    const t = play({ giver: 'partner', buzz: true, steal: true });
    setPartner(t.session, t.s, 'b', 'host');
    expect(partnerBuzz(t.session)).not.toBeNull();
    judgePartner(t.session, t.g, false, 400);
    expect(partnerSteal(t.session)).not.toBeNull();
    expect(partnerBuzz(t.session)).toBeNull();
  });

  it('after an Undo: a wrong guess taken back, then a verdict taken back, the guessers can buzz again', () => {
    const t = b();
    wrongGuess(t.session, t.g, 'c', 400);
    undo(t.session);
    expect(partnerBuzz(t.session)).toEqual({ can: ['b', 'c', 'd'], wrong: [], out: ['a'], live: true });
    wrongGuess(t.session, t.g, 'c', 400);
    judgePartner(t.session, t.g, true, 400, undefined, 'b');
    expect(partnerBuzz(t.session)).toBeNull();
    undo(t.session);
    expect(partnerBuzz(t.session)).toEqual({ can: ['b', 'd'], wrong: ['c'], out: ['a'], live: true });
  });

  it('null on a clue whose guessers don’t buzz', () => {
    expect(partnerBuzz(play({ sides: 'everyone', giver: 'partner' }).session)).toBeNull();
  });
});

describe('the others kept out', () => {
  it('`out` stays locked out through buzzArm and buzzMissed', () => {
    const { out, can } = partnerBuzz(b().session)!;
    const start = { ...newBuzz(1), lockedOut: [...out] };
    const armed = buzzArm(start, [...can, ...out]);
    expect(armed).toMatchObject({ phase: 'armed', lockedOut: ['a'] });
    const missed = buzzMissed(buzzTake(armed, 'c')!, 'c', [...can, ...out]);
    expect(missed.lockedOut).toEqual(['a', 'c']);
    expect(buzzArm(missed, [...can, ...out]).lockedOut).toEqual(['a', 'c']);
  });
});

describe('buzzResetOut', () => {
  it('a reset that keeps the others out, with a new round of passes', () => {
    const before = { ...newBuzz(3), lockedOut: ['a', 'c'] };
    expect(buzzResetOut(before, ['a'], 50)).toEqual({ ...buzzReset(before, 50), lockedOut: ['a'] });
  });
});

describe('Pass, verdicts and typed guesses on a clue that buzzes', () => {
  it('Pass is offered while the guessers buzz, and not on a clue that doesn’t', () => {
    const armed = { ...newBuzz(1), phase: 'armed' as const };
    const t = b();
    expect(passAsk(t.g, t.session, armed)).not.toBeNull();
    const no = play({ sides: 'everyone', giver: 'partner' });
    expect(passAsk(no.g, no.session, armed)).toBeNull();
  });

  it('no Pass on a clue everyone must play', () => {
    const armed = { ...newBuzz(1), phase: 'armed' as const };
    const t = b();
    t.clue.mustPlay = true;
    expect(partnerBuzz(t.session)).not.toBeNull();
    expect(passAsk(t.g, t.session, armed)).toBeNull();
  });

  it('each guesser’s own verdict', () => {
    const t = c({ wrong: 50 });
    wrongGuess(t.session, t.g, 'a', 400);
    expect(buzzVerdicts(t.g, t.session)).toEqual({ a: { right: false, delta: -200 } });
  });

  it('no ✍ box, whatever typeGuess says', () => {
    const t = c({ typeGuess: true });
    expect(partnerAnswerAsk(t.g, t.session)).toBeNull();
  });
});

describe('the phones’ lines with the buzzers out', () => {
  it('the one guesser, the describers, no off', () => {
    const t = c();
    const st = phoneStatus(t.g, t.session, false, { cards: true });
    expect(st).toMatchObject({
      seats: ['a'],
      seatsText: '🎯 You’re guessing!',
      seatsSub: 'everyone else is describing: buzz when you know it',
      sub: 'You’re not in this one',
      also: { seats: ['b', 'c', 'd'], sub: 'Ann buzzes in to guess' },
    });
    expect(st?.off).toBeUndefined();
  });

  it('lose together says so on the guessers’ small line', () => {
    const t = race();
    t.clue.partner!.together = true;
    expect(phoneStatus(t.g, t.session, false, { cards: true })).toMatchObject({
      seats: ['a', 'b', 'c', 'd'],
      seatsText: '⚔ Race! First right answer wins',
      seatsSub: 'Ann vs everyone else: buzz when you know it · a wrong guess costs you all',
    });
  });

  it('each for themselves, Ann describing: the racers race, Ann her own line', () => {
    const st = phoneStatus(b().g, b().session, false, { cards: true });
    expect(st).toMatchObject({ seats: ['b', 'c', 'd'], seatsText: '🎯 Race to guess! First right answer scores', also: { seats: ['a'] } });
  });

  it('a room without cards: the same big lines, no small ones, no off', () => {
    const st = phoneStatus(c().g, c().session);
    expect(st).toMatchObject({ seats: ['a'], seatsText: '🎯 You’re guessing!', also: { seats: ['b', 'c', 'd'] } });
    expect(st?.off).toBeUndefined();
    expect(st?.seatsSub).toBeUndefined();
    expect(st?.also?.sub).toBeUndefined();
  });

  it('PARTNER UP! says the guessers buzz in, or a race', () => {
    expect(phoneStatus(c().g, play({ sides: 'everyone', giver: 'partner', buzz: true }, 'pick').session, false, { cards: true })?.sub).toBe(
      'Partner clue: the guessers buzz in',
    );
    expect(phoneStatus(race().g, play({ sides: 'everyone', race: true, giver: 'partner' }, 'pick').session, false, { cards: true })?.sub).toBe(
      'A race: everyone buzzes in',
    );
  });
});
