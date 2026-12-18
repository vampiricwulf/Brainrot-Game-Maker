// For tests: a game with the rounds a classic Jeopardy game has (a board, then Final Jeopardy).
import { newFinalRound, newGame, newRound, type Game } from './model';

export function jeopardyGame(): Game {
  const g = newGame();
  g.rounds = [newRound('Jeopardy!'), newFinalRound()];
  // (As a game saved before the question on the answer slide, and before a pass was final: tests see the answer slide,
  // and the take-back, as they always have.)
  delete g.settings.stream;
  delete g.settings.passFinal;
  return g;
}
