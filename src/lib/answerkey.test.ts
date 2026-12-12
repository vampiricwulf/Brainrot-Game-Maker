import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import {
  newEmbedEl,
  newImageEl,
  newTextEl,
  setSlideText,
  textSlide,
  type Action,
  type BoardRound,
  type FinalRound,
  type Game,
  type SlideElement,
  type World,
} from './model';
import { answerKeyHtml, slideWords } from './answerkey';
import { newBoardGameRound, newBoardSpace } from './boardgame';
import { newRpgRound } from './rpg';
import { newDice, newWheel } from './tools';
import { duplicateLook } from './worldedit';
import { wagerShow } from './wagertile.fixtures';
import { prizeShow } from './prizes.fixtures';
import { newStatField } from './toolset';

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
    // (No answer, ticked before it was made one: kept, and it counts for nothing.)
    clue.noAnswer = true;
    expect(tags()).toBe('💰 Everyone wagers · typed answers');
    expect(answerKeyHtml(game)).toContain('<td class="ans">Doge</td>');
    delete clue.wager;
    // (As a 📽️ Just slides tile: its ✍ tick and its choices are kept as its answer is, and play none.)
    clue.choices = [
      { id: '1', text: 'Shiba', right: true },
      { id: '2', text: 'Corgi' },
    ];
    expect(tags()).toBe('📽️ Just slides');
    expect(answerKeyHtml(game)).not.toContain('<td class="ans">Doge</td>');
    expect(answerKeyHtml(game)).not.toContain('Shiba');
    delete clue.noAnswer;
    expect(tags()).toBe('✍ Everyone answers');
    expect(answerKeyHtml(game)).toContain('A. Shiba ✔');
    // (Its choices are kept, and not played, where its players don't type: another Type, or ✍ unticked.)
    for (const [type, words] of [
      ['dailyDouble', 'Daily Double'],
      ['wheel', '🎡 Wheel'],
      ['dice', '🎲 Dice'],
    ] as const) {
      clue.type = type;
      expect(tags()).toBe(words);
      expect(answerKeyHtml(game)).not.toContain('Shiba');
    }
    clue.type = 'standard';
    delete clue.everyone;
    for (const wager of [false, true]) {
      clue.wager = wager || undefined;
      expect(answerKeyHtml(game)).not.toContain('Shiba');
    }
    clue.everyone = true;
    expect(answerKeyHtml(game)).toContain('A. Shiba ✔');
  });

  it('a 📽️ Just slides tile by its Type, one of another type by that and “No answer step”: neither with its kept answer', () => {
    const { game, clue } = wagerShow();
    delete clue.wager;
    clue.noAnswer = true;
    const tags = () => /Memes[\s\S]*?\$400<div class="tags">(.*?)<\/div>/.exec(answerKeyHtml(game))?.[1];
    expect(tags()).toBe('📽️ Just slides');
    clue.type = 'dailyDouble';
    expect(tags()).toBe('Daily Double · No answer step');
    expect(answerKeyHtml(game)).not.toContain('Doge');
    delete clue.noAnswer;
    expect(tags()).toBe('Daily Double');
    expect(answerKeyHtml(game)).toContain('<td class="ans">Doge</td>');
  });

  it('a tile’s value hidden in play: the value is there, with a tag saying viewers don’t see it, and what they see', () => {
    const { game, clue } = wagerShow();
    delete clue.wager;
    clue.hideValue = true;
    const tags = () => /Memes[\s\S]*?\$400<div class="tags">(.*?)<\/div>/.exec(answerKeyHtml(game))?.[1];
    expect(tags()).toBe('🙈 Value hidden in play');
    clue.tileFace = { text: 'Mystery' };
    clue.noAnswer = true;
    expect(tags()).toBe('📽️ Just slides · 🙈 Value hidden in play (tile shows “Mystery”)');
    delete clue.hideValue;
    expect(tags()).toBe('📽️ Just slides');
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

  it('before Start, promises no Daily Doubles on a board with no tile left for one', () => {
    const g = jeopardyGame();
    const r = g.rounds[0] as BoardRound;
    const says = () => answerKeyHtml(g, { beforeStart: true }).includes('Daily Doubles not placed yet');
    expect(says()).toBe(true);
    // (Start puts none on a 💰 Everyone wagers tile.)
    for (const c of r.categories) for (const cl of c.clues) cl.wager = true;
    expect(says()).toBe(false);
    delete r.categories[0].clues[0].wager;
    expect(says()).toBe(true);
    // More asked for than one a category, and every category has its own.
    for (const c of r.categories) c.clues[0] = { ...c.clues[0], type: 'dailyDouble', wager: undefined };
    r.dailyDoubleCount = r.categories.length + 1;
    expect(says()).toBe(false);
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

type Ask = Extract<Action, { do: 'question' }>;
const ask = (id: string, q: string, a: string, more: Partial<Ask> = {}): Ask => ({ id, do: 'question', question: textSlide(q), answer: textSlide(a), ...more });

/** The sheet's part under a heading (up to the next one), as text: a cell a line, a cell's own lines kept as " / ". */
function under(html: string, heading: string): string[] {
  const part = html.split(/<h2>/).find((p) => p.startsWith(`${heading}</h2>`));
  if (!part) return [];
  return part
    .slice(heading.length + 5)
    .split(/<\/t[dh]>|<\/p>/)
    .map((x) =>
      x
        .replace(/<br>|<div class="tags">/g, ' / ')
        .replace(/<[^>]+>/g, '')
        .trim(),
    )
    .filter(Boolean);
}
const HEAD = ['Where', 'Question', 'Answer', 'Notes'];

describe('answer key: the questions that buttons ask', () => {
  it('a board game round’s, by space and zone, with what each is worth and who answers', () => {
    const g = game();
    const bg = newBoardGameRound('Race');
    const space = newBoardSpace(0, 0, 'Space 12');
    space.secret = true;
    space.onPass = [ask('p', 'Toll question', 'Pay up')];
    space.onLand = [
      ask('l', 'What has keys?', 'A piano', { value: 100, answers: 'trigger', hostNotes: 'A keyboard too' }),
      { id: 'pop', do: 'popup', slide: textSlide('Only a sign') },
    ];
    bg.spaces = [space, newBoardSpace(1, 0, 'Nap time')];
    bg.zones = [{ id: 'z', name: 'Jail', slide: textSlide(''), actions: [ask('z', 'The way out?', 'Doubles')] }];
    g.rounds.push(bg);
    const html = answerKeyHtml(g);
    expect(under(html, 'Race')).toEqual([
      ...HEAD,
      ...['Space 12 / everyone answers', 'Toll question', 'Pay up', '—'],
      ...['Space 12 / worth 100 · whoever set it off answers', 'What has keys?', 'A piano', 'A keyboard too'],
      ...['Jail (zone) / everyone answers', 'The way out?', 'Doubles', '—'],
    ]);
    // (A 🪧 Show a slide pop-up asks nothing, and a space with no question has no row.)
    expect(html).not.toContain('Only a sign');
    expect(html).not.toContain('Nap time');
  });

  it('a board game, or an RPG round, whose buttons ask nothing says so; slides have no clues', () => {
    const g = game();
    g.rounds.push(newBoardGameRound('Race'), newRpgRound(g, 'Quest'), { id: 's', name: 'Intro', mode: 'slides', questionSlide: textSlide('Hi') });
    const html = answerKeyHtml(g);
    expect(under(html, 'Race')).toEqual(['Board game round: no questions to list.']);
    expect(under(html, 'Quest')).toEqual(['RPG round: no questions to list.']);
    expect(under(html, 'Intro')).toEqual(['Slides: no clues to list.']);
    expect(html).not.toContain('World: ');
    expect(html).not.toContain('Wheels, dice and tokens');
  });

  /** A game with two rounds in one world, whose Cave has a cat with a riddle, on its own picture and a look copied from it. */
  function quest() {
    const g = game();
    const rpg = newRpgRound(g, 'Quest');
    const world: World = g.worlds![0];
    world.name = 'Hyrule';
    const map = world.maps[0];
    map.name = 'Overworld';
    const cave = map.screens[0];
    cave.name = 'Cave';
    const cat: SlideElement = { ...newImageEl('m1'), name: 'Riddle cat', role: { class: 'npc', actions: [ask('r', 'A riddle?', 'An echo', { value: 50 })] } };
    cave.slide.elements.push(cat);
    cave.variants = [{ id: 'v1', name: 'Night', slide: JSON.parse(JSON.stringify(cave.slide)) }];
    duplicateLook(cave, cave.variants[0]).name = 'Fire';
    g.rounds.push(rpg, { ...rpg, id: 'again', name: 'Quest 2' });
    const onLook = (i: number, name = 'Riddle cat') => (cave.variants![i].slide.elements.find((e) => e.name === name)!.role!.actions as Ask[])[0];
    return { g, cave, onLook };
  }

  it('an RPG world’s, once for the rounds that play it, and once across a screen’s looks', () => {
    const { g } = quest();
    const html = answerKeyHtml(g);
    for (const name of ['Quest', 'Quest 2']) expect(under(html, name)).toEqual(['RPG round: its questions are under World: Hyrule, below.']);
    expect(under(html, 'World: Hyrule')).toEqual([...HEAD, ...['Overworld · Cave · Riddle cat / worth 50 · everyone answers', 'A riddle?', 'An echo', '—']]);
    // After the rounds, before the tiebreaker.
    const at = (h: string) => html.indexOf(`<h2>${h}</h2>`);
    expect(at('Quest 2')).toBeLessThan(at('World: Hyrule'));
    expect(at('World: Hyrule')).toBeLessThan(at('Tiebreaker'));
  });

  it('a look’s copy of a question with another answer is listed too, by its look', () => {
    const { g, onLook } = quest();
    setSlideText(onLook(1).answer, 'The fire');
    expect(under(answerKeyHtml(g), 'World: Hyrule').filter((x) => x.includes('Riddle cat') || x === 'The fire' || x === 'An echo')).toEqual([
      'Overworld · Cave · Riddle cat / worth 50 · everyone answers',
      'An echo',
      'Overworld · Cave (Fire) · Riddle cat / worth 50 · everyone answers',
      'The fire',
    ]);
  });

  it('two objects of one look asking the same are two rows', () => {
    const { g, cave } = quest();
    const twin: SlideElement = { ...newImageEl('m1'), name: 'Twin', role: { class: 'npc', actions: [ask('t', 'A riddle?', 'An echo', { value: 50 })] } };
    cave.slide.elements.push(twin);
    expect(under(answerKeyHtml(g), 'World: Hyrule').filter((x) => x.includes('answers'))).toEqual([
      'Overworld · Cave · Riddle cat / worth 50 · everyone answers',
      'Overworld · Cave · Twin / worth 50 · everyone answers',
    ]);
  });

  it('another object asking the same on a later look only is listed too', () => {
    const { g, cave } = quest();
    const twin: SlideElement = { ...newImageEl('m2'), name: 'Twin', role: { class: 'npc', actions: [ask('t', 'A riddle?', 'An echo', { value: 50 })] } };
    cave.variants![0].slide.elements.push(twin);
    expect(under(answerKeyHtml(g), 'World: Hyrule').filter((x) => x.includes('answers'))).toEqual([
      'Overworld · Cave · Riddle cat / worth 50 · everyone answers',
      'Overworld · Cave · Twin / worth 50 · everyone answers',
    ]);
  });

  /** Where each of the World's questions is listed, and its answer. */
  const listed = (g: ReturnType<typeof game>) => {
    const cells = under(answerKeyHtml(g), 'World: Hyrule').slice(HEAD.length);
    return cells.flatMap((x, i) => (i % 4 ? [] : [[x.split(' / ')[0], cells[i + 2]]]));
  };

  it('a look’s copy of an object renamed there is still one question; another answer under the new name says its look', () => {
    const { g, cave, onLook } = quest();
    const onSlide = (i: number) => cave.variants![i].slide.elements.find((e) => e.role)!;
    onSlide(0).name = onSlide(1).name = 'Sleeping cat';
    expect(listed(g)).toEqual([['Overworld · Cave · Riddle cat', 'An echo']]);
    setSlideText(onLook(1, 'Sleeping cat').answer, 'The fire');
    expect(listed(g)).toEqual([
      ['Overworld · Cave · Riddle cat', 'An echo'],
      ['Overworld · Cave (Fire) · Sleeping cat', 'The fire'],
    ]);
    // Renamed on that look alone, or with no name there.
    onSlide(0).name = 'Riddle cat';
    expect(listed(g)[1][0]).toBe('Overworld · Cave (Fire) · Sleeping cat');
    onSlide(1).name = '';
    expect(listed(g)[1][0]).toBe('Overworld · Cave (Fire) · object');
    onSlide(0).name = onSlide(1).name = 'Sleeping cat';
    // Named only on its looks.
    cave.slide.elements.find((e) => e.role)!.name = '';
    setSlideText(onLook(1, 'Sleeping cat').answer, 'An echo');
    expect(listed(g)).toEqual([['Overworld · Cave · object', 'An echo']]);
  });

  it('a look’s copy of a question with another picture, or none, is listed too', () => {
    const { g, cave, onLook } = quest();
    const own = (cave.slide.elements.find((e) => e.role)!.role!.actions as Ask[])[0];
    const [night, fire] = [onLook(0), onLook(1)];
    for (const a of [own, night, fire]) a.answer = { background: {}, elements: [newImageEl('m1')] };
    expect(listed(g)).toEqual([['Overworld · Cave · Riddle cat', '(🖼️ picture)']]);
    night.answer.elements = [newImageEl('m2')];
    fire.answer.elements = [];
    expect(listed(g)).toEqual([
      ['Overworld · Cave · Riddle cat', '(🖼️ picture)'],
      ['Overworld · Cave (Night) · Riddle cat', '(🖼️ picture)'],
      ['Overworld · Cave (Fire) · Riddle cat', '—'],
    ]);
    // The same link, only heard on one look.
    const video = newEmbedEl('https://youtu.be/abc', 'youtube');
    own.answer.elements = [video];
    night.answer.elements = [{ ...video, id: 'n' }];
    fire.answer.elements = [{ ...video, id: 'f', soundOnly: true }];
    expect(listed(g)).toEqual([
      ['Overworld · Cave · Riddle cat', '(🎞️ video)'],
      ['Overworld · Cave (Fire) · Riddle cat', '(🔊 sound)'],
    ]);
  });

  it('two objects with no name, on different looks, asking the same are two rows', () => {
    const { g, cave } = quest();
    cave.slide.elements.find((e) => e.role)!.name = '';
    cave.variants = [
      {
        id: 'v1',
        name: 'Night',
        slide: { background: {}, elements: [{ ...newImageEl('m2'), role: { class: 'npc', actions: [ask('t', 'A riddle?', 'An echo', { value: 50 })] } }] },
      },
    ];
    expect(listed(g)).toEqual([
      ['Overworld · Cave · object', 'An echo'],
      ['Overworld · Cave (Night) · object', 'An echo'],
    ]);
  });

  it('a wheel slice’s, a die face’s and a token’s, together after the rounds', () => {
    const g = game();
    const wheel = newWheel('Prizes');
    wheel.segments[0].label = 'Quiz';
    wheel.segments[0].actions = [ask('w', 'Wheel question', 'Wheel answer')];
    const dice = newDice('Fate');
    dice.dice[0].customFaces = [{ label: 'Skull', actions: [ask('d', 'Face question', 'Face answer')] }];
    g.wheels = [wheel];
    g.dice = [dice];
    g.statFields = [
      { id: 'k', name: 'Scroll', type: 'number', start: 0, audience: 'sheet', spendCost: 1, onUse: [ask('s', 'Scroll question', 'Scroll answer')] },
    ];
    expect(under(answerKeyHtml(g), 'Wheels, dice and tokens')).toEqual([
      ...HEAD,
      ...['Prizes: Quiz / everyone answers', 'Wheel question', 'Wheel answer', '—'],
      ...['Fate: Skull / everyone answers', 'Face question', 'Face answer', '—'],
      ...['Token: Scroll / everyone answers', 'Scroll question', 'Scroll answer', '—'],
    ]);
  });

  it('with all its question slides, its choices (the right one marked), its notes and its 🤫 cards; every word escaped', () => {
    const g = game();
    const bg = newBoardGameRound('Race');
    const space = newBoardSpace(0, 0, 'A <b>bold</b> space');
    space.onLand = [
      ask('q', 'Look here', 'Bob', {
        extraSlides: [{ id: 'x', ...textSlide('Who is it?') }],
        everyone: true,
        choices: [
          { id: 'a', text: 'Ann' },
          { id: 'b', text: 'Bob', right: true },
        ],
        hostNotes: 'Bobby is fine',
        cards: [{ id: 'c', ...textSlide('It is <you>'), to: 'picker' }],
      }),
    ];
    bg.spaces = [space];
    g.rounds.push(bg);
    expect(under(answerKeyHtml(g), 'Race').slice(HEAD.length)).toEqual([
      'A &lt;b&gt;bold&lt;/b&gt; space / everyone answers',
      'Look here / — next slide — / Who is it? / A. Ann / B. Bob ✔',
      'Bob',
      'Bobby is fine / 🤫 Card 1: It is &lt;you&gt;',
    ]);
  });

  it('the tiebreaker’s Notes have its 🤫 cards, after its host notes', () => {
    const g = game();
    g.tiebreaker!.hostNotes = 'Closest wins';
    g.tiebreaker!.cards = [{ id: 'c', name: 'Tip', ...textSlide('Under five'), to: 'playing' }];
    expect(under(answerKeyHtml(g), 'Tiebreaker').at(-1)).toBe('Closest wins / 🤫 Card “Tip”: Under five');
  });
});

describe('what the cards hold (🙈 covered items), and 💠 Prizes', () => {
  /** Memes $400's Question cell, a line each. */
  const cellOf = (g: Game) => /<h3>Memes<\/h3>[\s\S]*?\$400[\s\S]*?<\/td><td>(.*?)<\/td>/.exec(answerKeyHtml(g))![1].split('<br>');

  it('a line a card by what viewers see of it, and the prizes in plain sight', () => {
    const { game: g, clue, f } = prizeShow(false);
    g.media.push(
      { id: 'cat', name: 'cat.png', mime: 'image/png', size: 1, kind: 'image' },
      { id: 'dog', name: 'dog <3.png', mime: 'image/png', size: 1, kind: 'image' },
      { id: 'lui', name: 'luigi.png', mime: 'image/png', size: 1, kind: 'image' },
    );
    f.mario.audience = 'hidden';
    const pic = (media: string, more: object) => ({ ...newImageEl(media), ...more }) as SlideElement;
    clue.questionSlide.elements = [
      pic('cat', { cover: { look: 'card' }, gives: { token: 'mario' } }),
      pic('cat', { cover: { look: 'card' }, gives: { token: 'tix', qty: 2 } }),
      pic('cat', { cover: { look: 'card' } }),
      pic('cat', { cover: { look: 'blur' }, gives: { token: 'peach', qty: 4 } }),
      pic('dog', { cover: { look: 'hidden' } }),
      pic('lui', { gives: { token: 'peach' } }),
      pic('cat', { cover: { look: 'card', label: 'Mystery' }, gives: { token: 'nope' } }),
      pic('cat', {}),
    ];
    const lines = [
      '(🖼️ picture)',
      'Card 1: gives Mario',
      'Card 2: gives 2 🎟 Tickets',
      'Card 3: cat.png',
      'Card 4 (blurred): gives Peach',
      'Card 5 (gone): dog &lt;3.png',
      'In plain sight: luigi.png gives Peach',
      'Card “Mystery”: gives a token that no longer exists',
    ];
    expect(cellOf(g)).toEqual(lines);
    g.statFields![1] = { ...f.peach, type: 'text' };
    expect(cellOf(g)[4]).toBe('Card 4 (blurred): gives nothing (that’s a stat, not a token)');
    // A 💰 Everyone wagers tile hands nothing out: the cards by what is on them.
    clue.wager = true;
    expect(cellOf(g)).toEqual([
      '(🖼️ picture)',
      'Card 1: cat.png',
      'Card 2: cat.png',
      'Card 3: cat.png',
      'Card 4 (blurred): cat.png',
      lines[5],
      'Card “Mystery”: cat.png',
    ]);
    // An ⬚ Empty tile isn't on the sheet at all.
    clue.empty = true;
    expect(answerKeyHtml(g)).not.toContain('cat.png');
  });

  it('each slide’s lines come after its own words', () => {
    const { game: g, clue } = prizeShow(false);
    clue.extraSlides = [{ id: 'x', background: {}, elements: [{ ...newTextEl('A dare'), cover: { look: 'card' } }] }];
    expect(cellOf(g)).toEqual([
      'Tickets!',
      '(🖼️ picture)',
      'Card 1: gives Mario',
      'In plain sight: Image gives Peach',
      'Card “Tix”: gives 3 🎟 Tickets',
      'Card 3: Image',
      '— next slide —',
      'A dare',
      'Card 1: A dare',
    ]);
  });

  it('a Final’s, the tiebreaker’s and a button’s question list their cards too; only the Final’s say what one gives (prizes are handed out there)', () => {
    const g = game();
    const hidden = () => ({ ...newTextEl('Under it'), cover: { look: 'card' as const }, gives: { token: 't' } });
    g.statFields = [{ ...newStatField('Ticket'), id: 't', min: 0, onUse: [{ id: 'q', do: 'question', question: textSlide('Asked'), answer: textSlide('!') }] }];
    (g.rounds[1] as FinalRound).questionSlide.elements.push(hidden());
    g.tiebreaker!.questionSlide.elements.push(hidden());
    const ask = g.statFields[0].onUse![0];
    if (ask.do === 'question') ask.question.elements.push(hidden());
    const html = answerKeyHtml(g);
    expect(html.match(/Card 1: Under it/g)).toHaveLength(2);
    expect(html.match(/Card 1: gives /g)).toHaveLength(1);
    // (Its answer too, once a prize is on it.)
    (g.rounds[1] as FinalRound).answerSlide.elements.push({ ...newTextEl('Yours'), gives: { token: 't' } });
    expect(answerKeyHtml(g)).toMatch(/In plain sight: .+ gives /);
  });

  it('a Slides round’s slides and a board game zone’s screen list their 💠 Prizes, by slide and by zone', () => {
    const g = game();
    g.statFields = [{ ...newStatField('Ticket'), id: 't', min: 0 }];
    const prize = () => ({ ...newTextEl('Yours'), gives: { token: 't' } });
    const slides = { id: 's', name: 'Intro', mode: 'slides' as const, questionSlide: textSlide('Hi'), extraSlides: [{ ...textSlide('Two'), id: 'x' }] };
    slides.extraSlides[0].elements.push(prize());
    const quiet = newBoardGameRound('Race');
    quiet.zones = [{ id: 'z', name: 'Jail', slide: textSlide('') }];
    quiet.zones[0].slide.elements.push({ ...prize(), cover: { look: 'card' } });
    const asks = newBoardGameRound('Rally');
    asks.zones = [{ id: 'y', name: '', slide: textSlide(''), actions: [{ id: 'a', do: 'question', question: textSlide('Q?'), answer: textSlide('A!') }] }];
    asks.zones[0].slide.elements.push(prize());
    g.rounds.push(slides, quiet, asks);
    const html = answerKeyHtml(g);
    expect(under(html, 'Intro')).toEqual(['Slide 2: In plain sight: Yours gives 1 Ticket']);
    expect(under(html, 'Race')).toEqual(['Jail’s screen: Card 1: gives 1 Ticket']);
    expect(under(html, 'Rally').slice(-1)).toEqual(['Zone’s screen: In plain sight: Yours gives 1 Ticket']);
    expect(under(html, 'Rally')).toContain('Q?');
  });
});
