// What 💠 Tokens ▾ puts on a slide (TokensAdd.svelte), before its home says what it's for: a pile on an RPG
// screen, a prize on a tile's slide.
import { newImageEl, newTextEl, type SlideElement, type StatField } from '../lib/model';

/** A token as a thing on a slide: its picture, or its emoji and name as text, named after it. */
export function tokenItem(f: StatField): SlideElement {
  const el: SlideElement = f.icon ? newImageEl(f.icon, 200, 200) : { ...newTextEl(`${f.symbol || '💠'} ${f.name}`), x: 760, y: 480, w: 400, h: 120, size: 60 };
  el.name = f.name;
  return el;
}
