import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import { newLive, overlayDoneAt } from './live';
import { PLAYER_WHEEL, scoreCardAction, type BoardRound, type Game, type ScoreAction } from './model';

const board = (g: Game, i: number = 0) => g.rounds[i] as BoardRound;
import {
  addWheel,
  applyScoreCard,
  cardDeltas,
  draftDeltas,
  draftPick,
  editWheel,
  openCategories,
  openCategoryWheel,
  openDice,
  openPartnerWheel,
  openPlayerWheel,
  openQuickWheel,
  quickDice,
  removeWheel,
  openWheel,
  pickedFor,
  resetWheelEdits,
  rollDice,
  scoreCards,
  scoreCardsLeft,
  scoreDraft,
  spinFor,
  spinningRolls,
  spinSegments,
  spinWheel,
  startRollOff,
  toggleScoreboard,
  leaveRoundTools,
  wheelEdited,
  wheelPool,
  wheelSpentUp,
} from './overlay';
import { newWheel, parseQuickWheel } from './tools';
import { newSession } from './session';
import { validate } from './validate';

function withPlayers() {
  const game = jeopardyGame();
  game.players = [
    { id: 'a', name: 'Ann', color: '#ff0000' },
    { id: 'b', name: 'Bob', color: '#00ff00' },
    { id: 'c', name: 'Cat', color: '#0000ff' },
  ];
  return { game, session: newSession(game), live: newLive() };
}

describe('Pick a player wheel', () => {
  it('has a slice per player, in their colors', () => {
    const { session, live } = withPlayers();
    openPlayerWheel(live, session);
    const o = live.overlay!;
    expect(o.kind === 'wheel' && o.players).toBe(true);
    if (o.kind !== 'wheel') return;
    expect(o.segments.map((s) => [s.id, s.label, s.color])).toEqual([
      ['a', 'Ann', '#ff0000'],
      ['b', 'Bob', '#00ff00'],
      ['c', 'Cat', '#0000ff'],
    ]);
  });

  it('is "Pick a team" on screen and in the log when each player is a team, on its own or spun with another', () => {
    const { game, session, live } = withPlayers();
    openPlayerWheel(live, session, true);
    expect(live.overlay?.kind === 'wheel' && live.overlay.name).toBe('Pick a team');
    const w = newWheel('Dares');
    game.wheels.push(w);
    openWheel(live, session, w);
    addWheel(live, session, game, PLAYER_WHEEL, true);
    const o = live.overlay!;
    expect(o.kind === 'wheel' && o.extra?.map((x) => x.name)).toEqual(['Pick a team']);
    spinWheel(live, session, game);
    expect(session.rollLog?.map((r) => r.name)).toEqual(['Dares', 'Pick a team']);
  });

  it('a land-once wheel keeps its Spin again slice: it lands as often as it comes up', () => {
    const { game, session, live } = withPlayers();
    const w = newWheel('Dares', ['Sing', 'Dance', 'Spin again']);
    w.removeAfterLanding = true;
    game.wheels.push(w);
    openWheel(live, session, w);
    const again = w.segments[2].id;
    for (let i = 0; i < 30 && !wheelSpentUp(live.overlay as never, session, game); i++) spinWheel(live, session, game);
    expect(session.removedSegments![w.id].sort()).toEqual([w.segments[0].id, w.segments[1].id].sort());
    expect(session.removedSegments![w.id]).not.toContain(again);
  });

  it('lands on a current player (players changed after it opened) and logs who it was', () => {
    const { game, session, live } = withPlayers();
    openPlayerWheel(live, session);
    session.players = session.players.filter((p) => p.id !== 'a');
    session.players[0].name = 'Bobby';
    for (let i = 0; i < 20; i++) {
      spinWheel(live, session, game);
      const o = live.overlay!;
      if (o.kind !== 'wheel' || o.result === null) throw new Error('no result');
      const seg = o.segments[o.result];
      expect(['b', 'c']).toContain(seg.id);
      expect(o.tagged).toEqual([seg.id]);
      const log = session.rollLog!.at(-1)!;
      expect([log.name, log.result, log.playerIds]).toEqual(['Pick a player', seg.label, [seg.id]]);
    }
    expect(session.rollLog!.some((e) => e.result === 'Bobby')).toBe(true);
  });

  it('counts as a chosen wheel for a wheel tile', () => {
    const { game } = withPlayers();
    const clue = board(game, 0).categories[0].clues[0];
    clue.type = 'wheel';
    const warn = () => validate(game).some((m) => m.text.includes('wheel/dice tile'));
    expect(warn()).toBe(true);
    clue.wheelId = PLAYER_WHEEL;
    expect(warn()).toBe(false);
  });
});

describe('editing a wheel for one spin', () => {
  it('reads weights from quick wheel lines', () => {
    expect(parseQuickWheel('Sing a song\nPush-ups x3\n  Skip ×0.5 \n\nTop 10\nNope *0')).toEqual([
      { label: 'Sing a song', weight: 1 },
      { label: 'Push-ups', weight: 3 },
      { label: 'Skip', weight: 0.5 },
      { label: 'Top 10', weight: 1 },
    ]);
    // An x stuck to a word is part of it, not a weight.
    expect(parseQuickWheel('Open box 3\nXbox 360\nRelax 2')).toEqual([
      { label: 'Open box 3', weight: 1 },
      { label: 'Xbox 360', weight: 1 },
      { label: 'Relax 2', weight: 1 },
    ]);
  });

  it('leaves players out and changes chances, only for this run', () => {
    const { game, session, live } = withPlayers();
    openPlayerWheel(live, session);
    const o = live.overlay!;
    if (o.kind !== 'wheel') throw new Error('no wheel');
    const pool = wheelPool(o, session, game);
    pool[0].off = true; // Ann sits this one out
    pool[1].weight = 3;
    editWheel(o, pool, session, game);
    expect(o.segments.map((s) => [s.label, s.weight])).toEqual([
      ['Bob', 3],
      ['Cat', 1],
    ]);
    // A player who joins later gets a normal chance; Ann stays out.
    session.players.push({ id: 'd', name: 'Dee', color: '#ffffff', startScore: 0 });
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      spinWheel(live, session, game);
      seen.add(o.segments[o.result!].id);
    }
    expect(o.segments.map((s) => s.id)).toEqual(['b', 'c', 'd']);
    expect(seen.has('a')).toBe(false);
    // The edit box shows everyone, Ann switched off.
    expect(wheelPool(o, session, game).map((s) => [s.id, !!s.off])).toEqual([
      ['a', true],
      ['b', false],
      ['c', false],
      ['d', false],
    ]);
    resetWheelEdits(o, session, game);
    expect(o.pool).toBeUndefined();
    expect(o.segments.map((s) => s.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('never changes the saved wheel', () => {
    const { game, session, live } = withPlayers();
    const w = newWheel('Dares', ['A', 'B', 'C']);
    game.wheels.push(w);
    openWheel(live, session, w);
    const o = live.overlay!;
    if (o.kind !== 'wheel') throw new Error('no wheel');
    const pool = wheelPool(o, session, game);
    pool[2].off = true;
    pool[0].weight = 5;
    pool[1].label = 'B!';
    editWheel(o, pool, session, game);
    for (let i = 0; i < 20; i++) {
      spinWheel(live, session, game);
      expect(['A', 'B!']).toContain(o.segments[o.result!].label);
    }
    expect(w.segments.map((s) => [s.label, s.weight])).toEqual([
      ['A', 1],
      ['B', 1],
      ['C', 1],
    ]);
  });
});

describe('a wheel whose slices land once', () => {
  it("won't spin once every slice has landed (until they're restored), and names a blank slice in the log", () => {
    const { game, session, live } = withPlayers();
    const w = newWheel('Once', ['', 'B']);
    w.removeAfterLanding = true;
    game.wheels.push(w);
    openWheel(live, session, w);
    const o = live.overlay!;
    if (o.kind !== 'wheel') throw new Error('no wheel');
    spinWheel(live, session, game);
    spinWheel(live, session, game);
    expect(session.rollLog?.map((r) => r.result).sort()).toEqual(['B', 'Slice 1']);
    expect(wheelSpentUp(o, session, game)).toBe(true);
    spinWheel(live, session, game);
    expect(session.rollLog).toHaveLength(2);
    session.removedSegments![w.id] = [];
    expect(wheelSpentUp(o, session, game)).toBe(false);
    spinWheel(live, session, game);
    expect(session.rollLog).toHaveLength(3);
  });

  it('edited for the spin, keeps the slices that landed (off the wheel until Restore, and in an Overwrite)', () => {
    const { game, session, live } = withPlayers();
    const w = newWheel('Once', ['A', 'B', 'C', 'D']);
    w.removeAfterLanding = true;
    game.wheels.push(w);
    openWheel(live, session, w);
    const o = live.overlay!;
    if (o.kind !== 'wheel') throw new Error('no wheel');
    spinWheel(live, session, game);
    const landed = o.segments[o.result!].id;
    // The edit box lists it switched on (not "off": Restore would never bring it back, Overwrite would delete it)…
    const pool = wheelPool(o, session, game);
    expect(pool.map((s) => [s.id, !!s.off])).toEqual(w.segments.map((s) => [s.id, false]));
    pool[0].weight = 2;
    editWheel(o, pool, session, game);
    // …but the wheel on screen, and every spin, leave it out.
    expect(o.segments.map((s) => s.id)).toEqual(w.segments.map((s) => s.id).filter((id) => id !== landed));
    // Restored: it's back for the next spin.
    session.removedSegments![w.id] = [];
    expect(spinSegments(o, session, game).map((s) => s.id)).toEqual(w.segments.map((s) => s.id));
  });
});

describe('the scores over a tool', () => {
  it('S puts the scores over the wheel on screen, and S again brings that wheel back (its result too)', () => {
    const { game, session, live } = withPlayers();
    openPlayerWheel(live, session);
    spinWheel(live, session, game);
    const wheel = live.overlay!;
    toggleScoreboard(live);
    expect(live.overlay?.kind).toBe('scoreboard');
    toggleScoreboard(live);
    expect(live.overlay).toBe(wheel);
    // Nothing under them: they just go.
    live.overlay = null;
    toggleScoreboard(live);
    toggleScoreboard(live);
    expect(live.overlay).toBeNull();
  });

  it('another round: a wheel left up goes; the scores over one stay up, and closing them doesn’t bring it back', () => {
    const { session, live } = withPlayers();
    openPlayerWheel(live, session);
    leaveRoundTools(live);
    expect(live.overlay).toBeNull();
    openPlayerWheel(live, session);
    toggleScoreboard(live);
    leaveRoundTools(live);
    expect(live.overlay).toMatchObject({ kind: 'scoreboard', under: undefined });
    toggleScoreboard(live);
    expect(live.overlay).toBeNull();
  });
});

describe('several wheels at once', () => {
  it('spins every wheel together, each landing on its own slice, and logs each result', () => {
    const { game, session, live } = withPlayers();
    const good = newWheel('Good Wheel');
    const bad = newWheel('Bad Wheel');
    game.wheels = [good, bad];
    openWheel(live, session, good);
    addWheel(live, session, game, bad.id);
    addWheel(live, session, game, PLAYER_WHEEL);
    const o = live.overlay!;
    if (o.kind !== 'wheel') throw new Error('no wheel');
    expect(o.extra?.map((w) => w.name)).toEqual(['Bad Wheel', 'Pick a player']);
    spinWheel(live, session, game);
    expect(o.result).not.toBeNull();
    expect(o.extra!.every((w) => w.result !== null && w.spin)).toBe(true);
    expect(o.extra![1].segments[o.extra![1].result!].id).toMatch(/^[abc]$/);
    expect(session.rollLog?.map((r) => r.name)).toEqual(['Good Wheel', 'Bad Wheel', 'Pick a player']);
    // The overlay is done when the last wheel stops (here the first extra one: 1000 + 5000).
    o.spin = { ...o.spin!, startedAt: 1000, duration: 4000 };
    o.extra![0].spin = { ...o.extra![0].spin!, startedAt: 1000, duration: 5000 };
    o.extra![1].spin = { ...o.extra![1].spin!, startedAt: 2000, duration: 3000 };
    expect(overlayDoneAt(o)).toBe(6000);
    removeWheel(live, o.extra![0].key);
    removeWheel(live, o.extra![0].key);
    expect(o.extra).toBeUndefined();
  });

  it('an extra "land once" wheel whose slices have all landed stays put (no starting over on used slices)', () => {
    const { game, session, live } = withPlayers();
    const main = newWheel('Main');
    const once = newWheel('Once', ['A', 'B']);
    once.removeAfterLanding = true;
    game.wheels = [main, once];
    openWheel(live, session, main);
    addWheel(live, session, game, once.id);
    const o = live.overlay!;
    if (o.kind !== 'wheel') throw new Error('no wheel');
    for (let i = 0; i < 3; i++) spinWheel(live, session, game);
    expect(
      session.rollLog
        ?.filter((r) => r.name === 'Once')
        .map((r) => r.result)
        .sort(),
    ).toEqual(['A', 'B']);
    // And it has no result this spin (its last one isn't counted again).
    expect([o.extra![0].spin, o.extra![0].result]).toEqual([null, null]);
  });
});

describe('roll-off die', () => {
  it('rolls a d20 for a blank die box and at least a d2, so it never ties forever', () => {
    const { session, live } = withPlayers();
    for (const [sides, want] of [
      [null, 20],
      [0, 20],
      [1, 2],
      [6.7, 6],
      [5000, 1000],
    ] as const) {
      startRollOff(live, session, ['a', 'b', 'c'], sides as unknown as number);
      const o = live.overlay!;
      if (o.kind !== 'rolloff') throw new Error('no roll-off');
      expect(o.sides).toBe(want);
      expect(session.rollLog!.at(-1)!.name).toBe(`Roll-off (d${want})`);
    }
  });
});

describe('Pick a category wheel', () => {
  it('has a slice per category with clues left, named (a blank title by its number)', () => {
    const { game, session, live } = withPlayers();
    const b = board(game);
    b.categories[1].title = '';
    for (const c of b.categories[0].clues) session.used[c.id] = true;
    openCategoryWheel(live, game, session);
    const o = live.overlay!;
    if (o.kind !== 'wheel') throw new Error('no wheel');
    expect(o.name).toBe('Pick a category');
    expect(o.segments.map((s) => s.id)).toEqual(b.categories.slice(1).map((c) => c.id));
    expect(o.segments[0].label).toBe('Category 2');
    expect(openCategories(game, session).length).toBe(b.categories.length - 1);
  });

  it('is empty off a board', () => {
    const { game, session } = withPlayers();
    session.currentRound = game.rounds.findIndex((r) => r.mode !== 'board');
    expect(session.currentRound).toBeGreaterThan(-1);
    expect(openCategories(game, session)).toEqual([]);
  });
});

describe('Reset on a wheel that is not saved', () => {
  it('brings back the slices it opened with', () => {
    const { game, session, live } = withPlayers();
    openQuickWheel(live, [{ label: 'A' }, { label: 'B' }, { label: 'C' }]);
    const o = live.overlay!;
    if (o.kind !== 'wheel') throw new Error('no wheel');
    const pool = wheelPool(o, session, game);
    pool[1].off = true;
    pool[0].weight = 5;
    editWheel(o, pool, session, game);
    expect(o.segments.map((s) => s.label)).toEqual(['A', 'C']);
    resetWheelEdits(o, session, game);
    expect(o.segments.map((s) => [s.label, s.weight])).toEqual([
      ['A', 1],
      ['B', 1],
      ['C', 1],
    ]);
  });
});

describe('🤝 the partner wheel, and the rolls 📜 Log hides while they spin', () => {
  /** Ann picked a partner clue: the wheel for her partner, Ann's slice switched off. */
  function partnerWheel() {
    const x = withPlayers();
    openPartnerWheel(x.live, x.session, { clue: 'q1', stage: 'pick', giver: 'partner', pickerId: 'a' }, 'Ann');
    const o = x.live.overlay!;
    if (o.kind !== 'wheel') throw new Error('no wheel');
    return { ...x, o };
  }

  it('keeps the picker off when players change while it is up (✎ Edit wheel can put them on)', () => {
    const { game, session, live, o } = partnerWheel();
    session.players.push({ id: 'd', name: 'Dan', color: '#ffff00', startScore: 0 });
    session.players = session.players.filter((p) => p.id !== 'c');
    expect(spinSegments(o, session, game).map((x) => x.id)).toEqual(['b', 'd']);
    const pool = wheelPool(o, session, game);
    expect(pool.map((x) => [x.id, !!x.off])).toEqual([
      ['a', true],
      ['b', false],
      ['d', false],
    ]);
    for (let i = 0; i < 200; i++) {
      spinWheel(live, session, game);
      expect(['b', 'd']).toContain(o.segments[o.result!].id);
    }
    pool[0].off = false;
    editWheel(o, pool, session, game);
    expect(o.segments.map((x) => x.id)).toEqual(['a', 'b', 'd']);
  });

  it('↺ Undo edits puts it back as it opened: the picker off again (and that isn’t an edit)', () => {
    const { game, session, o } = partnerWheel();
    session.partner = { clue: 'q1', stage: 'pick', giver: 'partner', pickerId: 'a' };
    expect(wheelEdited(o, session)).toBe(false);
    const pool = wheelPool(o, session, game);
    pool[0].off = false;
    pool[1].weight = 3;
    editWheel(o, pool, session, game);
    expect(o.segments.map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(wheelEdited(o, session)).toBe(true);
    resetWheelEdits(o, session, game);
    expect(o.segments.map((x) => [x.id, x.weight])).toEqual([
      ['b', 1],
      ['c', 1],
    ]);
    expect(wheelPool(o, session, game).map((x) => [x.id, !!x.off])).toEqual([
      ['a', true],
      ['b', false],
      ['c', false],
    ]);
    expect(spinSegments(o, session, game).map((x) => x.id)).toEqual(['b', 'c']);
    expect(wheelEdited(o, session)).toBe(false);
    // The picker can be on it: back with them on.
    session.partner.includePicker = true;
    resetWheelEdits(o, session, game);
    expect(o.segments.map((x) => x.id)).toEqual(['a', 'b', 'c']);
    // Its clue closed: a plain player wheel again.
    session.partner = null;
    resetWheelEdits(o, session, game);
    expect([o.pool, o.segments.map((x) => x.id)]).toEqual([undefined, ['a', 'b', 'c']]);
  });

  it('each wheel spun with it notes the roll its own spin logged', () => {
    const { game, session, live, o } = partnerWheel();
    addWheel(live, session, game, PLAYER_WHEEL);
    addWheel(live, session, game, PLAYER_WHEEL);
    spinWheel(live, session, game);
    const log = session.rollLog!;
    expect(log).toHaveLength(3);
    const rolls = [o, ...o.extra!].map((w) => w.rollId);
    expect(rolls).toEqual(log.map((r) => r.id));
    // Each roll says what its own wheel landed on.
    [o, ...o.extra!].forEach((w, i) => expect(log[i].playerIds).toEqual([w.segments[w.result!].id]));
  });

  it('a spent-up extra wheel stays put and forgets its last roll; the others keep theirs', () => {
    const { game, session, live, o } = partnerWheel();
    const once = newWheel('Once', ['A']);
    once.removeAfterLanding = true;
    game.wheels = [once];
    addWheel(live, session, game, once.id);
    spinWheel(live, session, game);
    const first = o.extra![0].rollId;
    expect(first).toBe(session.rollLog!.at(-1)!.id);
    spinWheel(live, session, game);
    expect([o.extra![0].spin, o.extra![0].rollId]).toEqual([null, undefined]);
    expect(o.rollId).toBe(session.rollLog!.at(-1)!.id);
    expect(spinningRolls(o, Date.now())).toEqual([o.rollId]);
  });

  it('lists each roll until its own wheel lands (the extra wheels land one after another), also after a reload', () => {
    const { game, session, live, o } = partnerWheel();
    addWheel(live, session, game, PLAYER_WHEEL);
    spinWheel(live, session, game);
    const mainEnd = o.spin!.startedAt + o.spin!.duration;
    const extra = o.extra![0];
    const extraEnd = extra.spin!.startedAt + extra.spin!.duration;
    expect(extraEnd).toBeGreaterThan(mainEnd);
    expect(spinningRolls(o, mainEnd - 1)).toEqual([o.rollId, extra.rollId]);
    expect(spinningRolls(o, mainEnd)).toEqual([extra.rollId]);
    expect(spinningRolls(o, extraEnd)).toEqual([]);
    // The game in progress keeps the wheel (a JSON copy): its rolls are still hidden until they land.
    const kept = JSON.parse(JSON.stringify(o));
    expect(spinningRolls(kept, mainEnd)).toEqual([extra.rollId]);
    // Not spun yet: nothing to hide.
    openPartnerWheel(live, session, { clue: 'q1', stage: 'pick', giver: 'partner', pickerId: 'a' }, 'Ann');
    expect(spinningRolls(live.overlay, Date.now())).toEqual([]);
    expect(spinningRolls(null, Date.now())).toEqual([]);
  });

  it('lists a dice roll or a roll-off until it lands, under the scores too', () => {
    const { session, live } = withPlayers();
    rollDice(live, session, quickDice(20, 1));
    const dice = live.overlay!;
    expect(dice.kind === 'dice' && dice.rollId).toBe(session.rollLog!.at(-1)!.id);
    if (dice.kind !== 'dice') return;
    expect(spinningRolls(dice, dice.startedAt + 200)).toEqual([dice.rollId]);
    toggleScoreboard(live);
    expect(spinningRolls(live.overlay, dice.startedAt + 200)).toEqual([dice.rollId]);
    expect(spinningRolls(dice, overlayDoneAt(dice))).toEqual([]);
    // Dice not rolled yet: nothing to hide.
    openDice(live, quickDice(6, 1));
    expect(spinningRolls(live.overlay, Date.now())).toEqual([]);
    // The tiebreaker roll-off: who won stays out of the log until the dice land.
    startRollOff(live, session, ['a', 'b'], 20, 'tiebreak');
    const ro = live.overlay!;
    if (ro.kind !== 'rolloff') throw new Error('no roll-off');
    expect(ro.rollId).toBe(session.rollLog!.at(-1)!.id);
    expect(spinningRolls(ro, ro.startedAt + 200)).toEqual([ro.rollId]);
    expect(spinningRolls(ro, overlayDoneAt(ro))).toEqual([]);
  });
});

describe('a score card: who it’s for is the game screen’s, and one function gives it', () => {
  /** A wheel whose every slice gives +$100, spun and landed, for Ann (the picker). */
  function landed(kind: ScoreAction = { kind: 'addPoints', amount: 100 }) {
    const { game, session, live } = withPlayers();
    const w = newWheel('Bonus', ['A', 'B']);
    for (const s of w.segments) s.actions = [scoreCardAction(kind)];
    game.wheels = [w];
    session.currentPickerId = 'a';
    openWheel(live, session, w);
    spinWheel(live, session, game);
    const o = live.overlay!;
    if (o.kind !== 'wheel') throw new Error('no wheel');
    o.spin!.startedAt -= o.spin!.duration + 1;
    return { game, session, live, o, card: scoreCards(o)[0] };
  }

  it('lists the landed tool’s cards (none while it turns) and which are still left', () => {
    const { session, o, card } = landed();
    expect([card.reason, card.rollTotal, card.kind]).toEqual([`Wheel: Bonus → ${o.segments[o.result!].label}`, 0, 'wheel']);
    expect(scoreCardsLeft(o, session)).toEqual([card.key]);
    expect(scoreCards(o, o.spin!.startedAt)).toEqual([]);
  });

  it('is for the picker until the spin is tagged for someone, then for them, until the host picks', () => {
    const { game, session, live, card } = landed();
    expect(scoreDraft(live, game, session, card)).toEqual({ targets: ['a'] });
    session.rollLog!.at(-1)!.playerIds = ['b', 'c'];
    expect(scoreDraft(live, game, session, card).targets).toEqual(['b', 'c']);
    draftPick(live, game, session, card, 'c');
    expect(scoreDraft(live, game, session, card).targets).toEqual(['b']);
    // (Tagged again: it stays as the host picked.)
    session.rollLog!.at(-1)!.playerIds = ['a'];
    expect([scoreDraft(live, game, session, card).targets, draftDeltas(live, game, session, card)]).toEqual([['b'], { deltas: { b: 100 }, ready: true }]);
  });

  it('gives it in one step, for the tile its tool is, and an Undo of it brings the card back; Skip sets it aside', () => {
    const { game, session, live, o, card } = landed();
    const batch = applyScoreCard(game, session, live, card.key, { tile: 'clue1' });
    expect(batch).toBeTruthy();
    expect(session.scoreLog.map((e) => [e.playerId, e.delta, e.batchId === batch, e.toolTile])).toEqual([['a', 100, true, 'clue1']]);
    expect([scoreCardsLeft(o, session), applyScoreCard(game, session, live, card.key)]).toEqual([[], null]);
    session.scoreLog[0].undone = true;
    expect(scoreCardsLeft(o, session)).toEqual([card.key]);
    applyScoreCard(game, session, live, card.key, { skip: true });
    expect([scoreCardsLeft(o, session), session.scoreLog.filter((e) => !e.undone)]).toEqual([[], []]);
  });

  it('a steal waits for who it’s from (that player is never one it’s for); a swap is with one player', () => {
    const { game, session, live, card } = landed({ kind: 'steal', amount: 50 });
    for (const p of session.players) session.scoreLog.push({ id: `s${p.id}`, playerId: p.id, delta: 200, reason: 'x', ts: 1 });
    expect(draftDeltas(live, game, session, card).ready).toBe(false);
    expect(applyScoreCard(game, session, live, card.key)).toBeNull();
    draftPick(live, game, session, card, 'a', true);
    expect(scoreDraft(live, game, session, card)).toEqual({ targets: [], source: 'a' });
    draftPick(live, game, session, card, 'b');
    expect(draftDeltas(live, game, session, card)).toEqual({ deltas: { a: -50, b: 50 }, ready: true });
    const swap = landed({ kind: 'swapScores' });
    draftPick(swap.live, swap.game, swap.session, swap.card, 'b');
    expect(scoreDraft(swap.live, swap.game, swap.session, swap.card).targets).toEqual(['b']);
  });

  it('a card off a wheel picks and previews through the same helpers as a wheel’s (MERGES-3-SPEC §S.5)', () => {
    const { game, session, live, card } = landed({ kind: 'steal', amount: 50 });
    for (const p of session.players) session.scoreLog.push({ id: `s${p.id}`, playerId: p.id, delta: 200, reason: 'x', ts: 1 });
    // A waiting card's draft is its own (no tool): picked the same way, the same preview as the wheel's card.
    let d: { targets: string[]; source?: string } = { targets: [] };
    d = pickedFor(card.action, d, 'a', true);
    d = pickedFor(card.action, d, 'b');
    draftPick(live, game, session, card, 'a', true);
    draftPick(live, game, session, card, 'b');
    expect(cardDeltas(session, card.action, d)).toEqual(draftDeltas(live, game, session, card));
    expect(cardDeltas(session, card.action, { targets: ['b'] }).ready).toBe(false);
    expect(pickedFor({ kind: 'swapScores' }, { targets: ['a'] }, 'c')).toEqual({ targets: ['c'] });
  });

  it('a slice’s card Score actions are its cards, in its list’s order: the first keeps the spin’s key, the next adds its id', () => {
    const { game, session, live } = withPlayers();
    const w = newWheel('Bonus', ['A']);
    w.segments[0].actions = [
      { id: 'c1', do: 'score', amount: 100, card: true },
      { id: 'p1', do: 'score', amount: 50, who: 'ask' },
      { id: 's1', do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 30 } },
    ];
    game.wheels = [w];
    openWheel(live, session, w);
    spinWheel(live, session, game);
    const o = live.overlay!;
    if (o.kind !== 'wheel') throw new Error('no wheel');
    const at = overlayDoneAt(o);
    const cards = scoreCards(o, at);
    const key = cards[0].key;
    // (A plain Score action is a button, never a card.)
    expect(cards.map((c) => [c.key, c.id, c.action])).toEqual([
      [key, 'c1', { kind: 'addPoints', amount: 100 }],
      [`${key}#s1`, 's1', { kind: 'steal', amount: 30 }],
    ]);
    expect(scoreCardsLeft(o, session, at)).toEqual([key, `${key}#s1`]);
    // An extra wheel's first card keeps its own key, the next adds the id.
    const x = newWheel('More', ['B']);
    x.segments[0].actions = [
      { id: 'd1', do: 'score', amount: 5, card: true },
      { id: 'd2', do: 'score', amount: 6, card: true },
    ];
    game.wheels.push(x);
    addWheel(live, session, game, x.id);
    spinWheel(live, session, game);
    const xk = o.extra![0].key;
    const keys = scoreCards(o, overlayDoneAt(o) + 10_000).map((c) => c.key);
    expect(keys.filter((k) => k.includes(`-${xk}`)).map((k) => k.slice(k.indexOf(`-${xk}`)))).toEqual([`-${xk}`, `-${xk}#d2`]);
  });

  it('dice: each die’s face has its cards, keyed by the die', () => {
    const { session, live } = withPlayers();
    const face = { label: 'Hit', actions: [{ id: 'f1', do: 'score' as const, amount: 10, card: true as const }] };
    rollDice(live, session, { id: 'd', name: 'Two', showTotal: false, dice: [{ id: 'q', sides: 1, count: 2, customFaces: [face] }] });
    const o = live.overlay!;
    const cards = scoreCards(o, overlayDoneAt(o));
    expect(cards.map((c) => [c.key.replace(/^.*?(-die\d+)?$/, '$1'), c.reason, c.kind])).toEqual([
      ['', 'Dice: Two → Hit', 'dice'],
      ['-die1', 'Dice: Two → Hit', 'dice'],
    ]);
  });

  it('a 🎯 Pick a player wheel spun with it says who it’s for', () => {
    const { game, session, live, o } = landed();
    addWheel(live, session, game, PLAYER_WHEEL);
    spinWheel(live, session, game);
    for (const w of [o, ...o.extra!]) w.spin!.startedAt -= w.spin!.duration + 1;
    const picked = o.extra![0].segments[o.extra![0].result!].id;
    expect(spinFor(o, session)).toEqual([picked]);
  });
});
