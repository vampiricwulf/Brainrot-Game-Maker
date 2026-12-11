// npm run test:live: reads real accounts from the three sites, to see that they still answer the way this tool reads
// them. Not part of npm test (it needs the network, and the sites to be up). With LIVE_SAVE set to a file's path, the
// comparison is saved there, to open in the app. It names the accounts and holds their lists: use live-save.json, in
// this tool's folder, which Git ignores, or a path outside the repository.
//
// The accounts it reads are listed in live-accounts.txt, in this tool's folder: one profile link a line (a line that
// starts with # is left out). Git ignores that file, as the repository is public and the accounts are other people's:
// never name them here. Without it, the two accounts below are read.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseAccount } from './accounts';
import { buildRows, detailKey, wantDetails } from './merge';
import { fetchAccount, kitsuDetails, type Net } from './sources';
import { toSaved } from './store';
import type { Account, AccountData, Info, Kind } from './types';
import { applyView, defaultView, facet, facetCounts, overlap } from './view';

const net: Net = { page: (url, init) => fetch(url, init), native: (url, init) => fetch(url, init), wait: (ms) => new Promise((r) => setTimeout(r, ms)) };

const FILE = fileURLToPath(new URL('../../live-accounts.txt', import.meta.url));
const listed = existsSync(FILE) ? readFileSync(FILE, 'utf8').split(/\r?\n/) : [];
const links = listed.map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
if (!links.length) {
  console.log(`No accounts listed in ${FILE}: reading two. To read more (an AniList one too), put their profile links there, one a line.`);
  links.push('https://myanimelist.net/profile/VampiricWulf', 'https://kitsu.app/users/KanashiiWolf');
}
const ACCOUNTS: Account[] = links.map((link) => parseAccount(link, 'mal'));

describe('the real sites', () => {
  it('give the accounts’ lists, which share titles by id, with what the titles are', async () => {
    const lists: AccountData[] = [];
    for (const account of ACCOUNTS) {
      const start = Date.now();
      const got = await fetchAccount(account, net);
      const have = (pick: (i: Info) => unknown[] | string) => got.entries.filter((e) => pick(e.info).length).length;
      console.log(
        `${account.site}:${account.name} (${got.display}): ${got.entries.length} entries in ${Date.now() - start} ms; ${got.entries.filter((e) => e.via).length} ids from AniList;`,
        `with genres ${have((i) => i.genres)}, themes ${have((i) => i.themes)}, studios ${have((i) => i.studios)}, magazine ${have((i) => i.magazine)}; ${got.note || 'no note'}`,
      );
      lists.push({ account, display: got.display, fetchedAt: Date.now(), entries: got.entries, error: '', note: got.note });
      expect(got.entries.length).toBeGreaterThan(50);
      // Most of a list has a year, a format and genres: a site renaming a field would empty them.
      for (const filled of [got.entries.filter((e) => e.year !== null), got.entries.filter((e) => e.format), got.entries.filter((e) => e.info.genres.length)]) {
        expect(filled.length).toBeGreaterThan(got.entries.length * 0.8);
      }
    }

    let start = Date.now();
    let { rows, matches } = buildRows(lists);
    console.log(
      `${rows.length} rows in ${Date.now() - start} ms; pairs by name:`,
      matches.map((m) => `${m.a.site} “${m.a.title}” = ${m.b.site} “${m.b.title}” (${m.sure ? 'sure' : m.score.toFixed(2)})`),
    );

    // What Kitsu says of the titles on no Kitsu list.
    const details: Record<string, Info | null> = {};
    const wanted = wantDetails(rows, details);
    start = Date.now();
    for (const kind of ['anime', 'manga'] as Kind[]) {
      for (const [from, id] of [
        ['myanimelist', 'malId'],
        ['anilist', 'anilistId'],
      ] as const) {
        const ask = wanted.filter((r) => r.kind === kind && (from === 'myanimelist' ? r.malId !== null : r.malId === null && r.anilistId !== null));
        await kitsuDetails(
          from,
          ask.map((r) => r[id]!),
          kind,
          net,
          (found) => found.forEach((info, n) => (details[`${kind}:${from === 'myanimelist' ? 'm' : 'a'}${n}`] = info)),
        );
      }
    }
    console.log(`details for ${wanted.length} titles on no Kitsu list in ${Date.now() - start} ms: ${Object.values(details).filter(Boolean).length} found`);
    expect(wantDetails(rows, details)).toEqual([]);
    expect(wanted.every((r) => detailKey(r) in details)).toBe(true);

    start = Date.now();
    ({ rows, matches } = buildRows(lists, {}, details));
    const accounts = lists.map((l) => l.account);
    const view = defaultView();
    const lines = applyView(rows, accounts, view);
    console.log(
      `rebuilt and filtered in ${Date.now() - start} ms: ${lines.length} titles on 2+ lists; on exactly n lists:`,
      overlap(rows, accounts, view).slice(1).join(' / '),
    );
    for (const id of ['genre', 'theme', 'demo', 'studio', 'magazine', 'format', 'rating'] as const) {
      console.log(
        ` ${id}:`,
        facetCounts(rows, accounts, view, facet(id))
          .slice(0, 12)
          .map((c) => `${c.value} ${c.count}`)
          .join(', '),
      );
    }
    const shared = rows.filter((r) => Object.keys(r.cells).length > 1);
    console.log(
      ' of the shared rows:',
      shared.length,
      '| with themes',
      shared.filter((r) => r.themes.length).length,
      '| anime with a studio',
      shared.filter((r) => r.kind === 'anime' && r.studios.length).length,
      'of',
      shared.filter((r) => r.kind === 'anime').length,
    );
    expect(shared.length).toBeGreaterThan(300);
    expect(shared.filter((r) => r.themes.length).length).toBeGreaterThan(shared.length * 0.8);

    if (process.env.LIVE_SAVE) writeFileSync(process.env.LIVE_SAVE, JSON.stringify(toSaved(lists, {}, details, view)));
  });
});
