<!--
  💠 Tokens & stats: the game's tokens (anything someone has a count of: tickets, lives, gold, the pot, a boss's HP, a
  potion, a sword, Mario), its stats (text, Yes/no, tags) and its shops. Used by every round: the players' cards and
  menus, the player sheet and the shop; the plates show the tokens ticked for them (under the score on a board, on each
  player's card in RPG and board game rounds).
-->
<script lang="ts">
  import PageHeader from './PageHeader.svelte';
  import { tick } from 'svelte';
  import { app, editedGame, toast } from '../lib/app.svelte';
  import { announce } from '../lib/announce';
  import { tell } from '../lib/ask.svelte';
  import { flash, take } from '../lib/nav.svelte';
  import { step } from '../lib/history.svelte';
  import { DragOrder, rowKeys } from '../lib/dragorder.svelte';
  import { copyShop, copyStat, moveTo } from '../lib/listedit';
  import { dropMenu, menuItem, menuOf, showMenu, type MenuEntry } from '../lib/menustate.svelte';
  import RowTools from './RowTools.svelte';
  import { isTextField } from '../lib/undokeys';
  import { pickFile, readTextFile, safeFilename, saveFile, savedWhere } from '../lib/fileio';
  import { importTokens, readTokensCsv, tokensCsv } from '../lib/itemcsv';
  import { newId, ROUND_RULES, roundName, type RoundRules, type Shop, type StatField, type Wearable } from '../lib/model';
  import { roundPlatesWords } from '../lib/rulesgist';
  import { allWorldsAsOne } from '../lib/rpg';
  import { worldObjects } from '../lib/refs';
  import { dropGivesOf, givesOf } from '../lib/prizes';
  import {
    counterName,
    defaultCharge,
    hasWorldRound,
    newStatField,
    playerFields,
    playerTokens,
    SCORE_CURRENCY,
    setStatOwner,
    setStatType,
    shopCurrency,
    shopCurrencyGone,
    STAT_PRESETS,
    statColor,
    statRangeProblem,
  } from '../lib/toolset';
  import { maskedTokenLabel, setStatShows, STAGE_VIEWER, statWhere, tokenHeading, type StatShows } from '../lib/visibility';
  import { mediaUrls } from '../lib/media.svelte';
  import MediaPicker from './slide/MediaPicker.svelte';
  import ColorBox from '../lib/ColorBox.svelte';
  import { mediaDrop } from '../lib/mediadrop';
  import ActionListEditor from './rpg/ActionListEditor.svelte';
  import { tokenDraft, tokenNamed, type TokenDraft } from '../lib/newtoken';
  import { makeToken } from './prizetoken';
  import TokenPop from './TokenPop.svelte';
  import WornLookEditor from './WornLookEditor.svelte';
  import StatStartInput from './StatStartInput.svelte';
  import { setOwnStart } from '../play/roster';

  const game = $derived(app.game);
  /** The tokens (numbers) and the stats (text, Yes/no, tags): one list in the game, in this order on the plates. */
  const tokens = $derived((game.statFields ?? []).filter((f) => f.type === 'number'));
  const stats = $derived((game.statFields ?? []).filter((f) => f.type !== 'number'));
  let iconFor = $state<string | null>(null);
  /** The token whose ▸ More is open. */
  let openMore = $state<string | null>(null);

  type Where = StatField['audience'];
  /** Seen only by its holder or by the host: never on the plates, nor on ± Starting values in one window (on stream). */
  const locked = (f: StatField): boolean => statWhere(f) === 'hidden' || statWhere(f) === 'holder';

  /** What a token's ▸ More holds, for its folded button ("0–10, price 5, 2 when spent"). */
  function inMore(f: StatField): string {
    const range =
      f.min !== undefined && f.max !== undefined ? `${f.min}–${f.max}` : f.min !== undefined ? `from ${f.min}` : f.max !== undefined ? `up to ${f.max}` : '';
    return [
      range,
      f.display === 'bar' || f.display === 'hearts' ? f.display : '',
      f.price !== undefined ? `price ${f.price}` : '',
      f.neverDown ? 'never goes down' : '',
      f.unique ? 'one of a kind' : '',
      f.onUse?.length ? `${f.onUse.length} when spent` : '',
      f.spendCost === 0 ? 'kept when spent' : f.spendCost !== undefined && f.spendCost !== 1 ? `costs ${f.spendCost} to spend` : '',
      f.wearable ? 'worn' : '',
      f.description?.trim() ? 'description' : '',
      f.hostNotes?.trim() ? 'notes' : '',
    ]
      .filter(Boolean)
      .join(', ');
  }
  // An undo or redo of a token's settings opens them.
  const handled = { seq: 0 };
  $effect(() => {
    const place = take(handled);
    if (place?.tab === 'stats' && place.stat && tokens.some((f) => f.id === place.stat)) openMore = place.stat;
  });

  /** A token, stat or shop just added: the typing goes to its name (selected, to type over). */
  function focusName(kind: 'stat' | 'shop', id: string): void {
    void tick().then(() => {
      const el = document.querySelector<HTMLInputElement>(`[data-place="${kind}:${id}"] input.name`);
      el?.focus();
      el?.select();
    });
  }

  /**
   * ＋ New token… (the Tokens list's, or a shop's ＋ Add token to sell ▾): the 💠 New token box, dropping from that button,
   * a bare name's (newtoken.ts: in the next color, on the plates, so it shows on stream from the first). Made, its row
   * is scrolled to with the keys in its name; a shop's sells it too, in the same step. A shop's given a name the game has
   * sells that token (as its list's line would), or says why not: it's what the shop charges, or sold there already.
   */
  let making = $state<{ anchor: HTMLElement | null; shop?: Shop } | null>(null);
  function madeToken(draft: TokenDraft, had?: StatField): void {
    const m = making;
    making = null;
    if (!m) return;
    const s = m.shop;
    const was = had ?? tokenNamed(editedGame(), draft.name);
    if (s && was) {
      if (s.currency === was.id) return void toast(`Shop “${s.name}” charges ${was.name}: it can’t sell it too`);
      if (s.stock.some((x) => x.item === was.id)) return void toast(`Shop “${s.name}” sells ${was.name} already`);
      stock(s, [was]);
      return void toast(`“${was.name}” is a token already: shop “${s.name}” sells it now`);
    }
    makeToken(
      draft,
      `New token “${draft.name.trim()}”`,
      (f) => {
        if (s) s.stock.push({ item: f.id, qty: f.unique ? 1 : null });
        else focusName('stat', f.id);
      },
      had,
    );
  }

  /**
   * ＋ Add a stat: words each player has (a class, a mood), everyone's; on the plates (each player's card in RPG and board
   * game rounds: the thin plates have no room for words) in a game with such a round, as a 🏷 Status preset is.
   */
  function freshStat(): StatField {
    const f = newStatField(`Stat ${stats.length + 1}`, 'text');
    if (hasWorldRound(game)) f.onPlates = true;
    return f;
  }

  function addField(f: StatField): void {
    game.statFields = [...(game.statFields ?? []), f];
    focusName('stat', f.id);
  }

  const noun = (f: StatField) => (f.type === 'number' ? 'token' : 'stat');

  // Deleting is done at once: the note at the bottom offers Undo.
  function removeField(f: StatField): void {
    // Shops that charged it say so (and charge points until one is picked); the ones selling it stop.
    const charged = (game.shops ?? []).filter((s) => s.currency === f.id).map((s) => `“${s.name}”`);
    const sold = (game.shops ?? []).filter((s) => s.stock.some((x) => x.item === f.id)).length;
    const prizes = givesOf(game, f.id).length;
    const also = [
      charged.length
        ? `shop${charged.length === 1 ? '' : 's'} ${charged.join(', ')} charged it: pick what ${charged.length === 1 ? 'it charges' : 'they charge'}`
        : '',
      sold ? `also from ${sold} shop${sold === 1 ? '' : 's'}` : '',
      prizes ? `${prizes} ${prizes === 1 ? 'picture no longer gives' : 'pictures no longer give'} it` : '',
    ]
      .filter(Boolean)
      .map((x) => ` · ${x}`)
      .join('');
    step(
      `Deleted ${noun(f)} “${f.name}”${also}`,
      () => {
        game.statFields = (game.statFields ?? []).filter((x) => x.id !== f.id);
        for (const s of game.shops ?? []) if (s.stock.some((x) => x.item === f.id)) s.stock = s.stock.filter((x) => x.item !== f.id);
        // Piles of it are picked up by their own name now (a token made up then).
        for (const w of game.worlds ?? []) for (const el of worldObjects(w)) if (el.role?.class === 'item' && el.role.item === f.id) el.role.item = undefined;
        // Pictures on tiles' slides that gave it are no prizes any more.
        dropGivesOf(game, f.id);
        // A round's own plates list leaves it out (one left empty stays: none picked, a token shown with 👁 still comes).
        for (const r of game.rounds) {
          const own = r as RoundRules;
          if (Array.isArray(own.plates) && own.plates.includes(f.id)) own.plates = own.plates.filter((x) => x !== f.id);
        }
      },
      { notify: true },
    );
  }

  /**
   * A token made a stat (its Kind in ▸ More), or a stat made a token: it moves to the other list, and what the new kind
   * can't have goes (one step, with Undo).
   */
  function setKind(f: StatField, type: StatField['type']): void {
    if (type === f.type) return;
    const words = { number: 'a token', text: 'a text stat', checkbox: 'a Yes/no stat', tags: 'a tags stat' }[type];
    step(`Made “${f.name}” ${words}`, () => setStatType(game, f, type), { notify: f.type === 'number' || type === 'number' });
    if (type !== 'number' && openMore === f.id) openMore = null;
    flash(`stat:${f.id}`);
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

  // ---------- Who sees it and the plates ----------

  /** A player's token's or stat's "Shows" choices, in its words (who sees it; where is its On the plates tick). */
  const SHOWS: [Where, string][] = [
    ['sheet', 'Everyone'],
    ['holder', '🔒 Only its holder'],
    ['hidden', '🔒 Host only'],
  ];
  /** A game's or an opponent's: one value, no holder of its own. */
  const OWNED_SHOWS: [Where, string][] = [
    ['sheet', 'Everyone'],
    ['hidden', '🔒 Host only'],
  ];
  const whereOf = (f: StatField): Where => (f.owner ? (statWhere(f) === 'hidden' ? 'hidden' : 'sheet') : statWhere(f));
  /** Who sees it and whether it's on the plates, as visibility.ts's one choice (it keeps a 🔒 one off the plates). */
  function showsOf(where: Where, plates: boolean): StatShows {
    if (where === 'hidden' || where === 'holder') return where;
    return plates ? 'plates' : 'sheet';
  }
  /** Its "Shows" picked (one step). */
  function setWhere(f: StatField, v: Where): void {
    if (v === whereOf(f)) return;
    const words = (f.owner ? OWNED_SHOWS : SHOWS).find(([k]) => k === v)?.[1] ?? v;
    step(`${noun(f) === 'token' ? 'Token' : 'Stat'} “${f.name}” shows: ${words.replace('🔒 ', '').toLowerCase()}`, () =>
      setStatShows(f, showsOf(v, !!f.onPlates)),
    );
  }
  /** Its "On the plates" tick (one step). A 🔒 one never goes there: the plates are on stream. */
  function setPlates(f: StatField, on: boolean): void {
    if (on === !!f.onPlates || locked(f)) return;
    step(`${noun(f) === 'token' ? 'Token' : 'Stat'} “${f.name}” ${on ? 'on' : 'off'} the plates`, () => setStatShows(f, showsOf(whereOf(f), on)));
  }

  /**
   * Whose it is (its Whose). A game's or an opponent's token is no one's to spend, wear, buy or hold alone: what only a
   * player's can have goes (said, with Undo, when it had some), and no shop sells or charges it (toolset setStatOwner).
   */
  function setOwner(f: StatField, owner: StatField['owner']): void {
    const lost = owner
      ? [
          f.price !== undefined ? 'price' : '',
          f.wearable ? 'worn look' : '',
          f.onUse?.length ? 'Spend buttons' : '',
          f.spendCost !== undefined ? 'cost to spend' : '',
          f.unique ? 'one of a kind' : '',
          (game.shops ?? []).some((s) => s.currency === f.id || s.stock.some((x) => x.item === f.id)) ? 'shops' : '',
        ].filter(Boolean)
      : [];
    const whose = owner === 'game' ? 'the game’s' : owner === 'opponent' ? 'an opponent’s' : 'each player’s';
    if (!lost.length) return setStatOwner(game, f, owner);
    step(`Made “${f.name}” ${whose} (removed its ${lost.join(', ')})`, () => setStatOwner(game, f, owner), { notify: true });
  }

  /** A tick a token keeps only while it's on (left out when off, as loading the game keeps it). */
  function setTick(f: StatField, key: 'neverDown', on: boolean): void {
    if (on) f[key] = true;
    else delete f[key];
  }

  /** One of a kind: one in the whole game, so no shop has more than 1 of it in stock (as loading the game makes it). */
  function setUnique(f: StatField, on: boolean): void {
    step(on ? `Made “${f.name}” one of a kind` : `Made “${f.name}” a pile of tokens`, () => {
      if (!on) return void delete f.unique;
      f.unique = true;
      for (const s of game.shops ?? []) for (const x of s.stock) if (x.item === f.id && (x.qty === null || x.qty > 1)) x.qty = 1;
      // (It starts with nobody, or the one player first given it in ± Starting values: a Start of 1 would give everyone one.)
      delete f.start;
      let kept = false;
      for (const p of game.players) {
        const v = p.stats?.[f.id];
        if (v === undefined) continue;
        if (!kept && Number(v) >= 1) {
          p.stats![f.id] = 1;
          kept = true;
        } else if (Number(v) !== 0) setOwnStart(game.players, p.id, f.id, undefined);
      }
    });
  }

  /** Worn on a slot (or not). The slot changed keeps the picture; its position goes back to the new slot's. */
  function setSlot(f: StatField, slot: Wearable['slot'] | ''): void {
    // (Newly worn gear is kept when it's used, as worn gear always was: ▶ Use.)
    if (slot && !f.wearable && f.spendCost === undefined) f.spendCost = 0;
    if (slot) f.wearable = { slot, image: f.wearable?.image };
    else delete f.wearable;
    if (slot) openMore = f.id;
  }

  /** A number typed in a box that may be blank: blank leaves the field out (unset is not the same as 0 or 1 here). */
  function setNum(f: StatField, key: 'price' | 'spendCost', v: string, min: number): void {
    if (v === '') delete f[key];
    else f[key] = key === 'spendCost' ? Math.max(min, Math.round(+v) || min) : Math.max(min, +v || 0);
  }

  /** Whether the game has an RPG or board game round: its presets' HP, Power, Gold and Status start On the plates. */
  const world = $derived(hasWorldRound(game));
  /** The tokens and stats ticked On the plates (as viewers see them: never a 🔒 one), the players' and their own plates. */
  const onPlates = $derived((game.statFields ?? []).filter((f) => f.onPlates && !locked(f)));
  /** The 🔒 ones each player has their own of: their own starting values are set here (one window leaves them off ▶ Play). */
  const hostOnlyStarts = $derived(playerFields(game).filter(locked));
  /** The rounds whose ⚖ This round's rules make a token the big number on the plates, and which. */
  const headlines = $derived(
    game.rounds.flatMap((r) => {
      const id = ROUND_RULES[r.mode]?.includes('headline') ? (r as RoundRules).headline : undefined;
      if (!id) return [];
      // (As the round's option says: one it can't be, 🔒 or not a token of each player's own, isn't shown.)
      const f = game.statFields?.find((x) => x.id === id);
      const ok = f && !f.owner && f.type === 'number' && !locked(f);
      return [{ round: r.name, token: !f ? '⚠ a deleted token' : ok ? f.name : `⚠ ${f.name} (can’t be shown: the score shows)` }];
    }),
  );

  /** The rounds whose ⚖ This round's rules say what their plates show, and what ("Dungeon (❤ HP, 🪙 Gold)"). */
  const platesRounds = $derived(
    game.rounds.flatMap((r, i) => {
      const own = ROUND_RULES[r.mode]?.includes('plates') ? (r as RoundRules).plates : undefined;
      return own === undefined ? [] : [`${roundName(r, i)} (${roundPlatesWords(game, own)})`];
    }),
  );

  // ---------- Shops ----------

  /** The token a shop charges, if it charges one (not points). */
  const chargedId = (s: Shop): string | undefined => {
    const cur = shopCurrency(game, s);
    return cur === 'score' ? undefined : cur.id;
  };
  /** What a shop can sell: the tokens each player holds their own of, but the one it charges. */
  const waresOf = (s: Shop): StatField[] => playerTokens(game).filter((f) => f.id !== chargedId(s));
  /** Whether a shop has tokens left to sell (each once, with its own price and stock). */
  const unstocked = (s: Shop): boolean => waresOf(s).some((f) => !s.stock.some((x) => x.item === f.id));

  function addShop(): void {
    const s: Shop = { id: newId(), name: `Shop ${(game.shops?.length ?? 0) + 1}`, currency: defaultCharge(game), stock: [] };
    game.shops = [...(game.shops ?? []), s];
    focusName('shop', s.id);
  }

  function removeShop(s: Shop): void {
    step(`Deleted shop “${s.name}”`, () => (game.shops = (game.shops ?? []).filter((x) => x.id !== s.id)), { notify: true });
  }

  /** What it charges ("Charges"). A shop never sells what it charges: that row goes, said with Undo. */
  function setCharge(s: Shop, v: string): void {
    const apply = () => {
      s.currency = v;
      s.stock = s.stock.filter((x) => x.item !== v);
    };
    const f = game.statFields?.find((x) => x.id === v);
    if (f && s.stock.some((x) => x.item === v)) step(`Shop “${s.name}” charges ${f.name}: it stopped selling it`, apply, { notify: true });
    else apply();
  }

  /** Sell these tokens here too (each once per shop; one of a kind: 1 in stock). */
  function stock(s: Shop, list: StatField[]): void {
    if (!list.length) return;
    const what = list.length === 1 ? `“${list[0].name}”` : `${list.length} tokens`;
    step(`Selling ${what} in shop “${s.name}”`, () => {
      for (const f of list) if (!s.stock.some((x) => x.item === f.id)) s.stock.push({ item: f.id, qty: f.unique ? 1 : null });
    });
  }

  /** What a shop can sell yet, under its button, and all of them at once. */
  function stockMenu(e: MouseEvent, s: Shop): void {
    const left = waresOf(s).filter((f) => !s.stock.some((x) => x.item === f.id));
    const open = left.filter((f) => !locked(f));
    const anchor = e.currentTarget as HTMLElement;
    dropMenu(e, [
      // (A 🔒 token sells as "🔒 Token 1" on stream: picked one by one, never by ＋ Add everything.)
      ...left.map((f) => ({
        label: locked(f) ? `🔒 ${f.name} (sold as “${maskedTokenLabel(game, f, STAGE_VIEWER)}”)` : tokenHeading(f),
        onclick: () => stock(s, [f]),
      })),
      ...(open.length > 1
        ? [{ sep: true as const }, { label: '＋ Add everything', onclick: () => stock(s, open), hint: `${open.length} tokens (not the 🔒 ones)` }]
        : []),
      ...(left.length ? [{ sep: true as const }] : []),
      { label: '＋ New token…', hint: 'A new token, sold here', onclick: () => (making = { anchor, shop: s }) },
    ]);
  }

  // ---------- Order, copies and the rows' menus ----------

  type Kind = 'token' | 'stat' | 'shop';
  type Row = StatField | Shop;
  const listOf = (kind: Kind): Row[] => (kind === 'token' ? tokens : kind === 'stat' ? stats : (game.shops ?? []));

  /**
   * Move a token, stat or shop from `from` to `to` in its list: the order players see them in (▲▼ in its menu, Alt+↑/↓,
   * a drag). Tokens and stats are one list in the game: one moves past its neighbour in its own list.
   */
  function move(kind: Kind, from: number, to: number): void {
    const list = listOf(kind);
    const x = list[from];
    const y = list[to];
    if (!x || !y || to === from) return;
    step(`Moved ${kind} “${x.name}” ${to < from ? 'up' : 'down'}`, () => {
      if (kind === 'shop') moveTo(game.shops ?? [], from, to);
      else {
        const all = game.statFields ?? [];
        moveTo(all, all.indexOf(x as StatField), all.indexOf(y as StatField));
      }
    });
    announce(`${kind[0].toUpperCase()}${kind.slice(1)} “${x.name}” moved to ${to + 1} of ${list.length}`);
  }

  /** A copy right after it, with fresh ids (a token's Spend buttons too); players' values stay with the original. */
  function duplicate(kind: Kind, x: Row): void {
    const names = listOf(kind).map((r) => r.name);
    if (kind === 'shop') {
      const copy = copyShop(x as Shop, names);
      step(`Duplicated shop “${x.name}”`, () => {
        const next = [...(game.shops ?? [])];
        next.splice(next.indexOf(x as Shop) + 1, 0, copy);
        game.shops = next;
      });
      return flash(`shop:${copy.id}`);
    }
    const copy = copyStat(x as StatField, names);
    step(`Duplicated ${kind} “${x.name}”`, () => {
      const next = [...(game.statFields ?? [])];
      next.splice(next.indexOf(x as StatField) + 1, 0, copy);
      game.statFields = next;
    });
    if (openMore === x.id) openMore = copy.id;
    flash(`stat:${copy.id}`);
  }

  function remove(kind: Kind, x: Row): void {
    if (kind === 'shop') removeShop(x as Shop);
    else removeField(x as StatField);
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

  const drags = { token: new DragOrder(), stat: new DragOrder(), shop: new DragOrder() };
  function dropRow(e: DragEvent, kind: Kind): void {
    const m = drags[kind].drop(
      e,
      listOf(kind).map((x) => x.id),
    );
    if (m) move(kind, m.from, m.to);
  }

  /** A shop's row being dragged, and a token's picture dragged onto a shop (to sell it there). */
  const wares = new DragOrder();
  let iconDrag = $state<string | null>(null);

  // Rows for sale have no id of their own: each row object gets one while it's shown, so it keeps its place.
  const wareIds = new WeakMap<object, string>();
  function wareId(x: object): string {
    let id = wareIds.get(x);
    if (!id) wareIds.set(x, (id = newId()));
    return id;
  }

  const wareName = (s: Shop, i: number) => game.statFields?.find((f) => f.id === s.stock[i]?.item)?.name ?? 'token';

  function moveWare(s: Shop, from: number, to: number): void {
    if (to < 0 || to >= s.stock.length || to === from) return;
    step(`Moved “${wareName(s, from)}” ${to < from ? 'up' : 'down'} in shop “${s.name}”`, () => moveTo(s.stock, from, to));
  }

  /** Done at once (the token stays in the game): the note at the bottom offers Undo. */
  function unstock(s: Shop, i: number): void {
    step(`Stopped selling “${wareName(s, i)}” in shop “${s.name}”`, () => s.stock.splice(i, 1), { notify: true });
  }

  /** A row a shop sells: move it, or stop selling it (its ⋯, a right-click not in its boxes). Each token is sold once, so no copy. */
  function wareItems(s: Shop, i: number): MenuEntry[] {
    return menuOf({
      heading: wareName(s, i),
      move: [
        menuItem.up(() => moveWare(s, i, i - 1), { disabled: i === 0 }),
        menuItem.down(() => moveWare(s, i, i + 1), { disabled: i === s.stock.length - 1 }),
      ],
      // (Off this shop: the token stays in the game.)
      delete: { label: '🗑 Remove from shop', onclick: () => unstock(s, i) },
    });
  }
  function wareMenu(e: MouseEvent, s: Shop, i: number): void {
    if (!isTextField(e.target)) showMenu(e, wareItems(s, i));
  }

  // ---------- CSV ----------

  /** The tokens players hold, as a table (itemcsv.ts). Saved like the game's own files (BrainrotSaves in the desktop app, a download in a browser). */
  async function exportCsv(): Promise<void> {
    const name = `${safeFilename(game.title)}-tokens.csv`;
    try {
      toast(savedWhere(await saveFile(name, new Blob([tokensCsv(game)], { type: 'text/csv' })), name));
    } catch (e) {
      void tell('Export failed: ' + (e as Error).message);
    }
  }

  /** A table of tokens, or one of items saved before tokens (each row a token held like a thing). */
  async function importCsv(): Promise<void> {
    const file = await pickFile('.csv,text/csv');
    if (!file) return;
    const read = readTokensCsv(await readTextFile(file));
    const { added, updated } = step(`Imported tokens from “${file.name}”`, () => importTokens(game, read.tokens, read.items));
    const n = read.tokens.length;
    // (A number that isn't one, "8 gold", is left out: said here, so it isn't missed.)
    const bad = read.badNumbers;
    const shown =
      bad
        .slice(0, 3)
        .map((p) => `“${p}”`)
        .join(', ') + (bad.length > 3 ? '…' : '');
    const why = bad.length ? ` · ${bad.length} number${bad.length === 1 ? '' : 's'} couldn’t be read (${shown}): a number, like 12` : '';
    toast(
      n
        ? `Imported ${n} token${n === 1 ? '' : 's'}: ${added} new, ${updated} updated${why}`
        : `No tokens in “${file.name}” (a column of names, with symbol, start, min, max, price, wearable and description if you like)`,
    );
  }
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

<!-- Whose it is: each player's (or team's) own, or one value for the whole game, or an opponent's (a boss's HP). -->
{#snippet whose(f: StatField)}
  <label class="field"
    >Whose<select
      value={f.owner ?? ''}
      onchange={(e) => setOwner(f, (e.currentTarget.value || undefined) as StatField['owner'])}
      aria-label="{counterName(f)}: whose it is"
      title="Each player (or team) has their own; or the whole game has one (a pot), or an opponent everyone plays against (a boss’s HP): those two get a plate of their own, and nobody spends, wears or buys them"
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
{/snippet}

<!-- (Set through visibility.ts. Who sees it; a 🔒 one is never on the plates, which are on stream. A game's or an
     opponent's has no holder: everyone, or host only.) -->
{#snippet shows(f: StatField)}
  <label
    class="field who"
    title={f.owner
      ? 'Everyone sees it (its plate, its chip, its changes), or only you'
      : 'Everyone (on the player sheet, and on the plates when it’s ticked On the plates), only the player holding it (on their phone), or only you'}
    >Shows<select value={whereOf(f)} onchange={(e) => setWhere(f, e.currentTarget.value as Where)} aria-label="{counterName(f)}: who sees it" data-shows>
      {#each f.owner ? OWNED_SHOWS : SHOWS as [v, words] (v)}<option value={v}>{words}</option>{/each}
    </select></label
  >
{/snippet}

{#snippet plates(f: StatField)}
  <label
    class="check small"
    title={locked(f)
      ? 'A 🔒 one never goes on the plates: they’re on stream'
      : f.owner
        ? 'A plate of its own after the players’ (in every round), a card of its own in RPG and board game rounds'
        : f.type === 'text' || f.type === 'tags'
          ? 'On the cards in RPG and board game rounds (the thin plates have no room for words)'
          : 'On the players’ plates in every round: under the score on a board, on their card in RPG and board game rounds. ⚖ This round’s rules can pick others'}
    ><input type="checkbox" checked={!!f.onPlates && !locked(f)} disabled={locked(f)} onchange={(e) => setPlates(f, e.currentTarget.checked)} data-on-plates />
    On the plates</label
  >
{/snippet}

<PageHeader
  title="Tokens & stats"
  sub="Tokens (anything someone has a count of: tickets, lives, gold, a potion, a sword), stats and shops, for every round (players’ cards and sheets show them, and the plates: on a board under the score, in RPG and board game rounds on each player’s card). Nothing is enforced: every number can be changed in play."
/>

<section>
  <h3>Tokens</h3>
  <p class="hint sub">
    A token is anything someone has a count of. Each player has their own, or the whole game (a pot) or an opponent (a boss’s HP) has one. Rewards, buttons and
    shops give and take them; one can be spent for something, worn, or be the only one in the game.
  </p>
  {#if !tokens.length}
    <p class="hint">No tokens yet. Start with a preset or make your own:</p>
  {/if}
  <div class="presets">
    {#each STAT_PRESETS.filter((p) => p.token) as p (p.label)}
      {@const name = counterName(p.make(world))}
      {@const added = game.statFields?.some((f) => counterName(f).trim().toLowerCase() === name.toLowerCase())}
      <button class="small" onclick={() => addField(p.make(world))} disabled={added} title={added ? `This game has one called ${name}` : undefined}
        >＋ {p.label}</button
      >
    {/each}
  </div>
  <div class="row actions">
    <button onclick={(e) => (making = { anchor: e.currentTarget })} title="A token, made in a small box (its name, its look and its ticks)"
      >＋ New token…</button
    >
    {#if making}<TokenPop draft={tokenDraft()} anchor={making.anchor} onmake={madeToken} oncancel={() => (making = null)} />{/if}
    <button class="ghost" onclick={importCsv} title="Columns: name, symbol, start, min, max, price, wearable, description (a table of items still reads)"
      >📥 Import CSV…</button
    >
    <button class="ghost" onclick={exportCsv} disabled={!playerTokens(game).length} title="The tokens each player holds, one row each">⬇ Export CSV</button>
  </div>
  <!-- A list only with rows in it (one that's empty misleads a screen reader). -->
  <div class="list" role={tokens.length ? 'list' : undefined} aria-label={tokens.length ? 'Tokens' : undefined}>
    {#each tokens as f, i (f.id)}
      {@const line = drags.token.lineAt(f.id)}
      {@const own = !f.owner}
      <div
        class="token drag-row"
        class:drop-before={line === 'before'}
        class:drop-after={line === 'after'}
        class:dragging={drags.token.dragging === f.id}
        data-place="stat:{f.id}"
        data-token
        role="listitem"
        ondragover={(e) => drags.token.over(e, f.id)}
        ondrop={(e) => dropRow(e, 'token')}
        oncontextmenu={(e) => rowMenu(e, 'token', f, i)}
        use:rowKeys={{ move: (d) => move('token', i, i + d), duplicate: () => duplicate('token', f), menu: () => rowItems('token', f, i) }}
      >
        <div class="line">
          {@render grip('token', f.id, 'tokens')}
          <!-- Its picture (or its emoji): a player's own token's drags onto a shop to sell it there. -->
          <div class="pop">
            <button
              class="icon"
              onclick={() => (iconFor = f.id)}
              use:mediaDrop={{ kind: 'image', onpick: (id) => (f.icon = id) }}
              aria-label="Picture for {f.name}"
              title={own ? 'Its picture (or drop one here) · drag it onto a shop to sell it there' : 'Its picture (or drop one here)'}
              draggable={own}
              ondragstart={(e) => {
                if (!own) return;
                iconDrag = f.id;
                e.dataTransfer?.setData('text/x-token', f.id);
                if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
              }}
              ondragend={() => (iconDrag = null)}
            >
              {#if f.icon && mediaUrls[f.icon]}<img src={mediaUrls[f.icon]} alt="" draggable="false" />{:else}{f.symbol || '💠'}{/if}
            </button>
            {#if iconFor === f.id}<MediaPicker kind="image" onpick={(id) => ((f.icon = id), (iconFor = null))} onclose={() => (iconFor = null)} />{/if}
          </div>
          <input class="sym" bind:value={f.symbol} placeholder="🎟" aria-label="{f.name} symbol" title="Shown before its number, e.g. 🪙 or $" />
          <input class="name" bind:value={f.name} aria-label="Token name" />
          {@render whose(f)}
          <!-- A number counts as it's typed; an emptied box (or a "-" on its way to a number) keeps what it was until it's
               left, then shows its number again. -->
          <!-- (One of a kind starts with nobody: given in play or with a reward, so no Start box.) -->
          {#if !f.unique || f.owner}
            <label class="field"
              >Start<input
                type="number"
                class="n"
                value={Number(f.start ?? 0)}
                oninput={(e) => e.currentTarget.value !== '' && (f.start = +e.currentTarget.value)}
                onchange={(e) => e.currentTarget.value === '' && (e.currentTarget.value = String(Number(f.start ?? 0)))}
                aria-label="{f.name} start"
              /></label
            >
          {/if}
          {@render shows(f)}
          {@render plates(f)}
          <!-- (Folded, it says what it holds.) -->
          <button
            class="ghost small more-btn"
            onclick={() => (openMore = openMore === f.id ? null : f.id)}
            aria-expanded={openMore === f.id}
            title={inMore(f) ? `Its ${inMore(f)}` : 'Min and max, how it’s shown, its color, and more'}
            data-more
            >{openMore === f.id ? '▾' : '▸'} More{#if inMore(f) && openMore !== f.id}<span class="muted">{' '}· {inMore(f)}</span>{/if}</button
          >
          <RowTools menu={() => rowItems('token', f, i)} name={f.name} remove={() => removeField(f)} deleteLabel="Delete {f.name}" size="tiny" />
        </div>
        {#if statRangeProblem(f)}<span class="warn small" data-warn="range">⚠ {statRangeProblem(f)}</span>{/if}
        {#if openMore === f.id}
          <!-- (A game's or an opponent's token is no one's to spend, wear, buy or hold alone: those fields aren't here.) -->
          <div class="more" data-token-more>
            <div class="by-type">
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
              <!-- (A token without a display shows as a number: showing the field doesn't fill it in.) -->
              <label class="field"
                >Shown as<select bind:value={() => f.display ?? 'counter', (v) => (f.display = v)} aria-label="{f.name} shown as">
                  <option value="counter">Number</option>
                  <option value="bar">Bar</option>
                  <option value="hearts">Hearts</option>
                </select></label
              >
              <label class="field">Color<ColorBox value={statColor(f)} oninput={(e) => (f.color = e.currentTarget.value)} aria-label="{f.name} color" /></label>
              {#if own}
                <label class="field" title="What it costs in any shop that sells it, in what that shop charges (a shop can set its own)"
                  >Price<input
                    type="number"
                    class="n"
                    min="0"
                    value={f.price ?? ''}
                    oninput={(e) => setNum(f, 'price', e.currentTarget.value, 0)}
                    aria-label="{f.name} price"
                  /></label
                >
              {/if}
              <label class="field"
                >Kind<select value="number" onchange={(e) => setKind(f, e.currentTarget.value as StatField['type'])} aria-label="{f.name} kind">
                  <option value="number">A token (a number)</option>
                  <option value="text">Text (a stat)</option>
                  <option value="checkbox">Yes/no (a stat)</option>
                  <option value="tags">Tags (a stat)</option>
                </select></label
              >
            </div>
            <div class="by-type">
              <label class="check small" title="Judging, wheels, dice and buttons never lower it; spending it, shops, dragging it and your own − still do"
                ><input type="checkbox" checked={!!f.neverDown} onchange={(e) => setTick(f, 'neverDown', e.currentTarget.checked)} data-never-down /> Never goes down
                from play</label
              >
              {#if own}
                <label class="check small" title="Only one in the whole game (a character, a crown): giving it to someone else moves it"
                  ><input type="checkbox" checked={!!f.unique} onchange={(e) => setUnique(f, e.currentTarget.checked)} data-unique /> One of a kind</label
                >
                <label class="field"
                  >Worn<select
                    value={f.wearable?.slot ?? ''}
                    onchange={(e) => setSlot(f, e.currentTarget.value as Wearable['slot'] | '')}
                    aria-label="{f.name} worn on"
                  >
                    <option value="">Not worn</option>
                    <option value="head">Worn on the head</option>
                    <option value="hand">Held</option>
                    <option value="body">Worn on the body</option>
                    <option value="badge">Badge</option>
                  </select></label
                >
              {/if}
              {#if f.icon}<button class="ghost small" onclick={() => (f.icon = undefined)} title="Show its emoji instead (the picture stays in 🖼️ Media)"
                  >Clear its picture</button
                >{/if}
            </div>
            {#if own}
              <div class="hint">Spending one does (▶ Spend in its menu in play):</div>
              <ActionListEditor bind:actions={f.onUse} world={allWorldsAsOne(game)} askLabel="Whoever spent it" spend />
              <div class="by-type">
                <label class="check small" title="Spending it does what it does and they keep it (worn gear: ▶ Use)"
                  ><input
                    type="checkbox"
                    checked={f.spendCost === 0}
                    onchange={(e) => (e.currentTarget.checked ? (f.spendCost = 0) : delete f.spendCost)}
                    data-kept
                  /> Kept when spent</label
                >
                {#if f.spendCost !== 0}
                  <label class="field" title="How many one spend uses up (blank: 1)"
                    >Spending uses<input
                      type="number"
                      class="n"
                      min="1"
                      value={f.spendCost ?? ''}
                      placeholder="1"
                      oninput={(e) => setNum(f, 'spendCost', e.currentTarget.value, 1)}
                      aria-label="{f.name}: how many one spend uses"
                    /></label
                  >
                {/if}
              </div>
            {/if}
            <label class="field">Description (on its card)<textarea rows="2" bind:value={f.description}></textarea></label>
            <label class="field">Host notes (off stream, except in a single window)<textarea rows="2" bind:value={f.hostNotes}></textarea></label>
            {#if own && f.wearable}
              <div class="hint">Worn look (how it shows on the avatar while worn):</div>
              <WornLookEditor token={f as StatField & { wearable: Wearable }} />
            {/if}
          </div>
        {/if}
      </div>
    {/each}
  </div>
  <!-- (A game's or an opponent's token has one value: no player starts with their own. Each player's own starting
       values are set beside their row on the ▶ Play screen; a 🔒 one's here too, as that screen is on stream in one
       window and leaves them out.) -->
  {#if playerFields(game).length}
    <p class="hint" data-starts-pointer>
      Start is where every player starts. One who starts elsewhere (“all mammals start with 4 gold”): ▶ Play › 👥 Players › ± Starting values.
    </p>
  {/if}
  {#if hostOnlyStarts.length && game.players.length}
    <details class="host-starts" data-host-starts>
      <summary>🔒 Host-only starting values (the 🔒 tokens and stats, left out of ± Starting values in one window, which is on stream)</summary>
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

<section>
  <h3>Stats</h3>
  <p class="hint sub">Words that describe a player (a class, a mood, “poisoned”), never counted or spent.</p>
  <div class="presets">
    {#each STAT_PRESETS.filter((p) => !p.token) as p (p.label)}
      {@const name = counterName(p.make(world))}
      {@const added = game.statFields?.some((f) => counterName(f).trim().toLowerCase() === name.toLowerCase())}
      <button class="small" onclick={() => addField(p.make(world))} disabled={added} title={added ? `This game has one called ${name}` : undefined}
        >＋ {p.label}</button
      >
    {/each}
    <button class="small" onclick={() => addField(freshStat())}>＋ Add a stat</button>
  </div>
  <div class="list" role={stats.length ? 'list' : undefined} aria-label={stats.length ? 'Stats' : undefined}>
    {#each stats as f, i (f.id)}
      {@const line = drags.stat.lineAt(f.id)}
      <div
        class="stat drag-row"
        class:drop-before={line === 'before'}
        class:drop-after={line === 'after'}
        class:dragging={drags.stat.dragging === f.id}
        data-place="stat:{f.id}"
        role="listitem"
        ondragover={(e) => drags.stat.over(e, f.id)}
        ondrop={(e) => dropRow(e, 'stat')}
        oncontextmenu={(e) => rowMenu(e, 'stat', f, i)}
        use:rowKeys={{ move: (d) => move('stat', i, i + d), duplicate: () => duplicate('stat', f), menu: () => rowItems('stat', f, i) }}
      >
        <div class="line">
          {@render grip('stat', f.id, 'stats')}
          <input class="name" bind:value={f.name} aria-label="Stat name" />
          <label class="field kind"
            >Kind<select value={f.type} onchange={(e) => setKind(f, e.currentTarget.value as StatField['type'])} aria-label="{f.name} kind">
              <option value="text">Text</option>
              <option value="checkbox">Yes/no</option>
              <option value="tags">Tags</option>
              <option value="number">Number (makes it a token)</option>
            </select></label
          >
          {@render whose(f)}
          {#if f.type === 'text'}
            <label class="field"
              >Start<input value={String(f.start ?? '')} oninput={(e) => (f.start = e.currentTarget.value)} aria-label="{f.name} start" /></label
            >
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
                aria-label="{f.name} start"
              />
            </label>
          {/if}
          {@render shows(f)}
          <!-- (Any stat can go on the plates: text and tags only on the cards, the thin plates have no room for words.) -->
          {@render plates(f)}
          <ColorBox value={statColor(f)} oninput={(e) => (f.color = e.currentTarget.value)} aria-label="{f.name} color" />
          <RowTools menu={() => rowItems('stat', f, i)} name={f.name} remove={() => removeField(f)} deleteLabel="Delete {f.name}" size="tiny" />
        </div>
      </div>
    {:else}
      <p class="hint">No stats yet.</p>
    {/each}
  </div>
</section>

<section class="plates-block" data-plates-block>
  <h3>Plates</h3>
  <!-- (The plates are on stream: nothing 🔒 shows there.) -->
  <label
    class="field plates"
    title="What the players’ plates show besides the score, in every round with no choice of its own in ⚖ This round’s rules: under the score on a board, on each player’s card in RPG and board game rounds (the stage keeps its size)"
    >The plates show<select
      value={game.settings.plates ?? ''}
      onchange={(e) => {
        if (e.currentTarget.value === 'none') game.settings.plates = 'none';
        else delete game.settings.plates;
      }}
      data-plates-show
    >
      <option value="">The tokens and stats ticked On the plates</option>
      <option value="none">Nothing but the score</option>
    </select></label
  >
  <p class="hint" data-plates-counters>
    {#if onPlates.length}
      On the plates{game.settings.plates === 'none' ? ' (not while they show nothing but the score)' : ''}:
      {#each onPlates as f (f.id)}<span class="chip" style:border-color={statColor(f)}>{tokenHeading(f)}{f.owner ? ' · its own plate' : ''}</span>{' '}{/each}
    {:else}
      Nothing is on the plates: a token’s On the plates tick puts it there.
    {/if}
    {#if platesRounds.length}<span data-plates-rounds>Own choice in ⚖ This round’s rules: {platesRounds.join(' · ')}</span>{/if}
  </p>
  <p class="hint" data-plates-headlines>
    {#if headlines.length}
      The big number instead of the score (⚖ This round’s rules): {headlines.map((h) => `${h.round}: ${h.token}`).join(' · ')}.
    {:else}
      The big number on the plates is the score; a round’s ⚖ This round’s rules can make it one of the players’ tokens instead.
    {/if}
  </p>
</section>

<section>
  <h3>Shops</h3>
  <div class="row"><button onclick={addShop}>＋ Add shop</button></div>
  <div class="list" role={game.shops?.length ? 'list' : undefined} aria-label={game.shops?.length ? 'Shops' : undefined}>
    {#each game.shops ?? [] as s, si (s.id)}
      <!-- What the shop charges: with its token deleted (or no one player's now), points until one is picked. -->
      {@const cur = shopCurrency(game, s)}
      {@const gone = shopCurrencyGone(game, s)}
      {@const was = gone ? game.statFields?.find((f) => f.id === s.currency) : undefined}
      {@const forSale = waresOf(s)}
      {@const line = drags.shop.lineAt(s.id)}
      {@const sells = !!iconDrag && !s.stock.some((x) => x.item === iconDrag) && forSale.some((f) => f.id === iconDrag)}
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
            const f = sells ? forSale.find((x) => x.id === iconDrag) : undefined;
            iconDrag = null;
            if (f) stock(s, [f]);
            return;
          }
          dropRow(e, 'shop');
        }}
        oncontextmenu={(e) => rowMenu(e, 'shop', s, si)}
        use:rowKeys={{ move: (d) => move('shop', si, si + d), duplicate: () => duplicate('shop', s), menu: () => rowItems('shop', s, si) }}
      >
        <div class="row">
          {@render grip('shop', s.id, 'shops')}
          <input class="name" bind:value={s.name} aria-label="Shop name" />
          <label class="field" title="Points, or any token each player holds: its prices are counted in it">
            Charges
            <select
              value={gone ? s.currency : cur === 'score' ? SCORE_CURRENCY : cur.id}
              onchange={(e) => setCharge(s, e.currentTarget.value)}
              aria-label="{s.name}: what it charges"
            >
              <!-- Its token was deleted (or isn't one players hold now): say so, rather than seem to charge points by choice. -->
              {#if gone}<option value={s.currency}>⚠ {was ? `${was.name}: not a token players hold` : 'Deleted token'} — pick another</option>{/if}
              <option value={SCORE_CURRENCY}>Points (the score)</option>
              {#each playerTokens(game) as f (f.id)}<option value={f.id}>{tokenHeading(f)}</option>{/each}
            </select>
          </label>
          <label
            class="field"
            title="Shops with the same pool name share their stock: it starts from the In stock number any of them has (unlimited only if none has one)"
            >Shared stock pool<input bind:value={s.pool} placeholder="(none)" class="pool" /></label
          >
          <label class="field" title="Players can sell tokens back here for this share of the price (blank: it doesn't buy things back)">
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
            <thead><tr><th></th><th>Token</th><th>Price ({cur === 'score' ? 'points' : `in ${tokenHeading(cur)}`})</th><th>In stock</th><th></th></tr></thead>
          {/if}
          <tbody>
            {#each s.stock as st, i (wareId(st))}
              {@const wid = wareId(st)}
              {@const wline = wares.lineAt(wid)}
              {@const ware = game.statFields?.find((x) => x.id === st.item)}
              {@const wname = ware?.name ?? 'token'}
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
                  <!-- Another token: the old one's price on this row goes with it (the new one's own price shows). -->
                  <select
                    value={st.item}
                    onchange={(e) => {
                      st.item = e.currentTarget.value;
                      st.price = undefined;
                      if (forSale.find((x) => x.id === st.item)?.unique && (st.qty === null || st.qty > 1)) st.qty = 1;
                    }}
                    aria-label="Token for sale"
                  >
                    {#if !forSale.some((f) => f.id === st.item)}<option value={st.item}
                        >⚠ {ware ? `${ware.name}: not for sale here` : 'Deleted token'} — pick another</option
                      >{/if}
                    <!-- Each token once per shop: the ones other rows sell are greyed out. -->
                    {#each forSale as f (f.id)}<option value={f.id} disabled={f.id !== st.item && s.stock.some((x) => x.item === f.id)}
                        >{tokenHeading(f)}</option
                      >{/each}
                  </select>
                </td>
                <td
                  ><input
                    type="number"
                    class="n"
                    value={st.price ?? ''}
                    placeholder={String(ware?.price ?? 0)}
                    min="0"
                    oninput={(e) => (st.price = e.currentTarget.value === '' ? undefined : Math.max(0, +e.currentTarget.value || 0))}
                    aria-label="Price"
                  /></td
                >
                <td>
                  <!-- (One of a kind: at most 1, and never unlimited.) -->
                  <input
                    type="number"
                    class="n"
                    min="0"
                    max={ware?.unique ? 1 : undefined}
                    value={st.qty ?? ''}
                    placeholder={ware?.unique ? '1' : '∞'}
                    step="1"
                    oninput={(e) => {
                      const v = e.currentTarget.value;
                      const n = Math.max(0, Math.floor(+v || 0));
                      st.qty = ware?.unique ? (v === '' ? 1 : Math.min(1, n)) : v === '' ? null : n;
                    }}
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
            onclick={(e) => stockMenu(e, s)}
            aria-haspopup="menu"
            title={unstocked(s)
              ? 'Pick a token to sell here (or drag a token’s picture onto the shop), or make a new one'
              : forSale.length
                ? 'It sells every token already: make a new one'
                : 'Make a token to sell here'}>＋ Add token to sell ▾</button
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
  .token,
  .stat {
    padding: 4px 0 8px;
    border-bottom: 1px solid var(--border);
  }
  /* A row's fields on one line where they fit, wrapping on a narrow window; ⋯ 🗑 at its end. */
  .line {
    display: flex;
    gap: 8px;
    align-items: flex-end;
    flex-wrap: wrap;
  }
  /* Ticks, grips and small buttons sit on the fields' line (under the labels above them). */
  .line :is(.check, .drag-grip, button.small, :global(.row-tools), :global(input[type='color'])),
  .by-type :is(.check, button.small),
  .shop .row :is(.drag-grip, button.small, :global(.row-tools)) {
    margin-bottom: 5px;
  }
  .line > :global(.row-tools) {
    margin-left: auto;
  }
  /* On a narrow window a name gives way (with ▸ More's summary, below), so ⋯ and 🗑 stay on its line. */
  .line .name {
    flex: 1 1 110px;
    max-width: 170px;
    min-width: 90px;
  }
  .line select,
  .who {
    min-width: 0;
    max-width: 100%;
  }
  /* ▸ More takes what's left of its line, up to its whole summary, and cuts the summary short (all of it is in its
     tooltip) rather than putting ⋯ and 🗑, or itself, on a line of their own. */
  .more-btn {
    flex: 1 1 0;
    min-width: 5em;
    max-width: max-content;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: left;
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
  .n {
    width: 64px;
  }
  .sym {
    width: 48px;
    margin-bottom: 0;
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
    font-size: 20px;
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
  /* A token's picture dragged over a shop that doesn't sell it yet. */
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
