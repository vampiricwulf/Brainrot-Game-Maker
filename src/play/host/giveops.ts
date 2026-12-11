// 💠 Give's clicks (GiveRow): one press hands a prize over, a press on its ✓ takes it back. A given prize's ✓ comes where
// its button was, so both go through the panel's click guard: the second click of a double-click (a slow one on the same
// spot within a second too) is dropped, never a give and a take-back in one.
import type { Game, Id, PrizeGiven, Session, SlideElement } from '../../lib/model';
import type { Live } from '../../lib/live';
import { givePrize, takePrizeBack, type PrizePress } from '../../lib/prizes';
import type { Viewer } from '../../lib/visibility';
import type { ClickGuard } from './guard';

type Click = Pick<MouseEvent, 'detail' | 'clientX' | 'clientY'> & { shiftKey?: boolean };

/**
 * A click on a control that puts another in its place goes through (the guard notes it). A key on a focused button
 * (detail 0) has no place: its 0, 0 is no spot two buttons share.
 */
const goes = (guard: ClickGuard, control: string, e: Click): boolean =>
  guard.press(control, e.detail, { ...(e.detail >= 1 ? { x: e.clientX, y: e.clientY } : {}), redraw: true }) === 'go';

/**
 * A click on a prize's button: what came of it (givePrize), or null for the rest of a double-click. Shift with a mouse
 * click moves a one-of-a-kind someone else holds without asking; a key on a focused button (detail 0) always asks.
 */
export function givePress(
  guard: ClickGuard,
  e: Click,
  game: Game,
  session: Session,
  el: SlideElement,
  to: Id,
  opts: { viewer: Viewer; live?: Live },
): PrizePress | null {
  return goes(guard, `give:${el.id}`, e) ? givePrize(game, session, el, to, { ...opts, move: !!e.shiftKey && e.detail >= 1 }) : null;
}

/** A click on a given prize's ✓: what to tell the host (takePrizeBack; '' when the step's own words say it), or null for the rest of a double-click. */
export function takePress(guard: ClickGuard, e: Click, game: Game, session: Session, item: Id, g: PrizeGiven): string | null {
  return goes(guard, `given:${item}:${g.at}`, e) ? (takePrizeBack(game, session, item, g.at) ?? '') : null;
}
