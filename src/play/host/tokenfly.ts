// 💠 Make it a token… on the stage, in a show (docs/HOST-UX-SPEC.md 2.6): a picture or text box viewers can see (one the
// host put on the stage, one placed in the editor on a slide or the board, an adventure's object or unnamed picture or
// words, a board game's picture or words on its board) or a board game's space viewers see, made a token for
// tonight in the 💠 New token box, drawn in the 🏦 Bank's box on the tools row, given to who whoGets names (else the box
// asks). Its picture is the token's; the thing's name is never a file's. An adventure's object (one with a name or class)
// leaves the map in the same step, as a pile picked up does; its picture or words with neither stay, as scenery, as a
// slide's picture does, and on a slide that hands out prizes it's noted as given there (its ✓ takes it back).
import { thingDraft } from '../../editor/tokenitem';
import { tokenDraft } from '../../lib/newtoken';
import { unrevealed } from '../../lib/boardgame';
import { spaceSeen } from '../../lib/hidden';
import type { Live } from '../../lib/live';
import type { MenuItem } from '../../lib/menustate.svelte';
import type { BoardGameRound, BoardSpace, Game, Id, Session, SlideElement, StatField } from '../../lib/model';
import { notePrizeMade, stageClear, thingInSight, whoGets } from '../../lib/prizes';
import { audienceSees, override } from '../../lib/rpg';
import { madeTonight } from '../../lib/tokens';
import { placedAt } from './stageops';
import { objectAt } from '../rpg/hostops';
import { plateMore } from '../dragdrop.svelte';
import { openBankFor, type MadeFrom } from './bankbox.svelte';

/**
 * What tonight's token `f` was made from (Session.madeFrom), for 💾 Keep for next time: the first thing only (a name used
 * again on another thing doesn't move it), and never for a game's own token (a name the game has, given).
 */
function noteMadeFrom(s: Session, f: StatField, from: NonNullable<Session['madeFrom']>[Id]): void {
  if (madeTonight(s, f.id) && !s.madeFrom?.[f.id]) s.madeFrom = { ...(s.madeFrom ?? {}), [f.id]: from };
}

/** The stage's line's words for a thing: what the step says it was made from. */
export const madeFromWords = (el: Pick<SlideElement, 'kind'>): string => (el.kind === 'text' ? 'from words on the stage' : 'from a picture on the stage');

/**
 * The 💠 New token box opened for `el` (its look, its name only where the host typed one: `named`, an adventure's
 * object), in the 🏦 Bank's box, for who whoGets names (nobody: the box asks), carrying what making it does to the thing.
 */
export function makeFromStage(game: Game, session: Session, selected: readonly Id[], el: SlideElement, from: Omit<MadeFrom, 'words'>, named = false): void {
  plateMore.now = null;
  const who = whoGets(game, session, selected);
  openBankFor(who ? [who] : [], { draft: thingDraft(game, el, named), from: { words: madeFromWords(el), ...from } });
}

/** The stage's line, `💠 Make it a token…`, with its hint naming who gets it (or that the box asks). */
export function makeTokenItem(game: Game, session: Session, selected: readonly Id[], onclick: () => void): MenuItem {
  const who = whoGets(game, session, selected);
  const name = who ? session.players.find((p) => p.id === who)?.name : undefined;
  return { label: '💠 Make it a token…', hint: `A new token with this as its look, given to ${name ?? 'who you pick'}`, onclick };
}

/**
 * The line for a picture or text box the host put on the stage tonight (Session.stageItems), or none where viewers
 * can't see it. It stays where it is; nothing of it is kept for next time (it was dropped tonight).
 */
export function stageItemToken(game: Game, session: Session, live: Live, selected: readonly Id[], el: SlideElement, shownFor?: number): MenuItem | null {
  if (!thingInSight(session, live, el, shownFor)) return null;
  return makeTokenItem(game, session, selected, () => makeFromStage(game, session, selected, el, { apply: () => {} }));
}

/**
 * The line for a picture or text box placed in the editor on the moment `key` (a slide, the board), or none where viewers
 * can't see it. It stays where it is; on the slide the 💠 Give group hands out from, it gives the token there from now on,
 * noted as given (prizes notePrizeMade: the step keeps its slide, so Undo puts it back), unless it's a 💠 Prize already (it
 * keeps giving its own, and once kept too).
 */
export function placedToken(game: Game, session: Session, live: Live, selected: readonly Id[], key: string, id: Id, shownFor?: number): MenuItem | null {
  const el = placedAt(game, key, id)?.el;
  if (!el || !thingInSight(session, live, el, shownFor)) return null;
  return makeTokenItem(game, session, selected, () =>
    makeFromStage(game, session, selected, el, {
      slide: key,
      apply: (s, f, to) => {
        const now = placedAt(game, key, id)?.el;
        if (now) notePrizeMade(game, s, now, f, to);
        // (What 💾 Keep for next time makes give it in the game: keeptoken.ts.)
        noteMadeFrom(s, f, { slide: key, el: id });
      },
    }),
  );
}

/**
 * The line for an adventure's object (a picture or a text box) viewers can see, with nothing over the stage; none for a
 * hidden one. Made a token, it leaves the map in the same step, as a pile picked up does.
 */
export function objectToken(game: Game, session: Session, live: Live, selected: readonly Id[], elId: Id): MenuItem | null {
  const found = objectAt(game, session, elId);
  if (!found) return null;
  const { el, st, seen } = found;
  if (el.kind !== 'image' && el.kind !== 'text') return null;
  if (!audienceSees(seen, el, st.objects[elId]) || !stageClear(session, live)) return null;
  return makeTokenItem(game, session, selected, () =>
    makeFromStage(
      game,
      session,
      selected,
      el,
      {
        apply: (s, f) => {
          const now = objectAt(game, s, elId);
          if (!now) return;
          override(now.st, elId).taken = true;
          noteMadeFrom(s, f, { world: now.world.id, el: elId });
        },
      },
      true,
    ),
  );
}

/**
 * The line for an adventure screen's picture or text box with no name or class (scenery) viewers can see, with nothing
 * over the stage; none for a hidden one, or one with a name or class (objectToken's). It stays on the map, as a slide's
 * or the board's picture does; nothing of it is kept for next time (it gives nothing: it's not a pile).
 */
export function thingToken(game: Game, session: Session, live: Live, selected: readonly Id[], elId: Id): MenuItem | null {
  const found = objectAt(game, session, elId);
  if (!found) return null;
  const { el, st, seen } = found;
  if ((el.kind !== 'image' && el.kind !== 'text') || el.role || el.name) return null;
  if (!audienceSees(seen, el, st.objects[elId]) || !stageClear(session, live)) return null;
  return makeTokenItem(game, session, selected, () => makeFromStage(game, session, selected, el, { apply: () => {} }));
}

/**
 * The line for a board game's space viewers see (not a hidden one not shown yet), with nothing over the stage: the box
 * with the space's picture (or its emoji) and its name, as the editor's ＋ Token on this space… starts it. The space
 * stays as it is.
 */
export function spaceToken(game: Game, session: Session, live: Live, selected: readonly Id[], round: BoardGameRound, sp: BoardSpace): MenuItem | null {
  if (unrevealed(spaceSeen(session, round.id), sp) || !stageClear(session, live)) return null;
  return makeTokenItem(game, session, selected, () => {
    plateMore.now = null;
    const who = whoGets(game, session, selected);
    openBankFor(who ? [who] : [], {
      draft: tokenDraft({ kind: 'space', name: sp.name, icon: sp.icon, mark: sp.mark }),
      from: { words: 'from a space on the board', apply: () => {} },
    });
  });
}
