// 💾 Keep for next time on a token made in a show (docs/HOST-UX-SPEC.md 2.6, the owner's answer 2): the token is written
// into the game being edited as it is now, its picture's file with it, and, when what it was made from is the game's (an
// item placed in the editor on a slide or the board, an adventure's object: Session.madeFrom), that thing gives it next
// time: a prize on its slide, a pile on its screen. Who holds it tonight is not saved. Session.keptTokens remembers it
// was kept, so a second press writes the same token again (a change made since), never a second copy.
import { newId, type Game, type Id, type Session, type SlideElement, type StatField } from './model';
import { clone } from './ops';
import { addMedia } from './roundcopy';
import { slideHolder } from './stageitems';

/** The token made tonight `id`, as it would be written into a game: everything but its id. */
const written = (f: StatField): Omit<StatField, 'id'> => {
  const { id: _id, ...rest } = clone(f);
  return rest;
};

/** The thing token `id` was made from, as game `to` has it (none: it was dropped tonight, or it's gone from the game). */
function madeFromIn(session: Session, to: Game, id: Id): SlideElement | undefined {
  const from = session.madeFrom?.[id];
  if (!from) return undefined;
  if ('slide' in from)
    return slideHolder(to, from.slide)
      ?.get()
      .find((e) => e.id === from.el);
  const world = to.worlds?.find((w) => w.id === from.world);
  for (const map of world?.maps ?? []) for (const screen of map.screens) for (const e of screen.slide.elements) if (e.id === from.el) return e;
  return undefined;
}

/**
 * Whether token `id` made tonight is in game `to` as it is now (its 💾 line reads `✓ Kept for next time` then). A change
 * made to it since it was kept: no, so a press keeps it again.
 */
export function keptNow(session: Session, to: Game, id: Id): boolean {
  const f = session.madeUp?.find((x) => x.id === id);
  const keptId = session.keptTokens?.[id];
  const there = keptId ? to.statFields?.find((x) => x.id === keptId) : undefined;
  return !!f && !!there && JSON.stringify(written(f)) === JSON.stringify(written(there));
}

/**
 * Write token `id` made tonight into game `to` (the editor's: call it inside the editor's step), from the show's game
 * `show` (its picture's file is there). Kept before (Session.keptTokens) and still in `to`: that token is written over,
 * keeping its id; else it's added under a new id. The thing it was made from, when `to` has it, gives it: a slide's
 * item as a prize (`gives`; one that's a prize already keeps its own), an adventure's object as a pile of one (an object
 * that is something else, such as a door or a shop, stays what it is). Returns the token as kept, or null when `id` isn't a token made tonight.
 */
export function keepToken(show: Game, session: Session, to: Game, id: Id): StatField | null {
  const f = session.madeUp?.find((x) => x.id === id);
  if (!f) return null;
  const was = session.keptTokens?.[id];
  const at = was ? (to.statFields ?? []).findIndex((x) => x.id === was) : -1;
  const kept: StatField = { ...written(f), id: at >= 0 ? was! : newId() };
  if (at >= 0) to.statFields![at] = kept;
  else to.statFields = [...(to.statFields ?? []), kept];
  if (kept.icon)
    addMedia(
      to,
      show.media.filter((m) => m.id === kept.icon),
    );
  const thing = madeFromIn(session, to, id);
  if (thing && 'slide' in session.madeFrom![id]) {
    // (A 💠 Prize already keeps giving its own token.)
    if (!thing.gives) thing.gives = { token: kept.id };
  } else if (thing && (!thing.role || thing.role.class === 'item'))
    thing.role = { ...(thing.role ?? {}), class: 'item', item: kept.id, qty: thing.role?.qty ?? 1 };
  session.keptTokens = { ...(session.keptTokens ?? {}), [id]: kept.id };
  return kept;
}
