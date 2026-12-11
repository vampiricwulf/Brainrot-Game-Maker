// A slide tab's right-click menu (a clue's, the tiebreaker's, a Final's, a slides round's), in the editors' one order
// (menuOf), and its tooltip. SlideTabs draws the tabs.
import { menuItem, menuOf, type MenuEntry } from './menustate.svelte';
import { short } from './layerlabel';
import { MAX_CARDS } from './model';

/** What a slide tab's menu does: the editor that has the tabs runs each on the tab it's for. */
export interface SlideTabActs {
  duplicate: () => void;
  copy: () => void;
  /** 📋 Paste the copied slide as a new slide (after a question slide, before the answer), or over this one. */
  paste: (over: boolean) => void;
  move: (d: -1 | 1) => void;
  remove: () => void;
  /** The Answer's ＋ Add a question slide before it. */
  add: () => void;
  /** A 🤫 card's: its Card name box (F2), ⧉ Same as the answer and 📱 On their phone. */
  rename?: () => void;
  sameAsAnswer?: () => void;
  phone?: () => void;
}

export interface SlideTabMenu {
  /** A question slide's tab, the Answer's, or a 🤫 card's. */
  tab: 'q' | 'a' | 'card';
  /** The heading: the tab's own name ("Question 2", "Answer slide", "🤫 Clue tip"). */
  name: string;
  /** Its place among the question slides (a card's among the cards), and how many there are. */
  at: number;
  count: number;
  /**
   * Slides with nothing to answer (a slides round, a 📽️ Just slides tile): "slide", never "question slide", and no
   * ⧉ Same as the answer on a card.
   */
  plain?: boolean;
  /** A slide is copied to paste. */
  copied: boolean;
  /**
   * False when items were copied since the slide: Ctrl+V on the tab then pastes those onto the slide, so its paste as a
   * new slide shows no key.
   */
  newest?: boolean;
  /**
   * A card's: it has nothing on it yet (⧉ Same as the answer), the answer has, 📱 On their phone is on, the cards are
   * full; `phoneOff`: viewers see this window, so 📱 On their phone is off (it names the card's files).
   */
  card?: { empty: boolean; answer: boolean; phone: boolean; full: boolean; phoneOff?: boolean };
}

/** A row of slide tabs: the question slides first, then the 🤫 cards, then the answer. */
export interface SlideTabRow {
  questions: number;
  cards: number;
  /** Slides with nothing to answer (a slides round, a 📽️ Just slides tile with its cards): no Answer tab. */
  plain?: boolean;
  /** The cards' and the answer's tabs are shut (a question button's window that viewers see, until 🫣 Peek). */
  shut?: boolean;
}

/** Whether tab `i` is one that's there and not shut. */
export const tabOpens = (row: SlideTabRow, i: number): boolean => i >= 0 && i <= lastTab(row);

/** The last tab that opens: the answer; with none, the last card; the last question slide while the cards and the answer are shut. */
export const lastTab = (row: SlideTabRow): number => (row.shut ? row.questions - 1 : row.questions + row.cards - (row.plain ? 1 : 0));

/** The tab that ←, →, Home or End opens from tab `now` (never a shut one), or null for another key. */
export function tabFor(key: string, now: number, row: SlideTabRow): number | null {
  if (key === 'ArrowLeft') return Math.max(0, Math.min(now - 1, lastTab(row)));
  if (key === 'ArrowRight') return Math.min(lastTab(row), now + 1);
  if (key === 'Home') return 0;
  return key === 'End' ? lastTab(row) : null;
}

/**
 * A slide tab's menu. A question slide's: ⧉ Duplicate slide, 📋 Copy slide, 📋 Paste as a new slide after it (Ctrl+V,
 * the safe one, while the slide is what was copied last), 📋 Paste over it, ◀ ▶, 🗑 Delete slide. The Answer's: 📋 Copy slide, its pastes, ＋ Add a question slide
 * before it. A 🤫 card's: ⧉ Same as the answer and 📱 On their phone, ✎ Rename (F2), ⧉ Duplicate card, 📋 Copy slide,
 * ◀ ▶ and 🗑 Delete card (no paste: Ctrl+V there pastes items on the card, as on its slide; nothing of an answer where
 * there's none).
 */
export function slideTabMenu(m: SlideTabMenu, act: SlideTabActs): MenuEntry[] {
  const copy = menuItem.copy(act.copy, {
    label: '📋 Copy slide',
    hint: 'The whole slide, to paste as a new slide or over another one (in this game or another)',
  });
  const off = !m.copied ? { disabled: true, hint: 'Copy a slide first (📋 Copy slide)' } : {};
  /** The paste as a new slide: Ctrl+V on the tab does it, unless items were copied since (it pastes those). */
  const asNew = m.copied && m.newest === false ? { keys: false as const, hint: 'Ctrl+V on the tab pastes the items you copied since, onto the slide' } : {};
  const moves = (what: string) => [
    menuItem.left(() => act.move(-1), { label: '◀ Move earlier', disabled: m.at === 0, hint: `Move this ${what} one place earlier` }),
    menuItem.right(() => act.move(1), { label: '▶ Move later', disabled: m.at >= m.count - 1, hint: `Move this ${what} one place later` }),
  ];
  if (m.tab === 'card') {
    const c = m.card ?? { empty: false, answer: false, phone: false, full: false };
    return menuOf({
      heading: m.name,
      verbs: [
        ...(m.plain
          ? []
          : [
              {
                label: '⧉ Same as the answer',
                onclick: () => act.sameAsAnswer?.(),
                disabled: !c.empty || !c.answer,
                hint: !c.empty ? 'Only on an empty card' : !c.answer ? 'The answer slide is empty' : 'A copy of the answer slide on this card, once',
              },
            ]),
        {
          label: `${c.phone && !c.phoneOff ? '✓ ' : ''}📱 On their phone`,
          onclick: () => act.phone?.(),
          disabled: c.phoneOff,
          hint: c.phoneOff ? 'Viewers see this window, and it names the card’s files' : 'The card exactly as a player’s phone gets it',
        },
      ],
      rename: menuItem.rename(() => act.rename?.()),
      duplicate: menuItem.duplicate(act.duplicate, { label: '⧉ Duplicate card', disabled: c.full, hint: c.full ? `It holds ${MAX_CARDS} cards` : undefined }),
      copy,
      move: moves('card'),
      // (Delete on a card's tab does nothing, as on the Answer's: this is the way, or 🗑 Delete card by the tabs.)
      delete: menuItem.delete('card', act.remove, { keys: false }),
    });
  }
  if (m.tab === 'a')
    return menuOf({
      heading: m.name,
      copy,
      paste: [
        menuItem.paste(() => act.paste(false), { label: '📋 Paste as a new slide before it', ...off, ...asNew }),
        { label: '📋 Paste over it', onclick: () => act.paste(true), ...off },
      ],
      insert: [{ label: '＋ Add a question slide before it', onclick: act.add }],
    });
  const slide = m.plain ? 'slide' : 'question slide';
  return menuOf({
    heading: m.name,
    duplicate: menuItem.duplicate(act.duplicate, { label: '⧉ Duplicate slide', hint: 'A copy of it, right after it' }),
    copy,
    paste: [
      menuItem.paste(() => act.paste(false), { label: '📋 Paste as a new slide after it', ...off, ...asNew }),
      { label: '📋 Paste over it', onclick: () => act.paste(true), ...off },
    ],
    move: moves(slide),
    delete: menuItem.delete('slide', act.remove, { disabled: m.count < 2, hint: m.count < 2 ? `The only ${slide} stays (empty it instead)` : undefined }),
  });
}

/** A slide tab's tooltip: its name and the slide's first words ("S3 · House rules"), then `more`. */
export function slideTabTitle(name: string, words: string, more?: string): string {
  const w = short(words);
  return `${name} · ${w ? `“${w}”` : '(no words yet)'}${more ? `\n${more}` : ''}`;
}
