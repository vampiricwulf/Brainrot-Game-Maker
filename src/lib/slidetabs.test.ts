import { describe, expect, it } from 'vitest';
import { slideTabMenu, slideTabTitle, tabFor, tabOpens, type SlideTabActs, type SlideTabRow } from './slidetabs';
import type { MenuEntry } from './menustate.svelte';

const acts = (): SlideTabActs & { done: string[] } => {
  const done: string[] = [];
  return {
    done,
    duplicate: () => done.push('duplicate'),
    copy: () => done.push('copy'),
    paste: (over) => done.push(over ? 'paste over' : 'paste new'),
    move: (d) => done.push(`move ${d}`),
    remove: () => done.push('remove'),
    add: () => done.push('add'),
    rename: () => done.push('rename'),
    sameAsAnswer: () => done.push('same'),
    phone: () => done.push('phone'),
  };
};
/** The items as shown: "label [key]", greyed ones marked "(off)". */
const shown = (m: MenuEntry[]) =>
  m.map((e) => ('heading' in e ? `# ${e.heading}` : 'sep' in e || 'row' in e ? '—' : `${e.label}${e.keys ? ` [${e.keys}]` : ''}${e.disabled ? ' (off)' : ''}`));
const item = (m: MenuEntry[], label: string) => m.find((e) => 'label' in e && e.label === label) as Extract<MenuEntry, { label: string }>;

describe("a slide tab's menu", () => {
  it('a question slide: duplicate, copy, the safe paste first, then the moves and delete', () => {
    const a = acts();
    const m = slideTabMenu({ tab: 'q', name: 'Question 2', at: 1, count: 3, copied: true }, a);
    expect(shown(m)).toEqual([
      '# Question 2',
      '⧉ Duplicate slide [Ctrl+D]',
      '📋 Copy slide [Ctrl+C]',
      '📋 Paste as a new slide after it [Ctrl+V]',
      '📋 Paste over it',
      '—',
      '◀ Move earlier [Alt+←]',
      '▶ Move later [Alt+→]',
      '—',
      '🗑 Delete slide [Delete]',
    ]);
    item(m, '📋 Paste as a new slide after it').onclick();
    item(m, '📋 Paste over it').onclick();
    item(m, '◀ Move earlier').onclick();
    expect(a.done).toEqual(['paste new', 'paste over', 'move -1']);
  });
  it('greys what can’t be done: pasting with nothing copied, moving past an end, deleting the only one', () => {
    const m = slideTabMenu({ tab: 'q', name: 'Question slide', at: 0, count: 1, copied: false }, acts());
    expect(shown(m).filter((l) => l.endsWith('(off)'))).toEqual([
      '📋 Paste as a new slide after it [Ctrl+V] (off)',
      '📋 Paste over it (off)',
      '◀ Move earlier [Alt+←] (off)',
      '▶ Move later [Alt+→] (off)',
      '🗑 Delete slide [Delete] (off)',
    ]);
  });
  it('shows Ctrl+V on the paste as a new slide only while the slide is what was copied last', () => {
    // (Items copied since: Ctrl+V on the tab pastes those onto the slide.)
    for (const tab of ['q', 'a'] as const) {
      const label = tab === 'q' ? '📋 Paste as a new slide after it' : '📋 Paste as a new slide before it';
      const since = item(slideTabMenu({ tab, name: 'Tab', at: 0, count: 2, copied: true, newest: false }, acts()), label);
      expect(since.keys).toBeUndefined();
      expect(since.disabled).toBeFalsy();
      expect(since.hint).toMatch(/Ctrl\+V on the tab pastes the items/);
      expect(item(slideTabMenu({ tab, name: 'Tab', at: 0, count: 2, copied: true, newest: true }, acts()), label).keys).toBe('Ctrl+V');
    }
  });
  it('the answer: copy, its pastes and a question slide before it', () => {
    const m = slideTabMenu({ tab: 'a', name: 'Answer slide', at: 0, count: 1, copied: true }, acts());
    expect(shown(m)).toEqual([
      '# Answer slide',
      '📋 Copy slide [Ctrl+C]',
      '📋 Paste as a new slide before it [Ctrl+V]',
      '📋 Paste over it',
      '—',
      '＋ Add a question slide before it',
    ]);
  });
  it('a 🤫 card: its own verbs, rename, duplicate, copy, the moves and delete, no paste', () => {
    const a = acts();
    const m = slideTabMenu(
      { tab: 'card', name: '🤫 Clue tip', at: 0, count: 2, copied: true, card: { empty: true, answer: true, phone: true, full: false } },
      a,
    );
    expect(shown(m)).toEqual([
      '# 🤫 Clue tip',
      '⧉ Same as the answer',
      '✓ 📱 On their phone',
      '—',
      '✎ Rename [F2]',
      '⧉ Duplicate card [Ctrl+D]',
      '📋 Copy slide [Ctrl+C]',
      '—',
      '◀ Move earlier [Alt+←] (off)',
      '▶ Move later [Alt+→]',
      '—',
      '🗑 Delete card',
    ]);
    item(m, '⧉ Same as the answer').onclick();
    item(m, '🗑 Delete card').onclick();
    expect(a.done).toEqual(['same', 'remove']);
    const full = slideTabMenu(
      { tab: 'card', name: 'Card 1', at: 0, count: 6, copied: false, card: { empty: false, answer: true, phone: false, full: true } },
      acts(),
    );
    expect(item(full, '⧉ Same as the answer').disabled && item(full, '⧉ Duplicate card').disabled).toBe(true);
  });
  it('📱 On their phone is greyed in a window viewers see, never ticked', () => {
    const card = { empty: false, answer: true, phone: true, full: false, phoneOff: true };
    const m = slideTabMenu({ tab: 'card', name: 'Card 1', at: 0, count: 1, copied: false, card }, acts());
    expect(item(m, '📱 On their phone').disabled).toBe(true);
  });
  it('a card of a tile with no answer has no ⧉ Same as the answer', () => {
    const card = { empty: true, answer: false, phone: false, full: false };
    const m = (plain: boolean) => shown(slideTabMenu({ tab: 'card', name: 'Card 1', at: 0, count: 1, plain, copied: false, card }, acts()));
    expect(m(false)).toContain('⧉ Same as the answer (off)');
    expect(m(true)).toEqual(m(false).filter((l) => !l.includes('Same as the answer')));
  });
  it('a slides round says slide, never question slide', () => {
    const m = slideTabMenu({ tab: 'q', name: 'Slide 1', at: 0, count: 1, plain: true, copied: false }, acts());
    expect(item(m, '🗑 Delete slide').hint).toBe('The only slide stays (empty it instead)');
  });
});

describe('the tabs the keys open', () => {
  // Two question slides, two cards, the answer: tabs 0 to 4.
  const row: SlideTabRow = { questions: 2, cards: 2 };
  const walk = (r: SlideTabRow, from: number) => ['ArrowLeft', 'ArrowRight', 'Home', 'End'].map((k) => tabFor(k, from, r));
  it('← → go along and stop at the ends, Home and End go to them, another key opens none', () => {
    expect(walk(row, 0)).toEqual([0, 1, 0, 4]);
    expect(walk(row, 2)).toEqual([1, 3, 0, 4]);
    expect(walk(row, 4)).toEqual([3, 4, 0, 4]);
    expect(tabFor('a', 1, row)).toBeNull();
  });
  it('plain slides have no answer to go to', () => {
    expect(walk({ questions: 3, cards: 0, plain: true }, 2)).toEqual([1, 2, 0, 2]);
  });
  it('a Just slides tile’s go on to its 🤫 cards, and stop at the last one', () => {
    const plain = { ...row, plain: true };
    expect(walk(plain, 0)).toEqual([0, 1, 0, 3]);
    expect(walk(plain, 2)).toEqual([1, 3, 0, 3]);
    expect(walk(plain, 3)).toEqual([2, 3, 0, 3]);
    expect([0, 1, 2, 3, 4].map((i) => tabOpens(plain, i))).toEqual([true, true, true, true, false]);
    expect([1, 2].map((i) => tabOpens({ ...plain, shut: true }, i))).toEqual([true, false]);
  });
  it('never a shut one: the cards and the answer, in a window viewers see', () => {
    const shut = { ...row, shut: true };
    for (let from = 0; from < 5; from++) for (const to of walk(shut, from)) expect(to).toBeLessThan(2);
    expect([0, 1, 2, 3, 4, 5].map((i) => tabOpens(shut, i))).toEqual([true, true, false, false, false, false]);
    expect([0, 1, 2, 3, 4, 5].map((i) => tabOpens(row, i))).toEqual([true, true, true, true, true, false]);
  });
});

describe("a slide tab's tooltip", () => {
  it("gives the slide's first words", () => {
    expect(slideTabTitle('S3', 'House rules\nNo phones')).toBe('S3 · “House rules”');
    expect(slideTabTitle('Answer', '', 'Hidden until revealed')).toBe('Answer · (no words yet)\nHidden until revealed');
  });
});
