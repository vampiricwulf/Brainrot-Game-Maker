<!--
  📊 Stats & items: the game's player stats (HP, Gold, Vibes… host-defined), the item catalog, and shops. Used by
  every round: the players' cards and menus, the player sheet and the shop; the score plates show the counters marked for
  them and the items held, and RPG and board game rounds their stats strip.
-->
<script lang="ts">
  import PageHeader from './PageHeader.svelte';
  import { tick } from 'svelte';
  import { app, toast } from '../lib/app.svelte';
  import { announce } from '../lib/announce';
  import { tell } from '../lib/ask.svelte';
  import { flash, take } from '../lib/nav.svelte';
  import { step } from '../lib/history.svelte';
  import { DragOrder, rowKeys } from '../lib/dragorder.svelte';
  import { copyItem, copyShop, copyStat, moveTo } from '../lib/listedit';
  import { dropMenu, menuItem, menuOf, showMenu, type MenuEntry } from '../lib/menustate.svelte';
  import RowTools from './RowTools.svelte';
  import { isTextField } from '../lib/undokeys';
  import { pickFile, readTextFile, safeFilename, saveFile, savedWhere } from '../lib/fileio';
  import { readItemsCsv } from '../lib/itemcsv';
  import { newId, ROUND_RULES, type ItemDef, type RoundRules, type Shop, type StatField, type Wearable } from '../lib/model';
  import { allWorldsAsOne } from '../lib/rpg';
  import { allActions, worldObjects } from '../lib/refs';
  import {
    currencyFields,
    newStatField,
    playerFields,
    setStatOwner,
    setStatType,
    STAT_PRESETS,
    counterName,
    shopCurrency,
    shopCurrencyGone,
    SCORE_CURRENCY,
    statColor,
    statRangeProblem,
  } from '../lib/toolset';
  import { itemVisibility, setItemSeenBy, setStatShows, setStatWhere, statShows, statWhere, type StatShows } from '../lib/visibility';
  import { mediaUrls } from '../lib/media.svelte';
  import MediaPicker from './slide/MediaPicker.svelte';
  import ColorBox from '../lib/ColorBox.svelte';
  import { mediaDrop } from '../lib/mediadrop';
  import ActionListEditor from './rpg/ActionListEditor.svelte';
  import WornLookEditor from './WornLookEditor.svelte';
  import StatStartInput from './StatStartInput.svelte';
  import { setOwnStart } from '../play/roster';

  const game = $derived(app.game);
  let iconFor = $state<string | null>(null);
  let openItem = $state<string | null>(null);
  /** What an item's ▸ More holds, for its folded button ("description, 2 on use"). */
  const inMore = (it: ItemDef): string =>
    [
      it.description?.trim() ? 'description' : '',
      it.hostNotes?.trim() ? 'notes' : '',
      it.onUse?.length ? `${it.onUse.length} on use` : '',
      it.wearable ? 'worn look' : '',
    ]
      .filter(Boolean)
      .join(', ');
  // An undo or redo of an item's settings opens them.
  const handled = { seq: 0 };
  $effect(() => {
    const place = take(handled);
    if (place?.tab === 'stats' && place.item) openItem = place.item;
  });

  /** A stat, item or shop just added: the typing goes to its name (selected, to type over). */
  function focusName(kind: Kind, id: string): void {
    void tick().then(() => {
      const el = document.querySelector<HTMLInputElement>(`[data-place="${kind}:${id}"] input.name`);
      el?.focus();
      el?.select();
    });
  }

  /** A new stat's colors, in turn: the first one no stat has yet (white blends into the plates). */
  const STAT_COLORS = ['#f58231', '#3cb44b', '#4363d8', '#911eb4', '#f032e6', '#46f0f0', '#e6194b', '#ffe119'];
  /**
   * ＋ Add a stat: a number in the next color. In a game with no RPG or board game round (where the stats strip is),
   * it starts on the plates too, so it shows on stream somewhere from the first.
   */
  function freshStat(): StatField {
    const f = newStatField(`Stat ${(game.statFields?.length ?? 0) + 1}`);
    const used = new Set((game.statFields ?? []).map((x) => x.color?.toLowerCase()));
    f.color = STAT_COLORS.find((c) => !used.has(c)) ?? STAT_COLORS[(game.statFields?.length ?? 0) % STAT_COLORS.length];
    if (!game.rounds.some((r) => r.mode === 'rpg' || r.mode === 'boardgame')) f.onPlates = true;
    return f;
  }

  function addField(f: StatField): void {
    game.statFields = [...(game.statFields ?? []), f];
    focusName('stat', f.id);
  }

  // Deleting is done at once: the note at the bottom offers Undo.
  function removeField(f: StatField): void {
    // Shops that charged it say so (and charge the first other currency, or points, until one is picked).
    const shops = (game.shops ?? []).filter((s) => s.currency === f.id).map((s) => `“${s.name}”`);
    const also = shops.length
      ? ` · shop${shops.length === 1 ? '' : 's'} ${shops.join(', ')} charged it: pick what ${shops.length === 1 ? 'it charges' : 'they charge'}`
      : '';
    step(`Deleted stat “${f.name}”${also}`, () => (game.statFields = (game.statFields ?? []).filter((x) => x.id !== f.id)), { notify: true });
  }

  function addItem(): ItemDef {
    const it: ItemDef = { id: newId(), name: `Item ${(game.items?.length ?? 0) + 1}`, stackable: true, price: 1 };
    game.items = [...(game.items ?? []), it];
    openItem = it.id;
    focusName('item', it.id);
    return it;
  }

  function removeItem(it: ItemDef): void {
    const shops = (game.shops ?? []).filter((s) => s.stock.some((x) => x.item === it.id)).length;
    const also = shops ? ` · also from ${shops} shop${shops === 1 ? '' : 's'}` : '';
    step(
      `Deleted item “${it.name}”${also}`,
      () => {
        game.items = (game.items ?? []).filter((x) => x.id !== it.id);
        for (const s of game.shops ?? []) s.stock = s.stock.filter((x) => x.item !== it.id);
        // Objects that were it are picked up by their own name now; buttons that gave or took it have nothing chosen.
        for (const w of game.worlds ?? []) for (const el of worldObjects(w)) if (el.role?.class === 'item' && el.role.item === it.id) el.role.item = undefined;
        for (const a of allActions(game)) if (a.do === 'item' && a.item === it.id) a.item = '';
      },
      { notify: true },
    );
  }

  /** Tags are typed as a list, "poisoned, cursed" (read when the field is left, so a comma being typed stays put). */
  const tagList = (v: string) => [
    ...new Set(
      v
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ];

  /** Whether a shop has items left to sell (each item once, with its own price and stock). */
  function unstocked(s: Shop): boolean {
    return !!game.items?.some((it) => !s.stock.some((x) => x.item === it.id));
  }

  function addShop(): void {
    const s: Shop = { id: newId(), name: `Shop ${(game.shops?.length ?? 0) + 1}`, currency: currencyFields(game)[0]?.id, stock: [] };
    game.shops = [...(game.shops ?? []), s];
    focusName('shop', s.id);
  }

  function removeShop(s: Shop): void {
    step(`Deleted shop “${s.name}”`, () => (game.shops = (game.shops ?? []).filter((x) => x.id !== s.id)), { notify: true });
  }

  /** Sell these items here too (each item once per shop). */
  function stock(s: Shop, items: ItemDef[]): void {
    if (!items.length) return;
    const what = items.length === 1 ? `“${items[0].name}”` : `${items.length} items`;
    step(`Selling ${what} in shop “${s.name}”`, () => {
      for (const it of items) if (!s.stock.some((x) => x.item === it.id)) s.stock.push({ item: it.id, qty: null });
    });
  }

  const secretItem = (it: ItemDef): boolean => itemVisibility(it).who === 'host';

  /** What a shop can sell yet, under its button, and all of them at once. */
  function stockMenu(e: MouseEvent, s: Shop): void {
    const left = (game.items ?? []).filter((it) => !s.stock.some((x) => x.item === it.id));
    const open = left.filter((it) => !secretItem(it));
    dropMenu(e, [
      // (A 🔒 host-only item sells as "🔒 Item 1" on stream: picked one by one, never by ＋ Add everything.)
      ...left.map((it) => ({ label: secretItem(it) ? `🔒 ${it.name} (sold as a mystery item)` : it.name, onclick: () => stock(s, [it]) })),
      ...(open.length > 1
        ? [{ sep: true as const }, { label: '＋ Add everything', onclick: () => stock(s, open), hint: `${open.length} items (not the 🔒 host-only ones)` }]
        : []),
    ]);
  }

  // ---------- Order, copies and the rows' menus ----------

  type Kind = 'stat' | 'item' | 'shop';
  type Row = StatField | ItemDef | Shop;
  const KEY = { stat: 'statFields', item: 'items', shop: 'shops' } as const;
  const listOf = (kind: Kind): Row[] => game[KEY[kind]] ?? [];

  /** Move a stat, item or shop from `from` to `to`: the order players see them in (▲▼ in its menu, Alt+↑/↓, a drag). */
  function move(kind: Kind, from: number, to: number): void {
    const list = listOf(kind);
    const x = list[from];
    if (!x || to < 0 || to >= list.length || to === from) return;
    step(`Moved ${kind} “${x.name}” ${to < from ? 'up' : 'down'}`, () => moveTo(list, from, to));
    announce(`${kind[0].toUpperCase()}${kind.slice(1)} “${x.name}” moved to ${to + 1} of ${list.length}`);
  }

  /** A copy right after it, with fresh ids (an item's buttons and pop-ups too); players' values stay with the original. */
  function duplicate(kind: Kind, x: Row): void {
    const list = listOf(kind);
    const names = list.map((r) => r.name);
    const copy = kind === 'stat' ? copyStat(x as StatField, names) : kind === 'item' ? copyItem(x as ItemDef, names) : copyShop(x as Shop, names);
    step(`Duplicated ${kind} “${x.name}”`, () => {
      const next = [...list];
      next.splice(list.indexOf(x) + 1, 0, copy);
      if (kind === 'stat') game.statFields = next as StatField[];
      else if (kind === 'item') game.items = next as ItemDef[];
      else game.shops = next as Shop[];
    });
    if (kind === 'item' && openItem === x.id) openItem = copy.id;
    flash(`${kind}:${copy.id}`);
  }

  function remove(kind: Kind, x: Row): void {
    if (kind === 'stat') removeField(x as StatField);
    else if (kind === 'item') removeItem(x as ItemDef);
    else removeShop(x as Shop);
  }

  /** A row's menu: its ⋯, a right-click on it (not in a text box, which keeps the browser's own) or Shift+F10 in it. */
  function rowItems(kind: Kind, x: Row, i: number): MenuEntry[] {
    const n = listOf(kind).length;
    return menuOf({
      heading: x.name,
      duplicate: menuItem.duplicate(() => duplicate(kind, x)),
      move: [menuItem.up(() => move(kind, i, i - 1), { disabled: i === 0 }), menuItem.down(() => move(kind, i, i + 1), { disabled: i === n - 1 })],
      delete: menuItem.delete(kind, () => remove(kind, x), { keys: false }),
    });
  }
  function rowMenu(e: MouseEvent, kind: Kind, x: Row, i: number): void {
    if (!isTextField(e.target)) showMenu(e, rowItems(kind, x, i));
  }

  const drags = { stat: new DragOrder(), item: new DragOrder(), shop: new DragOrder() };

  /** A shop's row being dragged, and the item icon dragged onto a shop (to sell it there). */
  const wares = new DragOrder();
  let iconDrag = $state<string | null>(null);

  // Rows for sale have no id of their own: each row object gets one while it's shown, so it keeps its place.
  const wareIds = new WeakMap<object, string>();
  function wareId(x: object): string {
    let id = wareIds.get(x);
    if (!id) wareIds.set(x, (id = newId()));
    return id;
  }

  const wareName = (s: Shop, i: number) => game.items?.find((it) => it.id === s.stock[i]?.item)?.name ?? 'item';

  function moveWare(s: Shop, from: number, to: number): void {
    if (to < 0 || to >= s.stock.length || to === from) return;
    step(`Moved “${wareName(s, from)}” ${to < from ? 'up' : 'down'} in shop “${s.name}”`, () => moveTo(s.stock, from, to));
  }

  /** Done at once (the item stays in the game): the note at the bottom offers Undo. */
  function unstock(s: Shop, i: number): void {
    step(`Stopped selling “${wareName(s, i)}” in shop “${s.name}”`, () => s.stock.splice(i, 1), { notify: true });
  }

  /** A row a shop sells: move it, or stop selling it (its ⋯, a right-click not in its boxes). Each item is sold once, so no copy. */
  function wareItems(s: Shop, i: number): MenuEntry[] {
    return menuOf({
      heading: wareName(s, i),
      move: [
        menuItem.up(() => moveWare(s, i, i - 1), { disabled: i === 0 }),
        menuItem.down(() => moveWare(s, i, i + 1), { disabled: i === s.stock.length - 1 }),
      ],
      // (Off this shop: the item stays in the game.)
      delete: { label: '🗑 Remove from shop', onclick: () => unstock(s, i) },
    });
  }
  function wareMenu(e: MouseEvent, s: Shop, i: number): void {
    if (!isTextField(e.target)) showMenu(e, wareItems(s, i));
  }

  // CSV: name, price, stackable, slot, description (the columns a spreadsheet of items usually has).
  const csvCell = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  /** Saved like the game's own files (BrainrotSaves in the desktop app, a download in a browser). */
  async function exportCsv(): Promise<void> {
    const rows = [
      ['name', 'price', 'stackable', 'wearable', 'description'],
      ...(game.items ?? []).map((i) => [i.name, i.price ?? '', i.stackable ? 'yes' : 'no', i.wearable?.slot ?? '', i.description ?? '']),
    ];
    const name = `${safeFilename(game.title)}-items.csv`;
    try {
      toast(savedWhere(await saveFile(name, new Blob([rows.map((r) => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv' })), name));
    } catch (e) {
      void tell('Export failed: ' + (e as Error).message);
    }
  }

  async function importCsv(): Promise<void> {
    const file = await pickFile('.csv,text/csv');
    if (!file) return;
    const { items, badPrices } = readItemsCsv(await readTextFile(file));
    let added = 0;
    step(`Imported items from “${file.name}”`, () => {
      for (const row of items) {
        const existing = game.items?.find((i) => i.name.toLowerCase() === row.name.toLowerCase());
        const it: ItemDef = existing ?? { id: newId(), name: row.name, stackable: true };
        if (row.price !== undefined) it.price = row.price;
        if (row.stackable !== undefined) it.stackable = row.stackable;
        // (Its worn look, picture and place on the avatar, stays: only the slot is the file's.)
        if (row.slot) it.wearable = { ...it.wearable, slot: row.slot };
        if (row.description) it.description = row.description;
        if (!existing) {
          game.items = [...(game.items ?? []), it];
          added++;
        }
      }
    });
    const read = items.length;
    // (A price that isn't a number, "8 gold", is left out: said here, so it isn't missed.)
    const shown =
      badPrices
        .slice(0, 3)
        .map((p) => `“${p}”`)
        .join(', ') + (badPrices.length > 3 ? '…' : '');
    const bad = badPrices.length ? ` · ${badPrices.length} price${badPrices.length === 1 ? '' : 's'} couldn’t be read (${shown}): a number, like 12` : '';
    toast(
      read
        ? `Imported ${read} item${read === 1 ? '' : 's'}: ${added} new, ${read - added} updated${bad}`
        : `No items in “${file.name}” (a column of names, with price, stackable, wearable and description if you like)`,
    );
  }

  /** A tick a stat keeps only while it's on (left out when off, as loading the game keeps it). */
  function setTick(f: StatField, key: 'neverDown', on: boolean): void {
    if (on) f[key] = true;
    else delete f[key];
  }

  /**
   * A number's or Yes/no stat's "Shows" choices, in its words (visibility.ts's statShows: who sees it and whether it's
   * on the score plates, one select). A game's or an opponent's counter has one value: a plate of its own, or not.
   */
  const SHOWS: [StatShows, string][] = [
    ['plates', 'On the plates and the stats strip'],
    ['plates-sheet', 'On the plates, the player sheet otherwise'],
    ['hud', 'On the stats strip (RPG and board game rounds)'],
    ['sheet', 'Only on the player sheet'],
    ['hidden', '🔒 Host only'],
  ];
  const COUNTER_SHOWS: [StatShows, string][] = [
    ['plates', 'On a plate of its own'],
    ['hud', 'Everyone sees it'],
    ['hidden', '🔒 Host only'],
  ];
  const showsWords = (f: StatField, v: StatShows) => (f.owner ? COUNTER_SHOWS : SHOWS).find(([k]) => k === v)?.[1] ?? v;
  /** Its "Shows" picked: who sees it and the plates together, one step. */
  function setShows(f: StatField, v: StatShows): void {
    if (v === statShows(f)) return;
    step(`Stat “${f.name}” shows: ${showsWords(f, v).replace('🔒 ', '').toLowerCase()}`, () => setStatShows(f, v));
  }

  /** The counters on the score plates (as viewers see them: never a host-only one), the players' and the game's own plates. */
  const onPlates = $derived((game.statFields ?? []).filter((f) => f.onPlates && (f.type === 'number' || f.type === 'checkbox') && statShows(f) !== 'hidden'));
  /** The 🔒 host-only stats each player has their own of: their own starting values are set here (one window leaves them off ▶ Play). */
  const hostOnlyStarts = $derived(playerFields(game).filter((f) => statWhere(f) === 'hidden'));
  /** The rounds whose ⚖ This round's rules make a counter the big number on the plates, and which. */
  const headlines = $derived(
    game.rounds.flatMap((r) => {
      const id = ROUND_RULES[r.mode]?.includes('headline') ? (r as RoundRules).headline : undefined;
      if (!id) return [];
      // (As the round's option says: one it can't be, host only or not a number of each player's own, isn't shown.)
      const f = game.statFields?.find((x) => x.id === id);
      const ok = f && !f.owner && f.type === 'number' && statWhere(f) !== 'hidden';
      return [{ round: r.name, counter: !f ? '⚠ a deleted counter' : ok ? f.name : `⚠ ${f.name} (can’t be shown: the score shows)` }];
    }),
  );
</script>

{#snippet grip(kind: Kind, id: string, what: string)}
  <span
    class="drag-grip"
    draggable="true"
    ondragstart={(e) => drags[kind].start(e, id, (e.currentTarget as HTMLElement).closest('.drag-row'))}
    ondragend={() => drags[kind].end()}
    aria-hidden="true"
    title="Drag to reorder {what} (or Alt+↑/↓) · right-click for more">⋮⋮</span
  >
{/snippet}

<PageHeader
  title="Stats & items"
  sub="Stats and counters, the item catalog and shops, for every round (players’ cards, sheets and score plates show them; RPG and board game rounds have a stats strip too). Nothing is enforced: every number can be changed in play."
/>

<section>
  <h3>Stats and counters</h3>
  <p class="hint sub">
    A number stat is a counter: it can go on the score plates, be a round’s big number on them, or be what shops charge. Each player has their own, or the whole
    game (a pot) or an opponent (a boss’s HP) has one.
  </p>
  {#if !game.statFields?.length}
    <p class="hint">No stats yet. Start with a preset or make your own:</p>
  {/if}
  <div class="presets">
    {#each STAT_PRESETS as p (p.label)}
      {@const name = counterName(p.make())}
      {@const added = game.statFields?.some((f) => counterName(f).trim().toLowerCase() === name.toLowerCase())}
      <button class="small" onclick={() => addField(p.make())} disabled={added} title={added ? `This game has a stat called ${name}` : undefined}
        >＋ {p.label}</button
      >
    {/each}
    <button class="small" onclick={() => addField(freshStat())}>＋ Add a stat</button>
  </div>
  <!-- A list only with rows in it (one that's empty, or holds only "No items yet", misleads a screen reader). -->
  <div class="list stat-list" role={game.statFields?.length ? 'list' : undefined} aria-label={game.statFields?.length ? 'Stats' : undefined}>
    {#each game.statFields ?? [] as f, i (f.id)}
      {@const line = drags.stat.lineAt(f.id)}
      <div
        class="field-row drag-row"
        class:drop-before={line === 'before'}
        class:drop-after={line === 'after'}
        class:dragging={drags.stat.dragging === f.id}
        data-place="stat:{f.id}"
        role="listitem"
        ondragover={(e) => drags.stat.over(e, f.id)}
        ondrop={(e) => {
          const m = drags.stat.drop(
            e,
            listOf('stat').map((x) => x.id),
          );
          if (m) move('stat', m.from, m.to);
        }}
        oncontextmenu={(e) => rowMenu(e, 'stat', f, i)}
        use:rowKeys={{ move: (d) => move('stat', i, i + d), duplicate: () => duplicate('stat', f), menu: () => rowItems('stat', f, i) }}
      >
        {@render grip('stat', f.id, 'stats')}
        <input class="name" bind:value={f.name} aria-label="Stat name" />
        <label class="field kind"
          >Kind<select bind:value={() => f.type, (v) => setStatType(game, f, v)} aria-label="{f.name} kind">
            <option value="number">Number (a counter)</option>
            <option value="text">Text</option>
            <option value="checkbox">Yes/no</option>
            <option value="tags">Tags</option>
          </select></label
        >
        <!-- What the type needs goes on a line of its own (see .field-row), so every row's audience, color and 🗑 line up. -->
        <div class="by-type">
          <!-- Whose it is: each player's (or team's) own, or one value for the whole game, or an opponent's (a boss's HP). -->
          <label class="field"
            >Owner<select
              value={f.owner ?? ''}
              onchange={(e) => setStatOwner(game, f, (e.currentTarget.value || undefined) as StatField['owner'])}
              aria-label="{counterName(f)}: whose it is"
              title="Each player (or team) has their own; or the whole game has one (a pot), or an opponent everyone plays against (a boss’s HP): those two get a plate of their own"
            >
              <option value="">Each player or team</option>
              <option value="game">The game</option>
              <option value="opponent">An opponent</option>
            </select></label
          >
          {#if f.owner === 'opponent'}
            <label class="field"
              >Opponent<input
                class="opp"
                value={f.opponent ?? ''}
                placeholder="The Boss"
                oninput={(e) => {
                  const v = e.currentTarget.value;
                  if (v.trim()) f.opponent = v;
                  else delete f.opponent;
                }}
                aria-label="{counterName(f)}: the opponent’s name"
              /></label
            >
          {/if}
          {#if f.type === 'number'}
            <!-- A number counts as it's typed; an emptied box (or a "-" on its way to a number) keeps what it was until it's
                 left: Start then shows its number again, Min and Max have no limit. -->
            <label class="field"
              >Start<input
                type="number"
                class="n"
                value={Number(f.start ?? 0)}
                oninput={(e) => e.currentTarget.value !== '' && (f.start = +e.currentTarget.value)}
                onchange={(e) => e.currentTarget.value === '' && (e.currentTarget.value = String(Number(f.start ?? 0)))}
              /></label
            >
            <label class="field"
              >Min<input
                type="number"
                class="n"
                value={f.min ?? ''}
                oninput={(e) => e.currentTarget.value !== '' && (f.min = +e.currentTarget.value)}
                onchange={(e) => e.currentTarget.value === '' && (f.min = undefined)}
              /></label
            >
            <label class="field"
              >Max<input
                type="number"
                class="n"
                value={f.max ?? ''}
                oninput={(e) => e.currentTarget.value !== '' && (f.max = +e.currentTarget.value)}
                onchange={(e) => e.currentTarget.value === '' && (f.max = undefined)}
              /></label
            >
            <!-- (A stat without a display shows as a number: showing the field doesn't fill it in.) -->
            <label class="field"
              >Shown as<select bind:value={() => f.display ?? 'counter', (v) => (f.display = v)} aria-label="{f.name} shown as">
                <option value="counter">Number</option>
                <option value="bar">Bar</option>
                <option value="hearts">Hearts</option>
              </select></label
            >
            <!-- (Only a number each player has their own of: one value isn't anyone's to spend.) -->
            {#if !f.owner}<label class="check small" title="Shops can charge it, and an RPG screen's coins add to it"
                ><input type="checkbox" bind:checked={f.currency} /> Spent in shops</label
              >{/if}
            <input
              class="sym"
              bind:value={f.symbol}
              placeholder={f.currency && !f.owner ? '🪙' : 'Symbol'}
              aria-label="{f.name} symbol"
              title="Shown before the number, e.g. 🪙 or $"
            />
            <label class="check small" title="Judging and wheels, dice and buttons never lower it; spending, an item’s Use and your own − still do"
              ><input type="checkbox" checked={!!f.neverDown} onchange={(e) => setTick(f, 'neverDown', e.currentTarget.checked)} data-never-down /> Never goes down
              from play</label
            >
            {#if statRangeProblem(f)}<span class="warn small" data-warn="range">⚠ {statRangeProblem(f)}</span>{/if}
          {:else if f.type === 'text'}
            <label class="field">Start<input value={String(f.start ?? '')} oninput={(e) => (f.start = e.currentTarget.value)} /></label>
          {:else if f.type === 'checkbox'}
            <label class="check small"
              ><input type="checkbox" checked={f.start === true} onchange={(e) => (f.start = e.currentTarget.checked)} /> Starts as yes</label
            >
          {:else}
            <label class="field">
              Start
              <input
                value={Array.isArray(f.start) ? f.start.join(', ') : ''}
                onchange={(e) => (f.start = tagList(e.currentTarget.value))}
                placeholder="e.g. poisoned, cursed"
              />
            </label>
          {/if}
        </div>
        <!-- (Set through visibility.ts. A number or a Yes/no: who sees it and the score plates in one select (the plates are
             on stream: a host-only one is never there); a game's or an opponent's counter has no strip or sheet of its own,
             only a plate of its own. Text and tags never go on the plates.) -->
        {#if f.type === 'number' || f.type === 'checkbox'}
          <label
            class="field who"
            title={f.owner
              ? 'A plate of its own after the players’ (in every round), or everyone sees it (its chip, its changes), or only you'
              : 'The score plates (in every round), the stats strip (RPG and board game rounds), the player sheet, or only you'}
            >Shows<select
              value={statShows(f)}
              onchange={(e) => setShows(f, e.currentTarget.value as StatShows)}
              aria-label="{counterName(f)}: where it shows"
              data-shows
            >
              {#each f.owner ? COUNTER_SHOWS : SHOWS as [v, words] (v)}<option value={v}>{words}</option>{/each}
            </select></label
          >
        {:else}
          <label class="field who"
            >Who sees it<select bind:value={() => statWhere(f), (v) => setStatWhere(f, v)} aria-label="{f.name}: who sees it">
              <option value="hud">{f.owner ? 'Everyone' : 'On the stats strip'}</option>
              {#if !f.owner || statWhere(f) === 'sheet'}<option value="sheet">Only on the player sheet</option>{/if}
              <option value="hidden">🔒 Host only</option>
            </select></label
          >
        {/if}
        <ColorBox value={statColor(f)} oninput={(e) => (f.color = e.currentTarget.value)} aria-label="{f.name} color" />
        <RowTools menu={() => rowItems('stat', f, i)} name={f.name} remove={() => removeField(f)} deleteLabel="Delete {f.name}" size="tiny" />
      </div>
    {/each}
  </div>
  <!-- (A game's or an opponent's counter has one value: no player starts with their own. Each player's own starting
       values are set beside their row on the ▶ Play screen; a 🔒 host-only stat's here too, as that screen is on stream
       in one window and leaves them out.) -->
  {#if playerFields(game).length}
    <p class="hint" data-starts-pointer>
      Start is where every player starts. One who starts elsewhere (“all mammals start with 4 gold”): ▶ Play › 👥 Players › ± Starting values.
    </p>
  {/if}
  {#if hostOnlyStarts.length && game.players.length}
    <details class="host-starts" data-host-starts>
      <summary>🔒 Host-only starting values (left out of ± Starting values in one window, which is on stream)</summary>
      {#each game.players as p (p.id)}
        <div class="start-row">
          <span class="who" style:color={p.color} dir="auto">● {p.name}</span>
          {#each hostOnlyStarts as f (f.id)}
            <StatStartInput field={f} value={p.stats?.[f.id]} label="{p.name} starting {f.name}" onset={(v) => setOwnStart(game.players, p.id, f.id, v)} />
          {/each}
        </div>
      {/each}
    </details>
  {/if}
</section>

<section class="plates-block" data-plates-block>
  <h3>Score plates</h3>
  <!-- (Left out: items and the counters set to show on the plates. The plates are on stream: nothing host only shows there.) -->
  <label class="field plates" title="What the players’ score plates show under the score, in every round (the stage keeps its size)"
    >The score plates show<select
      value={game.settings.plates ?? ''}
      onchange={(e) => {
        const v = e.currentTarget.value;
        if (v === 'none' || v === 'items') game.settings.plates = v;
        else delete game.settings.plates;
      }}
      data-plates-show
    >
      <option value="">Items held and the counters shown on the plates</option>
      <option value="items">Items held only</option>
      <option value="none">Nothing but the score</option>
    </select></label
  >
  <p class="hint" data-plates-counters>
    {#if onPlates.length}
      On the plates{game.settings.plates ? ' (not while they show ' + (game.settings.plates === 'items' ? 'items only' : 'nothing but the score') + ')' : ''}:
      {#each onPlates as f (f.id)}<span class="chip" style:border-color={statColor(f)}
          >{f.symbol ? `${f.symbol} ` : ''}{f.name}{f.owner ? ' · its own plate' : ''}</span
        >{' '}{/each}
    {:else}
      No counter is on the plates: a stat’s Shows puts it there.
    {/if}
  </p>
  <p class="hint" data-plates-headlines>
    {#if headlines.length}
      The big number instead of the score (⚖ This round’s rules): {headlines.map((h) => `${h.round}: ${h.counter}`).join(' · ')}.
    {:else}
      The big number on the plates is the score; a round’s ⚖ This round’s rules can make it one of the players’ counters instead.
    {/if}
  </p>
</section>

<section>
  <h3>Items</h3>
  <div class="row actions">
    <button onclick={addItem}>＋ Add item</button>
    <button class="ghost" onclick={importCsv} title="Columns: name, price, stackable, wearable, description">📥 Import CSV…</button>
    <button class="ghost" onclick={exportCsv} disabled={!game.items?.length}>⬇ Export CSV</button>
  </div>
  <div class="list" role={game.items?.length ? 'list' : undefined} aria-label={game.items?.length ? 'Items' : undefined}>
    {#each game.items ?? [] as it, i (it.id)}
      {@const line = drags.item.lineAt(it.id)}
      <div
        class="item drag-row"
        class:drop-before={line === 'before'}
        class:drop-after={line === 'after'}
        class:dragging={drags.item.dragging === it.id}
        data-place="item:{it.id}"
        role="listitem"
        ondragover={(e) => drags.item.over(e, it.id)}
        ondrop={(e) => {
          const m = drags.item.drop(
            e,
            listOf('item').map((x) => x.id),
          );
          if (m) move('item', m.from, m.to);
        }}
        oncontextmenu={(e) => rowMenu(e, 'item', it, i)}
        use:rowKeys={{ move: (d) => move('item', i, i + d), duplicate: () => duplicate('item', it), menu: () => rowItems('item', it, i) }}
      >
        <div class="item-row">
          {@render grip('item', it.id, 'items')}
          <div class="pop">
            <button
              class="icon"
              onclick={() => (iconFor = it.id)}
              use:mediaDrop={{ kind: 'image', onpick: (id) => (it.icon = id) }}
              aria-label="Icon for {it.name}"
              title="Icon (or drop a picture here) · drag it onto a shop to sell it there"
              draggable="true"
              ondragstart={(e) => {
                iconDrag = it.id;
                e.dataTransfer?.setData('text/x-item', it.id);
                if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
              }}
              ondragend={() => (iconDrag = null)}
            >
              {#if it.icon && mediaUrls[it.icon]}<img src={mediaUrls[it.icon]} alt="" draggable="false" />{:else}📦{/if}
            </button>
            {#if iconFor === it.id}<MediaPicker kind="image" onpick={(id) => ((it.icon = id), (iconFor = null))} onclose={() => (iconFor = null)} />{/if}
          </div>
          <input class="name" bind:value={it.name} aria-label="Item name" />
          <label class="field"
            >Price<input
              type="number"
              class="n"
              min="0"
              value={it.price ?? ''}
              oninput={(e) => (it.price = e.currentTarget.value === '' ? undefined : Math.max(0, +e.currentTarget.value || 0))}
            /></label
          >
          <label class="check small"><input type="checkbox" bind:checked={it.stackable} /> Stacks</label>
          <select
            value={it.wearable?.slot ?? ''}
            onchange={(e) => {
              const slot = e.currentTarget.value as Wearable['slot'] | '';
              // Changing the slot keeps the picture; its position goes back to the new slot's.
              it.wearable = slot ? { slot, image: it.wearable?.image } : undefined;
              if (slot) openItem = it.id;
            }}
            aria-label="{it.name} worn on"
          >
            <option value="">Not worn</option>
            <option value="head">Worn on the head</option>
            <option value="hand">Held</option>
            <option value="body">Worn on the body</option>
            <option value="badge">Badge</option>
          </select>
          <!-- (Set through visibility.ts. 🔒 Host only: viewers see "an item", never its name.) -->
          <select
            value={itemVisibility(it).who}
            onchange={(e) => setItemSeenBy(it, e.currentTarget.value === 'host' ? 'host' : 'everyone')}
            aria-label="{it.name}: who sees it"
            title="🔒 Host only: viewers see “an item” where it’s held, never its name"
          >
            <option value="everyone">Everyone sees it</option>
            <option value="host">🔒 Host only</option>
          </select>
          <!-- (Folded, it says what it holds.) -->
          <button
            class="ghost small"
            onclick={() => (openItem = openItem === it.id ? null : it.id)}
            aria-expanded={openItem === it.id}
            title={inMore(it) ? `Its ${inMore(it)}` : 'Its description, host notes, what Use does and its worn look'}
            >{openItem === it.id ? '▾' : '▸'} More{#if inMore(it) && openItem !== it.id}<span class="muted">{' '}· {inMore(it)}</span>{/if}</button
          >
          <RowTools menu={() => rowItems('item', it, i)} name={it.name} remove={() => removeItem(it)} deleteLabel="Delete {it.name}" />
        </div>
        {#if openItem === it.id}
          <div class="more">
            <label class="field">Description (on its card)<textarea rows="2" bind:value={it.description}></textarea></label>
            <label class="field">Host notes (off stream, except in a single window)<textarea rows="2" bind:value={it.hostNotes}></textarea></label>
            <div class="hint">"Use" in play runs:</div>
            <ActionListEditor bind:actions={it.onUse} world={allWorldsAsOne(game)} askLabel="Whoever uses it" />
            {#if it.wearable}
              {@const worn = it as ItemDef & { wearable: Wearable }}
              <div class="hint">Worn look (how it shows on the avatar when equipped):</div>
              <WornLookEditor item={worn} />
            {/if}
          </div>
        {/if}
      </div>
    {:else}
      <p class="hint">No items yet.</p>
    {/each}
  </div>
</section>

<section>
  <h3>Shops</h3>
  <div class="row"><button onclick={addShop}>＋ Add shop</button></div>
  <div class="list" role={game.shops?.length ? 'list' : undefined} aria-label={game.shops?.length ? 'Shops' : undefined}>
    {#each game.shops ?? [] as s, si (s.id)}
      <!-- What the shop charges: with its currency stat deleted, that's the first currency (or points). -->
      {@const cur = shopCurrency(game, s)}
      {@const line = drags.shop.lineAt(s.id)}
      {@const sells = !!iconDrag && !s.stock.some((x) => x.item === iconDrag)}
      <div
        class="shop drag-row"
        class:drop-before={line === 'before'}
        class:drop-after={line === 'after'}
        class:dragging={drags.shop.dragging === s.id}
        class:drop-on={sells}
        data-place="shop:{s.id}"
        role="listitem"
        ondragover={(e) => (sells ? e.preventDefault() : drags.shop.over(e, s.id))}
        ondrop={(e) => {
          if (iconDrag) {
            e.preventDefault();
            const it = sells ? game.items?.find((x) => x.id === iconDrag) : undefined;
            iconDrag = null;
            if (it) stock(s, [it]);
            return;
          }
          const m = drags.shop.drop(
            e,
            listOf('shop').map((x) => x.id),
          );
          if (m) move('shop', m.from, m.to);
        }}
        oncontextmenu={(e) => rowMenu(e, 'shop', s, si)}
        use:rowKeys={{ move: (d) => move('shop', si, si + d), duplicate: () => duplicate('shop', s), menu: () => rowItems('shop', s, si) }}
      >
        <div class="row">
          {@render grip('shop', s.id, 'shops')}
          <input class="name" bind:value={s.name} aria-label="Shop name" />
          <label class="field">
            Charges
            <select
              value={shopCurrencyGone(game, s) ? s.currency : cur === 'score' ? SCORE_CURRENCY : cur.id}
              onchange={(e) => (s.currency = e.currentTarget.value)}
              aria-label="{s.name} currency"
            >
              <!-- Its stat was deleted: say so, rather than seem to charge points (or another currency) by choice. -->
              {#if shopCurrencyGone(game, s)}<option value={s.currency}>⚠ Deleted stat — pick another</option>{/if}
              <option value={SCORE_CURRENCY}>Points (the score)</option>
              <!-- A stat no longer ticked as a currency is still what it charges. -->
              {#if cur !== 'score' && !currencyFields(game).includes(cur)}<option value={cur.id}>{cur.name}</option>{/if}
              {#each currencyFields(game) as f (f.id)}<option value={f.id}>{f.name}</option>{/each}
            </select>
          </label>
          <label
            class="field"
            title="Shops with the same pool name share their stock: it starts from the In stock number any of them has (unlimited only if none has one)"
            >Shared stock pool<input bind:value={s.pool} placeholder="(none)" class="pool" /></label
          >
          <label class="field" title="Players can sell items here for this share of the price (blank: it doesn't buy things back)">
            Buys back at (%)
            <input
              type="number"
              class="n"
              min="0"
              max="100"
              value={s.buysBack ? Math.round(s.buysBack.rate * 100) : ''}
              placeholder="—"
              oninput={(e) => {
                // 0% (or blank): it doesn't buy things back (not "for nothing").
                const pct = Math.min(100, Math.max(0, +e.currentTarget.value || 0));
                s.buysBack = pct > 0 ? { rate: pct / 100 } : undefined;
              }}
            />
          </label>
          <span class="spacer"></span>
          <RowTools
            menu={() => rowItems('shop', s, si)}
            name={s.name}
            remove={() => removeShop(s)}
            deleteLabel="Delete shop {s.name}"
            deleteWords="Delete shop"
          />
        </div>
        <table>
          {#if s.stock.length}
            <thead><tr><th></th><th>Item</th><th>Price</th><th>In stock</th><th></th></tr></thead>
          {/if}
          <tbody>
            {#each s.stock as st, i (wareId(st))}
              {@const wid = wareId(st)}
              {@const wline = wares.lineAt(wid)}
              {@const wname = game.items?.find((x) => x.id === st.item)?.name ?? 'item'}
              <tr
                class="drag-row"
                class:drop-before={wline === 'before'}
                class:drop-after={wline === 'after'}
                class:dragging={wares.dragging === wid}
                ondragover={(e) => {
                  // (A row of another shop isn't dropped here.)
                  if (s.stock.some((x) => wareId(x) === wares.dragging)) wares.over(e, wid);
                }}
                ondrop={(e) => {
                  if (!wares.dragging || iconDrag) return;
                  const m = wares.drop(e, s.stock.map(wareId));
                  if (m) moveWare(s, m.from, m.to);
                }}
                oncontextmenu={(e) => wareMenu(e, s, i)}
                use:rowKeys={{ move: (d) => moveWare(s, i, i + d), menu: () => wareItems(s, i) }}
              >
                <td>
                  <span
                    class="drag-grip"
                    draggable="true"
                    ondragstart={(e) => wares.start(e, wid, (e.currentTarget as HTMLElement).closest('tr'))}
                    ondragend={() => wares.end()}
                    aria-hidden="true"
                    title="Drag to reorder (or Alt+↑/↓)">⋮⋮</span
                  >
                </td>
                <td>
                  <!-- Another item: the old one's price on this row goes with it (the new item's own price shows). -->
                  <select value={st.item} onchange={(e) => ((st.item = e.currentTarget.value), (st.price = undefined))} aria-label="Item for sale">
                    <!-- Each item once per shop: the ones other rows sell are greyed out. -->
                    {#each game.items ?? [] as it (it.id)}<option value={it.id} disabled={it.id !== st.item && s.stock.some((x) => x.item === it.id)}
                        >{it.name}</option
                      >{/each}
                  </select>
                </td>
                <td
                  ><input
                    type="number"
                    class="n"
                    value={st.price ?? ''}
                    placeholder={String(game.items?.find((x) => x.id === st.item)?.price ?? 0)}
                    min="0"
                    oninput={(e) => (st.price = e.currentTarget.value === '' ? undefined : Math.max(0, +e.currentTarget.value || 0))}
                    aria-label="Price"
                  /></td
                >
                <td>
                  <input
                    type="number"
                    class="n"
                    min="0"
                    value={st.qty ?? ''}
                    placeholder="∞"
                    step="1"
                    oninput={(e) => (st.qty = e.currentTarget.value === '' ? null : Math.max(0, Math.floor(+e.currentTarget.value || 0)))}
                    aria-label="In stock"
                  />
                </td>
                <td>
                  <RowTools menu={() => wareItems(s, i)} name={wname} remove={() => unstock(s, i)} deleteLabel="Remove {wname} from shop" size="tiny" />
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
        <div class="row">
          <button
            class="small"
            disabled={!unstocked(s)}
            onclick={(e) => stockMenu(e, s)}
            aria-haspopup="menu"
            title={unstocked(s)
              ? 'Pick an item to sell here (or drag an item’s 📦 icon onto the shop)'
              : game.items?.length
                ? 'It sells every item already'
                : 'Add items first'}>＋ Add item to sell ▾</button
          >
        </div>
      </div>
    {/each}
  </div>
</section>

<style>
  section {
    max-width: 1200px;
    margin: 0 0 24px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  h3 {
    margin: 0;
    font-size: 16px;
  }
  .presets,
  .row {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: flex-end;
  }
  /* (Buttons only: the same height, whatever their emoji.) */
  .row.actions {
    align-items: stretch;
  }
  .field-row,
  .item-row {
    display: flex;
    gap: 8px;
    align-items: flex-end;
    flex-wrap: wrap;
    padding: 4px 0 8px;
    border-bottom: 1px solid var(--border);
  }
  /* Ticks, grips and small buttons sit on the fields' line (under the labels above them). */
  .field-row :is(.check, .drag-grip, button.small, :global(.row-tools)),
  .item-row :is(.check, .drag-grip, button.small, :global(.row-tools)),
  .shop .row :is(.drag-grip, button.small, :global(.row-tools)) {
    margin-bottom: 5px;
  }
  /* Name, kind, who sees it, color, ⋯ 🗑 on the first line, in the same columns on every row; what the kind needs
     (its fields labelled above) on a line of its own under them. */
  .field-row {
    display: grid;
    grid-template-columns: auto auto auto minmax(0, 1fr) auto auto;
    row-gap: 8px;
  }
  .field-row > .by-type {
    grid-row: 2;
    grid-column: 2 / -1;
  }
  .field-row > .who {
    justify-self: start;
  }
  /* Where that first line doesn't fit (a phone), the name gives way and ⋯ 🗑 stay on its line, as an item's do; who sees
     it and the color go on a line of their own under it, then what the kind needs. */
  .stat-list {
    container-type: inline-size;
  }
  @container (max-width: 640px) {
    .field-row {
      grid-template-columns: auto minmax(0, 170px) auto minmax(0, 1fr) auto;
    }
    .field-row > :global(.drag-grip) {
      grid-area: 1 / 1;
    }
    .field-row > .name {
      grid-area: 1 / 2;
      width: auto;
      min-width: 0;
    }
    .field-row > .kind {
      grid-area: 1 / 3;
    }
    .field-row > :global(.row-tools) {
      grid-area: 1 / 5;
    }
    .field-row > .who {
      grid-area: 2 / 2 / 3 / 4;
      min-width: 0;
      max-width: 100%;
    }
    .field-row > .who select {
      max-width: 100%;
    }
    .field-row > :global(input[type='color']) {
      grid-area: 2 / 4 / 3 / -1;
      justify-self: start;
      align-self: end;
    }
    .field-row > .by-type {
      grid-area: 3 / 2 / 4 / -1;
    }
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .by-type {
    display: flex;
    gap: 8px;
    align-items: flex-end;
    flex-wrap: wrap;
  }
  .name {
    width: 170px;
  }
  /* On a narrow window an item's name gives way first, so ⋯ and 🗑 stay on its line. */
  .item-row .name {
    flex: 1 1 110px;
    max-width: 170px;
    min-width: 90px;
  }
  .item-row select {
    flex: 0 1 auto;
    min-width: 0;
  }
  /* ⋯ 🗑 at the row's end, as a stat's and a shop's are. */
  .item-row > :global(.row-tools) {
    margin-left: auto;
  }
  .n {
    width: 64px;
  }
  .sym {
    width: 72px;
  }
  .pool {
    width: 110px;
  }
  .opp {
    width: 120px;
  }
  .sub {
    margin: 0;
  }
  /* As wide as its longest option, but never wider than the page (a phone's 390 px): the select gives way. */
  .plates-block .plates {
    align-self: flex-start;
    max-width: 100%;
    min-width: 0;
  }
  .plates-block .plates select {
    max-width: 100%;
  }
  .host-starts summary {
    cursor: pointer;
    font-size: 13px;
  }
  .start-row {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    align-items: center;
    margin-top: 4px;
  }
  .start-row .who {
    min-width: 10ch;
    font-size: 12px;
  }
  .plates-block .hint {
    margin: 0;
  }
  .chip {
    display: inline-block;
    padding: 0 6px;
    border: 1px solid var(--border);
    border-radius: 10px;
    font-size: 12px;
  }
  .icon {
    width: 36px;
    height: 36px;
    padding: 0;
    display: grid;
    place-items: center;
    overflow: hidden;
  }
  .icon img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .pop {
    position: relative;
  }
  .more {
    padding: 6px 0 8px 44px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .shop {
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  /* An item's 📦 dragged over a shop that doesn't sell it yet. */
  .shop.drop-on {
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 10%, transparent);
  }
  .shop th {
    padding: 0 4px;
    text-align: left;
    font-size: 12px;
    font-weight: 400;
    color: var(--muted);
  }
</style>
