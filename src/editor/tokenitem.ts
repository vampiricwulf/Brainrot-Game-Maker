// What 💠 Tokens ▾ puts on a slide (TokensAdd.svelte), before its home says what it's for: a pile on an RPG
// screen, a prize on a tile's slide.
import { newImageEl, newTextEl, type Game, type SlideElement, type StatField } from '../lib/model';
import { tokenDraft, type TokenDraft } from '../lib/newtoken';

/** A token as a thing on a slide: its picture, or its emoji and name as text, named after it. */
export function tokenItem(f: StatField): SlideElement {
  const el: SlideElement = f.icon ? newImageEl(f.icon, 200, 200) : { ...newTextEl(`${f.symbol || '💠'} ${f.name}`), x: 760, y: 480, w: 400, h: 120, size: 60 };
  el.name = f.name;
  return el;
}

/**
 * What the New token box opens with for a thing on a slide: a picture (one whose file is gone has none), a text box's
 * words, else (a shape, a video…) a bare name. `named`: an RPG object's Name is offered as its name, where the host typed
 * one: never the name of its file (a file dropped in play is named after it).
 */
export function thingDraft(game: Pick<Game, 'media'>, el: SlideElement, named = false): TokenDraft {
  if (el.kind === 'text') return tokenDraft({ kind: 'text', text: el.text });
  if (el.kind !== 'image') return tokenDraft();
  const file = el.editedMedia ?? el.media;
  const files = game.media.filter((m) => m.id === file || m.id === el.media);
  const own = el.name?.trim();
  const fileNamed = !!own && files.some((m) => [m.name, m.name.replace(/\.[^.]+$/, '')].some((n) => n.trim().toLowerCase() === own.toLowerCase()));
  return tokenDraft({ kind: 'image', media: files.some((m) => m.id === file) ? file : undefined, name: named && !fileNamed ? own : undefined });
}

/** What makePile throws away from a thing that isn't a pile yet, as ObjectPanel's class change names it ("stats", "lock"). */
export function pileDrops(el: SlideElement): string[] {
  const r = el.role;
  if (!r || r.class === 'item') return [];
  return [...(r.stats?.length ? ['stats'] : []), ...(r.locked ? ['lock'] : [])];
}

/**
 * An RPG screen's thing made a pile of token `f` (its Class 💠 Tokens): one of it, unless it was a pile already (its
 * count stays). Its buttons stay, as a class change to 💠 Tokens keeps them; what only its old class had goes.
 */
export function makePile(el: SlideElement, f: StatField): void {
  const was = el.role;
  if (was?.class !== 'item') return void (el.role = { ...(was?.actions ? { actions: was.actions } : {}), class: 'item', item: f.id, qty: 1 });
  const pile = { ...was, item: f.id };
  delete pile.nothing;
  el.role = pile;
}
