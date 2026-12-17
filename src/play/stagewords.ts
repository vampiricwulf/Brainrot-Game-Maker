// What a screen reader hears of the stage: the words of a clue's question as it shows, and of its answer once it's
// revealed (the Final's, the tiebreaker's and a question pop-up's too: the top layer's, onair.ts). Only what's on stream,
// as it's on stream: never a slide still behind a Daily Double's splash, PARTNER UP!, a wheel, dice, the scores or a 🪧
// slide pop-up over the stage (a tile's own too), the cover or a title card, nor the host's secret
// text boxes, so it holds in one window too (viewers see the panel there). Pure: stagewords.test.ts.
import type { Game, Reveals, Session, Slide, TextEl } from '../lib/model';
import { itemHidden } from '../lib/hidden';
import { questionsOnAir } from '../lib/onair';
import type { Live } from '../lib/live';

/** Text boxes viewers can read (not a secret or see-through one), top to bottom, left to right, each a sentence. */
function sentences(els: TextEl[]): string {
  return els
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((e) => e.text.replace(/\s+/g, ' ').trim())
    .map((t) => (/[.!?…:;,]$/.test(t) ? t : `${t}.`))
    .join(' ');
}

/** (Nor one still covered: `reveals`, what the host showed: Session.reveals, hidden.ts.) */
const readable = (slide: Slide, reveals?: Reveals): TextEl[] =>
  slide.elements.filter((e): e is TextEl => e.kind === 'text' && !e.secret && e.opacity > 0 && !!e.text.trim() && !itemHidden(reveals, e));

/** Seconds after the slide appears that a box comes in (its entrance's delay; 0 = with the slide). */
const delayOf = (e: TextEl): number => Math.max(0, e.entrance?.delay ?? 0);

/** A slide's words as viewers see them the moment it appears: a text box with an entrance delay isn't on yet. */
export function slideWords(slide: Slide, reveals?: Reveals): string {
  return sentences(readable(slide, reveals).filter((e) => delayOf(e) === 0));
}

/** The words of a slide's text boxes that come in later (an entrance delay), each group at its time, in ms. */
export function laterWords(slide: Slide, reveals?: Reveals): { after: number; words: string }[] {
  const at = new Map<number, TextEl[]>();
  for (const e of readable(slide, reveals)) if (delayOf(e) > 0) at.set(delayOf(e), [...(at.get(delayOf(e)) ?? []), e]);
  return [...at].sort((a, b) => a[0] - b[0]).map(([d, els]) => ({ after: Math.round(d * 1000), words: sentences(els) }));
}

/**
 * The words of the question or answer slide on stream now, keyed by which one it is (a clue's next slide, or its
 * answer, is another); null: none (no such slide up, it's hidden for now, or it has no words). A text box that
 * comes in later (an entrance delay) isn't in `words`: it's in `later`, to be said when viewers see it.
 */
export function stageWords(session: Session, game: Game, live: Live): { key: string; words: string; later?: { after: number; words: string }[] } | null {
  // (Anything over the stage hides its slide: a wheel, dice, a roll-off, the scores, a sheet, a shop, a 🪧 slide pop-up.)
  if (live.pregame || live.cover || live.overlay) return null;
  // The top layer's Question (onair.ts): a question pop-up's own words when one is up, not the clue under it. (None
  // behind a Daily Double's splash, PARTNER UP! or a round's title card.)
  const q = questionsOnAir(game, session, null).top;
  if (!q) return null;
  const name =
    q.home === 'clue' || q.home === 'final' ? `${q.home} ${q.tag.replace(/^final:/, '')}` : q.home === 'asked' ? `ask ${q.tag.slice(4)}` : 'tiebreaker';
  let key = `${name} ${q.answerUp ? 'answer' : q.at}`;
  const slide: Slide = q.slide;
  const words = slideWords(slide, session.reveals);
  const later = laterWords(slide, session.reveals);
  // (A covered text box uncovered is new words: the key changes, so they're said.)
  const open = slide.elements.filter((e) => e.kind === 'text' && e.cover && !itemHidden(session.reveals, e)).map((e) => e.id);
  if (open.length) key += ` open ${open.join(',')}`;
  if (!words && !later.length) return null;
  return later.length ? { key, words, later } : { key, words };
}

/**
 * After a miss, the buzzers open again for the others: every player, `out` for those who missed it (BuzzState.lockedOut),
 * while they're open and nobody is answering, its answer not up and nothing over the stage. null: not now (a clue just
 * opened, a Daily Double, a partner clue's steal, which says it its own way, ✍ Everyone answers).
 */
export function buzzersReopened(session: Session, live: Live): { id: string; out: boolean; passed?: true }[] | null {
  const b = live.buzz;
  if (session.phase !== 'clue' || session.revealed || session.dd || session.partner || live.answers || live.overlay || live.cover) return null;
  if (!b || b.phase !== 'armed' || b.answering || !b.lockedOut.length) return null;
  // (Passed, on phones: only for one still able to buzz; a miss stays a miss.)
  const passed = live.passed ?? [];
  return session.players.map((p) => {
    const out = b.lockedOut.includes(p.id);
    return !out && passed.includes(p.id) ? { id: p.id, out, passed: true as const } : { id: p.id, out };
  });
}

/**
 * Who passed on the open clue, for the stage's line: the players who did (in their order), `of` how many players, and
 * `all` once every player still able to buzz has (as the panel's everyonePassed: goon.ts). null: nobody passed, or
 * not now (someone is answering, the answer is up, something is over the stage, a Daily Double, a partner clue, ✍).
 */
export function passedLine(session: Session, live: Live): { ids: string[]; of: number; all: boolean } | null {
  const b = live.buzz;
  if (session.phase !== 'clue' || session.revealed || session.dd || session.partner || live.answers || live.overlay || live.cover) return null;
  if (!b || b.phase === 'lobby' || b.phase === 'answering' || b.answering || (b.phase === 'closed' && b.done)) return null;
  const passed = live.passed ?? [];
  const ids = session.players.map((p) => p.id).filter((id) => passed.includes(id));
  if (!ids.length) return null;
  const all = ids.some((id) => !b.lockedOut.includes(id)) && session.players.every((p) => passed.includes(p.id) || b.lockedOut.includes(p.id));
  return { ids, of: session.players.length, all };
}

/**
 * A 🏁 roll-off's words on the stage: its title as it starts, and after the winner's name. A board's (and a clue's) says
 * it decides who picks, as the panel's 🏁 Roll-off: who picks does; elsewhere who goes first.
 */
export function rollOffWords(purpose: 'first' | 'tiebreak' | 'buzz' | undefined, phase: Session['phase']): { title: string; result: string } {
  if (purpose === 'tiebreak') return { title: 'Tiebreaker roll-off!', result: 'wins the game!' };
  if (purpose === 'buzz') return { title: 'Tie! Roll for it', result: 'answers first!' };
  return phase === 'board' || phase === 'clue' ? { title: 'Who picks first?', result: 'picks first!' } : { title: 'Who goes first?', result: 'goes first!' };
}
