// For tests: a show with a 💰 Everyone wagers tile (Memes $400, the board's first category, second row), in a game with a
// Final round after the board. (docs/MERGES-4-SPEC.md, area W.)
import { jeopardyGame } from './testgame';
import { newId, newTextEl, setSlideText, type BoardRound, type Clue, type ClueRef, type FinalRound, type Game, type Session } from './model';
import { finalJudge, finalNext, newSession, startFinal, wagerTile, wagerView } from './session';
import { openWagerTile } from './toolset';

/** Where the tile is. */
export const WAGER_REF: ClueRef = { round: 0, cat: 0, row: 1 };

/**
 * Ann (a) at $1,000, Bob (b) at $600 and Cat (c) at $0, and Ann picking. The tile has two question slides ("First",
 * "Second") and an answer.
 */
export function wagerShow(): { game: Game; session: Session; round: BoardRound; clue: Clue; final: FinalRound } {
  const game = jeopardyGame();
  game.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: name[0].toLowerCase(), name, color: ['#e6194b', '#3cb44b', '#4363d8'][i] }));
  const round = game.rounds[0] as BoardRound;
  round.categories[0].title = 'Memes';
  const clue = round.categories[WAGER_REF.cat].clues[WAGER_REF.row];
  clue.wager = true;
  setSlideText(clue.questionSlide, 'First');
  clue.extraSlides = [{ id: newId(), background: {}, elements: [newTextEl('Second')] }];
  setSlideText(clue.answerSlide, 'Doge');
  const session = newSession(game);
  session.players[0].startScore = 1000;
  session.players[1].startScore = 600;
  session.currentPickerId = 'a';
  return { game, session, round, clue, final: game.rounds[1] as FinalRound };
}

/** The tile put up by the Final's own machine alone (as toolset.ts openWagerTile does it, without the picker). */
export function putUp(session: Session, game: Game, ref: ClueRef = WAGER_REF): void {
  const round = game.rounds[ref.round] as BoardRound;
  const cat = round.categories[ref.cat];
  startFinal(session, game, wagerView(game, cat, cat.clues[ref.row]));
  if (!wagerTile(session, game)) throw new Error('the wager tile is not up');
}

/** These players' wagers, in. */
export function wagersIn(session: Session, wagers: Record<string, number>): void {
  session.final!.wagers = { ...session.final!.wagers, ...wagers };
}

/** The tile opened as play does, these wagers in ($100 each, else), and on to its reveals. */
export function toReveals(session: Session, game: Game, wagers: Record<string, number> = { a: 100, b: 100, c: 100 }): void {
  openWagerTile(session, game, WAGER_REF);
  wagersIn(session, wagers);
  for (let i = 0; i < 3; i++) finalNext(session, game);
}

/** Everyone in the reveals judged, right unless said. */
export function judgeAll(session: Session, game: Game, wrong: string[] = []): void {
  for (const id of session.final!.order) finalJudge(session, game, id, !wrong.includes(id));
}
