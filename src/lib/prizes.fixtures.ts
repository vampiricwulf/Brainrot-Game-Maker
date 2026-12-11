// For tests: a show on a tile whose slide hands out tokens (docs/JUST-SLIDES-SPEC.md, area G).
import { newImageEl, newTextEl, type BoardRound, type Clue, type ClueRef, type Game, type Session, type SlideElement, type StatField } from './model';
import { newSession, openClue } from './session';
import { newStatField } from './toolset';
import { jeopardyGame } from './testgame';

/** Where the tile is (Memes $400: the board's first category, second row). */
export const PRIZE_REF: ClueRef = { round: 0, cat: 0, row: 1 };

/** A one-of-a-kind token, as "New token from this picture…" makes one. */
const oneOfAKind = (id: string, name: string): StatField => ({ ...newStatField(name), id, min: 0, audience: 'sheet', onPlates: true, unique: true });

/**
 * Ann (a), Bob (b) and Cy (c), Ann picking, and Memes $400 open. Its one slide holds, in this order: Mario under a
 * numbered card, Peach in plain sight, three 🎟 Tickets (at most 5 each) under a card that says "Tix", and a covered
 * picture that gives nothing.
 */
export function prizeShow(open = true) {
  const game: Game = jeopardyGame();
  game.players = ['Ann', 'Bob', 'Cy'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] }));
  const f = {
    mario: oneOfAKind('mario', 'Mario'),
    peach: oneOfAKind('peach', 'Peach'),
    tix: { ...newStatField('Tickets'), id: 'tix', symbol: '🎟', min: 0, max: 5 } as StatField,
  };
  game.statFields = [f.mario, f.peach, f.tix];
  const round = game.rounds[0] as BoardRound;
  round.categories[0].title = 'Memes';
  const clue: Clue = round.categories[PRIZE_REF.cat].clues[PRIZE_REF.row];
  const mario: SlideElement = { ...newImageEl('m1'), id: 'p-mario', cover: { look: 'card' }, gives: { token: 'mario' } };
  const peach: SlideElement = { ...newImageEl('m2'), id: 'p-peach', gives: { token: 'peach' } };
  const tix: SlideElement = { ...newTextEl('Tickets!'), id: 'p-tix', cover: { look: 'card', label: 'Tix' }, gives: { token: 'tix', qty: 3 } };
  const dud: SlideElement = { ...newImageEl('m3'), id: 'p-dud', cover: { look: 'card' } };
  clue.questionSlide = { background: {}, elements: [mario, peach, tix, dud] };
  const session: Session = newSession(game);
  session.currentPickerId = 'a';
  if (open) openClue(session, PRIZE_REF, game);
  return { game, session, round, clue, f, mario, peach, tix, dud };
}
