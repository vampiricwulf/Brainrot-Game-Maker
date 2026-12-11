// What a question button's window draws, above all while viewers see it (one window mid-show). Drawn on the server: no
// page is needed to read what's in it.
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import QuestionDialog from './QuestionDialog.svelte';
import { app } from '../../lib/app.svelte';
import { newGame, setSlideText, textSlide, type Action, type ClueCard } from '../../lib/model';

type Ask = Extract<Action, { do: 'question' }>;

describe('a question button’s window', () => {
  const was = app.game;
  let a: Ask;
  beforeEach(() => {
    app.game = newGame();
    const card: ClueCard = { ...textSlide(), id: 'card', to: 'picker' };
    const second = { ...textSlide(), id: 'second' };
    a = { id: 'ask', do: 'question', question: textSlide(), answer: textSlide(), cards: [card], extraSlides: [second], hostNotes: 'Accept zilch' };
    setSlideText(a.question, 'Who said it?');
    setSlideText(second, 'On which day?');
    setSlideText(a.answer, 'Quicksand pie');
    setSlideText(card, 'Psst traitor');
  });
  afterEach(() => void (app.game = was));
  const html = (props: { masked?: boolean; peeked?: boolean } = {}) => render(QuestionDialog, { props: { a, ...props, onclose: () => {} } }).body;
  /** The slide tabs as drawn: each one's words, and whether it's shut. */
  const tabs = (body: string) =>
    [...body.matchAll(/<button role="tab"([^>]*)>([\s\S]*?)<\/button/g)].map(([, attrs, words]) => [
      words.replace(/<!--.*?-->/g, '').trim(),
      / disabled/.test(attrs),
    ]);
  /** A button of the slide tools, by its words. */
  const tool = (body: string, words: string) => {
    const at = body.indexOf(`>${words}`);
    return at < 0 ? null : body.slice(body.lastIndexOf('<button', at), at);
  };

  it('has a tile’s slide tabs and tools', () => {
    const body = html();
    expect(tabs(body)).toEqual([
      ['Question 1', false],
      ['Question 2', false],
      ['🤫 Card 1', false],
      ['Answer', false],
    ]);
    for (const t of ['＋ Add slide', '＋ 🤫 Card', '⧉ Duplicate slide', '📋 Copy slide', '🗑 Delete slide']) expect(tool(body, t)).not.toMatch(/ disabled/);
    expect(tool(body, '📋 Paste slide')).toMatch(/ disabled/);
    // (A whole question copies between a tile, a Final and the tiebreaker, never to or from a button.)
    expect(tool(body, '📋 Question ▾')).toBeNull();
  });

  it('while viewers see it: the cards’ and the answer’s tabs are shut, and nothing on them is in it', () => {
    const body = html({ masked: true });
    expect(tabs(body)).toEqual([
      ['Question 1', false],
      ['Question 2', false],
      ['🤫 Card 1 ••••', true],
      ['Answer ••••', true],
    ]);
    expect(tool(body, '＋ 🤫 Card')).toMatch(/ disabled/);
    // The answer and the notes stay typable, in boxes that show dots; their words are nowhere else (no tooltip).
    const boxes = [...body.matchAll(/<textarea[^>]*>[\s\S]*?<\/textarea>/g)].map(([t]) => t);
    for (const words of ['Quicksand pie', 'Accept zilch']) {
      const held = boxes.filter((b) => b.includes(words));
      expect(held).toHaveLength(1);
      expect(held[0]).toMatch(/-webkit-text-security: ?disc/);
    }
    const rest = body.replace(/<textarea[^>]*>[\s\S]*?<\/textarea>/g, '');
    for (const words of ['Quicksand', 'zilch', 'Psst', 'traitor']) expect(rest).not.toContain(words);
    expect(body).not.toContain('Psst');
    expect(rest).toContain('Who said it?');
  });

  it('with 🫣 Peek on, they open', () => {
    const body = html({ masked: true, peeked: true });
    expect(tabs(body).map(([, shut]) => shut)).toEqual([false, false, false, false]);
    expect(body).toContain('Quicksand pie');
  });
});
