import { describe, expect, it } from 'vitest';
import { newQuestionButton } from './questionbutton';
import { applySpaceKind, newBoardGameRound } from '../../lib/boardgame';
import { FACTORY_COLOR, FACTORY_FONT, followQuestionButtons } from '../../lib/cluetext';
import { newGame, slideText, type Action, type TextEl } from '../../lib/model';

/** The font and color of a ❓ button's question and answer. */
const looks = (a: Action) =>
  a.do === 'question' ? [a.question, a.answer].map((s) => s.elements.find((e): e is TextEl => e.kind === 'text')).map((t) => [t?.font, t?.color]) : [];
const PLAIN = [
  [FACTORY_FONT, FACTORY_COLOR],
  [FACTORY_FONT, FACTORY_COLOR],
];
const THEMED = [
  ['Bangers', '#ffcc00'],
  ['Bangers', '#ffcc00'],
];

describe('a new ❓ Ask a question button', () => {
  it('starts in the theme’s clue text; one made before it was set keeps its look', () => {
    const game = $state(newGame());
    const list = $state<Action[]>([]);
    list.push(newQuestionButton(game, 'old'));
    expect(looks(list[0])).toEqual(PLAIN);
    game.theme.clueFont = 'Bangers';
    game.theme.clueColor = '#ffcc00';
    list.push(newQuestionButton(game, 'new'));
    expect(list.map((a) => a.id)).toEqual(['old', 'new']);
    expect(list[1]).toMatchObject({ do: 'question', value: 100 });
    expect(looks(list[1])).toEqual(THEMED);
    expect(looks(list[0])).toEqual(PLAIN);
  });

  it('so does a space made a ❓ Question, its words kept', () => {
    const game = $state(newGame());
    game.rounds.push(newBoardGameRound());
    game.theme.clueFont = 'Bangers';
    game.theme.clueColor = '#ffcc00';
    const round = game.rounds.at(-1)!;
    if (round.mode !== 'boardgame') throw new Error('not a board game');
    const s = round.spaces[1];
    followQuestionButtons(game, applySpaceKind(s, 'question'));
    const a = s.onLand![0];
    expect(looks(a)).toEqual(THEMED);
    expect(a.do === 'question' && [slideText(a.question), slideText(a.answer)]).toEqual(['Write the question here', 'The answer']);
  });
});
