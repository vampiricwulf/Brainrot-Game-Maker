// 💾 Keep for next time on a token made in a show, from its menu or its ✎ box (docs/HOST-UX-SPEC.md 2.6): keeptoken.ts
// writes it into the editor's game, as one of the editor's steps (as a screen kept from an adventure is: RpgHost keep).
import { app } from '../../lib/app.svelte';
import { step } from '../../lib/history.svelte';
import { keepToken, keptNow } from '../../lib/keeptoken';
import type { MenuItem } from '../../lib/menustate.svelte';
import type { Game, Id, Session, StatField } from '../../lib/model';
import { PANEL_VIEWER, statSeenBy } from '../../lib/visibility';

/** What 💾 Keep for next time says once it's kept (a 🔒 one in one window: no name, the panel's on stream). */
export function keptSay(f: StatField, oneWindow: boolean): string {
  return oneWindow && !statSeenBy(f, PANEL_VIEWER) ? 'Kept for next time' : `Kept: “${f.name}” is in the game from now on`;
}

/**
 * Keep token `id` made tonight: what to say (the toast). The editor open on another game: nowhere to keep it, said so.
 */
export function keepTonight(game: Game, session: Session, id: Id, oneWindow: boolean): string | null {
  const f = session.madeUp?.find((x) => x.id === id);
  if (!f) return null;
  if (app.game.id !== game.id) return 'The editor has a different game open, so there’s nowhere to keep it';
  const label = statSeenBy(f, PANEL_VIEWER) ? `Keep “${f.name}” from the show` : 'Keep a token from the show';
  step(label, () => keepToken(game, session, app.game, id), { during: 'play' });
  return keptSay(f, oneWindow);
}

/** Its line on a token made tonight's menu: `💾 Keep for next time`, or `✓ Kept for next time` while the game has it as it is. */
export function keepItem(game: Game, session: Session, id: Id, oneWindow: boolean, say: (text: string) => void): MenuItem {
  const kept = app.game.id === game.id && keptNow(session, app.game, id);
  return kept
    ? { label: '✓ Kept for next time', hint: 'The game has it, as it is now', disabled: true, onclick: () => {} }
    : {
        label: '💾 Keep for next time',
        hint: 'Write it into the game, as it is now',
        onclick: () => {
          const said = keepTonight(game, session, id, oneWindow);
          if (said) say(said);
        },
      };
}
