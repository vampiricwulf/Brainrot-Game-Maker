import { describe, expect, it } from 'vitest';
import { uploadedFamily } from './fonts';
import { defaultEdits } from './imageedit';
import { isBoard, isFinal, newImageEl, newVideoEl, textSlide, type Action, type BoardRound, type MediaRef, type Slide } from './model';
import { jeopardyGame } from './testgame';
import { allCardSlides, allSlides, buttonLists, coveredItems, fileDeleted, itemFileDeleted, mediaPath, mediaPaths, mediaUsage, questionButtons } from './usage';
import { cardUses } from './phonecopies';
import { newBoardGameRound, newBoardSpace } from './boardgame';
import { newDeal } from './deals';
import { newRpgRound } from './rpg';
import { newDice, newWheel } from './tools';

const font = (id: string): MediaRef => ({ id, name: `${id}.ttf`, mime: 'font/ttf', size: 1, kind: 'font' });
const css = (id: string) => `'${uploadedFamily(id)}', sans-serif`;

describe('media usage', () => {
  it('counts uploaded fonts the theme uses, so Remove unused keeps them', () => {
    const game = jeopardyGame();
    game.media.push(font('board0001'), font('value0001'), font('clue00001'), font('spare0001'));
    game.theme.boardFont = css('board0001');
    game.theme.valueFont = css('value0001');
    game.theme.clueFont = css('clue00001');
    const used = mediaUsage(game);
    expect([used.get('board0001'), used.get('value0001'), used.get('clue00001'), used.get('spare0001')]).toEqual([1, 1, 1, undefined]);
  });

  it('counts fonts of text drawn onto pictures', () => {
    const game = jeopardyGame();
    game.media.push(font('drawn0001'));
    const img = newImageEl('pic');
    const text = { id: 't', text: 'Hi', x: 0.5, y: 0.5, size: 0.1, color: '#fff', stroke: '#000', strokeWidth: 0, rotation: 0 };
    img.edits = { ...defaultEdits(), texts: [{ ...text, font: css('drawn0001') }] };
    const round = game.rounds[0];
    if (isBoard(round)) round.categories[0].clues[0].questionSlide.elements.push(img);
    expect(mediaUsage(game).get('drawn0001')).toBe(1);
  });
});

describe('🤫 cards', () => {
  it('are walked like a clue’s slides, so 🗑 Delete unused keeps their files', () => {
    const game = jeopardyGame();
    const round = game.rounds[0];
    if (!isBoard(round)) throw new Error('not a board');
    const clue = round.categories[0].clues[1];
    clue.type = 'partner';
    clue.cards = [{ id: 'c1', background: { image: 'bg' }, elements: [newImageEl('pic')], to: 'giver' }];
    expect([mediaUsage(game).get('pic'), mediaUsage(game).get('bg')]).toEqual([1, 1]);
    expect(allSlides(game).map((s) => s.where)).toContain('Jeopardy! · Category 1 #2 (card 1)');
    // Any tile's cards play (cards anywhere, P3), so a standard tile's are walked too.
    clue.type = 'standard';
    expect(mediaUsage(game).get('pic')).toBe(1);
    expect(allSlides(game).some((s) => s.where.includes('(card 1)'))).toBe(true);
    expect(allSlides(game, { empty: true }).some((s) => s.where.includes('(card 1)'))).toBe(true);
    // A named one says its name (🖼️ Media's "where used").
    clue.cards[0].name = 'Clue tip';
    expect(allSlides(game).map((s) => s.where)).toContain('Jeopardy! · Category 1 #2 (card “Clue tip”)');
  });

  it('the answer slide a 📽️ Just slides tile keeps is still walked, so 🗑 Delete unused keeps its files, said as kept', () => {
    const game = jeopardyGame();
    const clue = (game.rounds[0] as BoardRound).categories[0].clues[1];
    const pic = { ...newImageEl('pic'), cover: { look: 'blur' as const } };
    clue.answerSlide.elements.push(pic);
    const where = () => allSlides(game).find((s) => s.slide === clue.answerSlide)?.where;
    expect(where()).toBe('Jeopardy! · Category 1 #2 (answer)');
    expect(coveredItems(game)).toEqual([{ el: pic, slide: clue.answerSlide, where: 'Jeopardy! › Category 1 #2 (answer) › Card 1 (blurred)' }]);
    clue.noAnswer = true;
    expect(where()).toBe('Jeopardy! · Category 1 #2 (answer slide, kept)');
    expect(mediaUsage(game).get('pic')).toBe(1);
    expect(coveredItems(game)).toEqual([
      { el: pic, slide: clue.answerSlide, where: 'Jeopardy! › Category 1 #2 (answer slide, kept) › Card 1 (blurred)', kept: true },
    ]);
  });

  it('a Final’s are walked too, after its answer, by their place or name', () => {
    const game = jeopardyGame();
    const final = game.rounds[1];
    if (!isFinal(final)) throw new Error('not a Final');
    final.cards = [
      { id: 'f1', background: { image: 'bg' }, elements: [newImageEl('pic')], to: 'playing' },
      { id: 'f2', name: 'Leader hint', ...textSlide('Go big'), to: 'nobody' },
    ];
    expect([mediaUsage(game).get('pic'), mediaUsage(game).get('bg')]).toEqual([1, 1]);
    const where = allSlides(game).map((s) => s.where);
    expect(where.slice(where.indexOf('Final Jeopardy! (answer)'), where.indexOf('Final Jeopardy! (answer)') + 3)).toEqual([
      'Final Jeopardy! (answer)',
      'Final Jeopardy! (card 1)',
      'Final Jeopardy! (card “Leader hint”)',
    ]);
    delete final.cards;
    expect(mediaUsage(game).get('pic')).toBeUndefined();
  });
});

describe('the editor’s 🤫 Cards', () => {
  it('are walked as slides of their own, by name, so 🗑 Delete unused keeps their files', () => {
    const game = jeopardyGame();
    game.cards = [
      { id: 'sc1', name: 'Tip A', background: { image: 'bg' }, elements: [...textSlide('Hi').elements, newImageEl('pic')] },
      { id: 'sc2', name: ' ', ...textSlide('') },
    ];
    const where = allSlides(game).map((s) => s.where);
    expect(where).toContain('Card: Tip A');
    // One left blank is named by its place in the list.
    expect(where).toContain('Card: Untitled card 2');
    expect(allSlides(game).find((s) => s.where === 'Card: Tip A')?.slide).toBe(game.cards[0]);
    expect([mediaUsage(game).get('pic'), mediaUsage(game).get('bg')]).toEqual([1, 1]);
    delete game.cards;
    expect(mediaUsage(game).get('pic')).toBeUndefined();
  });
});

describe('every 🤫 card in the game (allCardSlides)', () => {
  it('finds a card in each place one is sent from, and none on an empty tile or a plain slide', () => {
    const game = jeopardyGame();
    const card = (n: string): Slide => ({ background: {}, elements: [{ ...newVideoEl(n), id: `v_${n}` }] });
    const send = (n: string): Action => ({ id: `a_${n}`, do: 'card', slide: card(n) });
    const board = game.rounds[0];
    const final = game.rounds[1];
    if (!isBoard(board) || !isFinal(final)) throw new Error('not a board and a Final');
    board.categories[0].clues[0].cards = [{ id: 'tc', ...card('tile'), to: 'giver' }];
    board.categories[0].clues[1].cards = [{ id: 'ec', ...card('empty'), to: 'giver' }];
    board.categories[0].clues[1].empty = true;
    board.categories[0].clues[2].questionSlide = card('slide');
    final.cards = [{ id: 'fc', ...card('final'), to: 'playing' }];
    game.cards = [{ id: 'sc', name: 'Tip', ...card('saved') }];
    game.statFields = [{ id: 'it', name: 'Map', type: 'number', start: 0, audience: 'sheet', spendCost: 1, onUse: [send('token')] }];
    const wheel = newWheel('Spin');
    wheel.segments[0].actions = [send('wheel')];
    const dice = newDice('Roll');
    dice.totalOutcomes = [{ id: 'to', min: 1, max: 6, outcome: { label: 'Any', actions: [send('dice')] } }];
    game.wheels = [wheel];
    game.dice = [dice];
    const deal = newDeal('Spies');
    deal.parts[0].card = card('deal');
    game.deals = [deal];
    const rpg = newRpgRound(game, 'Quest');
    const screen = game.worlds![0].maps[0].screens[0];
    screen.slide.elements.push({ ...newImageEl('door'), id: 'door', role: { class: 'npc', actions: [send('rpg')] } });
    screen.variants = [
      {
        id: 'night',
        name: 'Night',
        slide: { background: {}, elements: [{ ...newImageEl('door'), id: 'door2', role: { class: 'npc', actions: [send('look')] } }] },
      },
    ];
    const bg = newBoardGameRound('Race');
    const space = newBoardSpace(0, 0, 'Bonus');
    space.onLand = [send('space')];
    bg.spaces = [space];
    game.rounds.push(rpg, bg);
    const found = allCardSlides(game).flatMap((r) => r.slide.elements.flatMap((e) => (e.kind === 'video' ? [e.media] : [])));
    expect(found.sort()).toEqual(['deal', 'dice', 'final', 'look', 'rpg', 'saved', 'space', 'tile', 'token', 'wheel']);
    // (The deal's other part is a card too, with words only.)
    expect(allCardSlides(game).filter((r) => r.where.startsWith('Deal: Spies'))).toHaveLength(2);
    expect(allCardSlides(game).map((r) => r.where)).toContain('Card: Tip');
    expect(allCardSlides(game).map((r) => r.where)).toContain('Token: Map');
  });

  it('a 🤫 Card three buttons point at is listed once, as the card; their placeholders add nothing', () => {
    const game = jeopardyGame();
    game.cards = [{ id: 'sc', name: 'Treasure map', background: {}, elements: [{ ...newVideoEl('map'), id: 'v_map' }] }];
    const point = (id: string): Action => ({ id, do: 'card', slide: { background: {}, elements: [] }, saved: 'sc' });
    game.statFields = [{ id: 'it', name: 'Map', type: 'number', start: 0, audience: 'sheet', spendCost: 1, onUse: [point('a')] }];
    const wheel = newWheel('Spin');
    wheel.segments[0].actions = [point('b'), point('c')];
    game.wheels = [wheel];
    expect(allCardSlides(game).map((r) => r.where)).toEqual(['Card: Treasure map']);
    expect(mediaUsage(game).get('map')).toBe(1);
  });

  it('says where each of a file’s videos and sounds on cards starts and stops (not on other slides)', () => {
    const game = jeopardyGame();
    const board = game.rounds[0];
    if (!isBoard(board)) throw new Error('not a board');
    board.categories[0].clues[0].questionSlide.elements.push({ ...newVideoEl('clip'), startAt: 50 });
    game.cards = [
      {
        id: 'a',
        name: 'A',
        background: {},
        elements: [
          { ...newVideoEl('clip'), startAt: 12, endAt: 20 },
          { ...newVideoEl('other'), startAt: 1 },
        ],
      },
      { id: 'b', name: 'B', background: {}, elements: [newVideoEl('clip')] },
    ];
    expect(cardUses(game, 'clip')).toEqual([{ start: 12, end: 20 }, {}]);
  });
});

describe('where a file is used (🖼️ Media’s “used 3× ▾”)', () => {
  it('finds every place, 🔊 Sounds too, never the library itself; mediaPath still the first, without the sounds', () => {
    const game = jeopardyGame();
    const round = game.rounds[0];
    if (!isBoard(round)) throw new Error('not a board');
    game.media.push({ id: 'pic', name: 'pic.png', mime: 'image/png', size: 1, kind: 'image' });
    const [cat, clue] = [round.categories[0], round.categories[0].clues[0]];
    const el = newImageEl('pic');
    clue.questionSlide.elements.push(el);
    clue.answerSlide.background.image = 'pic';
    cat.image = 'pic';
    game.theme.banner = 'pic';
    game.audio = { roundIntro: 'pic' };
    const paths = mediaPaths(game, 'pic').map((p) => p.join('/'));
    expect(paths).toHaveLength(5);
    expect(paths).toEqual(
      expect.arrayContaining([
        `rounds/${round.id}/categories/${cat.id}/clues/${clue.id}/questionSlide/elements/${el.id}/media`,
        `rounds/${round.id}/categories/${cat.id}/clues/${clue.id}/answerSlide/background/image`,
        `rounds/${round.id}/categories/${cat.id}/image`,
        'theme/banner',
        'audio/roundIntro',
      ]),
    );
    expect(mediaPath(game, 'pic')?.[0]).toBe('rounds');
    game.rounds = [];
    delete game.theme.banner;
    expect([mediaPaths(game, 'pic').map((p) => p.join('/')), mediaPath(game, 'pic')]).toEqual([['audio/roundIntro'], null]);
  });

  it('a font’s are the texts in it', () => {
    const game = jeopardyGame();
    game.media.push(font('face0001'));
    game.theme.clueFont = css('face0001');
    expect(mediaPaths(game, 'face0001').map((p) => p.join('/'))).toEqual(['theme/clueFont']);
  });
});

describe('fileDeleted', () => {
  const ref = (id: string): MediaRef => ({ id, name: `${id}.png`, mime: 'image/png', size: 1, kind: 'image' });
  it('is a file something uses that 🖼️ Media no longer has', () => {
    const game = { media: [ref('kept')] };
    expect(fileDeleted(game, 'kept')).toBe(false);
    expect(fileDeleted(game, 'gone')).toBe(true);
    expect(fileDeleted(game, undefined)).toBe(false);
  });
  it('marks a picture whose file or edited copy is gone, and a video or sound whose file is', () => {
    const game = { media: [ref('a'), ref('b')] };
    const img = newImageEl('a', 10, 10);
    expect(itemFileDeleted(game, img)).toBe(false);
    expect(itemFileDeleted(game, { ...img, editedMedia: 'gone' })).toBe(true);
    expect(itemFileDeleted(game, newImageEl('gone', 10, 10))).toBe(true);
    expect(itemFileDeleted(game, newVideoEl('b'))).toBe(false);
    expect(itemFileDeleted(game, newVideoEl('gone'))).toBe(true);
    expect(itemFileDeleted(game, textSlide('Hi').elements[0])).toBe(false);
  });
});

describe('an RPG object’s 💬 Talk in the slides list', () => {
  it('its slide is listed once, as the object’s dialogue', () => {
    const game = jeopardyGame();
    game.rounds.push(newRpgRound(game));
    const screen = game.worlds![0].maps[0].screens[0];
    const cat = { ...newImageEl('m1'), name: 'Riddle cat' };
    const talk = textSlide('Hi');
    cat.role = {
      class: 'npc',
      actions: [
        { id: 't', do: 'popup', slide: talk, talk: true },
        { id: 'p', do: 'popup', slide: textSlide('Sign') },
      ],
    };
    screen.slide.elements.push(cat);
    const said = allSlides(game).filter((s) => s.where.includes('Riddle cat'));
    expect(said.map((s) => [s.slide === talk, s.where.endsWith('Riddle cat (dialogue)')])).toEqual([
      [true, true],
      [false, false],
    ]);
  });
});

describe('a board game zone’s buttons (MERGES-3-SPEC §Z.5)', () => {
  it('their pop-ups, the 🤫 cards they send and the sounds they play are used, named with the zone', () => {
    const game = jeopardyGame();
    const bg = newBoardGameRound('Race');
    const card: Slide = { background: {}, elements: [{ ...newVideoEl('zcard'), id: 'v_z' }] };
    const pop: Slide = { background: {}, elements: [{ ...newVideoEl('zpop'), id: 'v_p' }] };
    bg.zones.push({
      id: 'z',
      name: 'Shadow Realm',
      slide: textSlide('Stuck'),
      actions: [
        { id: 'c', do: 'card', slide: card },
        { id: 'p', do: 'popup', slide: pop },
        { id: 's', do: 'sound', media: 'zsound' },
        {
          id: 'q',
          do: 'question',
          question: { background: {}, elements: [{ ...newImageEl('zq'), cover: { look: 'card' } }] },
          answer: { background: {}, elements: [] },
        },
      ],
    });
    game.rounds.push(bg);
    expect(allCardSlides(game).find((r) => r.slide === card)?.where).toBe('Race · Shadow Realm');
    expect(allSlides(game).filter((r) => r.where === 'Race · Shadow Realm').length).toBeGreaterThanOrEqual(2);
    const used = mediaUsage(game);
    for (const id of ['zcard', 'zpop', 'zsound']) expect(used.get(id), id).toBeGreaterThan(0);
    // (A question button's covered picture is a card a Show button can aim at.)
    expect(coveredItems(game).map((x) => x.where)).toContain('Race · Shadow Realm › question › Card 1');
  });
});

describe('a roll’s results (HOST-UX-SPEC 3.4) off a board: an RPG object’s, a token’s Spend, a wheel slice’s', () => {
  it('their pop-ups’ pictures, sounds, 🤫 cards and ❓ questions are used and listed, so Delete unused keeps them', () => {
    const game = jeopardyGame();
    game.rounds.push(newRpgRound(game));
    const screen = game.worlds![0].maps[0].screens[0];
    const roll = (results: Action[]): Action => ({
      id: `r_${results[0].id}`,
      do: 'dice',
      dice: 'd6',
      results: [{ id: `x_${results[0].id}`, min: 6, actions: results }],
    });
    const ask: Action = {
      id: 'q',
      do: 'question',
      question: { background: {}, elements: [{ ...newImageEl('rq'), cover: { look: 'card' } }] },
      answer: { background: {}, elements: [] },
    };
    const card: Slide = { background: {}, elements: [{ ...newVideoEl('rcard'), id: 'v_c' }] };
    screen.slide.elements.push({
      ...newImageEl('chest'),
      name: 'Chest',
      role: { class: 'npc', actions: [roll([{ id: 'p', do: 'popup', slide: { background: {}, elements: [{ ...newImageEl('rpop'), id: 'i_p' }] } }, ask])] },
    });
    game.statFields = [
      { id: 'k', name: 'Scroll', type: 'number', start: 0, audience: 'sheet', spendCost: 1, onUse: [roll([{ id: 's', do: 'sound', media: 'rsound' }])] },
    ];
    const wheel = newWheel('Prizes');
    wheel.segments = [{ ...wheel.segments[0], label: 'Luck', actions: [roll([{ id: 'c', do: 'card', slide: card }])] }];
    game.wheels = [wheel];
    const used = mediaUsage(game);
    for (const id of ['rpop', 'rq', 'rsound', 'rcard']) expect(used.get(id), id).toBeGreaterThan(0);
    expect(questionButtons(game).map((b) => b.ask.id)).toEqual(['q']);
    expect(allCardSlides(game).find((r) => r.slide === card)?.where).toBe('Prizes: Luck');
    expect(coveredItems(game).some((x) => x.where.endsWith('Chest › question › Card 1'))).toBe(true);
  });
});

describe('every Buttons list in the game (buttonLists)', () => {
  it('says where each is, and what it belongs to: a board game round, an RPG world, or the tools', () => {
    const game = jeopardyGame();
    const sound = (id: string): Action[] => [{ id, do: 'sound', media: 'm' }];
    const rpg = newRpgRound(game, 'Quest');
    const world = game.worlds![0];
    world.name = 'Hyrule';
    const map = world.maps[0];
    map.name = 'Overworld';
    const cave = map.screens[0];
    cave.name = 'Cave';
    cave.slide.elements = [
      { ...newImageEl('m'), name: 'Cat', role: { class: 'npc', actions: sound('cat') } },
      { ...newImageEl('m'), name: '' },
    ];
    cave.variants = [
      { id: 'v', name: 'Night', slide: { background: {}, elements: [{ ...newImageEl('m'), name: 'Cat', role: { class: 'npc', actions: sound('night') } }] } },
    ];
    const bg = newBoardGameRound('Race');
    const space = newBoardSpace(0, 0, 'Space 3');
    space.onPass = sound('pass');
    space.onLand = sound('land');
    bg.spaces = [space];
    bg.zones = [{ id: 'z', name: 'Jail', slide: textSlide(''), actions: sound('zone') }];
    const wheel = newWheel('Prizes');
    wheel.segments = [{ ...wheel.segments[0], label: 'Quiz', actions: sound('slice') }];
    game.wheels = [wheel];
    game.statFields = [{ id: 'k', name: 'Scroll', type: 'number', start: 0, audience: 'sheet', spendCost: 1, onUse: sound('token') }];
    game.rounds.push(rpg, bg);
    const inWorld = { kind: 'world', id: world.id };
    const inRound = { kind: 'round', id: bg.id };
    const ids = (l: Action[] | undefined) => (l ?? []).map((a) => a.id).join();
    expect(buttonLists(game).map((l) => [ids(l.actions), l.where, l.name, l.group])).toEqual([
      ['cat', 'Hyrule · Overworld · Cave · Cat', 'Overworld · Cave · Cat', inWorld],
      ['', 'Hyrule · Overworld · Cave · object', 'Overworld · Cave · object', inWorld],
      ['night', 'Hyrule · Overworld · Cave (Night) · Cat', 'Overworld · Cave · Cat', inWorld],
      ['pass,land', 'Race · Space 3', 'Space 3', inRound],
      ['zone', 'Race · Jail', 'Jail (zone)', inRound],
      ['slice', 'Prizes: Quiz', 'Prizes: Quiz', { kind: 'tools' }],
      ['token', 'Token: Scroll', 'Token: Scroll', { kind: 'tools' }],
    ]);
  });
});
