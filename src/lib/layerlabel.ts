// How the layers list, the right-click menu, the editors' notices and the undo history name slide items.
import { embedName } from './links';
import { isSoundOnly } from './soundonly';
import type { Game, SlideElement } from './model';
import { classIcon } from './rpg';

/** Where Align puts items: at the slide's edges or centred across (hcenter) or down (vcenter) it (several: lined up with each other), or spaced evenly (distribute). */
export type Align = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom' | 'hdistribute' | 'vdistribute';

/**
 * What the right-click menu (and its shortcuts) can do: to the selection, or on an empty spot (paste there, select
 * all, and in the slide editor a text box there, the whole slide copied or pasted over, and the background).
 */
/**
 * One of a selected item's own entries in the slide editor's right-click menu (an RPG object's): a line to click, or
 * one whose `sub` choices open under it (`on`: the one it is now).
 */
export type MenuExtra = {
  label: string;
  title?: string;
  onclick?: () => void;
  sub?: { label: string; on?: boolean; onclick: () => void }[];
};

export type LayerAction =
  | 'front'
  | 'forward'
  | 'backward'
  | 'back'
  | 'duplicate'
  | 'lock'
  | 'unlock'
  | 'hide'
  | 'delete'
  | 'cut'
  | 'copy'
  | 'paste'
  | 'edit'
  | 'edit-image'
  | 'edit-media'
  | 'rename'
  | 'replace'
  | `align-${Align}`
  | 'select-all'
  | 'copy-slide'
  | 'paste-over'
  | 'add-text'
  | 'background';

/** The one notice for an action that left locked items alone (delete, cut, align, nudge). */
export function lockedNote(n: number, noun = 'item'): string {
  return `🔒 Skipped ${n} locked ${noun}${n === 1 ? '' : 's'}: unlock ${n === 1 ? 'it' : 'them'} first.`;
}

export const LAYER_ICON: Record<SlideElement['kind'], string> = { text: '🅣', image: '🖼️', video: '🎞️', audio: '🔊', shape: '◼', embed: '🌐' };
const ONLINE_PLAYER = new Set(['youtube', 'drive', 'streamable']);
/**
 * What kind of item it is, as an icon: an online video in its site's player (YouTube, Drive, Streamable) is ▶️, as
 * everywhere else, and a file kept as a link (it plays from the internet) is 🌐.
 */
export function kindIcon(el: SlideElement): string {
  return el.kind === 'embed' && ONLINE_PLAYER.has(el.embedKind) ? '▶️' : LAYER_ICON[el.kind];
}
/** A layer's icon: what an RPG object is (🧙 a character, 📦 an item…), else what kind of item it is. */
export function layerIcon(el: SlideElement): string {
  return classIcon(el.role?.class) ?? kindIcon(el);
}
const SHAPES = { rect: 'Rectangle', ellipse: 'Ellipse', line: 'Line', arrow: 'Arrow' };

/** Text as a label shows it: its first line, 40 characters at most. */
export const short = (s: string) => {
  const line = s.trim().split('\n')[0];
  return line.length > 40 ? `${line.slice(0, 39).trimEnd()}…` : line;
};

const NOUNS: Record<SlideElement['kind'], [string, string]> = {
  text: ['text box', 'text boxes'],
  image: ['image', 'images'],
  video: ['video', 'videos'],
  audio: ['sound', 'sounds'],
  shape: ['shape', 'shapes'],
  embed: ['link', 'links'],
};

/**
 * Items as the History names a step done to them: shape “Ellipse”, 3 shapes, or 3 items when they're of different
 * kinds (named from the changes alone, a paste of a text box and two shapes was "Added 3 text boxes"). `things`: the
 * editor's word for them (an RPG screen's objects, a board's pictures). `quiet`: as layerLabel's.
 */
export function itemsNamed(els: SlideElement[], game: Game, onCard = false, things = 'items', quiet = false): string {
  if (els.length === 1) return `${NOUNS[els[0].kind][0]} “${short(layerLabel(els[0], game, onCard, quiet))}”`;
  return `${els.length} ${new Set(els.map((e) => e.kind)).size === 1 ? NOUNS[els[0].kind][1] : things}`;
}

/** What a picture, video or sound is called where its file may not be named (on stream, see layerLabel's `quiet`). */
export const QUIET_NAME = { image: 'Picture', video: 'Video', audio: 'Sound' } as const;

/**
 * `onCard`: it's on a 🤫 card, where Sound only isn't used (a card's YouTube video plays in YouTube's own player).
 * `quiet`: viewers see this window (one window, the stage's ⚙ Advanced edit), so a picture, video or sound with no name
 * of its own is named by what it is (Picture, Video, Sound), never by its file. A name the host gave it stays.
 */
export function layerLabel(el: SlideElement, game: Game, onCard = false, quiet = false): string {
  if (el.name?.trim()) return el.name.trim();
  switch (el.kind) {
    case 'text':
      return el.text.trim().split('\n')[0].slice(0, 60) || 'Empty text';
    case 'image':
    case 'video':
    case 'audio':
      if (quiet) return QUIET_NAME[el.kind];
      return game.media.find((m) => m.id === el.media)?.name ?? (el.kind === 'image' ? 'Image' : el.kind === 'video' ? 'Video' : 'Sound');
    case 'shape':
      // (A line drawn by hand with ✏️ Freehand line; closed with Shift, a shape. A 🖌 Drawpad drawing is a picture.)
      return el.hotspot ? 'Hotspot' : el.shape === 'path' ? (el.closed ? 'Freehand shape' : 'Freehand line') : SHAPES[el.shape];
    case 'embed':
      return embedName(el.embedKind, el.url) + (isSoundOnly(el) && !onCard ? ' (sound only)' : '');
  }
}

/**
 * What opens one item's editor, as its menu and the panel's bar say it (a double-click or Enter does the same): a
 * picture's ✎ Edit image…, a video's or sound's ✎ Edit video… / sound… (`media`: its file can be edited here, see
 * editOffer; else its Plays from), a text box's text, a link's Link box, a shape's Fill or a line's Color. None for a
 * hotspot.
 */
export function editWords(el: SlideElement, media: 'on' | 'busy' | null = null): string | null {
  switch (el.kind) {
    case 'text':
      return '✎ Edit text';
    case 'image':
      return '✎ Edit image…';
    case 'video':
    case 'audio':
      return media ? (el.kind === 'video' ? '✎ Edit video…' : '✎ Edit sound…') : '✎ Edit the part it plays';
    case 'embed':
      return '✎ Edit link';
    case 'shape':
      if (el.hotspot) return null;
      return el.shape === 'line' || el.shape === 'arrow' || (el.shape === 'path' && !el.closed) ? '✎ Edit color' : '✎ Edit fill';
  }
}
