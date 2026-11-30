// The host's pictures and text boxes on the stage during the game (stageitems.ts), as steps: each is one undoable step
// of the action log (toolset.ts logged), named without what's in it (no file name, no words): in one window the panel,
// the Log and the toasts are on stream, and a covered item must stay a secret. Each is said to a screen reader too
// (announce: not on stream, but in the same words, by what it is and its cover's label, what viewers see).
import { announce } from '../../lib/announce';
import { addMediaFile, slideImageSize } from '../../lib/media.svelte';
import { refusal } from '../../lib/mediadrop';
import type { MenuEntry } from '../../lib/menustate.svelte';
import type { CoverLook, Game, Session, SlideElement } from '../../lib/model';
import {
  addItem,
  coverablesNow,
  coveredNow,
  coverLabel,
  duplicateItem,
  findItem,
  isCovered,
  itemNoun,
  livePictureItem,
  liveTextItem,
  movedBy,
  pinItem,
  removeItem,
  restack,
  setCover,
  setUncovered,
  slideHolder,
  STAGE_EVERY,
} from '../../lib/stageitems';
import type { Slide } from '../../lib/model';
import { logged } from '../../lib/toolset';

type At = { x: number; y: number };

/** "Picture", "Text box". */
const Noun = (el: SlideElement): string => {
  const n = itemNoun(el);
  return `${n[0].toUpperCase()}${n.slice(1)}`;
};
/** A new item, picked, said: the keys are its now. */
const sayAdded = (el: SlideElement) => announce(`${Noun(el)} added to the stage, picked: the arrows move it, Delete takes it off`);

/** A picture file put on the stage (stored in the game being played, as any file added during it). */
export async function addPictureFile(game: Game, session: Session, key: string, file: File | Blob, at?: At): Promise<SlideElement> {
  const why = file instanceof File ? refusal(file, 'image') : file.type.startsWith('image/') ? null : 'That isn’t a picture.';
  if (why) throw new Error(why);
  // (Quiet: a file the game has already is used without a toast naming it, as one window's toasts are on stream.)
  const ref = await addMediaFile(game, file, file instanceof File ? file.name : `pasted.${file.type.split('/')[1] || 'png'}`, {}, { quiet: true });
  if (ref.kind !== 'image') throw new Error('That isn’t a picture.');
  return addPicture(session, key, ref.id, at);
}

/** A picture already in the game put on the stage, at its own shape. */
export async function addPicture(session: Session, key: string, media: string, at?: At): Promise<SlideElement> {
  const el = livePictureItem(media, await slideImageSize(media), at);
  logged(session, 'Put a picture on the stage', () => addItem(session, key, el));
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
 * Uncover a covered item (a slide's or the stage's), or cover it again. `label`: its cover's label as viewers see it
 * (numbered among what it's on), for a screen reader; "an item" when the caller doesn't know it.
 */
export function uncover(session: Session, id: string, open = true, label?: string): void {
  logged(session, open ? 'Uncover an item' : 'Cover an item again', () => setUncovered(session, id, open));
  const what = label ?? findItem(session, id)?.el.cover?.label;
  announce(open ? `Uncovered ${what ?? 'an item'}` : `Covered ${what ?? 'an item'} again`);
}

/** Its cover's label among what it's on: the slide's items, or the stage's own. */
export function coverLabelNow(slide: Slide | undefined, items: SlideElement[], id: string): string | undefined {
  const own = slide?.elements.some((e) => e.id === id) ? slide.elements : items;
  const el = own.find((e) => e.id === id);
  return el ? coverLabel(el, own) : undefined;
}

/** Uncover every covered item on stage now. Returns how many. */
export function uncoverAll(session: Session, slide: Slide | undefined, items: SlideElement[]): number {
  const left = coveredNow(slide, items, session.uncovered);
  if (left.length)
    logged(session, `Uncover ${left.length === 1 ? 'an item' : `${left.length} items`}`, () => left.forEach((e) => setUncovered(session, e.id, true)));
  if (left.length) announce(left.length === 1 ? 'Uncovered the last covered item' : `Uncovered all ${left.length}`);
  return left.length;
}

/** Cover them all again (the ones on stage now with a cover). Returns how many. */
export function coverAll(session: Session, slide: Slide | undefined, items: SlideElement[]): number {
  const open = coverablesNow(slide, items).filter((e) => !isCovered(e, session.uncovered));
  if (open.length)
    logged(session, `Cover ${open.length === 1 ? 'an item' : `${open.length} items`} again`, () => open.forEach((e) => setUncovered(session, e.id, false)));
  if (open.length) announce(open.length === 1 ? 'Covered 1 item again' : `Covered all ${open.length} again`);
  return open.length;
}

const LOOK_WORDS: Record<CoverLook, string> = { card: 'a numbered card', blur: 'a blur', hidden: 'nothing (hidden)' };

/**
 * The menu of an item the host put on the stage: edit it, its place in the stack, lock, pin, cover, delete. `edit`:
 * its words (a text box) or the picture editor (filters, crop…); `advanced`: the full editor for the moment's items.
 */
export function itemMenu(
  session: Session,
  id: string,
  now: string | null,
  run: { edit: () => void; advanced: () => void; picked: (id: string | null) => void },
): MenuEntry[] {
  const f = findItem(session, id);
  if (!f) return [];
  const el = f.el;
  const noun = itemNoun(el);
  const covered = isCovered(el, session.uncovered);
  const step = (text: string, change: () => void) => () => logged(session, text, change);
  const looks = (['card', 'blur', 'hidden'] as const).map((look): MenuEntry => ({
    label: `🙈 Cover it with ${LOOK_WORDS[look]}`,
    disabled: el.cover?.look === look,
    onclick: step(`Cover a ${itemNoun(el)}`, () => {
      setCover(el, { ...el.cover, look });
      setUncovered(session, el.id, false);
    }),
  }));
  return [
    { heading: `${el.kind === 'text' ? '🔤' : '🖼️'} ${noun[0].toUpperCase()}${noun.slice(1)} on the stage` },
    el.kind === 'text'
      ? { label: '✎ Edit its words…', keys: 'Enter', onclick: run.edit }
      : { label: '🎨 Edit the picture… (filters, crop, draw)', keys: 'Enter', onclick: run.edit },
    { label: '⚙ Advanced edit… (style, size, layers)', onclick: run.advanced },
    { sep: true },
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
    ...(el.cover
      ? [
          covered
            ? { label: '👁 Uncover it', onclick: () => uncover(session, id, true) }
            : { label: '🙈 Cover it again', onclick: () => uncover(session, id, false) },
          ...looks,
          { label: '✕ Take its cover off', onclick: step(`Take a ${noun}'s cover off`, () => (setCover(el, null), setUncovered(session, id, false))) },
        ]
      : looks),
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
export function placedStep(session: Session, game: Game, key: string, text: string, change: () => void): void {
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
export function setLoose(session: Session, id: string, on: boolean): void {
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
  placedStep(session, game, key, `Take a picture off the ${key.startsWith('board:') ? 'board' : 'slide'}`, () => f.set(f.list.filter((e) => e.id !== id)));
  announce(`Picture taken off the ${key.startsWith('board:') ? 'board' : 'slide'}`);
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
export function placedMenu(session: Session, game: Game, key: string, id: string, run: { edit: () => void; advanced?: () => void }): MenuEntry[] {
  const f = placedAt(game, key, id);
  if (!f) return [];
  const { el, list } = f;
  const board = key.startsWith('board:');
  const loose = !!session.looseEls?.[id];
  const covered = isCovered(el, session.uncovered);
  const z = (to: 'front' | 'back') => {
    const others = list.filter((e) => e.id !== id).map((e) => e.zIndex);
    if (!others.length) return;
    placedStep(session, game, key, to === 'front' ? 'Bring a picture to the front' : 'Send a picture to the back', () => {
      if (to === 'front') return void (el.zIndex = Math.max(...others) + 1);
      // (Never below 1: under 0 it would go behind the slide's own background, out of sight and out of reach.)
      if (Math.min(...others) <= 1) for (const e of list) if (e.id !== id) e.zIndex += 1;
      el.zIndex = Math.max(1, Math.min(...list.filter((e) => e.id !== id).map((e) => e.zIndex)) - 1);
    });
  };
  const looks = (['card', 'blur', 'hidden'] as const).map((look): MenuEntry => ({
    label: `🙈 Cover it with ${LOOK_WORDS[look]}`,
    disabled: el.cover?.look === look,
    onclick: () =>
      placedStep(session, game, key, 'Cover a picture', () => {
        setCover(el, { ...el.cover, look });
        setUncovered(session, id, false);
      }),
  }));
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
    { label: '⬆ Bring to front', disabled: list.length < 2, onclick: () => z('front') },
    { label: '⬇ Send to back', disabled: list.length < 2, onclick: () => z('back') },
    // (A board's pictures have no covers: their layer draws none.)
    ...(board
      ? []
      : el.cover
        ? [
            covered
              ? { label: '👁 Uncover it', onclick: () => uncover(session, id, true, coverLabel(el, list)) }
              : { label: '🙈 Cover it again', onclick: () => uncover(session, id, false, coverLabel(el, list)) },
            ...looks,
          ]
        : looks),
    { label: '🗑 Take it off (this game)', danger: true, onclick: () => deletePlaced(session, game, key, id) },
  ];
}
