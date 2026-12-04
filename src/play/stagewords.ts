// What a screen reader hears of the stage: the words of a clue's question as it shows, and of its answer once it's
// revealed (the Final's and the tiebreaker's too). Only what's on stream, as it's on stream: never a slide still behind
// a Daily Double's splash, PARTNER UP!, a wheel, dice, the scores or a pop-up over the stage (a tile's own too), the
// cover or a title card, nor the host's secret
// text boxes, so it holds in one window too (viewers see the panel there). Pure: stagewords.test.ts.
import type { Game, Session, Slide, TextEl } from '../lib/model';
import { clueSlideIndex, currentClueInfo, currentFinal, shownQuestionSlide } from '../lib/session';
import type { Live } from '../lib/live';

/** Text boxes viewers can read (not a secret or see-through one), top to bottom, left to right, each a sentence. */
function sentences(els: TextEl[]): string {
  return els
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((e) => e.text.replace(/\s+/g, ' ').trim())
    .map((t) => (/[.!?…:;,]$/.test(t) ? t : `${t}.`))
    .join(' ');
}

/** (Nor one still covered: `uncovered`, the host's uncovered items: session.uncovered.) */
const readable = (slide: Slide, uncovered?: Record<string, true>): TextEl[] =>
  slide.elements.filter((e): e is TextEl => e.kind === 'text' && !e.secret && e.opacity > 0 && !!e.text.trim() && !(e.cover && !uncovered?.[e.id]));

/** Seconds after the slide appears that a box comes in (its entrance's delay; 0 = with the slide). */
const delayOf = (e: TextEl): number => Math.max(0, e.entrance?.delay ?? 0);

/** A slide's words as viewers see them the moment it appears: a text box with an entrance delay isn't on yet. */
export function slideWords(slide: Slide, uncovered?: Record<string, true>): string {
  return sentences(readable(slide, uncovered).filter((e) => delayOf(e) === 0));
}

/** The words of a slide's text boxes that come in later (an entrance delay), each group at its time, in ms. */
export function laterWords(slide: Slide, uncovered?: Record<string, true>): { after: number; words: string }[] {
  const at = new Map<number, TextEl[]>();
  for (const e of readable(slide, uncovered)) if (delayOf(e) > 0) at.set(delayOf(e), [...(at.get(delayOf(e)) ?? []), e]);
  return [...at].sort((a, b) => a[0] - b[0]).map(([d, els]) => ({ after: Math.round(d * 1000), words: sentences(els) }));
}

/**
 * The words of the question or answer slide on stream now, keyed by which one it is (a clue's next slide, or its
 * answer, is another); null: none (no such slide up, it's hidden for now, or it has no words). A text box that
 * comes in later (an entrance delay) isn't in `words`: it's in `later`, to be said when viewers see it.
 */
export function stageWords(session: Session, game: Game, live: Live): { key: string; words: string; later?: { after: number; words: string }[] } | null {
  // (Anything over the stage hides its slide: a wheel, dice, a roll-off, the scores, a sheet, a shop, a pop-up.)
  if (live.pregame || live.cover || live.overlay) return null;
  // (A round's title card, over everything but a board's.)
  if (session.intro?.stage === 'title' && session.phase !== 'board') return null;
  let key: string;
  let slide: Slide;
  if (session.phase === 'clue') {
    const clue = currentClueInfo(session, game)?.clue;
    if (!clue || session.dd?.stage === 'splash' || session.partner?.stage === 'pick') return null;
    key = `clue ${clue.id} ${session.revealed ? 'answer' : clueSlideIndex(session, clue)}`;
    slide = session.revealed ? clue.answerSlide : shownQuestionSlide(session, clue);
  } else if (session.phase === 'final' && (session.finalStep === 'question' || session.finalStep === 'answer')) {
    const f = currentFinal(session, game);
    if (!f) return null;
    const answer = session.finalStep === 'answer';
    key = `final ${f.id} ${answer ? 'answer' : clueSlideIndex(session, f)}`;
    slide = answer ? f.answerSlide : shownQuestionSlide(session, f);
  } else if (session.phase === 'tiebreaker' && game.tiebreaker) {
    const t = game.tiebreaker;
    key = `tiebreaker ${session.tiebreakerRevealed ? 'answer' : clueSlideIndex(session, t)}`;
    slide = session.tiebreakerRevealed ? t.answerSlide : shownQuestionSlide(session, t);
  } else return null;
  const words = slideWords(slide, session.uncovered);
  const later = laterWords(slide, session.uncovered);
  // (A covered text box uncovered is new words: the key changes, so they're said.)
  const open = slide.elements.filter((e) => e.kind === 'text' && e.cover && session.uncovered?.[e.id]).map((e) => e.id);
  if (open.length) key += ` open ${open.join(',')}`;
  if (!words && !later.length) return null;
  return later.length ? { key, words, later } : { key, words };
}

/**
 * After a miss, the buzzers open again for the others: every player, `out` for those who missed it (BuzzState.lockedOut),
 * while they're open and nobody is answering, its answer not up and nothing over the stage. null: not now (a clue just
 * opened, a Daily Double, a partner clue's steal, which says it its own way, ✍ Everyone answers).
 */
export function buzzersReopened(session: Session, live: Live): { id: string; out: boolean }[] | null {
  const b = live.buzz;
  if (session.phase !== 'clue' || session.revealed || session.dd || session.partner || live.answers || live.overlay || live.cover) return null;
  if (!b || b.phase !== 'armed' || b.answering || !b.lockedOut.length) return null;
  return session.players.map((p) => ({ id: p.id, out: b.lockedOut.includes(p.id) }));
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
