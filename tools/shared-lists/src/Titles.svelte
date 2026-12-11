<script lang="ts">
  import { onMount, tick } from 'svelte';
  // The table: a row a title, a column an account (its score and status), sorted by any column. A row opens to what
  // the title is, where every genre, theme and studio is a filter.
  import type { TitleMatch } from './lib/merge';
  import { hue, scoreColor } from './lib/charts';
  import { cycleNeed, sortBy, togglePick, ui } from './lib/ui.svelte';
  import { accountKey, entryUrl, SITE_SHORT, STATUSES, statusLabel, type AccountData, type Entry, type Status } from './lib/types';
  import { facet, scoreText, shownTitle, type FacetId, type Line } from './lib/view';

  let {
    lists,
    lines,
    total,
    go,
    openMatches,
  }: { lists: AccountData[]; lines: Line[]; total: number; go: (e: MouseEvent, url: string) => void; openMatches: () => void } = $props();

  /** Rows drawn at first, and added by "Show more": a few thousand at once make sorting sluggish. */
  const PAGE = 300;
  let limit = $state(PAGE);
  /** The row that is open. */
  let open = $state('');

  const view = $derived(ui.view);
  const counted = $derived(new Set<Status>(view.counted));
  /** With many accounts, a status is a letter (named by the key above the table) and the genres are in the row's details. */
  const compact = $derived(lists.length > 5);
  const LETTER: Record<Status, string> = { current: 'W', completed: 'C', on_hold: 'H', dropped: 'D', planned: 'P' };
  const letter = (e: Entry) => (e.status === 'current' && e.kind === 'manga' ? 'R' : LETTER[e.status]);
  const columns = $derived(7 + lists.length + (compact ? 0 : 1));

  // Back to the first rows when what's shown changes.
  let before: Line[] | null = null;
  $effect.pre(() => {
    if (lines !== before) limit = PAGE;
    before = lines;
  });

  // Asked for from the titles beside a chart: that title's row is open, and in sight.
  onMount(async () => {
    const key = ui.open;
    if (!key) return;
    ui.open = '';
    const at = lines.findIndex((l) => l.row.key === key);
    if (at < 0) return;
    if (at >= limit) limit = at + 50;
    open = key;
    await tick();
    document.querySelector(`tr[data-key="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'center' });
  });

  const arrow = (column: string) => (view.sortBy === column ? (view.sortDir === 1 ? ' ▲' : ' ▼') : '');
  const sorted = (column: string) => (view.sortBy === column ? (view.sortDir === 1 ? 'ascending' : 'descending') : 'none');

  function progress(e: Entry): string {
    const unit = e.kind === 'anime' ? 'episodes' : 'chapters';
    return `${statusLabel(e.status, e.kind)}, ${e.progress}${e.total ? ` of ${e.total}` : ''} ${unit}${e.score === null ? ', not scored' : `, scored ${scoreText(e.score)}`}`;
  }

  function toggle(e: MouseEvent, key: string) {
    // A link or a button in the row does its own thing.
    if ((e.target as HTMLElement).closest('a, button')) return;
    open = open === key ? '' : key;
  }

  const matchTip = (m: TitleMatch) =>
    `Matched by name, not by id: “${m.a.title}” on ${SITE_SHORT[m.a.site]} and “${m.b.title}” on ${SITE_SHORT[m.b.site]}. Click to check.`;
  const DETAILS: FacetId[] = ['genre', 'theme', 'demo', 'studio', 'magazine', 'rating'];
</script>

{#if compact}
  <p class="key" aria-label="What the letters mean">
    {#each STATUSES as s (s)}<span
        ><i class="mark st-{s}">{s === 'current' ? 'W R' : LETTER[s]}</i> {statusLabel(s, 'anime').replace('Watching', 'Watching, Reading')}</span
      >{/each}
  </p>
{/if}

<table data-test="table" class:compact>
  <thead>
    <tr>
      <th class="title" aria-sort={sorted('title')}><button class="sort" onclick={() => sortBy('title')}>Title{arrow('title')}</button></th>
      <th aria-sort={sorted('format')}><button class="sort" onclick={() => sortBy('format')}>Type{arrow('format')}</button></th>
      <th class="n" aria-sort={sorted('year')}><button class="sort" onclick={() => sortBy('year')}>Year{arrow('year')}</button></th>
      <th class="n" aria-sort={sorted('have')}
        ><button class="sort" onclick={() => sortBy('have')} title="How many of the accounts have it">Lists{arrow('have')}</button></th
      >
      <th class="n" aria-sort={sorted('avg')}
        ><button class="sort" onclick={() => sortBy('avg')} title="The mean of the scores from the accounts that have it and scored it"
          >Average{arrow('avg')}</button
        ></th
      >
      <th class="n" aria-sort={sorted('spread')}
        ><button class="sort" onclick={() => sortBy('spread')} title="The highest score less the lowest: how much the accounts disagree"
          >Spread{arrow('spread')}</button
        ></th
      >
      <th class="n" aria-sort={sorted('site')}
        ><button class="sort" onclick={() => sortBy('site')} title="The site’s own average, from everyone who scored it there (MyAnimeList’s where it has one)"
          >Site{arrow('site')}</button
        ></th
      >
      {#each lists as l (accountKey(l.account))}
        {@const key = accountKey(l.account)}
        <th class="acct" aria-sort={sorted(key)} data-key={key}>
          <button class="sort" onclick={() => sortBy(key)} title="Sort by {l.display}’s scores ({SITE_SHORT[l.account.site]})"
            ><span class="site {l.account.site}">{SITE_SHORT[l.account.site]}</span><span class="who">{l.display}{arrow(key)}</span></button
          >
          <button
            class="need"
            class:yes={view.need[key] === 'yes'}
            class:no={view.need[key] === 'no'}
            onclick={() => cycleNeed(key)}
            title="Show only titles this account has, only ones it hasn’t, or either"
            data-test="need">{view.need[key] === 'yes' ? 'has it' : view.need[key] === 'no' ? 'hasn’t' : 'either'}</button
          >
        </th>
      {/each}
      {#if !compact}<th>Genres</th>{/if}
    </tr>
  </thead>
  <tbody>
    {#each lines.slice(0, limit) as { row, have, avg, spread } (row.key)}
      {@const name = shownTitle(row, view.lang)}
      {@const other = name === row.title ? row.english : row.title}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
      <tr data-test="row" data-key={row.key} class:open={open === row.key} onclick={(e) => toggle(e, row.key)}>
        <td class="title">
          <button class="twist" onclick={() => (open = open === row.key ? '' : row.key)} aria-expanded={open === row.key} aria-label="Details of {name}"
            >{open === row.key ? '▾' : '▸'}</button
          >
          <span class="name">{name}</span>
          {#if row.match}<button class="approx" onclick={openMatches} title={matchTip(row.match)}>≈</button>{/if}
          {#if other}<span class="other">{other}</span>{/if}
        </td>
        <td class="type"
          ><span class="kind {row.kind}">{row.kind === 'anime' ? 'Anime' : 'Manga'}</span>{row.format && row.format !== 'Manga' ? ` ${row.format}` : ''}</td
        >
        <td class="n">{row.year ?? ''}</td>
        <td class="n">{have}</td>
        <td class="n avg" style:color={scoreColor(avg)}>{scoreText(avg, 2)}</td>
        <td class="n">{scoreText(spread)}</td>
        <td class="n muted">{scoreText(row.siteScore, 2)}</td>
        {#each lists as l (accountKey(l.account))}
          {@const e = row.cells[accountKey(l.account)]}
          <td class="cell" class:off={e && !counted.has(e.status)} title={e ? `${l.display}: ${progress(e)}` : ''}>
            {#if e}<b style:color={scoreColor(e.score)}>{scoreText(e.score) || '–'}</b>{#if compact}<i class="mark st-{e.status}">{letter(e)}</i>{:else}<span
                  class="st st-{e.status}">{statusLabel(e.status, e.kind)}</span
                >{/if}{/if}
          </td>
        {/each}
        {#if !compact}<td class="genres" title={row.genres.join(', ')}>{row.genres.join(', ')}</td>{/if}
      </tr>
      {#if open === row.key}
        <tr class="detail" data-test="detail">
          <td colspan={columns}>
            <div class="about">
              <dl>
                {#each DETAILS as id (id)}
                  {@const values = facet(id).of(row)}
                  {#if values.length}
                    <dt>{facet(id).label}</dt>
                    <dd>
                      {#each values as v (v)}
                        <button
                          class="chip"
                          class:on={view.pick[id]?.includes(v)}
                          style:--hue={hue(id)}
                          onclick={() => togglePick(id, v)}
                          title="Show only titles with this">{v}</button
                        >
                      {/each}
                    </dd>
                  {/if}
                {/each}
                <dt>Pages</dt>
                <dd class="pages">
                  {#if row.malId !== null}<a
                      href={entryUrl({ site: 'mal', kind: row.kind, siteId: String(row.malId) })}
                      target="_blank"
                      rel="noopener noreferrer"
                      onclick={(e) => go(e, entryUrl({ site: 'mal', kind: row.kind, siteId: String(row.malId) }))}>MyAnimeList</a
                    >{/if}
                  {#if row.kitsu}<a
                      href={entryUrl({ site: 'kitsu', kind: row.kind, ...row.kitsu })}
                      target="_blank"
                      rel="noopener noreferrer"
                      onclick={(e) => go(e, entryUrl({ site: 'kitsu', kind: row.kind, ...row.kitsu! }))}>Kitsu</a
                    >{/if}
                  {#if row.anilistId !== null}<a
                      href={entryUrl({ site: 'anilist', kind: row.kind, siteId: String(row.anilistId) })}
                      target="_blank"
                      rel="noopener noreferrer"
                      onclick={(e) => go(e, entryUrl({ site: 'anilist', kind: row.kind, siteId: String(row.anilistId) }))}>AniList</a
                    >{/if}
                </dd>
              </dl>
              <ul class="who-has">
                {#each lists as l (accountKey(l.account))}
                  {@const e = row.cells[accountKey(l.account)]}
                  <li class:absent={!e}
                    ><span class="site {l.account.site}">{SITE_SHORT[l.account.site]}</span> <b>{l.display}</b>: {e ? progress(e) : 'not on the list'}</li
                  >
                {/each}
              </ul>
            </div>
          </td>
        </tr>
      {/if}
    {/each}
  </tbody>
</table>
{#if lines.length > limit}
  <p class="more">
    Showing the first {limit} of {lines.length}.
    <button onclick={() => (limit += PAGE * 2)}>Show more</button>
    <button onclick={() => (limit = lines.length)}>Show all</button>
  </p>
{:else if lines.length}
  <p class="more">{lines.length} of {total} titles.</p>
{/if}

<style>
  table {
    border-collapse: separate;
    border-spacing: 0;
    width: 100%;
  }
  th,
  td {
    padding: 5px 10px;
    border-bottom: 1px solid var(--line);
    text-align: left;
    white-space: nowrap;
    vertical-align: middle;
  }
  thead th {
    position: sticky;
    top: 0;
    z-index: 2;
    background: var(--raised);
    font-weight: 600;
    vertical-align: bottom;
  }
  /* The title stays in sight when many accounts make the table wider than the window. */
  th.title,
  td.title {
    position: sticky;
    left: 0;
    background: var(--panel);
    border-right: 1px solid var(--line);
  }
  thead th.title {
    z-index: 3;
    background: var(--raised);
  }
  /* (As wide as its names need, up to a share of the window: in a narrow one the scores still show beside it.) */
  td.title {
    white-space: normal;
    min-width: min(260px, 44vw);
    max-width: min(440px, 44vw);
  }
  tbody tr:not(.detail) {
    cursor: pointer;
  }
  tbody tr:not(.detail):hover td,
  tr.open td {
    background: var(--raised);
  }
  .n {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .muted {
    color: var(--muted);
  }
  .sort {
    background: none;
    border: none;
    padding: 0;
    font-weight: 600;
    text-align: inherit;
  }
  .sort:hover {
    color: var(--accent);
  }
  th.acct .sort {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    line-height: 1.2;
  }
  .who {
    max-width: 130px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .compact .who {
    max-width: 84px;
  }
  .compact th.acct,
  .compact td.cell {
    padding-left: 6px;
    padding-right: 6px;
  }
  .need {
    display: block;
    margin-top: 3px;
    padding: 0 8px;
    font-size: 11px;
    font-weight: 400;
    color: var(--muted);
    border-radius: 10px;
  }
  .need.yes {
    color: var(--good);
    border-color: var(--good);
  }
  .need.no {
    color: var(--bad);
    border-color: var(--bad);
  }
  .twist {
    background: none;
    border: none;
    padding: 0 4px 0 0;
    color: var(--muted);
  }
  .name {
    font-weight: 500;
  }
  .other {
    display: block;
    color: var(--muted);
    font-size: 12px;
    padding-left: 16px;
  }
  .approx {
    padding: 0 5px;
    margin-left: 4px;
    font-size: 12px;
    color: var(--warn);
    border-color: var(--warn);
    border-radius: 10px;
  }
  .type {
    color: var(--muted);
  }
  .kind {
    font-size: 11px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 4px;
    color: #0b1020;
  }
  .kind.anime {
    background: #7fb2ff;
  }
  .kind.manga {
    background: #c9a2ff;
  }
  .avg {
    font-weight: 700;
  }
  .cell b {
    display: inline-block;
    min-width: 26px;
    font-variant-numeric: tabular-nums;
  }
  /* A status that doesn't count as on the list (see "Counts as on a list"). */
  .cell.off {
    opacity: 0.4;
  }
  .st {
    font-size: 12px;
    margin-left: 4px;
  }
  .mark {
    display: inline-block;
    min-width: 17px;
    padding: 0 4px;
    margin-left: 2px;
    border: 1px solid currentColor;
    border-radius: 4px;
    font-style: normal;
    font-size: 11px;
    font-weight: 700;
    text-align: center;
  }
  .genres {
    color: var(--muted);
    font-size: 12px;
    max-width: 220px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .key {
    position: sticky;
    left: 0;
    margin: 0;
    padding: 6px 12px;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    font-size: 12px;
    color: var(--muted);
    border-bottom: 1px solid var(--line);
  }

  tr.detail td {
    white-space: normal;
    background: var(--bg);
    padding: 0;
  }
  .about {
    position: sticky;
    left: 0;
    max-width: min(1100px, 96vw);
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr));
    gap: 8px 28px;
    padding: 10px 14px 12px 30px;
  }
  dl {
    margin: 0;
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: 6px 12px;
    align-items: baseline;
  }
  dt {
    color: var(--muted);
    font-size: 12px;
  }
  dd {
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .pages {
    gap: 12px;
    font-size: 13px;
  }
  .who-has {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 3px;
    font-size: 13px;
    align-content: start;
  }
  .who-has .absent {
    color: var(--muted);
  }
  .more {
    position: sticky;
    left: 0;
    margin: 0;
    padding: 10px;
    text-align: center;
    color: var(--muted);
  }
</style>
