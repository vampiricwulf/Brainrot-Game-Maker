// The New token box's logic (docs/HOST-UX-SPEC.md 2.2): how it opens for what it's made from, the token it makes, and
// what stands in its way. (The box itself: src/editor/prize.test.ts; pressed in the page: tests/e2e/tokenbox.mjs.)
import { describe, expect, it } from 'vitest';
import { newGame, type StatField } from './model';
import { addToken, draftOf, draftProblem, tokenDraft, tokenFrom, tokenNamed, wordsName } from './newtoken';
import { newStatField } from './toolset';
import { HOST_VIEWER, PANEL_VIEWER } from './visibility';

const crown = (more: Partial<StatField> = {}): StatField => ({ ...newStatField('Crown'), id: 'crown', unique: true, ...more });

describe('tokenDraft: how the box opens', () => {
  it('from a picture: one of a kind, on the plates, its picture the look, the name empty', () => {
    expect(tokenDraft({ kind: 'image', media: 'm1' })).toEqual({ name: '', look: 'picture', icon: 'm1', unique: true, onPlates: true, hidden: false });
    // (A name the host typed for it, an object's Name, is offered; a picture whose file is gone has an emoji box.)
    expect(tokenDraft({ kind: 'image', media: 'm1', name: ' Old Key ' }).name).toBe('Old Key');
    expect(tokenDraft({ kind: 'image' })).toMatchObject({ look: 'emoji', symbol: '', unique: true });
  });

  it('from a text box: its first line of words, to 40 letters, and no picture', () => {
    expect(tokenDraft({ kind: 'text', text: '\n  Golden Mushroom \nworth 3' })).toEqual({
      name: 'Golden Mushroom',
      look: 'words',
      unique: true,
      onPlates: true,
      hidden: false,
    });
    expect(wordsName('x'.repeat(50))).toHaveLength(40);
    expect(wordsName('🍄'.repeat(45))).toBe('🍄'.repeat(40));
  });

  it('from a board space: its name, and its picture, else its emoji', () => {
    expect(tokenDraft({ kind: 'space', name: 'Flamingo', icon: 'p1', mark: '🦩' })).toMatchObject({ name: 'Flamingo', look: 'picture', icon: 'p1' });
    expect(tokenDraft({ kind: 'space', name: 'Shop', mark: '🛒' })).toMatchObject({ look: 'mark', symbol: '🛒', unique: true });
    expect(tokenDraft({ kind: 'space', name: 'Space 4' })).toMatchObject({ look: 'emoji', symbol: '' });
  });

  it('from a bare name: an emoji box, a count on the plates, 🔒 off', () => {
    expect(tokenDraft()).toEqual({ name: '', look: 'emoji', symbol: '', unique: false, onPlates: true, hidden: false });
    expect(tokenDraft(null)).toEqual(tokenDraft());
  });
});

describe('tokenFrom: the token it makes', () => {
  it('a picture’s: each player’s own, from 0, seen, on the plates, one of a kind, with the picture and the next color', () => {
    const game = newGame();
    game.statFields = [{ ...newStatField('Gold'), color: '#f58231' }];
    const f = tokenFrom({ ...tokenDraft({ kind: 'image', media: 'm1' }), name: ' Mario ' }, game);
    expect(f).toMatchObject({ name: 'Mario', type: 'number', start: 0, min: 0, audience: 'sheet', onPlates: true, unique: true, icon: 'm1', color: '#3cb44b' });
    expect(f.owner).toBeUndefined();
    expect('symbol' in f).toBe(false);
  });

  it('a bare name’s: its emoji, a count; 🔒 host only is never on the plates', () => {
    const game = newGame();
    const f = tokenFrom({ ...tokenDraft(), name: 'Mushroom', symbol: ' 🍄 ' }, game);
    expect(f).toMatchObject({ name: 'Mushroom', symbol: '🍄', onPlates: true, audience: 'sheet' });
    expect([f.unique, f.icon]).toEqual([undefined, undefined]);
    const secret = tokenFrom({ ...tokenDraft(), name: 'Curse', hidden: true }, game);
    expect([secret.audience, secret.onPlates, 'symbol' in secret]).toEqual(['hidden', undefined, false]);
  });

  it('words and a space’s emoji: no picture; the emoji is the symbol', () => {
    const game = newGame();
    expect(tokenFrom({ ...tokenDraft({ kind: 'text', text: 'Key' }), symbol: '🔑' }, game).symbol).toBeUndefined();
    expect(tokenFrom(tokenDraft({ kind: 'space', name: 'Shop', mark: '🛒' }), game)).toMatchObject({ name: 'Shop', symbol: '🛒' });
  });

  it('addToken puts it in the game’s tokens', () => {
    const game = newGame();
    const f = addToken(game, { ...tokenDraft(), name: 'Gold' });
    expect(game.statFields).toEqual([f]);
  });
});

describe('draftProblem: what stands in its way', () => {
  it('an empty name: nothing can be made', () => {
    expect(draftProblem(newGame(), { name: '  ' })).toEqual({ kind: 'empty', say: 'Type its name first' });
  });

  it('a name the game has, in any case: that token is used', () => {
    const game = { ...newGame(), statFields: [crown()] };
    expect(draftProblem(game, { name: ' crown' })).toEqual({ kind: 'use', f: game.statFields[0], say: '“Crown” is a token already: this uses it' });
    expect(tokenNamed(game, 'CROWN')?.id).toBe('crown');
    expect(draftProblem(game, { name: 'Crown of Thorns' })).toBeNull();
    // (A pile's or a prize's words, as the app writes them, its emoji or 💠 first: that token too.)
    expect(tokenNamed(game, '💠 crown')?.id).toBe('crown');
    expect(draftProblem(game, tokenDraft({ kind: 'text', text: '💠 Crown' }))?.kind).toBe('use');
    const gold = { ...newStatField('Gold'), id: 'gold', symbol: '🪙' };
    expect(tokenNamed({ statFields: [gold] }, '🪙 Gold')?.id).toBe('gold');
    expect(tokenNamed({ statFields: [gold] }, '💠 Gold')).toBeUndefined();
    // (A token whose own name is those words wins.)
    const named = { ...newStatField('💠 Crown'), id: 'named' };
    expect(tokenNamed({ statFields: [crown(), named] }, '💠 Crown')?.id).toBe('named');
    // (A stat of that name isn't a token: a token can be made.)
    expect(draftProblem({ statFields: [newStatField('Mood', 'text')] }, { name: 'mood' })).toBeNull();
  });

  it('in one window, a 🔒 token’s name, or one held back, isn’t said: “Pick another name”', () => {
    const game = { ...newGame(), statFields: [crown({ audience: 'hidden' }), { ...newStatField('Star'), id: 'star' }] };
    expect(draftProblem(game, { name: 'crown' }, PANEL_VIEWER)).toEqual({ kind: 'refused', say: 'Pick another name' });
    expect(draftProblem(game, { name: 'crown' }, HOST_VIEWER)?.kind).toBe('use');
    expect(draftProblem(game, { name: 'Star' }, PANEL_VIEWER)?.kind).toBe('use');
    expect(draftProblem(game, { name: 'Star' }, PANEL_VIEWER, (f) => f.id === 'star')?.kind).toBe('refused');
  });
});

describe('draftOf: the box opened on a token to change it', () => {
  it('has its name, picture or emoji and ticks; its own name is no problem, another token’s is refused', () => {
    const game = newGame();
    const crown: StatField = { ...newStatField('Crown'), id: 'crown', icon: 'c.png', unique: true, onPlates: true };
    const shroom: StatField = { ...newStatField('Mushroom'), id: 'mu_1', symbol: '🍄', audience: 'hidden' };
    game.statFields = [crown, shroom];
    expect(draftOf(crown)).toEqual({ name: 'Crown', look: 'picture', icon: 'c.png', unique: true, onPlates: true, hidden: false });
    expect(draftOf(shroom)).toEqual({ name: 'Mushroom', look: 'emoji', symbol: '🍄', unique: false, onPlates: false, hidden: true });
    expect(draftProblem(game, { name: 'mushroom' }, undefined, undefined, 'mu_1')).toBeNull();
    expect(draftProblem(game, { name: 'crown' }, undefined, undefined, 'mu_1')).toEqual({ kind: 'refused', say: '“Crown” is a token already' });
  });
});
