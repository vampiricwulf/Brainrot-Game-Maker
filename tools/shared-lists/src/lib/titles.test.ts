import { describe, expect, it } from 'vitest';
import { formatName, formatsAgree, normTitle, numbersIn, similarity } from './titles';

describe('normTitle', () => {
  it('drops case, accents and punctuation', () => {
    expect(normTitle('Pokémon: The First Movie!')).toBe('pokemon the first movie');
    expect(normTitle('Fate/stay night')).toBe('fate stay night');
    expect(normTitle('Spice & Wolf')).toBe('spice and wolf');
    expect(normTitle('ハウルの動く城')).toBe('ハウルの動く城');
  });
});

describe('similarity', () => {
  it('is 1 for equal names and high for a letter’s difference', () => {
    expect(similarity('kingdom', 'kingdom')).toBe(1);
    expect(similarity('jui san no oshigoto in isekai', 'juui san no oshigoto in isekai')).toBeGreaterThan(0.9);
    expect(similarity('azumanga daioh', 'azumanga daiou')).toBeGreaterThan(0.85);
  });
  it('is low for different names', () => {
    expect(similarity('attack on titan', 'shingeki no kyojin')).toBeLessThan(0.3);
    expect(similarity('', '')).toBe(0);
  });
});

describe('numbersIn', () => {
  it('tells a sequel from the first', () => {
    expect(numbersIn('kingdom 2')).not.toBe(numbersIn('kingdom 3'));
    expect(numbersIn('kingdom')).toBe('');
  });
});

describe('formats', () => {
  it('names both sites’ formats one way', () => {
    expect(formatName('movie')).toBe('Movie');
    expect(formatName('TV Special')).toBe('Special');
    expect(formatName('Light Novel')).toBe('Novel');
    expect(formatName('Doujinshi')).toBe(formatName('doujin'));
    expect(formatName('oneshot')).toBe(formatName('One-shot'));
    expect(formatName('Unknown')).toBe('');
    expect(formatName(null)).toBe('');
  });
  it('lets a title be listed a little differently, but never a novel as its manga or a film as its series', () => {
    expect(formatsAgree('anime', 'TV', 'ONA')).toBe(true);
    expect(formatsAgree('anime', 'TV', 'Movie')).toBe(false);
    expect(formatsAgree('anime', '', 'Movie')).toBe(true);
    expect(formatsAgree('manga', 'Manga', 'Manhwa')).toBe(true);
    expect(formatsAgree('manga', 'Manga', 'Novel')).toBe(false);
  });
});
