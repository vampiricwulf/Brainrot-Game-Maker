// Reads what's typed into "Add an account": a profile link from any of the sites, or a bare name.
import type { Account, Site } from './types';

/**
 * The account a profile link or a name means. A link says which site it is; a bare name is `site`'s. Throws with the
 * reason in plain words.
 */
export function parseAccount(input: string, site: Site): Account {
  const text = input.trim();
  if (!text) throw new Error('Type a name, or paste a link to a profile.');

  const link = /^(?:https?:\/\/)?(?:www\.)?(myanimelist\.net|kitsu\.(?:app|io)|anilist\.co)\/(.*)$/i.exec(text);
  let name = text;
  if (link) {
    const path = link[2].split(/[?#]/)[0].split('/').filter(Boolean);
    const host = link[1].toLowerCase();
    if (host === 'anilist.co') {
      site = 'anilist';
      name = path[0]?.toLowerCase() === 'user' ? (path[1] ?? '') : '';
    } else if (host === 'myanimelist.net') {
      site = 'mal';
      // /profile/Name, /animelist/Name, /mangalist/Name, /history/Name…
      name = ['profile', 'animelist', 'mangalist', 'history'].includes(path[0]?.toLowerCase()) ? (path[1] ?? '') : '';
    } else {
      site = 'kitsu';
      name = path[0]?.toLowerCase() === 'users' ? (path[1] ?? '') : '';
    }
    try {
      name = decodeURIComponent(name);
    } catch {
      // Left as written.
    }
    if (!name) throw new Error('That link isn’t to a profile. Paste one like myanimelist.net/profile/Name, kitsu.app/users/Name or anilist.co/user/Name.');
  } else if (/^https?:\/\//i.test(text) || text.includes('/')) {
    throw new Error('Only MyAnimeList, Kitsu and AniList profiles can be added.');
  }

  name = name.replace(/^@/, '').trim();
  if (site === 'mal' && !/^[A-Za-z0-9_-]{2,16}$/.test(name)) {
    throw new Error('A MyAnimeList name is 2 to 16 letters, numbers, “_” or “-”.');
  }
  if (site === 'anilist' && !/^[A-Za-z0-9]{2,20}$/.test(name)) throw new Error('An AniList name is 2 to 20 letters and numbers.');
  if (site === 'kitsu' && (name.length > 60 || /[/?#\\]/.test(name))) throw new Error('That isn’t a Kitsu name.');
  return { site, name };
}
