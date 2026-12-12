// 💠 Prize in a tile's editor (docs/JUST-SLIDES-SPEC.md, area G): which slides offer it, what its section says, what an item
// that gives a token wears, and how a token is made from a picture. Drawn on the server, as no page is needed to read them.
// (Pressed in the page: tests/e2e/prizes.mjs.)
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ClueEditor from './ClueEditor.svelte';
import FinalEditor from './FinalEditor.svelte';
import SlidesEditor from './SlidesEditor.svelte';
import { lostPrize, makeToken, prizeBadge } from './prizetoken';
import QuestionBody from './question/QuestionBody.svelte';
import Inspector from './slide/Inspector.svelte';
import { app } from '../lib/app.svelte';
import {
  newFinalRound,
  newGame,
  newImageEl,
  newRound,
  newShapeEl,
  newSlidesRound,
  newTextEl,
  textSlide,
  type BoardRound,
  type Clue,
  type ClueCard,
  type FinalRound,
  type SlideElement,
  type StatField,
} from '../lib/model';
import { tokenDraft } from '../lib/newtoken';
import SlideView from '../lib/slide/SlideView.svelte';
import TokenBox from '../lib/TokenBox.svelte';
import { newStatField } from '../lib/toolset';

const mounted = vi.hoisted(() => ({ slide: {} as Record<string, unknown> }));
vi.mock('./slide/SlideEditor.svelte', async (orig) => ({
  ...(await orig<typeof import('./slide/SlideEditor.svelte')>()),
  default: (_: unknown, props: Record<string, unknown>) => void (mounted.slide = props),
}));

const was = app.game;
const tix = (): StatField => ({ ...newStatField('Tickets'), id: 'tix', symbol: '🎟' });
const mario = (): StatField => ({ ...newStatField('Mario'), id: 'mario', unique: true });
// (The Inspector stops a ▶ Try it as it goes, with a page's own function.)
beforeEach(() => void vi.stubGlobal('cancelAnimationFrame', () => {}));
afterEach(() => void vi.unstubAllGlobals());
beforeEach(() => {
  app.game = newGame();
  app.game.rounds = [newRound('Round 1', 1, [200, 400]), newFinalRound()];
});
afterEach(() => {
  app.game = was;
  app.toast = '';
});

/** What a drawing says: its words, tags out. */
const words = (html: string) =>
  html
    .replace(/<!--.*?-->/gs, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');

describe('which slides offer 💠 Prize', () => {
  /** Whether the slide editor of the round's first tile, made this, offers it. */
  const offered = (more: Partial<Clue> = {}) => {
    const round = app.game.rounds[0] as BoardRound;
    Object.assign(round.categories[0].clues[0], more);
    void render(ClueEditor, { props: { round, pos: { cat: 0, row: 0 }, onclose: () => {} } }).body;
    return mounted.slide.gives;
  };

  it('a tile’s question slide, whatever its Type, but not an Everyone wagers tile’s; a Final’s and a Slides round’s (HOST-UX-SPEC 2.4)', () => {
    expect(offered()).toBe(true);
    // (Only a tile's slide points to 🎁 in the tile's head.)
    expect(mounted.slide.rewardhint).toBe(true);
    expect(offered({ noAnswer: true })).toBe(true);
    expect(offered({ noAnswer: undefined, type: 'dailyDouble' })).toBe(true);
    expect(offered({ type: 'standard', wager: true })).toBe(false);
    mounted.slide = {};
    void render(FinalEditor, { props: { round: app.game.rounds[1] as FinalRound } }).body;
    expect([mounted.slide.coverable, mounted.slide.gives, mounted.slide.rewardhint]).toEqual([true, true, false]);
    mounted.slide = {};
    void render(SlidesEditor, { props: { round: newSlidesRound() } }).body;
    expect([mounted.slide.coverable, mounted.slide.gives, typeof mounted.slide.tools, mounted.slide.rewardhint]).toEqual([true, true, 'function', undefined]);
  });

  it('a tile’s answer slide too (HOST-UX-SPEC 2.4), never its cards; every slide of a 📽️ Just slides tile', () => {
    const clue = (app.game.rounds[0] as BoardRound).categories[0].clues[0];
    clue.cards = [{ ...textSlide(), id: 'card', to: 'picker' } as ClueCard];
    clue.extraSlides = [{ ...textSlide(), id: 'x1' }];
    const at = (more: { side?: 'q' | 'a'; onCard?: boolean; qi?: number; plain?: boolean }) => {
      void render(QuestionBody, {
        props: {
          holder: clue,
          clue,
          name: 'Memes $200',
          place: () => ({ tab: 'title' }) as const,
          quick: { kind: 'clue', qplaceholder: '', notes: clue },
          click: { q: '', a: '' },
          goes: { list: ['picker'], label: () => '', title: '', who: '' },
          full: '',
          layout: 'tile',
          gives: true,
          ...more,
        },
      }).body;
      return mounted.slide.gives;
    };
    expect([at({}), at({ qi: 1 }), at({ side: 'a' }), at({ onCard: true })]).toEqual([true, true, true, false]);
    expect([at({ plain: true, qi: 1 }), at({ plain: true, side: 'a' })]).toEqual([true, true]);
  });
});

describe('the 💠 Prize section', () => {
  const section = (el: SlideElement, gives = true, rewardhint = true) => {
    const { body } = render(Inspector, {
      props: { el, game: app.game, gives, rewardhint, coverable: true, onorder: () => {}, onreplace: () => {}, onuploadfont: () => {} },
    });
    return /<section data-prize-settings.*?<\/section>/s.exec(body)?.[0] ?? '';
  };
  const options = (html: string) => [...html.matchAll(/<option[^>]*>(.*?)<\/option>/gs)].map((m) => words(m[1]).trim());
  const picture = (more: Partial<SlideElement> = {}) => ({ ...newImageEl('m1'), ...more }) as SlideElement;

  it('is a picture’s and a text box’s, where the slide offers it, under its own name', () => {
    app.game.statFields = [mario(), tix(), newStatField('Mood', 'text'), { ...newStatField('Pot'), owner: 'game' }];
    const html = section(picture());
    expect(html).toMatch(/<h4[^>]*>💠 Prize<\/h4>/);
    expect(html).not.toContain('Gives');
    expect(options(html)).toEqual(['Not a prize', 'Mario', '🎟 Tickets', '💠 Make this a token…']);
    // (A text box can be made a token too: HOST-UX-SPEC 2.3.)
    expect(options(section(newTextEl('Hi')))).toEqual(['Not a prize', 'Mario', '🎟 Tickets', '💠 Make this a token…']);
    expect(section(newShapeEl('rect'))).toBe('');
    expect(section(picture(), false)).toBe('');
  });

  it('How many for a token players can have several of; what play does; and what 🎁 is for instead', () => {
    app.game.statFields = [mario(), tix()];
    const many = section(picture({ gives: { token: 'tix', qty: 3 } }));
    expect(many).toMatch(/How many.*value="3"/s);
    expect(words(many)).toContain('In play you hand it out yourself: the host panel gets a Give button for it once viewers can see it.');
    expect(words(many)).toContain('For tokens that come with a ✔ Right, use 🎁 in the tile’s head.');
    // (Not on a slide that has no tile: a Slides round's, a Final's, a zone's screen.)
    expect(words(section(picture({ gives: { token: 'tix', qty: 3 } }), true, false))).not.toContain('🎁 in the tile’s head');
    expect(many).not.toContain('These words are yours');
    const one = section({ ...newTextEl('Mario!'), gives: { token: 'mario' } });
    expect(one).not.toContain('How many');
    expect(one).toContain('These words are yours: they don’t change if the token is renamed.');
    expect(words(section(picture()))).not.toContain('In play you hand it out');
  });

  it('a link that gives nothing says why, as a pile’s does', () => {
    const mood = newStatField('Mood', 'text');
    const pot: StatField = { ...newStatField('Pot'), owner: 'game' };
    app.game.statFields = [mood, pot];
    const lost = (token: string) => options(section(picture({ gives: { token } })))[1];
    expect([lost('gone'), lost(mood.id), lost(pot.id)]).toEqual([
      '⚠ Deleted token — pick another',
      '⚠ Not a token — pick another',
      '⚠ Not a player’s token — pick another',
    ]);
    app.game.statFields = [mario()];
    expect(lostPrize(app.game, 'mario')).toBeNull();
  });

  it('a game with no tokens: a picture or a text box makes one there, with no word of 💠 Tokens & stats', () => {
    expect(options(section(newTextEl('Hi')))).toEqual(['Not a prize', '💠 Make this a token…']);
    expect(options(section(picture()))).toEqual(['Not a prize', '💠 Make this a token…']);
    expect(words(section(newTextEl('Hi')))).not.toContain('Add a token');
    expect(words(section(picture()))).not.toContain('Add a token');
  });

  it('the tile’s 🎁 button says where this is; a wager tile’s, which has none, doesn’t', () => {
    app.game.statFields = [mario()];
    const round = app.game.rounds[0] as BoardRound;
    const window = () => render(ClueEditor, { props: { round, pos: { cat: 0, row: 0 }, onclose: () => {} } }).body;
    const said = 'A picture you hand out yourself in play is a 💠 Prize, in that picture’s settings.';
    expect(window()).toContain(`else its row’s. ${said}"`);
    round.categories[0].clues[0].wager = true;
    expect(window()).not.toContain(said);
  });
});

describe('a new token from a picture', () => {
  const draw = (draft = tokenDraft({ kind: 'image', media: 'm1' })) =>
    render(TokenBox, { props: { draft, game: app.game, onmake: () => {}, oncancel: () => {} } }).body;

  it('its name box starts empty, with its button greyed, and says its look and ticks', () => {
    const html = draw();
    expect(html).toContain('💠 New token');
    expect(html).toContain('Name');
    expect(/<input[^>]*placeholder="Its name"[^>]*>/.exec(html)?.[0]).not.toMatch(/value="[^"]/);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>＋ Make token/);
    expect(html).not.toMatch(/<button[^>]*disabled[^>]*>Cancel/);
    expect(html).toContain('Look: this picture');
    // (Made from a thing: one of a kind and on the plates; 🔒 Host only off.)
    expect(html).toMatch(/<input type="checkbox" checked[^>]*> One of a kind/);
    expect(html).toMatch(/<input type="checkbox" checked[^>]*> On the\s+plates/);
    expect(html).toMatch(/<input type="checkbox"(?![^>]*checked)[^>]*\/> 🔒\s+Host only/);
  });

  it('a bare name has an emoji box and starts as a count; one window has no 🔒 tick', () => {
    const bare = render(TokenBox, { props: { draft: tokenDraft(), game: app.game, oneWindow: true, onmake: () => {}, oncancel: () => {} } }).body;
    expect(bare).toMatch(/Emoji<input[^>]*placeholder="🍄"/);
    expect(bare).toMatch(/<input type="checkbox"(?![^>]*checked)[^>]*> One of a kind/);
    expect(bare).not.toMatch(/\/> 🔒\s+Host only/);
    expect(bare).toContain('🔒 Host only: from its menu afterwards (what you type here is on stream)');
  });

  it('a name the game has says so, and its button uses it', () => {
    app.game.statFields = [mario()];
    const html = draw({ ...tokenDraft({ kind: 'text', text: 'mario' }) });
    expect(html).toContain('“Mario” is a token already: this uses it');
    expect(html).toMatch(/<button[^>]*>Use Mario/);
  });

  it('a name this game has gives that token, and says so; one with no picture takes this one (HOST-UX-SPEC 1.8)', () => {
    const pic = (name: string) => ({ ...tokenDraft({ kind: 'image', media: 'm1' }), name });
    app.game.statFields = [{ ...mario(), icon: 'm0' }];
    const got: string[] = [];
    makeToken(pic(' mario '), 'Added token “mario” from a picture', (f) => got.push(f.id));
    expect([got, app.game.statFields.length, app.game.statFields[0].icon]).toEqual([['mario'], 1, 'm0']);
    expect(app.toast).toBe('“Mario” is a token already: this picture gives it now');
    // (A Mario with no picture: this picture is his now, in the same step.)
    app.game.statFields = [mario()];
    makeToken(pic('MARIO'), 'Added token “MARIO” from a picture', (f) => got.push(f.id));
    expect([got, app.game.statFields.length, app.game.statFields[0].icon]).toEqual([['mario', 'mario'], 1, 'm1']);
    expect(app.toast).toBe('“Mario” is a token already: this picture gives it now, and is its picture');
    // (A bare name, no picture: none set.)
    app.game.statFields = [mario()];
    makeToken({ ...tokenDraft(), name: 'Mario' }, 'Added token “Mario” and its prize on this slide', (f) => got.push(f.id));
    expect([app.game.statFields[0].icon, app.toast]).toEqual([undefined, '“Mario” is a token already: this gives it now']);
    app.toast = '';
    makeToken(pic('Peach'), 'Added token “Peach” from a picture', (f) => got.push(f.name));
    expect(got.at(-1)).toBe('Peach');
    expect(app.game.statFields.at(-1)).toMatchObject({ name: 'Peach', icon: 'm1', unique: true, onPlates: true, audience: 'sheet' });
    expect(app.toast).toBe('');
  });
});

describe('the badge of an item that gives', () => {
  it('names the token and how many, or ⚠ when it gives nothing', () => {
    app.game.statFields = [mario(), { ...tix(), audience: 'hidden' }, newStatField('Mood', 'text')];
    const badge = (token: string, qty?: number) => prizeBadge(app.game, { ...newImageEl('m1'), gives: { token, qty } });
    expect([badge('mario', 4), badge('tix', 3), badge('tix')]).toEqual(['💠 Mario', '💠 3 🎟 Tickets', '💠 1 🎟 Tickets']);
    expect([badge('gone'), badge(app.game.statFields[2].id)]).toEqual(['💠 ⚠', '💠 ⚠']);
    expect(prizeBadge(app.game, newImageEl('m1'))).toBeUndefined();
    expect(prizeBadge(app.game, { ...newShapeEl('rect'), gives: { token: 'mario' } })).toBeUndefined();
  });

  it('is drawn in the editor only, beside 🙈 on a covered one, and never in play', () => {
    const slide = { background: {}, elements: [{ ...newTextEl('Hi'), cover: { look: 'card' as const } }, newTextEl('There')] };
    const draw = (mode: 'edit' | 'play', role: 'single' | 'mirror' = 'single') =>
      render(SlideView, { props: { slide, mode, role, givesLabel: () => '💠 Mario' } }).body;
    expect(words(draw('edit'))).toMatch(/🙈 1 💠 Mario .*💠 Mario/);
    expect(draw('play')).not.toContain('Mario');
    expect(draw('play', 'mirror')).not.toContain('Mario');
  });
});
