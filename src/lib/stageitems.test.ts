// Items the host puts on the stage during the game, and covered items (stageitems.ts).
import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import { migrateGame, newId, newImageEl, newTextEl, SLIDE_H, SLIDE_W, type BoardRound, type SlideElement } from './model';
import { backToBoard, newSession, openClue, rebaseSession, reveal, stepSlide } from './session';
import { runAction } from './actions';
import { newLive } from './live';
import { textSlide } from './model';
import { addClueSlide, clone, deleteClueSlide, duplicateClueSlide, insertClueSlide, moveClueSlide } from './ops';
import { logged, redoAction, startStep, undoAction } from './toolset';
import {
  addItem,
  asStageItem,
  centredAt,
  coverLabel,
  coveredNow,
  duplicateItem,
  findItem,
  isBoardMoment,
  isCovered,
  itemNoun,
  itemsOnStage,
  liveTextItem,
  liveVideoItem,
  clampOnStage,
  movedBy,
  pinItem,
  pointInBox,
  removeItem,
  resizedBy,
  restack,
  restackAmong,
  rotatedTo,
  setCover,
  setUncovered,
  slideHolder,
  slideOnStage,
  roundSlideOnStage,
  textSized,
  TEXT_SIZES,
  STAGE_EVERY,
  stageMediaIds,
  stageMoment,
  toStage,
} from './stageitems';

function played() {
  const game = jeopardyGame();
  const round = game.rounds[0] as BoardRound;
  const clue = round.categories[0].clues[0];
  clue.extraSlides = [{ id: newId(), background: {}, elements: [] }];
  const session = newSession(game);
  return { game, round, clue, session };
}

describe('stageMoment', () => {
  it('names each moment of a clue by the clue, its slide and its answer', () => {
    const { game, round, clue, session } = played();
    session.intro = null;
    session.phase = 'board';
    expect(stageMoment(session, game)).toBe(`board:${round.id}`);
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    expect(stageMoment(session, game)).toBe(`q:${clue.id}:0`);
    stepSlide(session, game, 1);
    expect(stageMoment(session, game)).toBe(`q:${clue.id}:${clue.extraSlides![0].id}`);
    reveal(session);
    expect(stageMoment(session, game)).toBe(`a:${clue.id}`);
    backToBoard(session, game);
    expect(stageMoment(session, game)).toBe(`board:${round.id}`);
  });

  it("gives a Daily Double's splash, PARTNER UP! and a round's title card their own moments", () => {
    const { game, round, clue, session } = played();
    session.intro = { stage: 'title', revealed: 0 };
    expect(stageMoment(session, game)).toBe(`title:${round.id}`);
    session.intro = { stage: 'fill', revealed: 0 };
    expect(stageMoment(session, game)).toBe(`board:${round.id}`);
    session.intro = null;
    clue.type = 'dailyDouble';
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    expect(stageMoment(session, game)).toBe(`dd:${clue.id}`);
    session.dd = { stage: 'question' };
    expect(stageMoment(session, game)).toBe(`q:${clue.id}:0`);
    session.dd = null;
    session.partner = { clue: clue.id, stage: 'pick', giver: 'partner' };
    expect(stageMoment(session, game)).toBe(`pair:${clue.id}`);
  });

  it("names the Final's steps, the tiebreaker and the end, and leaves RPG and board games out", () => {
    const { game, session } = played();
    const fin = game.rounds[1];
    session.currentRound = 1;
    session.phase = 'final';
    session.finalStep = 'wagers';
    expect(stageMoment(session, game)).toBe(`fw:${fin.id}`);
    session.finalStep = 'question';
    expect(stageMoment(session, game)).toBe(`fq:${fin.id}:0`);
    session.finalStep = 'answer';
    expect(stageMoment(session, game)).toBe(`fa:${fin.id}`);
    session.finalStep = 'reveal';
    expect(stageMoment(session, game)).toBe(`fr:${fin.id}`);
    session.phase = 'end';
    expect(stageMoment(session, game)).toBe('end');
    session.phase = 'tiebreaker';
    expect(stageMoment(session, game)).toBe('tb:0');
    session.tiebreakerRevealed = true;
    expect(stageMoment(session, game)).toBe('tb:a');
    session.phase = 'rpg';
    expect(stageMoment(session, game)).toBeNull();
    session.phase = 'boardgame';
    expect(stageMoment(session, game)).toBeNull();
  });
});

describe('items on the stage', () => {
  const text = (t = 'Hi') => liveTextItem(t);

  it('adds above what is on stage, and shows the ones on every screen with the moment’s own', () => {
    const { session } = played();
    const a = text('A');
    const b = text('B');
    const every = text('Pinned');
    addItem(session, 'board:r', a);
    addItem(session, 'board:r', b);
    addItem(session, STAGE_EVERY, every);
    expect(b.zIndex).toBeGreaterThan(a.zIndex);
    expect(every.zIndex).toBeGreaterThan(b.zIndex);
    expect(itemsOnStage(session, 'board:r').map((e) => e.id)).toEqual([every.id, a.id, b.id]);
    expect(itemsOnStage(session, 'end').map((e) => e.id)).toEqual([every.id]);
    expect(itemsOnStage(session, null)).toEqual([]);
  });

  it('removes, duplicates, restacks and pins', () => {
    const { session } = played();
    const a = text('A');
    const b = text('B');
    addItem(session, 'k', a);
    addItem(session, 'k', b);
    const c = duplicateItem(session, a.id, 'k')!;
    expect(c.id).not.toBe(a.id);
    expect(c.x).toBe(a.x + 40);
    expect(c.zIndex).toBeGreaterThan(b.zIndex);
    expect(restack(session, a.id, 'k', 'front')).toBe(true);
    expect(a.zIndex).toBeGreaterThan(c.zIndex);
    expect(restack(session, a.id, 'k', 'back')).toBe(true);
    expect(a.zIndex).toBeLessThan(Math.min(b.zIndex, c.zIndex));
    expect(a.zIndex).toBeGreaterThanOrEqual(1);
    expect(pinItem(session, b.id, 'k', true)).toBe(true);
    expect(findItem(session, b.id)?.key).toBe(STAGE_EVERY);
    expect(pinItem(session, b.id, 'k', true)).toBe(false);
    expect(pinItem(session, b.id, 'other', false)).toBe(true);
    expect(findItem(session, b.id)?.key).toBe('other');
    setUncovered(session, a.id, true);
    expect(removeItem(session, a.id)).toBe(true);
    expect(session.reveals?.[`item:${a.id}`]).toBeUndefined();
    expect(removeItem(session, a.id)).toBe(false);
    removeItem(session, c.id);
    expect(session.stageItems?.k).toBeUndefined();
  });

  it('restacks among any list: above them all, or under them all and never below 1', () => {
    const at = (...zs: number[]) => zs.map((zIndex) => ({ ...text('x'), zIndex }));
    const el = { ...text('el'), zIndex: 2 };
    const others = at(3, 7, 5);
    restackAmong(el, others, 'front');
    expect(el.zIndex).toBe(8);
    restackAmong(el, others, 'back');
    expect(el.zIndex).toBe(2);
    expect(others.map((e) => e.zIndex)).toEqual([3, 7, 5]);
    // (No room under them: they all go up one first.)
    const low = at(1, 4);
    restackAmong(el, low, 'back');
    expect(low.map((e) => e.zIndex)).toEqual([2, 5]);
    expect(el.zIndex).toBe(1);
    const zero = at(0, 0);
    restackAmong(el, zero, 'back');
    expect(zero.map((e) => e.zIndex)).toEqual([1, 1]);
    expect(el.zIndex).toBe(1);
  });
});

describe('covered items', () => {
  it('numbers covers in order unless labelled, and uncovering is the session’s', () => {
    const { session } = played();
    const els: SlideElement[] = [newTextEl('Title'), newImageEl('m1'), newImageEl('m2'), newImageEl('m3')];
    setCover(els[1], { look: 'card' });
    setCover(els[2], { look: 'blur' });
    setCover(els[3], { look: 'card', label: 'Mystery' });
    expect(coverLabel(els[1], els)).toBe('1');
    expect(coverLabel(els[2], els)).toBe('2');
    expect(coverLabel(els[3], els)).toBe('Mystery');
    expect(isCovered(els[0], session.reveals)).toBe(false);
    expect(isCovered(els[1], session.reveals)).toBe(true);
    setUncovered(session, els[1].id, true);
    expect(isCovered(els[1], session.reveals)).toBe(false);
    // (Its number stays: the other cards don't renumber as one is uncovered.)
    expect(coverLabel(els[2], els)).toBe('2');
    expect(coveredNow({ background: {}, elements: els.slice(0, 3) }, [els[3]], session.reveals).map((e) => e.id)).toEqual([els[2].id, els[3].id]);
    setUncovered(session, els[1].id, false);
    expect(session.reveals).toBeUndefined();
    setCover(els[1], null);
    expect(els[1].cover).toBeUndefined();
  });

  it('never names what is covered in a step', () => {
    expect(itemNoun({ kind: 'image' })).toBe('picture');
    expect(itemNoun({ kind: 'text', cover: { look: 'card' } })).toBe('covered text box');
  });

  it('repairs a hand-written cover and a clue’s No answer on load', () => {
    const game = jeopardyGame();
    const clue = (game.rounds[0] as BoardRound).categories[0].clues[0];
    const el = newImageEl('m');
    (el as unknown as { cover: unknown }).cover = { look: 'sparkles', label: '   ' };
    const gone = newImageEl('m');
    (gone as unknown as { cover: unknown }).cover = 'yes';
    clue.questionSlide.elements.push(el, gone);
    (clue as unknown as { noAnswer: unknown }).noAnswer = 'yes';
    const out = migrateGame(JSON.parse(JSON.stringify(game)));
    const c = (out.rounds[0] as BoardRound).categories[0].clues[0];
    const [a, b] = c.questionSlide.elements.slice(-2);
    expect(a.cover).toEqual({ look: 'card' });
    expect(b.cover).toBeUndefined();
    expect(c.noAnswer).toBeUndefined();
  });
});

describe('dragging', () => {
  const box = { x: 100, y: 100, w: 200, h: 100, rotation: 0 };

  it('moves, keeping some of the item on the stage', () => {
    expect(movedBy(box, 50, -20)).toEqual({ x: 150, y: 80 });
    expect(movedBy(box, 5000, 0).x).toBe(SLIDE_W - 60);
    expect(movedBy(box, -5000, 0).x).toBe(60 - box.w);
  });

  it('keeps some of a turned item on the stage, by what shows of it', () => {
    // A text box (1000×220) turned a quarter: it shows 220 wide and 1000 tall around its centre.
    const turned = { x: 400, y: 400, w: 1000, h: 220, rotation: 90 };
    const left = movedBy(turned, -5000, 0);
    const cx = left.x + turned.w / 2;
    expect(cx + 110).toBe(60);
    const right = movedBy(turned, 5000, 0);
    expect(right.x + turned.w / 2 - 110).toBe(SLIDE_W - 60);
    const up = movedBy(turned, 0, -5000);
    expect(up.y + turned.h / 2 + 500).toBe(60);
    // Unturned (or turned a half): the same as before.
    expect(clampOnStage({ ...box, x: -5000 })).toEqual({ x: 60 - box.w, y: 100 });
    expect(clampOnStage({ ...box, x: -5000, rotation: 180 })).toEqual({ x: 60 - box.w, y: 100 });
    expect(clampOnStage({ x: -5000, y: 100, w: 200, h: 100 })).toEqual({ x: 60 - 200, y: 100 });
  });

  it('keeps some of a box turned any way on the stage, at a corner too', () => {
    // A little inside the spot it must cover (the box's place is rounded to whole pixels).
    const covers = (el: { x: number; y: number; w: number; h: number; rotation: number }, p: { x: number; y: number }) =>
      pointInBox({ ...el, x: el.x - 1, y: el.y - 1, w: el.w + 2, h: el.h + 2 }, p);
    // A square turned an eighth: the box around it reaches the corner long before the square does.
    const square = { x: 700, y: 300, w: 400, h: 400, rotation: 45 };
    expect(covers({ ...square, ...movedBy(square, -5000, -5000) }, { x: 60, y: 60 })).toBe(true);
    expect(covers({ ...square, ...movedBy(square, 5000, 5000) }, { x: SLIDE_W - 60, y: SLIDE_H - 60 })).toBe(true);
    // A long box turned a little, into each corner (the turn's direction matters here).
    const long = { x: 400, y: 400, w: 1000, h: 220, rotation: 30 };
    for (const [dx, dy] of [
      [-5000, -5000],
      [5000, -5000],
      [-5000, 5000],
      [5000, 5000],
    ])
      expect(covers({ ...long, ...movedBy(long, dx, dy) }, { x: dx < 0 ? 60 : SLIDE_W - 60, y: dy < 0 ? 60 : SLIDE_H - 60 })).toBe(true);
    // One with enough of it on the stage stays where it is.
    expect(clampOnStage(long)).toEqual({ x: 400, y: 400 });
    expect(clampOnStage({ ...square, x: -150, y: -150 })).toEqual({ x: -150, y: -150 });
  });

  it('resizes from a corner or a side, the opposite one staying put', () => {
    expect(resizedBy(box, 1, 1, 100, 50, false)).toEqual({ x: 100, y: 100, w: 300, h: 150 });
    expect(resizedBy(box, -1, 0, 50, 999, false)).toEqual({ x: 150, y: 100, w: 150, h: 100 });
    // Keeping the shape: the bigger change leads.
    expect(resizedBy(box, 1, 1, 200, 0, true)).toEqual({ x: 100, y: 100, w: 400, h: 200 });
    // Shrinking straight in from the corner shrinks it, the same shape.
    expect(resizedBy(box, 1, 1, -100, 0, true)).toEqual({ x: 100, y: 100, w: 100, h: 50 });
    // Never smaller than the smallest size.
    expect(resizedBy(box, 1, 1, -1000, -1000, false).w).toBe(24);
  });

  it('resizes a turned item along its own axes', () => {
    const turned = { ...box, rotation: 90 };
    // Turned a quarter, its width runs down the stage: dragging the right handle down widens it.
    const r = resizedBy(turned, 1, 0, 0, 100, false);
    expect(r.w).toBe(300);
    expect(r.h).toBe(100);
  });

  it('turns by the knob, settling on quarter turns or snapping to 15°', () => {
    const c = { x: 200, y: 150 };
    expect(rotatedTo(box, { x: c.x, y: c.y - 100 }, { x: c.x + 100, y: c.y }, false)).toBe(90);
    expect(rotatedTo(box, { x: c.x, y: c.y - 100 }, { x: c.x + 3, y: c.y - 100 }, false)).toBe(0);
    expect(rotatedTo(box, { x: c.x, y: c.y - 100 }, { x: c.x + 100, y: c.y - 60 }, true) % 15).toBe(0);
  });

  it('centres a new item on a point, inside the stage', () => {
    expect(centredAt({ x: 960, y: 540 }, 200, 100)).toEqual({ x: 860, y: 490 });
    expect(centredAt({ x: 0, y: 0 }, 200, 100)).toEqual({ x: 0, y: 0 });
    expect(centredAt(undefined, 200, 100)).toEqual({ x: 860, y: 490 });
  });

  it('finds a point on a box, turned with it', () => {
    // A wide box, its centre at (200, 150).
    expect(pointInBox(box, { x: 290, y: 150 })).toBe(true);
    expect(pointInBox(box, { x: 200, y: 195 })).toBe(true);
    expect(pointInBox(box, { x: 310, y: 150 })).toBe(false);
    expect(pointInBox(box, { x: 200, y: 210 })).toBe(false);
    // A quarter turn: it stands tall, so a point beside the centre but in its unturned width misses, and one above hits.
    const tall = { ...box, rotation: 90 };
    expect(pointInBox(tall, { x: 290, y: 150 })).toBe(false);
    expect(pointInBox(tall, { x: 200, y: 240 })).toBe(true);
    expect(pointInBox(tall, { x: 200, y: 60 })).toBe(true);
    // An eighth of a turn: the unturned box's corner is off it, its own corner now points straight up, and its edge is
    // the diagonal's halfway point (about 35 from the centre along it).
    const square = { x: 100, y: 100, w: 100, h: 100, rotation: 45 };
    expect(pointInBox(square, { x: 103, y: 103 })).toBe(false);
    expect(pointInBox(square, { x: 150, y: 150 - 70 })).toBe(true);
    expect(pointInBox(square, { x: 150 + 34, y: 150 + 34 })).toBe(true);
    expect(pointInBox(square, { x: 150 + 36, y: 150 + 36 })).toBe(false);
  });

  it('turns a pointer on screen into stage pixels', () => {
    const screen = { left: 10, top: 20, width: SLIDE_W / 2, height: 540 };
    expect(toStage(screen, { clientX: 10, clientY: 20 })).toEqual({ x: 0, y: 0 });
    expect(toStage(screen, { clientX: 10 + SLIDE_W / 4, clientY: 20 + 270 })).toEqual({ x: SLIDE_W / 2, y: 540 });
  });
});

describe('undo', () => {
  it('undoes and redoes putting an item on, moving it and uncovering, one step each', () => {
    const { session } = played();
    const el = liveTextItem('Hello');
    logged(session, 'Put a text box on the stage', () => addItem(session, 'k', el));
    const x0 = el.x;
    const done = startStep(session);
    findItem(session, el.id)!.el.x += 100;
    done('Move a text box');
    logged(session, 'Uncover an item', () => setUncovered(session, 'slide-el', true));
    expect(session.actionLog?.map((a) => a.text)).toEqual(['Put a text box on the stage', 'Move a text box', 'Uncover an item']);
    undoAction(session);
    expect(session.reveals?.['item:slide-el']).toBeUndefined();
    undoAction(session);
    expect(findItem(session, el.id)?.el.x).toBe(x0);
    undoAction(session);
    expect(findItem(session, el.id)).toBeNull();
    redoAction(session);
    expect(findItem(session, el.id)).not.toBeNull();
  });

  it('keeps the files of pictures on the stage and in the steps Undo can bring back', () => {
    const { session } = played();
    const a = newImageEl('m-a');
    logged(session, 'Put a picture on the stage', () => addItem(session, 'k', a));
    logged(session, 'Take a picture off the stage', () => removeItem(session, a.id));
    addItem(session, 'k', newImageEl('m-b'));
    expect(stageMediaIds(session).sort()).toEqual(['m-a', 'm-b']);
  });

  it('logs nothing for a drag that moves nothing', () => {
    const { session } = played();
    addItem(session, 'k', liveTextItem('Hi'));
    startStep(session)('Move a text box');
    expect(session.actionLog ?? []).toEqual([]);
  });
});

describe('a resume with the edits', () => {
  /** A clue of two question slides, each with something on it, an item of the host's on each, one put on as a step. */
  const withItems = () => {
    const p = played();
    const { clue, session } = p;
    clue.extraSlides![0].elements = [newTextEl('Second')];
    const second = clue.extraSlides![0].id;
    const [onFirst, onSecond, onAnswer, every] = [liveTextItem('first'), liveTextItem('second'), liveTextItem('answer'), liveTextItem('every')];
    addItem(session, `q:${clue.id}:0`, onFirst);
    addItem(session, `a:${clue.id}`, onAnswer);
    addItem(session, STAGE_EVERY, every);
    logged(session, 'Put a text box on the stage', () => addItem(session, `q:${clue.id}:${second}`, onSecond));
    session.liveSlides = [`q:${clue.id}:${second}`, `a:${clue.id}`];
    return { ...p, second, onFirst, onSecond, onAnswer, every };
  };
  const ids = (session: { stageItems?: Record<string, SlideElement[]> }, key: string) => session.stageItems?.[key]?.map((e) => e.id);

  it('keeps the stage’s items as they are when the slides are the same', () => {
    const { game, clue, session, second } = withItems();
    // (A first slide with nothing on it, and no id: still the first.)
    clue.questionSlide.elements = [];
    const before = clone(session);
    rebaseSession(session, game, { ...clone(game), id: 'edited' });
    expect(session.stageItems).toEqual(before.stageItems);
    expect(session.liveSlides).toEqual(before.liveSlides);
    expect(session.actionLog).toEqual(before.actionLog);
    expect(Object.keys(session.stageItems!)).toEqual([`q:${clue.id}:0`, `a:${clue.id}`, STAGE_EVERY, `q:${clue.id}:${second}`]);
  });

  it('keeps each question slide’s items with their slide when the slides swap places', () => {
    const { game, clue, session, second, onFirst, onSecond, onAnswer, every } = withItems();
    const edited = { ...clone(game), id: 'edited' };
    const now = (edited.rounds[0] as BoardRound).categories[0].clues[0];
    // The second slide moves to the front: it loses its id, and the one that was first gets a new one.
    moveClueSlide(now, 1, -1);
    const firstNow = now.extraSlides![0].id;
    expect(firstNow).not.toBe(second);
    rebaseSession(session, game, edited);
    expect(ids(session, `q:${clue.id}:0`)).toEqual([onSecond.id]);
    expect(ids(session, `q:${clue.id}:${firstNow}`)).toEqual([onFirst.id]);
    expect(session.stageItems?.[`q:${clue.id}:${second}`]).toBeUndefined();
    // The answer's and the ones on every screen stay where they are.
    expect(ids(session, `a:${clue.id}`)).toEqual([onAnswer.id]);
    expect(ids(session, STAGE_EVERY)).toEqual([every.id]);
    expect(session.liveSlides).toEqual([`q:${clue.id}:0`, `a:${clue.id}`]);
    // Undo takes the item off the slide it's on now, and leaves the other slide's alone.
    undoAction(session, edited);
    expect(session.stageItems?.[`q:${clue.id}:0`]).toBeUndefined();
    expect(ids(session, `q:${clue.id}:${firstNow}`)).toEqual([onFirst.id]);
    redoAction(session, edited);
    expect(ids(session, `q:${clue.id}:0`)).toEqual([onSecond.id]);
  });

  it('keeps the first slide’s items with it when a slide is put before it, and drops those of a slide taken out', () => {
    const { game, clue, session, second, onFirst, onSecond } = withItems();
    const edited = { ...clone(game), id: 'edited' };
    const now = (edited.rounds[0] as BoardRound).categories[0].clues[0];
    // A new slide after the first, moved to the front; the old second slide taken out.
    addClueSlide(now, 0);
    moveClueSlide(now, 1, -1);
    now.extraSlides = now.extraSlides!.filter((sl) => sl.id !== second);
    expect(now.extraSlides).toHaveLength(1);
    rebaseSession(session, game, edited);
    expect(ids(session, `q:${clue.id}:${now.extraSlides[0].id}`)).toEqual([onFirst.id]);
    expect(session.stageItems?.[`q:${clue.id}:0`]).toBeUndefined();
    expect(
      Object.values(session.stageItems!)
        .flat()
        .some((e) => e.id === onSecond.id),
    ).toBe(false);
    expect(session.liveSlides).toEqual([`a:${clue.id}`]);
  });

  /** The clue as edited, and the game it's in. */
  const editing = (game: ReturnType<typeof played>['game']) => {
    const edited = { ...clone(game), id: 'edited' };
    return { edited, now: (edited.rounds[0] as BoardRound).categories[0].clues[0] };
  };

  it('keeps a first slide with nothing on it with its items when it swaps places with the second', () => {
    const { game, clue, session, second, onFirst, onSecond } = withItems();
    clue.questionSlide.elements = [];
    session.liveSlides = [`q:${clue.id}:0`];
    const { edited, now } = editing(game);
    moveClueSlide(now, 0, 1);
    // (It has an id now, one no slide had.)
    const firstNow = now.extraSlides![0].id;
    expect(firstNow).not.toBe(second);
    rebaseSession(session, game, edited);
    expect(ids(session, `q:${clue.id}:${firstNow}`)).toEqual([onFirst.id]);
    expect(ids(session, `q:${clue.id}:0`)).toEqual([onSecond.id]);
    expect(session.liveSlides).toEqual([`q:${clue.id}:${firstNow}`]);
    // The step Undo keeps follows too: it takes the second slide's item off where that slide is now.
    undoAction(session, edited);
    expect(session.stageItems?.[`q:${clue.id}:0`]).toBeUndefined();
    expect(ids(session, `q:${clue.id}:${firstNow}`)).toEqual([onFirst.id]);
  });

  it('leaves a first slide with nothing on it the first when an unknown slide is in its place: put before it, or itself written on, nothing says which', () => {
    // A slide put before it: its items stay with the first place (as before this rule: not guessed).
    const put = withItems();
    put.clue.questionSlide.elements = [];
    const a = editing(put.game);
    insertClueSlide(a.now, -1, { background: {}, elements: [newTextEl('New first')] });
    rebaseSession(put.session, put.game, a.edited);
    expect(ids(put.session, `q:${put.clue.id}:0`)).toEqual([put.onFirst.id]);
    expect(ids(put.session, `q:${put.clue.id}:${put.second}`)).toEqual([put.onSecond.id]);
    // A copy made of it, then the first written on: the same shape, and the items are right to stay.
    const copy = withItems();
    copy.clue.questionSlide.elements = [];
    const b = editing(copy.game);
    duplicateClueSlide(b.now, 0);
    b.now.questionSlide.elements.push(newTextEl('Written since'));
    rebaseSession(copy.session, copy.game, b.edited);
    expect(ids(copy.session, `q:${copy.clue.id}:0`)).toEqual([copy.onFirst.id]);
  });

  it('never puts items on a slide with things on it that they were never with: the first taken out and a written slide added, a later one taken out and one pasted first', () => {
    const gone = withItems();
    gone.clue.questionSlide.elements = [];
    const a = editing(gone.game);
    deleteClueSlide(a.now, 0);
    insertClueSlide(a.now, 0, { background: {}, elements: [newTextEl('Added since')] });
    rebaseSession(gone.session, gone.game, a.edited);
    expect(
      Object.values(gone.session.stageItems ?? {})
        .flat()
        .map((e) => e.id),
    ).not.toContain(gone.onFirst.id);
    expect(ids(gone.session, `q:${gone.clue.id}:0`)).toEqual([gone.onSecond.id]);
    const later = withItems();
    (later.clue.extraSlides![0] as { elements: unknown[] }).elements = [];
    const b = editing(later.game);
    deleteClueSlide(b.now, 1);
    insertClueSlide(b.now, -1, { background: {}, elements: [newTextEl('Pasted first')] });
    rebaseSession(later.session, later.game, b.edited);
    expect(
      Object.values(later.session.stageItems ?? {})
        .flat()
        .map((e) => e.id),
    ).not.toContain(later.onSecond.id);
  });

  it('leaves a first slide with nothing on it the first when a slide is added after it', () => {
    const { game, clue, session, second, onFirst, onSecond } = withItems();
    clue.questionSlide.elements = [];
    const { edited, now } = editing(game);
    // (The added slide has a new id too, and a text box: the first, written on or not, is still the first.)
    addClueSlide(now, 0);
    for (const write of [false, true]) {
      if (write) now.questionSlide.elements = [newTextEl('Written since')];
      const s = clone(session);
      rebaseSession(s, game, edited);
      expect(ids(s, `q:${clue.id}:0`)).toEqual([onFirst.id]);
      expect(s.stageItems?.[`q:${clue.id}:${now.extraSlides![0].id}`]).toBeUndefined();
      expect(ids(s, `q:${clue.id}:${second}`)).toEqual([onSecond.id]);
    }
  });

  it('follows a later slide with nothing on it to the front, but not one whose things are all gone', () => {
    const { game, clue, session, onFirst, onSecond } = withItems();
    // (The second slide has nothing on it; the first is known by its text box.)
    clue.extraSlides![0].elements = [];
    const { edited, now } = editing(game);
    moveClueSlide(now, 1, -1);
    const s = clone(session);
    rebaseSession(s, game, edited);
    expect(ids(s, `q:${clue.id}:0`)).toEqual([onSecond.id]);
    expect(ids(s, `q:${clue.id}:${now.extraSlides![0].id}`)).toEqual([onFirst.id]);
    // The same edit of a second slide that had a text box, a new one in its place: that slide was taken out.
    clue.extraSlides![0].elements = [newTextEl('Second')];
    now.questionSlide.elements = [newTextEl('Another')];
    rebaseSession(session, game, edited);
    expect(session.stageItems?.[`q:${clue.id}:0`]).toBeUndefined();
    expect(ids(session, `q:${clue.id}:${now.extraSlides![0].id}`)).toEqual([onFirst.id]);
  });

  it('guesses nothing when the slides can’t be told apart', () => {
    const all = (session: { stageItems?: Record<string, SlideElement[]> }) =>
      Object.values(session.stageItems ?? {})
        .flat()
        .map((e) => e.id);
    // Two slides with nothing on them swap places: the first stays the first, the other's items go.
    const a = withItems();
    a.clue.questionSlide.elements = [];
    a.clue.extraSlides![0].elements = [];
    const swapped = editing(a.game);
    moveClueSlide(swapped.now, 0, 1);
    rebaseSession(a.session, a.game, swapped.edited);
    expect(ids(a.session, `q:${a.clue.id}:0`)).toEqual([a.onFirst.id]);
    expect(all(a.session)).not.toContain(a.onSecond.id);
    expect(a.session.stageItems?.[`q:${a.clue.id}:${swapped.now.extraSlides![0].id}`]).toBeUndefined();
    // Another slide took the first's place, and two slides have new ids: the first slide's items go.
    const b = withItems();
    b.clue.questionSlide.elements = [];
    const two = editing(b.game);
    moveClueSlide(two.now, 0, 1);
    addClueSlide(two.now, 1);
    expect(two.now.extraSlides).toHaveLength(2);
    rebaseSession(b.session, b.game, two.edited);
    expect(ids(b.session, `q:${b.clue.id}:0`)).toEqual([b.onSecond.id]);
    expect(all(b.session)).not.toContain(b.onFirst.id);
    // A slide put before a first slide with nothing on it, itself with nothing on it: still taken for the first.
    const c = withItems();
    c.clue.questionSlide.elements = [];
    const blank = editing(c.game);
    insertClueSlide(blank.now, -1, { background: {}, elements: [] });
    rebaseSession(c.session, c.game, blank.edited);
    expect(ids(c.session, `q:${c.clue.id}:0`)).toEqual([c.onFirst.id]);
    expect(c.session.stageItems?.[`q:${c.clue.id}:${blank.now.extraSlides![0].id}`]).toBeUndefined();
  });
});

describe('pictures placed in the editor, changed during the game', () => {
  it('finds a slide’s items, or a board’s pictures, by the moment', () => {
    const { game, round, clue } = played();
    const pic = newImageEl('m');
    clue.questionSlide.elements.push(pic);
    expect(slideHolder(game, `q:${clue.id}:0`)?.get()).toContain(pic);
    expect(slideHolder(game, `q:${clue.id}:${clue.extraSlides![0].id}`)?.get()).toEqual([]);
    expect(slideHolder(game, `a:${clue.id}`)?.get()).toBe(clue.answerSlide.elements);
    const board = slideHolder(game, `board:${round.id}`)!;
    expect(board.get()).toEqual([]);
    board.set([{ ...newImageEl('d'), id: 'd1' }]);
    expect(round.decor?.map((d) => d.id)).toEqual(['d1']);
    expect(slideHolder(game, 'q:nope:0')).toBeNull();
    expect(isBoardMoment(`board:${round.id}`)).toBe(true);
    expect(isBoardMoment(`q:${clue.id}:0`)).toBe(false);
    expect(isBoardMoment(null)).toBe(false);
  });

  it('undoes and redoes a move and taking it off, the slide kept by the action log', () => {
    const { game, clue, session } = played();
    const pic = { ...newImageEl('m'), id: 'p1', x: 100 };
    clue.questionSlide.elements.push(pic);
    const key = `q:${clue.id}:0`;
    session.liveSlides = [key];
    logged(
      session,
      'Move a picture',
      () =>
        (slideHolder(game, key)!
          .get()
          .find((e) => e.id === 'p1')!.x = 500),
      game,
    );
    logged(
      session,
      'Take a picture off the slide',
      () =>
        slideHolder(game, key)!.set(
          slideHolder(game, key)!
            .get()
            .filter((e) => e.id !== 'p1'),
        ),
      game,
    );
    expect(clue.questionSlide.elements.some((e) => e.id === 'p1')).toBe(false);
    undoAction(session, game);
    expect(clue.questionSlide.elements.find((e) => e.id === 'p1')?.x).toBe(500);
    undoAction(session, game);
    expect(clue.questionSlide.elements.find((e) => e.id === 'p1')?.x).toBe(100);
    redoAction(session, game);
    expect(clue.questionSlide.elements.find((e) => e.id === 'p1')?.x).toBe(500);
  });
});

describe('textSized', () => {
  const box = { x: 460, y: 430, w: 1000, h: 220, rotation: 0, size: 80 };
  it('makes the words and their box bigger or smaller round its middle', () => {
    const big = textSized(box, 1)!;
    expect(big.size).toBe(100);
    expect([big.w, big.h]).toEqual([1250, 275]);
    expect(big.x + big.w / 2).toBe(box.x + box.w / 2);
    expect(Math.abs(big.y + big.h / 2 - (box.y + box.h / 2))).toBeLessThanOrEqual(1);
    const small = textSized(box, -1)!;
    expect(small.size).toBe(64);
    expect([small.w, small.h]).toEqual([800, 176]);
  });
  it('stops at the smallest and the biggest', () => {
    expect(textSized({ ...box, size: TEXT_SIZES.min }, -1)).toBeNull();
    expect(textSized({ ...box, size: TEXT_SIZES.max }, 1)).toBeNull();
    expect(textSized({ ...box, size: 18 }, -1)!.size).toBe(TEXT_SIZES.min);
    expect(textSized({ ...box, size: 380 }, 1)!.size).toBe(TEXT_SIZES.max);
  });
  it('never grows its box past the stage, and keeps it on the stage', () => {
    const wide = textSized({ ...box, x: 0, y: 0, w: 1800, h: 1000, size: 200 }, 1)!;
    expect(wide.w).toBe(SLIDE_W);
    expect(wide.h).toBe(1080);
    const edge = textSized({ ...box, x: 1800, y: 1000 }, 1)!;
    expect(clampOnStage({ ...edge, rotation: 0 })).toEqual({ x: edge.x, y: edge.y });
  });
});

describe('an item pasted on the stage', () => {
  it('is named by what it is, and leaves its 💠 Prize and its settings for elsewhere behind', () => {
    const prize: SlideElement = { ...newImageEl('m1', 200, 200), name: 'Doom', gives: { token: 'doom' }, cover: { look: 'card' } };
    const words: SlideElement = { ...newTextEl('A skull'), name: 'Doom', secret: true };
    asStageItem(prize);
    asStageItem(words);
    expect(prize).toMatchObject({ name: 'Picture', media: 'm1', cover: { look: 'card' } });
    expect(prize).not.toHaveProperty('gives');
    expect(words).toMatchObject({ text: 'A skull' });
    expect(words).not.toHaveProperty('name');
    expect(words).not.toHaveProperty('secret');
  });
});

describe('liveVideoItem', () => {
  it('is a video that waits, named Video, its size rounded, centred on the point and kept on the stage', () => {
    const el = liveVideoItem('m-v', { w: 480.4, h: 359.6 }, { x: 500, y: 400 });
    expect(el).toMatchObject({ kind: 'video', media: 'm-v', autoplay: false, name: 'Video', w: 480, h: 360, x: 260, y: 220 });
    // (At a corner: kept on the stage.)
    expect(liveVideoItem('m-v', { w: 480, h: 360 }, { x: 0, y: SLIDE_H })).toMatchObject({ x: 0, y: SLIDE_H - 360 });
    expect(liveVideoItem('m-v', { w: 480, h: 360 }, { x: SLIDE_W, y: 0 })).toMatchObject({ x: SLIDE_W - 480, y: 0 });
  });
});

describe('the slide on stage with a question pop-up up', () => {
  it('the pop-up’s is on top (its answer once up), the round’s beneath; put away, the round’s again', () => {
    const { game, clue, session } = played();
    openClue(session, { round: 0, cat: 0, row: 0 }, game);
    expect(slideOnStage(session, game)).toBe(clue.questionSlide);
    runAction({ game, session, live: newLive(), selected: [] }, { id: 'q', do: 'question', question: textSlide('Riddle?'), answer: textSlide('Piano') });
    const a = session.asked!;
    expect(slideOnStage(session, game)).toBe(a.q.questionSlide);
    expect(roundSlideOnStage(session, game)).toBe(clue.questionSlide);
    a.revealed = true;
    expect(slideOnStage(session, game)).toBe(a.q.answerSlide);
    session.asked = null;
    expect(slideOnStage(session, game)).toBe(clue.questionSlide);
  });
});
