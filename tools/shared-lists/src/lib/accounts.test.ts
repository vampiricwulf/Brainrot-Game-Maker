import { describe, expect, it } from 'vitest';
import { parseAccount } from './accounts';

describe('parseAccount', () => {
  it('reads profile links from any of the sites, whatever the box says', () => {
    expect(parseAccount('https://anilist.co/user/MadeUpAni', 'mal')).toEqual({ site: 'anilist', name: 'MadeUpAni' });
    expect(parseAccount('anilist.co/user/MadeUpAni/animelist', 'kitsu')).toEqual({ site: 'anilist', name: 'MadeUpAni' });
    // A Kitsu profile with no name of its own has its number in the address.
    expect(parseAccount('https://kitsu.app/users/990000001', 'mal')).toEqual({ site: 'kitsu', name: '990000001' });
    expect(parseAccount('https://myanimelist.net/profile/VampiricWulf/', 'kitsu')).toEqual({ site: 'mal', name: 'VampiricWulf' });
    expect(parseAccount('https://kitsu.app/users/KanashiiWolf', 'mal')).toEqual({ site: 'kitsu', name: 'KanashiiWolf' });
    expect(parseAccount('kitsu.io/users/MadeUpKit/library?kind=anime', 'mal')).toEqual({ site: 'kitsu', name: 'MadeUpKit' });
    expect(parseAccount('  myanimelist.net/animelist/MadeUpMal?status=2 ', 'kitsu')).toEqual({ site: 'mal', name: 'MadeUpMal' });
  });

  it('takes a bare name as the chosen site’s', () => {
    expect(parseAccount('MadeUpMal', 'mal')).toEqual({ site: 'mal', name: 'MadeUpMal' });
    expect(parseAccount('@MadeUpKit', 'kitsu')).toEqual({ site: 'kitsu', name: 'MadeUpKit' });
  });

  it('says why something can’t be an account', () => {
    expect(() => parseAccount('', 'mal')).toThrow(/Type a name/);
    expect(() => parseAccount('https://myanimelist.net/anime/21/One_Piece', 'mal')).toThrow(/isn’t to a profile/);
    expect(() => parseAccount('https://anilist.co/anime/1/Cowboy-Bebop', 'mal')).toThrow(/isn’t to a profile/);
    expect(() => parseAccount('https://www.anime-planet.com/users/MadeUpKit', 'mal')).toThrow(/Only MyAnimeList, Kitsu and AniList/);
    expect(() => parseAccount('some one', 'anilist')).toThrow(/2 to 20/);
    expect(() => parseAccount('a name with spaces', 'mal')).toThrow(/2 to 16/);
    expect(() => parseAccount('../etc', 'kitsu')).toThrow(/Only MyAnimeList, Kitsu and AniList/);
  });
});
