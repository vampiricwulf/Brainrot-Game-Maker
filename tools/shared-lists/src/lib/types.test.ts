import { describe, expect, it } from 'vitest';
import { compared, moved, type AccountData } from './types';

describe('moved', () => {
  const abcd = ['a', 'b', 'c', 'd'];

  it('moves an item later or earlier, the others keeping their order', () => {
    expect(moved(abcd, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moved(abcd, 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moved(abcd, 1, 2)).toEqual(['a', 'c', 'b', 'd']);
  });

  it('leaves what it was given as it was', () => {
    expect(moved(abcd, 0, 3)).not.toBe(abcd);
    expect(abcd).toEqual(['a', 'b', 'c', 'd']);
  });

  it('moves nothing past either end', () => {
    expect(moved(abcd, 0, -1)).toEqual(abcd);
    expect(moved(abcd, 3, 4)).toEqual(abcd);
    expect(moved(abcd, 7, 0)).toEqual(abcd);
  });
});

describe('compared', () => {
  const list = (name: string, off?: boolean): AccountData => ({
    account: { site: 'mal', name },
    display: name,
    fetchedAt: null,
    entries: [],
    error: '',
    note: '',
    ...(off === undefined ? {} : { off }),
  });

  it('is every account but those turned off, in their order', () => {
    expect(compared([list('a'), list('b', true), list('c', false)]).map((l) => l.display)).toEqual(['a', 'c']);
  });
});
