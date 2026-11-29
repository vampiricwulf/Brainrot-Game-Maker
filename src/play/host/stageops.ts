// The host's pictures and text boxes on the stage during the game (stageitems.ts), as steps: each is one undoable step
// of the action log (toolset.ts logged), named without what's in it (no file name, no words): in one window the panel,
// the Log and the toasts are on stream, and a covered item must stay a secret.
import { addMediaFile, slideImageSize } from '../../lib/media.svelte';
import { refusal } from '../../lib/mediadrop';
import type { MenuEntry } from '../../lib/menustate.svelte';
import type { CoverLook, Game, Session, SlideElement } from '../../lib/model';
import {
  addItem,
  coverablesNow,
  coveredNow,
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
  STAGE_EVERY,
} from '../../lib/stageitems';
import type { Slide } from '../../lib/model';
import { logged } from '../../lib/toolset';

type At = { x: number; y: number };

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
  return el;
}

/** Text typed onto the stage. */
export function addText(session: Session, key: string, text: string, at?: At): SlideElement {
  const el = liveTextItem(text, at);
  logged(session, 'Put a text box on the stage', () => addItem(session, key, el));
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
  return true;
}

/** A copy of an item, picked: returns its id (the item's own when there's nothing to copy). */
export function duplicate(session: Session, id: string, now: string | null): string {
  const f = findItem(session, id);
  if (!f) return id;
  let copy = id;
  logged(session, `Duplicate a ${itemNoun(f.el)}`, () => (copy = duplicateItem(session, id, now)?.id ?? id));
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
}

/** Uncover a covered item (a slide's or the stage's), or cover it again. */
export function uncover(session: Session, id: string, open = true): void {
  logged(session, open ? 'Uncover an item' : 'Cover an item again', () => setUncovered(session, id, open));
}

/** Uncover every covered item on stage now. Returns how many. */
export function uncoverAll(session: Session, slide: Slide | undefined, items: SlideElement[]): number {
  const left = coveredNow(slide, items, session.uncovered);
  if (left.length)
    logged(session, `Uncover ${left.length === 1 ? 'an item' : `${left.length} items`}`, () => left.forEach((e) => setUncovered(session, e.id, true)));
  return left.length;
}

/** Cover them all again (the ones on stage now with a cover). Returns how many. */
export function coverAll(session: Session, slide: Slide | undefined, items: SlideElement[]): number {
  const open = coverablesNow(slide, items).filter((e) => !isCovered(e, session.uncovered));
  if (open.length)
    logged(session, `Cover ${open.length === 1 ? 'an item' : `${open.length} items`} again`, () => open.forEach((e) => setUncovered(session, e.id, false)));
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
