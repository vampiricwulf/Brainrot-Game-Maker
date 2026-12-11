import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import { newImageEl, newTextEl, setSlideText, textSlide, type BoardRound, type FinalRound } from './model';
import { answerKeyHtml, slideWords } from './answerkey';
import { wagerShow } from './wagertile.fixtures';

function game() {
  const g = jeopardyGame();
  g.title = 'Quiz <night>';
  const r = g.rounds[0] as BoardRound;
  r.categories[0].title = 'MEMES';
  const c = r.categories[0].clues[1];
  setSlideText(c.questionSlide, 'This frog is sad');
  setSlideText(c.answerSlide, 'Pepe');
  c.hostNotes = 'Also accept "Pepe the Frog"';
  c.type = 'dailyDouble';
  const f = g.rounds[1] as FinalRound;
  f.category = 'SPACE';
  setSlideText(f.questionSlide, 'The red planet');
  setSlideText(f.answerSlide, 'Mars');
  g.tiebreaker = { questionSlide: textSlide('How many moons has Mars?'), answerSlide: textSlide('Two') };
  return g;
}

describe('answer key', () => {
  it('lists every round, category, value, question, answer and note, the Final and the tiebreaker', () => {
    const html = answerKeyHtml(game());
    expect(html).toContain('<h2>Jeopardy!</h2>');
    expect(html).toContain('<h3>MEMES</h3>');
    expect(html).toContain('$400');
    expect(html).toContain('This frog is sad');
    expect(html).toContain('Pepe');
    expect(html).toContain('Also accept &quot;Pepe the Frog&quot;');
    expect(html).toContain('Daily Double');
    expect(html).toContain('Final Jeopardy!');
    expect(html).toContain('SPACE');
    expect(html).toContain('Mars');
    expect(html).toContain('<h2>Tiebreaker</h2>');
    expect(html).toContain('How many moons has Mars?');
    expect(html).toContain('Two');
  });

  it('escapes the game’s words', () => {
    const g = game();
    setSlideText((g.rounds[0] as BoardRound).categories[0].clues[0].answerSlide, '<script>alert(1)</script>');
    const html = answerKeyHtml(g);
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('<title>Quiz &lt;night&gt; · Answer key</title>');
  });

  it('a 💰 Everyone wagers tile by what it is, never “✍ Everyone answers” too', () => {
    const { game, clue } = wagerShow();
    const tags = () => /Memes[\s\S]*?\$400<div class="tags">(.*?)<\/div>/.exec(answerKeyHtml(game))?.[1];
    expect(tags()).toBe('💰 Everyone wagers');
    clue.everyone = true;
    expect(tags()).toBe('💰 Everyone wagers · typed answers');
    delete clue.wager;
    expect(tags()).toBe('✍ Everyone answers');
  });

  it('marks tiles already played', () => {
    const g = game();
    const id = (g.rounds[0] as BoardRound).categories[0].clues[1].id;
    expect(answerKeyHtml(g, { used: { [id]: true } })).toMatch(/<tr class="used">.*played/);
  });

  it('before Start, says Daily Doubles still to be placed are not marked', () => {
    const g = game();
    (g.rounds[0] as BoardRound).dailyDoubleCount = 2;
    expect(answerKeyHtml(g, { beforeStart: true })).toContain('Daily Doubles not placed yet');
    expect(answerKeyHtml(g)).not.toContain('Daily Doubles not placed yet');
    (g.rounds[0] as BoardRound).dailyDoubleCount = 1;
    expect(answerKeyHtml(g, { beforeStart: true })).not.toContain('Daily Doubles not placed yet');
  });

  it('a slide’s words include hidden and covered text, and say when there is a picture', () => {
    const s = textSlide('Seen');
    const hidden = newTextEl('Secret line');
    hidden.secret = true;
    hidden.y = 900;
    s.elements.push(hidden, newImageEl('m1'));
    expect(slideWords(s)).toBe('Seen\nSecret line\n(🖼️ picture)');
  });
});
