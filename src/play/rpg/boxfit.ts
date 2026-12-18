/**
 * The adventure's host box (`.rh` in `.mode-host`) fits its height: what doesn't fit folds behind "＋N more ▾"
 * (docs/SEVEN-CHANGES-SPEC.md 2.5c). `use:boxFit` also writes the box's height on `.rh` as `--box-h`, which the wide
 * layout's pad and map go by (never by what is beside them, so a row that comes or goes beside them never grows or
 * shrinks the map between the two clicks of a double-click).
 */

/** A list that folds from its end: `n` things, `show(k)` leaves the first k in sight (k < n: "＋{n-k} more ▾" after them). */
export interface FoldList {
  n: number;
  show(k: number): void;
}

/**
 * The rule, on anything that can say how far it overflows (`over() <= 0`: it fits): everything first; then the Last:
 * line goes; then the objects fold from their end, down to one; then the chips, down to one; then the objects come
 * back, in order, as many as don't make it overflow more, then the chips, then Last: (what folded without helping,
 * beside something taller, an open ✎ Improvise say, all comes back). If it still doesn't fit, so be it (the box scrolls
 * down, its last resort). What stays in sight of each.
 */
export function fitLists(
  over: () => number,
  last: ((on: boolean) => void) | null,
  objects: FoldList,
  chips: FoldList,
): { last: boolean; objects: number; chips: number } {
  let o = objects.n;
  let c = chips.n;
  objects.show(o);
  chips.show(c);
  last?.(true);
  if (over() <= 0) return { last: !!last, objects: o, chips: c };
  last?.(false);
  if (over() <= 0) return { last: false, objects: o, chips: c };
  // (Down to one, never none: the line keeps its first object.)
  while (o > 1 && over() > 0) objects.show(--o);
  while (c > 1 && over() > 0) chips.show(--c);
  // Then each back while that overflows no more than before (a list whose folding didn't help gets all of its own back).
  o = giveBack(over, objects, o);
  c = giveBack(over, chips, c);
  if (last) {
    const was = Math.max(0, over());
    last(true);
    if (over() <= was) return { last: true, objects: o, chips: c };
    last(false);
  }
  return { last: false, objects: o, chips: c };
}

/** A list's things back while the box overflows no more than it did: all of them first (without their button they may
 *  fit where one fewer with it doesn't), else one at a time. How many are in sight. */
function giveBack(over: () => number, list: FoldList, k: number): number {
  if (k >= list.n) return k;
  const was = Math.max(0, over());
  list.show(list.n);
  if (over() <= was) return list.n;
  list.show(k);
  while (k < list.n) {
    list.show(k + 1);
    if (over() > was) {
      list.show(k);
      break;
    }
    k++;
  }
  return k;
}

/**
 * A list of things in the page, folded by `data-folded`; its button shown (with its count) while some are. While it's
 * being fitted the button is put away by `data-folded` too, and `hidden` is set once it's done (`settle`): the button
 * going `hidden` even for a moment loses the keys when it has them (opened from the keyboard, its list coming makes the
 * box fit itself again), and a fold by `data-folded` that's undone in the same run doesn't.
 */
function domList(items: HTMLElement[], button: HTMLElement | null): FoldList & { settle(): void } {
  if (button) button.hidden = false;
  return {
    n: items.length,
    show(k) {
      items.forEach((el, i) => el.toggleAttribute('data-folded', i >= k));
      if (!button) return;
      button.toggleAttribute('data-folded', k >= items.length);
      const count = button.querySelector('[data-more-count]');
      const text = k < items.length ? `＋${items.length - k} more ▾` : '';
      if (count && count.textContent !== text) count.textContent = text;
    },
    settle() {
      if (!button) return;
      const off = button.hasAttribute('data-folded');
      button.removeAttribute('data-folded');
      if (button.hidden !== off) button.hidden = off;
    },
  };
}

export interface BoxFitOptions {
  /** After each fit: the folded players' ids and the folded objects' ids. */
  onfit?: (folded: { chips: string[]; objects: string[] }) => void;
}

/**
 * What a fit was made for: the sizes, which players and objects are listed (by id) and the box's text. A run that finds
 * the same leaves the box as it is; anything else fits it again (a walk to a screen with as many objects, and as much
 * text, lists other objects, unfolded until they are fitted).
 */
export function fitKey(sizes: string, chipIds: string[], objectIds: string[], text: string): string {
  return JSON.stringify([sizes, chipIds, objectIds, text]);
}

/** `use:boxFit` on `.rh`: keeps the rule (and `--box-h`) as the box, the window or what's in it changes. */
export function boxFit(rh: HTMLElement, opts: BoxFitOptions = {}): { update(o: BoxFitOptions): void; destroy(): void } {
  const box = rh.closest<HTMLElement>('.mode-host');
  if (!box) return { update() {}, destroy() {} };
  let frame = 0;
  let key = '';
  let said = '';
  const mo = new MutationObserver(() => soon());
  const watch = () => mo.observe(rh, { childList: true, characterData: true, subtree: true });
  const run = (): void => {
    frame = 0;
    const chipEls = [...rh.querySelectorAll<HTMLElement>('.side > [data-host-players] > [data-player-row]')];
    const objEls = [...rh.querySelectorAll<HTMLElement>('[data-objects-line] > [data-fold-item]')];
    const now = () =>
      fitKey(
        `${box.clientWidth}x${box.clientHeight} ${box.parentElement?.clientHeight ?? 0}/${box.parentElement?.childElementCount ?? 0} ${rh.clientWidth}`,
        chipEls.map((el) => el.dataset.playerId ?? ''),
        objEls.map((el) => el.dataset.foldItem ?? ''),
        rh.textContent ?? '',
      );
    if (now() === key) return;
    mo.disconnect();
    const lastEl = rh.querySelector<HTMLElement>('[data-last]');
    // The box's room, read with everything in it shown and the map at its tallest: the box is as tall as what it holds
    // up to its room, so read with less in it, it would say less. (Inside its padding: a map as tall as the box with
    // its padding would never let the box fit.)
    for (const el of [...chipEls, ...objEls]) el.removeAttribute('data-folded');
    lastEl?.removeAttribute('data-folded');
    rh.style.setProperty('--box-h', '200px');
    const cs = getComputedStyle(box);
    rh.style.setProperty('--box-h', `${Math.max(0, box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom))}px`);
    const objects = domList(objEls, rh.querySelector<HTMLElement>('[data-objects-more]'));
    const chips = domList(chipEls, rh.querySelector<HTMLElement>('.side > [data-host-players] [data-chips-more]'));
    fitLists(() => box.scrollHeight - box.clientHeight - 1, lastEl ? (on) => lastEl.toggleAttribute('data-folded', !on) : null, objects, chips);
    objects.settle();
    chips.settle();
    key = now();
    watch();
    const folded = {
      chips: chipEls.filter((el) => el.hasAttribute('data-folded')).map((el) => el.dataset.playerId ?? ''),
      objects: objEls.filter((el) => el.hasAttribute('data-folded')).map((el) => el.dataset.foldItem ?? ''),
    };
    const say = JSON.stringify(folded);
    if (say !== said) {
      said = say;
      opts.onfit?.(folded);
    }
  };
  const soon = (): void => {
    if (!frame) frame = requestAnimationFrame(run);
  };
  const ro = new ResizeObserver(soon);
  ro.observe(box);
  ro.observe(rh);
  // (And what holds the box: the box is as tall as what it holds, up to its room, so room it gets back, an Amount row
  // closing under it, shows there and not on the box.)
  if (box.parentElement) ro.observe(box.parentElement);
  // (Its room is what's left of that by the box's neighbours there: one that comes or goes changes it.)
  const around = new MutationObserver(() => soon());
  if (box.parentElement) around.observe(box.parentElement, { childList: true });
  watch();
  soon();
  return {
    update(o) {
      opts = o;
    },
    destroy() {
      ro.disconnect();
      mo.disconnect();
      around.disconnect();
      if (frame) cancelAnimationFrame(frame);
    },
  };
}
