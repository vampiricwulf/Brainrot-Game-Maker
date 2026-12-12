// 💠 Prizes (docs/JUST-SLIDES-SPEC.md, area G): the saved field and its repair, what the Give group lists (only what viewers
// see), who gets one, one press, the one of a kind someone else holds, the ✓ that takes a give back, and what the rest of
// the show asks (Esc, Done, the played tile's menu).
import { describe, expect, it } from 'vitest';
import { newLive, type Live } from './live';
import {
  migrateGame,
  newEmbedEl,
  newGame,
  newId,
  newImageEl,
  newShapeEl,
  newSlidesRound,
  newTextEl,
  repairGives,
  textSlide,
  type BoardRound,
  type FinalRound,
  type StatField,
  type SlideElement,
} from './model';
import { prizeShow, PRIZE_REF } from './prizes.fixtures';
import {
  dropGivesOf,
  givePrize,
  movePrize,
  newPrizeToken,
  prizeClock,
  prizeGiven,
  prizeGivenHere,
  prizeGivenTo,
  prizeGoesBackTo,
  prizeHome,
  prizeLeft,
  prizeHeldBack,
  prizeNotOut,
  prizeReceiver,
  prizesEntering,
  prizesHere,
  prizesSaid,
  prizeShowing,
  prizeStands,
  prizeWords,
  setGives,
  setGivesQty,
  shownSecs,
  takePrizeBack,
  notePrizeMade,
  stageClear,
  thingInSight,
  whoGets,
} from './prizes';
import { putItemShown } from './hidden';
import { applyScore, backToBoard, migrateSession, newSession, openClue, removePlayer, undo } from './session';
import { closeClue, newStatField, redoAction, reopenClue, setShown, setStat, stepText, undoAction } from './toolset';
import { tokenCount } from './tokens';
import { HOST_VIEWER, PANEL_VIEWER } from './visibility';
import { clone } from './ops';
import { ensureBoard, newBoardGameRound } from './boardgame';

type Show = ReturnType<typeof prizeShow>;
const host = { viewer: HOST_VIEWER };
/** The prizes on offer, by their items' ids (`at`: seconds on stage). */
const here = ({ game, session }: Show, live: Live = newLive(), at = 0): string[] => prizesHere(game, session, { live, shownFor: () => at }).map((p) => p.el.id);
const last = ({ session }: Show) => session.actionLog?.at(-1);

describe('what a picture gives, as saved', () => {
  const gives = (el: SlideElement, g: unknown) => {
    const x = { ...el, gives: g } as SlideElement;
    repairGives(x);
    return x.gives;
  };

  it('keeps a good link, on a picture or a text box, one to a token that isn’t there too (the checklist says so)', () => {
    expect(gives(newImageEl('m'), { token: 't' })).toEqual({ token: 't' });
    expect(gives(newTextEl('Hi'), { token: 'gone', qty: 3 })).toEqual({ token: 'gone', qty: 3 });
  });

  it('drops what isn’t one: no object, no token, or on a shape or a video', () => {
    for (const bad of ['t', null, [], {}, { token: '' }, { token: 3 }]) expect(gives(newImageEl('m'), bad)).toBeUndefined();
    expect(gives(newShapeEl('rect'), { token: 't' })).toBeUndefined();
    expect(gives(newEmbedEl('https://youtu.be/x', 'youtube'), { token: 't' })).toBeUndefined();
  });

  it('counts in whole ones, at least 1, and 1 is left out', () => {
    expect(gives(newImageEl('m'), { token: 't', qty: 2.6 })).toEqual({ token: 't', qty: 3 });
    expect(gives(newImageEl('m'), { token: 't', qty: '4' })).toEqual({ token: 't', qty: 4 });
    for (const qty of [1, 0, -2, 'x', null, Infinity]) expect(gives(newImageEl('m'), { token: 't', qty })).toEqual({ token: 't' });
  });

  it('through a load of the game; an item without it gets no such field', () => {
    const back = migrateGame(clone(prizeShow(false).game));
    const els = (back.rounds[0] as BoardRound).categories[0].clues[1].questionSlide.elements;
    expect(els.map((e) => e.gives)).toEqual([{ token: 'mario' }, { token: 'peach' }, { token: 'tix', qty: 3 }, undefined]);
    expect('gives' in els[3]).toBe(false);
  });
});

describe('the editor’s setters', () => {
  it('setGives and setGivesQty: another token keeps how many, none takes the prize off', () => {
    const el = newImageEl('m');
    setGivesQty(el, 3);
    expect(el.gives).toBeUndefined();
    setGives(el, 'a');
    expect(el.gives).toEqual({ token: 'a' });
    setGivesQty(el, 3.2);
    setGives(el, 'b');
    expect(el.gives).toEqual({ token: 'b', qty: 3 });
    setGivesQty(el, 0);
    expect(el.gives).toEqual({ token: 'b' });
    setGives(el, null);
    expect('gives' in el).toBe(false);
  });

  it('newPrizeToken: on the plates, one of a kind, in the next color, with the picture or none; a name this game has makes nothing', () => {
    const game = newGame();
    game.statFields = [{ ...newStatField('Gold'), color: '#F58231' }, newStatField('Mood', 'text')];
    const a = newPrizeToken(game, '  Mario ', 'm1');
    expect(a.had).toBe(false);
    expect(a.f).toMatchObject({ name: 'Mario', type: 'number', min: 0, audience: 'sheet', onPlates: true, unique: true, icon: 'm1', color: '#3cb44b' });
    const b = newPrizeToken(game, 'Peach');
    expect(b.f).toMatchObject({ name: 'Peach', onPlates: true, unique: true, color: '#4363d8' });
    expect('icon' in b.f).toBe(false);
    expect(newPrizeToken(game, 'mario', 'm2')).toEqual({ f: a.f, had: true });
    // (A stat of that name isn't a token.)
    expect(newPrizeToken(game, 'mood').had).toBe(false);
    expect(game.statFields!.map((x) => x.name)).toEqual(['Gold', 'Mood', 'Mario', 'Peach', 'mood']);
  });

  it('dropGivesOf: a deleted token’s prizes, on every slide of the game, and only its own', () => {
    const { game, round, clue, mario, peach, tix } = prizeShow(false);
    const prize = (): SlideElement => ({ ...newImageEl('m'), gives: { token: 'mario' } });
    const slide = () => ({ id: newId(), background: {}, elements: [prize()] });
    clue.answerSlide.elements.push(prize());
    clue.cards = [{ ...slide(), to: 'picker' }];
    clue.extraSlides = [slide()];
    round.categories[1].clues[0].empty = true;
    round.categories[1].clues[0].questionSlide.elements.push(prize());
    game.tiebreaker = { questionSlide: slide(), answerSlide: textSlide('x') };
    // (A question a token's Spend button asks.)
    game.statFields![2].onUse = [{ id: newId(), do: 'question', question: slide(), extraSlides: [slide()], answer: textSlide('y') }];
    expect(dropGivesOf(game, 'mario')).toBe(8);
    expect(mario.gives).toBeUndefined();
    expect(peach.gives).toEqual({ token: 'peach' });
    expect(tix.gives).toEqual({ token: 'tix', qty: 3 });
    expect(JSON.stringify(game)).not.toContain('"token":"mario"');
    expect(dropGivesOf(game, 'mario')).toBe(0);
  });
});

describe('what the Give group lists: only what viewers see now', () => {
  it('a prize in plain sight from the start, one under a card once it is shown, and not once it is covered again', () => {
    const s = prizeShow();
    expect(here(s)).toEqual(['p-peach']);
    for (const id of ['p-tix', 'p-mario', 'p-dud']) putItemShown(s.session, id, true);
    // (The slide's order.)
    expect(here(s)).toEqual(['p-mario', 'p-peach', 'p-tix']);
    putItemShown(s.session, 'p-mario', false);
    expect(here(s)).toEqual(['p-peach', 'p-tix']);
  });

  it('one on another slide of the tile only while that slide is on stage', () => {
    const s = prizeShow();
    s.clue.extraSlides = [{ id: newId(), background: {}, elements: [{ ...newImageEl('m'), id: 'p-2', gives: { token: 'mario' } }] }];
    expect(here(s)).toEqual(['p-peach']);
    s.session.slide = 1;
    expect(here(s)).toEqual(['p-2']);
  });

  it('nothing off a tile, at its answer, under a question pop-up, or at a Daily Double’s splash', () => {
    expect(here(prizeShow(false))).toEqual([]);
    const s = prizeShow();
    s.session.revealed = true;
    expect(here(s)).toEqual([]);
    s.session.revealed = false;
    s.session.asked = { id: 'q', round: 0, at: 1, from: 'x', q: { questionSlide: textSlide('?'), answerSlide: textSlide('!') } } as never;
    expect(here(s)).toEqual([]);
    delete s.session.asked;
    expect(here(s)).toEqual(['p-peach']);
    const dd = prizeShow(false);
    dd.clue.type = 'dailyDouble';
    openClue(dd.session, PRIZE_REF, dd.game);
    expect(here(dd)).toEqual([]);
    dd.session.dd!.stage = 'question';
    expect(here(dd)).toEqual(['p-peach']);
  });

  it.each(['wheel', 'dice'] as const)('nothing while a %s tile’s own tool is up, in plain sight or uncovered earlier; once it has closed, both', (kind) => {
    const s = prizeShow(false);
    s.clue.type = kind;
    putItemShown(s.session, 'p-mario', true);
    openClue(s.session, PRIZE_REF, s.game);
    const live = newLive();
    live.toolTile = s.clue.id;
    live.overlay = { kind, nonce: 'n' } as never;
    expect(here(s, live)).toEqual([]);
    // (Under the scores too.)
    live.overlay = { kind: 'scoreboard', under: { kind, nonce: 'n' } } as never;
    expect(here(s, live)).toEqual([]);
    live.overlay = null;
    expect(here(s, live)).toEqual(['p-mario', 'p-peach']);
  });

  it('nothing while anything else is over the stage: what took the tile’s wheel’s place, a tool opened by hand, the scores, Be right back', () => {
    const s = prizeShow(false);
    s.clue.type = 'wheel';
    openClue(s.session, PRIZE_REF, s.game);
    // (With something else up, the wheel is no longer the tile's own: Play deletes live.toolTile.)
    for (const kind of ['popup', 'shop', 'rolloff', 'dice', 'wheel', 'scoreboard', 'sheet']) {
      const live = newLive();
      live.overlay = { kind, nonce: 'n' } as never;
      expect(here(s, live)).toEqual([]);
      live.overlay = null;
      expect(here(s, live)).toEqual(['p-peach']);
    }
    const live = newLive();
    live.cover = true;
    expect(here(s, live)).toEqual([]);
    // (A card turned under it.)
    putItemShown(s.session, 'p-mario', true);
    expect(here(s, live)).toEqual([]);
    live.cover = false;
    expect(here(s, live)).toEqual(['p-mario', 'p-peach']);
  });

  it('never a secret item nor a see-through one; one coming in late only once it is in', () => {
    const s = prizeShow();
    s.peach.secret = true;
    expect(here(s)).toEqual([]);
    delete s.peach.secret;
    s.peach.opacity = 0;
    expect(here(s)).toEqual([]);
    s.peach.opacity = 1;
    s.peach.entrance = { type: 'fade', delay: 10, duration: 1 };
    for (const at of [0, 9, 10.5]) expect(here(s, newLive(), at)).toEqual([]);
    expect(here(s, newLive(), 11)).toEqual(['p-peach']);
    // (A short delay: it's on its way in.)
    s.peach.entrance.delay = 2;
    expect(here(s)).toEqual(['p-peach']);
  });

  it('not one whose token is gone, is a stat, or is the game’s', () => {
    const s = prizeShow();
    s.game.statFields![1] = { ...s.f.peach, type: 'text' };
    expect(here(s)).toEqual([]);
    s.game.statFields![1] = { ...s.f.peach, owner: 'game' };
    expect(here(s)).toEqual([]);
    s.game.statFields!.splice(1, 1);
    expect(here(s)).toEqual([]);
  });
});

describe('one that comes in late: its clock goes by the stage', () => {
  const late = { type: 'fade', delay: 10, duration: 1 } as const;
  /** The Give group's clock, as GiveRow drives it: what it lists `s` seconds into the show. */
  function panel(s: Show, live: Live = newLive()) {
    let clock = { on: '', at: {} as Record<string, number> };
    return (sec: number): string[] => {
      const on = prizeShowing(s.game, s.session, live);
      clock = prizeClock(clock, on, prizesEntering(s.game, s.session, live), sec * 1000);
      // (Nothing new: the same clock, so nothing is drawn again.)
      expect(prizeClock(clock, on, prizesEntering(s.game, s.session, live), sec * 1000 + 1)).toBe(clock);
      return prizesHere(s.game, s.session, { live, shownFor: (el) => shownSecs(clock, on, el.id, sec * 1000) }).map((p) => p.el.id);
    };
  }
  const lateShow = () => {
    const s = prizeShow();
    s.peach.entrance = { ...late };
    return s;
  };

  it('with `all`, any item (the stage’s 💠 Make it a token…): one hidden outright is timed from when it’s uncovered', () => {
    const s = prizeShow();
    const live = newLive();
    s.dud.cover = { look: 'hidden' };
    s.dud.entrance = { type: 'fade', delay: 5, duration: 0.5 };
    let clock = { on: '', at: {} as Record<string, number> };
    const inSight = (sec: number) => {
      const on = prizeShowing(s.game, s.session, live);
      clock = prizeClock(clock, on, prizesEntering(s.game, s.session, live, true), sec * 1000);
      return thingInSight(s.session, live, s.dud, shownSecs(clock, on, s.dud.id, sec * 1000));
    };
    expect(inSight(0)).toBe(false);
    putItemShown(s.session, s.dud.id, true);
    expect([inSight(30), inSight(31), inSight(36)]).toEqual([false, false, true]);
    // (A prize's list goes on leaving out what gives nothing.)
    expect(prizesEntering(s.game, s.session, live)).not.toContain(s.dud.id);
  });

  it('listed once it has come in', () => {
    const at = panel(lateShow());
    expect([at(0), at(9), at(11)]).toEqual([[], [], ['p-peach']]);
  });

  it('its slide left and come back to: it comes in again, so it’s waited for again', () => {
    const s = lateShow();
    s.clue.extraSlides = [{ id: newId(), background: {}, elements: [] }];
    const at = panel(s);
    at(0);
    s.session.slide = 1;
    expect(at(2)).toEqual([]);
    s.session.slide = 0;
    expect([at(15), at(16), at(25), at(26)]).toEqual([[], [], [], ['p-peach']]);
  });

  it('two slides that share an item’s id are two showings', () => {
    const s = lateShow();
    s.clue.extraSlides = [{ id: newId(), background: {}, elements: [{ ...s.peach }] }];
    const at = panel(s);
    expect([at(0), at(11)]).toEqual([[], ['p-peach']]);
    s.session.slide = 1;
    expect([at(12), at(23)]).toEqual([[], ['p-peach']]);
  });

  it('so too with the answer shown and hidden again, or the tile closed and reopened as it was', () => {
    const s = lateShow();
    const at = panel(s);
    at(0);
    s.session.revealed = true;
    expect(at(2)).toEqual([]);
    s.session.revealed = false;
    expect([at(12), at(22), at(23)]).toEqual([[], [], ['p-peach']]);
    closeClue(s.session, s.game);
    expect(at(24)).toEqual([]);
    expect(reopenClue(s.session, s.game, s.clue.id)).toBe(true);
    expect([at(30), at(40), at(41)]).toEqual([[], [], ['p-peach']]);
  });

  it('something over the stage hides it, but the slide under it goes on: no new wait', () => {
    const s = lateShow();
    const live = newLive();
    const at = panel(s, live);
    at(0);
    s.session.asked = { id: 'q', round: 0, at: 1, from: 'x', q: { questionSlide: textSlide('?'), answerSlide: textSlide('!') } } as never;
    expect(at(12)).toEqual([]);
    delete s.session.asked;
    expect(at(13)).toEqual(['p-peach']);
    live.cover = true;
    expect(at(14)).toEqual([]);
    live.cover = false;
    expect(at(15)).toEqual(['p-peach']);
  });

  it('a 🎡 tile’s starts as its wheel closes', () => {
    const s = prizeShow(false);
    s.clue.type = 'wheel';
    s.peach.entrance = { ...late };
    openClue(s.session, PRIZE_REF, s.game);
    const live = newLive();
    live.toolTile = s.clue.id;
    live.overlay = { kind: 'wheel', nonce: 'n' } as never;
    const at = panel(s, live);
    expect([at(0), at(20)]).toEqual([[], []]);
    live.overlay = null;
    expect([at(21), at(31), at(32)]).toEqual([[], [], ['p-peach']]);
  });

  it('under a card it comes in card and all: turned after that, it’s listed at once', () => {
    const s = prizeShow();
    s.mario.entrance = { ...late };
    const at = panel(s);
    expect([at(0), at(30)]).toEqual([['p-peach'], ['p-peach']]);
    putItemShown(s.session, 'p-mario', true);
    expect(at(30)).toEqual(['p-mario', 'p-peach']);
    // (Turned before that: the rest of it.)
    const early = prizeShow();
    early.mario.entrance = { ...late };
    const then = panel(early);
    then(0);
    putItemShown(early.session, 'p-mario', true);
    expect([then(4), then(11)]).toEqual([['p-peach'], ['p-mario', 'p-peach']]);
  });

  it('one hidden outright, or typed letter by letter, comes in from when it’s shown, each time', () => {
    const s = prizeShow();
    s.mario.cover = { look: 'hidden' };
    s.mario.entrance = { ...late };
    s.tix.entrance = { ...late, type: 'typewriter' };
    const at = panel(s);
    at(0);
    for (const id of ['p-mario', 'p-tix']) putItemShown(s.session, id, true);
    expect([at(30), at(40), at(41)]).toEqual([['p-peach'], ['p-peach'], ['p-mario', 'p-peach', 'p-tix']]);
    putItemShown(s.session, 'p-mario', false);
    expect(at(42)).toEqual(['p-peach', 'p-tix']);
    putItemShown(s.session, 'p-mario', true);
    expect([at(43), at(54)]).toEqual([
      ['p-peach', 'p-tix'],
      ['p-mario', 'p-peach', 'p-tix'],
    ]);
  });
});

describe('who gets it', () => {
  const who = (s: Show, selected: string[] = []) => prizeReceiver(s.game, s.session, selected);

  it('the first player selected, else whoever picked the tile (a Daily Double’s player)', () => {
    const s = prizeShow();
    expect(who(s)).toBe('a');
    expect(who(s, ['c', 'b'])).toBe('c');
    expect(who(s, ['gone', 'b'])).toBe('b');
    s.session.dd = { stage: 'question', playerId: 'b' };
    expect(who(s)).toBe('b');
  });

  it('nobody when whoever picked it has left, or nobody was picking', () => {
    const s = prizeShow();
    removePlayer(s.session, 'a');
    expect(who(s)).toBeUndefined();
    s.session.tilePicker = null;
    expect(who(s)).toBeUndefined();
  });

  it('with nobody selected, the one player marked right on this visit comes first; undone, two of them, or on an earlier visit: the picker', () => {
    const s = prizeShow();
    s.session.clueAt = Date.now() - 1000;
    const right = (id: string) => applyScore(s.session, s.game, [id], 400, 'x', s.clue.id);
    right('b');
    expect(who(s)).toBe('b');
    expect(who(s, ['c'])).toBe('c');
    undo(s.session);
    expect(who(s)).toBe('a');
    right('b');
    right('c');
    expect(who(s)).toBe('a');
    undo(s.session);
    expect(who(s)).toBe('b');
    s.session.clueAt = Date.now() + 1000;
    expect(who(s)).toBe('a');
  });

  it('a ✘ names nobody', () => {
    const s = prizeShow();
    applyScore(s.session, s.game, ['b'], -400, 'x', s.clue.id);
    expect(who(s)).toBe('a');
  });
});

describe('a token made on the stage in a show (HOST-UX-SPEC 2.6)', () => {
  it('whoGets: the prizes’ rule, in each round kind: selected, the one marked right, the picker; a board game’s turn; else nobody', () => {
    const s = prizeShow();
    expect(whoGets(s.game, s.session, [])).toBe('a');
    expect(whoGets(s.game, s.session, ['c'])).toBe('c');
    s.session.phase = 'slides';
    expect(whoGets(s.game, s.session, [])).toBeUndefined();
    expect(whoGets(s.game, s.session, ['b'])).toBe('b');
  });

  it('thingInSight: a picture or text box viewers see, nothing over the stage; not covered, secret, see-through, on its way in, nor a shape', () => {
    const s = prizeShow();
    const live = newLive();
    expect(stageClear(s.session, live)).toBe(true);
    expect(thingInSight(s.session, live, s.peach)).toBe(true);
    expect(thingInSight(s.session, live, s.mario)).toBe(false);
    putItemShown(s.session, s.mario.id, true);
    expect(thingInSight(s.session, live, s.mario)).toBe(true);
    expect(thingInSight(s.session, live, { ...s.peach, secret: true })).toBe(false);
    expect(thingInSight(s.session, live, { ...s.peach, opacity: 0 })).toBe(false);
    expect(thingInSight(s.session, live, { ...s.peach, kind: 'shape' } as never)).toBe(false);
    const late = { ...s.peach, entrance: { type: 'fade', delay: 10, duration: 1 } } as typeof s.peach;
    expect([thingInSight(s.session, live, late, 9), thingInSight(s.session, live, late, 11)]).toEqual([false, true]);
    live.cover = 'brb' as never;
    expect(thingInSight(s.session, live, s.peach)).toBe(false);
  });

  it('notePrizeMade: on the slide the Give group hands out from, it gives the token and is noted as given; elsewhere nothing', () => {
    const s = prizeShow();
    const dud = s.dud;
    notePrizeMade(s.game, s.session, dud, s.f.tix, 'b');
    expect(dud.gives).toEqual({ token: 'tix' });
    expect(prizeGiven(s.session, dud.id)).toMatchObject([{ clue: s.clue.id, to: 'b', token: 'tix', n: 1 }]);
    expect(prizeGivenHere(s.session, s.clue.id)).toBe(true);
    const loose = { ...s.peach, id: 'elsewhere' };
    notePrizeMade(s.game, s.session, loose, s.f.tix, 'b');
    expect(prizeGiven(s.session, 'elsewhere')).toEqual([]);
  });

  it('notePrizeMade on a 💠 Prize already: it keeps giving its own token, and nothing is noted', () => {
    const s = prizeShow();
    notePrizeMade(s.game, s.session, s.mario, s.f.tix, 'b');
    expect(s.mario.gives).toEqual({ token: 'mario' });
    expect(prizeGiven(s.session, s.mario.id)).toEqual([]);
  });
});

describe('one press', () => {
  it('a one-of-a-kind token nobody holds: one step, noted with its tile; Undo and Redo take both along', () => {
    const s = prizeShow();
    expect(givePrize(s.game, s.session, s.peach, 'a', host)).toEqual({ did: 'given' });
    expect(tokenCount(s.game, s.session, 'a', s.f.peach)).toBe(1);
    expect(last(s)!.text).toBe('Peach to Ann');
    expect(last(s)!.quiet).toBeUndefined();
    expect(prizeGiven(s.session, 'p-peach')).toEqual([{ clue: s.clue.id, to: 'a', token: 'peach', n: 1, at: expect.any(Number) }]);
    expect(prizeLeft(s.session, s.peach, s.f.peach)).toBe(0);
    // (Still on the list: the group says who has it. No score: a prize isn't points.)
    expect(here(s)).toEqual(['p-peach']);
    expect(s.session.scoreLog).toEqual([]);
    // Pressed again, it's given already.
    expect(givePrize(s.game, s.session, s.peach, 'b', host)).toEqual({ did: 'none' });
    undoAction(s.session, s.game);
    expect(tokenCount(s.game, s.session, 'a', s.f.peach)).toBe(0);
    expect(prizeGiven(s.session, 'p-peach')).toEqual([]);
    redoAction(s.session, s.game);
    expect(tokenCount(s.game, s.session, 'a', s.f.peach)).toBe(1);
    expect(prizeGiven(s.session, 'p-peach')).toHaveLength(1);
  });

  it('plays the pick-up sound', () => {
    const s = prizeShow();
    const live = newLive();
    const was = JSON.stringify(live);
    givePrize(s.game, s.session, s.peach, 'a', { viewer: HOST_VIEWER, live });
    expect(JSON.stringify(live)).not.toBe(was);
    expect(JSON.stringify(live)).toContain('pickUp');
  });

  it('a count: all of it when it fits; as many as fit, the rest still to give; none, at the max', () => {
    const s = prizeShow();
    givePrize(s.game, s.session, s.tix, 'a', host);
    expect(last(s)!.text).toBe('3 🎟 Tickets to Ann');
    undoAction(s.session, s.game);
    setStat(s.session, 'a', s.f.tix, 3);
    givePrize(s.game, s.session, s.tix, 'a', host);
    expect(last(s)!.text).toBe('2 🎟 Tickets to Ann (the most they can carry): 1 left');
    expect(prizeLeft(s.session, s.tix, s.f.tix)).toBe(1);
    const steps = s.session.actionLog!.length;
    expect(givePrize(s.game, s.session, s.tix, 'a', host)).toEqual({ did: 'none', why: 'Ann can’t carry any more Tickets (at most 🎟5)' });
    expect(s.session.actionLog).toHaveLength(steps);
    givePrize(s.game, s.session, s.tix, 'b', host);
    expect(last(s)!.text).toBe('1 🎟 Tickets to Bob');
    expect(prizeGiven(s.session, 'p-tix').map((g) => [g.to, g.n])).toEqual([
      ['a', 2],
      ['b', 1],
    ]);
    // (Each give has a moment of its own.)
    expect(new Set(prizeGiven(s.session, 'p-tix').map((g) => g.at)).size).toBe(2);
  });

  it('one of a kind another player holds: asks, no step; one held by a player who left isn’t given', () => {
    const s = prizeShow();
    setStat(s.session, 'b', s.f.mario, 1);
    expect(givePrize(s.game, s.session, s.mario, 'a', host)).toEqual({ did: 'ask', from: 'b', text: 'Bob has Mario: move to Ann?' });
    expect(s.session.actionLog ?? []).toEqual([]);
    removePlayer(s.session, 'b');
    expect(givePrize(s.game, s.session, s.mario, 'a', host)).toEqual({ did: 'none', why: 'Bob has Mario: not given' });
  });

  it('a 🔒 token: the step’s quiet words never name it, also once it is shown on the plates; refusals are masked', () => {
    const s = prizeShow();
    s.f.mario.audience = 'hidden';
    s.f.tix.audience = 'holder';
    givePrize(s.game, s.session, s.mario, 'a', { viewer: PANEL_VIEWER });
    expect(last(s)).toMatchObject({ text: 'Mario to Ann', quiet: 'A token to Ann' });
    givePrize(s.game, s.session, s.tix, 'a', { viewer: PANEL_VIEWER });
    expect(last(s)).toMatchObject({ text: '3 🎟 Tickets to Ann', quiet: 'Some tokens to Ann' });
    const step = last(s)!;
    setShown(s.game, s.session, 'tix', true);
    expect(stepText(step, true)).toBe('Some tokens to Ann');
    // Given while it's shown: its words, kept, still don't name it.
    undoAction(s.session, s.game);
    undoAction(s.session, s.game);
    setShown(s.game, s.session, 'tix', true);
    givePrize(s.game, s.session, s.tix, 'a', { viewer: PANEL_VIEWER });
    expect(last(s)!.quiet).toBe('Some tokens to Ann');
    undoAction(s.session, s.game);
    undoAction(s.session, s.game);
    setStat(s.session, 'b', s.f.tix, 5);
    expect(givePrize(s.game, s.session, s.tix, 'b', { viewer: PANEL_VIEWER })).toEqual({ did: 'none', why: 'Bob can’t take more of that' });
  });

  it('how a button reads: the token, or for a 🔒 one in one window “a token” with its card’s words', () => {
    const s = prizeShow();
    const on = s.clue.questionSlide.elements;
    expect(prizeWords(s.f.mario, 1, PANEL_VIEWER, 'a', s.mario, on)).toBe('Mario');
    expect(prizeWords(s.f.tix, 2, PANEL_VIEWER, 'a', s.tix, on)).toBe('2 🎟 Tickets');
    for (const f of Object.values(s.f)) f.audience = 'hidden';
    expect(prizeWords(s.f.mario, 1, PANEL_VIEWER, 'a', s.mario, on)).toBe('a token (1)');
    expect(prizeWords(s.f.tix, 3, PANEL_VIEWER, 'a', s.tix, on)).toBe('some tokens (Tix)');
    expect(prizeWords(s.f.peach, 1, PANEL_VIEWER, 'a', s.peach, on)).toBe('a token');
    expect(prizeWords(s.f.mario, 1, HOST_VIEWER, 'a', s.mario, on)).toBe('Mario');
  });
});

describe('one of a kind moved to whoever won it, and a give taken back', () => {
  const held = (s: Show) => ['a', 'b', 'c'].filter((p) => tokenCount(s.game, s.session, p, s.f.mario) > 0);
  /** Bob held Mario; Cy won it on this tile, so it was moved to them. */
  function moved() {
    const s = prizeShow();
    setStat(s.session, 'b', s.f.mario, 1);
    const ask = { item: 'p-mario', clue: s.clue.id };
    expect(prizeStands(s.game, s.session, ask)).toBe(true);
    expect(movePrize(s.game, s.session, ask, 'b', 'c', s.f.mario, HOST_VIEWER)).toBeNull();
    return { ...s, ask };
  }
  const back = (s: Show, item: string) => takePrizeBack(s.game, s.session, item, prizeGiven(s.session, item).at(-1)!.at);

  it('movePrize: one step, the entry noting who it came from; then nothing is left to ask about', () => {
    const s = moved();
    expect(held(s)).toEqual(['c']);
    expect(s.session.actionLog).toHaveLength(1);
    expect(last(s)!.text).toBe('Mario to Cy, from Bob');
    expect(prizeGiven(s.session, 'p-mario')[0]).toMatchObject({ to: 'c', from: 'b', n: 1 });
    expect(prizeStands(s.game, s.session, s.ask)).toBe(false);
    undoAction(s.session, s.game);
    expect(held(s)).toEqual(['b']);
    expect(prizeGiven(s.session, 'p-mario')).toEqual([]);
    expect(prizeStands(s.game, s.session, s.ask)).toBe(true);
    backToBoard(s.session, s.game, { markUsed: false });
    expect(prizeStands(s.game, s.session, s.ask)).toBe(false);
  });

  it('its ✓ gives it back to who it came from, in one step', () => {
    const s = moved();
    expect(prizeGoesBackTo(s.game, s.session, prizeGiven(s.session, 'p-mario')[0])).toBe('b');
    expect(back(s, 'p-mario')).toBeNull();
    expect(held(s)).toEqual(['b']);
    expect(last(s)!.text).toBe('Mario back to Bob, from Cy');
    expect(prizeGiven(s.session, 'p-mario')).toEqual([]);
    expect(s.session.actionLog).toHaveLength(2);
    undoAction(s.session, s.game);
    expect(held(s)).toEqual(['c']);
    expect(prizeGiven(s.session, 'p-mario')).toHaveLength(1);
  });

  it('to nobody once they have left; a 🔒 one never says who it came from', () => {
    const s = moved();
    removePlayer(s.session, 'b');
    expect(back(s, 'p-mario')).toBeNull();
    expect(held(s)).toEqual([]);
    expect(last(s)!.text).toBe('Mario back from Cy');
    const q = prizeShow();
    q.f.mario.audience = 'hidden';
    setStat(q.session, 'b', q.f.mario, 1);
    movePrize(q.game, q.session, { item: 'p-mario', clue: q.clue.id }, 'b', 'c', q.f.mario, PANEL_VIEWER);
    expect(last(q)!.quiet).toBe('A token to Cy');
    back(q, 'p-mario');
    expect(last(q)!.quiet).toBe('A token back from Cy');
  });

  it('Shift+click (move): a held one of a kind moves in one step, noting who it came from; its ✓ gives it back', () => {
    const s = prizeShow();
    setStat(s.session, 'b', s.f.mario, 1);
    expect(givePrize(s.game, s.session, s.mario, 'c', { ...host, move: true })).toEqual({ did: 'given' });
    expect(held(s)).toEqual(['c']);
    expect(s.session.actionLog).toHaveLength(1);
    expect(last(s)!.text).toBe('Mario to Cy, from Bob');
    expect(prizeGiven(s.session, 'p-mario')[0]).toMatchObject({ to: 'c', from: 'b', n: 1 });
    expect(back(s, 'p-mario')).toBeNull();
    expect(held(s)).toEqual(['b']);
    // (Its ✓ undone, then the move: Ctrl+Z puts it back with Bob too.)
    undoAction(s.session, s.game);
    undoAction(s.session, s.game);
    expect(held(s)).toEqual(['b']);
    expect(prizeGiven(s.session, 'p-mario')).toEqual([]);
  });

  it('move on any other prize is a plain give; a holder who left: still not given; a refusal says why', () => {
    const s = prizeShow();
    expect(givePrize(s.game, s.session, s.peach, 'a', { ...host, move: true })).toEqual({ did: 'given' });
    expect(last(s)!.text).toBe('Peach to Ann');
    expect(prizeGiven(s.session, 'p-peach')[0].from).toBeUndefined();
    givePrize(s.game, s.session, s.tix, 'a', { ...host, move: true });
    expect(last(s)!.text).toBe('3 🎟 Tickets to Ann');
    setStat(s.session, 'b', s.f.mario, 1);
    removePlayer(s.session, 'b');
    const steps = s.session.actionLog!.length;
    expect(givePrize(s.game, s.session, s.mario, 'a', { ...host, move: true })).toEqual({ did: 'none', why: 'Bob has Mario: not given' });
    expect(s.session.actionLog).toHaveLength(steps);
    // (Never past the giver's min: nothing moves, and the toast says why.)
    const q = prizeShow();
    setStat(q.session, 'b', q.f.mario, 1);
    q.f.mario.min = 1;
    const got = givePrize(q.game, q.session, q.mario, 'c', { ...host, move: true });
    expect(got).toEqual({ did: 'none', why: 'Bob has no Mario to give' });
    expect(held(q)).toEqual(['b']);
  });

  it('move in one window: a 🔒 one’s quiet words name neither the token nor who had it', () => {
    const s = prizeShow();
    s.f.mario.audience = 'hidden';
    setStat(s.session, 'b', s.f.mario, 1);
    expect(givePrize(s.game, s.session, s.mario, 'c', { viewer: PANEL_VIEWER, move: true })).toEqual({ did: 'given' });
    expect(last(s)!.quiet).toBe('A token to Cy');
    expect(stepText(last(s)!, true)).toBe('A token to Cy');
  });

  it('move in one window: refused at the holder’s min, a 🔒 one’s toast never says who holds it', () => {
    const s = prizeShow();
    s.f.mario.audience = 'hidden';
    s.f.mario.min = 1;
    setStat(s.session, 'b', s.f.mario, 1);
    const steps = s.session.actionLog?.length ?? 0;
    const got = givePrize(s.game, s.session, s.mario, 'c', { viewer: PANEL_VIEWER, move: true });
    expect(got).toEqual({ did: 'none', why: 'That token can’t move' });
    expect(got.did === 'none' && got.why).not.toContain('Bob');
    expect(held(s)).toEqual(['b']);
    expect(s.session.actionLog?.length ?? 0).toBe(steps);
  });

  it('a plain give goes to nobody, as many as they still hold', () => {
    const s = prizeShow();
    givePrize(s.game, s.session, s.tix, 'a', host);
    setStat(s.session, 'a', s.f.tix, 2);
    expect(back(s, 'p-tix')).toBeNull();
    expect(last(s)!.text).toBe('2 🎟 Tickets back from Ann');
    expect(tokenCount(s.game, s.session, 'a', s.f.tix)).toBe(0);
    expect(prizeLeft(s.session, s.tix, s.f.tix)).toBe(3);
  });

  it('a receiver who holds none of it any more: nothing moves, the prize is on offer again; one who left keeps it', () => {
    const s = prizeShow();
    givePrize(s.game, s.session, s.mario, 'a', host);
    setStat(s.session, 'a', s.f.mario, 0);
    setStat(s.session, 'b', s.f.mario, 1);
    expect(back(s, 'p-mario')).toBe('Ann no longer has it: nothing taken back');
    expect(held(s)).toEqual(['b']);
    expect(prizeGiven(s.session, 'p-mario')).toEqual([]);
    undoAction(s.session, s.game);
    expect(prizeGiven(s.session, 'p-mario')).toHaveLength(1);
    removePlayer(s.session, 'a');
    expect(back(s, 'p-mario')).toBeNull();
    expect(prizeGiven(s.session, 'p-mario')).toHaveLength(1);
  });
});

describe('a prize not out yet: the 🏦 Bank holds it back in one window', () => {
  it('a prize token nobody holds is held back, covered or not, its tile played or not', () => {
    const s = prizeShow(false);
    // (Mario is under a card, Peach in plain sight; the tile isn't open.)
    expect(prizeNotOut(s.game, s.session, s.f.mario)).toBe(true);
    expect(prizeNotOut(s.game, s.session, s.f.peach)).toBe(true);
    openClue(s.session, PRIZE_REF, s.game);
    expect(prizeNotOut(s.game, s.session, s.f.peach)).toBe(true);
    closeClue(s.session, s.game);
    expect(prizeNotOut(s.game, s.session, s.f.peach)).toBe(true);
  });

  it('a plain count a card gives is never held back, nor a token nothing gives, nor the game’s own', () => {
    const s = prizeShow();
    expect(prizeNotOut(s.game, s.session, s.f.tix)).toBe(false);
    const luigi: StatField = { ...newStatField('Luigi'), id: 'luigi', min: 0, unique: true };
    s.game.statFields!.push(luigi);
    expect(prizeNotOut(s.game, s.session, luigi)).toBe(false);
    const pot = { ...newStatField('Pot'), id: 'pot', owner: 'game' as const };
    s.game.statFields!.push(pot);
    s.mario.gives = { token: 'pot' };
    expect(prizeNotOut(s.game, s.session, pot)).toBe(false);
  });

  it('held by anyone (one taken out of the game too), or given as a prize this show, it is listed', () => {
    const s = prizeShow();
    setStat(s.session, 'b', s.f.mario, 1);
    expect(prizeNotOut(s.game, s.session, s.f.mario)).toBe(false);
    removePlayer(s.session, 'b', s.game);
    expect(prizeNotOut(s.game, s.session, s.f.mario)).toBe(false);
    // Peach given, then taken back by hand (no player holds it, but it was out on stream).
    givePrize(s.game, s.session, s.peach, 'a', host);
    setStat(s.session, 'a', s.f.peach, 0);
    expect(tokenCount(s.game, s.session, 'a', s.f.peach)).toBe(0);
    expect(prizeNotOut(s.game, s.session, s.f.peach)).toBe(false);
  });

  it('held back from a list the panel names (the Bank, ＋ Token… on a card) only in its on-stream eyes, and never a 🔒 one', () => {
    const s = prizeShow(false);
    expect(prizeHeldBack(s.game, s.session, s.f.mario, PANEL_VIEWER, 'a')).toBe(true);
    expect(prizeHeldBack(s.game, s.session, s.f.mario, HOST_VIEWER, 'a')).toBe(false);
    expect(prizeHeldBack(s.game, s.session, s.f.tix, PANEL_VIEWER, 'a')).toBe(false);
    // (A 🔒 one is “🔒 Token 1” there: it names nothing, and leaving it out would say nobody has it.)
    s.f.mario.audience = 'hidden';
    expect(prizeHeldBack(s.game, s.session, s.f.mario, PANEL_VIEWER, 'a')).toBe(false);
    s.f.peach.audience = 'holder';
    expect(prizeHeldBack(s.game, s.session, s.f.peach, PANEL_VIEWER, 'a')).toBe(false);
    setStat(s.session, 'b', s.f.mario, 1);
    s.f.mario.audience = 'sheet';
    expect(prizeHeldBack(s.game, s.session, s.f.mario, PANEL_VIEWER, 'a')).toBe(false);
  });
});

describe('what the rest of the show asks', () => {
  it('prizeGivenHere and prizeGivenTo: on this visit only, not once taken back; again after ↶ Reopen as it was', () => {
    const s = prizeShow();
    const id = s.clue.id;
    const taken = () => takePrizeBack(s.game, s.session, 'p-peach', prizeGiven(s.session, 'p-peach')[0].at);
    expect(prizeGivenHere(s.session, id)).toBe(false);
    givePrize(s.game, s.session, s.peach, 'a', host);
    expect(prizeGivenHere(s.session, id)).toBe(true);
    expect(prizeGivenTo(s.session, id, 'a')).toBe(true);
    expect(prizeGivenTo(s.session, id, 'b')).toBe(false);
    expect(prizeGivenHere(s.session, 'another')).toBe(false);
    closeClue(s.session, s.game);
    expect(reopenClue(s.session, s.game, id)).toBe(true);
    expect(prizeGivenHere(s.session, id)).toBe(true);
    // ↩ Put back, and opened again later: a visit of its own, the prize still taken.
    backToBoard(s.session, s.game, { markUsed: false });
    openClue(s.session, PRIZE_REF, s.game);
    const opened = s.session.clueAt!;
    s.session.clueAt = opened + 1000;
    expect(prizeGivenHere(s.session, id)).toBe(false);
    expect(prizeGivenTo(s.session, id, 'a')).toBe(false);
    expect(prizeLeft(s.session, s.peach, s.f.peach)).toBe(0);
    s.session.clueAt = opened;
    taken();
    givePrize(s.game, s.session, s.peach, 'b', host);
    expect(prizeGivenTo(s.session, id, 'b')).toBe(true);
    taken();
    expect(prizeGivenTo(s.session, id, 'b')).toBe(false);
  });

  it('prizesSaid: at most three, then how many more; masked in one window; nothing for a tile that gave none', () => {
    const s = prizeShow();
    const said = (viewer = HOST_VIEWER) => prizesSaid(s.game, s.session, s.clue.id, viewer);
    expect(said()).toBe('');
    givePrize(s.game, s.session, s.mario, 'a', host);
    givePrize(s.game, s.session, s.peach, 'b', host);
    expect(said()).toBe('Mario to Ann, Peach to Bob');
    s.f.mario.audience = 'hidden';
    expect(said(PANEL_VIEWER)).toBe('a token to Ann, Peach to Bob');
    s.tix.gives!.qty = 12;
    for (const p of ['a', 'b', 'c']) givePrize(s.game, s.session, s.tix, p, host);
    expect(said()).toMatch(/^(.+ to \w+, ){2}.+ to \w+ and 2 more$/);
  });
});

describe('the record in a kept show', () => {
  it('is read back, what isn’t an entry left out; a new show starts with none', () => {
    const s = prizeShow();
    givePrize(s.game, s.session, s.peach, 'a', host);
    const good = prizeGiven(s.session, 'p-peach')[0];
    const load = (prizes?: unknown) => {
      const saved = clone(s.session) as unknown as Record<string, unknown>;
      if (prizes !== undefined) saved.prizes = prizes;
      const session = saved as unknown as typeof s.session;
      migrateSession(session, s.game);
      return session;
    };
    expect(load().prizes).toEqual({ 'p-peach': [good] });
    expect(
      load({
        'p-peach': [good, { ...good, n: 0 }, { ...good, n: 1.5 }, { ...good, to: 4 }, { ...good, at: 'x' }, null],
        'p-mario': [{ ...good, from: 7 }],
        'p-tix': 'x',
        'p-dud': [],
      }).prizes,
    ).toEqual({ 'p-peach': [good], 'p-mario': [good] });
    for (const bad of ['x', [], {}, { a: [] }]) expect(load(bad).prizes).toBeUndefined();
    expect(newSession(s.game).prizes).toBeUndefined();
  });

  it('a step saved before the part existed goes back with the prizes as they are', () => {
    const s = prizeShow();
    givePrize(s.game, s.session, s.peach, 'a', host);
    const was = prizeGiven(s.session, 'p-peach');
    // (An older app's step: its parts, with no `prizes` among them.)
    s.session.actionLog!.push({ id: 'old', ts: 1, text: 'Old', round: 0, before: JSON.stringify({ stock: {} }) });
    undoAction(s.session, s.game);
    expect(prizeGiven(s.session, 'p-peach')).toEqual(was);
  });
});

describe('the other slides: a Slides round, the Final, a tile’s answer, a board game zone’s screen (HOST-UX-SPEC 2.4)', () => {
  /** A show of prizeShow's game with a Slides round and a board game added after its board, and the Final last. */
  function others() {
    const s = prizeShow(false);
    const sr = newSlidesRound('Intro');
    sr.questionSlide = { background: {}, elements: [{ ...newImageEl('s1'), id: 's-peach', gives: { token: 'peach' } }] };
    sr.extraSlides = [{ id: 'sr2', background: {}, elements: [{ ...newImageEl('s2'), id: 's-mario', cover: { look: 'card' }, gives: { token: 'mario' } }] }];
    const bg = newBoardGameRound('Race');
    bg.zones = [{ id: 'z1', name: 'Jail', slide: { background: {}, elements: [{ ...newTextEl('Tickets'), id: 'z-tix', gives: { token: 'tix' } }] } }];
    const fin = s.game.rounds.find((r) => r.mode === 'final') as FinalRound;
    fin.questionSlide.elements.push({ ...newImageEl('f1'), id: 'f-q', gives: { token: 'mario' } });
    fin.answerSlide.elements.push({ ...newImageEl('f2'), id: 'f-a', gives: { token: 'peach' } });
    s.game.rounds.splice(1, 0, sr, bg);
    return { ...s, sr, bg, fin };
  }

  it('a Slides round’s slide while it’s on, a covered one once it’s shown; noted under the moment’s key, not a tile’s', () => {
    const s = others();
    s.session.phase = 'slides';
    s.session.currentRound = 1;
    s.session.slide = 0;
    expect(here(s)).toEqual(['s-peach']);
    expect(prizeHome(s.game, s.session)?.key).toBe(`s:${s.sr.id}:0`);
    s.session.slide = 1;
    expect(here(s)).toEqual([]);
    putItemShown(s.session, 's-mario', true);
    expect(here(s)).toEqual(['s-mario']);
    // (Nobody selected and no tile: the group asks; the first selected gets it.)
    expect(prizeReceiver(s.game, s.session, [])).toBeUndefined();
    expect(prizeReceiver(s.game, s.session, ['b'])).toBe('b');
    expect(givePrize(s.game, s.session, s.sr.extraSlides![0].elements[0], 'b', host)).toEqual({ did: 'given' });
    expect(prizeGiven(s.session, 's-mario')).toEqual([{ clue: `s:${s.sr.id}:sr2`, to: 'b', token: 'mario', n: 1, at: expect.any(Number) }]);
    expect(prizeGivenHere(s.session, s.clue.id)).toBe(false);
    expect(prizeStands(s.game, s.session, { item: 's-mario', clue: `s:${s.sr.id}:sr2` })).toBe(false);
    expect(prizeStands(s.game, s.session, { item: 's-peach', clue: `s:${s.sr.id}:sr2` })).toBe(false);
    s.session.slide = 0;
    expect(prizeStands(s.game, s.session, { item: 's-peach', clue: `s:${s.sr.id}:0` })).toBe(true);
    // (Its title card: nothing.)
    s.session.intro = { stage: 'title' } as never;
    expect(here(s)).toEqual([]);
  });

  it('the Final’s question and its answer, nothing at its wagers; the showing changes with the step', () => {
    const s = others();
    s.session.phase = 'final';
    s.session.currentRound = 3;
    s.session.finalStep = 'wagers';
    expect(here(s)).toEqual([]);
    s.session.finalStep = 'question';
    expect(here(s)).toEqual(['f-q']);
    const q = prizeShowing(s.game, s.session, newLive());
    s.session.finalStep = 'answer';
    expect(here(s)).toEqual(['f-a']);
    expect(prizeShowing(s.game, s.session, newLive())).not.toBe(q);
    expect(givePrize(s.game, s.session, s.fin.answerSlide.elements.at(-1)!, 'c', host)).toEqual({ did: 'given' });
    expect(prizeGiven(s.session, 'f-a')[0].clue).toBe(`fa:${s.fin.id}`);
  });

  it('a tile’s answer slide once it’s up, noted under the tile', () => {
    const s = prizeShow();
    s.clue.answerSlide.elements.push({ ...newImageEl('a1'), id: 'a-mario', gives: { token: 'mario' } });
    expect(here(s)).toEqual(['p-peach']);
    s.session.revealed = true;
    expect(here(s)).toEqual(['a-mario']);
    givePrize(s.game, s.session, s.clue.answerSlide.elements.at(-1)!, 'a', host);
    expect(prizeGiven(s.session, 'a-mario')[0].clue).toBe(s.clue.id);
    expect(prizesSaid(s.game, s.session, s.clue.id, HOST_VIEWER)).toBe('Mario to Ann');
    expect(prizeStands(s.game, s.session, { item: 'a-mario', clue: s.clue.id })).toBe(false);
  });

  it('a zone’s screen while it’s on screen, given to whose turn it is; never the board’s backdrop', () => {
    const s = others();
    s.session.phase = 'boardgame';
    s.session.currentRound = 2;
    const bs = ensureBoard(s.session, s.game, s.bg);
    expect(here(s)).toEqual([]);
    bs.zoneShown = 'z1';
    expect(here(s)).toEqual(['z-tix']);
    expect(prizeHome(s.game, s.session)?.key).toBe('zone:z1');
    bs.turn = bs.order.indexOf('b');
    expect(prizeReceiver(s.game, s.session, [])).toBe('b');
    expect(prizeReceiver(s.game, s.session, ['c'])).toBe('c');
    givePrize(s.game, s.session, s.bg.zones[0].slide.elements[0], 'b', host);
    expect(prizeGiven(s.session, 'z-tix')[0]).toMatchObject({ clue: 'zone:z1', to: 'b', token: 'tix', n: 1 });
    bs.zoneShown = null;
    expect(here(s)).toEqual([]);
  });

  it('nothing on a 💰 Everyone wagers tile played as a Final, nor the tiebreaker', () => {
    const s = prizeShow(false);
    s.clue.wager = true;
    s.session.phase = 'final';
    s.session.final = { roundId: s.clue.id } as never;
    s.session.finalStep = 'question';
    expect(prizeHome(s.game, s.session)).toBeUndefined();
    s.session.phase = 'tiebreaker';
    s.game.tiebreaker = {
      questionSlide: { background: {}, elements: [{ ...newImageEl('t'), id: 't-1', gives: { token: 'peach' } }] },
      answerSlide: textSlide(''),
    } as never;
    expect(here(s)).toEqual([]);
    expect(prizeHome(s.game, s.session)).toBeUndefined();
  });
});
