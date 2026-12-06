import { afterEach, describe, expect, it, vi } from 'vitest';
import { itemsFor, nav, placeElement, placeKey, resolve, take, type Place } from './nav.svelte';
import { newTextEl, type BoardRound, type FinalRound, type Game } from './model';
import { jeopardyGame } from './testgame';
import { newRpgRound, newScreen, newVariant } from './rpg';
import { newWheel } from './tools';
import { newBoardGameRound } from './boardgame';

function sample(): Game {
  const g = jeopardyGame();
  g.rounds.push(newRpgRound(g));
  const screens = g.worlds![0].maps[0].screens;
  screens.push(newScreen(1, 0, 'Town'));
  screens[1].slide.elements.push(newTextEl('Welcome'));
  screens[1].variants = [newVariant(undefined, screens[1], 'On fire')];
  g.wheels.push(newWheel('Punishments'));
  return g;
}

const board = (g: Game) => g.rounds[0] as BoardRound;

describe('places', () => {
  it('names what flashes there', () => {
    expect(placeKey({ tab: 'title' })).toBe('title');
    expect(placeKey({ tab: 'sounds' })).toBeNull();
    // (One sound's row, one of the theme's pictures: 🖼️ Media's "used 3× ▾" flashes them.)
    expect(placeKey({ tab: 'sounds', cue: 'buzz' })).toBe('sound:buzz');
    expect(placeKey({ tab: 'theme', field: 'banner' })).toBe('theme:banner');
    expect(placeKey({ tab: 'tools', dice: 'd1' })).toBe('dice:d1');
    expect(placeKey({ tab: 'stats', shop: 's1' })).toBe('shop:s1');
    expect(placeKey({ tab: 'media', media: 'm1' })).toBe('media:m1');
    expect(placeKey({ tab: 'round', round: 'r1' })).toBe('round:r1');
    expect(placeKey({ tab: 'round', round: 'r1', part: { kind: 'values' } })).toBe('values:r1');
    expect(placeKey({ tab: 'round', round: 'r1', part: { kind: 'category', category: 'c1' } })).toBe('category:c1');
    expect(placeKey({ tab: 'round', round: 'r1', part: { kind: 'clue', category: 'c1', clue: 'k1', side: 'q' } })).toBe('clue:k1');
    // An item on a slide: its row in the Layers list.
    expect(placeKey({ tab: 'round', round: 'r1', part: { kind: 'clue', category: 'c1', clue: 'k1', side: 'q', element: 'e1' } })).toBe('el:e1');
    expect(placeKey({ tab: 'world', world: 'w1', map: 'm1', screen: 's1' })).toBe('screen:s1');
    expect(placeKey({ tab: 'world', world: 'w1', map: 'm1' })).toBe('map:m1');
    expect(placeKey({ tab: 'world', world: 'w1', map: 'm1', screen: 's1', inSlide: true, element: 'e1' })).toBe('el:e1');
    expect(placeKey({ tab: 'history' })).toBeNull();
  });

  it('knows the slide item a place picks', () => {
    expect(placeElement({ tab: 'tiebreaker', side: 'a', element: 'e1' })).toBe('e1');
    expect(placeElement({ tab: 'round', round: 'r1', part: { kind: 'decor', element: 'e2' } })).toBe('e2');
    expect(placeElement({ tab: 'round', round: 'r1', part: { kind: 'space', space: 's1' } })).toBeUndefined();
    expect(placeElement({ tab: 'media', media: 'm1' })).toBeUndefined();
  });

  it('keeps a place that is all there as it is', () => {
    const g = sample();
    const cat = board(g).categories[1];
    const clue = cat.clues[2];
    const places: Place[] = [
      { tab: 'title' },
      { tab: 'round', round: g.rounds[0].id, part: { kind: 'clue', category: cat.id, clue: clue.id, side: 'q', element: clue.questionSlide.elements[0].id } },
      { tab: 'tools', wheel: g.wheels[0].id },
      { tab: 'world', world: g.worlds![0].id, map: g.worlds![0].maps[0].id, screen: g.worlds![0].maps[0].screens[1].id },
    ];
    for (const p of places) expect(resolve(g, p)).toBe(p);
  });

  it('leaves out what was deleted since, down to the nearest thing still there', () => {
    const g = sample();
    const r = board(g);
    const cat = r.categories[1];
    const clue = cat.clues[2];
    const el = clue.questionSlide.elements[0].id;
    const place: Place = { tab: 'round', round: r.id, part: { kind: 'clue', category: cat.id, clue: clue.id, side: 'q', element: el } };
    clue.questionSlide.elements = [];
    expect(resolve(g, place)).toEqual({ tab: 'round', round: r.id, part: { kind: 'clue', category: cat.id, clue: clue.id, side: 'q' } });
    cat.clues.splice(2, 1);
    expect(resolve(g, place)).toEqual({ tab: 'round', round: r.id, part: { kind: 'category', category: cat.id } });
    r.categories.splice(1, 1);
    expect(resolve(g, place)).toEqual({ tab: 'round', round: r.id });
    g.rounds.splice(0, 1);
    expect(resolve(g, place)).toBeNull();

    const w = g.worlds![0];
    const town = w.maps[0].screens[1];
    const look = town.variants![0];
    const inLook: Place = { tab: 'world', world: w.id, map: w.maps[0].id, screen: town.id, look: look.id, inSlide: true, element: look.slide.elements[0].id };
    expect(resolve(g, inLook)).toBe(inLook);
    town.variants = [];
    expect(resolve(g, inLook)).toEqual({ tab: 'world', world: w.id, map: w.maps[0].id, screen: town.id });
    w.maps[0].screens.splice(1, 1);
    expect(resolve(g, inLook)).toEqual({ tab: 'world', world: w.id, map: w.maps[0].id });
    expect(resolve(g, { tab: 'tools', wheel: 'gone' })).toEqual({ tab: 'tools' });
    expect(resolve(g, { tab: 'sounds' })).toEqual({ tab: 'sounds' });
  });

  it('goes to a partner clue’s 🤫 card, or the clue’s question once the card is gone', () => {
    const g = sample();
    const r = board(g);
    const cat = r.categories[0];
    const clue = cat.clues[0];
    clue.type = 'partner';
    clue.cards = [{ id: 'c1', background: {}, elements: [newTextEl('Shrek')], to: 'giver' }];
    const el = clue.cards[0].elements[0].id;
    const onCard: Place = { tab: 'round', round: r.id, part: { kind: 'clue', category: cat.id, clue: clue.id, side: 'card', slide: 'c1', element: el } };
    expect(resolve(g, onCard)).toBe(onCard);
    clue.cards[0].elements = [];
    expect(resolve(g, onCard)).toEqual({ tab: 'round', round: r.id, part: { kind: 'clue', category: cat.id, clue: clue.id, side: 'card', slide: 'c1' } });
    delete clue.cards;
    expect(resolve(g, onCard)).toEqual({ tab: 'round', round: r.id, part: { kind: 'clue', category: cat.id, clue: clue.id, side: 'q' } });
  });

  it('goes to a Final’s 🤫 card, the card once its item is gone, or the Final’s question once the card is', () => {
    const g = sample();
    const f = g.rounds[1] as FinalRound;
    f.cards = [{ id: 'fc1', name: 'Leader hint', background: {}, elements: [newTextEl('Go big')], to: 'playing' }];
    const el = f.cards[0].elements[0].id;
    const onCard: Place = { tab: 'round', round: f.id, part: { kind: 'final', side: 'card', slide: 'fc1', element: el } };
    expect(resolve(g, onCard)).toBe(onCard);
    f.cards[0].elements = [];
    expect(resolve(g, onCard)).toEqual({ tab: 'round', round: f.id, part: { kind: 'final', side: 'card', slide: 'fc1' } });
    delete f.cards;
    expect(resolve(g, onCard)).toEqual({ tab: 'round', round: f.id, part: { kind: 'final', side: 'q' } });
  });

  it('goes to one of the editor’s 🤫 Cards, or the 🤫 Cards tab once it’s gone', () => {
    expect(placeKey({ tab: 'cards' })).toBeNull();
    expect(placeKey({ tab: 'cards', card: 'c' })).toBe('card:c');
    // An item on it: its row in the Layers list.
    expect(placeKey({ tab: 'cards', card: 'c', element: 'e' })).toBe('el:e');
    expect(placeElement({ tab: 'cards', card: 'c', element: 'e' })).toBe('e');
    const g = sample();
    g.cards = [{ id: 'sc1', name: 'Tip A', background: {}, elements: [newTextEl('Bring a spoon')] }];
    const el = g.cards[0].elements[0].id;
    const onCard: Place = { tab: 'cards', card: 'sc1', element: el };
    expect(resolve(g, onCard)).toBe(onCard);
    expect(resolve(g, { tab: 'cards' })).toEqual({ tab: 'cards' });
    g.cards[0].elements = [];
    expect(resolve(g, onCard)).toEqual({ tab: 'cards', card: 'sc1' });
    delete g.cards;
    expect(resolve(g, onCard)).toEqual({ tab: 'cards' });
  });
});

describe('requests', () => {
  afterEach(() => vi.useRealTimers());

  it('go to each part of the editor once, while fresh', () => {
    vi.useFakeTimers();
    const mine = { seq: 0 };
    const other = { seq: 0 };
    nav.request = { place: { tab: 'theme' }, items: [], seq: 7, at: Date.now() };
    expect(take(mine)).toEqual({ tab: 'theme' });
    expect(take(mine)).toBeNull();
    // Another part (a clue editor opening because of it) gets it too.
    expect(take(other)).toEqual({ tab: 'theme' });
    nav.request = { place: { tab: 'media' }, items: [], seq: 8, at: Date.now() };
    vi.advanceTimersByTime(1600);
    // A part that shows up much later isn't sent anywhere.
    expect(take({ seq: 0 })).toBeNull();
  });

  it('select the items changed together (that are on this slide)', () => {
    nav.request = { place: { tab: 'tiebreaker', side: 'q', element: 'a' }, items: ['a', 'b', 'gone'], seq: 9, at: Date.now() };
    const slide = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(itemsFor('a', slide)).toEqual(['a', 'b']);
    expect(itemsFor('c', slide)).toEqual(['c']);
  });
});

describe('Find’s jump to a board game zone (MERGES-3-SPEC §Z.5)', () => {
  // (The editor selecting the zone in the Spaces view, from a space selected, is lists.mjs's Find check.)
  it('a zone’s place resolves to the zone and flashes zone:<id>; a zone deleted since: the round', () => {
    const g = sample();
    const r = newBoardGameRound('Race');
    r.zones.push({ id: 'z', name: 'Shadow Realm', slide: { background: {}, elements: [newTextEl('Stuck')] } });
    g.rounds.push(r);
    const place: Place = { tab: 'round', round: r.id, part: { kind: 'zone', zone: 'z' } };
    expect(resolve(g, place)).toBe(place);
    expect(placeKey(place)).toBe('zone:z');
    // (An item on its screen: still the zone's, with its screen open.)
    const onScreen: Place = { tab: 'round', round: r.id, part: { kind: 'zone', zone: 'z', inSlide: true, element: r.zones[0].slide.elements[0].id } };
    expect(resolve(g, onScreen)).toBe(onScreen);
    r.zones = [];
    expect(resolve(g, place)).toEqual({ tab: 'round', round: r.id });
  });
});
