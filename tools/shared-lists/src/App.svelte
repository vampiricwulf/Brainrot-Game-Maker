<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import About from './About.svelte';
  import Matches from './Matches.svelte';
  import Overview from './Overview.svelte';
  import Tip from './Tip.svelte';
  import Titles from './Titles.svelte';
  import UpdateControls from './UpdateControls.svelte';
  import { parseAccount } from './lib/accounts';
  import { hue } from './lib/charts';
  import { buildRows, wantDetails, type Decision } from './lib/merge';
  import { inTauri, makeNet, openUrl } from './lib/net';
  import { fetchAccount, kitsuDetails, SourceError, type Net } from './lib/sources';
  import { fileDate, keep, kept, parseSaved, pickFile, saveFile, toSaved, type Saved } from './lib/store';
  import { offerKey } from './lib/update';
  import { checkForUpdate, offered, recheckHourly, skipVersion, update } from './lib/update.svelte';
  import { ago, stale } from './lib/when';
  import {
    accountKey,
    compared,
    KINDS,
    moved,
    profileUrl,
    SITE_NAME,
    SITE_SHORT,
    SITES,
    STATUSES,
    statusLabel,
    type AccountData,
    type Info,
    type Site,
    type Status,
  } from './lib/types';
  import { clearFilters, filtersOn, togglePick, ui } from './lib/ui.svelte';
  import { applyView, defaultView, FACETS, toCsv, type ViewState } from './lib/view';

  const desktop = inTauri();
  const KIND_CHOICES: [ViewState['kind'], string][] = [
    ['all', 'All'],
    ['anime', 'Anime'],
    ['manga', 'Manga'],
  ];

  // The lists are big and only ever replaced whole: not watched field by field.
  let lists = $state.raw<AccountData[]>([]);
  let decisions = $state.raw<Record<string, Decision>>({});
  /** What Kitsu said of the titles that are on no Kitsu list (null: it doesn't have the title). */
  let details = $state.raw<Record<string, Info | null>>({});
  /** What each account being read is doing, by its key. */
  let busy = $state<Record<string, string>>({});
  /** What the reading of details is doing ('' when it isn't). */
  let filling = $state('');
  let typed = $state('');
  let site = $state<Site>(desktop ? 'mal' : 'kitsu');
  let addError = $state('');
  let toast = $state<{ said: string; bad: boolean; undo?: () => void } | null>(null);
  let searchBox = $state<HTMLInputElement>();
  /** The time, a minute at a time: how long ago each list was read is said against it. */
  let now = $state(Date.now());
  let showMatches = $state(false);
  /** ⓘ About is open, and where it opened: at its top, on Updates, or on what's new. */
  let showAbout = $state<false | 'top' | 'updates' | 'whats-new'>(false);
  /**
   * The accounts are laid out (the box to add one, each one's lists and buttons). Shut, the heading says how many there
   * are and how reading them goes, and the charts and the table have the room.
   */
  let showAccounts = $state(true);
  /** The settings that are seldom changed (which names show, which statuses count) are laid out. */
  let showOptions = $state(false);
  /** The kept copy has been read (so nothing is kept over it before then). */
  let ready = $state(false);
  let net: Net | null = null;
  let main = $state<HTMLElement>();

  const view = $derived(ui.view);
  /** The accounts that are compared (all but those turned off): what the charts and the table are made from. */
  const active = $derived(compared(lists));
  const accounts = $derived(active.map((l) => l.account));
  const merged = $derived(buildRows(active, decisions, details));
  const lines = $derived(applyView(merged.rows, accounts, view));
  const toReview = $derived(merged.matches.filter((m) => !m.sure && m.decision === null).length);
  const working = $derived(Object.keys(busy).length > 0);
  const failed = $derived(lists.filter((l) => l.error && !(accountKey(l.account) in busy)).length);
  /** A setting isn't as it starts: said on the button that shows them. */
  const optionsChanged = $derived(view.lang !== defaultView().lang || view.counted.join() !== defaultView().counted.join());
  const counted = $derived(new Set<Status>(view.counted));
  const sizes = $derived(
    Object.fromEntries(
      lists.map((l) => [
        accountKey(l.account),
        { anime: l.entries.filter((e) => e.kind === 'anime').length, manga: l.entries.filter((e) => e.kind === 'manga').length },
      ]),
    ),
  );
  const named = $derived(Object.fromEntries(lists.map((l) => [accountKey(l.account), l.display])));

  function take(saved: Saved) {
    ({ lists, decisions, details } = saved);
    ui.view = saved.view;
    busy = {};
    // A comparison that's already made opens on what it shows, not on how it was put together.
    showAccounts = !saved.lists.length;
  }

  onMount(async () => {
    const saved = await kept();
    if (saved) take(saved);
    ready = true;
    // Details a closed window left unread.
    void fill();
    // Is a newer version out? (At once, then every hour: see lib/update.svelte.ts.)
    void checkForUpdate();
    recheckHourly();
  });

  // The page's own copy, a moment after anything changes.
  $effect(() => {
    if (!ready) return;
    const saved = toSaved(lists, decisions, details, $state.snapshot(ui.view));
    const timer = setTimeout(() => void keep(saved), 500);
    return () => clearTimeout(timer);
  });
  /** Keeps the comparison now, not a moment after (before the app restarts into an update). */
  async function saveNow() {
    if (ready) await keep(toSaved(lists, decisions, details, $state.snapshot(ui.view)));
  }

  // A newer version: the notice under the header (unless Not now put it away), and the words screen readers hear.
  const updateOut = $derived(offered() && offerKey(update.found) !== update.skipped ? (update.found?.latest ?? null) : null);
  /** What the live region says: once for each offer (a release on top that changed Brainrot only says nothing). */
  let spoken = $state('');
  $effect(() => {
    if (!updateOut) return;
    const key = offerKey(update.found);
    if (key === untrack(() => update.said)) return;
    update.said = key;
    spoken = `Shared Lists ${updateOut.version} is out. The notice under the header says how to get it.`;
  });

  // Each tab is found where it was left, not where the other was: going to the table and back doesn't lose the place.
  const leftAt = { overview: { x: 0, y: 0 }, titles: { x: 0, y: 0 } };
  let tabWas: ViewState['tab'] | null = null;
  $effect.pre(() => {
    const tab = view.tab;
    // (Before the page changes: the tab that is being left is still what scrolls.)
    if (tabWas && tabWas !== tab && main) leftAt[tabWas] = { x: main.scrollLeft, y: main.scrollTop };
    tabWas = tab;
  });
  $effect(() => {
    const at = leftAt[view.tab];
    main?.scrollTo(at.x, at.y);
  });
  // A chart shown alone starts at its top, and so do the charts when it's let go.
  $effect(() => {
    void view.focus;
    leftAt.overview = { x: 0, y: 0 };
    if (untrack(() => ui.view.tab) === 'overview') main?.scrollTo(0, 0);
  });
  // And the table, once it shows other titles or another order: its old place would be some other row's.
  $effect(() => {
    void lines;
    leftAt.titles = { x: leftAt.titles.x, y: 0 };
  });

  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  /** Says something for a few seconds. With `undo`, it has an Undo button, and stays as long as something that went wrong. */
  function say(said: string, bad = false, undo?: () => void) {
    toast = { said, bad, undo };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast = null), bad || undo ? 9000 : 5000);
  }

  // Accounts

  function patch(key: string, change: Partial<AccountData>) {
    lists = lists.map((l) => (accountKey(l.account) === key ? { ...l, ...change } : l));
  }

  async function read(key: string) {
    const at = lists.find((l) => accountKey(l.account) === key);
    if (!at) return;
    busy[key] = 'Reading…';
    try {
      net ??= await makeNet();
      const got = await fetchAccount(at.account, net, (said) => {
        if (key in busy) busy[key] = said;
      });
      patch(key, { display: got.display, entries: got.entries, fetchedAt: Date.now(), error: '', note: got.note });
    } catch (e) {
      // The list read before stays, with why this read didn't work.
      patch(key, { error: e instanceof SourceError ? e.message : `Something went wrong: ${(e as Error)?.message ?? e}` });
    }
  }

  /** Reads these accounts' lists afresh: one site's accounts one after another (so no site is asked too fast), the sites at once. */
  async function refresh(keys: string[]) {
    const todo = keys.filter((k) => !(k in busy));
    for (const k of todo) busy[k] = 'Waiting…';
    const chain = async (from: Site) => {
      for (const k of todo.filter((x) => x.startsWith(`${from}:`))) {
        await read(k);
        delete busy[k];
      }
    };
    await Promise.all(SITES.map(chain));
    await fill();
  }

  /** Reads the compared accounts afresh. One that is turned off is left as it was last read (its own ↻ reads it). */
  function refreshAll() {
    // What Kitsu didn't have last time is asked again.
    details = Object.fromEntries(Object.entries(details).filter(([, d]) => d !== null));
    return refresh(active.map((l) => accountKey(l.account)));
  }

  /**
   * Asks Kitsu what the titles on no Kitsu list are (their themes, studios and the rest), so every title has the same
   * details whichever site's list it came from. The answers are kept: each title is asked about once.
   */
  async function fill() {
    if (filling) return;
    const wanted = wantDetails(merged.rows, details);
    if (!wanted.length) return;
    filling = `Reading details of ${wanted.length} titles from Kitsu…`;
    const got: Record<string, Info | null> = {};
    let done = 0;
    let shown = Date.now();
    // Into the table a batch at a time, not a title at a time: each change draws everything again.
    const flush = () => {
      details = { ...details, ...got };
      shown = Date.now();
    };
    try {
      net ??= await makeNet();
      for (const kind of KINDS) {
        for (const from of ['myanimelist', 'anilist'] as const) {
          const letter = from === 'myanimelist' ? 'm' : 'a';
          const ids = wanted
            .filter((r) => r.kind === kind && (from === 'myanimelist' ? r.malId !== null : r.malId === null))
            .map((r) => (from === 'myanimelist' ? r.malId! : r.anilistId!));
          if (!ids.length) continue;
          await kitsuDetails(from, ids, kind, net, (found) => {
            for (const [id, info] of found) got[`${kind}:${letter}${id}`] = info;
            done += found.size;
            filling = `Reading details from Kitsu: ${done} of ${wanted.length} titles…`;
            if (Date.now() - shown > 1500) flush();
          });
        }
      }
    } catch (e) {
      say(`Some titles’ themes and studios couldn’t be read from Kitsu (${e instanceof SourceError ? e.message : e}). Refresh all tries again.`, true);
    } finally {
      flush();
      filling = '';
    }
  }

  async function add(e: SubmitEvent) {
    e.preventDefault();
    addError = '';
    // Several links at once, a line or a space apart; a name alone may have spaces of its own.
    const pieces = typed.trim().split(/[\s,]+/);
    const many = pieces.length > 1 && pieces.every((p) => p.includes('/'));
    const added: AccountData[] = [];
    try {
      for (const piece of many ? pieces : [typed]) {
        const account = parseAccount(piece, site);
        const key = accountKey(account);
        if ([...lists, ...added].some((l) => accountKey(l.account) === key)) {
          if (!many) throw new Error(`${account.name} (${SITE_NAME[account.site]}) is already here.`);
          continue;
        }
        added.push({ account, display: account.name, fetchedAt: null, entries: [], error: '', note: '' });
      }
    } catch (err) {
      addError = (err as Error).message;
      showAccounts = true;
      return;
    }
    lists = [...lists, ...added];
    typed = '';
    await refresh(added.map((l) => accountKey(l.account)));
  }

  /** The view no longer asks anything of an account that isn't compared any more. */
  function forget(key: string) {
    delete ui.view.need[key];
    if (ui.view.sortBy === key) ui.view.sortBy = 'have';
    // "At least 5" of 4 accounts is all of them, which is how the box can say it.
    if (ui.view.min >= compared(lists).length) ui.view.min = 0;
  }

  /** Takes an account out. Its list took a while to read, so Undo puts it back as it was, where it was. */
  function remove(key: string) {
    const at = lists.findIndex((l) => accountKey(l.account) === key);
    if (at < 0) return;
    const gone = lists[at];
    const need = ui.view.need[key];
    lists = lists.filter((l) => accountKey(l.account) !== key);
    delete busy[key];
    forget(key);
    say(`${gone.display} (${SITE_NAME[gone.account.site]}) was taken out.`, false, () => {
      // (Unless it has been added again since.)
      if (lists.some((l) => accountKey(l.account) === key)) return;
      lists = [...lists.slice(0, at), gone, ...lists.slice(at)];
      if (need && !gone.off) ui.view.need[key] = need;
      void fill();
    });
  }

  // The accounts' order (the table's columns follow it, and the grid's rows): an account's ⋮⋮ is dragged among the
  // others, or moved with the arrow keys.

  /** The account being dragged (its key), and the order the drag has made so far: the accounts' own once it is let go. */
  let dragged = $state('');
  let dragOrder = $state<string[] | null>(null);
  const chips = $derived(dragOrder ? dragOrder.map((key) => lists.find((l) => accountKey(l.account) === key)).filter((l): l is AccountData => !!l) : lists);

  function grab(e: PointerEvent, key: string) {
    if (e.button !== 0 || lists.length < 2) return;
    // (No text is selected by the drag.)
    e.preventDefault();
    (e.currentTarget as HTMLElement).focus();
    dragged = key;
    dragOrder = lists.map((l) => accountKey(l.account));
    const over = (at: PointerEvent) => {
      const chip = document.elementFromPoint(at.clientX, at.clientY)?.closest<HTMLElement>('li[data-key]');
      const onto = chip?.dataset.key;
      if (!chip || !onto || onto === dragged || !dragOrder) return;
      const [from, to] = [dragOrder.indexOf(dragged), dragOrder.indexOf(onto)];
      // Past the middle of the one it's over, so two of different widths don't swap back and forth.
      const box = chip.getBoundingClientRect();
      const past = to > from ? at.clientX > box.left + box.width / 2 : at.clientX < box.left + box.width / 2;
      if (past) dragOrder = moved(dragOrder, from, to);
    };
    const done = (keep: boolean) => {
      window.removeEventListener('pointermove', over);
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', escape, true);
      const order = dragOrder;
      dragged = '';
      dragOrder = null;
      if (!keep || !order || order.every((k, i) => k === accountKey(lists[i].account))) return;
      lists = order.map((k) => lists.find((l) => accountKey(l.account) === k)).filter((l): l is AccountData => !!l);
    };
    const drop = () => done(true);
    const cancel = () => done(false);
    const escape = (at: KeyboardEvent) => {
      if (at.key !== 'Escape') return;
      at.stopPropagation();
      done(false);
    };
    window.addEventListener('pointermove', over);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', escape, true);
  }

  /** ← and → (or ↑ and ↓) on an account's ⋮⋮ move it one place, the keys staying on it. */
  async function nudge(e: KeyboardEvent, key: string) {
    const by = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0;
    if (!by || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const from = lists.findIndex((l) => accountKey(l.account) === key);
    if (from < 0 || from + by < 0 || from + by >= lists.length) return;
    lists = moved(lists, from, from + by);
    await tick();
    document.querySelector<HTMLElement>(`li[data-key="${CSS.escape(key)}"] .grip`)?.focus();
  }

  /** Leaves an account out of the comparison, or brings it back: it stays here, with its list as last read. */
  function setOff(key: string, off: boolean) {
    patch(key, { off });
    if (off) forget(key);
    // Its titles may be ones no other account has: their details are read now.
    else void fill();
  }

  // Filters

  function toggleCounted(status: Status) {
    ui.view.counted = STATUSES.filter((s) => (s === status ? !counted.has(s) : counted.has(s)));
  }

  function setKind(kind: ViewState['kind']) {
    ui.view.kind = kind;
    // A format picked for the other kind would leave nothing.
    delete ui.view.pick.format;
  }

  function answer(key: string, decision: Decision | null) {
    const { [key]: _, ...rest } = decisions;
    decisions = decision ? { ...rest, [key]: decision } : rest;
  }

  /** A link out: the desktop app hands it to the computer's browser. */
  function go(e: MouseEvent, url: string) {
    if (!desktop) return;
    e.preventDefault();
    openUrl(url).catch((err) => say(`The link couldn’t be opened: ${err}`, true));
  }

  const when = (ms: number) => new Date(ms).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

  onMount(() => {
    const tick = setInterval(() => (now = Date.now()), 60_000);
    return () => clearInterval(tick);
  });
  /** The compared list that was read longest ago (null: none read yet). */
  const oldest = $derived(
    active.reduce<number | null>((least, l) => (l.fetchedAt !== null && (least === null || l.fetchedAt < least) ? l.fetchedAt : least), null),
  );

  /** `/` goes to the search; Ctrl+S (⌘S) saves, Ctrl+O (⌘O) opens. */
  function keys(e: KeyboardEvent) {
    if (e.defaultPrevented || e.altKey) return;
    const typing = (e.target as HTMLElement | null)?.closest('input, select, textarea');
    if (e.ctrlKey || e.metaKey) {
      const key = e.key.toLowerCase();
      if (e.shiftKey || (key !== 's' && key !== 'o')) return;
      // (Never the browser's own Save and Open: they'd save or replace the page, not the comparison.)
      e.preventDefault();
      if (showMatches || showAbout || e.repeat) return;
      if (key === 'o') void open();
      else if (lists.length) void save();
    } else if (e.key === '/' && !typing && !showMatches && !showAbout && searchBox) {
      e.preventDefault();
      searchBox.focus();
      searchBox.select();
    }
  }

  // Files

  const stamp = () => `shared-lists-${fileDate()}`;

  async function write(name: string, text: string, type: string, description: string) {
    try {
      const said = await saveFile(name, text, type, description);
      if (said) say(said);
    } catch (err) {
      say(`The file couldn’t be saved: ${(err as Error)?.message ?? err}`, true);
    }
  }

  async function save() {
    const text = JSON.stringify(toSaved(lists, decisions, details, $state.snapshot(ui.view)));
    await write(`${stamp()}.json`, text, 'application/json', 'Shared Lists comparison');
  }

  /** Opens a saved comparison in place of this one. This one was never asked about, so Undo brings it back. */
  async function openFile(file: File) {
    try {
      const saved = parseSaved(await file.text());
      const was = lists.length ? toSaved(lists, decisions, details, $state.snapshot(ui.view)) : null;
      take(saved);
      say(
        `Opened ${file.name}: ${saved.lists.length} account${saved.lists.length === 1 ? '' : 's'}${saved.savedAt ? `, saved ${when(saved.savedAt)}` : ''}. Refresh all reads them afresh.`,
        false,
        was ? () => take(was) : undefined,
      );
    } catch (err) {
      say((err as Error).message, true);
    }
  }

  async function open() {
    const file = await pickFile('.json,application/json');
    if (file) await openFile(file);
  }

  // A saved comparison dropped on the window opens, as Open… would.

  /** A file is being dragged over the window. */
  let dropping = $state(false);
  /** (How many of the page's elements the drag is inside: it has left the window when it has left them all.) */
  let inside = 0;
  const withFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');

  function dragEnter(e: DragEvent) {
    if (!withFiles(e)) return;
    e.preventDefault();
    inside++;
    dropping = true;
  }
  function dragOver(e: DragEvent) {
    if (!withFiles(e)) return;
    // (Else the browser would open the file itself, in place of this page.)
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  }
  function dragLeave(e: DragEvent) {
    if (!withFiles(e)) return;
    inside = Math.max(0, inside - 1);
    if (!inside) dropping = false;
  }
  function dropped(e: DragEvent) {
    if (!withFiles(e)) return;
    e.preventDefault();
    inside = 0;
    dropping = false;
    const file = e.dataTransfer?.files[0];
    if (file && !showMatches && !showAbout) void openFile(file);
  }

  async function exportCsv() {
    await write(`${stamp()}.csv`, toCsv(lines, active, view), 'text/csv;charset=utf-8', 'Spreadsheet (CSV)');
  }
</script>

<svelte:window onkeydown={keys} ondragenter={dragEnter} ondragover={dragOver} ondragleave={dragLeave} ondrop={dropped} />

<div class="app">
  <header class="top">
    <!-- (ⓘ beside the name, without the header's gap: it takes no room from the accounts button.) -->
    <span class="brand">
      <h1>
        <svg viewBox="0 0 64 44" width="29" height="20" aria-hidden="true"
          ><circle cx="22" cy="22" r="20" fill="#5b8cff" fill-opacity=".9" /><circle cx="42" cy="22" r="20" fill="#ff8a5b" fill-opacity=".85" /></svg
        ><span>Shared Lists</span>
      </h1>
      <button
        class="icon about"
        onclick={() => (showAbout = 'top')}
        aria-label="About Shared Lists"
        title="The version, updates (and whether it checks for them on its own), the source{offered() ? ' (a newer version is out)' : ''}"
        data-test="about-open"
        >ⓘ{#if offered()}<i class="changed" data-test="about-dot"></i>{/if}</button
      >
    </span>
    {#if lists.length}
      <button
        class="fold"
        class:failed={failed > 0}
        onclick={() => (showAccounts = !showAccounts)}
        aria-expanded={showAccounts}
        aria-controls="accounts"
        title={showAccounts ? 'Put the accounts away: more room for the charts and the table' : 'Add an account, refresh one or take one out'}
        data-test="accounts-toggle"
      >
        <span class="twist">{showAccounts ? '▾' : '▸'}</span>
        {active.length < lists.length ? `${active.length} of ` : ''}{lists.length} account{lists.length === 1 ? '' : 's'}
        {#if !showAccounts}
          <span class="sites" aria-hidden="true"
            >{#each lists as l (accountKey(l.account))}<i class="dot {l.account.site}" class:off={l.off} title={l.display}></i>{/each}</span
          >
        {/if}
        {#if failed}<span class="error" data-test="accounts-failed">{failed} couldn’t be read</span>{/if}
      </button>
      {#if oldest !== null && stale(oldest, now) && !working}
        <span class="age" title="The list read longest ago was read {when(oldest)}. ↻ Refresh all reads them again." data-test="age"
          >read {ago(oldest, now)}</span
        >
      {/if}
      {#if !showAccounts && (working || filling)}
        <span class="doing" data-test="reading">{working ? `Reading ${Object.keys(busy).length} of them…` : filling}</span>
      {/if}
    {:else}
      <span class="tag">What MyAnimeList, Kitsu and AniList accounts have in common</span>
    {/if}
    <div class="actions">
      <button
        class="primary"
        onclick={refreshAll}
        disabled={!active.length || working}
        data-test="refresh-all"
        title={active.length < lists.length ? 'Read the lists of the accounts that are on again' : 'Read every account’s lists again'}
      >
        {working ? 'Reading…' : '↻ Refresh all'}
      </button>
      <button onclick={open} title="Open a saved comparison (Ctrl+O)">Open…</button>
      <button onclick={save} disabled={!lists.length} title="Save the accounts, their lists as last read and this view to a file (Ctrl+S)">Save…</button>
      <button onclick={exportCsv} disabled={!lines.length} title="The titles shown, as a spreadsheet">Export CSV</button>
    </div>
  </header>

  {#if updateOut}
    {@const latest = updateOut}
    {@const whole = `Shared Lists ${latest.version} is out (this is ${__APP_VERSION__}).`}
    <!-- One line at every size: the words are cut before anything wraps (the page's steps show in ⓘ About). -->
    <div class="notice" data-test="update-notice">
      <span class="words" class:bad={!!update.failed} title={update.failed ? `${whole} ${update.failed}` : whole}
        >⬆ <span class="long">Shared Lists</span> {latest.version} is out<span class="long">{` (this is ${__APP_VERSION__})`}</span>.</span
      >
      <UpdateControls release={latest} notice busy={working || !!filling} {saveNow} {say} {go} showSteps={() => (showAbout = 'updates')} />
      <button class="link" onclick={() => (showAbout = 'whats-new')} title="What changed in Shared Lists since this version" data-test="update-whats-new"
        >What’s new</button
      >
      <button
        class="icon x"
        onclick={() => skipVersion(offerKey(update.found))}
        aria-label="Not now"
        title="Hide until a release changes Shared Lists again"
        data-test="update-not-now">✕</button
      >
    </div>
  {/if}

  <section class="accounts" id="accounts" hidden={!showAccounts && lists.length > 0}>
    <form onsubmit={add}>
      <select bind:value={site} aria-label="Site for a bare name" title="A bare name is looked up on this site (a link says which site itself)">
        {#each SITES as s (s)}<option value={s}>{SITE_NAME[s]}</option>{/each}
      </select>
      <input
        type="text"
        bind:value={typed}
        placeholder="A name, or profile links (myanimelist.net/profile/…  kitsu.app/users/…  anilist.co/user/…)"
        aria-label="Account to add"
        spellcheck="false"
        autocomplete="off"
        data-test="account-input"
      />
      <button type="submit" disabled={!typed.trim()} data-test="add">Add account</button>
    </form>
    {#if addError}<p class="error" data-test="add-error">{addError}</p>{/if}
    {#if !desktop}
      <p class="hint"
        >In a browser this page reads Kitsu and AniList accounts. MyAnimeList doesn’t let web pages read lists: use the desktop app (Shared Lists.exe) for
        those.</p
      >
    {/if}

    {#if lists.length}
      <ul class="chips" class:dragging={!!dragged}>
        {#each chips as l (accountKey(l.account))}
          {@const key = accountKey(l.account)}
          <li class:failed={!!l.error} class:off={l.off} class:dragged={dragged === key} class={l.account.site} data-test="account" data-key={key}>
            {#if lists.length > 1}
              <button
                class="grip"
                onpointerdown={(e) => grab(e, key)}
                onkeydown={(e) => nudge(e, key)}
                aria-label="Move {l.display} among the accounts: the arrow keys move it"
                title="Drag to move this account among the others (or use ← and →): the table’s columns follow their order"
                data-test="account-grip">⋮⋮</button
              >
            {/if}
            <input
              type="checkbox"
              checked={!l.off}
              onchange={(e) => setOff(key, !e.currentTarget.checked)}
              aria-label="Compare {l.display}"
              title={l.off ? 'Turned off: bring this account back into the comparison' : 'Leave this account out of the comparison, without removing it'}
              data-test="account-on"
            />
            <span class="site {l.account.site}">{SITE_SHORT[l.account.site]}</span>
            <a href={profileUrl(l.account)} target="_blank" rel="noopener noreferrer" onclick={(e) => go(e, profileUrl(l.account))}>{l.display}</a>
            {#if l.off}<span class="tagged" data-test="account-off">off</span>{/if}
            {#if busy[key]}
              <span class="doing" data-test="busy">{busy[key]}</span>
            {:else if l.fetchedAt}
              <span class="meta" title="Read {when(l.fetchedAt)}"
                >{sizes[key].anime} anime · {sizes[key].manga} manga<span class="read">{` · ${ago(l.fetchedAt, now)}`}</span></span
              >
            {/if}
            <button class="icon" onclick={() => refresh([key])} disabled={key in busy} title="Read this account’s lists again" aria-label="Refresh {l.display}"
              >↻</button
            >
            <button class="icon" onclick={() => remove(key)} title="Take this account out" aria-label="Remove {l.display}">✕</button>
            {#if l.error && !busy[key]}<span class="error" data-test="account-error">{l.error}{l.fetchedAt ? ' Showing the list as last read.' : ''}</span>{/if}
            {#if l.note && !l.error && !busy[key]}<span class="note">{l.note}</span>{/if}
          </li>
        {/each}
        {#if filling}<li class="filling" data-test="filling"><span class="doing">{filling}</span></li>{/if}
      </ul>
    {/if}
  </section>

  {#if lists.length}
    <section class="filters">
      <div class="seg" role="group" aria-label="Kind">
        {#each KIND_CHOICES as [value, label] (value)}
          <button class:on={view.kind === value} onclick={() => setKind(value)} aria-pressed={view.kind === value}>{label}</button>
        {/each}
      </div>
      <input
        type="search"
        bind:value={ui.view.search}
        bind:this={searchBox}
        placeholder="Search any name of a title"
        aria-label="Search titles"
        title="Search every name a title goes by (press / to type here)"
        data-test="search"
      />
      {#if active.length > 1}
        <label
          >On
          <select bind:value={ui.view.min} data-test="min">
            {#each active.slice(1) as _, i (i)}<option value={i + 1}>at least {i + 1}</option>{/each}
            <option value={0}>every</option>
          </select>
          list{view.min === 1 ? '' : 's'}</label
        >
      {/if}
      <label
        >Average at least
        <select bind:value={ui.view.minAvg}>
          <option value={0}>any</option>
          {#each [5, 6, 7, 8, 9] as n (n)}<option value={n}>{n}</option>{/each}
        </select></label
      >
      <button
        class="fold"
        onclick={() => (showOptions = !showOptions)}
        aria-expanded={showOptions}
        aria-controls="options"
        title="Which of a title’s names show, and which statuses count as on a list"
        data-test="options-toggle"
        ><span class="twist">{showOptions ? '▾' : '▸'}</span> Options{#if optionsChanged}<i class="changed" title="Not as they start"></i>{/if}</button
      >
    </section>
    {#if showOptions}
      <section class="filters options" id="options" data-test="options">
        <label
          >Names in
          <select bind:value={ui.view.lang}>
            <option value="romaji">Japanese (romaji)</option>
            <option value="english">English</option>
          </select></label
        >
        <div class="counted" role="group" aria-label="Statuses that count as on a list">
          <span
            title="A title counts as on an account’s list only with one of these statuses. Planned is off to begin with: a title someone means to watch isn’t one they know."
            >Counts as on a list:</span
          >
          {#each STATUSES as s (s)}
            <label class="check st-{s}"
              ><input type="checkbox" checked={counted.has(s)} onchange={() => toggleCounted(s)} />{statusLabel(s, 'anime').replace(
                'Watching',
                'Current',
              )}</label
            >
          {/each}
        </div>
      </section>
    {/if}

    <div class="bar">
      <div class="tabs" role="tablist">
        <button
          role="tab"
          class:on={view.tab === 'overview'}
          aria-selected={view.tab === 'overview'}
          onclick={() => (ui.view.tab = 'overview')}
          data-test="tab-overview">Overview</button
        >
        <button
          role="tab"
          class:on={view.tab === 'titles'}
          aria-selected={view.tab === 'titles'}
          onclick={() => (ui.view.tab = 'titles')}
          data-test="tab-titles">Titles <span class="badge" data-test="count">{lines.length}</span></button
        >
      </div>
      <div class="picked" data-test="picked">
        {#each FACETS as f (f.id)}
          {#each view.pick[f.id] ?? [] as value (value)}
            <button class="chip on" style:--hue={hue(f.id)} onclick={() => togglePick(f.id, value)} title="Take this filter off">{f.one}: {value} ✕</button>
          {/each}
        {/each}
        {#each Object.entries(view.need) as [key, need] (key)}
          <button class="chip on" style:--hue={hue('pairs')} onclick={() => delete ui.view.need[key]} title="Take this filter off"
            >{need === 'yes' ? 'On' : 'Not on'} {named[key] ?? key}’s list ✕</button
          >
        {/each}
        {#if filtersOn()}<button class="link" onclick={clearFilters} data-test="clear">Clear filters</button>{/if}
      </div>
      {#if merged.matches.length}
        <button class="link" onclick={() => (showMatches = true)} data-test="open-matches"
          >{merged.matches.filter((m) => m.applied).length} matched by name{toReview ? `, ${toReview} to check` : ''}</button
        >
      {/if}
    </div>
  {/if}

  <div class="main" bind:this={main}>
    {#if !lists.length}
      <div class="empty">
        <h2>Add two or more accounts to see what they share</h2>
        <p
          >Paste profile links above (several at once is fine), or pick the site and type a name. Each account’s public anime and manga lists are read from its
          site.</p
        >
        <p>
          Titles are matched across the sites by their ids, so “Attack on Titan” on one account and “Shingeki no Kyojin” on another are one title. Nothing
          leaves this
          {desktop ? 'app' : 'page'} except the requests for the lists.
        </p>
      </div>
    {:else if !active.length}
      <div class="empty" data-test="all-off">
        <h2>Every account is turned off</h2>
        <p>Turn one on again to compare it: tick its box among the accounts.</p>
        {#if !showAccounts}<button onclick={() => (showAccounts = true)}>Show the accounts</button>{/if}
      </div>
    {:else if !merged.rows.length}
      <div class="empty" data-test="no-rows"><p>{working ? 'Reading the lists…' : 'No titles yet: the lists are empty or couldn’t be read.'}</p></div>
    {:else if view.tab === 'overview'}
      <Overview rows={merged.rows} lists={active} {lines} {filling} />
    {:else if !lines.length}
      <div class="empty" data-test="no-rows">
        <p>No title passes these filters.</p>
        <button onclick={clearFilters}>Clear filters</button>
      </div>
    {:else}
      <Titles lists={active} {lines} total={merged.rows.length} {go} openMatches={() => (showMatches = true)} />
    {/if}
  </div>
  <!-- (Screen readers hear a newer version from here: a notice that appears with its words isn't always read.) -->
  <span class="sr-only" aria-live="polite" data-test="update-said">{spoken}</span>
</div>

{#if showMatches}
  <Matches matches={merged.matches} {answer} open={go} close={() => (showMatches = false)} />
{/if}

{#if showAbout}
  <About start={showAbout} close={() => (showAbout = false)} {go} busy={working || !!filling} {saveNow} {say} />
{/if}

<Tip />

{#if dropping && !showAbout}
  <div class="drop" data-test="drop"><p>Drop a saved comparison (<code>.json</code>) to open it</p></div>
{/if}

{#if toast}
  <div class="toast" class:bad={toast.bad} role="status" data-test="toast">
    <span>{toast.said}</span>
    {#if toast.undo}
      <button
        class="undo"
        onclick={() => {
          toast?.undo?.();
          toast = null;
        }}
        data-test="undo">Undo</button
      >
    {/if}
    <button class="icon" onclick={() => (toast = null)} aria-label="Put this message away" title="Put this away">✕</button>
  </div>
{/if}

<style>
  .app {
    height: 100%;
    display: flex;
    flex-direction: column;
    padding: 12px 16px 0;
    gap: 10px;
  }
  .top {
    display: flex;
    align-items: center;
    gap: 6px 12px;
    flex-wrap: wrap;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    flex: none;
  }
  h1 {
    margin: 0;
    font-size: 20px;
    display: flex;
    align-items: center;
    gap: 8px;
    white-space: nowrap;
  }
  h1 span {
    background: linear-gradient(90deg, #8fb0ff, #ff9d78);
    background-clip: text;
    -webkit-background-clip: text;
    color: transparent;
  }
  .tag {
    color: var(--muted);
  }
  .actions {
    margin-left: auto;
    display: flex;
    gap: 6px;
  }
  /* A button that lays something out, or puts it away. */
  .fold {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    background: none;
    white-space: nowrap;
  }
  .fold[aria-expanded='true'] {
    background: var(--raised);
  }
  .fold.failed {
    border-color: var(--bad);
  }
  .fold .error {
    margin: 0;
  }
  .twist {
    color: var(--muted);
    font-size: 11px;
  }
  .sites {
    display: inline-flex;
    gap: 3px;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--muted);
  }
  .dot.mal {
    background: var(--mal);
  }
  .dot.kitsu {
    background: var(--kitsu);
  }
  .dot.anilist {
    background: var(--anilist);
  }
  /* An account that is turned off: a ring, not a dot. */
  .dot.off {
    background: none;
    box-shadow: inset 0 0 0 1.5px var(--muted);
    opacity: 0.7;
  }
  .changed {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--warn);
  }

  /* Laid out, the accounts never take more than some of the window: past that they scroll. */
  .accounts {
    max-height: 42vh;
    overflow: auto;
    flex: none;
  }
  .accounts form {
    display: flex;
    gap: 6px;
  }
  .accounts form input {
    flex: 1;
    min-width: 0;
  }
  .hint,
  .error,
  .note {
    margin: 6px 0 0;
    font-size: 13px;
  }
  .hint,
  .note {
    color: var(--muted);
  }
  .error {
    color: var(--bad);
  }
  .chips {
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 8px 0 0;
    padding: 0;
  }
  .chips li {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    background: var(--panel);
    border: 1px solid var(--line);
    border-left: 3px solid var(--line);
    border-radius: 8px;
    padding: 3px 6px 3px 9px;
    max-width: 100%;
  }
  .chips li.mal {
    border-left-color: var(--mal);
  }
  .chips li.kitsu {
    border-left-color: var(--kitsu);
  }
  .chips li.anilist {
    border-left-color: var(--anilist);
  }
  .chips li.failed {
    border-color: var(--bad);
  }
  /* An account's handle: dragged, it moves the account among the others. */
  .grip {
    margin-left: -5px;
    padding: 0 2px;
    border: none;
    background: none;
    color: var(--muted);
    font-size: 12px;
    letter-spacing: -2px;
    line-height: 1;
    cursor: grab;
    touch-action: none;
    opacity: 0.6;
  }
  .grip:hover,
  .grip:focus-visible {
    opacity: 1;
    color: var(--text);
  }
  .chips.dragging,
  .chips.dragging .grip {
    cursor: grabbing;
    user-select: none;
  }
  .chips li.dragged {
    border-color: var(--accent);
    background: var(--raised);
    box-shadow: 0 0 0 1px var(--accent);
  }
  /* Turned off: still here, but plainly not part of what's compared. */
  .chips li.off {
    border-style: dashed;
    background: none;
  }
  .chips li.off .site,
  .chips li.off a,
  .chips li.off .meta {
    opacity: 0.5;
  }
  .chips li.off a {
    text-decoration: line-through;
  }
  .chips input[type='checkbox'] {
    margin: 0;
    accent-color: var(--accent);
    cursor: pointer;
  }
  .tagged {
    padding: 0 6px;
    border: 1px solid var(--line);
    border-radius: 9px;
    color: var(--muted);
    font-size: 11px;
  }
  .chips li.filling {
    border-style: dashed;
    padding: 6px 10px;
  }
  .chips a {
    color: var(--text);
    font-weight: 600;
    text-decoration: none;
  }
  .chips a:hover {
    text-decoration: underline;
  }
  .chips .error,
  .chips .note {
    flex-basis: 100%;
    margin: 0 0 2px;
  }
  .meta,
  .doing {
    color: var(--muted);
    font-size: 12px;
  }
  .doing {
    color: var(--accent);
  }
  .icon {
    padding: 1px 7px;
    border-color: transparent;
    background: none;
    color: var(--muted);
  }
  /* ⓘ: its dot (a newer version is out) sits on its corner, so its width never changes. */
  .icon.about {
    position: relative;
    padding: 1px 5px;
  }
  .about .changed {
    position: absolute;
    top: 1px;
    right: 0;
  }

  /* A newer version is out: one line under the header, never wrapped. */
  .notice {
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    gap: 8px;
    flex: none;
    min-width: 0;
    padding: 4px 10px;
    background: var(--raised);
    border: 1px solid var(--accent);
    border-radius: 8px;
    font-size: 13px;
    /* (One button row tall, about 30px.) */
    line-height: 1.25;
  }
  .notice .words {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .notice .words.bad {
    color: var(--bad);
  }
  .notice > button {
    flex: none;
    white-space: nowrap;
    padding: 2px 8px;
  }
  .notice > .link {
    padding: 2px 0;
  }
  .notice > .x {
    margin-left: auto;
  }

  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 14px;
    align-items: center;
  }
  .filters label {
    color: var(--muted);
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .filters select {
    color: var(--text);
  }
  .filters input[type='search'] {
    flex: 1 1 120px;
    min-width: 0;
    max-width: 260px;
  }
  .filters.options {
    margin-top: -4px;
    padding: 7px 12px;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 8px;
  }
  .counted {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 10px;
    color: var(--muted);
  }
  .counted .check {
    gap: 4px;
  }

  .bar {
    display: flex;
    align-items: flex-end;
    gap: 14px;
    margin-bottom: -10px;
  }
  .tabs {
    display: flex;
    gap: 2px;
    flex: none;
  }
  .tabs button {
    border-radius: 8px 8px 0 0;
    border-bottom: none;
    padding: 7px 18px;
    background: none;
    color: var(--muted);
    font-weight: 600;
  }
  .tabs button.on {
    background: var(--panel);
    color: var(--text);
    border-color: var(--line);
    box-shadow: inset 0 2px 0 var(--accent);
  }
  .badge {
    margin-left: 4px;
    padding: 0 7px;
    border-radius: 10px;
    background: var(--raised);
    font-weight: 400;
    font-variant-numeric: tabular-nums;
  }
  .picked {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    align-items: center;
    padding-bottom: 6px;
    min-width: 0;
  }
  .link {
    background: none;
    border: none;
    padding: 0 0 6px;
    color: var(--accent);
    text-decoration: underline;
    flex: none;
  }
  .picked .link {
    padding: 0 4px;
    font-size: 12px;
  }

  .main {
    flex: 1;
    min-height: 0;
    overflow: auto;
    border: 1px solid var(--line);
    border-bottom: none;
    border-radius: 0 8px 0 0;
    background: var(--panel);
  }
  .main:has(:global(.overview)) {
    background: var(--bg);
  }
  .empty {
    max-width: 640px;
    margin: 48px auto;
    padding: 0 16px;
    color: var(--muted);
    text-align: center;
  }
  .empty h2 {
    color: var(--text);
    font-size: 18px;
  }

  .toast {
    position: fixed;
    left: 50%;
    bottom: 20px;
    transform: translateX(-50%);
    max-width: min(700px, 90vw);
    background: var(--raised);
    border: 1px solid var(--good);
    border-radius: 8px;
    padding: 8px 14px;
    z-index: 20;
    box-shadow: 0 6px 24px rgb(0 0 0 / 0.5);
    display: flex;
    align-items: flex-start;
    gap: 8px;
  }

  /* A narrow window: less around the edges, and only what's needed in each row. */
  @media (max-width: 700px) {
    .app {
      padding: 8px 8px 0;
      gap: 8px;
    }
    .bar {
      margin-bottom: -8px;
      gap: 8px;
    }
    .age {
      display: none;
    }
    .tabs button {
      padding: 6px 12px;
    }
    .actions button {
      padding: 4px 8px;
    }
  }
  /* A small window: the notice's short words. */
  @media (max-width: 520px), (max-height: 520px) {
    .notice {
      padding: 3px 8px;
      font-size: 12px;
    }
    .notice :global(.long) {
      display: none;
    }
  }
  @media (max-height: 520px) {
    .app {
      gap: 6px;
      padding-top: 6px;
    }
    .bar {
      margin-bottom: -6px;
    }
  }
  /* Over everything while a file is dragged over the window: where it can be let go. */
  .drop {
    position: fixed;
    inset: 10px;
    z-index: 40;
    display: grid;
    place-items: center;
    border: 2px dashed var(--accent);
    border-radius: 14px;
    background: rgb(12 14 22 / 0.86);
    pointer-events: none;
  }
  .drop p {
    margin: 0;
    font-size: 18px;
    font-weight: 600;
  }
  .toast .undo {
    flex: none;
    padding: 1px 10px;
    border-color: var(--accent);
    color: var(--accent);
    font-weight: 600;
  }
  .age {
    color: var(--muted);
    font-size: 12px;
    white-space: nowrap;
  }
  .toast.bad {
    border-color: var(--bad);
  }
</style>
