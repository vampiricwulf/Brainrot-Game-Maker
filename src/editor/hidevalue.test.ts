import { describe, expect, it } from 'vitest';
import { newClue } from '../lib/model';
import { facePlaceholder, faceTitle, hideAll, hideHint, hideTitle } from './hidevalue';

const tile = (over: Partial<ReturnType<typeof newClue>> = {}) => ({ ...newClue(), ...over });

describe('🙈 Hidden in play on a tile’s value: what the editor says', () => {
  it('a tile with nothing typed in Tile shows: viewers see “?”', () => {
    expect(hideTitle(tile())).toBe('Viewers see “?” on the tile (or what Tile shows says) until you press 👁 Show value in play. Giving points shows it too.');
    expect(hideHint(tile())).toBe('Viewers see “?” in its place until you show it in play');
    expect([facePlaceholder(tile()), facePlaceholder(tile({ hideValue: true }))]).toEqual(['the value', '?']);
  });

  it('with words of its own, it says those', () => {
    const worded = tile({ tileFace: { text: ' Mystery\n box ' } });
    expect(hideTitle(worded)).toBe('Viewers see “Mystery box” on the tile until you press 👁 Show value in play. Giving points shows it too.');
    expect(hideHint(worded)).toBe('Viewers see “Mystery box” in its place until you show it in play');
    // (Over a picture too: the words give way to the value there.)
    expect(hideTitle({ ...worded, tileFace: { text: 'Mystery', image: 'm' } })).toContain('“Mystery” on the tile');
  });

  it('a picture with no words is never promised a “?”', () => {
    for (const hideValue of [undefined, true] as const) {
      const picture = tile({ hideValue, tileFace: { image: 'm' } });
      expect(hideTitle(picture)).toBe(
        'The tile keeps its picture. Its value is not said anywhere until you press 👁 Show value in play; giving points shows it too.',
      );
      expect(facePlaceholder(picture)).toBe('the picture');
    }
    expect(hideHint(tile({ tileFace: { image: 'm', text: ' ' } }))).not.toContain('?');
  });

  it('a row or a category is ticked whole unless every tile played already is; with no tile played there is nothing to do', () => {
    const [off, on, empty] = [tile(), tile({ hideValue: true }), tile({ empty: true })];
    expect(hideAll([off, on, empty])).toMatchObject({ on: true, none: false, hint: 'Viewers see “?” in their place until you show them in play' });
    expect(hideAll([on, empty, on])).toMatchObject({ on: false, none: false, hint: 'Viewers see them again' });
    expect(hideAll([empty, tile({ empty: true, hideValue: true })])).toMatchObject({ on: true, none: true });
  });

  it('a row or a category with words or a picture on a tile doesn’t promise “?” for all of them', () => {
    const own = 'Viewers see “?”, or a tile’s own words or picture, in their place until you show them in play';
    expect(hideAll([tile({ tileFace: { text: 'Mystery' } }), tile()]).hint).toBe(own);
    expect(hideAll([tile({ tileFace: { image: 'm' } })]).hint).toBe(own);
    // (Blank words are none, and an Empty tile's are never seen.)
    expect(hideAll([tile({ tileFace: { text: ' ' } }), tile({ empty: true, tileFace: { image: 'm' } })]).hint).not.toContain('picture');
  });

  it('ticked, its menu line says what unticking does; Tile shows says what its words do either way', () => {
    expect(hideHint(tile({ hideValue: true }))).toBe('👁 Viewers see the value again');
    expect(faceTitle(tile({ hideValue: true }))).toBe('Viewers see this on the tile until you show its value in play');
    expect(faceTitle(tile())).toBe(
      'Shown on the board tile instead of the value. Only the tile changes: the value is still said once the tile opens. To hide it everywhere, tick 🙈 Hidden in play beside Value.',
    );
  });
});
