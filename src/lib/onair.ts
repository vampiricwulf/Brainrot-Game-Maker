// The Question on air (round 3 merges, Area Q): one read, for the stage and the host, of which Question is up (a tile's,
// the Final's, the tiebreaker's or a question pop-up's), its slide now, whether its answer is up, whether its answers are
// typed (the ✍ tick), its choices, and the phone answer round on now. A pop-up is a layer over whatever is on air, so the
// read gives the top Question and the one beneath. The phones have theirs (buzz.ts' ask builders, phoneAnswerAsk).
//
// Which piece reads which field: the strip of choices `typed` and `choices`; the pill, the dots and "answers still
// coming" `round`; the wall, the question above the answer and the screen-reader words `tag`, `slide` and `answerUp`.
// Pure: onair.test.ts.
import { askedTyped } from './buzz';
import { letter, usableChoices, type UsableChoice } from './choices';
import type { Game, Id, Session, Slide } from './model';
import {
  askedSlide,
  askedSlides,
  askedUp,
  askTag,
  clueSlideIndex,
  currentClueInfo,
  currentFinal,
  finalTag,
  ownPlayers,
  shownQuestionSlide,
  tbTag,
} from './session';

/** Where a Question lives: a board tile, the Final, the tiebreaker, a question pop-up (Session.asked). */
export type QuestionHome = 'clue' | 'final' | 'tiebreaker' | 'asked';

/**
 * The phone answer round on now, as the caller knows it (it can't be worked out from the game and the session: whether
 * the buzzer room takes answers is the host's, and the stage knows only what the host mirrors, Live.answers). `tag`: the
 * Question's own tag (never the room's id, answerRoundId); `asked`: who is asked (left out: everyone); `open`: phones can
 * still send.
 */
export interface Typing {
  tag: string;
  asked?: Id[];
  open: boolean;
}

/** One Question on air. */
export interface QuestionOnAir {
  home: QuestionHome;
  /** Its own answer-round tag: the clue's id, `final:<round>`, `tb:<tbAt>` (`tb`) or `ask:<id>`. */
  tag: string;
  /** The slide it puts on stream now: its question slide on, or its answer once that's up. */
  slide: Slide;
  /** Its question slide on (with the answer up, the last one shown): the question above the answer reads it. */
  question: Slide;
  /** Which question slide is on (0: the first), for the screen-reader words' key. */
  at: number;
  /** Its answer is on stream. */
  answerUp: boolean;
  /**
   * Its answers are typed, by its own ✍ setting, with or without phones: a Standard tile with the ✍ tick (not a Daily
   * Double's, nor a 🤝 partner clue: it isn't a Standard tile), the Final unless its phone answers are off, the
   * tiebreaker by its ✍ tick, a pop-up by askedTyped (never over a clue, the Final or the tiebreaker).
   */
  typed: boolean;
  /** Its usable multiple choices, whatever `typed` says (the host's Choices line reads them). */
  choices: UsableChoice[];
  /** The phone answer round on now, when it is this Question's (`typing` names its tag) and it is `typed`. */
  round?: { asked: Id[] | 'everyone'; open: boolean };
}

/** The Questions on air: the top one (a pop-up, when one is up), and the one beneath a pop-up. */
export interface OnAir {
  top: QuestionOnAir | null;
  beneath: QuestionOnAir | null;
}

type Base = Omit<QuestionOnAir, 'round'>;

/** The Question the round has on air (none: a board, a slides round, a title card, a Daily Double's splash…). */
function roundQuestion(game: Game, session: Session): Base | null {
  // (A round's title card, over everything but a board's.)
  if (session.intro?.stage === 'title' && session.phase !== 'board') return null;
  if (session.phase === 'clue') {
    const clue = currentClueInfo(session, game)?.clue;
    const own = ownPlayers(session);
    // (Its slide isn't up behind a Daily Double's splash or PARTNER UP!.)
    if (!clue || own?.setup) return null;
    const question = shownQuestionSlide(session, clue);
    return {
      home: 'clue',
      tag: clue.id,
      slide: session.revealed ? clue.answerSlide : question,
      question,
      at: clueSlideIndex(session, clue),
      answerUp: !!session.revealed,
      typed: clue.type === 'standard' && !!clue.everyone && !own,
      choices: usableChoices(clue.choices),
    };
  }
  if (session.phase === 'final' && (session.finalStep === 'question' || session.finalStep === 'answer')) {
    const f = currentFinal(session, game);
    if (!f) return null;
    const answer = session.finalStep === 'answer';
    const question = shownQuestionSlide(session, f);
    return {
      home: 'final',
      tag: finalTag(f.id),
      slide: answer ? f.answerSlide : question,
      question,
      at: clueSlideIndex(session, f),
      answerUp: answer,
      typed: !f.phoneAnswersOff,
      choices: usableChoices(f.choices),
    };
  }
  if (session.phase === 'tiebreaker' && game.tiebreaker) {
    const t = game.tiebreaker;
    const question = shownQuestionSlide(session, t);
    return {
      home: 'tiebreaker',
      tag: tbTag(session),
      slide: session.tiebreakerRevealed ? t.answerSlide : question,
      question,
      at: clueSlideIndex(session, t),
      answerUp: !!session.tiebreakerRevealed,
      typed: !!t.everyone,
      choices: usableChoices(t.choices),
    };
  }
  return null;
}

/** The question pop-up up now, as a Question (null: none). */
function askedQuestion(session: Session): Base | null {
  const asked = askedUp(session);
  if (!asked) return null;
  const question = askedSlide(asked);
  return {
    home: 'asked',
    tag: askTag(asked),
    slide: asked.revealed ? asked.q.answerSlide : question,
    question,
    at: Math.min(Math.max(0, asked.slide ?? 0), askedSlides(asked).length - 1),
    answerUp: !!asked.revealed,
    typed: !!askedTyped(session),
    choices: usableChoices(asked.q.choices),
  };
}

/** `q` with the round on now, when it's its own. */
function withRound(q: Base | null, typing: Typing | null): QuestionOnAir | null {
  if (!q) return null;
  return q.typed && typing && typing.tag === q.tag ? { ...q, round: { asked: typing.asked ?? 'everyone', open: typing.open } } : q;
}

/**
 * The Questions on air now: a pop-up on top of what the round has on air (a tile, the Final, the tiebreaker, or nothing
 * a Question: a board, a board game, an RPG screen, a slides round), else that alone. `typing`: the phone answer round on
 * now, as the caller knows it (Typing); a tag that names no Question here gives no `round` anywhere (a 🤝 partner
 * clue's guess is never passed, and its tag would match none).
 */
export function questionsOnAir(game: Game, session: Session, typing: Typing | null): OnAir {
  const base = withRound(roundQuestion(game, session), typing);
  const asked = withRound(askedQuestion(session), typing);
  return asked ? { top: asked, beneath: base } : { top: base, beneath: null };
}

/** A Question's answer round on phones (`QuestionOnAir.round`). */
export type RoundOnAir = NonNullable<QuestionOnAir['round']>;

/** Who a round asks, of the players in the game (everyone: all of them), in their order. */
export const roundPlayers = <P extends { id: Id }>(r: RoundOnAir, players: P[]): P[] =>
  r.asked === 'everyone' ? players : players.filter((p) => r.asked.includes(p.id));

/**
 * The round, when it asks someone still in the game: none for a tiebreaker whose tie points have settled, or a pop-up
 * whose asked players have all left (no ✍ pill and no dots then, never "✍  answer" with nobody).
 */
export const roundAskingSomeone = <R extends RoundOnAir>(r: R | undefined, players: { id: Id }[]): R | undefined =>
  r && roundPlayers(r, players).length ? r : undefined;

/** How many names the answering pill says before it counts them instead. */
const NAMES_MOST = 3;

/**
 * The answering pill's words on the stage: "✍ Everyone answers" when everyone is asked; else the asked by name, up to
 * three ("✍ Ann answers", "✍ Ann and Bob answer", "✍ Ann, Bob and Cy answer"), then a count ("✍ 4 players answer";
 * teams: "✍ 4 teams answer"). Nobody asked: nothing.
 */
export function answeringWords(asked: 'everyone' | string[], teams = false): string {
  if (asked === 'everyone') return '✍ Everyone answers';
  if (!asked.length) return '';
  if (asked.length > NAMES_MOST) return `✍ ${asked.length} ${teams ? 'teams' : 'players'} answer`;
  const names = asked.length > 1 ? `${asked.slice(0, -1).join(', ')} and ${asked[asked.length - 1]}` : (asked[0] ?? '');
  return `✍ ${names} ${asked.length === 1 ? 'answers' : 'answer'}`;
}

/**
 * The host's Choices line, lettered as the phones letter them, the right one marked: "Choices: A Paris ✔ · B Lyon" (none:
 * no choices). Two windows: the host's info (a tile's, the Final's, the tiebreaker's, a pop-up's). One window: a pop-up's
 * or the tiebreaker's on the status line, once its answer is up (it marks the right one).
 */
export const choicesWords = (list: readonly UsableChoice[]): string =>
  list.length ? `Choices: ${list.map((c, i) => `${letter(i)} ${c.text}${c.right ? ' ✔' : ''}`).join(' · ')}` : '';

/**
 * One window's Choices line (the panel is on stream): a question pop-up's (named as one window names it, a secret space's
 * "? (secret)") or the tiebreaker's, the top Question's, once its answer is up; '' before (it marks the right one) and for
 * a tile or the Final (their strip and their box say it).
 */
export function choicesLineOnStream(q: QuestionOnAir | null, name?: string): string {
  if (!q || (q.home !== 'asked' && q.home !== 'tiebreaker') || !q.answerUp || !q.choices.length) return '';
  return `${q.home === 'asked' && name ? `❓ ${name} · ` : ''}${choicesWords(q.choices)}`;
}
