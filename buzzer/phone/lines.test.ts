import { describe, expect, it } from 'vitest';
import {
  notInLines,
  autoSentLine,
  clockLine,
  clockUp,
  endedNotice,
  hadGoLine,
  hostAwayLine,
  inLine,
  money,
  ordinal,
  passButton,
  passedLines,
  passedWho,
  rankLine,
  sheetRowText,
  sheetGist,
  standing,
  sheetSummary,
  holderMark,
  verdictClass,
  verdictLine as line,
  waitingLine,
  resultKey,
  ddResultLine,
  notInLine,
  placeLines,
} from './lines';

describe('money', () => {
  it('puts $ or an emoji in front, a word after, and a minus sign before', () => {
    expect(money(1200, '$')).toBe('$1,200');
    // (The minus kept on the amount's line by a word joiner.)
    expect(money(-2000, '$')).toBe('−\u2060$2,000');
    expect(money(300, 'pts')).toBe('300 pts');
    expect(money(0, '')).toBe('0');
  });
});

describe('hostAwayLine: the note while the host is gone', () => {
  it('says it dropped for the first minute, without promising they’ll be back', () => {
    for (const ms of [0, 5_000, 59_999]) expect(hostAwayLine(ms)).toBe('The host’s connection dropped: waiting for them…');
  });

  it('then how long, in whole minutes (hours past one), and that the player is still in', () => {
    expect(hostAwayLine(60_000)).toBe('The host has been away 1 min. You’re still in: this page picks up by itself when they’re back.');
    expect(hostAwayLine(2 * 60_000 + 59_000)).toContain('away 2 min.');
    expect(hostAwayLine(60 * 60_000)).toContain('away 1 h.');
    expect(hostAwayLine(125 * 60_000)).toContain('away 2 h 5 min.');
  });

  it('on the names screen the same, without "still in" (the phone plays as nobody yet)', () => {
    expect(hostAwayLine(5_000, false)).toBe('The host’s connection dropped: waiting for them…');
    expect(hostAwayLine(3 * 60_000, false)).toBe('The host has been away 3 min. This page picks up by itself when they’re back.');
  });
});

describe('verdictLine: the Final’s verdict on a phone', () => {
  it('right with the points won, wrong with the points lost, no amount for none', () => {
    // (The sign kept on the amount's line by a word joiner.)
    const verdictLine = (v: { right: boolean; delta: number }, sym: string) => line(v, sym).replace(/\u2060/g, '');
    expect(line({ right: false, delta: -2000 }, '$')).toBe('✘ Wrong −\u2060$2,000');
    expect(verdictLine({ right: true, delta: 1200 }, '$')).toBe('✔ Right! +$1,200');
    expect(verdictLine({ right: false, delta: -2000 }, '$')).toBe('✘ Wrong −$2,000');
    expect(verdictLine({ right: true, delta: 0 }, '$')).toBe('✔ Right!');
    expect(verdictLine({ right: false, delta: 0 }, 'pts')).toBe('✘ Wrong');
    expect(verdictLine({ right: true, delta: 50 }, 'pts')).toBe('✔ Right! +50 pts');
    // The tiebreaker's winner, in gold; a tied player marked wrong there reads as any miss.
    expect(line({ kind: 'tiebreak', right: true, delta: 0 }, '$')).toBe('🏆 You won the tiebreaker!');
    expect(line({ kind: 'tiebreak', right: true, delta: 0 }, '$', true)).toBe('🏆 Your team won the tiebreaker!');
    expect(verdictClass({ kind: 'tiebreak', right: true, delta: 0 })).toBe('won');
    expect(line({ kind: 'tiebreak', right: false, delta: 0 }, '$')).toBe('✘ Wrong');
  });

  it('a 🏅 place, its medal for the first three, and what changed on the plate in the same step', () => {
    const say = (v: Parameters<typeof line>[0], sym = '$') => line(v, sym).replace(/⁠/g, '');
    expect(say({ place: 2, delta: 3 })).toBe('🥈 2nd place · +$3');
    expect(say({ place: 1, delta: 5 }, 'pts')).toBe('🥇 1st place · +5 pts');
    expect(say({ place: 4, delta: 0 })).toBe('4th place');
    expect(say({ right: true, delta: 200, extra: ['🎟 +1'] })).toBe('✔ Right! +$200 · 🎟 +1');
    expect(say({ place: 3, delta: 1, extra: ['🎟 +1', 'Mario +1'] })).toBe('🥉 3rd place · +$1 · 🎟 +1 · Mario +1');
    expect(verdictClass({ right: true, delta: 0 })).toBe('right');
    expect(verdictClass({ right: false, delta: -200 })).toBe('wrong');
    expect(verdictClass({ place: 1, delta: 5 })).toBe('won');
    expect(verdictClass({ place: 2, delta: 3 })).toBe('right');
    expect(verdictClass({ place: 5, delta: 0 })).toBe('off');
  });
});

describe('a seat’s result on its phone (PhoneView.result), every kind of ruling', () => {
  const say = (v: Parameters<typeof line>[0], sym = '$') => line(v, sym).replace(/⁠/g, '');

  it('a partner clue’s part: how the pair did, with its own share', () => {
    expect(say({ kind: 'partner', right: true, delta: 200 })).toBe('✔ Got it! +$200');
    expect(say({ kind: 'partner', right: false, delta: -200 })).toBe('✘ Missed −$200');
    expect(say({ kind: 'partner', right: true, delta: 0, extra: ['🎟 +1'] })).toBe('✔ Got it! · 🎟 +1');
    expect(verdictClass({ kind: 'partner', right: false, delta: 0 })).toBe('wrong');
    // (Every other kind as a verdict: a Daily Double, ✍, the Final, buzz-in.)
    for (const kind of ['dd', 'typed', 'final', 'buzz']) expect(say({ kind, right: true, delta: 1000, extra: ['🎟 +1'] })).toBe('✔ Right! +$1,000 · 🎟 +1');
    expect(say({ kind: 'place', place: 2, delta: 3 })).toBe('🥈 2nd place · +$3');
  });

  it('the nudge goes by which ruling and how it went, never by what changed on the plate', () => {
    const r = { kind: 'dd', key: 'b1', right: true, delta: 1000 };
    expect(resultKey(r)).toBe(resultKey({ ...r, extra: ['🎟 +1'] }));
    expect(resultKey(r)).not.toBe(resultKey({ ...r, key: 'b2' }));
    expect(resultKey(r)).not.toBe(resultKey({ ...r, right: false, delta: -1000 }));
    expect(resultKey({ kind: 'place', key: 'r1', delta: 3, place: 2 })).not.toBe(resultKey({ kind: 'place', key: 'r1', delta: 3, place: 1 }));
    expect(resultKey(null)).toBe('');
  });

  it('the small lines: a judged Daily Double, a seat not in this one', () => {
    expect(ddResultLine(false)).toBe('Your Daily Double');
    expect(ddResultLine(true)).toBe('Your team’s Daily Double');
    expect(notInLine(false)).toBe('You’re not in this one');
    expect(notInLine(true)).toBe('Your team isn’t in this one');
  });

  it('where a seat came at the end, among how many', () => {
    expect(placeLines({ place: 2, of: 6 }, false, '$700')).toEqual({ big: 'You came 2nd of 6', small: 'with $700' });
    expect(placeLines({ place: 1, of: 3 }, true, '$900')).toEqual({ big: 'Your team came 1st of 3', small: 'with $900 🎉' });
    expect(placeLines({ place: 1, tied: true, of: 3 }, false, '$900').big).toBe('You tied for 1st of 3');
    // (A room from before says no `of`.)
    expect(placeLines({ place: 2 }, false, '$700').big).toBe('You came 2nd');
  });
});

describe('standing: where a seat stands, on the line under its name', () => {
  it('its place among how many, a tie said', () => {
    expect(standing({ place: 2, of: 6 })).toBe('2nd of 6');
    expect(standing({ place: 1, of: 3, tied: true })).toBe('tied for 1st of 3');
  });
});

describe('the buzz queue', () => {
  it('says "in line", so a place in the queue never reads as a place in the game', () => {
    expect(inLine(2, false)).toBe('You’re 2nd in line');
    expect(inLine(3, true)).toBe('Your team is 3rd in line');
  });
});

describe('passing on a clue', () => {
  it('the button passes, then takes the pass back; teams say so', () => {
    expect(passButton({}, false)).toBe('Pass: I won’t buzz on this one');
    expect(passButton({}, true)).toBe('Pass: our team won’t buzz on this one');
    expect(passButton({ passed: true }, false)).toBe('Take back my pass');
    expect(passButton({ passed: true, by: 'Ann', byYou: false }, true)).toBe('Take back the pass');
  });

  it('the buzzer says who passed, then who is answering or how to buzz after all', () => {
    expect(passedLines({ passed: true }, false, null)).toEqual({ big: 'You passed', small: 'Take the pass back to buzz' });
    expect(passedLines({ passed: true }, false, 'Bob is answering')).toEqual({ big: 'You passed', small: 'Bob is answering' });
    expect(passedLines({ passed: true, by: 'Ann', byYou: true }, true, null).big).toBe('Your team passed');
    expect(passedLines({ passed: true, by: 'Ann', byYou: false }, true, null).big).toBe('Ann passed for your team');
    // (A team passed without a name from an older room: plain.)
    expect(passedLines({ passed: true }, true, null).big).toBe('Your team passed');
  });

  it('everyone passed: says so (and that the pass can still be taken back), never what comes next', () => {
    expect(passedLines({ passed: true, all: true, can: true }, false, null)).toEqual({
      big: 'You passed',
      small: 'Everyone passed · take the pass back to buzz',
    });
    expect(passedLines({ passed: true, all: true }, false, null).small).toBe('Everyone passed');
    expect(passedLines({ passed: true, all: true, can: true }, true, null).big).toBe('Your team passed');
    for (const all of [true, false]) expect(passedLines({ passed: true, all, can: true }, false, null).small).not.toMatch(/answer|next|reveal/i);
  });

  it('a final pass: the button says so before the tap, and the small line once passed', () => {
    expect(passButton({ final: true, can: true }, false)).toBe('Pass (final): I’m out of this one');
    expect(passButton({ final: true, can: true }, true)).toBe('Pass (final): our team is out');
    expect(passedLines({ passed: true, final: true }, false, null)).toEqual({ big: 'You passed', small: 'A pass is final: you’re out of this one' });
    expect(passedLines({ passed: true, final: true }, true, null).small).toBe('A pass is final: your team is out of this one');
    // (Answering, or everyone passed: as ever.)
    expect(passedLines({ passed: true, final: true }, false, 'Bob is answering').small).toBe('Bob is answering');
    expect(passedLines({ passed: true, final: true, all: true }, false, null).small).toBe('Everyone passed');
  });

  it('who passed: the count first, this seat first, the rest the room named, then how many it didn’t', () => {
    expect(passedWho({}, false)).toBe('');
    expect(passedWho({ n: 0, who: [], of: 3 }, false)).toBe('');
    expect(passedWho({ passed: true, n: 3, of: 8, who: ['Bob', 'Cat'] }, false)).toBe('Passed 3 of 8: you, Bob, Cat');
    expect(passedWho({ n: 1, of: 3, who: ['Ann'] }, false)).toBe('Passed 1 of 3: Ann');
    expect(passedWho({ passed: true, n: 2, of: 4, who: ['Red (Zoe)'] }, true)).toBe('Passed 2 of 4: your team, Red (Zoe)');
    expect(passedWho({ n: 2, who: ['Ann', 'Bob'] }, false)).toBe('Passed 2: Ann, Bob');
    expect(passedWho({ passed: true, n: 30, of: 40, who: Array.from({ length: 24 }, (_, i) => `P${i}`) }, false)).toMatch(
      /^Passed 30 of 40: you, P0, .*, P23 \+5$/,
    );
  });

  it('a seat that had its go hears that everyone else passed', () => {
    expect(hadGoLine(false, false, false)).toBe('You’ve had your go on this one');
    expect(hadGoLine(false, false, true)).toBe('You’ve had your go on this one · everyone else passed');
    expect(hadGoLine(true, false, true)).toBe('Your team already answered this one · everyone else passed');
    expect(hadGoLine(true, true, false)).toBe('You were on another team for this one');
  });
});

describe('clockLine: the host’s countdown over an answer or wager box', () => {
  it('counts down in whole seconds from when it ends on the room’s clock, amber at 5 s', () => {
    expect(clockLine({ endsAt: 20_000 }, 8_000, 'answer')).toEqual({ text: '⏱️ 12 s left', soon: false, up: false });
    expect(clockLine({ endsAt: 20_000 }, 15_200, 'answer')).toEqual({ text: '⏱️ 5 s left', soon: true, up: false });
    expect(clockLine({ endsAt: 20_000 }, 19_999, 'answer').text).toBe('⏱️ 1 s left');
    expect(clockLine({ endsAt: 200_000 }, 110_000, 'answer').text).toBe('⏱️ 1:30 left');
  });

  it('paused: the time it has left, and says so', () => {
    expect(clockLine({ left: 12_000 }, 999_999, 'answer')).toEqual({ text: '⏱️ 12 s left · paused', soon: false, up: false });
  });

  it('at 0: time’s up, and the host may still take a late one (nothing locks)', () => {
    expect(clockLine({ endsAt: 20_000 }, 20_000, 'answer')).toEqual({ text: 'Time’s up: the host may still take a late answer', soon: false, up: true });
    expect(clockLine({ left: 0 }, 0, 'wager').text).toBe('Time’s up: the host may still take a late wager');
  });
});

describe('words typed and not sent, sent by the phone itself (clockUp, autoSentLine)', () => {
  it('time is up at 0 while it runs, and paused or ended with none left; not without a clock', () => {
    expect(clockUp({ endsAt: 5000 }, 4999)).toBe(false);
    expect(clockUp({ endsAt: 5000 }, 5000)).toBe(true);
    expect(clockUp({ left: 1200 }, 99_999)).toBe(false);
    expect(clockUp({ left: 0 }, 0)).toBe(true);
    expect(clockUp(null, 0)).toBe(false);
    expect(clockUp(undefined, 0)).toBe(false);
  });

  it('says when they went, and that they may be unfinished: "time ran out" only when it did', () => {
    // (⏱️ as the host's row has it.)
    expect(autoSentLine('time')).toBe('⏱️ Sent when time ran out, unfinished');
    expect(autoSentLine('lock')).toBe('⏱️ Sent as answers locked, unfinished');
    // A teammate's phone, named the same way everywhere, and inside a sentence.
    expect(autoSentLine('time', { by: 'Ann’s phone' })).toBe('⏱️ Sent when time ran out, from Ann’s phone, unfinished');
    expect(autoSentLine('lock', { by: 'your phone', lower: true })).toBe('⏱️ sent as answers locked, from your phone, unfinished');
    // (Short where the locked line has less room, its words still showing in its 3 lines: or whose they are in its place.)
    expect(autoSentLine('time', { short: true })).toBe('⏱️ Sent, unfinished');
    expect(autoSentLine('lock', { short: true })).toBe('⏱️ Sent, unfinished');
    expect(autoSentLine('lock', { short: 'Your team’s' })).toBe('⏱️ Your team’s, unfinished');
  });
});

describe('rankLine: where a seat stands, over the wager box', () => {
  it('its place among them, and how far behind the leader (1st: ahead of the next)', () => {
    expect(rankLine({ place: 2, of: 6, gap: 400 }, '$')).toBe('2nd of 6 · $400 behind');
    expect(rankLine({ place: 1, of: 3, gap: 1200 }, '$')).toBe('1st of 3 · $1,200 ahead');
    expect(rankLine({ place: 3, of: 3, gap: 50, tied: true }, 'pts')).toBe('Tied for 3rd of 3 · 50 pts behind');
    expect(rankLine({ place: 1, of: 4, gap: 0, tied: true }, '$')).toBe('Tied for 1st of 4');
  });

  it('ordinal: 1st, 2nd, 3rd, 4th, 11th to 13th, 21st, 112th', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 112].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '112th']);
  });
});

describe('waitingLine: whom the Final’s wagers wait on', () => {
  it('names the others still missing once yours is in, and tells the last one missing it’s theirs', () => {
    expect(waitingLine({ waiting: ['Cat'] }, false)).toBe('Waiting on Cat…');
    expect(waitingLine({ waiting: ['Bob', 'Cat'] }, false)).toBe('Waiting on Bob & Cat…');
    expect(waitingLine({ waiting: ['Al', 'Bob', 'Cat'] }, true)).toBe('Waiting on Al, Bob & Cat…');
    expect(waitingLine({ last: true }, false)).toBe('Everyone’s waiting on your wager.');
    expect(waitingLine({ last: true }, true)).toBe('Everyone’s waiting on your team’s wager.');
    expect(waitingLine({}, false)).toBe('');
  });
});

describe('endedNotice: what a phone says when its room ends', () => {
  it('the game’s end on screen: where you came stays up', () => {
    expect(endedNotice({ place: { big: 'You came 1st', small: 'with $700 🎉' }, over: true, gameSeen: true })).toEqual({
      title: 'You came 1st with $700 🎉',
      text: 'Thanks for playing!',
    });
    expect(endedNotice({ place: null, over: true, gameSeen: true })).toEqual({ title: 'The game is over', text: 'Thanks for playing!' });
  });
  it('mid-game (the game seen going, not its end): the room closed, with a box for the new code', () => {
    expect(endedNotice({ place: null, over: false, gameSeen: true })).toEqual({
      title: 'The room closed mid-game',
      text: 'If the game is still on, type the new code from the stream here.',
      code: true,
    });
  });
  it('before the game started: the host closed the room, ask for the new code', () => {
    expect(endedNotice({ place: null, over: false, gameSeen: false })).toEqual({
      title: 'The host closed this room',
      text: 'If the game is still on, ask for the new code.',
    });
  });
});

describe('sheetRowText and sheetSummary: a seat’s own tokens and stats', () => {
  const tickets = { kind: 'token', name: 'Tickets', value: '3', symbol: '🎟', qty: 3 } as const;
  const hp = { kind: 'token', name: 'HP', value: '7 / 10', symbol: '❤️', qty: 7 } as const;
  const gold = { kind: 'token', name: 'Gold', value: '12', qty: 12 } as const;
  const mario = { kind: 'token', name: 'Mario', value: '', symbol: '🍄', qty: 1 } as const;
  const helmet = { kind: 'token', name: 'Helmet', value: '3', symbol: '⛑', qty: 3, worn: 1 } as const;
  const potion = { kind: 'token', name: 'Potion', value: '2', symbol: '🧪', qty: 2, thing: true } as const;
  const owed = { kind: 'token', name: 'Debt', value: '−2' } as const;
  const bard = { kind: 'stat', name: 'Class', value: 'Bard' } as const;
  const pot = { kind: 'token', name: 'Pot', value: '500', symbol: '🏦', qty: 500, group: 'game' } as const;

  it('says a row in full: a count, a bar, one of a kind, a thing worn or held, a count below 0, a stat', () => {
    expect(sheetRowText(tickets)).toBe('🎟 Tickets 3');
    expect(sheetRowText(hp)).toBe('❤️ HP 7 / 10');
    expect(sheetRowText(gold)).toBe('Gold 12');
    expect(sheetRowText(mario)).toBe('🍄 Mario');
    expect(sheetRowText({ ...mario, worn: 1 })).toBe('🍄 Mario (worn)');
    expect(sheetRowText(helmet)).toBe('⛑ Helmet ×3 (1 worn)');
    expect(sheetRowText({ ...helmet, value: '1', qty: 1 })).toBe('⛑ Helmet (worn)');
    expect(sheetRowText(potion)).toBe('🧪 Potion ×2');
    expect(sheetRowText({ ...potion, value: '1', qty: 1 })).toBe('🧪 Potion');
    expect(sheetRowText(owed)).toBe('Debt −2');
    expect(sheetRowText(bard)).toBe('Class: Bard');
    expect(sheetRowText(pot)).toBe('🏦 Pot 500');
  });

  it('sums up the seat’s own tokens in one line: an emoji for a count’s name, the game’s and the stats left out', () => {
    expect(sheetSummary([tickets, hp, gold, mario, helmet, owed, bard, pot])).toBe('🎟 3 · ❤️ 7 / 10 · Gold 12 · 🍄 Mario · ⛑ Helmet ×3 · Debt −2');
    expect(sheetSummary([{ ...helmet, value: '1', qty: 1 }])).toBe('⛑ Helmet');
    expect(sheetSummary([potion, { ...potion, name: 'Key', symbol: '🗝', value: '1', qty: 1 }])).toBe('🧪 Potion ×2 · 🗝 Key');
    // (Only stats, or only the game's: nothing to sum up, the list has them.)
    expect(sheetSummary([bard, pot])).toBe('');
    expect(sheetSummary([])).toBe('');
  });

  it('keeps a 🔒 holder-only token off the line (a neighbour can read it), not even counted; the list marks it', () => {
    const wolf = { kind: 'token', name: 'Werewolf', value: '', symbol: '🐺', qty: 1, holder: true } as const;
    const vial = { kind: 'token', name: 'Vial', value: '2', symbol: '🧪', qty: 2, thing: true, holder: true } as const;
    const role = { kind: 'stat', name: 'Role', value: 'Seer', holder: true } as const;
    expect(sheetSummary([tickets, wolf, bard, role, pot])).toBe('🎟 3');
    // (A quiet gift of another 🔒 one changes nothing on the line; one held alone reads as holding nothing.)
    expect(sheetSummary([tickets, wolf, vial])).toBe(sheetSummary([tickets]));
    expect(sheetSummary([wolf])).toBe(sheetSummary([]));
    expect(sheetSummary([wolf, vial])).toBe('');
    // (A holder-only stat isn't on the line anyway.)
    expect(sheetSummary([tickets, role])).toBe('🎟 3');
    // In the list it's whole, with its mark beside it.
    expect(sheetRowText(wolf)).toBe('🐺 Werewolf');
    expect(holderMark(false)).toBe('🔒 only you');
    expect(holderMark(true)).toBe('🔒 only your team');
  });

  it('with no token of their own to sum up, the line says what Your sheet holds, from rows everyone may see', () => {
    expect(sheetGist([bard])).toBe('Stats');
    expect(sheetGist([pot])).toBe('The game’s tokens');
    expect(sheetGist([bard, pot])).toBe('Stats · The game’s tokens');
    expect(sheetGist([])).toBe('');
    // A seat whose only rows are 🔒 ones reads as one with none: the line hides, never beside the link empty.
    const wolf = { kind: 'token', name: 'Werewolf', value: '', symbol: '🐺', qty: 1, holder: true } as const;
    const role = { kind: 'stat', name: 'Role', value: 'Seer', holder: true } as const;
    expect(sheetGist([wolf, role])).toBe(sheetGist([]));
    expect(sheetGist([role, pot])).toBe(sheetGist([pot]));
  });
});

describe('notInLines', () => {
  it('a seat’s own line, greyed, with its small line or “You’re not in this one”', () => {
    expect(notInLines('🗣️ You’re describing!', 'Ann buzzes in to guess', false)).toEqual({ big: '🗣️ You’re describing!', small: 'Ann buzzes in to guess' });
    expect(notInLines('🗣️ You’re describing!', undefined, false)).toEqual({ big: '🗣️ You’re describing!', small: 'You’re not in this one' });
  });
  it('none: the page’s own words', () => {
    expect(notInLines(null, 'x', false)).toBeNull();
    expect(notInLines('', undefined, true)).toBeNull();
  });
  it('teams', () => {
    expect(notInLines('🗣️ Your team is describing!', undefined, true)).toEqual({ big: '🗣️ Your team is describing!', small: 'Your team isn’t in this one' });
  });
});
