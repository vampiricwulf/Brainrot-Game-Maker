// The host's pictures and text boxes on the stage during the game (stageitems.ts), as steps: each is one undoable step
// of the action log (toolset.ts logged), named without what's in it (no file name, no words): in one window the panel,
// the Log and the toasts are on stream, and a covered item must stay a secret. Each is said to a screen reader too
// (announce: not on stream, but in the same words, by what it is and its cover's label, what viewers see).
import { announce } from '../../lib/announce';
import { adoptMedia, clipboard, copyElements, elementMediaIds } from '../../lib/clipboard.svelte';
import { addMediaFile, canPlay, slideImageSize, slideVideoSize } from '../../lib/media.svelte';
import { refusal } from '../../lib/mediadrop';
import type { MenuEntry, MenuItem } from '../../lib/menustate.svelte';
import { categoryLabel, getClue, newId, type ClueRef, type CoverLook, type Game, type Session, type Slide, type SlideElement } from '../../lib/model';
import { clueName, clueSaid, valueWords, wagerTile } from '../../lib/session';
import {
  addItem,
  asStageItem,
  coverLabel,
  duplicateItem,
  findItem,
  isBoardMoment,
  isCovered,
  itemNoun,
  itemsOnStage,
  livePictureItem,
  liveTextItem,
  liveVideoItem,
  movedBy,
  pinItem,
  removeItem,
  restack,
  restackAmong,
  setCover,
  setUncovered,
  slideHolder,
  STAGE_EVERY,
  textSized,
  clampOnStage,
} from '../../lib/stageitems';
import { logged } from '../../lib/toolset';
import { hiddenLeft, hiddenNow, hiddenRow, putShown, scoredTiles, setShown, startsHidden, type Hideable } from '../../lib/hidden';
import { hiddenObjectsHere, objectRowLabel, setObjectShown } from '../rpg/hostops';

type At = { x: number; y: number };

/** "Picture", "Text box". */
const Noun = (el: SlideElement): string => {
  const n = itemNoun(el);
  return `${n[0].toUpperCase()}${n.slice(1)}`;
};
/** A new item, picked, said: the keys are its now. */
const sayAdded = (el: SlideElement) =>
  announce(
    el.kind === 'video' || el.kind === 'audio'
      ? `${Noun(el)} added to the stage, picked: Space plays it, drag it to move it, Delete takes it off`
      : `${Noun(el)} added to the stage, picked: the arrows move it, Delete takes it off`,
  );

/**
 * A picture or video file put on the stage (stored in the game being played, as any file added during it). A nameless
 * Blob (📋 Paste a picture's) is a picture only. `mayNotPlay`: a video this browser may not play (a warning, never a
 * refusal: the host may know better).
 */
export async function addStageFile(game: Game, session: Session, key: string, file: File | Blob, at?: At): Promise<{ el: SlideElement; mayNotPlay: boolean }> {
  const why = file instanceof File ? refusal(file, ['image', 'video']) : file.type.startsWith('image/') ? null : 'That isn’t a picture.';
  if (why) throw new Error(why);
  // (Quiet: a file the game has already is used without a toast naming it, as one window's toasts are on stream. And no
  // checkAdded: its toast names the file and its type.)
  const ref = await addMediaFile(game, file, file instanceof File ? file.name : `pasted.${file.type.split('/')[1] || 'png'}`, {}, { quiet: true });
  if (ref.kind === 'image') return { el: await addPicture(session, key, ref.id, at), mayNotPlay: false };
  if (ref.kind === 'video') return addVideo(game, session, key, ref.id, at);
  throw new Error('That isn’t a picture or video.');
}

/** A picture already in the game put on the stage, at its own shape. */
export async function addPicture(session: Session, key: string, media: string, at?: At): Promise<SlideElement> {
  const el = livePictureItem(media, await slideImageSize(media), at);
  logged(session, 'Put a picture on the stage', () => addItem(session, key, el));
  sayAdded(el);
  return el;
}

/** A video already in the game put on the stage, at its own shape, paused. */
export async function addVideo(game: Game, session: Session, key: string, media: string, at?: At): Promise<{ el: SlideElement; mayNotPlay: boolean }> {
  const { read, ...size } = await slideVideoSize(media);
  const el = placeVideo(session, key, media, size, at);
  const mime = game.media.find((m) => m.id === media)?.mime;
  return { el, mayNotPlay: read === 'no' || (read === 'slow' && !(mime && canPlay(mime))) };
}

/** (The step itself, with the size known: no file is read here.) */
export function placeVideo(session: Session, key: string, media: string, size: { w: number; h: number }, at?: At): SlideElement {
  const el = liveVideoItem(media, size, at);
  logged(session, 'Put a video on the stage', () => addItem(session, key, el));
  sayAdded(el);
  return el;
}

/** Text typed onto the stage. */
export function addText(session: Session, key: string, text: string, at?: At): SlideElement {
  const el = liveTextItem(text, at);
  logged(session, 'Put a text box on the stage', () => addItem(session, key, el));
  sayAdded(el);
  return el;
}

/** Change a text box's words. */
export function setItemText(session: Session, id: string, text: string): void {
  const f = findItem(session, id);
  if (f?.el.kind !== 'text' || f.el.text === text) return;
  const el = f.el;
  logged(session, `Change a ${itemNoun(el)}`, () => (el.text = text));
}

export function deleteItem(session: Session, id: string): boolean {
  const f = findItem(session, id);
  if (!f) return false;
  logged(session, `Take a ${itemNoun(f.el)} off the stage`, () => removeItem(session, id));
  announce(`${Noun(f.el)} taken off the stage`);
  return true;
}

/** A copy of an item, picked: returns its id (the item's own when there's nothing to copy). */
export function duplicate(session: Session, id: string, now: string | null): string {
  const f = findItem(session, id);
  if (!f) return id;
  let copy = id;
  logged(session, `Duplicate a ${itemNoun(f.el)}`, () => (copy = duplicateItem(session, id, now)?.id ?? id));
  if (copy !== id) announce(`${Noun(f.el)} copied, the copy picked`);
  return copy;
}

/**
 * 📋 Copy (Ctrl+C): the item into the app's own clipboard, to paste on another moment (or into a slide in the editor).
 * `data`: the system clipboard's, marked as ours, when there is one. Said by what it is only.
 */
export function copyItem(game: Game, session: Session, id: string, data: DataTransfer | null): boolean {
  const f = findItem(session, id);
  if (!f) return false;
  copyElements(game, [f.el], data);
  announce(`${Noun(f.el)} copied: Ctrl+V puts it on the stage, on any screen`);
  return true;
}

/**
 * Ctrl+V of copied items (ours, from 📋 Copy here or in the editor): copies of them on the moment `key`, where they were
 * (a little down and right where one of them is already), above the rest, each one step. Returns the last one's id.
 */
export function pasteItems(game: Game, session: Session, key: string): string | null {
  const here = itemsOnStage(session, key);
  const pasted: SlideElement[] = [];
  for (const src of clipboard.elements) {
    // (An RPG screen's hotspot is never drawn: on the stage it would be a frame around nothing.)
    if (src.kind === 'shape' && src.hotspot) continue;
    const el: SlideElement = { ...JSON.parse(JSON.stringify(src)), id: newId() };
    asStageItem(el);
    const on = here.some((e) => e.x === el.x && e.y === el.y);
    Object.assign(el, clampOnStage({ ...el, x: el.x + (on ? 40 : 0), y: el.y + (on ? 40 : 0) }));
    // (Copied in another game: its file comes along.)
    adoptMedia(game, elementMediaIds([el]));
    logged(session, `Paste a ${itemNoun(el)}`, () => addItem(session, key, el));
    pasted.push(el);
    here.push(el);
  }
  if (pasted.length) announce(pasted.length === 1 ? `${Noun(pasted[0])} pasted, picked` : `${pasted.length} items pasted`);
  return pasted.at(-1)?.id ?? null;
}

/** Nudge the picked item with the arrow keys (`by` stage pixels). */
export function nudgeItem(session: Session, id: string, dx: number, dy: number): void {
  const f = findItem(session, id);
  if (!f || f.el.locked) return;
  const el = f.el;
  const to = movedBy(el, dx, dy);
  if (to.x === el.x && to.y === el.y) return;
  logged(session, `Move a ${itemNoun(el)}`, () => Object.assign(el, to));
  // (A held arrow is said once, when it stops.)
  announce('Moved', 'nudge');
}

/**
 * 🏅 What opens 🏅 Rank when one ranked cover is uncovered (Play sets it): by its id and its label as viewers see it.
 * Only uncover() calls it, so an Undo or Redo of the uncovering never opens it again, nor does ✨ Uncover all.
 */
export const rankHook: { open?: (cover: { id: string; label: string }) => void } = {};

/**
 * Uncover a covered item (a slide's or the stage's), or cover it again. `label`: its cover's label as viewers see it
 * (numbered among what it's on), for a screen reader; "an item" when the caller doesn't know it. `ranked`: its cover is
 * 🏅 Ranked when uncovered, so uncovering it opens 🏅 Rank on it (rankHook).
 */
export function uncover(session: Session, id: string, open = true, label?: string, ranked = false): void {
  logged(session, open ? 'Show an item' : 'Hide an item again', () => setUncovered(session, id, open));
  const what = label ?? findItem(session, id)?.el.cover?.label;
  announce(open ? `Shown ${what ?? 'an item'}` : `Hidden ${what ?? 'an item'} again`);
  if (open && ranked) rankHook.open?.({ id, label: what ?? '?' });
}

/** Its cover's label among what it's on: the slide's items, or the stage's own. */
export function coverLabelNow(slide: Slide | undefined, items: SlideElement[], id: string): string | undefined {
  const own = slide?.elements.some((e) => e.id === id) ? slide.elements : items;
  const el = own.find((e) => e.id === id);
  return el ? coverLabel(el, own) : undefined;
}

/**
 * The 🙈 Hidden here row now: the slide's covered items, the hidden objects of the RPG screen(s) viewers follow, then the
 * stage's own covered items (hidden.ts hiddenRow), hidden or not.
 */
export function hereRow(game: Game, session: Session, slide: Slide | undefined, items: SlideElement[]): Hideable[] {
  return hiddenRow(slide, items, hiddenObjectsHere(game, session));
}

/**
 * What a row button says: an item's card (its label, else its number among what it's on: what viewers see, never what's
 * under it); an object's name, or in one window a hidden one's “🙈 Hidden object 1”.
 */
export function hereLabel(game: Game, session: Session, slide: Slide | undefined, items: SlideElement[], h: Hideable, oneWindow: boolean): string {
  if (h.kind === 'object') return objectRowLabel(game, session, h.el.id, oneWindow);
  return h.kind === 'item' ? (coverLabelNow(slide, items, h.el.id) ?? '?') : '?';
}

/** Show one thing of the row (true), or hide it again (false), as one step: an item as a click on it does, an object as its card does. */
export function showHere(game: Game, session: Session, slide: Slide | undefined, items: SlideElement[], h: Hideable, shown: boolean): void {
  if (h.kind === 'object') return setObjectShown(game, session, h.el.id, shown);
  if (h.kind !== 'item') return;
  const el = h.el as SlideElement;
  uncover(session, el.id, shown, coverLabelNow(slide, items, el.id), shown && !!el.cover?.ranked);
}

/** What a step over several of the row calls them: items, objects, or things when it's both. */
function hereNoun(things: Hideable[]): string {
  const kind = things.every((h) => h.kind === 'item') ? 'item' : things.every((h) => h.kind === 'object') ? 'object' : 'thing';
  return things.length === 1 ? `an ${kind === 'thing' ? 'item' : kind}` : `${things.length} ${kind}s`;
}

/**
 * ✨ Show all: every hidden thing of the row, as one step (never 🏅 Rank). Returns how many. `only`: the part of the row a
 * button lists (🙈 Hidden here's, the adventure's Objects here line's), so it shows nothing it doesn't list.
 */
export function showAll(game: Game, session: Session, slide: Slide | undefined, items: SlideElement[], only: (h: Hideable) => boolean = () => true): number {
  const left = hiddenLeft(session, hereRow(game, session, slide, items).filter(only));
  if (!left.length) return 0;
  logged(session, `Show ${hereNoun(left)}`, () => left.forEach((h) => putShown(session, h, true)));
  announce(left.length === 1 ? 'Shown the last hidden one' : `Shown all ${left.length}`);
  return left.length;
}

/**
 * 👁 Show next (Q): the first thing of the row still hidden, in its order (the slide's cards 1, 2, 3…, then the RPG
 * screen's objects, then the stage's own). Returns how many are left hidden after it, or -1 when none was.
 */
export function showNext(game: Game, session: Session, slide: Slide | undefined, items: SlideElement[]): number {
  const left = hiddenLeft(session, hereRow(game, session, slide, items));
  if (!left.length) return -1;
  showHere(game, session, slide, items, left[0], true);
  return left.length - 1;
}

/** 🙈 Hide them all again: what of the row viewers see now, as one step. Returns how many. `only`: as showAll's. */
export function hideAllAgain(
  game: Game,
  session: Session,
  slide: Slide | undefined,
  items: SlideElement[],
  only: (h: Hideable) => boolean = () => true,
): number {
  const open = hereRow(game, session, slide, items).filter((h) => only(h) && !hiddenNow(session, h));
  if (!open.length) return 0;
  logged(session, `Hide ${hereNoun(open)} again`, () => open.forEach((h) => putShown(session, h, false)));
  announce(open.length === 1 ? 'Hidden 1 again' : `Hidden all ${open.length} again`);
  return open.length;
}

/** What V and the 👁 Show value buttons do to a tile's value now, or why nothing. */
export type ValueTurn = { shown: boolean } | { why: string };

/**
 * Tile `ref`'s value hidden in play: whether viewers see it now (so 👁 Show value or 🙈 Hide value is next), or why
 * neither is offered: it isn't hidden, points that count show it, or the tile is open and played for a wager (a Daily
 * Double's, a 💰 Everyone wagers tile's: its value is on neither the stage nor the phones, and judging it shows it).
 */
export function valueTurn(game: Game, session: Session, ref: ClueRef): ValueTurn {
  const at = getClue(game, ref);
  const h = at && ({ kind: 'value', round: at.round.id, clue: at.clue } as const);
  if (!at || !h || at.clue.empty || !startsHidden(h)) return { why: 'This tile’s value isn’t hidden' };
  if (scoredTiles(session.scoreLog).has(at.clue.id)) return { why: 'Its value shows while its points count' };
  const open = session.currentClue;
  const here = !!open && open.round === ref.round && open.cat === ref.cat && open.row === ref.row;
  // (A 💰 tile is up by its Final's state: nothing is the open clue then.)
  if ((here && session.dd) || wagerTile(session, game)?.clue.id === at.clue.id)
    return { why: 'This tile is played for a wager: its value shows once it’s judged' };
  return { shown: !hiddenNow(session, h) };
}

/** 👁 Show value (true) or 🙈 Hide value: tile `ref`'s hidden value for everyone, as one step, and said to a screen reader. */
export function showValue(game: Game, session: Session, ref: ClueRef, shown: boolean): void {
  const at = getClue(game, ref);
  if (!at) return;
  const say = (name: string) => `${shown ? 'Show' : 'Hide'} value: ${name}`;
  setShown(session, { kind: 'value', round: at.round.id, clue: at.clue }, shown, clueSaid(game, ref, say));
  announce(shown ? `Value shown: ${clueName(game, ref)}` : `Value hidden again: ${categoryLabel(at.category)}`);
}

/** The tooltip of the button that shows (`shown` false) or hides again tile `ref`'s value: what viewers see in its place is “?”, or its words. */
export function valueTitle(game: Game, ref: ClueRef, shown: boolean, dual: boolean): string {
  const clue = getClue(game, ref)?.clue;
  const words = `“${clue ? valueWords(clue) : '?'}”`;
  if (shown) return `Viewers see ${words} in its place again (V)`;
  return dual
    ? `Viewers see ${words} in its place until you show it (V). Giving points shows it too.`
    : 'Shows this tile’s value to everyone, on the board and here (V). Giving points shows it too.';
}

/** The value chip's tooltip with the audience window open, on a value viewers don't see ("$400 🙈"). */
export const valueAway = (clue: Parameters<typeof valueWords>[0]): string => `Viewers see “${valueWords(clue)}” until you show it`;

const LOOK_WORDS: Record<CoverLook, string> = { card: 'under a numbered card', blur: 'blurred', hidden: 'gone' };

/**
 * A covered item's entries of its menu: uncover it or cover it again (when it has a cover), then its cover's looks.
 * `step`: a change as one step, by its words (the stage's own items, or a placed picture's with its slide kept);
 * `label`: its cover's label as viewers see it, for a screen reader.
 */
function coverEntries(
  session: Session,
  el: SlideElement,
  step: (text: string, change: () => void) => () => void,
  noun: string,
  label?: () => string,
): MenuEntry[] {
  const looks = (['card', 'blur', 'hidden'] as const).map((look): MenuEntry => ({
    label: `🙈 Hide it ${LOOK_WORDS[look]}`,
    disabled: el.cover?.look === look,
    onclick: step(`Cover a ${noun}`, () => {
      setCover(el, { ...el.cover, look });
      setUncovered(session, el.id, false);
    }),
  }));
  if (!el.cover) return looks;
  return [
    isCovered(el, session.reveals)
      ? { label: '👁 Show to viewers', onclick: () => uncover(session, el.id, true, label?.(), !!el.cover?.ranked) }
      : { label: '🙈 Hide from viewers', onclick: () => uncover(session, el.id, false, label?.()) },
    ...looks,
  ];
}

/** A text box's 🔠 Bigger text and 🔡 Smaller text (greyed at the biggest or smallest): each one step. */
function textSizeEntries(session: Session, el: Extract<SlideElement, { kind: 'text' }>): MenuEntry[] {
  const to = (dir: 1 | -1) => textSized(el, dir);
  const entry = (dir: 1 | -1, label: string): MenuEntry => ({
    label,
    disabled: !to(dir),
    onclick: () => {
      const size = to(dir);
      if (size) logged(session, 'Resize a text box’s words', () => Object.assign(el, size));
    },
  });
  return [entry(1, '🔠 Bigger text'), entry(-1, '🔡 Smaller text')];
}

/**
 * The menu of an item the host put on the stage: edit it, its place in the stack, lock, pin, cover, delete. `edit`:
 * its words (a text box) or the picture editor (filters, crop…); `advanced`: the full editor for the moment's items.
 */
export function itemMenu(
  session: Session,
  id: string,
  now: string | null,
  run: {
    edit: () => void;
    advanced: () => void;
    picked: (id: string | null) => void;
    copy: () => void;
    make?: MenuItem | null;
    /** A video's or a sound's row in Playing now, when it has one: ▶ Play / ⏸ Pause and ⏮ From the start (not steps). */
    playing?: { paused: boolean; toggle: () => void; restart: () => void } | null;
  },
): MenuEntry[] {
  const f = findItem(session, id);
  if (!f) return [];
  const el = f.el;
  const noun = itemNoun(el);
  // (What a pasted one is, in the menu's words: a sound, not "audio".)
  const what = el.kind === 'audio' ? 'sound' : el.kind === 'video' || el.kind === 'shape' ? el.kind : 'item';
  const step = (text: string, change: () => void) => () => logged(session, text, change);
  const icon = el.kind === 'text' ? '🔤' : el.kind === 'video' ? '🎞️' : el.kind === 'audio' ? '🔊' : '🖼️';
  const play = run.playing && (el.kind === 'video' || el.kind === 'audio') ? run.playing : null;
  return [
    { heading: `${icon} ${noun[0].toUpperCase()}${noun.slice(1)} on the stage` },
    ...(play
      ? [
          { label: play.paused ? '▶ Play' : '⏸ Pause', keys: 'Space', onclick: play.toggle },
          { label: '⏮ From the start', onclick: play.restart },
        ]
      : []),
    el.kind === 'text'
      ? { label: '✎ Edit its words…', keys: 'Enter', onclick: run.edit }
      : el.kind === 'image'
        ? { label: '🎨 Edit the picture… (filters, crop, draw)', keys: 'Enter', onclick: run.edit }
        : // (A shape, a video, a sound… pasted here: Enter opens the full editor, the only one it has.)
          { label: `⚙ Edit the ${what}… (style, size, layers)`, keys: 'Enter', onclick: run.edit },
    ...(el.kind === 'text' ? textSizeEntries(session, el) : []),
    { label: '⚙ Advanced edit… (style, size, layers)', onclick: run.advanced },
    // (💠 Make it a token…: only while viewers can see it, HOST-UX-SPEC 2.6.)
    ...(run.make ? [{ sep: true } as const, run.make] : []),
    { sep: true },
    { label: '📋 Copy', keys: 'Ctrl+C', hint: 'Then Ctrl+V on any screen puts it there', onclick: run.copy },
    { label: '⧉ Duplicate', keys: 'Ctrl+D', onclick: () => run.picked(duplicate(session, id, now)) },
    { label: '⬆ Bring to front', onclick: step(`Bring a ${noun} to the front`, () => restack(session, id, now, 'front')) },
    { label: '⬇ Send to back', onclick: step(`Send a ${noun} to the back`, () => restack(session, id, now, 'back')) },
    {
      label: el.locked ? '🔓 Unlock (it moves again)' : '🔒 Lock where it is',
      onclick: step(`${el.locked ? 'Unlock' : 'Lock'} a ${noun}`, () => (el.locked = !el.locked || undefined)),
    },
    f.key === STAGE_EVERY
      ? { label: '📍 Only on this screen', disabled: !now, onclick: step(`Keep a ${noun} on one screen`, () => pinItem(session, id, now, false)) }
      : { label: '📌 On every screen', onclick: step(`Show a ${noun} on every screen`, () => pinItem(session, id, now, true)) },
    { sep: true },
    ...coverEntries(session, el, step, noun),
    ...(el.cover
      ? [{ label: '✕ Take its cover off', onclick: step(`Take a ${noun}'s cover off`, () => (setCover(el, null), setUncovered(session, id, false))) }]
      : []),
    { sep: true },
    { label: '🗑 Delete', keys: 'Delete', danger: true, onclick: () => deleteItem(session, id) && run.picked(null) },
  ];
}

// ---------- Pictures placed in the editor (a slide's, a board's 🖼️ Board images), changed during the game ----------
// They're the game being played's (app.playGame: the editor's game never changes), each change one step of the action
// log, the slide (or board's pictures) kept with it (session.liveSlides, toolset.ts `slide:`), so Undo puts it back.

/** The slide or board about to change: the action log keeps it from now on (before the step starts). */
export function touchSlide(session: Session, key: string): void {
  if (!session.liveSlides?.includes(key)) session.liveSlides = [...(session.liveSlides ?? []), key];
}

/** A change to a placed picture as one step: the slide it's on kept with it. */
function placedStep(session: Session, game: Game, key: string, text: string, change: () => void): void {
  touchSlide(session, key);
  logged(session, text, change, game);
}

/** A placed picture on the moment `key`, and the list it's in. */
export function placedAt(game: Game, key: string, id: string): { list: SlideElement[]; el: SlideElement; set: (els: SlideElement[]) => void } | null {
  const h = slideHolder(game, key);
  const list = h?.get() ?? [];
  const el = list.find((e) => e.id === id);
  return h && el ? { list, el, set: h.set } : null;
}

/** Unlock a placed picture to move it on the stage, or lock it where it is again. */
function setLoose(session: Session, id: string, on: boolean): void {
  logged(session, on ? 'Unlock a picture to move it' : 'Lock a picture where it is', () => {
    session.looseEls ??= {};
    if (on) session.looseEls[id] = true;
    else delete session.looseEls[id];
  });
}

/** Take a placed picture off its slide or board, for this game. */
export function deletePlaced(session: Session, game: Game, key: string, id: string): boolean {
  const f = placedAt(game, key, id);
  if (!f) return false;
  const where = isBoardMoment(key) ? 'board' : 'slide';
  placedStep(session, game, key, `Take a picture off the ${where}`, () => f.set(f.list.filter((e) => e.id !== id)));
  announce(`Picture taken off the ${where}`);
  return true;
}

/** Nudge a placed picture (unlocked) with the arrow keys. */
export function nudgePlaced(session: Session, game: Game, key: string, id: string, dx: number, dy: number): void {
  const f = placedAt(game, key, id);
  if (!f) return;
  const to = movedBy(f.el, dx, dy);
  if (to.x === f.el.x && to.y === f.el.y) return;
  placedStep(session, game, key, 'Move a picture', () => Object.assign(f.el, to));
  announce('Moved', 'nudge');
}

/**
 * The menu of a picture placed in the editor (on a slide, or a board's picture), as a group heading the moment's menu:
 * unlock it to move it (or lock it again), edit it, its place in the stack, its cover, take it off. `edit`: the picture
 * editor; `advanced`: the full editor on its slide (left out in one window: its layers name the files).
 */
export function placedMenu(
  session: Session,
  game: Game,
  key: string,
  id: string,
  run: { edit: () => void; advanced?: () => void; picked?: boolean; make?: MenuItem | null },
): MenuEntry[] {
  const f = placedAt(game, key, id);
  if (!f) return [];
  const { el, list } = f;
  const board = isBoardMoment(key);
  const loose = !!session.looseEls?.[id];
  const step = (text: string, change: () => void) => () => placedStep(session, game, key, text, change);
  const z = (to: 'front' | 'back') => {
    const others = list.filter((e) => e.id !== id);
    if (!others.length) return;
    placedStep(session, game, key, to === 'front' ? 'Bring a picture to the front' : 'Send a picture to the back', () => restackAmong(el, others, to));
  };
  return [
    { heading: board ? '🖼️ A picture on the board' : '🖼️ A picture on the slide' },
    loose
      ? { label: '🔒 Lock it where it is', onclick: () => setLoose(session, id, false) }
      : {
          label: '🔓 Unlock it to move it',
          hint: 'Then drag it, pull its handles to resize it, or its knob to turn it',
          onclick: () => setLoose(session, id, true),
        },
    { label: '🎨 Edit the picture… (filters, crop, draw)', onclick: run.edit },
    ...(run.advanced ? [{ label: `⚙ Edit the ${board ? 'board’s pictures' : 'slide'}…`, onclick: run.advanced }] : []),
    // (💠 Make it a token…: only while viewers can see it, HOST-UX-SPEC 2.6.)
    ...(run.make ? [run.make] : []),
    { label: '⬆ Bring to front', disabled: list.length < 2, onclick: () => z('front') },
    { label: '⬇ Send to back', disabled: list.length < 2, onclick: () => z('back') },
    // (A board's pictures have no covers: their layer draws none.)
    ...(board
      ? []
      : [
          ...coverEntries(session, el, step, 'picture', () => coverLabel(el, list)),
          ...(el.cover
            ? [{ label: '✕ Take its cover off', onclick: step('Take a picture’s cover off', () => (setCover(el, null), setUncovered(session, id, false))) }]
            : []),
        ]),
    // (Delete does it while it's unlocked and picked, as the stage's own items.)
    {
      label: '🗑 Take it off (this game)',
      ...(loose && run.picked ? { keys: 'Delete' } : {}),
      danger: true,
      onclick: () => deletePlaced(session, game, key, id),
    },
  ];
}
