// In-app clipboard for slide elements, whole slides, board clues, RPG screens, board-game spaces, sets of buttons and
// whole rounds (works across slides, clues, maps, boards and games).
// The board images editor shares the slide items, so pictures copy between boards and slides both ways.
import { uploadedFamily } from './fonts';
import { uniqueMediaName } from './medianame';
import {
  newId,
  type Action,
  type BoardSpace,
  type Category,
  type Clue,
  type DicePreset,
  type Game,
  type MediaRef,
  type Round,
  type SavedCard,
  type Screen,
  type Shop,
  type Slide,
  type SlideElement,
  type StatField,
  type WheelPreset,
  type World,
} from './model';

/**
 * A round with what it needs from its game (its RPG world, the wheels, dice, tokens, stats, shops and 🤫 Cards it uses,
 * its files), so it goes into another game whole (roundcopy.ts).
 */
export interface RoundBundle {
  round: Round;
  /** The game it came from, for messages. */
  from: string;
  /** Its name as its game showed it ("Round 2" for one with none), for messages. */
  label?: string;
  worlds: World[];
  wheels: WheelPreset[];
  dice: DicePreset[];
  statFields: StatField[];
  shops: Shop[];
  /** The 🤫 Cards its buttons hand out. */
  cards: SavedCard[];
  media: MediaRef[];
}

/** A deep copy (ops.ts's clone: importing ops here would lead back round to media.svelte.ts, which imports this). */
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

export const clipboard = $state<{
  elements: SlideElement[];
  slide: Slide | null;
  /** The whole slide was copied after the items: Ctrl+V on a slide's tab pastes it (else the items go on the slide). */
  slideNewest: boolean;
  /** An RPG screen, with its looks, music and notes. */
  screen: Screen | null;
  /** A board clue: both slides and its settings. */
  clue: Clue | null;
  /** The clue is a Final's or the tiebreaker's question, made one by 📋 Copy question (null: a tile's own). */
  clueFrom: 'final' | 'tiebreaker' | null;
  /** What it was copied from, for a paste's note: "Memes $400", "Final Jeopardy!", "the tiebreaker". */
  clueName: string;
  /** A board's category: its name, picture and clues. */
  category: Category | null;
  /** Board-game spaces, with their buttons and the links between them. */
  spaces: BoardSpace[];
  /** Buttons (actions) of an object, a token's Spend, a space or a wheel slice. */
  actions: Action[];
  /** A whole round, with what it uses (its files are in `media` too, so they're kept while it's copied). */
  round: RoundBundle | null;
  /** The files the copied items, slide, clue, screen and buttons show, so they paste into another game with them (see pruneMedia). */
  media: MediaRef[];
  /** The wheels and dice the copied clue, screen and buttons use (a wheel or dice clue, a Spin button…), for the same. */
  wheels: WheelPreset[];
  dice: DicePreset[];
  /** And the tokens, stats and shops (a token a button gives, a shopkeeper's shop), and those that they use. */
  shops: Shop[];
  statFields: StatField[];
  /** And the 🤫 Cards that buttons hand out (a 🤫 Send a card pointing at one: it comes along, as a shop does). */
  cards: SavedCard[];
  /** Written to the system clipboard with a copy, so a paste can tell whether something newer was copied since. */
  token: string;
  /** The readable text/plain part of that copy. */
  text: string;
}>({
  elements: [],
  slide: null,
  slideNewest: false,
  screen: null,
  clue: null,
  clueFrom: null,
  clueName: '',
  category: null,
  spaces: [],
  actions: [],
  round: null,
  media: [],
  wheels: [],
  dice: [],
  shops: [],
  statFields: [],
  cards: [],
  token: '',
  text: '',
});

/** Custom clipboard type marking our own copies (the text/plain part is readable anywhere). */
const CLIP_TYPE = 'application/x-brainrot-slide-items';
/** What copies made before the rename (Jeopardy Builder) put on the clipboard. */
const OLD_CLIP_TYPE = 'application/x-jeopardy-slide-items';

/** Each id once (the first one wins). */
const once = <T extends { id: string }>(list: T[]): T[] => list.filter((x, i) => list.findIndex((y) => y.id === x.id) === i);

/** What a copied thing can use of its game besides files: it goes along with it, so it works in another game too. */
const USED = ['wheels', 'dice', 'shops', 'statFields', 'cards'] as const;
type Used = (typeof USED)[number];
const listOf = (from: Partial<Record<Used, { id: string }[]>>, k: Used): { id: string }[] => from[k] ?? [];

/** The files of `refs` that something copied shows (pictures, sounds, music, fonts: anywhere in it). */
export function mediaShownBy(x: unknown, refs: readonly MediaRef[]): MediaRef[] {
  const json = JSON.stringify(x ?? null);
  // (Text names an uploaded font by its family, not its id.)
  const shown = (m: MediaRef) => json.includes(m.id) || (m.kind === 'font' && json.includes(uploadedFamily(m.id)));
  return refs.filter((m, i) => shown(m) && refs.findIndex((r) => r.id === m.id) === i);
}

/**
 * The 🗜 copies for phones in `pool` of the files `ids` (one a file at most: the first). A copy is a file of its own,
 * found only by the file it is a copy of (MediaRef.phoneCopy), so it is held beside its file, never by being shown.
 */
function phoneCopiesOf(pool: readonly MediaRef[], ids: ReadonlySet<string>): MediaRef[] {
  const seen = new Set<string>();
  return pool.filter((m) => {
    const of = m.phoneCopy?.of;
    if (!of || !ids.has(of) || seen.has(of)) return false;
    seen.add(of);
    return true;
  });
}

/** `files` with the 🗜 copies for phones of those of them that have one (from `pool`: the game copied from, the clipboard). */
function withPhoneCopies(files: MediaRef[], pool: readonly MediaRef[]): MediaRef[] {
  const ids = new Set(files.filter((m) => !m.phoneCopy).map((m) => m.id));
  const has = new Set(files.flatMap((m) => (m.phoneCopy ? [m.phoneCopy.of] : [])));
  return once([...files, ...phoneCopiesOf(pool, ids).filter((m) => !has.has(m.phoneCopy!.of))]);
}

/** The media files items show (and a slide's background picture). */
export function elementMediaIds(els: SlideElement[], background?: Slide['background']): string[] {
  const ids = els.flatMap((x) => (x.kind === 'image' ? [x.media, x.editedMedia] : x.kind === 'video' || x.kind === 'audio' ? [x.media] : []));
  return [...ids, background?.image].filter((id): id is string => !!id);
}

/**
 * Where a copy's 🗜 copies for phones come from: for the files `taken` from `game` by what is copied now, the game's own
 * (or none, once removed or made again there); for the rest, the one the clipboard holds (an earlier copy's: the
 * clipboard's other things may be from another game, which a file of the same id here says nothing about).
 */
const poolFor = (game: Game, taken: ReadonlySet<string>): MediaRef[] => [
  ...game.media.filter((m) => m.phoneCopy && taken.has(m.phoneCopy.of)),
  ...clipboard.media.filter((m) => !(m.phoneCopy && taken.has(m.phoneCopy.of))),
];

/** Keep the files of what's copied with it (from this game, or an earlier copy's), so it pastes into another game. */
export function holdMedia(game: Game): void {
  const s = clipboard.slide;
  const ids = new Set([...elementMediaIds(clipboard.elements), ...(s ? elementMediaIds(s.elements, s.background) : [])]);
  const refs = [...game.media, ...clipboard.media].filter((m) => ids.has(m.id));
  // (And the uploaded fonts their text uses.)
  const fonts = mediaShownBy([clipboard.elements, s], [...game.media, ...clipboard.media]).filter((m) => m.kind === 'font');
  // (A screen copied on the map, a clue or a category on the board, or a set of buttons, keeps its files too; and the
  // items and the slide, the files their buttons show only on their own cards.)
  const all = [
    ...refs,
    ...fonts,
    ...mediaShownBy(
      [
        clipboard.elements,
        s,
        clipboard.screen,
        clipboard.clue,
        clipboard.category,
        clipboard.spaces,
        clipboard.actions,
        ...USED.map((k) => clipboard[k]),
        clipboard.round,
      ],
      clipboard.media,
    ),
  ];
  // (With their 🗜 copies for phones, which no copied thing names: kept while their file is. The items or slide copied
  // now take this game's own; the slot copied earlier keeps the copy it was held with. A copied round's own copy, which
  // its bundle names, stays listed after that one, so it doesn't take its place: a paste brings the first.)
  const now = clipboard.slideNewest && s ? elementMediaIds(s.elements, s.background) : elementMediaIds(clipboard.elements);
  const taken = new Set(now.filter((id) => game.media.some((m) => m.id === id)));
  const files = once(all);
  clipboard.media = clone(
    once([
      ...withPhoneCopies(
        files.filter((m) => !m.phoneCopy),
        poolFor(game, taken),
      ),
      ...files.filter((m) => m.phoneCopy),
    ]),
  );
}

/**
 * Copying a clue, a screen or buttons (`x`): keep the wheels, dice, tokens, stats, shops and 🤫 Cards of this game it
 * uses, and the files it and they show, so it pastes into another game with them.
 */
export function holdUsedBy(game: Game, x: unknown): void {
  // Until nothing more comes in: a token's Spend buttons point at shops and other tokens, a shop at the tokens it sells
  // and charges, a wheel's slices at tokens and other wheels… (as a copied round's, see bundleRound).
  const pick = (json: string) => USED.map((k) => listOf(game, k).filter((t) => json.includes(t.id)));
  let found = pick(JSON.stringify(x ?? null));
  for (let n = -1; n !== found.flat().length;) {
    n = found.flat().length;
    found = pick(JSON.stringify([x, found]));
  }
  USED.forEach((k, i) => ((clipboard as Record<Used, { id: string }[]>)[k] = clone(once([...found[i], ...listOf(clipboard, k)]))));
  // (And their 🗜 copies for phones: this game's own for the files `x` and what it uses here show, an earlier copy's for
  // the rest.)
  const taken = new Set(mediaShownBy([x, found], game.media).map((m) => m.id));
  const held = clipboard.media.filter((m) => !(m.phoneCopy && taken.has(m.phoneCopy.of)));
  const media = once([...held, ...mediaShownBy([x, ...USED.map((k) => clipboard[k])], game.media)]);
  clipboard.media = clone(withPhoneCopies(media, poolFor(game, taken)));
}

/**
 * Put a clue in the one copied-clue slot, with what it uses: a tile's (📋 Copy clue, 📋 Copy question), or a Final's or the
 * tiebreaker's question made into one (`from`: questioncopy.ts questionAsClue). `name`: what it was copied from.
 */
export function holdClue(game: Game, clue: Clue, from: 'final' | 'tiebreaker' | null, name: string): void {
  clipboard.clue = clone(clue);
  clipboard.clueFrom = from;
  clipboard.clueName = name;
  holdUsedBy(game, clipboard.clue);
}

/** Pasting what was copied in another game: add the files it shows that this game doesn't have. */
export function adoptMedia(game: Game, ids: string[]): void {
  for (const m of clipboard.media)
    if (ids.includes(m.id) && !game.media.some((x) => x.id === m.id))
      game.media.push({
        ...clone(m),
        name: uniqueMediaName(
          game.media.map((x) => x.name),
          m.name,
        ),
      });
}

/** Copy items to the in-app clipboard, and mark the system clipboard (`data`, when there is one) as ours. */
export function copyElements(game: Game, from: SlideElement[], data: DataTransfer | null): number {
  const items = clone(from);
  const words = items.flatMap((x) => (x.kind === 'text' && x.text.trim() ? [x.text] : [])).join('\n');
  clipboard.elements = items;
  clipboard.slideNewest = false;
  holdMedia(game);
  // (An RPG object's Spin button keeps its wheel.)
  holdUsedBy(game, items);
  clipboard.token = newId();
  clipboard.text = words || `${items.length} slide item${items.length === 1 ? '' : 's'}`;
  data?.setData('text/plain', clipboard.text);
  data?.setData(CLIP_TYPE, clipboard.token);
  return items.length;
}

/**
 * 📋 Copy slide: the whole slide (its background and items, not what holds it: a card's name, who it goes to), with its
 * files and the wheels, dice… it uses, so it pastes into another clue or game.
 */
export function copySlide(game: Game, slide: Slide): void {
  clipboard.slide = clone({ background: slide.background, elements: slide.elements });
  clipboard.slideNewest = true;
  holdMedia(game);
  holdUsedBy(game, clipboard.slide);
}

/** A paste is of our own copied items, unless something newer (a link, some text) was copied since. */
export function pastingOurs(data: DataTransfer | null): boolean {
  const text = data?.getData('text/plain') ?? '';
  const token = data?.getData(CLIP_TYPE) || data?.getData(OLD_CLIP_TYPE) || '';
  return !!clipboard.elements.length && (token ? token === clipboard.token : text === clipboard.text);
}

/**
 * A paste of items copied in another tab, or before the page was reloaded: the system clipboard is marked as ours but
 * this page doesn't have them (only their words, or "2 slide items" for items with none). Pasting asks to copy them
 * again rather than putting that placeholder on the slide.
 */
export function pastingGone(data: DataTransfer | null): boolean {
  if (!data || pastingOurs(data)) return false;
  const text = data.getData('text/plain') ?? '';
  const marked = !!(data.getData(CLIP_TYPE) || data.getData(OLD_CLIP_TYPE));
  return /^\d+ slide items?$/.test(text.trim()) && (marked || !clipboard.elements.length);
}

/**
 * Copy from a right-click menu: `copy` runs inside a copy event when the browser allows one (so the system clipboard
 * is marked as ours, and Ctrl+V pastes it back), else with no clipboard data.
 */
export function copyFromMenu(copy: (data: DataTransfer | null) => void): void {
  let done = false;
  const grab = (e: ClipboardEvent) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    done = true;
    copy(e.clipboardData);
  };
  window.addEventListener('copy', grab, true);
  try {
    document.execCommand('copy');
  } catch {
    // No copy event: the in-app clipboard still has it.
  } finally {
    window.removeEventListener('copy', grab, true);
  }
  if (!done) copy(null);
}
