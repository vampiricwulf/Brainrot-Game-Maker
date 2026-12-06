import { describe, expect, it } from 'vitest';
import {
  cardOffers,
  dropKeptRow,
  dropOffersBut,
  followKeptRow,
  keepRow,
  keptRow,
  offerCard,
  offerIn,
  offersAt,
  offerShownAt,
  showPlace,
} from './offered.svelte';
import { textSlide, type Action } from '../../lib/model';

const offer = (from: string) => ({ from, slide: textSlide('Psst'), to: [], until: 'round' as const });

describe('a 🤫 card an action offers', () => {
  it('shows under what offered it while that place is on screen, else with the rest at the top', () => {
    cardOffers.list = [];
    offerIn({ currentRound: 2 }, 'land')(offer('Lucky: 🤫 Card for whoever landed there'));
    offerCard(offer('Ann uses Map: 🤫 Card for whoever uses it'), 2);
    const [land, item] = cardOffers.list;
    expect([land.at, land.round, item.at]).toEqual(['land', 2, undefined]);
    // The landing box isn't on screen yet: both at the top.
    expect([offerShownAt(land), offerShownAt(item)]).toEqual(['top', 'top']);
    const gone = showPlace('land');
    expect([offerShownAt(land), offerShownAt(item)]).toEqual(['placed', 'top']);
    // Two places showing it (one going) still show it there.
    const again = showPlace('land');
    gone();
    expect(offerShownAt(land)).toBe('placed');
    again();
    expect(offerShownAt(land)).toBe('top');
  });

  it('a zone’s button’s offer is listed once, under the place of the button pressed, with its card open and the turn row up (MERGES-3-SPEC §Z.5)', () => {
    cardOffers.list = [];
    offerIn({ currentRound: 1 }, 'zone-turn')(offer('Shadow Realm: 🤫 Card for whoever’s in it'));
    offerIn({ currentRound: 1 }, 'zone:z')(offer('Shadow Realm: 🤫 Card for whoever’s in it'));
    const [row, card] = cardOffers.list;
    // Both places on screen: the turn row ('zone-turn') and the zone's card ('zone:z').
    const goes = [showPlace('zone-turn'), showPlace('zone:z')];
    /** What a CardOffers at `at` lists (CardOffers.svelte's own filter); another round's place lists nothing. */
    const listedAt = (at?: string) => offersAt(1, at).map((o) => o.key);
    expect(offersAt(2, 'zone-turn')).toEqual([]);
    expect([listedAt('zone-turn'), listedAt('zone:z'), listedAt()]).toEqual([[row.key], [card.key], []]);
    // The turn row goes (Next turn ▶): its offer joins the rest at the top, still once.
    goes[0]();
    expect([listedAt('zone:z'), listedAt()]).toEqual([[card.key], [row.key]]);
    goes[1]();
    cardOffers.list = [];
  });
});

describe('a wheel’s buttons kept under the landing box once a slice’s ↔ Move put it away (MERGES-3-SPEC §B.5)', () => {
  const coin: Action = { id: 'c', do: 'stat', field: 'coins', op: 'add', amount: 1, who: 'ask' };
  const timer: Action = { id: 't', do: 'timer', seconds: 10 };
  const keep = () =>
    keepRow({
      rows: [
        { from: 'Chance → Back 3', actions: [coin] },
        { from: 'Fate → Nothing', actions: [] },
        { from: 'Fate → Clock', actions: [timer] },
      ],
      chosen: ['b'],
      round: 1,
      turn: 't1',
    });

  it('keeps the other buttons, each set under what it came to, for the player the spin was for (a set with none goes)', () => {
    keep();
    expect(keptRow.now).toEqual({
      rows: [
        { from: 'Chance → Back 3', actions: [coin] },
        { from: 'Fate → Clock', actions: [timer] },
      ],
      chosen: ['b'],
      round: 1,
      turn: 't1',
    });
    // Nothing else on the slice: no row.
    keepRow({ rows: [{ from: 'Chance → Back 3', actions: [] }], chosen: [], round: 1, turn: 't1' });
    expect(keptRow.now).toBeNull();
  });

  it('stays through the turn, and goes at Next turn ▶, the next spin or roll, or a round change', () => {
    keep();
    followKeptRow('t1', false);
    expect(keptRow.now).not.toBeNull();
    followKeptRow('t2', false);
    expect(keptRow.now).toBeNull();
    keep();
    followKeptRow('t1', true);
    expect(keptRow.now).toBeNull();
    keep();
    dropOffersBut(1);
    expect(keptRow.now).not.toBeNull();
    dropOffersBut(2);
    expect(keptRow.now).toBeNull();
    keep();
    dropKeptRow();
    expect(keptRow.now).toBeNull();
  });
});
