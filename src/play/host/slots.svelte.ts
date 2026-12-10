/**
 * The host panel's shared places, filled by the parts inside it:
 * - NEXT: the one main button of the moment, always in the same cell at the right of the action row, with its key: the
 *   blue button, the show's next step from Play (goon.ts: Show board ▶, 👁 Reveal answer, ▦ Done ▶ board, Next turn ▶…),
 *   never a part's own action.
 * - The confirmation strip: a question (Leave this game? Next round with clues left?) as one full-width strip above the
 *   panel's fixed bar, never squeezed into a row of buttons.
 * - The status line's "⚠ Viewers see this" chip, in one window: what each box on screen says viewers can read of it.
 * - The stage's menu: what each box on screen adds to it (see stagemenu.ts), in the main button's order.
 */
import { getContext, onDestroy, setContext, untrack } from 'svelte';
import { ask as askDialog } from '../../lib/ask.svelte';
import { clickGuard, type ClickGuard } from './guard';
import type { MenuEntry } from '../../lib/menustate.svelte';
import type { StageItem } from './stagemenu';
import type { Verb } from './verbs';

/**
 * The fixed places in a clue's row of buttons (its data-flow mark): the slides' pager (◀ Slide, Next slide ▶), 👁 Reveal
 * answer / 🙈 Hide answer, ↩ Put back (keep tile), and ▦ Done ▶ board (the tiebreaker's ↩ Back to results).
 */
export type FlowPlace = 'pager' | 'reveal' | 'putback' | 'done';

/**
 * A step button: the main button (the blue button's step, from Play: goon.ts) or a box's own action (StepButton): what
 * it says, its key (shown as a small key cap), and what it does.
 */
export type NextAction = {
  label: string;
  run: () => void;
  key?: string;
  title?: string;
  disabled?: boolean;
  /** Quiet buttons right beside it, on its left, in the same cell (◀ Previous turn beside Next turn ▶). */
  also?: NextAction[];
  /** It does the step of this place in the row (Next slide ▶, 👁 Reveal answer…): it carries the same mark. */
  flow?: FlowPlace;
  /**
   * A box's step that can't be undone (📤 Send and start): a click within a second of the step before it waits, and this
   * says why ("The question just went up: click again to send the cards"). Never the main button's: it doesn't send.
   */
  final?: string;
};

/** A question for the confirmation strip (as InlineAsk takes it). */
export type HostAsk = {
  /**
   * Which question this is, for one whose words follow the game (a phone joining, the audience window closing): while it
   * stays the same, the words change in place, what's typed and the keys kept. Without one, any new object is a new
   * question: a fresh box, taking no clicks in its first moment. (Never the words: two players can share a name.)
   */
  key?: unknown;
  text: string;
  ok: string;
  cancel?: string;
  danger?: boolean;
  /** A second answer (InlineAsk's alt), red and set apart when it can't be taken back (`altDanger`). */
  alt?: string;
  onalt?: () => void;
  altDanger?: boolean;
  /** It wants some text (the box's placeholder and name), starting as `value`: onok gets what was typed. */
  field?: string;
  value?: string;
  /** Its box takes a number (how many to give or drop): a spin box. */
  number?: boolean;
  onok: (text: string) => void;
  oncancel: () => void;
};

/**
 * Who adds to the stage's menu: the boxes (a tool's, a Daily Double's, a 🤝 partner clue's, the Final's, the end
 * screen's, a board game's turn box, the round's own row too), and the panel's own row (its flow: the clue's buttons),
 * in the main button's order.
 */
export type MenuFrom = 'turn' | 'board' | 'tool' | 'dd' | 'partner' | 'final' | 'end' | 'flow';
const MENU_ORDER: MenuFrom[] = ['tool', 'flow', 'dd', 'partner', 'final', 'end', 'turn', 'board'];

/**
 * Who adds this moment's verbs to a player's menu (see offerPlayerVerbs): 🤫 Send a card… (only in its own box), the
 * panel's own row (a clue's ✔ / ✘, as the chips give them), the Daily Double's box, the Final's.
 */
export type VerbsFrom = 'card' | 'flow' | 'dd' | 'final';
const VERBS_ORDER: VerbsFrom[] = ['card', 'flow', 'dd', 'final'];

/**
 * A box's verbs for one player: what its own buttons do for them. `at`: where the menu was opened (a box offers some only
 * from inside it). `panel`: it works in the host panel (a box to type in), so the controls come back first if hidden.
 */
export type PlayerVerb = Extract<MenuEntry, { label: string }> & { panel?: boolean };
export type PlayerVerbs = (id: string, at: Element | null) => PlayerVerb[];

type Slots = {
  /** What each box adds to the stage's menu (see offerMenu). */
  menus: Partial<Record<MenuFrom, () => StageItem[]>>;
  /** What each box adds to a player's menu (see offerPlayerVerbs): a list, as two 🤫 Send a card… boxes can be up. */
  verbs: Partial<Record<VerbsFrom, PlayerVerbs[]>>;
  ask: HostAsk | null;
  /** What the boxes on screen say viewers can read of them (see offerExposed). */
  exposed: (() => string | null)[];
};

const KEY = Symbol('host-slots');
const GUARD = Symbol('host-guard');

/**
 * The host panel: make the places (its parts find them), and its one click guard (see guard.ts: panelGuard), for the
 * main button, the boxes' step buttons and their player buttons.
 */
export function hostSlots(): Slots & { viewersSee: () => string[]; menu: () => StageItem[]; playerVerbs: PlayerVerbs } {
  const s = $state<Slots>({ menus: {}, verbs: {}, ask: null, exposed: [] });
  setContext(KEY, s);
  setContext(GUARD, clickGuard());
  return Object.assign(s, {
    /** What the boxes on screen say viewers can read of them, once each. */
    viewersSee: () => [...new Set(s.exposed.map((get) => get()).filter((x): x is string => !!x))],
    /** What the boxes on screen add to the stage's menu, in the main button's order. */
    menu: () => MENU_ORDER.flatMap((k) => s.menus[k]?.() ?? []),
    /** What the boxes on screen add to a player's menu, first in it. */
    playerVerbs: (id: string, at: Element | null) => VERBS_ORDER.flatMap((k) => (s.verbs[k] ?? []).flatMap((get) => get(id, at))),
  });
}

/** A box's step: its words (VERBS), what it does, and what's particular to it now (greyed, a tooltip, its hold). */
export function step(v: Verb, run: () => void, more: Partial<NextAction> = {}): NextAction {
  return { label: v.label, ...(v.key ? { key: v.key } : {}), ...(v.title ? { title: v.title } : {}), run, ...more };
}

/** The host panel's click guard, for the panel and its parts (outside a panel, one of its own). */
export function panelGuard(): ClickGuard {
  return getContext<ClickGuard | undefined>(GUARD) ?? clickGuard();
}

/**
 * A box's own items for the stage's menu (✎ Edit wheel, ⇄ Swap, its steps as they are in the box), offered while the
 * box is on screen (see stagemenu.ts). They show only what the box shows: in one window, never a card's words, a part,
 * a wager or a typed answer.
 */
export function offerMenu(from: MenuFrom, get: () => StageItem[]): void {
  const s = getContext<Slots | undefined>(KEY);
  if (!s) return;
  $effect(() => {
    untrack(() => (s.menus[from] = get));
    return () => untrack(() => s.menus[from] === get && delete s.menus[from]);
  });
}

/**
 * A box's own actions for one player, first in that player's menu (this moment's verbs: who found a Daily Double, plays
 * or sits out the Final…), offered while the box is on screen. The same list for every player (one that doesn't fit them
 * greyed), so the menu's next group starts at the same depth. Only what the box shows: in one window, never a wager.
 */
export function offerPlayerVerbs(from: VerbsFrom, get: PlayerVerbs): void {
  const s = getContext<Slots | undefined>(KEY);
  if (!s) return;
  $effect(() => {
    untrack(() => (s.verbs[from] = [...(s.verbs[from] ?? []), get]));
    return () => untrack(() => (s.verbs[from] = (s.verbs[from] ?? []).filter((g) => g !== get)));
  });
}

/**
 * One window: what a box says viewers can read of it while it's on screen ("⚠ Viewers can see this window: they can
 * read a card's name here, never what's on it."), null for nothing. The status line shows one "⚠ Viewers see this"
 * chip for all of them, always in view, their sentences in its tooltip and for screen readers.
 */
export function offerExposed(get: () => string | null): void {
  const s = getContext<Slots | undefined>(KEY);
  if (!s) return;
  $effect(() => {
    untrack(() => s.exposed.push(get));
    return () =>
      untrack(() => {
        const i = s.exposed.indexOf(get);
        if (i >= 0) s.exposed.splice(i, 1);
      });
  });
}

/** The confirmation strip, from a part inside the panel (null puts it away). Outside a panel it does nothing. */
export function hostAsk(): (ask: HostAsk | null) => void {
  const s = getContext<Slots | undefined>(KEY);
  return (ask) => {
    if (s) s.ask = ask;
  };
}

/**
 * A yes-or-no question in the confirmation strip, from a part inside the panel: true for the answer button. A new one
 * replaces it (that one answers no), and so does the part going. Outside a panel, the app's own question box asks.
 */
export function hostConfirm(): (text: string, opts: { ok: string; cancel?: string; danger?: boolean }) => Promise<boolean> {
  const s = getContext<Slots | undefined>(KEY);
  let open: { ask: HostAsk | null; done: (yes: boolean) => void } | null = null;
  const end = (yes: boolean) => {
    if (!open) return;
    const { ask, done } = open;
    open = null;
    if (s && s.ask === ask) s.ask = null;
    done(yes);
  };
  onDestroy(() => end(false));
  return (text, opts) => {
    if (!s) return askDialog(text, opts);
    end(false);
    return new Promise((done) => {
      open = { ask: null, done };
      s.ask = { text, ...opts, onok: () => end(true), oncancel: () => end(false) };
      // (The strip's own copy, to know it's still this one.)
      open.ask = s.ask;
    });
  };
}
