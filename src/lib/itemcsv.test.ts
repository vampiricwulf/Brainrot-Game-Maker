import { describe, expect, it } from 'vitest';
import { importTokens, readItemsCsv, readTokensCsv, tokensCsv } from './itemcsv';
import { newGame } from './model';
import { newStatField } from './toolset';

describe('readItemsCsv', () => {
  it('reads a comma file with a header', () => {
    const { items, badPrices } = readItemsCsv('name,price,stackable,wearable,description\nSword,10,no,hand,"A sharp, shiny blade"\nPotion,5,yes,,Heals 3 HP\n');
    expect(items).toEqual([
      { name: 'Sword', price: 10, stackable: false, slot: 'hand', description: 'A sharp, shiny blade' },
      { name: 'Potion', price: 5, stackable: true, description: 'Heals 3 HP' },
    ]);
    expect(badPrices).toEqual([]);
  });

  it('reads a semicolon file (Excel where the decimal mark is a comma), with its BOM and CRLF', () => {
    const { items } = readItemsCsv('﻿name;price;stackable;wearable;description\r\nSword;10;no;hand;A sharp blade\r\nPotion;2,5;yes;;Heals 3 HP\r\n');
    expect(items.map((i) => [i.name, i.price, i.slot])).toEqual([
      ['Sword', 10, 'hand'],
      ['Potion', 2.5, undefined],
    ]);
  });

  it('keeps a comma file one when a description holds a tab', () => {
    const { items } = readItemsCsv('name,price,description\nRope,3,long\tand strong\n');
    expect(items).toEqual([{ name: 'Rope', price: 3, description: 'long\tand strong' }]);
  });

  it('reads "$12" as a price, and lists the prices it can’t read', () => {
    const { items, badPrices } = readItemsCsv('Name,Price\nShield,$12\nHelmet,8 gold\nCap,\n');
    expect(items).toEqual([{ name: 'Shield', price: 12 }, { name: 'Helmet' }, { name: 'Cap' }]);
    expect(badPrices).toEqual(['8 gold']);
  });

  it('reads back the prices ⬇ Export CSV wrote, three decimals too', () => {
    expect(readItemsCsv('name,price\nGem,1.125\nOrb,12.375\n').items).toEqual([
      { name: 'Gem', price: 1.125 },
      { name: 'Orb', price: 12.375 },
    ]);
  });

  it('takes a column of names with no header', () => {
    expect(readItemsCsv('Sword\nPotion\n').items).toEqual([{ name: 'Sword' }, { name: 'Potion' }]);
  });
});

describe('a table of tokens (readTokensCsv, tokensCsv, importTokens)', () => {
  it('writes the players’ own tokens (not a game’s, nor a stat), and reads them back as they were', () => {
    const game = newGame();
    game.statFields = [
      { ...newStatField('Gold'), symbol: '🪙', start: 10, min: 0 },
      { ...newStatField('Helmet'), min: 0, price: 12.5, spendCost: 0, wearable: { slot: 'head', image: 'm1' }, description: 'Shiny, "new"' },
      { ...newStatField('Pot'), owner: 'game' },
      newStatField('Class', 'text'),
    ];
    const text = tokensCsv(game);
    expect(text.split('\n')[0]).toBe('name,symbol,start,min,max,price,wearable,description');
    expect(text).not.toMatch(/Pot|Class|m1/);
    expect(readTokensCsv(text)).toEqual({
      tokens: [
        { name: 'Gold', symbol: '🪙', start: 10, min: 0 },
        { name: 'Helmet', start: 0, min: 0, price: 12.5, slot: 'head', description: 'Shiny, "new"' },
      ],
      items: false,
      badNumbers: [],
    });
  });

  it('reads a table of items from before tokens, and lists the numbers it can’t read', () => {
    const { tokens, items, badNumbers } = readTokensCsv('name,price,stackable,wearable,description\nSword,10,no,hand,Sharp\nPotion,8 gold,yes,,Heals\n');
    expect(items).toBe(true);
    expect(tokens).toEqual([
      { name: 'Sword', price: 10, slot: 'hand', description: 'Sharp' },
      { name: 'Potion', description: 'Heals' },
    ]);
    expect(badNumbers).toEqual(['8 gold']);
  });

  it('adds new ones (held like a thing when the table was of items, or priced, or worn) and changes the same-named', () => {
    const game = newGame();
    game.statFields = [
      { ...newStatField('Gold'), id: 'gold', symbol: '🪙', start: 10 },
      { ...newStatField('Pot'), id: 'pot', owner: 'game' },
    ];
    const { tokens } = readTokensCsv('name,symbol,start,price,wearable\ngold,💰,20,,\nPot,,5,3,head\nTickets,🎟,,,\nGem,,,4,\nCap,,,,head\n');
    expect(importTokens(game, tokens)).toEqual({ added: 3, updated: 2 });
    const by = (name: string) => game.statFields!.find((f) => f.name === name)!;
    expect(by('Gold')).toMatchObject({ id: 'gold', symbol: '💰', start: 20 });
    // (The game’s Pot is never priced or worn.)
    expect(by('Pot')).toMatchObject({ start: 5 });
    expect(by('Pot')).not.toHaveProperty('price');
    expect(by('Pot')).not.toHaveProperty('wearable');
    expect(by('Tickets')).toMatchObject({ type: 'number', symbol: '🎟', min: 0, audience: 'sheet' });
    expect(by('Tickets')).not.toHaveProperty('spendCost');
    expect(by('Gem')).toMatchObject({ price: 4, spendCost: 1 });
    expect(by('Cap')).toMatchObject({ wearable: { slot: 'head' }, spendCost: 0 });
    const old = readTokensCsv('name,stackable\nRope,yes\n');
    importTokens(game, old.tokens, old.items);
    // (Items showed on the plates: these do too, as the same items loaded from an old game do.)
    expect(by('Rope')).toMatchObject({ spendCost: 1, min: 0, onPlates: true });
    expect(by('Gem')).not.toHaveProperty('onPlates');
    game.settings.plates = 'none';
    importTokens(game, readTokensCsv('name,stackable\nTorch,yes\n').tokens, true);
    expect(by('Torch')).not.toHaveProperty('onPlates');
    // (A slot given to one that had none makes it worn gear, kept when used.)
    importTokens(game, readTokensCsv('name,wearable\nRope,body\n').tokens);
    expect(by('Rope')).toMatchObject({ spendCost: 0, wearable: { slot: 'body' } });
  });

  it('gives no Start to a one-of-a-kind token players hold (it starts with nobody)', () => {
    const game = newGame();
    const { start: _s, ...mario } = newStatField('Mario');
    game.statFields = [{ ...mario, id: 'mario', min: 0, unique: true }];
    importTokens(game, readTokensCsv('name,start,max\nMario,1,1\n').tokens);
    expect(game.statFields[0]).not.toHaveProperty('start');
    expect(game.statFields[0]).toMatchObject({ max: 1 });
  });
});
