import { describe, expect, it } from 'vitest';
import { jeopardyGame } from './testgame';
import {
  newFinalRound,
  newGame,
  newImageEl,
  newRound,
  PLAYER_WHEEL,
  setSlideText,
  textSlide,
  type Action,
  type BoardRound,
  type FinalRound,
  type StatField,
  type Tiebreaker,
} from './model';
import { validate } from './validate';
import { answerCardAt, checklistLines, quietTooltip, shownShrink } from './checklist';
import { newRpgRound, newScreen } from './rpg';
import { newBoardGameRound } from './boardgame';
import { raceRound } from './samples';
import { STD_DICE, tileDice, toolChosen } from './tools';
import { FACTORY_FONT, followClueText, setClueText, setTheme } from './cluetext';
import { setClueType } from './ops';
import { addCard } from './partner';

// (Its categories named too, as a finished board's are: a default "Category N" is a note of its own.)
const fill = (r: BoardRound) =>
  r.categories.forEach(
    (c, i) => ((c.title = `Topic ${i + 1}`), c.clues.forEach((cl) => (setSlideText(cl.questionSlide, 'Q?'), setSlideText(cl.answerSlide, 'A')))),
  );

describe('the checklist in the sidebar', () => {
  it('marks a new game’s own lines (no title, players or rounds yet), which the first screen covers', () => {
    const game = newGame();
    const lines = checklistLines(game, validate(game));
    expect(lines.map((l) => [l.text.split(':')[0], !!l.starter])).toEqual([
      ['The game is still called “Untitled Game”', true],
      ['No players yet', true],
      ['No rounds yet', true],
    ]);
    // Anything else, as a file that won't play, isn't one of them.
    expect(
      checklistLines(game, [{ text: '1 video/audio file this browser may not play: 🖼️ Media says what to do', tab: 'media', level: 'warn' }])[0].starter,
    ).toBeUndefined();
  });
  it('says one line a round, and goes to its first unfinished tile', () => {
    const game = jeopardyGame();
    game.rounds.push(newRound('Double Jeopardy!'));
    const lines = () => checklistLines(game, validate(game));
    const board = game.rounds[0] as BoardRound;
    // A new board's Daily Double, not placed yet, isn't one more thing to fix: Start game places it.
    board.dailyDoubleCount = 1;
    board.categories.forEach((c) => c.clues.forEach((cl) => (cl.type = 'standard')));
    expect(
      lines()
        .filter((l) => l.tab === 0)
        .map((l) => l.text),
    ).toEqual(['Jeopardy!: 30 clues to finish']);
    // (Daily Doubles: below.)
    board.dailyDoubleCount = 0;
    expect(
      lines()
        .filter((l) => l.tab === 0)
        .map((l) => l.text),
    ).toEqual(['Jeopardy!: 30 clues to finish']);
    expect(lines().filter((l) => l.tab === 2)).toHaveLength(1);
    fill(board);
    board.categories[2].clues[3].answerSlide.elements = [];
    board.categories[4].title = '';
    const line = lines().find((l) => l.tab === 0)!;
    expect(line.text).toBe('Jeopardy!: 1 clue to finish, 1 more to fix');
    expect(line.details).toHaveLength(2);
    expect(line.place).toEqual({
      tab: 'round',
      round: board.id,
      part: { kind: 'clue', category: board.categories[2].id, clue: board.categories[2].clues[3].id, onBoard: true },
    });
    // Only a nameless category left: that problem as it is, going to the category.
    setSlideText(board.categories[2].clues[3].answerSlide, 'A');
    const only = lines().find((l) => l.tab === 0)!;
    expect(only.text).toBe('Jeopardy!: 1 category with no name');
    expect(only.place).toEqual({ tab: 'round', round: board.id, part: { kind: 'category', category: board.categories[4].id } });
  });
});

describe('two or three things to fix in one line', () => {
  it('names them in the line, the round’s name once; more, or too long, says how many', () => {
    const game = jeopardyGame();
    const final = newFinalRound();
    game.rounds = [final];
    const line = () => checklistLines(game, validate(game)).find((l) => l.tab === 0)!;
    expect(line().text).toBe('Final Jeopardy!: no question, no answer');
    // (Still going to the first: the question.)
    expect(line().place).toEqual({ tab: 'round', round: final.id, part: { kind: 'final', side: 'q' } });
    expect(line().details).toEqual(['Final Jeopardy! has no question', 'Final Jeopardy! has no answer']);
    // One: as it is.
    setSlideText(final.questionSlide, 'Q?');
    expect(line().text).toBe('Final Jeopardy! has no answer');
    // Four: counted.
    const lines = checklistLines(
      game,
      ['a', 'b', 'c', 'd'].map((x) => ({ text: `Final Jeopardy!: ${x}`, tab: 0, level: 'warn' as const })),
    );
    expect(lines.map((l) => l.text)).toEqual(['Final Jeopardy!: 4 things to fix']);
    // Too long for the sidebar, or one not starting with the name: counted too.
    const long = checklistLines(game, [
      { text: 'Final Jeopardy! has no answer', tab: 0, level: 'warn' },
      {
        text: "Final Jeopardy! was switched off in the old game: kept because something is written in it, and plays last. Delete the round if it shouldn't play",
        tab: 0,
        level: 'info',
      },
    ]);
    expect(long[0].text).toBe('Final Jeopardy!: 2 things to fix');
  });
  it('a board with a few things to fix but no clues to finish names them', () => {
    const game = jeopardyGame();
    const board = game.rounds[0] as BoardRound;
    game.rounds = [board];
    board.dailyDoubleCount = 0;
    fill(board);
    // (No clues to finish: what's left is said, as for any round.)
    const lines = checklistLines(game, [
      { text: 'Jeopardy!: 1 category with no name', tab: 0, level: 'warn' },
      { text: 'Jeopardy!: no playable tiles', tab: 0, level: 'warn' },
    ]);
    expect(lines.map((l) => l.text)).toEqual(['Jeopardy!: 1 category with no name, no playable tiles']);
  });
});

describe('the tiebreaker in the checklist', () => {
  it('is one line, like a round’s, going to its first empty side', () => {
    const game = jeopardyGame();
    game.tiebreaker = { questionSlide: textSlide(), answerSlide: textSlide() };
    const line = () => checklistLines(game, validate(game)).filter((l) => l.tab === 'tiebreaker');
    expect(line().map((l) => [l.text, l.level, l.details.length])).toEqual([['Tiebreaker: no question, no answer', 'warn', 2]]);
    expect(line()[0].place).toEqual({ tab: 'tiebreaker', side: 'q' });
    setSlideText(game.tiebreaker!.questionSlide, 'Closest wins');
    expect(line().map((l) => l.text)).toEqual(['The tiebreaker has no answer']);
    expect(line()[0].place).toEqual({ tab: 'tiebreaker', side: 'a' });
    // Its 🤫 cards are in the same line: an empty one is what it goes to when all before it are notes, with ⧉ for it.
    const tb = game.tiebreaker!;
    setSlideText(tb.answerSlide, 'Ninety-seven');
    tb.everyone = true;
    tb.choices = [
      { id: '1', text: '97' },
      { id: '2', text: '100' },
    ];
    const card = addCard(tb, 'playing')!;
    const at = { tab: 'tiebreaker', card: card.id };
    expect(line().map((l) => [l.text, l.level, l.details.length])).toEqual([['Tiebreaker: 2 things to fix', 'warn', 2]]);
    expect(line()[0]).toMatchObject({ place: at, answerCard: at });
    expect(answerCardAt(game, line()[0].answerCard!)).toMatchObject({ holder: tb, card, name: 'card 1 of the tiebreaker' });
    // (Something on it now, or the tiebreaker off: nothing to copy onto.)
    setSlideText(card, 'Go low');
    expect(answerCardAt(game, { tab: 'tiebreaker', card: card.id })).toBeNull();
    delete game.tiebreaker;
    expect(answerCardAt(game, { tab: 'tiebreaker', card: card.id })).toBeNull();
  });
});

describe('a board still under its default category names', () => {
  it('is a note going to the first made-up name, not counted on a new board, said once its clues are done', () => {
    const game = jeopardyGame();
    const board = game.rounds[0] as BoardRound;
    board.dailyDoubleCount = 0;
    board.categories.forEach((c, i) => (c.title = `Category ${i + 1}`));
    const lines = () => checklistLines(game, validate(game)).filter((l) => l.tab === 0);
    // A new board: its clues to write, nothing more.
    expect(lines().map((l) => l.text)).toEqual(['Jeopardy!: 30 clues to finish']);
    fill(board);
    board.categories[4].title = 'Category 5';
    board.categories[5].title = ' Category 6 ';
    expect(lines().map((l) => [l.text, l.level])).toEqual([
      ['Jeopardy!: 2 categories still have made-up names like “Category 5” (the names show on stream)', 'info'],
    ]);
    expect(lines()[0].place).toEqual({ tab: 'round', round: board.id, part: { kind: 'category', category: board.categories[4].id } });
    // One: said by its name. A picture category, or a name of the author's own that starts the same, isn't one.
    board.categories[5].image = 'm1';
    board.categories[4].title = 'Category 5 memes';
    expect(lines()).toEqual([]);
    board.categories[4].title = 'New category';
    expect(lines().map((l) => l.text)).toEqual(['Jeopardy!: “New category” is still a made-up category name (the names show on stream)']);
  });
});

describe('the checklist: Daily Doubles, RPG screens and board-game spaces', () => {
  it('keeps the files 🗜 would help (each once) on the line, for its button: a round’s line, or a line of its own', () => {
    const game = jeopardyGame();
    const lines = checklistLines(game, [
      { text: 'Jeopardy!: a 🤫 card has a GIF of 20.0 MB', tab: 0, level: 'info', shrink: 'g1' },
      { text: 'Jeopardy!: another 🤫 card has a GIF of 20.0 MB', tab: 0, level: 'info', shrink: 'g1' },
      { text: 'Jeopardy!: a 🤫 card has a GIF too big', tab: 0, level: 'warn', shrink: 'g2' },
      { text: '🤫 Card “Tip” has a GIF of 20.0 MB', tab: 'cards', level: 'info', shrink: 'g3' },
      { text: 'Nothing to copy', tab: 'tools', level: 'warn' },
    ]);
    expect(lines.map((l) => [l.text, l.shrink])).toEqual([
      ['Jeopardy!: 30 clues to finish, 3 more to fix', ['g1', 'g2']],
      ['🤫 Card “Tip” has a GIF of 20.0 MB', ['g3']],
      ['Nothing to copy', undefined],
    ]);
  });

  it('keeps the files 🔄 would convert (each once) on the line, for its button', () => {
    const game = jeopardyGame();
    const lines = checklistLines(game, [
      { text: 'Jeopardy!: a 🤫 card has a video phones can’t open', tab: 0, level: 'warn', convert: ['v1'] },
      { text: 'Jeopardy!: another 🤫 card has a video phones can’t open', tab: 0, level: 'warn', convert: ['v1', 'v2'] },
      { text: '2 video/audio files won’t play in this browser: 🔄 Convert them in 🖼️ Media', tab: 'media', level: 'warn', convert: ['a', 'b'] },
    ]);
    expect(lines.map((l) => [l.text.split(':')[0], l.convert])).toEqual([
      ['Jeopardy!', ['v1', 'v2']],
      ['2 video/audio files won’t play in this browser', ['a', 'b']],
    ]);
  });

  it('says when a board has fewer Daily Doubles than it wants, as the pre-game screen does', () => {
    const game = jeopardyGame();
    const board = game.rounds[0] as BoardRound;
    fill(board);
    board.categories.forEach((c) => c.clues.forEach((cl) => (cl.type = 'standard')));
    board.dailyDoubleCount = 2;
    board.categories[1].clues[4].type = 'dailyDouble';
    expect(
      checklistLines(game, validate(game))
        .filter((l) => l.tab === 0)
        .map((l) => l.text),
    ).toEqual(['Jeopardy!: 1 Daily Double not placed yet (Start game puts it on the board at random)']);
    // A note, not a warning.
    expect(checklistLines(game, validate(game)).find((l) => l.tab === 0)?.level).toBe('info');
    board.categories[3].clues[2].type = 'dailyDouble';
    expect(checklistLines(game, validate(game)).filter((l) => l.tab === 0)).toEqual([]);
    // No more than the board has tiles for.
    board.dailyDoubleCount = 99;
    board.categories.forEach((c) => c.clues.forEach((cl) => (cl.type = 'dailyDouble')));
    expect(validate(game).some((p) => p.text.includes('Daily Double'))).toBe(false);
  });

  it('a finished board with Daily Doubles and partner clues still to place says so, not "0 things to fix"', () => {
    const game = jeopardyGame();
    const board = game.rounds[0] as BoardRound;
    fill(board);
    board.categories.forEach((c) => c.clues.forEach((cl) => (cl.type = 'standard')));
    board.dailyDoubleCount = 2;
    board.categories[1].clues[4].type = 'dailyDouble';
    board.partnerCount = 2;
    const partner = board.categories[2].clues[1];
    setClueType(board, partner, 'partner');
    for (const card of partner.cards ?? []) setSlideText(card, 'Shrek');
    const line = checklistLines(game, validate(game)).find((l) => l.tab === 0)!;
    expect(line.details).toHaveLength(2);
    expect([line.text, line.level]).toEqual(['Jeopardy!: 1 Daily Double and 1 partner clue not placed yet (Start game places them)', 'info']);
    // 🤝 Partner clues asking for more than the board's written tiles: the line counts that note too.
    const mini = newRound('Mini', 2, [100, 200]);
    game.rounds = [mini];
    fill(mini);
    mini.categories.forEach((c) => c.clues.forEach((cl) => (cl.type = 'standard')));
    mini.categories[0].clues[0].type = 'dailyDouble';
    mini.partnerCount = 4;
    const small = checklistLines(game, validate(game)).find((l) => l.tab === 0)!;
    expect([small.text, small.details.length]).toEqual(['Mini: 3 partner clues not placed yet (Start game places them) · 1 more note', 2]);
  });

  it('goes to the screen or the space a problem is on', () => {
    const game = jeopardyGame();
    game.rounds = [];
    const rpg = newRpgRound(game, 'Quest');
    game.rounds.push(rpg);
    const world = game.worlds![0];
    const map = world.maps[0];
    const cave = newScreen(1, 0, 'Cave');
    map.screens.push(cave);
    cave.exits = { e: { kind: 'warp', to: { map: map.id, screen: 'gone' } } };
    const race = raceRound();
    game.rounds.push(race);
    race.spaces[3].onLand = [{ id: 'g', do: 'goto', space: 'gone', who: 'ask' }];
    const lines = checklistLines(game, validate(game));
    expect(lines.find((l) => l.tab === 0)).toMatchObject({
      text: 'Quest: a way out of “Cave” leads nowhere',
      place: { tab: 'world', world: world.id, map: map.id, screen: cave.id },
    });
    // (The Race's Finish is where the path is meant to end: nothing to say about it.)
    expect(lines.find((l) => l.tab === 1)).toMatchObject({
      text: 'Race: a button on “Space 4” points nowhere',
      place: { tab: 'round', round: race.id, part: { kind: 'space', space: race.spaces[3].id } },
    });
    race.spaces[3].onLand = undefined;
    expect(lines.length - checklistLines(game, validate(game)).length).toBe(1);
  });
  it('names a board game’s two problems in its line too', () => {
    const game = jeopardyGame();
    const race = raceRound();
    game.rounds = [race];
    race.mover = { kind: 'wheel', wheel: 'gone' };
    race.spaces[3].onLand = [{ id: 'g', do: 'goto', space: 'gone', who: 'ask' }];
    const line = checklistLines(game, validate(game)).find((l) => l.tab === 0)!;
    expect(line.text).toBe('Race: the movement wheel no longer exists, a button on “Space 4” points nowhere');
  });
});

describe('dice tiles', () => {
  it('roll standard dice without a preset', () => {
    const game = jeopardyGame();
    const board = game.rounds[0] as BoardRound;
    fill(board);
    const clue = board.categories[0].clues[0];
    clue.type = 'dice';
    expect(validate(game).some((p) => p.text.includes('wheel/dice tile'))).toBe(true);
    clue.diceId = `${STD_DICE}2d6`;
    expect(validate(game).some((p) => p.text.includes('wheel/dice tile'))).toBe(false);
    expect(tileDice(game, clue.diceId)).toMatchObject({ name: '2d6', showTotal: true, dice: [{ sides: 6, count: 2 }] });
    expect(tileDice(game, `${STD_DICE}nonsense`)).toBeUndefined();
  });

  it('a wheel or dice tile is done with its wheel or dice, whatever its question (the board editor says so on the tile too)', () => {
    const game = jeopardyGame();
    const board = game.rounds[0] as BoardRound;
    const clue = board.categories[0].clues[0];
    expect(toolChosen(game, clue)).toBe(true);
    clue.type = 'wheel';
    expect(toolChosen(game, clue)).toBe(false);
    clue.wheelId = PLAYER_WHEEL;
    expect(toolChosen(game, clue)).toBe(true);
    // A wheel deleted from Wheels, dice & deals: none chosen.
    clue.wheelId = 'gone';
    expect(toolChosen(game, clue)).toBe(false);
    // (The checklist's line counts it by the same rule.)
    expect(validate(game).some((p) => p.text.includes('1 wheel/dice tile with nothing chosen'))).toBe(true);
    clue.type = 'dice';
    clue.diceId = `${STD_DICE}2d6`;
    expect(toolChosen(game, clue)).toBe(true);
    const lines = checklistLines(game, validate(game));
    expect(lines.find((l) => l.tab === 0)?.text).toBe('Jeopardy!: 29 clues to finish');
  });
});

describe('the clue text default', () => {
  it('restyles the clues that have no look of their own, and new ones follow', () => {
    const game = jeopardyGame();
    const board = game.rounds[0] as BoardRound;
    const main = (i: number) => board.categories[i].clues[0].questionSlide.elements[0] as { font: string; color: string };
    main(1).font = "'Bangers', cursive";
    expect(setClueText(game, 'font', "'Inter', sans-serif")).toBe(30 * 2 - 1 + 2);
    expect(main(0).font).toBe("'Inter', sans-serif");
    expect(main(1).font).toBe("'Bangers', cursive");
    // Changed again: the ones with the old default change with it.
    setClueText(game, 'font', "'Oswald', sans-serif");
    expect(main(0).font).toBe("'Oswald', sans-serif");
    setClueText(game, 'color', '#ffcc00');
    expect(main(0).color).toBe('#ffcc00');
    const fresh = newRound('More');
    followClueText(game, [fresh.categories[0].clues[0].questionSlide]);
    expect(fresh.categories[0].clues[0].questionSlide.elements[0]).toMatchObject({ font: "'Oswald', sans-serif", color: '#ffcc00' });
    setClueText(game, 'font', undefined);
    expect(main(0).font).toBe(FACTORY_FONT);
    expect(game.theme.clueFont).toBeUndefined();
  });

  it('a whole theme used in the game restyles the clue text as the Clue text box would', () => {
    const game = jeopardyGame();
    const board = game.rounds[0] as BoardRound;
    const main = () => board.categories[0].clues[0].questionSlide.elements[0] as { font: string; color: string };
    setTheme(game, { ...game.theme, clueFont: "'Oswald', sans-serif", clueColor: '#ffcc00', value: '#123456' });
    expect([main().font, main().color, game.theme.value, game.theme.clueFont]).toEqual(["'Oswald', sans-serif", '#ffcc00', '#123456', "'Oswald', sans-serif"]);
    // One with each clue's own look: the clues go back to a new text box's look.
    setTheme(game, { ...game.theme, clueFont: undefined, clueColor: undefined });
    expect(main().font).toBe(FACTORY_FONT);
    expect(game.theme.clueColor).toBeUndefined();
  });
});

it('goes to a 💰 Everyone wagers tile with no answer, its kept No answer tick counting for nothing', () => {
  const game = jeopardyGame();
  const board = game.rounds[0] as BoardRound;
  board.dailyDoubleCount = 0;
  fill(board);
  const clue = board.categories[1].clues[2];
  clue.noAnswer = true;
  setSlideText(clue.answerSlide, '');
  const line = () => checklistLines(game, validate(game)).find((l) => l.tab === 0);
  expect(line()).toBeUndefined();
  clue.wager = true;
  expect([line()?.text, line()?.place]).toMatchObject(['Jeopardy!: 1 clue with no answer', { part: { clue: clue.id } }]);
});

describe('📽️ Just slides tiles in the checklist', () => {
  /** A finished board but for one Just slides tile, its answer kept from before. */
  const withSlides = () => {
    const game = jeopardyGame();
    game.settings.buzzer = true;
    const board = game.rounds[0] as BoardRound;
    board.dailyDoubleCount = 0;
    fill(board);
    const clue = board.categories[1].clues[2];
    setSlideText(clue.answerSlide, 'Shrek');
    setClueType(board, clue, 'standard', { slides: true });
    return { game, board, clue, line: () => checklistLines(game, validate(game)).find((l) => l.tab === 0) };
  };

  it('an empty slide is “nothing on its slide”, a clue to finish among others, never “no question”', () => {
    const { board, clue, line } = withSlides();
    expect(line()).toBeUndefined();
    clue.questionSlide.elements = [];
    expect(line()!.text).toBe('Jeopardy!: 1 tile with nothing on its slide');
    expect(line()!.place).toMatchObject({ part: { kind: 'clue', clue: clue.id } });
    board.categories[2].clues[0].answerSlide.elements = [];
    expect(line()!.text).toBe('Jeopardy!: 2 clues to finish');
    const other = board.categories[3].clues[0];
    other.noAnswer = true;
    other.questionSlide.elements = [];
    expect(line()!.details).toEqual(['Jeopardy!: 1 clue with no answer', 'Jeopardy!: 2 tiles with nothing on their slides']);
    expect(line()!.text).toBe('Jeopardy!: 3 clues to finish');
  });

  it('its empty 🤫 card gets no ⧉ Same as the answer: the answer it keeps goes on no card', () => {
    const { game, board, clue, line } = withSlides();
    const card = addCard(clue)!;
    expect(line()!.text).toMatch(/card 1 is empty/);
    expect(line()!.answerCard).toBeUndefined();
    const place = {
      tab: 'round',
      round: board.id,
      part: { kind: 'clue', category: board.categories[1].id, clue: clue.id, side: 'card', slide: card.id },
    } as const;
    expect(answerCardAt(game, place)).toBeNull();
    setClueType(board, clue, 'standard');
    expect(line()!.answerCard).toEqual(place);
    expect(answerCardAt(game, place)?.card).toBe(card);
  });
});

describe('🤝 partner clues in the checklist', () => {
  it('counts a partner clue whose card is empty as a clue to finish, and goes to it', () => {
    const game = jeopardyGame();
    game.settings.buzzer = true;
    const board = game.rounds[0] as BoardRound;
    board.dailyDoubleCount = 0;
    fill(board);
    const clue = board.categories[1].clues[2];
    // (Its card left empty, to fill in: else one made by hand starts with a copy of its answer.)
    board.partnerCardFrom = 'empty';
    setClueType(board, clue, 'partner');
    addCard(clue);
    const line = () => checklistLines(game, validate(game)).find((l) => l.tab === 0)!;
    expect(line().text).toBe('Jeopardy!: 1 clue to finish');
    expect(line().details).toHaveLength(2);
    expect(line().place).toEqual({ tab: 'round', round: board.id, part: { kind: 'clue', category: board.categories[1].id, clue: clue.id, onBoard: true } });
    // Its ⧉ is for the first empty card, the tile having an answer.
    expect(line().answerCard).toEqual({
      tab: 'round',
      round: board.id,
      part: { kind: 'clue', category: board.categories[1].id, clue: clue.id, side: 'card', slide: clue.cards![0].id },
    });
    // A named empty card is still a clue to finish, not a thing to fix.
    clue.cards![1].name = 'Clue tip';
    expect(line().details).toContain(`${board.categories[1].title} $600: card “Clue tip” is empty: there's nothing on it to send`);
    expect(line().text).toBe('Jeopardy!: 1 clue to finish');
    // (Its name may hold curly quotes of its own.)
    clue.cards![1].name = 'Bob’s “big” tip';
    expect(line().details).toContain(`${board.categories[1].title} $600: card “Bob’s “big” tip” is empty: there's nothing on it to send`);
    expect(line().text).toBe('Jeopardy!: 1 clue to finish');
    for (const card of clue.cards!) setSlideText(card, 'Shrek');
    expect(line()).toBeUndefined();
    // A ready-made game with no card at all.
    delete clue.cards;
    expect(line().text).toMatch(/is a Describe it partner clue with no card/);
    expect(line().place).toMatchObject({ part: { clue: clue.id } });
  });

  it('a Final’s empty card gets ⧉ too, once its answer is written', () => {
    const game = jeopardyGame();
    game.settings.buzzer = true;
    const final = game.rounds[1] as FinalRound;
    setSlideText(final.questionSlide, 'Q?');
    const card = addCard(final, 'playing')!;
    const line = () => checklistLines(game, validate(game)).find((l) => l.round === final.id);
    expect(line()?.answerCard).toBeUndefined();
    setSlideText(final.answerSlide, 'Shrek');
    expect(line()!.answerCard).toEqual({ tab: 'round', round: final.id, part: { kind: 'final', side: 'card', slide: card.id } });
    expect(answerCardAt(game, line()!.answerCard!)?.name).toBe(`card 1 of ${final.name || 'Final Jeopardy!'}`);
  });
});

describe('a 🔒 token in the checklist', () => {
  it('is one line, whatever is wrong with it, so how many lines never says what kind it is (on stream in one window)', () => {
    const game = jeopardyGame();
    const ring: StatField = {
      id: 'ring',
      name: 'Cursed ring',
      type: 'number',
      min: 5,
      max: 1,
      unique: true,
      audience: 'hidden',
      onUse: [{ id: 'a1', do: 'shop', shop: 'gone' }],
    };
    const tix: StatField = { id: 'tix', name: 'Tickets', type: 'number', min: 5, max: 1, audience: 'sheet', onUse: [{ id: 'a2', do: 'shop', shop: 'gone' }] };
    game.statFields = [ring, tix];
    game.players = ['Ann', 'Bob'].map((name) => ({ id: name.toLowerCase(), name, color: '#e6194b', stats: { ring: 1 } }));
    const problems = validate(game);
    // (The host's words and the stream's, as ▶ Play's ✅ Before you start pairs them, line for line.)
    const plain = checklistLines(game, problems);
    const hushed = checklistLines(
      game,
      problems.map((p) => ({ ...p, text: p.quiet?.text ?? p.text })),
    );
    expect(hushed.map((l) => l.text)).toHaveLength(plain.length);
    const mine = (lines: typeof plain) => lines.filter((l) => l.place?.tab === 'stats' && l.place.stat === 'ring');
    expect(mine(hushed).map((l) => [l.text, l.details])).toEqual([['🔒 Token 1: check its settings', ['🔒 Token 1: check its settings']]]);
    expect(hushed.indexOf(mine(hushed)[0])).toBe(plain.indexOf(mine(plain)[0]));
    // (The host still has every reason, in its tooltip.)
    expect(mine(plain)).toHaveLength(1);
    expect(mine(plain)[0].details.join(' ')).toMatch(/Cursed ring.*one of a kind.*Spend button points nowhere/s);
    // (Its tooltip on stream: none, as for a 🔒 token with one thing wrong, never the host's reasons.)
    expect(quietTooltip(mine(plain)[0], mine(hushed)[0])).toEqual([]);
    expect(quietTooltip({ details: ['one'] }, { details: ['one'] })).toBeUndefined();
    expect(quietTooltip({ details: ['a', 'b'] }, { details: ['A', 'B'] })).toEqual(['A', 'B']);
    // One viewers see: a line for each thing wrong, as before.
    expect(plain.filter((l) => l.place?.tab === 'stats' && l.place.stat === 'tix').length).toBeGreaterThan(1);
  });

  it('one viewers see has a line for each 🤫 card’s name, though viewers read other words; its 🗜 stays in one window', () => {
    const game = jeopardyGame();
    const ask: Extract<Action, { do: 'question' }> = { id: 'a', do: 'question', question: textSlide('How many?'), answer: textSlide('Ninety-seven') };
    for (const name of ['Ninety-seven tip', 'Ninety-seven hint']) {
      const card = addCard(ask, 'playing')!;
      setSlideText(card, 'Go low');
      card.name = name;
    }
    const ticket: StatField = { id: 'ticket', name: 'Ticket', type: 'number', audience: 'sheet', onUse: [ask] };
    game.statFields = [ticket];
    const problems = validate(game);
    const mine = (quiet = false) =>
      checklistLines(
        game,
        problems.map((p) => ({ ...p, text: (quiet && p.quiet?.text) || p.text })),
      ).filter((l) => l.place?.tab === 'stats' && l.place.stat === 'ticket');
    expect(mine().map((l) => [/“(Ninety-seven \w+)”/.exec(l.text)?.[1], l.details.length])).toEqual([
      ['Ninety-seven tip', 1],
      ['Ninety-seven hint', 1],
    ]);
    expect(mine(true).map((l) => l.text)).toEqual(Array(2).fill('Token “Ticket”: a Spend button’s question: check its cards’ names'));
    expect(shownShrink({ ...mine()[0], shrink: 'm1' }, true)).toBe('m1');
    ticket.audience = 'hidden';
    expect(mine().map((l) => l.details.length)).toEqual([2]);
    expect(shownShrink({ ...mine()[0], shrink: 'm1' }, true)).toBeUndefined();
  });
});

describe('a 🤫 card’s name that repeats the answer, beside an empty card', () => {
  it('viewers read neither the name nor that it’s the answer: the tiebreaker’s, a Final’s, a tile’s, a secret space’s question', () => {
    const game = jeopardyGame();
    game.tiebreaker = { questionSlide: textSlide('Closest to 100?'), answerSlide: textSlide('Paris') };
    const final = newFinalRound();
    const tile = (game.rounds[0] as BoardRound).categories[0].clues[0];
    tile.type = 'dailyDouble';
    const ask: Extract<Action, { do: 'question' }> = { id: 'a', do: 'question', question: textSlide('Capital?'), answer: textSlide('Paris') };
    for (const q of [tile, final]) (setSlideText(q.questionSlide, 'Capital?'), setSlideText(q.answerSlide, 'Paris'));
    for (const q of [game.tiebreaker, final, tile, ask]) {
      const card = addCard(q, 'playing')!;
      setSlideText(card, 'Go low');
      card.name = 'Paris, maybe';
      addCard(q, 'playing');
    }
    const board = newBoardGameRound('Race');
    board.spaces[1] = { ...board.spaces[1], name: 'Dragon Lair', secret: true, onLand: [ask] };
    game.rounds = [game.rounds[0], final, board];
    const problems = validate(game);
    const plain = checklistLines(game, problems);
    const hushed = checklistLines(
      game,
      problems.map((p) => ({ ...p, text: p.quiet?.text ?? p.text })),
    );
    for (const [tab, says] of [
      ['tiebreaker', 'The tiebreaker'],
      [0, 'A tile in Jeopardy!'],
      [1, 'Final Jeopardy!'],
      [2, 'Race: a question on a secret space'],
    ] as const) {
      const i = plain.findIndex((l) => l.tab === tab);
      expect([plain[i].level, plain[i].details.join()]).toEqual(['warn', expect.stringContaining('“Paris, maybe” repeats')]);
      const tip = quietTooltip(plain[i], hushed[i])!;
      expect(tip).toEqual(expect.arrayContaining([`${says}: check its cards’ names`, `${says}: card 2 is empty: there's nothing on it to send`]));
      expect([hushed[i].text, ...tip].join()).not.toMatch(/Paris|the answer|Dragon/);
    }
  });

  it('nor in the card’s other lines, said in the line itself or in its tooltip: an empty card, a file phones can’t take, two cards of one name', () => {
    const game = jeopardyGame();
    const tb: Tiebreaker = { questionSlide: textSlide('Closest to 100?'), answerSlide: textSlide('Ninety-seven') };
    const final = newFinalRound();
    setSlideText(final.questionSlide, 'How many?');
    setSlideText(final.answerSlide, 'Ninety-seven');
    const tile = (game.rounds[0] as BoardRound).categories[0].clues[0];
    setSlideText(tile.questionSlide, 'How many?');
    setSlideText(tile.answerSlide, 'Ninety-seven');
    const ask: Extract<Action, { do: 'question' }> = { id: 'a', do: 'question', question: textSlide('How many?'), answer: textSlide('Ninety-seven') };
    const board = newBoardGameRound('Race');
    board.spaces[1] = { ...board.spaces[1], name: 'Dragon Lair', onLand: [ask] };
    game.tiebreaker = tb;
    game.rounds = [game.rounds[0], final, board];
    game.media.push({ id: 'pic', name: 'ogre.png', mime: 'image/png', size: 1000, kind: 'image' });
    const first = [tb, final, tile, ask].map((q) => addCard(q, 'playing')!);
    for (const c of first) c.name = 'Ninety-seven';
    /** The line of one tab as viewers read it, and its tooltip there. */
    const seen = (tab: 'tiebreaker' | number) => {
      const problems = validate(game, { filesOff: true });
      const plain = checklistLines(game, problems);
      const hushed = checklistLines(
        game,
        problems.map((p) => ({ ...p, text: p.quiet?.text ?? p.text })),
      );
      const i = plain.findIndex((l) => l.tab === tab);
      expect([plain[i].text, ...plain[i].details].join()).toContain('“Ninety-seven”');
      return [hushed[i].text, ...(quietTooltip(plain[i], hushed[i]) ?? [])];
    };
    const EMPTY = "card 1 is empty: there's nothing on it to send";
    // (Short enough for the line itself, which is on stream without a hover.)
    expect(seen('tiebreaker')).toEqual([`Tiebreaker: ${EMPTY}, check its cards’ names`, `The tiebreaker: ${EMPTY}`, 'The tiebreaker: check its cards’ names']);
    expect(seen(1)[0]).toBe(`Final Jeopardy!: ${EMPTY}, check its cards’ names`);
    for (const tab of [0, 2]) expect(seen(tab).join()).toContain(EMPTY);
    for (const tab of ['tiebreaker', 0, 1, 2] as const) expect(seen(tab).join()).not.toMatch(/ninety/i);
    // Two of one name, the first with a file this server doesn't take, and a third that's empty.
    for (const [i, q] of [tb, final, tile, ask].entries()) {
      first[i].elements.push({ ...newImageEl('pic'), y: 20 });
      const second = addCard(q, 'playing')!;
      setSlideText(second, 'Go low');
      second.name = 'Ninety-seven';
      addCard(q, 'playing');
    }
    for (const [tab, says] of [
      ['tiebreaker', 'The tiebreaker'],
      [0, 'A tile in Jeopardy!'],
      [1, 'Final Jeopardy!'],
      [2, 'Race: a question on “Dragon Lair”'],
    ] as const) {
      const words = seen(tab);
      expect(words).toEqual(
        expect.arrayContaining([
          expect.stringContaining(`${says}: card 1 has a picture that's a file on this computer`),
          `${says} has two cards with the same name`,
        ]),
      );
      expect(words.join()).not.toMatch(/ninety/i);
    }
  });
});

describe('🗜 on a 🔒 token’s line in ▶ Play’s ✅ Before you start', () => {
  it('none in one window (on stream), even from a note about its Spend card’s file; the host has it in two windows', () => {
    const game = jeopardyGame();
    const ring: StatField = { id: 'ring', name: 'Cursed ring', type: 'number', min: 5, max: 1, audience: 'hidden' };
    game.statFields = [ring];
    const at = { tab: 'stats' as const, stat: 'ring' };
    const hush = { text: '🔒 Token 1: check its settings' };
    // (A note that its 🤫 card's file is slow for phones, which 🗜 can shrink, after its range warning: one line.)
    const problems = [
      ...validate(game),
      { text: 'Cursed ring: its Spend card’s file is slow for phones', level: 'info' as const, tab: 'stats' as const, place: at, quiet: hush, shrink: 'm1' },
      // (A round's line keeps its 🗜 on stream: it names no file.)
      { text: 'Jeopardy!: a card’s file is too big', level: 'warn' as const, tab: 0, quiet: { text: 'Jeopardy!: a card’s file' }, shrink: 'm2' },
    ];
    const plain = checklistLines(game, problems);
    const hushed = checklistLines(
      game,
      problems.map((p) => ({ ...p, text: p.quiet?.text ?? p.text })),
    );
    // (As ▶ Play's ✅ Before you start makes its checks of them.)
    const checks = plain.map((l, i) => ({
      shrink: l.shrink?.[0],
      quiet: hushed[i].text !== l.text ? hushed[i].text : undefined,
      secretToken: l.secretToken,
      level: l.level,
    }));
    const mine = checks[plain.findIndex((l) => l.place?.tab === 'stats' && l.place.stat === 'ring')];
    expect([mine.level, mine.quiet, mine.shrink]).toEqual(['warn', hush.text, 'm1']);
    expect(shownShrink(mine, true)).toBeUndefined();
    expect(shownShrink(mine, false)).toBe('m1');
    const round = checks.find((c) => c.shrink === 'm2')!;
    expect([shownShrink(round, true), shownShrink(round, false)]).toEqual(['m2', 'm2']);
  });

  it('a note first, then a warning: the line says the warning, and the warning’s file comes first', () => {
    const game = jeopardyGame();
    game.statFields = [{ id: 'ring', name: 'Cursed ring', type: 'number', min: 0, max: 1, audience: 'hidden' }];
    const at = { tab: 'stats' as const, stat: 'ring' };
    const quiet = { text: '🔒 Token 1: check its settings' };
    const lines = checklistLines(game, [
      { text: 'Cursed ring: a picture is slow for phones', level: 'info', tab: 'stats', place: at, quiet, shrink: 'slow' },
      { text: 'Cursed ring: a video is too big', level: 'warn', tab: 'stats', place: at, quiet, shrink: 'big' },
    ]);
    const mine = lines.filter((l) => l.place?.tab === 'stats' && l.place.stat === 'ring');
    expect(mine.map((l) => [l.level, l.text, l.shrink])).toEqual([['warn', 'Cursed ring: a video is too big', ['big', 'slow']]]);
  });
});
