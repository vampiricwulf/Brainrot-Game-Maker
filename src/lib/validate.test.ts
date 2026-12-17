import { describe, expect, it, vi } from 'vitest';
import { jeopardyGame } from './testgame';
import {
  newAudioEl,
  newImageEl,
  newSlidesRound,
  newTextEl,
  newVideoEl,
  questionSlides,
  scoreCardAction,
  setSlideText,
  textSlide,
  type Action,
  type BoardRound,
  type ClueCard,
  type FinalRound,
  type Game,
  type SavedCard,
  type ScoreAction,
  type Slide,
  type StatField,
  type Tiebreaker,
} from './model';
import { newDice, newWheel } from './tools';
import { newBoardGameRound, SPACE_KINDS } from './boardgame';
import { newRpgRound, newVariant } from './rpg';
import { addClueSlide, setClueType } from './ops';
import { addCard } from './partner';
import { boardOf, BOARDS, type BoardName } from './placement.fixtures';
import { prizeShow } from './prizes.fixtures';
import { wagerShow } from './wagertile.fixtures';
import {
  byHand,
  dailyDoublesLine,
  dailyDoublesMost,
  dailyDoublesOver,
  dailyDoublesShort,
  nameGivesAway,
  partnersLine,
  partnerTilesMost,
  partnerTilesOver,
  partnerTilesShort,
  phoneUses,
  phoneUsesLine,
  prizeProblems,
  rewardProblems,
  savedCardProblems,
  validate,
} from './validate';
import { DEAL_TEMPLATES, dealFromTemplate } from './deals';
import { OLD_FILE_LIMITS } from './buzzproto';
import type { Verdict } from './shrink/playable';

/** How big a file the buzzer server takes in these tests (one that doesn't say: 16 MB). */
const OLD = { fileBytes: OLD_FILE_LIMITS.fileBytes };

describe('the checklist', () => {
  it('counts in words: "1 clue", "30 clues", "2 categories"', () => {
    const game = jeopardyGame();
    const round = game.rounds[0] as BoardRound;
    const texts = () => validate(game).map((p) => p.text);
    expect(texts()).toContain('Jeopardy!: 30 clues with no question');
    for (const c of round.categories) for (const cl of c.clues) setSlideText(cl.questionSlide, 'Q?');
    round.categories[0].clues[0].questionSlide.elements = [];
    round.categories[0].title = '';
    round.categories[1].title = ' ';
    expect(texts()).toContain('Jeopardy!: 1 clue with no question');
    expect(texts()).toContain('Jeopardy!: 2 categories with no name');
    expect(texts().some((t) => t.includes('(s)'))).toBe(false);
  });

  it("goes to a Final's side that has nothing on it", () => {
    const game = jeopardyGame();
    const final = game.rounds[1];
    const places = () =>
      validate(game)
        .filter((p) => p.tab === 1)
        .map((p) => p.place);
    expect(places()).toEqual([
      { tab: 'round', round: final.id, part: { kind: 'final', side: 'q' } },
      { tab: 'round', round: final.id, part: { kind: 'final', side: 'a' } },
    ]);
  });

  it('warns of a tiebreaker ticked on but not written (a tie would put its blank slide on stream), and goes to that side', () => {
    const game = jeopardyGame();
    const mine = () => validate(game).filter((p) => p.tab === 'tiebreaker');
    expect(mine()).toEqual([]);
    game.tiebreaker = { questionSlide: textSlide(), answerSlide: textSlide() };
    expect(mine()).toEqual([
      { text: 'The tiebreaker has no question', tab: 'tiebreaker', level: 'warn', place: { tab: 'tiebreaker', side: 'q' } },
      { text: 'The tiebreaker has no answer', tab: 'tiebreaker', level: 'warn', place: { tab: 'tiebreaker', side: 'a' } },
    ]);
    // A question on any of its question slides will do.
    addClueSlide(game.tiebreaker, 0);
    setSlideText(questionSlides(game.tiebreaker)[1], 'Closest wins');
    setSlideText(game.tiebreaker.answerSlide, '42');
    expect(mine()).toEqual([]);
  });

  it('says when more Daily Doubles are placed than the ⭐ box says (not a warning: they all play)', () => {
    const game = jeopardyGame();
    const round = game.rounds[0] as BoardRound;
    round.dailyDoubleCount = 1;
    for (const c of round.categories.slice(0, 3)) c.clues[2].type = 'dailyDouble';
    expect(validate(game).find((p) => p.text.includes('Daily Doubles placed'))).toEqual({
      text: 'Jeopardy!: 3 Daily Doubles placed, but ⭐ Daily Doubles says 1 (all 3 play)',
      tab: 0,
      level: 'info',
    });
    round.dailyDoubleCount = 3;
    expect(validate(game).some((p) => p.text.includes('Daily Double'))).toBe(false);
    // One placed, the box at 0.
    round.dailyDoubleCount = 0;
    for (const c of round.categories.slice(1, 3)) c.clues[2].type = 'standard';
    expect(validate(game).find((p) => p.text.includes('placed'))?.text).toBe('Jeopardy!: 1 Daily Double placed, but ⭐ Daily Doubles says 0 (it plays)');
  });

  it('sends a sound whose file is missing to 🔊 Sounds, other missing files to Media', () => {
    const game = jeopardyGame();
    game.audio.right = 'gone';
    game.audio.wrong = 'gone';
    expect(validate(game).filter((p) => p.text.includes('missing'))).toEqual([
      // (A player-only file has no 🔊 Sounds: its own words.)
      {
        text: '1 sound file missing: see 🔊 Sounds',
        tab: 'sounds',
        level: 'warn',
        player: '1 sound file missing from this game (the built-in sound plays instead)',
      },
    ]);
    game.media.push({ id: 'm2', name: 'pic.png', kind: 'image' } as never);
    expect(validate(game).find((p) => p.text === '1 media file missing')).toMatchObject({
      tab: 'media',
      player: '1 media file missing from this game: ask whoever made it for a new copy',
    });
    // One used on a clue: a player-only file names where (it has no 🖼️ Media to look in).
    const clue = (game.rounds[0] as BoardRound).categories[0].clues[1];
    clue.questionSlide.elements.push(newImageEl('m2', 100, 100));
    expect(validate(game).find((p) => p.text === '1 media file missing')?.player).toBe(
      '1 media file missing from this game (on Jeopardy! › Category 1 › $400 › Question › pic.png): ask whoever made it for a new copy',
    );
    // One deleted but still on a tile too: its own words in a player-only file (not two identical lines).
    (game.rounds[0] as BoardRound).categories[0].clues[0].tileFace = { image: 'deleted1' };
    expect(validate(game).find((p) => p.text.includes('deleted file'))?.player).toBe(
      '1 file used on slides but missing from this game: ask whoever made it for a new copy',
    );
  });

  it('a sound deleted from 🖼️ Media while also on slides: its own line names the slides (Undo in History), as well as the 🔊 Sounds one', () => {
    const game = jeopardyGame();
    const intro = newSlidesRound();
    game.rounds.unshift(intro);
    intro.questionSlide.elements.push(newAudioEl('gone1'));
    (game.rounds[1] as BoardRound).categories[0].clues[0].questionSlide.elements.push(newAudioEl('gone1'));
    game.audio.roundIntro = 'gone1';
    game.audio.finalThink = 'gone1';
    const lines = validate(game).filter((p) => p.text.includes('missing') || p.text.includes('deleted'));
    expect(lines.map((p) => p.text)).toEqual([
      '1 deleted file still used on Introduction › Slide 1 › Sound and 1 more place: not saved with the game. Undo the delete in History, or take it off those slides',
      '1 sound file missing: see 🔊 Sounds',
    ]);
    expect(lines[0].place).toMatchObject({ tab: 'round', round: intro.id });
  });

  it('a file missing on opening, used in 🔊 Sounds and on a slide: both lines, the slide’s naming where', () => {
    const game = jeopardyGame();
    game.media.push({ id: 'm3', name: 'tone.wav', kind: 'audio', mime: 'audio/wav' } as never);
    game.audio.right = 'm3';
    (game.rounds[0] as BoardRound).categories[0].clues[0].questionSlide.elements.push(newAudioEl('m3'));
    const lines = validate(game, { plays: () => ({ is: 'plays', repack: null }) }).filter((p) => p.text.includes('missing'));
    expect(lines.map((p) => p.text)).toEqual(['1 sound file missing: see 🔊 Sounds', '1 media file missing']);
    expect(lines[1].player).toBe(
      '1 media file missing from this game (on Jeopardy! › Category 1 › $200 › Question › tone.wav): ask whoever made it for a new copy',
    );
    // (Read by viewers in one window: never the file's name.)
    expect(lines[1].quiet?.player).toBe(
      '1 media file missing from this game (on Jeopardy! › Category 1 › $200 › Question): ask whoever made it for a new copy',
    );
  });

  it('names where a deleted file is still used, and its line goes there', () => {
    const game = jeopardyGame();
    const intro = newSlidesRound();
    game.rounds.unshift(intro);
    const pic = newImageEl('gone1', 100, 100);
    intro.questionSlide.elements.push(pic);
    expect(validate(game).find((p) => p.text.includes('deleted file'))).toMatchObject({
      text: '1 deleted file still used on Introduction › Slide 1 › Image: not saved with the game. Undo the delete in History, or take it off there',
      tab: 'media',
      place: { tab: 'round', round: intro.id, part: { kind: 'slides', element: pic.id } },
    });
    (game.rounds[1] as BoardRound).categories[0].clues[0].tileFace = { image: 'gone1' };
    expect(validate(game).find((p) => p.text.includes('deleted file'))?.text).toMatch(
      /^1 deleted file still used on Introduction › Slide 1 › Image and 1 more place: .* off those slides$/,
    );
  });

  it('where viewers read it (▶ Play in one window), a deleted or missing file on a tile’s 🤫 card doesn’t say which tile', () => {
    const game = jeopardyGame();
    const clue = (game.rounds[0] as BoardRound).categories[0].clues[0];
    clue.cards = [{ ...textSlide('Hint'), id: 'c1', to: 'giver' }];
    clue.cards[0].elements.push(newImageEl('gone1', 100, 100));
    const line = validate(game).find((p) => p.text.includes('deleted file'))!;
    expect(line.text).toMatch(/^1 deleted file still used on Jeopardy! › Category 1 › \$200 › Card 1 › /);
    expect(line.quiet?.text).toBe('1 deleted file still used (1 place): not saved with the game. Undo the delete in History, or take it off there');
    // (One on a question says nothing a tile keeps from viewers.)
    clue.cards = [];
    clue.questionSlide.elements.push(newImageEl('gone1', 100, 100));
    expect(validate(game).find((p) => p.text.includes('deleted file'))?.quiet).toBeUndefined();
  });

  it('nor the name of a Final’s, the tiebreaker’s or a question button’s 🤫 card, nor a 🔒 token’s', () => {
    type Ask = Extract<Action, { do: 'question' }>;
    const ask = (): Ask => ({ id: 'ask', do: 'question', question: textSlide('Where?'), answer: textSlide('Paris') });
    /** A game with a question in one home, and where the checklist says it is. */
    const homes: [string, (game: Game) => Ask | FinalRound | Tiebreaker][] = [
      ['Final Jeopardy!', (game) => game.rounds.find((r): r is FinalRound => r.mode === 'final')!],
      ['Tiebreaker', (game) => (game.tiebreaker = { questionSlide: textSlide('Where?'), answerSlide: textSlide('Paris') })],
      [
        'Race › Spaces › Jail › question',
        (game) => {
          const board = newBoardGameRound('Race');
          const q = ask();
          board.spaces[1] = { ...board.spaces[1], name: 'Jail', onLand: [q] };
          game.rounds.push(board);
          return q;
        },
      ],
      [
        'Tokens & stats › Gold › question',
        (game) => {
          const q = ask();
          game.statFields = [{ id: 'gold', name: 'Gold', type: 'number', audience: 'sheet', onUse: [q] }];
          return q;
        },
      ],
    ];
    const quiet = '1 deleted file still used (1 place): not saved with the game. Undo the delete in History, or take it off there';
    for (const [where, home] of homes) {
      const game = jeopardyGame();
      const q = home(game);
      const deleted = () => validate(game).find((p) => p.text.includes('deleted file'))!;
      const card: ClueCard = { ...textSlide('Hint'), id: 'c1', to: 'playing', name: 'Paris' };
      card.elements.push(newImageEl('gone1', 100, 100));
      q.cards = [card];
      expect(deleted().text, where).toContain(`1 deleted file still used on ${where} › Paris`);
      expect(deleted().quiet?.text, where).toBe(quiet);
      // (A player-only file says where a file that's missing was.)
      game.media.push({ id: 'gone1', name: 'x.png', kind: 'image', mime: 'image/png' } as never);
      const missing = validate(game).find((p) => p.text === '1 media file missing')!;
      expect(missing.player, where).toContain(`${where} › Paris`);
      expect(missing.quiet?.player, where).toBe('1 media file missing from this game: ask whoever made it for a new copy');
      game.media.pop();
      // (On its question it names nothing viewers mustn't read.)
      q.cards = [];
      ('question' in q ? q.question : q.questionSlide).elements.push(newImageEl('gone1', 100, 100));
      expect(deleted().text, where).toContain(`1 deleted file still used on ${where}`);
      expect(deleted().quiet, where).toBeUndefined();
      // (A 🔒 token is never named, whichever of its slides it's on.)
      if (!game.statFields?.length) continue;
      game.statFields[0].audience = 'hidden';
      expect(deleted().text).toContain('Tokens & stats › Gold');
      expect(deleted().quiet?.text).toBe(quiet);
    }
  });

  it('sends player problems to the Play screen, where players are set', () => {
    const game = jeopardyGame();
    game.players = [];
    expect(validate(game).find((p) => p.text.startsWith('No players yet'))).toMatchObject({ tab: 'play', level: 'info' });
    game.players = [
      { id: 'a', name: 'A', color: '#ff0000' },
      { id: 'b', name: 'B', color: '#FF0000' },
    ];
    expect(validate(game).find((p) => p.text === 'Two players share a color')).toMatchObject({ tab: 'play', level: 'warn' });
  });

  it('says teams for a game with phone buzzer teams', () => {
    const game = jeopardyGame();
    game.settings.buzzer = true;
    game.settings.buzzTeams = true;
    game.players = [];
    expect(validate(game).find((p) => p.text.startsWith('No teams yet'))?.text).toBe('No teams yet: add them when you press Play');
    game.players = [
      { id: 'a', name: 'Red', color: '#ff0000' },
      { id: 'b', name: 'Blue', color: '#FF0000' },
    ];
    expect(validate(game).some((p) => p.text === 'Two teams share a color')).toBe(true);
    // (Teams ticked with buzzer mode off: players, as the game plays.)
    game.settings.buzzer = false;
    expect(validate(game).some((p) => p.text === 'Two players share a color')).toBe(true);
  });
});

describe('✍ multiple choice', () => {
  it('warns of an empty choice, only one, or two the same, and notes none marked ✔ Right; only on ✍ standard tiles', () => {
    const game = jeopardyGame();
    // (With phone buzzers: without them there's a line of its own, below.)
    game.settings.buzzer = true;
    const round = game.rounds[0] as BoardRound;
    const [a, b, c, d] = round.categories[0].clues;
    for (const cl of [a, b, c, d]) cl.everyone = true;
    a.choices = [
      { id: '1', text: 'Paris', right: true },
      { id: '2', text: '' },
      { id: '3', text: 'Oslo' },
    ];
    b.choices = [{ id: '1', text: 'Paris' }];
    c.choices = [
      { id: '1', text: 'Oslo', right: true },
      { id: '2', text: ' oslo ' },
    ];
    d.choices = [
      { id: '1', text: 'Paris' },
      { id: '2', text: 'Oslo' },
    ];
    const mine = () => validate(game).filter((p) => p.text.includes('choice'));
    const at = (cl: typeof a) => ({ tab: 'round', round: round.id, part: { kind: 'clue', category: round.categories[0].id, clue: cl.id } });
    expect(mine()).toEqual([
      { text: 'Jeopardy!: 1 ✍ clue with an empty choice', tab: 0, level: 'warn', place: at(a) },
      { text: 'Jeopardy!: 1 ✍ clue with only one choice (add another, or take it off)', tab: 0, level: 'warn', place: at(b) },
      { text: 'Jeopardy!: 1 ✍ clue with two choices the same', tab: 0, level: 'warn', place: at(c) },
      { text: 'Jeopardy!: 1 ✍ clue with choices but none marked ✔ Right (you judge each answer)', tab: 0, level: 'info', place: at(d) },
    ]);
    // Counted per tile; ✍ unticked (kept, unused), or another type: not counted.
    b.choices = [
      { id: '1', text: '' },
      { id: '2', text: 'Oslo' },
    ];
    delete c.everyone;
    d.type = 'dailyDouble';
    expect(mine().map((p) => p.text)).toEqual(['Jeopardy!: 2 ✍ clues with an empty choice']);
    // (Nor on a 📽️ Just slides tile, which keeps both, unused.)
    a.noAnswer = true;
    expect(mine().map((p) => p.text)).toEqual(['Jeopardy!: 1 ✍ clue with an empty choice']);
    // Without phone buzzers: the note on multiple choice is for a tile that plays it.
    game.settings.buzzer = false;
    const spoken = () => validate(game).some((p) => p.text.startsWith('Multiple choice: without phone buzzers'));
    expect(spoken()).toBe(false);
    delete a.noAnswer;
    expect(spoken()).toBe(true);
  });

  it('a 💰 Everyone wagers tile’s: as a Final’s, by its name, and for viewers only “A tile in” its round', () => {
    const { game, round, clue } = wagerShow();
    game.settings.buzzer = true;
    const mine = () => validate(game).filter((p) => p.text.includes('choice'));
    const place = { tab: 'round', round: round.id, part: { kind: 'clue', category: round.categories[0].id, clue: clue.id } };
    clue.choices = [
      { id: '1', text: 'Paris' },
      { id: '2', text: 'Oslo' },
      { id: '3', text: '' },
    ];
    // (✍ unticked: kept, unused.)
    expect(mine()).toEqual([]);
    clue.everyone = true;
    const words = ['has an empty choice', 'has choices but none marked ✔ Right (the reveals won’t say whose pick is right)'];
    expect(mine()).toEqual([
      { text: `Memes $400 ${words[0]}`, tab: 0, level: 'warn', place, quiet: { text: `A tile in Jeopardy! ${words[0]}` } },
      { text: `Memes $400 ${words[1]}`, tab: 0, level: 'info', place, quiet: { text: `A tile in Jeopardy! ${words[1]}` } },
    ]);
    clue.empty = true;
    expect(mine()).toEqual([]);
  });

  it('a 💰 Everyone wagers tile with no answer, also one that was a No answer tile (a wager needs one)', () => {
    const { game, clue } = wagerShow();
    const missing = () => Number(/: (\d+) clues? with no answer/.exec(validate(game).find((p) => / with no answer/.test(p.text))?.text ?? '')?.[1] ?? 0);
    const before = missing();
    clue.noAnswer = true;
    expect(missing()).toBe(before);
    setSlideText(clue.answerSlide, '');
    expect(missing()).toBe(before + 1);
    delete clue.wager;
    expect(missing()).toBe(before);
  });

  it('a tile with no answer step: an empty slide in its own words, and a card’s name never compared with the answer it keeps', () => {
    const game = jeopardyGame();
    const round = game.rounds[0] as BoardRound;
    for (const c of round.categories) for (const cl of c.clues) setSlideText(cl.questionSlide, 'Q?');
    const [one, two, three] = round.categories[0].clues;
    one.noAnswer = true;
    one.questionSlide.elements = [];
    const about = (re: RegExp) =>
      validate(game)
        .filter((p) => p.tab === 0 && re.test(p.text))
        .map((p) => p.text);
    expect(about(/nothing on|no question/)).toEqual(['Jeopardy!: 1 tile with nothing on its slide']);
    for (const cl of [two, three]) Object.assign(cl, { noAnswer: true, questionSlide: { background: {}, elements: [] } });
    expect(about(/nothing on|no question/)).toEqual(['Jeopardy!: 3 tiles with nothing on their slides']);
    setSlideText(one.answerSlide, 'Shrek');
    one.cards = [{ id: 'c1', to: 'nobody', name: 'Shrek tip', ...textSlide('He has layers') }];
    expect(about(/repeats what/)).toEqual([]);
    delete one.noAnswer;
    expect(about(/repeats what/)).toHaveLength(1);
  });

  it('a 💰 Everyone wagers tile’s 🎁 reward that points nowhere is said as any tile’s, by its round', () => {
    const { game, round, clue } = wagerShow();
    clue.onRight = [{ id: 'x', do: 'stat', field: 'gone', op: 'add', amount: 1 }];
    const place = { tab: 'round', round: round.id, part: { kind: 'clue', category: round.categories[0].id, clue: clue.id } };
    expect(rewardProblems(game, round, 'Jeopardy!', 0)).toEqual([
      { text: 'Jeopardy!: 1 🎁 reward points nowhere (that token no longer exists): pick another', tab: 0, level: 'warn', place },
    ]);
  });

  it('💠 a board’s prizes that give nothing, or a 🔒 token: a line each, by the round, at the first one', () => {
    const { game, round, clue, f } = prizeShow(false);
    const prizes = () => prizeProblems(game, round, 'Round 1', 0);
    const at = (element: string, more = {}) => ({
      tab: 'round',
      round: round.id,
      part: { kind: 'clue', category: round.categories[0].id, clue: clue.id, side: 'q', ...more, element },
    });
    expect(prizes()).toEqual([]);
    game.statFields = [f.mario, { ...f.tix, type: 'text' }];
    expect(prizes()).toEqual([
      {
        text: 'Round 1: 2 pictures give nothing (that token no longer exists): pick another under 💠 Prize',
        tab: 0,
        level: 'warn',
        place: at('p-peach'),
      },
    ]);
    game.statFields = [f.mario, { ...f.peach, owner: 'game' }, f.tix];
    expect(prizes()[0].text).toBe('Round 1: 1 picture gives nothing (that token isn’t each player’s own): pick another under 💠 Prize');
    game.statFields = [f.mario, f.peach, { ...f.tix, type: 'text' }];
    expect(prizes()[0].text).toContain('(that’s a stat, not a token)');
    // 🔒 tokens: only a note, on a later slide by that slide.
    game.statFields = [{ ...f.mario, audience: 'hidden' }, f.peach, f.tix];
    expect(prizes().map((p) => [p.level, p.text])).toEqual([
      ['info', 'Round 1: 1 picture gives a 🔒 token viewers don’t see: handed over quietly (the host panel says "a token")'],
    ]);
    clue.extraSlides = [{ id: 'x', background: {}, elements: clue.questionSlide.elements }];
    clue.questionSlide = textSlide('Nothing');
    game.statFields = [{ ...f.mario, audience: 'holder' }, f.peach, { ...f.tix, audience: 'hidden' }];
    expect(prizes()).toEqual([
      {
        text: 'Round 1: 2 pictures give a 🔒 token viewers don’t see: handed over quietly (the host panel says "a token")',
        tab: 0,
        level: 'info',
        place: at('p-mario', { slide: 'x' }),
      },
    ]);
    // (In the checklist itself, the round by its name, and nothing else of the tile.)
    const said = validate(game).filter((p) => /💠 Prize|🔒 token viewers/.test(p.text));
    expect(said.map((p) => p.text.split(':')[0])).toEqual(['Jeopardy!']);
    expect(said[0].text).not.toContain('Memes');
  });

  it('nothing about a prize where none is handed out: an ⬚ Empty or 💰 wager tile, a card; an answer’s and a Final’s are said (HOST-UX-SPEC 2.4)', () => {
    const { game, round, clue } = prizeShow(false);
    const lost = () => ({ ...newImageEl('m'), gives: { token: 'gone' } });
    const about = () => validate(game).filter((p) => p.text.includes('💠 Prize'));
    clue.questionSlide.elements.push(lost());
    expect(about()).toHaveLength(1);
    clue.empty = true;
    expect(about()).toEqual([]);
    delete clue.empty;
    clue.wager = true;
    expect(about()).toEqual([]);
    delete clue.wager;
    clue.questionSlide.elements.pop();
    clue.cards = [{ id: 'c1', to: 'nobody', background: {}, elements: [lost()] }];
    expect(about()).toEqual([]);
    expect(prizeProblems(game, round, 'Round 1', 0)).toEqual([]);
    // Since prizes are handed out on an answer slide and the Final, theirs are said, each by its round.
    clue.answerSlide.elements.push(lost());
    const fin = game.rounds.find((r) => r.mode === 'final') as FinalRound;
    fin.questionSlide.elements.push(lost());
    expect(about().map((p) => p.text.split(':')[0])).toEqual(['Jeopardy!', 'Final Jeopardy!']);
    expect(prizeProblems(game, round, 'Round 1', 0)[0].place).toMatchObject({ part: { kind: 'clue', clue: clue.id, side: 'a' } });
    expect(prizeProblems(game, fin, 'Final', 1)[0].place).toMatchObject({ part: { kind: 'final', side: 'q' } });
    // A Slides round's later slide, and a board game zone's screen.
    const intro = newSlidesRound();
    intro.extraSlides = [{ id: 's2', background: {}, elements: [lost()] }];
    expect(prizeProblems(game, intro, 'Intro', 2)[0].place).toEqual({
      tab: 'round',
      round: intro.id,
      part: { kind: 'slides', slide: 's2', element: expect.any(String) },
    });
    const race = newBoardGameRound('Race');
    race.zones = [{ id: 'z', name: 'Jail', slide: { background: {}, elements: [lost()] } }];
    expect(prizeProblems(game, race, 'Race', 3)[0].place).toMatchObject({ part: { kind: 'zone', zone: 'z', inSlide: true } });
  });

  it('a Final’s too, while its players type their answers on their phones', () => {
    const game = jeopardyGame();
    game.settings.buzzer = true;
    const i = game.rounds.findIndex((r) => r.mode === 'final');
    const fin = game.rounds[i] as FinalRound;
    fin.choices = [
      { id: '1', text: 'Paris' },
      { id: '2', text: '' },
      { id: '3', text: 'paris' },
    ];
    const mine = () => validate(game).filter((p) => p.text.includes('choice'));
    const place = { tab: 'round', round: fin.id };
    expect(mine()).toEqual([
      { text: 'Final Jeopardy! has an empty choice', tab: i, level: 'warn', place },
      { text: 'Final Jeopardy! has two choices the same', tab: i, level: 'warn', place },
      { text: 'Final Jeopardy! has choices but none marked ✔ Right (the reveals won’t say whose pick is right)', tab: i, level: 'info', place },
    ]);
    fin.choices = [{ id: '1', text: 'Paris', right: true }];
    expect(mine().map((p) => p.text)).toEqual(['Final Jeopardy! has only one choice (add another, or take it off)']);
    // Answers on paper: kept, unused.
    fin.phoneAnswersOff = true;
    expect(mine()).toEqual([]);
  });

  it('the tiebreaker’s too, while the tied players type theirs (✍ ticked on it)', () => {
    const game = jeopardyGame();
    game.settings.buzzer = true;
    game.tiebreaker = { questionSlide: textSlide('Closest to 100?'), answerSlide: textSlide('97'), everyone: true };
    game.tiebreaker.choices = [
      { id: '1', text: '97' },
      { id: '2', text: '' },
    ];
    const mine = () => validate(game).filter((p) => p.tab === 'tiebreaker');
    expect(mine()).toEqual([{ text: 'The tiebreaker has an empty choice', tab: 'tiebreaker', level: 'warn', place: { tab: 'tiebreaker' } }]);
    game.tiebreaker.choices[1].text = '100';
    expect(mine()).toEqual([
      {
        text: 'The tiebreaker has multiple choice with no right answer (you pick the winner with 🏆)',
        tab: 'tiebreaker',
        level: 'info',
        place: { tab: 'tiebreaker' },
      },
    ]);
    game.tiebreaker.choices[0].right = true;
    expect(mine()).toEqual([]);
    // ✍ unticked: kept, unused.
    game.tiebreaker.choices = [{ id: '1', text: '97' }];
    delete game.tiebreaker.everyone;
    expect(mine()).toEqual([]);
  });

  it('notes that without phone buzzers the choices show on stream and players say the letter', () => {
    const game = jeopardyGame();
    const line = () => validate(game).find((p) => p.text.startsWith('Multiple choice:'));
    const clue = (game.rounds[0] as BoardRound).categories[0].clues[0];
    clue.choices = [
      { id: '1', text: 'Paris' },
      { id: '2', text: 'Oslo' },
    ];
    expect(line()).toBeUndefined();
    clue.everyone = true;
    expect(line()).toEqual({
      text: 'Multiple choice: without phone buzzers, the choices show on stream and players say the letter',
      tab: 'play',
      level: 'info',
    });
    game.settings.buzzer = true;
    expect(line()).toBeUndefined();
    // A Final's too (while its players would type their answers).
    game.settings.buzzer = false;
    delete clue.everyone;
    const fin = game.rounds.find((r) => r.mode === 'final') as FinalRound;
    fin.choices = clue.choices;
    expect(line()?.tab).toBe('play');
    fin.phoneAnswersOff = true;
    expect(line()).toBeUndefined();
  });
});

describe('buttons on tokens, wheels and dice', () => {
  it('a button that needs a token since deleted (HOST-UX-SPEC 4.5)', () => {
    const game = jeopardyGame();
    game.statFields = [
      { id: 'scroll', name: 'Scroll', type: 'number', audience: 'sheet', onUse: [{ id: 'a1', do: 'note', text: 'Read it', needs: { token: 'gone' } }] },
    ];
    expect(validate(game).find((p) => p.text.startsWith('Token “Scroll”'))?.text).toContain('the token it needs no longer exists');
    game.statFields.push({ id: 'gone', name: 'Old key', type: 'number', audience: 'sheet' });
    expect(validate(game).find((p) => p.text.startsWith('Token “Scroll”'))).toBeUndefined();
  });

  it('a 🔒 token’s Spend button lines have words for one window that never name it', () => {
    const game = jeopardyGame();
    const ring: StatField = { id: 'ring', name: 'Cursed ring', type: 'number', audience: 'hidden', onUse: [{ id: 'a1', do: 'shop', shop: 'gone' }] };
    game.statFields = [ring];
    const line = validate(game).find((p) => p.text.startsWith('Token “Cursed ring”'));
    // (Not that spending it does something either: the same words as any other line about it.)
    expect(line?.quiet).toEqual({ text: '🔒 Token 1: check its settings' });
    ring.audience = 'sheet';
    expect(validate(game).find((p) => p.text.startsWith('Token “Cursed ring”'))?.quiet).toBeUndefined();
  });

  it('lists a token’s, a slice’s and an RPG object’s 🤫 card button whose 🤫 Card was deleted', () => {
    const game = jeopardyGame();
    const map: SavedCard = { id: 'tm', name: 'Treasure map', ...textSlide('X marks the spot') };
    game.cards = [map];
    const point = (id: string): Action => ({ id, do: 'card', slide: { background: {}, elements: [] }, saved: 'tm' });
    game.statFields = [{ id: 'scroll', name: 'Scroll', type: 'number', audience: 'sheet', onUse: [point('a1')] }];
    const wheel = { ...newWheel('Chaos'), id: 'w1' };
    wheel.segments[0].actions = [point('a2')];
    game.wheels = [wheel];
    const rpg = newRpgRound(game, 'Quest');
    const chest = { ...newImageEl('m0'), name: 'Chest' };
    chest.role = { class: 'interactable', actions: [point('a3')] };
    game.worlds![0].maps[0].screens[0].slide.elements.push(chest);
    game.rounds.push(rpg);
    expect(validate(game).filter((p) => /points nowhere/.test(p.text))).toEqual([]);
    game.cards = [];
    const texts = validate(game).map((p) => p.text);
    expect(texts).toContain('Token “Scroll”: a Spend button points nowhere (its card no longer exists)');
    expect(texts).toContain("Wheel “Chaos”: a slice's button points nowhere (its card no longer exists)");
    expect(texts.some((t) => /“Chest” on “.*” has a button or setting that points nowhere/.test(t))).toBe(true);
  });

  it('says which one points at something deleted, and goes there', async () => {
    const { newWheel, newDice } = await import('./tools');
    const game = jeopardyGame();
    const potion: StatField = { id: 'potion', name: 'Potion', type: 'number', audience: 'sheet', onUse: [{ id: 'a1', do: 'shop', shop: 'gone' }] };
    game.statFields = [potion];
    const wheel = newWheel('Chaos');
    wheel.segments[1].actions = [{ id: 'a2', do: 'item', item: '', qty: 1, op: 'give' }];
    game.wheels = [wheel];
    const dice = newDice('Fate');
    dice.totalOutcomes = [{ id: 't1', min: 1, max: 6, outcome: { label: 'Spin', actions: [{ id: 'a3', do: 'wheel', wheel: 'nope' }] } }];
    game.dice = [dice];
    const ps = validate(game);
    expect(ps).toContainEqual({
      text: 'Token “Potion”: a Spend button points nowhere (its shop no longer exists)',
      tab: 'stats',
      level: 'warn',
      place: { tab: 'stats', stat: 'potion' },
    });
    expect(ps).toContainEqual({
      text: "Wheel “Chaos”: a slice's button points nowhere (no token chosen)",
      tab: 'tools',
      level: 'warn',
      place: { tab: 'tools', wheel: wheel.id },
    });
    expect(ps).toContainEqual({
      text: 'Dice “Fate”: a button points nowhere (its wheel no longer exists)',
      tab: 'tools',
      level: 'warn',
      place: { tab: 'tools', dice: dice.id },
    });
    potion.onUse = [];
    wheel.segments[1].actions = [];
    dice.totalOutcomes = [];
    expect(validate(game).some((p) => p.text.includes('points nowhere'))).toBe(false);
  });

  it('lists a 🎲 Roll dice button whose saved dice were deleted (renamed is fine), on a token and on a board space', () => {
    const game = jeopardyGame();
    const fate = { ...newDice('Fate dice'), id: 'fate' };
    game.dice = [fate];
    const roll = (id: string): Action => ({ id, do: 'dice', dice: 'Fate dice', diceId: 'fate' });
    game.statFields = [{ id: 'luck', name: 'Luck', type: 'number', audience: 'sheet', onUse: [roll('a1')] }];
    const race = newBoardGameRound('Race');
    race.spaces[1].onLand = [roll('a2')];
    game.rounds.push(race);
    const nowhere = () =>
      validate(game)
        .filter((p) => /points nowhere/.test(p.text))
        .map((p) => p.text);
    expect(nowhere()).toEqual([]);
    fate.name = 'Chaos dice';
    expect(nowhere()).toEqual([]);
    game.dice = [];
    expect(nowhere()).toEqual([
      `Race: a button on “${race.spaces[1].name}” points nowhere`,
      'Token “Luck”: a Spend button points nowhere (its dice no longer exist)',
    ]);
  });
});

describe('🤝 partner clues', () => {
  /** A board with every tile written, and its first tile a Describe it partner clue. */
  function partnerGame() {
    const game = jeopardyGame();
    game.title = 'Night';
    const round = game.rounds[0] as BoardRound;
    for (const c of round.categories) for (const cl of c.clues) (setSlideText(cl.questionSlide, 'Q?'), setSlideText(cl.answerSlide, 'A'));
    round.categories[0].title = 'Movies';
    const clue = round.categories[0].clues[1];
    // (Its card empty, to fill in: else one made by hand starts with a copy of its answer.)
    round.partnerCardFrom = 'empty';
    setClueType(round, clue, 'partner');
    return { game, round, clue };
  }
  const mine = (game: Game, room = OLD) => validate(game, room).filter((p) => /card|partner/i.test(p.text));

  it('says when partner clues buzz in with phone buzzers off: one, two, none with them on', () => {
    const { game, round, clue } = partnerGame();
    setSlideText(clue.cards![0], 'Shrek');
    const note = (g: Game) => validate(g, OLD).filter((p) => p.text.includes('buzz in') || p.text.includes('buzzes in'));
    clue.partner!.buzz = true;
    expect(note(game)).toEqual([
      { text: 'Partner clues: 1 of them buzzes in, but phone buzzers are off: you’ll pick who answers by their number', tab: 'play', level: 'info' },
    ]);
    const two = round.categories[1].clues[1];
    setClueType(round, two, 'partner');
    setSlideText(two.cards![0], 'Shrek');
    Object.assign(two.partner!, { sides: 'everyone', race: true });
    expect(note(game).map((p) => p.text)).toEqual(['Partner clues: 2 of them buzz in, but phone buzzers are off: you’ll pick who answers by their number']);
    game.settings.buzzer = true;
    expect(note(game)).toEqual([]);
  });

  it('warns of an empty card and of a ready-made game with no card, going to the card', () => {
    const { game, round, clue } = partnerGame();
    const card = clue.cards![0];
    expect(mine(game)).toEqual([
      {
        text: "Movies $400: card 1 is empty: there's nothing on it to send",
        tab: 0,
        level: 'warn',
        place: { tab: 'round', round: round.id, part: { kind: 'clue', category: round.categories[0].id, clue: clue.id, side: 'card', slide: card.id } },
        // (Its tile has an answer: the checklist offers ⧉ Same as the answer.)
        sameAsAnswer: true,
        // (Where viewers read it, ▶ Play in one window, it doesn't say which tile: it may be a partner clue.)
        quiet: { text: "A tile in Jeopardy!: card 1 is empty: there's nothing on it to send" },
      },
      { text: 'Partner clues: without phone buzzers you copy the cards to the players yourself', tab: 'play', level: 'info', byHand: 'partner' },
    ]);
    setSlideText(card, 'Shrek');
    game.settings.buzzer = true;
    expect(mine(game)).toEqual([]);
    delete clue.cards;
    expect(mine(game).map((p) => p.text)).toEqual(['Movies $400 is a Describe it partner clue with no card: the describer has nothing to describe']);
    clue.partner!.game = 'act';
    expect(mine(game).map((p) => p.text)).toEqual(['Movies $400 is an Act it out partner clue with no card: the actor has nothing to act out']);
    clue.partner!.game = 'describe';
    // A Custom game's cards are up to the host; a tile that isn't a partner clue (any more) has none to check.
    clue.partner!.game = 'custom';
    expect(mine(game)).toEqual([]);
    clue.partner!.game = 'describe';
    clue.type = 'standard';
    // (Its cards aren't checked. The 🤝 box went up with the one made by hand, so Start would place one.)
    expect(mine(game).map((p) => p.text)).toEqual(['Jeopardy!: 1 partner clue not placed yet (Start game puts it on the board at random)']);
  });

  it('says a named card by its name; notes a name that repeats what’s on it, the question or the answer, and two cards called alike', () => {
    const { game, round, clue } = partnerGame();
    game.settings.buzzer = true;
    setSlideText(clue.answerSlide, 'Shrek');
    const card = clue.cards![0];
    const at = (id: string) => ({
      tab: 'round',
      round: round.id,
      part: { kind: 'clue', category: round.categories[0].id, clue: clue.id, side: 'card', slide: id },
    });
    card.name = 'Tip';
    expect(mine(game).map((p) => p.text)).toEqual(["Movies $400: card “Tip” is empty: there's nothing on it to send"]);
    setSlideText(card, 'Ogre');
    expect(mine(game)).toEqual([]);
    // The answer is what viewers mustn't read in the panel while the tile is open.
    card.name = 'Shrek tip';
    expect(nameGivesAway(game, card)).toBe(false);
    expect(nameGivesAway(game, card, [clue.answerSlide])).toBe(true);
    expect(mine(game)).toEqual([
      {
        text: 'Movies $400: the name of card “Shrek tip” repeats what’s on it, the question or the answer, and in one window viewers can read a card’s name in the host panel',
        tab: 0,
        level: 'info',
        place: at(card.id),
        // (Viewers read neither the name nor that it's the answer.)
        quiet: { text: 'A tile in Jeopardy!: check its cards’ names' },
      },
    ]);
    // (Its own words too.)
    card.name = 'Ogre hint';
    expect(mine(game).map((p) => p.text)).toEqual([
      'Movies $400: the name of card “Ogre hint” repeats what’s on it, the question or the answer, and in one window viewers can read a card’s name in the host panel',
    ]);
    // (The question too: a Daily Double's cards are in the panel during its wager, before the question is shown.)
    setSlideText(clue.questionSlide, 'Swamp');
    card.name = 'Swamp tip';
    expect(mine(game).map((p) => p.text)).toEqual([
      'Movies $400: the name of card “Swamp tip” repeats what’s on it, the question or the answer, and in one window viewers can read a card’s name in the host panel',
    ]);
    card.name = 'Clue tip';
    expect(mine(game)).toEqual([]);
    // Card 1 called "Card 2" beside an unnamed card 2: said once, going to the second.
    card.name = 'card 2';
    const second = addCard(clue)!;
    setSlideText(second, 'More');
    expect(mine(game)).toEqual([
      {
        text: 'Movies $400 has two cards called “Card 2”: in the host panel you can’t tell them apart',
        tab: 0,
        level: 'info',
        place: at(second.id),
        quiet: { text: 'A tile in Jeopardy! has two cards with the same name' },
      },
    ]);
  });

  it('warns of a card’s online link that has expired or soon will', () => {
    const { game, clue } = partnerGame();
    game.settings.buzzer = true;
    const pic = newImageEl('link1');
    clue.cards![0].elements.push(pic);
    game.media.push({
      id: 'link1',
      name: 'shrek.png',
      mime: 'image/png',
      size: 0,
      kind: 'image',
      url: 'https://cdn.example.com/shrek.png',
      expiresAt: Date.now() - 1000,
    });
    expect(mine(game).map((p) => p.text)).toEqual(['Movies $400: card 1 has an online link that has expired: add that file again']);
    game.media[0].expiresAt = Date.now() + 60_000;
    expect(mine(game).map((p) => p.text)).toEqual(['Movies $400: card 1 has an online link that stops working soon: save a copy or add the file']);
  });

  it('warns of what won’t reach a phone: a file too big or of a kind phones can’t play, words past 1000', () => {
    // (Whether this browser plays the videos is another check's: here it does.)
    vi.stubGlobal('document', { createElement: () => ({ canPlayType: () => 'maybe' }) });
    const { game, clue } = partnerGame();
    game.settings.buzzer = true;
    const card = clue.cards![0];
    setSlideText(card, 'Shrek');
    card.elements.push({ ...newVideoEl('big'), y: 10 }, { ...newVideoEl('mov'), y: 20 }, { ...newImageEl('huge'), y: 30 });
    game.media.push(
      { id: 'big', name: 'clip.mp4', mime: 'video/mp4', size: 40 * 1024 * 1024, kind: 'video' },
      { id: 'mov', name: 'clip.mov', mime: 'video/quicktime', size: 1000, kind: 'video' },
      // (A picture is shrunk before it goes: any size will do.)
      { id: 'huge', name: 'huge.png', mime: 'image/png', size: 40 * 1024 * 1024, kind: 'image' },
    );
    expect(mine(game).map((p) => p.text)).toEqual([
      'Movies $400: card 1 has a video too big to send to phones (40.0 MB; this buzzer server takes files up to 16.0 MB): add it from a link instead',
      "Movies $400: card 1 has a video phones can't play: add it as MP4, WebM, MP3, OGG, WAV or M4A, or from a link",
    ]);
    // The buzzer server's own limit: too big says its number, and with a server that takes it, it's only a note (over
    // 16 MB, phones on mobile data may wait for it).
    expect(mine(game, { fileBytes: 24 * 1024 * 1024 }).map((p) => p.text)[0]).toBe(
      'Movies $400: card 1 has a video too big to send to phones (40.0 MB; this buzzer server takes files up to 24.0 MB): add it from a link instead',
    );
    expect(mine(game, { fileBytes: 40 * 1024 * 1024 }).map((p) => [p.level, p.text])).toEqual([
      ['info', 'Movies $400: card 1 has a video of 40.0 MB: phones on mobile data may wait a while for it (WiFi is fine)'],
      ['warn', "Movies $400: card 1 has a video phones can't play: add it as MP4, WebM, MP3, OGG, WAV or M4A, or from a link"],
    ]);
    card.elements = card.elements.filter((e) => e.kind !== 'video');
    setSlideText(card, 'x'.repeat(1001));
    expect(mine(game).map((p) => p.text)).toEqual(['Movies $400: card 1 has more than 1000 characters of words: phones get the first 1000']);
    vi.unstubAllGlobals();
  });

  it('with a buzzer server that takes no files: a card’s file from this computer won’t reach a phone (only then)', () => {
    const { game, clue } = partnerGame();
    game.settings.buzzer = true;
    const card = clue.cards![0];
    setSlideText(card, 'Shrek');
    card.elements.push({ ...newImageEl('pic'), y: 30 });
    game.media.push({ id: 'pic', name: 'ogre.png', mime: 'image/png', size: 1000, kind: 'image' });
    const warned = (filesOff: boolean) =>
      validate(game, { filesOff })
        .filter((p) => p.text.startsWith('Movies $400: card 1'))
        .map((p) => p.text);
    expect(warned(false)).toEqual([]);
    expect(warned(true)).toEqual([
      "Movies $400: card 1 has a picture that's a file on this computer, and this buzzer server isn't taking files: phones get the words and links only (📋 Copy picture)",
    ]);
    // (Never the file's name: the checklist can be on stream.)
    expect(warned(true).join()).not.toContain('ogre');
  });

  it('warns of the same on a 🎭 deal’s parts’ cards and on 🤫 Send a card buttons, going to each', () => {
    vi.stubGlobal('document', { createElement: () => ({ canPlayType: () => 'maybe' }) });
    const game = jeopardyGame();
    game.media.push({ id: 'big', name: 'huge-clip.mp4', mime: 'video/mp4', size: 40 * 1024 * 1024, kind: 'video' });
    const card = (): Slide => ({ background: {}, elements: [newTextEl('A secret'), { ...newVideoEl('big'), y: 10 }] });
    const send = (id: string): Action => ({ id, do: 'card', slide: card() });
    game.deals = [
      {
        id: 'd1',
        name: 'Mafia',
        parts: [
          { id: 'p1', name: 'Boss', count: 1, card: card() },
          { id: 'p2', name: 'Town', count: 'rest', card: textSlide('Fine') },
        ],
      },
    ];
    game.statFields = [{ id: 'i1', name: 'Map', type: 'number', audience: 'sheet', onUse: [send('b1')] }];
    game.wheels = [{ ...newWheel('Prizes'), id: 'w1' }];
    // (Two slices with the same trouble: said once.)
    game.wheels[0].segments[0].actions = [send('b2')];
    game.wheels[0].segments[1].actions = [send('b3')];
    const board = newBoardGameRound('Race');
    board.spaces[1].onLand = [send('b4')];
    game.rounds.push(board);
    const rpg = newRpgRound(game, 'Quest');
    const chest = { ...newImageEl('m0'), name: 'Chest' };
    chest.role = { class: 'interactable', actions: [send('b5')] };
    const world = game.worlds![0];
    world.maps[0].screens[0].slide.elements.push(chest);
    // (A screen's looks have copies of its objects: said once, going to the screen's own.)
    const start = world.maps[0].screens[0];
    start.variants = [newVariant(undefined, start, 'Night'), newVariant(undefined, start, 'Open')];
    game.rounds.push(rpg);
    const big = 'has a video too big to send to phones (40.0 MB; this buzzer server takes files up to 16.0 MB)';
    const too = `${big}: add it from a link instead`;
    // (A player-only file can't add one from a link.)
    const shown = `${big}: the host shows it on stream instead`;
    expect(validate(game, OLD).filter((p) => p.text.includes('too big'))).toEqual([
      {
        text: `Race: a 🤫 card on “${board.spaces[1].name}” ${too}`,
        tab: 2,
        level: 'warn',
        place: { tab: 'round', round: board.id, part: { kind: 'space', space: board.spaces[1].id } },
        player: `Race: a 🤫 card on “${board.spaces[1].name}” ${shown}`,
      },
      {
        text: `Quest: a 🤫 card on “Chest” on “Start” ${too}`,
        tab: 3,
        level: 'warn',
        place: { tab: 'world', world: world.id, map: world.maps[0].id, screen: world.maps[0].screens[0].id, look: undefined, inSlide: true, element: chest.id },
        player: `Quest: a 🤫 card on “Chest” on “Start” ${shown}`,
      },
      {
        text: `Token “Map”: a Spend button’s 🤫 card ${too}`,
        tab: 'stats',
        level: 'warn',
        place: { tab: 'stats', stat: 'i1' },
        player: `Token “Map”: a Spend button’s 🤫 card ${shown}`,
      },
      {
        text: `Wheel “Prizes”: a slice’s 🤫 card ${too}`,
        tab: 'tools',
        level: 'warn',
        place: { tab: 'tools', wheel: 'w1' },
        player: `Wheel “Prizes”: a slice’s 🤫 card ${shown}`,
      },
      {
        text: `Deal “Mafia”: Boss’s card ${too}`,
        tab: 'tools',
        level: 'warn',
        place: { tab: 'tools', deal: 'd1' },
        player: `Deal “Mafia”: Boss’s card ${shown}`,
      },
    ]);
    vi.unstubAllGlobals();
  });

  it('where viewers read the lines (▶ Play in one window), says no tile, secret space or secret object by name (Fix › still goes there)', () => {
    vi.stubGlobal('document', { createElement: () => ({ canPlayType: () => 'maybe' }) });
    const { game, round, clue } = partnerGame();
    delete clue.cards;
    game.media.push({ id: 'big', name: 'huge-clip.mp4', mime: 'video/mp4', size: 40 * 1024 * 1024, kind: 'video' });
    const send = (id: string): Action => ({ id, do: 'card', slide: { background: {}, elements: [{ ...newVideoEl('big'), y: 10 }] } });
    const board = newBoardGameRound('Race');
    board.spaces[1] = { ...board.spaces[1], name: 'Dragon Lair', secret: true, onLand: [send('b1'), { id: 'g', do: 'goto', space: 'gone' }] };
    board.spaces[2].onLand = [send('b2')];
    game.rounds.push(board);
    const rpg = newRpgRound(game, 'Quest');
    const idol = {
      ...newImageEl('m0'),
      name: 'Golden Idol',
      secret: true,
      role: { class: 'interactable' as const, actions: [send('b3'), { id: 's', do: 'shop' as const, shop: 'gone' }] },
    };
    game.worlds![0].maps[0].screens[0].slide.elements.push(idol);
    game.rounds.push(rpg);
    const lines = validate(game, OLD).filter((p) => p.level === 'warn' && /card|points nowhere/.test(p.text));
    const big = 'has a video too big to send to phones (40.0 MB; this buzzer server takes files up to 16.0 MB)';
    expect(lines.map((p) => [p.text, p.quiet?.text])).toEqual([
      [
        'Movies $400 is a Describe it partner clue with no card: the describer has nothing to describe',
        'A tile in Jeopardy! is a Describe it partner clue with no card: the describer has nothing to describe',
      ],
      ['Race: a button on “Dragon Lair” points nowhere', 'Race: a button on a secret space points nowhere'],
      [`Race: a 🤫 card on “Dragon Lair” ${big}: add it from a link instead`, `Race: a 🤫 card on a secret space ${big}: add it from a link instead`],
      // (A space that isn't secret is named, as before.)
      [`Race: a 🤫 card on “${board.spaces[2].name}” ${big}: add it from a link instead`, undefined],
      [
        'Quest: “Golden Idol” on “Start” has a button or setting that points nowhere',
        'Quest: a hidden object on “Start” has a button or setting that points nowhere',
      ],
      [
        `Quest: a 🤫 card on “Golden Idol” on “Start” ${big}: add it from a link instead`,
        `Quest: a 🤫 card on a hidden object on “Start” ${big}: add it from a link instead`,
      ],
    ]);
    // A player-only file's words too.
    expect(lines[2].quiet?.player).toBe(`Race: a 🤫 card on a secret space ${big}: the host shows it on stream instead`);
    // Fix › still goes to the place.
    expect(lines[0].place).toMatchObject({ tab: 'round', round: round.id, part: { kind: 'clue', clue: clue.id } });
    vi.unstubAllGlobals();
  });
});

describe('a board game zone’s 🤫 card buttons (MERGES-3-SPEC §Z.5)', () => {
  it('a card a zone’s button sends gets its line, named with the zone (never secret), going to the zone', () => {
    vi.stubGlobal('document', { createElement: () => ({ canPlayType: () => 'maybe' }) });
    const game = jeopardyGame();
    game.media.push({ id: 'big', name: 'huge-clip.mp4', mime: 'video/mp4', size: 40 * 1024 * 1024, kind: 'video' });
    const board = newBoardGameRound('Race');
    board.zones.push({
      id: 'z',
      name: 'Shadow Realm',
      slide: textSlide(''),
      actions: [{ id: 'c', do: 'card', slide: { background: {}, elements: [{ ...newVideoEl('big'), y: 10 }] } }],
    });
    game.rounds.push(board);
    const big = 'has a video too big to send to phones (40.0 MB; this buzzer server takes files up to 16.0 MB)';
    const line = validate(game, OLD).find((p) => p.text.startsWith('Race: a 🤫 card'));
    expect(line).toMatchObject({
      text: `Race: a 🤫 card on “Shadow Realm” ${big}: add it from a link instead`,
      level: 'warn',
      place: { tab: 'round', round: board.id, part: { kind: 'zone', zone: 'z' } },
    });
    expect(line?.quiet).toBeUndefined();
    vi.unstubAllGlobals();
  });
});

describe('the questions that ❓ Ask a question buttons ask', () => {
  type Ask = Extract<Action, { do: 'question' }>;
  /** A button asking "Capital?" (its answer "Paris"), everyone typing their answer (✍) and `choices` to pick from. */
  const ask = (id: string, choices: string[] = [], more: Partial<Ask> = {}): Ask => ({
    id,
    do: 'question',
    question: textSlide('Capital?'),
    answer: textSlide('Paris'),
    everyone: true,
    choices: choices.map((text, i) => ({ id: `${id}${i}`, text: text.replace('✔', ''), ...(text.startsWith('✔') ? { right: true } : {}) })),
    ...more,
  });
  const card = (id: string, text: string, name?: string): ClueCard => ({ id, ...textSlide(text), to: 'picker', ...(name ? { name } : {}) });
  /** The lines about questions, at `room`'s buzzer server. */
  const mine = (game: Game, room = {}) => validate(game, room).filter((p) => p.text.includes('question') && p.tab !== 0 && p.tab !== 1);
  const EMPTY = 'has an empty choice';
  const ONE = 'has only one choice (add another, or take it off)';
  const SAME = 'has two choices the same';
  const NO_RIGHT = 'has choices but none marked ✔ Right (you judge each answer)';
  const blank = (n = 1) => `: card ${n} is empty: there's nothing on it to send`;

  it('a board space’s and a zone’s choices, each fault once a round, going to the first place with it; a secret space never named', () => {
    const game = jeopardyGame();
    const board = newBoardGameRound('Race');
    board.spaces[1] = { ...board.spaces[1], name: 'Dragon Lair', secret: true, onLand: [ask('a', ['✔Paris', ''])] };
    board.spaces[2] = { ...board.spaces[2], name: 'Quiz', onPass: [ask('b', ['Paris'])], onLand: [ask('c', ['✔Oslo', '', 'oslo'])] };
    board.zones.push({ id: 'z', name: 'Jail', slide: textSlide(''), actions: [ask('d', ['Paris', 'Oslo'])] });
    game.rounds.push(board);
    const space = (i: number) => ({ tab: 'round', round: board.id, part: { kind: 'space', space: board.spaces[i].id } });
    expect(mine(game)).toEqual([
      {
        text: `Race: a question on “Dragon Lair” ${EMPTY}`,
        tab: 2,
        level: 'warn',
        place: space(1),
        quiet: { text: `Race: a question on a secret space ${EMPTY}` },
      },
      { text: `Race: a question on “Quiz” ${ONE}`, tab: 2, level: 'warn', place: space(2) },
      { text: `Race: a question on “Quiz” ${SAME}`, tab: 2, level: 'warn', place: space(2) },
      { text: `Race: a question on “Jail” ${NO_RIGHT}`, tab: 2, level: 'info', place: { tab: 'round', round: board.id, part: { kind: 'zone', zone: 'z' } } },
    ]);
    // ✍ unticked: kept, unused.
    for (const a of [board.spaces[1].onLand![0], board.spaces[2].onPass![0], board.spaces[2].onLand![0], board.zones[0].actions![0]])
      delete (a as Ask).everyone;
    expect(mine(game)).toEqual([]);
  });

  it('four choice lines at most for a board of thirty faulty question spaces', () => {
    const game = jeopardyGame();
    const board = newBoardGameRound('Trivia');
    const first = board.spaces[0];
    board.spaces = Array.from({ length: 30 }, (_, i) => ({
      ...first,
      id: `s${i}`,
      name: `Question ${i + 1}`,
      next: [`s${(i + 1) % 30}`],
      onPass: [],
      onLand: [ask(`a${i}`, ['Paris', '', 'paris']), ask(`b${i}`, ['Oslo'])],
    }));
    game.rounds.push(board);
    expect(mine(game).map((p) => p.text)).toEqual([EMPTY, SAME, NO_RIGHT, ONE].map((f) => `Trivia: a question on “Question 1” ${f}`));
  });

  it('its 🤫 cards: an empty one, more than six, what won’t reach a phone, and their names', () => {
    const game = jeopardyGame();
    game.media.push({ id: 'pic', name: 'ogre.png', mime: 'image/png', size: 1000, kind: 'image' });
    const board = newBoardGameRound('Race');
    const a = ask('a', [], { cards: [card('c1', ''), card('c2', 'Say it'), card('c3', 'Act it')] });
    board.spaces[1] = { ...board.spaces[1], name: 'Dragon Lair', secret: true, onLand: [a] };
    game.rounds.push(board);
    const says = (after: string) => [`Race: a question on “Dragon Lair”${after}`, `Race: a question on a secret space${after}`];
    const lines = (room = {}) => mine(game, room).map((p) => [p.text, p.quiet?.text]);
    expect(lines()).toEqual([says(blank())]);
    // (It goes to the space, as its card has no place of its own: no ⧉.)
    expect(mine(game)[0]).toMatchObject({ level: 'warn', place: { tab: 'round', round: board.id, part: { kind: 'space', space: board.spaces[1].id } } });
    expect(mine(game)[0].sameAsAnswer).toBeUndefined();
    const [c1, c2] = a.cards!;
    setSlideText(c1, 'Sing it');
    c1.elements.push({ ...newImageEl('pic'), y: 30 });
    expect(lines()).toEqual([]);
    expect(lines({ filesOff: true })).toEqual([
      says(
        ": card 1 has a picture that's a file on this computer, and this buzzer server isn't taking files: phones get the words and links only (📋 Copy picture)",
      ),
    ]);
    c1.name = 'Paris tip';
    c2.name = 'Card 3';
    expect(mine(game).map((p) => [p.text, p.level])).toEqual([
      [
        says(
          ': the name of card “Paris tip” repeats what’s on it, the question or the answer, and in one window viewers can read a card’s name in the host panel',
        )[0],
        'info',
      ],
      [says(' has two cards called “Card 3”: in the host panel you can’t tell them apart')[0], 'info'],
    ]);
    a.cards = Array.from({ length: 7 }, (_, i) => card(`n${i}`, `Hint ${i}`));
    expect(lines()).toEqual([says(' has 7 cards: a question holds 6 (＋ 🤫 Card adds no more)')]);
  });

  it('an RPG object’s, once across its screen’s looks; a hidden one never named', () => {
    const game = jeopardyGame();
    const rpg = newRpgRound(game, 'Quest');
    const map = game.worlds![0].maps[0];
    const start = map.screens[0];
    const object = (id: string, name: string, secret = false): Slide['elements'][number] => ({
      ...newImageEl('m0'),
      id,
      name,
      secret,
      role: { class: 'interactable', actions: [ask(`${id}a`, ['✔Paris', ''], { cards: [card(`${id}c`, '')] })] },
    });
    start.slide.elements.push(object('cat', 'Cat'), object('idol', 'Golden Idol', true));
    start.variants = [newVariant(undefined, start, 'Night')];
    expect(start.variants[0].slide.elements.filter((e) => e.role?.actions?.length)).toHaveLength(2);
    game.rounds.push(rpg);
    const at = (element: string) => ({ tab: 'world', world: game.worlds![0].id, map: map.id, screen: start.id, look: undefined, inSlide: true, element });
    const hidden = 'Quest: a question on a hidden object on “Start”';
    expect(mine(game)).toEqual([
      { text: `Quest: a question on “Cat” on “Start” ${EMPTY}`, tab: 2, level: 'warn', place: at('cat') },
      { text: `Quest: a question on “Cat” on “Start”${blank()}`, tab: 2, level: 'warn', place: at('cat') },
      { text: `Quest: a question on “Golden Idol” on “Start” ${EMPTY}`, tab: 2, level: 'warn', place: at('idol'), quiet: { text: `${hidden} ${EMPTY}` } },
      { text: `Quest: a question on “Golden Idol” on “Start”${blank()}`, tab: 2, level: 'warn', place: at('idol'), quiet: { text: hidden + blank() } },
    ]);
  });

  it('a wheel slice’s, a die face’s and a token’s Spend, said once for each; a 🔒 token only “check its settings”', () => {
    const game = jeopardyGame();
    const wheel = { ...newWheel('Chaos'), id: 'w1' };
    for (const s of wheel.segments.slice(0, 2)) s.actions = [ask(s.id, ['Paris'], { cards: [card(`${s.id}c`, '')] })];
    game.wheels = [wheel];
    const dice = { ...newDice('Fate'), id: 'd1' };
    dice.totalOutcomes = [{ id: 'o1', min: 1, max: 1, outcome: { label: 'One', actions: [ask('o', ['✔Paris', '✔paris'])] } }];
    game.dice = [dice];
    const ring: StatField = { id: 'ring', name: 'Cursed ring', type: 'number', audience: 'sheet', onUse: [ask('t', ['✔Paris', 'paris'])] };
    game.statFields = [ring];
    expect(mine(game)).toEqual([
      { text: `Token “Cursed ring”: a Spend button’s question ${SAME}`, tab: 'stats', level: 'warn', place: { tab: 'stats', stat: 'ring' } },
      { text: `Wheel “Chaos”: a slice’s question ${ONE}`, tab: 'tools', level: 'warn', place: { tab: 'tools', wheel: 'w1' } },
      { text: `Wheel “Chaos”: a slice’s question${blank()}`, tab: 'tools', level: 'warn', place: { tab: 'tools', wheel: 'w1' } },
      { text: `Dice “Fate”: a question ${SAME}`, tab: 'tools', level: 'warn', place: { tab: 'tools', dice: 'd1' } },
    ]);
    ring.audience = 'hidden';
    expect(mine(game)[0].quiet).toEqual({ text: '🔒 Token 1: check its settings' });
  });

  it('says nothing of a new ❓ Question space, an empty question or answer, or a Show a slide button', () => {
    const game = jeopardyGame();
    const board = newBoardGameRound('Race');
    board.spaces[0].onLand = SPACE_KINDS.find((k) => k.kind === 'question')!
      .onLand({})
      .map((a) => ({ ...a, id: 'p' }) as Action);
    board.spaces[1].onLand = [ask('a', [], { question: textSlide(''), answer: textSlide('') })];
    board.spaces[2].onLand = [{ id: 's', do: 'popup', slide: textSlide('') }];
    game.rounds.push(board);
    expect(mine(game)).toEqual([]);
  });
});

describe('a Final’s 🤫 cards', () => {
  /** A game whose Final has its question and answer ("Shrek"), and a card "Leader hint" with words on it. */
  function finalGame() {
    const game = jeopardyGame();
    const final = game.rounds[1] as FinalRound;
    setSlideText(final.questionSlide, 'Q?');
    setSlideText(final.answerSlide, 'Shrek');
    const card = addCard(final, 'playing')!;
    setSlideText(card, 'Go big');
    card.name = 'Leader hint';
    return { game, final, card };
  }
  const mine = (game: Game, filesOff = false) => validate(game, { ...OLD, filesOff }).filter((p) => p.tab === 1);
  const at = (final: FinalRound, id: string) => ({ tab: 'round', round: final.id, part: { kind: 'final', side: 'card', slide: id } });

  it('says nothing of one with something on it', () => {
    expect(mine(finalGame().game)).toEqual([]);
  });

  it('warns of an empty one by its name or its place, going to that card', () => {
    const { game, final, card } = finalGame();
    const empty = addCard(final, 'playing')!;
    expect(mine(game)).toEqual([
      { text: "Final Jeopardy!: card 2 is empty: there's nothing on it to send", tab: 1, level: 'warn', place: at(final, empty.id), sameAsAnswer: true },
    ]);
    // (With no answer, nothing to copy.)
    setSlideText(final.answerSlide, '');
    expect(mine(game).find((p) => p.text.includes('card 2 is empty'))?.sameAsAnswer).toBeUndefined();
    setSlideText(final.answerSlide, 'Shrek');
    setSlideText(card, '');
    expect(mine(game).map((p) => p.text)).toEqual([
      "Final Jeopardy!: card “Leader hint” is empty: there's nothing on it to send",
      "Final Jeopardy!: card 2 is empty: there's nothing on it to send",
    ]);
  });

  it('warns of more than six, going to the seventh', () => {
    const { game, final } = finalGame();
    for (let i = 0; i < 5; i++) setSlideText(addCard(final, 'playing')!, `More ${i}`);
    expect(mine(game)).toEqual([]);
    const seventh = { ...final.cards![0], id: 'c7', name: undefined };
    final.cards!.push(seventh);
    expect(mine(game)).toEqual([
      { text: 'Final Jeopardy! has 7 cards: a Final holds 6 (＋ 🤫 Card adds no more)', tab: 1, level: 'warn', place: at(final, 'c7') },
    ]);
  });

  it('warns of what won’t reach a phone, as a tile’s card', () => {
    vi.stubGlobal('document', { createElement: () => ({ canPlayType: () => 'maybe' }) });
    const { game, final, card } = finalGame();
    card.elements.push({ ...newVideoEl('big'), y: 10 }, { ...newImageEl('pic'), y: 20 });
    game.media.push(
      { id: 'big', name: 'zfnqj.mp4', mime: 'video/mp4', size: 40 * 1024 * 1024, kind: 'video' },
      { id: 'pic', name: 'ogre.png', mime: 'image/png', size: 1000, kind: 'image' },
    );
    expect(mine(game)).toEqual([
      {
        text: 'Final Jeopardy!: card “Leader hint” has a video too big to send to phones (40.0 MB; this buzzer server takes files up to 16.0 MB): add it from a link instead',
        tab: 1,
        level: 'warn',
        place: at(final, card.id),
        player:
          'Final Jeopardy!: card “Leader hint” has a video too big to send to phones (40.0 MB; this buzzer server takes files up to 16.0 MB): the host shows it on stream instead',
        // (Viewers read its place, not its name: it may be the answer.)
        quiet: {
          text: 'Final Jeopardy!: card 1 has a video too big to send to phones (40.0 MB; this buzzer server takes files up to 16.0 MB): add it from a link instead',
          player:
            'Final Jeopardy!: card 1 has a video too big to send to phones (40.0 MB; this buzzer server takes files up to 16.0 MB): the host shows it on stream instead',
        },
      },
    ]);
    expect(mine(game, true).map((p) => p.text)).toContain(
      "Final Jeopardy!: card “Leader hint” has a picture that's a file on this computer, and this buzzer server isn't taking files: phones get the words and links only (📋 Copy picture)",
    );
    expect(
      mine(game, true)
        .map((p) => p.text)
        .join(),
    ).not.toMatch(/zfnqj|ogre/);
    vi.unstubAllGlobals();
  });

  it('notes a name that repeats what’s on it, the Final’s question or its answer, and two cards called alike', () => {
    const { game, final, card } = finalGame();
    card.name = 'Shrek hint';
    expect(mine(game)).toEqual([
      {
        text: 'Final Jeopardy!: the name of card “Shrek hint” repeats what’s on it, the question or the answer, and in one window viewers can read a card’s name in the host panel',
        tab: 1,
        level: 'info',
        place: at(final, card.id),
        quiet: { text: 'Final Jeopardy!: check its cards’ names' },
      },
    ]);
    // Its question: in the panel from the wagers on, while the question is still hidden.
    setSlideText(final.questionSlide, 'Bald eagle');
    card.name = 'Bald eagle hint';
    expect(mine(game).map((p) => p.text)).toEqual([
      'Final Jeopardy!: the name of card “Bald eagle hint” repeats what’s on it, the question or the answer, and in one window viewers can read a card’s name in the host panel',
    ]);
    card.name = 'Card 2';
    const second = addCard(final, 'nobody')!;
    setSlideText(second, 'Side bet');
    expect(mine(game)).toEqual([
      {
        text: 'Final Jeopardy! has two cards called “Card 2”: in the host panel you can’t tell them apart',
        tab: 1,
        level: 'info',
        place: at(final, second.id),
        quiet: { text: 'Final Jeopardy! has two cards with the same name' },
      },
    ]);
  });
});

describe('the tiebreaker’s 🤫 cards', () => {
  /** A game with a written tiebreaker ("97") and its card "Leader hint" with words on it. */
  function tiebreakerGame() {
    const game = jeopardyGame();
    const tb: Tiebreaker = { questionSlide: textSlide('Closest to 100?'), answerSlide: textSlide('Ninety-seven') };
    game.tiebreaker = tb;
    const card = addCard(tb, 'playing')!;
    setSlideText(card, 'Go low');
    card.name = 'Leader hint';
    return { game, tb, card };
  }
  const mine = (game: Game, filesOff = false) => validate(game, { ...OLD, filesOff }).filter((p) => p.tab === 'tiebreaker');
  const at = (card: string) => ({ tab: 'tiebreaker', card });

  it('says nothing of one with something on it', () => {
    expect(mine(tiebreakerGame().game)).toEqual([]);
  });

  it('warns of an empty one, going to it, with ⧉ Same as the answer once there’s an answer', () => {
    const { game, tb } = tiebreakerGame();
    const empty = addCard(tb, 'playing')!;
    expect(mine(game)).toEqual([
      { text: "The tiebreaker: card 2 is empty: there's nothing on it to send", tab: 'tiebreaker', level: 'warn', place: at(empty.id), sameAsAnswer: true },
    ]);
    setSlideText(tb.answerSlide, '');
    expect(mine(game).find((p) => p.text.includes('card 2 is empty'))?.sameAsAnswer).toBeUndefined();
  });

  it('warns of more than six, going to the seventh, and of what won’t reach a phone', () => {
    const { game, tb, card } = tiebreakerGame();
    for (let i = 0; i < 5; i++) setSlideText(addCard(tb, 'playing')!, `More ${i}`);
    tb.cards!.push({ ...card, id: 'c7', name: undefined });
    expect(mine(game)).toEqual([
      { text: 'The tiebreaker has 7 cards: it holds 6 (＋ 🤫 Card adds no more)', tab: 'tiebreaker', level: 'warn', place: at('c7') },
    ]);
    tb.cards!.length = 1;
    card.elements.push({ ...newImageEl('pic'), y: 20 });
    game.media.push({ id: 'pic', name: 'ogre.png', mime: 'image/png', size: 1000, kind: 'image' });
    expect(mine(game)).toEqual([]);
    const FILE =
      "has a picture that's a file on this computer, and this buzzer server isn't taking files: phones get the words and links only (📋 Copy picture)";
    expect(mine(game, true).map((p) => [p.text, p.quiet?.text, p.place])).toEqual([
      [`The tiebreaker: card “Leader hint” ${FILE}`, `The tiebreaker: card 1 ${FILE}`, at(card.id)],
    ]);
  });

  it('notes a name that repeats what’s on it, any question slide or the answer, and two cards called alike', () => {
    const { game, tb, card } = tiebreakerGame();
    const gives = (name: string) =>
      `The tiebreaker: the name of card “${name}” repeats what’s on it, the question or the answer, and in one window viewers can read a card’s name in the host panel`;
    addClueSlide(tb, 0);
    setSlideText(questionSlides(tb)[1], 'Bald eagle');
    for (const name of ['Ninety-seven, maybe', 'Bald eagle hint', 'Go low tip']) {
      card.name = name;
      expect(mine(game)).toEqual([
        { text: gives(name), tab: 'tiebreaker', level: 'info', place: at(card.id), quiet: { text: 'The tiebreaker: check its cards’ names' } },
      ]);
    }
    card.name = 'Card 2';
    const second = addCard(tb, 'nobody')!;
    setSlideText(second, 'Side bet');
    expect(mine(game)).toEqual([
      {
        text: 'The tiebreaker has two cards called “Card 2”: in the host panel you can’t tell them apart',
        tab: 'tiebreaker',
        level: 'info',
        place: at(second.id),
        quiet: { text: 'The tiebreaker has two cards with the same name' },
      },
    ]);
  });
});

describe('🤫 Cards (the editor’s tab)', () => {
  const card = (id: string, name: string, ...els: Slide['elements']): SavedCard => ({ id, name, background: {}, elements: els });
  const mine = (game: Game, filesOff = false) => validate(game, { ...OLD, filesOff }).filter((p) => p.tab === 'cards');

  it('warns of an empty card, going to it', () => {
    const game = jeopardyGame();
    game.cards = [card('sc1', 'Tip A', newTextEl(' ')), card('sc2', '', newTextEl('Bring a spoon'))];
    expect(mine(game)).toEqual([
      { text: "🤫 Card “Tip A” is empty: there's nothing on it to send", tab: 'cards', level: 'warn', place: { tab: 'cards', card: 'sc1' } },
    ]);
    // One left blank is named by its place in the list.
    game.cards[1].elements = [];
    expect(mine(game).map((p) => p.text)).toContain("🤫 Card “Untitled card 2” is empty: there's nothing on it to send");
    delete game.cards;
    expect(mine(game)).toEqual([]);
  });

  it('warns of what of one won’t reach a phone: a file too big, a file from this computer with a server that takes none', () => {
    vi.stubGlobal('document', { createElement: () => ({ canPlayType: () => 'maybe' }) });
    const game = jeopardyGame();
    game.media.push(
      { id: 'big', name: 'clip.mp4', mime: 'video/mp4', size: 40 * 1024 * 1024, kind: 'video' },
      { id: 'pic', name: 'ogre.png', mime: 'image/png', size: 1000, kind: 'image' },
    );
    game.cards = [card('sc1', 'Tip A', newTextEl('A secret'), { ...newVideoEl('big'), y: 10 })];
    expect(mine(game)).toEqual([
      {
        text: '🤫 Card “Tip A” has a video too big to send to phones (40.0 MB; this buzzer server takes files up to 16.0 MB): add it from a link instead',
        tab: 'cards',
        level: 'warn',
        place: { tab: 'cards', card: 'sc1' },
        player:
          '🤫 Card “Tip A” has a video too big to send to phones (40.0 MB; this buzzer server takes files up to 16.0 MB): the host shows it on stream instead',
      },
    ]);
    game.cards[0].elements = [newTextEl('A secret'), { ...newImageEl('pic'), y: 10 }];
    expect(mine(game)).toEqual([]);
    expect(mine(game, true).map((p) => p.text)).toEqual([
      "🤫 Card “Tip A” has a picture that's a file on this computer, and this buzzer server isn't taking files: phones get the words and links only (📋 Copy picture)",
    ]);
    // (The same lines on their own, for the checklist.)
    expect(savedCardProblems(game, { ...OLD, filesOff: true })).toEqual(mine(game, true));
    vi.unstubAllGlobals();
  });

  it('a file over 16 MB that the server takes is a note (the editor’s only: the pre-game list keeps warnings); one over its limit, a warning', () => {
    vi.stubGlobal('document', { createElement: () => ({ canPlayType: () => 'maybe' }) });
    const MB = 1024 * 1024;
    const game = jeopardyGame();
    game.media.push(
      { id: 'mid', name: 'zfnqj-mid.mp4', mime: 'video/mp4', size: 17 * MB, kind: 'video' },
      { id: 'big', name: 'zfnqj-big.mp4', mime: 'video/mp4', size: 25 * MB, kind: 'video' },
      { id: 'gif', name: 'zfnqj.gif', mime: 'image/gif', size: 20 * MB, kind: 'image' },
      // (A picture is shrunk before it goes: never a note.)
      { id: 'pic', name: 'zfnqj.png', mime: 'image/png', size: 30 * MB, kind: 'image' },
    );
    game.cards = [
      card(
        'sc1',
        'Tip',
        newTextEl('A secret'),
        { ...newVideoEl('mid'), y: 10 },
        { ...newVideoEl('big'), y: 20 },
        { ...newImageEl('gif'), y: 30 },
        { ...newImageEl('pic'), y: 40 },
      ),
    ];
    const lines = validate(game, { fileBytes: 24 * MB }).filter((p) => p.tab === 'cards');
    expect(lines.map((p) => [p.level, p.text, p.player])).toEqual([
      ['info', '🤫 Card “Tip” has a video of 17.0 MB: phones on mobile data may wait a while for it (WiFi is fine)', undefined],
      [
        'warn',
        '🤫 Card “Tip” has a video too big to send to phones (25.0 MB; this buzzer server takes files up to 24.0 MB): add it from a link instead',
        '🤫 Card “Tip” has a video too big to send to phones (25.0 MB; this buzzer server takes files up to 24.0 MB): the host shows it on stream instead',
      ],
      ['info', '🤫 Card “Tip” has a GIF of 20.0 MB: phones on mobile data may wait a while for it (WiFi is fine)', undefined],
    ]);
    // The pre-game screen keeps the warnings only (gameChecks, in src/play/host/pregame.svelte.ts): the one too big.
    expect(lines.filter((p) => p.level === 'warn').map((p) => p.text)).toEqual([
      '🤫 Card “Tip” has a video too big to send to phones (25.0 MB; this buzzer server takes files up to 24.0 MB): add it from a link instead',
    ]);
    // (Never a file's name: the checklist can be on stream.)
    expect(JSON.stringify(lines)).not.toContain('zfnqj');
    // An older server's 16 MB: both videos and the GIF are too big, nothing is a note.
    expect(
      validate(game, OLD)
        .filter((p) => p.tab === 'cards')
        .map((p) => p.level),
    ).toEqual(['warn', 'warn', 'warn']);
    vi.unstubAllGlobals();
  });

  it('a GIF 🗜 can make a smaller copy of says so, with the file to copy (never named); one with a copy goes by the copy', () => {
    vi.stubGlobal('document', { createElement: () => ({ canPlayType: () => 'maybe' }) });
    const MB = 1024 * 1024;
    const game = jeopardyGame();
    game.media.push(
      { id: 'gif', name: 'zfnqj.gif', mime: 'image/gif', size: 20 * MB, kind: 'image' },
      { id: 'big', name: 'zfnqj-big.gif', mime: 'image/gif', size: 30 * MB, kind: 'image' },
    );
    game.cards = [card('sc1', 'Tip', newTextEl('A secret'), { ...newImageEl('gif'), y: 30 }, { ...newImageEl('big'), y: 40 })];
    const canShrink = (m: { kind: string }) => m.kind === 'image';
    const lines = validate(game, { fileBytes: 24 * MB, canShrink }).filter((p) => p.tab === 'cards');
    expect(lines.map((p) => [p.level, p.text, p.shrink])).toEqual([
      ['info', '🤫 Card “Tip” has a GIF of 20.0 MB: phones on mobile data may wait a while for it (WiFi is fine)', 'gif'],
      [
        'warn',
        '🤫 Card “Tip” has a GIF too big to send to phones (30.0 MB; this buzzer server takes files up to 24.0 MB): make a smaller copy for phones (🗜) or add it from a link',
        'big',
      ],
    ]);
    expect(JSON.stringify(lines.map((p) => [p.text, p.player]))).not.toContain('zfnqj');
    // The pre-game screen (no 🗜 there): as before.
    expect(
      validate(game, { fileBytes: 24 * MB })
        .filter((p) => p.tab === 'cards')
        .map((p) => p.text)[1],
    ).toMatch(/: add it from a link instead$/);
    // A copy of the big one, here: it goes, small enough, so no line; its bytes not here: the GIF itself again.
    game.media.push({ id: 'bigc', name: 'zfnqj-big (phones).webm', mime: 'video/webm', size: 1 * MB, kind: 'video', phoneCopy: { of: 'big' } });
    expect(
      validate(game, { fileBytes: 24 * MB, canShrink })
        .filter((p) => p.tab === 'cards')
        .map((p) => p.shrink),
    ).toEqual(['gif']);
    expect(
      validate(game, { fileBytes: 24 * MB, canShrink, stored: (id) => id !== 'bigc' })
        .filter((p) => p.tab === 'cards')
        .map((p) => p.shrink),
    ).toEqual(['gif', 'big']);
    vi.unstubAllGlobals();
  });

  it('a video phones can’t play that 🗜 can make a copy of says so, with the file to copy; its copy clears the line', () => {
    vi.stubGlobal('document', { createElement: () => ({ canPlayType: () => 'maybe' }) });
    const game = jeopardyGame();
    game.media.push({ id: 'mov', name: 'zfnqj.mov', mime: 'video/quicktime', size: 5000, kind: 'video' });
    game.cards = [card('sc1', 'Tip', newTextEl('A secret'), { ...newVideoEl('mov'), y: 30 })];
    const canShrink = (m: { kind: string }) => m.kind === 'video';
    const said = (room = {}) => validate(game, room).filter((p) => p.tab === 'cards');
    expect(said({ canShrink }).map((p) => [p.level, p.text, p.shrink])).toEqual([
      [
        'warn',
        "🤫 Card “Tip” has a video phones can't play: make a copy they can play (🗜), or add it as MP4, WebM, MP3, OGG, WAV or M4A, or from a link",
        'mov',
      ],
    ]);
    // Where 🗜 can't: as before.
    expect(said().map((p) => [p.text, p.shrink])).toEqual([
      ["🤫 Card “Tip” has a video phones can't play: add it as MP4, WebM, MP3, OGG, WAV or M4A, or from a link", undefined],
    ]);
    game.media.push({ id: 'movc', name: 'zfnqj (phones).webm', mime: 'video/webm', size: 4000, kind: 'video', phoneCopy: { of: 'mov' } });
    expect(said({ canShrink })).toEqual([]);
    vi.unstubAllGlobals();
  });

  it('one phones can’t open that plays here, the same video and sound fitting a type they take: ↻, with the file to repackage', () => {
    vi.stubGlobal('document', { createElement: () => ({ canPlayType: () => 'maybe' }) });
    const game = jeopardyGame();
    game.media.push({ id: 'mkv', name: 'zfnqj.mkv', mime: 'video/x-matroska', size: 5000, kind: 'video' });
    game.cards = [card('sc1', 'Tip', newTextEl('A secret'), { ...newVideoEl('mkv'), y: 30 })];
    const canShrink = (m: { kind: string }) => m.kind === 'video';
    const plays = (): Verdict => ({ is: 'plays', repack: { video: 'keep', audio: 'keep', box: 'webm' } });
    const lines = validate(game, { canShrink, plays }).filter((p) => p.tab === 'cards');
    expect(lines.map((p) => [p.level, p.text, p.shrink, p.convert])).toEqual([
      [
        'warn',
        "🤫 Card “Tip” has a video phones can't open: repackage it as a WebM (↻, nothing lost), or add it as MP4, WebM, MP3, OGG, WAV or M4A, or from a link",
        undefined,
        ['mkv'],
      ],
    ]);
    // Not worked out yet, or nothing to repackage it as: 🗜, as before.
    expect(
      validate(game, { canShrink })
        .filter((p) => p.tab === 'cards')
        .map((p) => [p.shrink, p.convert]),
    ).toEqual([['mkv', undefined]]);
    expect(
      validate(game, { canShrink, plays: () => ({ is: 'plays', repack: null }) })
        .filter((p) => p.tab === 'cards')
        .map((p) => p.shrink),
    ).toEqual(['mkv']);
    // Before the game (no ↻ there): 🗜's words and button, though ↻ could repackage it.
    expect(
      validate(game, { canShrink, plays, repack: false })
        .filter((p) => p.tab === 'cards')
        .map((p) => [p.text, p.shrink, p.convert]),
    ).toEqual([
      [
        "🤫 Card “Tip” has a video phones can't play: make a copy they can play (🗜), or add it as MP4, WebM, MP3, OGG, WAV or M4A, or from a link",
        'mkv',
        undefined,
      ],
    ]);
    vi.unstubAllGlobals();
  });

  it('notes a name that repeats what’s on the card: its words, its phone title or a file’s name (at least 3 letters)', () => {
    const game = jeopardyGame();
    game.media.push({ id: 'pic', name: 'spoon.png', mime: 'image/png', size: 10, kind: 'image' });
    expect(nameGivesAway(game, card('a', 'Spoon run', newTextEl('Spoon')))).toBe(true);
    // Its title on a phone: the largest short line, with other words under it.
    const title = { ...newTextEl('Spoon'), size: 160 };
    const rest = { ...newTextEl('Take it to the kitchen and hide it'), y: 400, size: 60 };
    expect(nameGivesAway(game, card('b', 'Spoon hunt', title, rest))).toBe(true);
    expect(nameGivesAway(game, card('c', 'spoon', newTextEl('Hide it'), { ...newImageEl('pic'), y: 300 }))).toBe(true);
    expect(nameGivesAway(game, card('d', 'Mission 1', newTextEl('Your mission: find the key')))).toBe(false);
    expect(nameGivesAway(game, card('e', 'Go 2', newTextEl('Go')))).toBe(false);
    expect(nameGivesAway(game, card('f', '  ', newTextEl('Spoon')))).toBe(false);
    game.cards = [card('sc1', 'Spoon run', newTextEl('Spoon'))];
    expect(mine(game)).toEqual([
      {
        text: '🤫 Card “Spoon run”: its name repeats what’s on it, and in one window viewers read a card’s name in 🤫 Cards',
        tab: 'cards',
        level: 'info',
        place: { tab: 'cards', card: 'sc1' },
      },
    ]);
  });

  it('notes two cards with one name once, going to the second', () => {
    const game = jeopardyGame();
    game.cards = [card('sc1', 'Tip A', newTextEl('One')), card('sc2', 'tip a ', newTextEl('Two')), card('sc3', 'Tip A', newTextEl('Three'))];
    expect(mine(game)).toEqual([
      {
        text: 'Two 🤫 cards are called “tip a”: in 🤫 Cards you can’t tell them apart',
        tab: 'cards',
        level: 'info',
        place: { tab: 'cards', card: 'sc2' },
      },
    ]);
  });
});

describe('videos and sounds this browser won’t play', () => {
  const ref = (id: string, kind: 'video' | 'audio' = 'video', more: Partial<Game['media'][number]> = {}) => ({
    id,
    name: `${id}.mkv`,
    mime: 'video/x-matroska',
    size: 10,
    kind,
    ...more,
  });
  const playLines = (game: Game, plays?: NonNullable<Parameters<typeof validate>[1]>['plays']) =>
    validate(game, { plays })
      .filter((p) => p.text.includes('browser'))
      .map((p) => [p.level, p.tab, p.text]);

  it('as worked out from what’s inside them: won’t play, plays without its sound, or (not worked out yet) as their type says', () => {
    // (Its type alone says none of these play here.)
    vi.stubGlobal('document', { createElement: () => ({ canPlayType: () => '' }) });
    const game = jeopardyGame();
    game.media.push(ref('a'), ref('b'), ref('c', 'audio'), ref('d'), ref('e'), ref('f'), ref('g'));
    const said: Record<string, Verdict> = {
      a: { is: 'fails', fix: null, why: { kind: 'video', video: 'hevc', cant: 'undecodable' } },
      b: { is: 'silent', fix: { video: 'keep', audio: 'drop', box: 'webm' }, why: { kind: 'video', sound: 'ac3' } },
      c: { is: 'fails', fix: { audio: 'keep', box: 'mp3' }, why: { kind: 'audio', box: 'ts' } },
      d: { is: 'plays', repack: { video: 'keep', audio: 'keep', box: 'webm' } },
      e: { is: 'unknown' },
    };
    expect(playLines(game, (m) => said[m.id])).toEqual([
      // (c can be converted, a can't.)
      ['warn', 'media', '1 video/audio file won’t play in this browser: 🔄 Convert it in 🖼️ Media'],
      ['warn', 'media', '1 video/audio file won’t play in this browser, and it can’t convert it: 🖼️ Media says why'],
      ['warn', 'media', '1 video plays without its sound in this browser (🖼️ Media says why)'],
      // (e: the app can't read it; f and g: not worked out yet.)
      ['warn', 'media', '3 video/audio files this browser may not play: 🖼️ Media says what to do'],
    ]);
    // The one 🔄 can fix is the line's to convert (its button opens 🔄 Convert with it).
    expect(validate(game, { plays: (m) => said[m.id] }).find((p) => p.text.includes('🔄'))?.convert).toEqual(['c']);
    said.f = { ...said.b };
    said.g = { ...said.c };
    expect(playLines(game, (m) => said[m.id])[0]).toEqual(['warn', 'media', '2 video/audio files won’t play in this browser: 🔄 Convert them in 🖼️ Media']);
    expect(playLines(game, (m) => said[m.id])[2]).toEqual(['warn', 'media', '2 videos play without their sound in this browser (🖼️ Media says why)']);
    // With none worked out, as before.
    expect(playLines(game)).toEqual([['warn', 'media', '7 video/audio files this browser may not play: 🖼️ Media says what to do']]);
    vi.unstubAllGlobals();
  });

  it('a file that plays says nothing, whatever its type says; links and 🗜 copies for phones aren’t counted', () => {
    vi.stubGlobal('document', { createElement: () => ({ canPlayType: () => '' }) });
    const game = jeopardyGame();
    game.media.push(ref('a'), ref('link', 'video', { url: 'https://example.com/a.mkv' }), ref('copy', 'video', { phoneCopy: { of: 'a' } }));
    const fails: Verdict = { is: 'fails', fix: null, why: { kind: 'video', video: 'hevc' } };
    expect(playLines(game, (m) => (m.id === 'a' ? { is: 'plays', repack: null } : fails))).toEqual([]);
    vi.unstubAllGlobals();
  });
});

describe('what a game uses phones for (▶ Play’s 📱 card, with phone buzzers off)', () => {
  it('nothing for a plain game', () => {
    const game = jeopardyGame();
    expect(phoneUses(game)).toEqual({ partner: 0, cards: false, deals: false, choices: false });
    expect(phoneUsesLine(phoneUses(game))).toBe('');
  });

  it('partner clues with cards (how many) and multiple choice, with what the host does without phones', () => {
    const game = jeopardyGame();
    const round = game.rounds[0] as BoardRound;
    for (const cl of [round.categories[0].clues[0], round.categories[1].clues[0], round.categories[2].clues[0]]) setClueType(round, cl, 'partner');
    // (A partner clue with no card left: nothing for phones.)
    round.categories[2].clues[0].cards = [];
    const mc = round.categories[3].clues[0];
    mc.everyone = true;
    mc.choices = [
      { id: '1', text: 'Paris' },
      { id: '2', text: 'Oslo' },
    ];
    expect(phoneUses(game)).toEqual({ partner: 2, cards: false, deals: false, choices: true });
    expect(phoneUsesLine(phoneUses(game))).toBe(
      'This game uses phones for 🤝 partner cards (2 clues) and ✍ multiple choice. Without phone buzzers you copy the cards to the players yourself, and they say the letter.',
    );
    // (A 📽️ Just slides tile plays no choices.)
    mc.noAnswer = true;
    expect(phoneUses(game).choices).toBe(false);
  });

  it('a tile’s or a Final’s 🤫 cards and 🎭 deals; multiple choice on its own', () => {
    const game = jeopardyGame();
    const fin = game.rounds.find((r) => r.mode === 'final') as FinalRound;
    addCard(fin, 'playing');
    game.deals = [{ id: 'd', name: 'Spy', parts: [] }] as never;
    expect(phoneUsesLine(phoneUses(game))).toBe(
      'This game uses phones for 🤫 secret cards and 🎭 deals. Without phone buzzers you copy the cards and the parts to the players yourself.',
    );
    expect(phoneUsesLine({ partner: 1, cards: false, deals: false, choices: false })).toBe(
      'This game uses phones for 🤝 partner cards (1 clue). Without phone buzzers you copy the cards to the players yourself.',
    );
    expect(phoneUsesLine({ partner: 0, cards: false, deals: false, choices: true })).toBe(
      'This game uses phones for ✍ multiple choice. Without phone buzzers the choices show on stream and players say the letter.',
    );
  });
});

describe('what a game uses phones for: the tiebreaker and buttons', () => {
  const slide = textSlide('Hint');
  const choices = [
    { id: '1', text: 'Paris' },
    { id: '2', text: 'Oslo' },
  ];
  const ask = (more: Partial<Extract<Action, { do: 'question' }>>): Action => ({
    id: 'q',
    do: 'question',
    question: textSlide('Capital?'),
    answer: textSlide('Paris'),
    ...more,
  });
  const uses = (game: Game) => {
    const { cards, choices } = phoneUses(game);
    return { cards, choices };
  };

  it('the tiebreaker’s 🤫 cards, and its choices while ✍ is ticked', () => {
    const game = jeopardyGame();
    const tb: Tiebreaker = { questionSlide: textSlide('Q?'), answerSlide: textSlide('A'), choices };
    game.tiebreaker = tb;
    expect(uses(game)).toEqual({ cards: false, choices: false });
    tb.everyone = true;
    expect(uses(game)).toEqual({ cards: false, choices: true });
    tb.choices = [choices[0]];
    addCard(tb, 'playing');
    expect(uses(game)).toEqual({ cards: true, choices: false });
  });

  /** Each place a button can be: puts `a` there. */
  const PLACES: Record<string, (game: Game, a: Action) => void> = {
    'a board space': (game, a) => {
      const board = newBoardGameRound('Race');
      board.spaces[1].onLand = [a];
      game.rounds.push(board);
    },
    'a zone': (game, a) => {
      const board = newBoardGameRound('Race');
      board.zones.push({ id: 'z', name: 'Jail', slide: textSlide(''), actions: [a] });
      game.rounds.push(board);
    },
    'an RPG object': (game, a) => {
      game.rounds.push(newRpgRound(game, 'Quest'));
      game.worlds![0].maps[0].screens[0].slide.elements.push({ ...newImageEl('m0'), role: { class: 'interactable', actions: [a] } });
    },
    'a wheel slice': (game, a) => {
      const wheel = newWheel('Chaos');
      wheel.segments[0].actions = [a];
      game.wheels = [wheel];
    },
    'a token’s Spend': (game, a) => {
      game.statFields = [{ id: 't', name: 'Map', type: 'number', audience: 'sheet', onUse: [a] }];
    },
  };
  it.each(Object.keys(PLACES))('a button’s on %s: a question’s cards and ✍ choices, and a card it sends', (where) => {
    const on = (a: Action) => {
      const game = jeopardyGame();
      PLACES[where](game, a);
      return uses(game);
    };
    expect(on(ask({ choices }))).toEqual({ cards: false, choices: false });
    expect(on(ask({ choices, everyone: true }))).toEqual({ cards: false, choices: true });
    expect(on(ask({ everyone: true, cards: [{ id: 'c', to: 'picker', ...slide }] }))).toEqual({ cards: true, choices: false });
    expect(on({ id: 'c', do: 'card', slide })).toEqual({ cards: true, choices: false });
    expect(on({ id: 'p', do: 'popup', slide })).toEqual({ cards: false, choices: false });
  });
});

describe('cards and deals copied by hand (▶ Play’s ✅ Before you start says so)', () => {
  it('partner clues and deals, without phone buzzers: a note each, marked as copied by hand', () => {
    const game = jeopardyGame();
    const round = game.rounds[0] as BoardRound;
    setClueType(round, round.categories[0].clues[0], 'partner');
    setClueType(round, round.categories[1].clues[0], 'partner');
    game.deals = [dealFromTemplate(DEAL_TEMPLATES[0], 'Secret roles')];
    expect(byHand(game)).toEqual({ partner: 2, deals: true });
    expect(validate(game).filter((p) => p.byHand)).toEqual([
      { text: 'Partner clues: without phone buzzers you copy the cards to the players yourself', tab: 'play', level: 'info', byHand: 'partner' },
      { text: 'Deals: without phone buzzers you copy each player’s part to them yourself', tab: 'play', level: 'info', byHand: 'deals' },
    ]);
    // With phone buzzers: the phones get them.
    game.settings.buzzer = true;
    expect(validate(game).filter((p) => p.byHand)).toEqual([]);
  });

  it('nothing for a game with neither', () => {
    const game = jeopardyGame();
    expect(byHand(game)).toEqual({ partner: 0, deals: false });
    expect(validate(game).filter((p) => p.byHand)).toEqual([]);
  });
});

describe('Misses cost nothing, with things that can still lower a score', () => {
  const line = (game: ReturnType<typeof jeopardyGame>) => validate(game).find((p) => p.text.startsWith('Misses cost nothing'));
  function withWheel(...effects: ScoreAction[]) {
    const game = jeopardyGame();
    const wheel = newWheel('Chaos');
    effects.forEach((e, i) => (wheel.segments[i].actions = [scoreCardAction(e)]));
    game.wheels = [wheel];
    return game;
  }

  it('warns for a steal slice, a −1× roll, a negative score button; counts only, naming nothing', async () => {
    const game = withWheel({ kind: 'steal', amount: 300 }, { kind: 'addRollTimes', multiplier: -1 });
    expect(line(game)).toBeUndefined();
    game.settings.missesFree = true;
    expect(line(game)).toEqual({
      text: 'Misses cost nothing, but some things can still lower a score: 2 wheel slices or dice faces',
      tab: 'tools',
      level: 'warn',
    });
    const { newDice } = await import('./tools');
    const dice = newDice('Fate');
    dice.totalOutcomes = [{ id: 't1', min: 1, max: 6, outcome: { label: 'Ouch', actions: [{ id: 'a1', do: 'score', amount: -100 }] } }];
    game.dice = [dice];
    // (A face's own Score button counts with its face, once.)
    expect(line(game)?.text).toBe('Misses cost nothing, but some things can still lower a score: 3 wheel slices or dice faces');
    game.statFields = [{ id: 'tk', name: 'Ticket', type: 'number', audience: 'sheet', onUse: [{ id: 'u1', do: 'score', amount: -50, who: 'ask' }] }];
    expect(line(game)?.text).toBe('Misses cost nothing, but some things can still lower a score: 3 wheel slices or dice faces, 1 button');
  });

  it('a slice with two lowering score cards counts once, and nothing as a button', () => {
    const game = withWheel();
    game.wheels[0].segments[0].actions = [
      { id: 'c1', do: 'score', amount: 0, card: true, effect: { kind: 'steal', amount: 100 } },
      { id: 'c2', do: 'score', amount: -100, card: true },
    ];
    game.settings.missesFree = true;
    expect(line(game)?.text).toBe('Misses cost nothing, but some things can still lower a score: 1 wheel slice or die face');
  });

  it('no warning for points that only go up (Double!, +$200); halving, Bankrupt, a swap and a minus warn', () => {
    const game = withWheel({ kind: 'multiplyScore', factor: 2 }, { kind: 'addPoints', amount: 200 }, { kind: 'addRollTimes', multiplier: 1 });
    game.settings.missesFree = true;
    expect(line(game)).toBeUndefined();
    const halve = withWheel(
      { kind: 'multiplyScore', factor: 0.5 },
      { kind: 'setScore', amount: 0 },
      { kind: 'swapScores' },
      { kind: 'addPoints', amount: -50 },
    );
    halve.settings.missesFree = true;
    expect(line(halve)?.text).toBe('Misses cost nothing, but some things can still lower a score: 4 wheel slices or dice faces');
  });

  it('a round whose own rule says misses cost nothing warns too', () => {
    const game = withWheel({ kind: 'swapScores' });
    (game.rounds[0] as BoardRound).missesFree = true;
    expect(line(game)?.text).toBe('Misses cost nothing, but some things can still lower a score: 1 wheel slice or die face');
  });
});

describe('a round’s headline token', () => {
  function headed(headline: string) {
    const game = jeopardyGame();
    game.statFields = [
      { id: 'pts', name: 'Points', type: 'number', audience: 'sheet' },
      { id: 'doom', name: 'Doom', type: 'number', audience: 'hidden' },
      { id: 'pot', name: 'Pot', type: 'number', audience: 'sheet', owner: 'game' },
    ];
    (game.rounds[0] as BoardRound).headline = headline;
    return validate(game).filter((p) => p.text.includes('headline'));
  }

  it('a token viewers see is fine', () => {
    expect(headed('pts')).toEqual([]);
  });

  it('warns when it names one that’s gone, host only (never by name: it’s on stream in one window) or the game’s', () => {
    expect(headed('gone').map((p) => [p.text, p.level])).toEqual([['Jeopardy!: its headline token is gone, so the plates show the score', 'warn']]);
    expect(headed('doom')[0].text).toBe('Jeopardy!: its headline token is host only, so the plates show the score');
    expect(headed('pot')[0].text).toBe('Jeopardy!: its headline “Pot” isn’t each player’s own number, so the plates show the score');
  });
});

describe('a round’s own plates list (platesProblems)', () => {
  function listed(plates: 'none' | string[]) {
    const game = jeopardyGame();
    game.statFields = [
      { id: 'pts', name: 'Points', type: 'number', audience: 'sheet' },
      { id: 'doom', name: 'Doom', type: 'number', audience: 'hidden' },
      { id: 'ring', name: 'Ring', type: 'number', audience: 'holder' },
      { id: 'pot', name: 'Pot', type: 'number', audience: 'sheet', owner: 'game' },
    ];
    (game.rounds[0] as BoardRound).plates = plates;
    return validate(game).filter((p) => p.text.includes('its plates'));
  }

  it('fine when it names only what viewers see, or says nothing but the score, or none', () => {
    expect(listed(['pts', 'pot'])).toEqual([]);
    expect(listed('none')).toEqual([]);
    expect(listed([])).toEqual([]);
  });

  it('counts the ones gone or 🔒, never naming them (on stream in one window)', () => {
    expect(listed(['pts', 'gone']).map((p) => [p.text, p.level, p.tab])).toEqual([
      ['Jeopardy!: its plates name a token that is gone or 🔒, left out', 'warn', 0],
    ]);
    const [p] = listed(['doom', 'ring', 'gone', 'pts']);
    expect(p.text).toBe('Jeopardy!: its plates name 3 tokens that are gone or 🔒, left out');
    expect(p.text).not.toMatch(/Doom|Ring/);
  });
});

describe('how many Daily Doubles and 🤝 partner clues a board has, wants and has room for', () => {
  const dds = (r: BoardRound) => [dailyDoublesShort(r), dailyDoublesMost(r), dailyDoublesOver(r), dailyDoublesLine(r)];
  const partners = (r: BoardRound) => [partnerTilesShort(r), partnerTilesMost(r), partnerTilesOver(r), partnersLine(r)];

  it.each<[BoardName, unknown[], unknown[]]>([
    [
      'empty tiles',
      [{ want: 2, placed: 0 }, 4, null, '0 on the board · Start places 2 at random'],
      [{ want: 3, placed: 0, most: 13 }, 13, null, '0 on the board · Start places 3 at random'],
    ],
    [
      '✍ tiles',
      // (A category of ✍ tiles only is counted as room for a Daily Double, though none lands on one.)
      [{ want: 5, placed: 0 }, 5, null, '0 on the board · Start places 5 at random'],
      [{ want: 2, placed: 0, most: 13 }, 13, null, '0 on the board · Start places 2 at random'],
    ],
    [
      'hand-placed',
      [{ want: 4, placed: 2 }, 5, null, '2 on the board · Start places 2 at random'],
      [{ want: 5, placed: 2, most: 11 }, 11, null, '2 on the board · Start places 3 at random'],
    ],
    [
      'wager tiles',
      // (No room on a 💰 tile for either: three categories have a tile for a Daily Double, and five tiles are left.)
      [{ want: 3, placed: 0 }, 3, null, '0 on the board · Start places 3 at random (one a category, 3 at most)'],
      [{ want: 5, placed: 0, most: 5 }, 5, null, '0 on the board · Start places 5 at random (on written tiles, 5 at most)'],
    ],
    [
      'Just slides tiles',
      // (No room on a 📽️ tile for either, though its kept answer is written.)
      [{ want: 3, placed: 0 }, 3, null, '0 on the board · Start places 3 at random (one a category, 3 at most)'],
      [{ want: 5, placed: 0, most: 5 }, 5, null, '0 on the board · Start places 5 at random (on written tiles, 5 at most)'],
    ],
    [
      'fewer spots than the count',
      [{ want: 2, placed: 0 }, 2, null, '0 on the board · Start places 2 at random (one a category, 2 at most)'],
      [{ want: 2, placed: 0, most: 2 }, 2, null, '0 on the board · Start places 2 at random (on written tiles, 2 at most)'],
    ],
  ])('%s', (name, dd, pt) => {
    const r = BOARDS[name]();
    expect(dds(r)).toEqual(dd);
    expect(partners(r)).toEqual(pt);
  });

  it('a board of 📽️ Just slides tiles alone has room for neither', () => {
    const r = boardOf(['SS', 'Ss'], { dailyDoubleCount: 1, partnerCount: 2 });
    expect([dailyDoublesMost(r), partnerTilesMost(r), dailyDoublesShort(r)]).toEqual([0, 0, null]);
    expect(partnerTilesShort(r)).toEqual({ want: 0, placed: 0, most: 0 });
  });

  it('a box left out asks for 1 Daily Double and no partner clue; a board past its box says so, but for a 🤝 box of 0', () => {
    const r = BOARDS['hand-placed']();
    delete r.dailyDoubleCount;
    delete r.partnerCount;
    expect(dds(r)).toEqual([null, 5, { want: 1, placed: 2 }, '2 on the board · all placed']);
    expect(partners(r)).toEqual([null, 11, null, '2 on the board']);
    Object.assign(r, { dailyDoubleCount: 0, partnerCount: 0 });
    expect(dds(r)).toEqual([null, 5, { want: 0, placed: 2 }, '2 on the board']);
    expect(partners(r)).toEqual([null, 11, null, '2 on the board']);
    Object.assign(r, { dailyDoubleCount: 2, partnerCount: 1 });
    expect(dds(r)).toEqual([null, 5, null, '2 on the board · all placed']);
    expect(partners(r)).toEqual([null, 11, { want: 1, placed: 2 }, '2 on the board · all placed']);
  });
});

describe('a tile’s value hidden in play', () => {
  it('is never in a line where viewers read it: a tile with something wrong is “A tile in” its round there', () => {
    const { game, round, clue } = wagerShow();
    game.settings.buzzer = true;
    for (const c of round.categories) for (const cl of c.clues) Object.assign(cl, { value: 777, hideValue: true });
    const [first, second, third] = round.categories[1].clues;
    // (A wager tile's choices, a partner clue with no card, an empty card, a missing picture, a reward that points nowhere.)
    Object.assign(clue, {
      everyone: true,
      choices: [
        { id: '1', text: 'Paris' },
        { id: '2', text: '' },
      ],
    });
    setClueType(round, first, 'partner');
    first.cards = [];
    addCard(second);
    third.questionSlide.elements.push(newImageEl('m_gone', 100, 100));
    third.onRight = [{ id: 'r', do: 'stat', field: 'gone', op: 'add', amount: 1 }];
    // (And a file the game lists, with nothing stored for it.)
    game.media.push({ id: 'm_lost', name: 'lost.png', kind: 'image', mime: 'image/png', size: 1 });
    third.questionSlide.elements.push(newImageEl('m_lost', 100, 100));
    const lines = validate(game);
    expect(lines.filter((p) => `${p.text}${p.player}`.includes('777')).length).toBeGreaterThanOrEqual(4);
    for (const p of lines) for (const said of [p.quiet?.text ?? p.text, p.quiet?.player ?? p.quiet?.text ?? p.text]) expect(said).not.toContain('777');
  });
});
