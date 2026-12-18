// Pictures and text boxes the host puts on the stage during the game (any moment: the board, a clue's question slides or
// answer, a Final's steps, the end…), and covered items: a slide's or one of these, hidden from viewers behind a card or
// a blur until the host uncovers it. Pure: the play screen does the steps (undoable, see toolset.ts PARTS) and draws them.
import {
  getClue,
  newId,
  newImageEl,
  newTextEl,
  newVideoEl,
  SLIDE_H,
  SLIDE_W,
  type Clue,
  type Cover,
  type Game,
  type Id,
  type Reveals,
  type Session,
  type Slide,
  type SlideElement,
} from './model';
import { askedSlide, askedUp, clueSlideIndex, currentFinal, finalById, findClueRef, shownQuestionSlide, slidesRound } from './session';
import { forgetShown, itemHidden, putItemShown } from './hidden';
import { QUIET_NAME } from './layerlabel';

/** The key of items that show on every moment (📌 On every screen). */
export const STAGE_EVERY = '*';

/**
 * The moment on stage, as the key its items are kept under: the same in the host's and the audience window, from the
 * session alone. Null where the stage has items of its own (an RPG's screens, a board game's board).
 */
export function stageMoment(session: Session, game: Game): string | null {
  const round = game.rounds[session.currentRound];
  const rid = round?.id ?? '';
  // A round's title card (a board round's, a Final's, a slides round's).
  if (session.intro?.stage === 'title' && session.phase !== 'clue') return `title:${rid}`;
  switch (session.phase) {
    case 'rpg':
    case 'boardgame':
      return null;
    case 'end':
      return 'end';
    case 'board':
      return `board:${rid}`;
    case 'clue': {
      const clue = session.currentClue ? getClue(game, session.currentClue)?.clue : undefined;
      if (!clue) return `board:${rid}`;
      if (session.dd?.stage === 'splash') return `dd:${clue.id}`;
      if (session.partner?.stage === 'pick') return `pair:${clue.id}`;
      return session.revealed ? `a:${clue.id}` : `q:${clue.id}:${slideKey(session, clue)}`;
    }
    case 'final': {
      // (A 💰 wager tile's are its own, by its clue's id, not its board's.)
      const step = session.finalStep ?? 'wagers';
      const fin = currentFinal(session, game);
      if (step === 'question' && fin) return `fq:${fin.id}:${slideKey(session, fin)}`;
      return `f${step[0]}:${fin?.id ?? rid}`;
    }
    case 'slides': {
      const sr = slidesRound(session, game);
      return `s:${rid}:${sr ? slideKey(session, sr) : '0'}`;
    }
    case 'tiebreaker':
      return session.tiebreakerRevealed ? 'tb:a' : `tb:${game.tiebreaker ? slideKey(session, game.tiebreaker) : '0'}`;
  }
  return null;
}

/** The moment is a board round's board (`board:<round>`, stageMoment): its pictures are the board's, not a slide's. */
export const isBoardMoment = (key: string | null | undefined): boolean => key?.startsWith('board:') ?? false;

/**
 * Which question slide is on, as its items are kept: '0' for the first (it has no id), else the slide's own id, so
 * slides added, moved or taken out in the editor (a resume with the edits) keep their items.
 */
function slideKey(session: Session, holder: Pick<Clue, 'questionSlide' | 'extraSlides'>): string {
  const i = clueSlideIndex(session, holder);
  return i === 0 ? '0' : (holder.extraSlides?.[i - 1]?.id ?? String(i));
}

/**
 * The slide on stage now (a question pop-up's question or answer on top; else a clue's, a slides round's, the
 * tiebreaker's, the Final's), if any: its covered pictures are the 🙈 Hidden here row's, Q's and a click's.
 */
export function slideOnStage(session: Session, game: Game): Slide | undefined {
  // (A question pop-up up: its slide is on top, over whatever the round has on air.)
  const asked = askedUp(session);
  if (asked) return asked.revealed ? asked.q.answerSlide : askedSlide(asked);
  return roundSlideOnStage(session, game);
}

/** The round's slide on stage, under a question pop-up if one is up (see slideOnStage). */
export function roundSlideOnStage(session: Session, game: Game): Slide | undefined {
  if (session.intro?.stage === 'title' && session.phase !== 'clue') return undefined;
  const sr = session.phase === 'slides' ? slidesRound(session, game) : undefined;
  if (sr) return shownQuestionSlide(session, sr);
  if (session.phase === 'clue' && session.currentClue) {
    const clue = getClue(game, session.currentClue)?.clue;
    if (!clue || session.dd?.stage === 'splash' || session.partner?.stage === 'pick') return undefined;
    return session.revealed ? clue.answerSlide : shownQuestionSlide(session, clue);
  }
  const tb = session.phase === 'tiebreaker' ? game.tiebreaker : undefined;
  if (tb) return session.tiebreakerRevealed ? tb.answerSlide : shownQuestionSlide(session, tb);
  const fin = session.phase === 'final' ? currentFinal(session, game) : undefined;
  if (fin && session.finalStep === 'question') return shownQuestionSlide(session, fin);
  if (fin && session.finalStep === 'answer') return fin.answerSlide;
  return undefined;
}

/**
 * The files of the pictures on the stage now and in the steps Undo or Redo can bring back (a resume that changes the
 * game keeps them, as it keeps a 🤫 card's).
 */
export function stageMediaIds(session: Session): Id[] {
  const ids = new Set<Id>();
  const take = (items: Record<string, SlideElement[]> | undefined) => {
    for (const el of Object.values(items ?? {}).flat())
      if (el.kind === 'image') [el.media, el.editedMedia].forEach((id) => id && ids.add(id));
      else if (el.kind === 'video' || el.kind === 'audio') ids.add(el.media);
  };
  take(session.stageItems);
  for (const a of [...(session.actionLog ?? []), ...(session.actionRedo ?? [])])
    for (const json of [a.before, a.after])
      if (json?.includes('"stageItems"'))
        try {
          take((JSON.parse(json) as { stageItems?: Record<string, SlideElement[]> }).stageItems);
        } catch {
          /* (not a step of ours) */
        }
  return [...ids];
}

/**
 * The items placed in the editor on the moment `key` (stageMoment): a slide's elements, or a board's 🖼️ Board images
 * (`board:<round>`), in the game being played; and how to put a new list in their place. Null when it has none.
 */
export function slideHolder(game: Game, key: string): { get: () => SlideElement[]; set: (els: SlideElement[]) => void } | null {
  const [kind, a, b] = key.split(':');
  const slideIn = (holder: { questionSlide: Slide; extraSlides?: (Slide & { id: Id })[] } | undefined, k: string | undefined) =>
    !holder ? undefined : !k || k === '0' ? holder.questionSlide : holder.extraSlides?.find((x) => x.id === k);
  const of = (slide: Slide | undefined) => (slide ? { get: () => slide.elements, set: (els: SlideElement[]) => (slide.elements = els) } : null);
  const round = (id: string) => game.rounds.find((r) => r.id === id);
  const clue = (id: string) => {
    const ref = findClueRef(game, id);
    return ref ? getClue(game, ref)?.clue : undefined;
  };
  switch (kind) {
    case 'board': {
      const r = round(a);
      if (r?.mode !== 'board') return null;
      return { get: () => r.decor ?? [], set: (els) => (r.decor = els as typeof r.decor) };
    }
    case 'q':
      return of(slideIn(clue(a), b));
    case 'a':
      return of(clue(a)?.answerSlide);
    case 'fq':
      return of(slideIn(finalById(game, a), b));
    case 'fa':
      return of(finalById(game, a)?.answerSlide);
    case 's': {
      const r = round(a);
      return of(r?.mode === 'slides' ? slideIn(r, b) : undefined);
    }
    case 'tb':
      return of(a === 'a' ? game.tiebreaker?.answerSlide : slideIn(game.tiebreaker, a));
  }
  return null;
}

/** A picture placed in the editor that the host can move and edit in play: a slide's image, or a board's picture. */
export const placedPicture = (el: SlideElement): boolean => el.kind === 'image';

/** The items on stage now: those on every moment, then this moment's own (drawn in z order). */
export function itemsOnStage(session: Session, key: string | null): SlideElement[] {
  if (!key) return [];
  const items = session.stageItems ?? {};
  return [...(items[STAGE_EVERY] ?? []), ...(items[key] ?? [])];
}

/** Where an item is kept (the moment's key, or STAGE_EVERY), and the item. */
export function findItem(session: Session, id: Id): { key: string; list: SlideElement[]; el: SlideElement; i: number } | null {
  for (const [key, list] of Object.entries(session.stageItems ?? {})) {
    const i = list.findIndex((e) => e.id === id);
    if (i >= 0) return { key, list, el: list[i], i };
  }
  return null;
}

/** The highest z of the items on stage (a new one goes above them all). */
function topZ(items: SlideElement[]): number {
  return items.reduce((z, e) => Math.max(z, e.zIndex), 0);
}

/** Put an item on the moment (`key`), above every other (one on every screen shows over any moment's). */
export function addItem(session: Session, key: string, el: SlideElement): void {
  el.zIndex = topZ(Object.values(session.stageItems ?? {}).flat()) + 1;
  // (Read back after each ??=: its value is what was assigned, not the reactive copy the session keeps, so a push
  // onto it would be lost in play.)
  session.stageItems ??= {};
  session.stageItems[key] ??= [];
  session.stageItems[key].push(el);
}

/** Take an item off the stage. Returns whether it was there. */
export function removeItem(session: Session, id: Id): boolean {
  const f = findItem(session, id);
  if (!f) return false;
  f.list.splice(f.i, 1);
  if (!f.list.length) delete session.stageItems![f.key];
  forgetShown(session, `item:${id}`);
  return true;
}

/** A copy of an item, a little down and to the right, on the same moment, above the rest. Returns the copy. */
export function duplicateItem(session: Session, id: Id, now: string | null): SlideElement | null {
  const f = findItem(session, id);
  if (!f) return null;
  const copy: SlideElement = { ...JSON.parse(JSON.stringify(f.el)), id: newId() };
  Object.assign(copy, clampOnStage({ ...copy, x: copy.x + 40, y: copy.y + 40 }));
  addItem(session, f.key === STAGE_EVERY ? STAGE_EVERY : (now ?? f.key), copy);
  return copy;
}

/** Bring an item above everything on stage now, or send it behind it all. */
export function restack(session: Session, id: Id, now: string | null, to: 'front' | 'back'): boolean {
  const f = findItem(session, id);
  if (!f) return false;
  const others = itemsOnStage(session, now).filter((e) => e.id !== id);
  if (!others.length) return false;
  restackAmong(f.el, others, to);
  return true;
}

/**
 * Bring an item above `others`, or send it behind them (they're moved up one first when there's no room under them):
 * the stage's items, or a slide's or board's pictures. Never below 1: under 0 a slide's picture would go behind the
 * slide's own background, out of sight and out of reach.
 */
export function restackAmong(el: SlideElement, others: SlideElement[], to: 'front' | 'back'): void {
  if (to === 'front') return void (el.zIndex = topZ(others) + 1);
  if (Math.min(...others.map((e) => e.zIndex)) <= 1) for (const e of others) e.zIndex += 1;
  el.zIndex = Math.max(1, Math.min(...others.map((e) => e.zIndex)) - 1);
}

/** 📌 On every screen (true), or only on this moment (false): the item moves to that list. Returns whether it moved. */
export function pinItem(session: Session, id: Id, now: string | null, every: boolean): boolean {
  const f = findItem(session, id);
  if (!f || !now || (f.key === STAGE_EVERY) === every) return false;
  f.list.splice(f.i, 1);
  if (!f.list.length) delete session.stageItems![f.key];
  const to = every ? STAGE_EVERY : now;
  session.stageItems![to] ??= [];
  session.stageItems![to].push(f.el);
  return true;
}

// ---------- Covered items ----------

/** The item is covered now: it has a cover and the host hasn't uncovered it (Session.reveals, hidden.ts). */
export function isCovered(el: Pick<SlideElement, 'id' | 'cover'>, reveals: Reveals | undefined): boolean {
  return itemHidden(reveals, el);
}

/** What a cover card says: its own label, else its number among the covered items of what it's on (1, 2, 3…). */
export function coverLabel(el: Pick<SlideElement, 'id' | 'cover'>, all: Pick<SlideElement, 'id' | 'cover'>[]): string {
  if (el.cover?.label) return el.cover.label;
  const n = all.filter((e) => e.cover).findIndex((e) => e.id === el.id);
  return String(n + 1);
}

/** Cover an item (look and label kept from before, if it had them), or take its cover off (it shows as it is). */
export function setCover(el: SlideElement, cover: Cover | null): void {
  if (cover) el.cover = { ...cover };
  else delete el.cover;
}

/** Uncover (true) or cover again (false) an item: a slide's or one on the stage. */
export function setUncovered(session: Session, id: Id, open: boolean): void {
  putItemShown(session, id, open);
}

/** The covered items on stage now: the slide's, then the stage's own (in their order). */
export function coveredNow(slide: Slide | undefined, items: SlideElement[], reveals: Reveals | undefined): SlideElement[] {
  return [...(slide?.elements ?? []), ...items].filter((e) => isCovered(e, reveals));
}

/** All the items with a cover on stage now, covered or not (for the panel's row of them, in order). */
export function coverablesNow(slide: Slide | undefined, items: SlideElement[]): SlideElement[] {
  return [...(slide?.elements ?? []), ...items].filter((e) => e.cover);
}

// ---------- Making items ----------

/**
 * Keep a box on the stage: at least MIN_ON of it stays in sight, whatever its size and however it's turned. The box, as
 * it's drawn (turned), must cover the spot nearest its centre that's MIN_ON inside the stage: it's moved the least that
 * gets it there. (Not by the box around the turned one: at a corner that one can be on the stage with nothing in it.)
 */
const MIN_ON = 60;
export function clampOnStage<T extends { x: number; y: number; w: number; h: number; rotation?: number }>(el: T): { x: number; y: number } {
  const r = ((el.rotation ?? 0) * Math.PI) / 180;
  const [cos, sin] = [Math.cos(r), Math.sin(r)];
  const within = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const cx = el.x + el.w / 2;
  const cy = el.y + el.h / 2;
  // The spot to cover, from the centre, along the box's own sides.
  const dx = within(cx, MIN_ON, SLIDE_W - MIN_ON) - cx;
  const dy = within(cy, MIN_ON, SLIDE_H - MIN_ON) - cy;
  const vx = dx * cos + dy * sin;
  const vy = -dx * sin + dy * cos;
  // How far it's outside the box (along its sides), turned back to the stage's: the box moves by that.
  const ex = vx - within(vx, -el.w / 2, el.w / 2);
  const ey = vy - within(vy, -el.h / 2, el.h / 2);
  return { x: Math.round(cx + ex * cos - ey * sin - el.w / 2), y: Math.round(cy + ex * sin + ey * cos - el.h / 2) };
}

/** A box of w×h centred on a point, kept on the stage (the middle of the stage with no point). */
export function centredAt(at: { x: number; y: number } | undefined, w: number, h: number): { x: number; y: number } {
  const p = at ?? { x: SLIDE_W / 2, y: SLIDE_H / 2 };
  return { x: Math.round(Math.max(0, Math.min(SLIDE_W - w, p.x - w / 2))), y: Math.round(Math.max(0, Math.min(SLIDE_H - h, p.y - h / 2))) };
}

/** A text box typed onto the stage, where it was asked for (the middle with no point). */
export function liveTextItem(text: string, at?: { x: number; y: number }): SlideElement {
  const el = { ...newTextEl(text), size: 80, w: 1000, h: 220, uppercase: false };
  return { ...el, ...centredAt(at, el.w, el.h) };
}

/** A picture put on the stage at its size (`size`, worked out from the file), where it was dropped or asked for. */
export function livePictureItem(media: Id, size: { w: number; h: number }, at?: { x: number; y: number }): SlideElement {
  const el = newImageEl(media, Math.round(size.w), Math.round(size.h));
  // (Named, so the advanced editor's Layers list never shows its file's name: in one window it's on stream.)
  return { ...el, ...centredAt(at, el.w, el.h), name: 'Picture' };
}

/** A video put on the stage at its size (`size`, from the file), where it was dropped: it waits, paused, for the host. */
export function liveVideoItem(media: Id, size: { w: number; h: number }, at?: { x: number; y: number }): SlideElement {
  const el = { ...newVideoEl(media), w: Math.round(size.w), h: Math.round(size.h), autoplay: false };
  return { ...el, ...centredAt(at, el.w, el.h), name: QUIET_NAME.video };
}

/**
 * A copied item made one of the stage's own, as it's pasted there. Its settings for where it was (the board images, an
 * RPG screen, a tile: its 💠 Prize) stay behind: a 🤫 secret one would be on the stage with nothing to see. And it's named
 * by what it is, as one put on here is: an editor's layer name (a 🔒 token's), or its file's, would show in ⚙ Advanced
 * edit's Layers, on stream in one window.
 */
export function asStageItem(el: SlideElement): void {
  for (const k of ['behind', 'clickThrough', 'secret', 'role', 'hostNotes', 'gives', 'name'] as const) delete (el as unknown as Record<string, unknown>)[k];
  if (el.kind === 'image' || el.kind === 'video' || el.kind === 'audio') el.name = QUIET_NAME[el.kind];
}

/** The smallest and biggest a stage text box's words get from 🔠 Bigger text / 🔡 Smaller text. */
export const TEXT_SIZES = { min: 16, max: 400 } as const;

/**
 * A text box's words a step bigger (1) or smaller (-1): its size by 1.25, and its box with it, round its middle (its
 * words shrink to fit it, so a box that stayed would keep them as they were), kept on the stage. Null at the smallest
 * or biggest (nothing to do).
 */
export function textSized(
  el: Pick<SlideElement, 'x' | 'y' | 'w' | 'h' | 'rotation'> & { size: number },
  dir: 1 | -1,
): { size: number; x: number; y: number; w: number; h: number } | null {
  const size = Math.max(TEXT_SIZES.min, Math.min(TEXT_SIZES.max, Math.round(dir > 0 ? el.size * 1.25 : el.size / 1.25)));
  if (size === el.size) return null;
  const k = size / el.size;
  const w = Math.max(MIN_SIZE, Math.min(SLIDE_W, Math.round(el.w * k)));
  const h = Math.max(MIN_SIZE, Math.min(SLIDE_H, Math.round(el.h * k)));
  const at = { x: Math.round(el.x + (el.w - w) / 2), y: Math.round(el.y + (el.h - h) / 2) };
  return { size, w, h, ...clampOnStage({ ...at, w, h, rotation: el.rotation }) };
}

// ---------- Dragging ----------

type Box = { x: number; y: number; w: number; h: number; rotation: number };

/** The smallest an item gets by its handles. */
const MIN_SIZE = 24;

/** A box moved by (dx, dy) stage pixels, kept on the stage. */
export function movedBy(start: Box, dx: number, dy: number): { x: number; y: number } {
  return clampOnStage({ ...start, x: start.x + dx, y: start.y + dy });
}

/**
 * A box resized by dragging a handle (hx, hy: -1, 0 or 1 for its side) by (dx, dy) stage pixels, in the box's own turned
 * axes: the opposite side or corner stays where it is. `keep`: the shape stays (a picture's corner).
 */
export function resizedBy(start: Box, hx: -1 | 0 | 1, hy: -1 | 0 | 1, dx: number, dy: number, keep: boolean): { x: number; y: number; w: number; h: number } {
  const r = (start.rotation * Math.PI) / 180;
  const [cos, sin] = [Math.cos(r), Math.sin(r)];
  // The pointer's move in the box's own axes.
  const lx = dx * cos + dy * sin;
  const ly = -dx * sin + dy * cos;
  let w = hx ? Math.max(MIN_SIZE, start.w + hx * lx) : start.w;
  let h = hy ? Math.max(MIN_SIZE, start.h + hy * ly) : start.h;
  if (keep && hx && hy) {
    // The bigger change leads, growing or shrinking; the other follows the shape.
    const a = w / start.w;
    const b = h / start.h;
    const k = Math.abs(a - 1) >= Math.abs(b - 1) ? a : b;
    w = Math.max(MIN_SIZE, start.w * k);
    h = Math.max(MIN_SIZE, start.h * k);
  }
  // The centre moves by half the change, toward the handle (turned back into the stage's axes).
  const cx = (hx * (w - start.w)) / 2;
  const cy = (hy * (h - start.h)) / 2;
  const mx = cx * cos - cy * sin;
  const my = cx * sin + cy * cos;
  const centre = { x: start.x + start.w / 2 + mx, y: start.y + start.h / 2 + my };
  return { x: Math.round(centre.x - w / 2), y: Math.round(centre.y - h / 2), w: Math.round(w), h: Math.round(h) };
}

/** A stage point is on a box (turned with it: the point turned back into the box's own axes). */
export function pointInBox(el: Box, p: { x: number; y: number }): boolean {
  const r = (-el.rotation * Math.PI) / 180;
  const dx = p.x - (el.x + el.w / 2);
  const dy = p.y - (el.y + el.h / 2);
  const lx = dx * Math.cos(r) - dy * Math.sin(r);
  const ly = dx * Math.sin(r) + dy * Math.cos(r);
  return Math.abs(lx) <= el.w / 2 && Math.abs(ly) <= el.h / 2;
}

/** A pointer's spot in stage pixels (1920×1080), from the box the stage (or a layer of it) is drawn in on screen. */
export function toStage(box: { left: number; top: number; width: number; height: number }, e: { clientX: number; clientY: number }): { x: number; y: number } {
  return { x: ((e.clientX - box.left) / box.width) * SLIDE_W, y: ((e.clientY - box.top) / box.height) * SLIDE_H };
}

/**
 * The turn of a box whose knob was grabbed at `from` and is now at `to` (stage points), from `start` degrees: Shift-like
 * `snap` in 15° steps, else settling on a quarter turn within 4°. Between -180 and 180.
 */
export function rotatedTo(start: Box, from: { x: number; y: number }, to: { x: number; y: number }, snap: boolean): number {
  const c = { x: start.x + start.w / 2, y: start.y + start.h / 2 };
  const a0 = Math.atan2(from.y - c.y, from.x - c.x);
  const a1 = Math.atan2(to.y - c.y, to.x - c.x);
  let deg = start.rotation + ((a1 - a0) * 180) / Math.PI;
  if (snap) deg = Math.round(deg / 15) * 15;
  else {
    const q = Math.round(deg / 90) * 90;
    if (Math.abs(deg - q) < 4) deg = q;
  }
  deg = ((((deg + 180) % 360) + 360) % 360) - 180;
  return Math.round(deg * 10) / 10 || 0;
}

/** The step's words for an item: never its file's name nor its words (in one window the panel and Log are on stream). */
export function itemNoun(el: Pick<SlideElement, 'kind' | 'cover'>): string {
  const what = el.kind === 'text' ? 'text box' : el.kind === 'image' ? 'picture' : el.kind;
  return el.cover ? `covered ${what}` : what;
}
