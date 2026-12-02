<!--
  One player's card in the RPG host panel: stats (±), inventory (equip, use, give, drop, remove; drag an item onto
  another player's card or avatar to give it, or onto the stage to drop it there), their sheet on screen, knocked out,
  and converting score to or from a currency. Every change is one undoable step.
-->
<script module lang="ts">
  /** The host folded or unfolded the players' cards (null: not yet), and the card to show them (it flashes). */
  export const playerCards = $state<{ open: boolean | null; flash: string | null }>({ open: null, flash: null });

  /**
   * The players' cards show in the RPG and board game host panels: as the host last chose, in any round of the show,
   * else only on a tall window (on a short one the stage needs the room).
   */
  export function cardsShown(): boolean {
    return playerCards.open ?? window.innerHeight >= 900;
  }
</script>

<script lang="ts">
  import { menuOf, showMenu } from '../../lib/menustate.svelte';
  import { app, toast } from '../../lib/app.svelte';
  import { textOn } from '../../lib/colors';
  import { describeAction, runAction, type CardOffer } from '../../lib/actions';
  import { itemSeenBy, itemWords, maskedItemLabel, PANEL_VIEWER, panelViewer, statSeenBy, statWhere, statWords } from '../../lib/visibility';
  import { offerIn } from '../host/offered.svelte';
  import { teamsOn } from '../../lib/buzz';
  import { buzzerOn } from '../../lib/remote.svelte';
  import {
    formatPoints,
    newId,
    type BoardGameRound,
    type BoardGameState,
    type Game,
    type Player,
    type Session,
    type World,
    type WorldState,
  } from '../../lib/model';
  import { applyScore, score } from '../../lib/session';
  import { blip } from '../../lib/live';
  import {
    addStat,
    clampStat,
    currencyFields,
    entryName,
    formatStat,
    giveItem,
    inventory,
    itemDef,
    logged,
    setStat,
    statFields,
    statNumber,
    statRoom,
    statValue,
  } from '../../lib/toolset';
  import Avatar from '../../lib/rpg/Avatar.svelte';
  import InlineAsk from '../host/InlineAsk.svelte';
  import { dragDone, dropHover, itemDrag } from '../dragdrop.svelte';
  import { count, dropEntry, giveEntry } from './hostops';

  let {
    game,
    session,
    player: p,
    world,
    st,
    board,
    bs,
    hide = false,
    selected,
    ontoggle,
  }: {
    game: Game;
    session: Session;
    player: Player;
    /** RPG rounds: the world (avatar position, dropping items on the screen). */
    world?: World;
    st?: WorldState;
    /** Board-game rounds: for items whose "Use" sends players somewhere. */
    board?: BoardGameRound;
    bs?: BoardGameState;
    /**
     * One window (viewers see this card): its 🔒 host-only stats' values and 🔒 secret items' names wait for 👁 Show, and
     * its steps say “an item” and “a counter changed”; in a board game a secret space not revealed yet is “? (secret)” in
     * what a Use says.
     */
    hide?: boolean;
    selected: string[];
    ontoggle: () => void;
  } = $props();

  const on = $derived(selected.includes(p.id));
  const fields = $derived(statFields(game));
  const items = $derived(inventory(session, p.id));
  const pos = $derived(st?.positions[p.id]);
  const name = $derived(p.name);
  const currencies = $derived(currencyFields(game));
  /** Each player is a team (phone buzzers with Teams): the 🎯 wheel is "Pick a team". */
  const teams = $derived(buzzerOn(game.settings) && teamsOn(game.settings));
  /** 👁 Show pressed: the host-only stats' values and the secret items' names on this card (viewers see them too). */
  let unmasked = $state(false);
  /** One window: host-only stats and secret items wait for 👁 Show. */
  const masked = $derived(hide && !unmasked);
  /** Who sees what the card shows: in one window viewers (the panel's on stream) until 👁 Show, else the host alone. */
  const viewer = $derived(panelViewer(masked));
  /**
   * Not for viewers' eyes in one window (a 🔒 secret item, a 🔒 host-only stat): a step's quiet words never name it,
   * 👁 Show or not (they're kept on the step: the 📜 log shows them in one window).
   */
  const secretItem = (item: string | null | undefined) => !itemSeenBy(itemDef(game, item), PANEL_VIEWER, p.id);
  const hostOnly = (f: (typeof fields)[number]) => !statSeenBy(f, PANEL_VIEWER, p.id);
  /** `n` of an item in a step's quiet words: "an item", "2 items" for a secret one. */
  const quietly = (item: string | null | undefined, n: number, made?: string) => itemWords(game, item, n, PANEL_VIEWER, made, p.id);
  /** What the card calls an entry: a secret one, masked, never by its name (“🔒 an item”). */
  const shownName = (e: (typeof items)[number]) =>
    itemSeenBy(itemDef(game, e.item), viewer, p.id) ? entryName(game, e) : `🔒 ${itemWords(game, e.item, 1, viewer, e.name, p.id)}`;
  /**
   * One window, with something on the card to keep off stream: the 👁 Show / 🙈 Hide button (the ＋ Item… list's secret
   * items count, as it numbers them until then).
   */
  const hasSecrets = $derived(hide && (fields.some(hostOnly) || (game.items ?? []).some((d) => !itemSeenBy(d, PANEL_VIEWER))));
  /** A step's one-window words, where they differ (else none). */
  const quietIf = (text: string, quiet: string) => (quiet === text ? undefined : quiet);
  let convertAmt = $state<number | null>(null);
  let convertField = $state('');
  const cf = $derived(currencies.find((f) => f.id === convertField) ?? currencies[0]);

  // Their card was asked for (from their menu): it comes into view and flashes.
  let cardEl = $state<HTMLElement>();
  $effect(() => {
    if (playerCards.flash !== p.id || !cardEl) return;
    cardEl.scrollIntoView({ block: 'nearest' });
    const t = setTimeout(() => (playerCards.flash = null), 1200);
    return () => clearTimeout(t);
  });

  function bump(fieldId: string, delta: number): void {
    const f = fields.find((x) => x.id === fieldId);
    if (!f) return;
    let changed = 0;
    const by = `${delta > 0 ? '+' : '−'}${Math.abs(delta)}`;
    const text = `${name}: ${f.name} ${by}`;
    // (A host-only one's step says "a counter changed" in one window: ActionEvent.quiet.)
    logged(session, text, () => (changed = addStat(game, session, p.id, f, delta)), undefined, quietIf(text, statWords(f, by, PANEL_VIEWER, name, p.id)));
    if (!changed) {
      // (Past its limit already, as after a Buy anyway: says where it is. A host-only one, masked: not the number.)
      const now = statNumber(game, session, p.id, f);
      const lim = delta > 0 ? f.max : f.min;
      if (!statSeenBy(f, viewer, p.id)) return void toast(`${name}’s ${f.name} is at its ${delta > 0 ? 'max' : 'min'} already`);
      toast(
        now === lim
          ? `${name}’s ${f.name} is already at its ${delta > 0 ? 'max' : 'min'} (${lim})`
          : `${name}’s ${f.name} is at ${now}, ${delta > 0 ? 'above its max' : 'below its min'} (${lim})`,
      );
    } else if (delta < 0 && !f.currency) blip(app.live, 'hurt');
  }

  /** Set a stat (a number stays within the field's min and max: the log says what it became). */
  function set(fieldId: string, v: string | boolean | string[]): void {
    const f = fields.find((x) => x.id === fieldId);
    if (!f) return;
    const value = clampStat(f, f.type === 'number' ? Number(v) : v);
    const to = `= ${Array.isArray(value) ? value.join(', ') : value}`;
    const text = `${name}: ${f.name} ${to}`;
    // (A host-only one's step doesn't say what it became in one window, "a counter changed": ActionEvent.quiet.)
    logged(session, text, () => setStat(session, p.id, f, value), undefined, quietIf(text, statWords(f, to, PANEL_VIEWER, name, p.id)));
  }

  // "Something else…" and Use ask inline (a browser dialog would show on stream).
  /** "Something else…" was picked: the made-up item's name is being typed. */
  let naming = $state(false);
  /** The item whose Use is being asked about. */
  let using = $state<string | null>(null);

  function giveNew(itemId: string): void {
    if (!itemId) return;
    if (itemId === '*') return void (naming = true);
    const def = itemDef(game, itemId);
    logged(
      session,
      `${name} gets ${def?.name}`,
      () => giveItem(game, session, p.id, itemId, 1),
      undefined,
      secretItem(itemId) ? `${name} gets ${quietly(itemId, 1)}` : undefined,
    );
  }

  /** An item made up on the spot (not one of the game's items). */
  function giveMadeUp(n: string): void {
    naming = false;
    logged(session, `${name} gets ${n}`, () => giveItem(game, session, p.id, null, 1, n));
  }

  /** A change to one of their entries, as one step (`quiet`: its words for one window, for a secret item). */
  function change(entryId: string, text: string, fn: (list: typeof items, i: number) => void, quiet?: string): void {
    logged(
      session,
      `${name}: ${text}`,
      () => {
        const list = session.inventories?.[p.id];
        const i = list?.findIndex((e) => e.id === entryId) ?? -1;
        if (list && i >= 0) fn(list, i);
      },
      undefined,
      quiet && `${name}: ${quiet}`,
    );
  }
  /** Equip or unequip a worn item, as one step. */
  function wear(e: (typeof items)[number], name: string): void {
    const verb = e.equipped ? 'unequips' : 'equips';
    change(e.id, `${verb} ${name}`, (l, i) => (l[i].equipped = !e.equipped), secretItem(e.item) ? `${verb} ${quietly(e.item, 1)}` : undefined);
  }

  function use(entryId: string): void {
    const e = items.find((x) => x.id === entryId);
    const def = itemDef(game, e?.item);
    using = null;
    if (!e || !def?.onUse?.length) return;
    const actions = def.onUse;
    // (A 🤫 card it offers counts as using it: the host sends it from the offer.)
    let offered = false;
    const offer = offerIn(session);
    // "The party" is the party the player using it is in (where they are), not the one viewers follow.
    const ctx = {
      game,
      session,
      live: app.live,
      world,
      st,
      board,
      bs,
      hide,
      selected,
      chosen: [p.id],
      teams,
      at: st?.positions[p.id]?.screen,
      offerCard: (o: CardOffer) => ((offered = true), offer(o)),
      // (Using an item is spending: a counter that never goes down from play still goes down.)
      source: 'spend' as const,
    };
    let said: string[] = [];
    let did = false;
    // One undoable step: what it does, and using it up (only when it did something: "Pick who it's for first" keeps it).
    // (A secret item's says “an item” in one window.)
    logged(
      session,
      `${name} uses ${def.name}`,
      () => {
        const before = JSON.stringify([session, app.live]);
        // (Its steps and points say it both ways, for one window: a secret item, a secret item it gives or takes, and in a
        // board game a Send to a secret space, never by name.)
        said = actions.map((a) => {
          const text = `${name} uses ${def.name}: ${describeAction(game, a, 'use', teams)}`;
          const quiet = `${name} uses ${quietly(def.id, 1)}: ${describeAction(game, a, 'use', teams, bs, true)}`;
          return runAction(ctx, a, text, quiet === text ? undefined : quiet);
        });
        did = offered || JSON.stringify([session, app.live]) !== before;
        if (did && !def.wearable) change(entryId, `used ${def.name}`, (list, i) => (list[i].qty > 1 ? list[i].qty-- : list.splice(i, 1)));
      },
      undefined,
      secretItem(def.id) ? `${name} uses ${quietly(def.id, 1)}` : undefined,
    );
    // Nothing changed (HP already full, nobody picked…): say so, as it isn't used up. (Notes only remind the host.)
    const idle = !did && actions.some((a) => a.do !== 'note');
    // (A secret item, masked: what it did isn't said on stream either.)
    if (!itemSeenBy(def, viewer, p.id))
      return void toast(idle ? `It did nothing${def.wearable ? '' : `, so ${name} keeps it`}` : `${name} used ${quietly(def.id, 1)}`, 3000);
    toast(idle ? `${def.name} did nothing${def.wearable ? '' : `, so ${name} keeps it`} (${said.join(' · ')})` : said.join(' · '), 3000);
  }

  /** How many of a stack the give / drop / remove buttons move (1 unless typed). */
  let amounts = $state<Record<string, number>>({});
  const howMany = (entryId: string, qty: number) => Math.max(1, Math.min(qty, Math.round(amounts[entryId] ?? 1) || 1));

  function give(entryId: string, to: string): void {
    const e = items.find((x) => x.id === entryId);
    if (!e) return;
    giveEntry(game, session, p.id, to, entryId, howMany(entryId, e.qty), hide);
    delete amounts[entryId];
  }

  function remove(entryId: string): void {
    const e = items.find((x) => x.id === entryId);
    if (!e) return;
    const n = howMany(entryId, e.qty);
    change(
      entryId,
      `loses ${count(n, entryName(game, e))}`,
      (l, i) => (l[i].qty > n ? (l[i].qty -= n) : l.splice(i, 1)),
      secretItem(e.item) ? `loses ${quietly(e.item, n, e.name)}` : undefined,
    );
    delete amounts[entryId];
  }

  function drop(entryId: string): void {
    const e = items.find((x) => x.id === entryId);
    if (!e || !pos) return;
    dropEntry(game, session, p.id, entryId, howMany(entryId, e.qty), undefined, hide);
    delete amounts[entryId];
  }

  /** An item from another player's card dragged over this one: it would go to them. */
  const itemFromElsewhere = () => !!itemDrag.now && itemDrag.now.from !== p.id;

  /** Another player's item dropped on this card: they give it to this player (as many as their amount box says). */
  function dropItem(e: DragEvent): void {
    const d = itemDrag.now;
    dragDone();
    if (!d || d.from === p.id) return;
    e.preventDefault();
    giveEntry(game, session, d.from, p.id, d.entryId, d.n, hide);
  }

  function convert(toCurrency: boolean): void {
    const amt = Math.abs(convertAmt ?? 0);
    if (!amt || !cf) return;
    // A 🔒 host-only currency: its steps and the 📜 log's points say "a counter changed" in one window, and while the card
    // masks it its toasts give no amount of it (the score's change is on the plates anyway).
    const hidden = hostOnly(cf);
    const quiet = !statSeenBy(cf, viewer, p.id);
    // One undoable step: the points and the currency change together.
    if (toCurrency) {
      const have = score(session, p.id);
      if (have < amt) return void toast(`${name} only has ${formatPoints(have, game.settings.currencySymbol)}`);
      // Only as much as fits under the currency's max: the rest stays as score (it isn't lost).
      const room = statRoom(game, session, p.id, cf);
      if (room <= 0) return void toast(quiet ? `${name} has no room for more` : `${name}’s ${cf.name} is full (${formatStat(cf, cf.max ?? 0)} at most)`);
      const n = Math.min(amt, room);
      const pts = formatPoints(n, game.settings.currencySymbol);
      logged(
        session,
        `${name}: ${pts} score → ${formatStat(cf, n)}`,
        () => {
          for (const e of applyScore(session, game, [p.id], -n, `Converted to ${cf.name}`)) if (hidden) e.quiet = 'Converted: a counter changed';
          addStat(game, session, p.id, cf, n);
        },
        undefined,
        hidden ? `${name}: ${pts} score converted, a counter changed` : undefined,
      );
      if (n < amt)
        toast(
          quiet
            ? 'Only part of it fit: the rest stays as score'
            : `Only ${formatStat(cf, n)} fit (${cf.name} goes up to ${formatStat(cf, cf.max ?? 0)}): the rest stays as score`,
          4000,
        );
    } else {
      // Never below the currency's min (it would keep the rest, and the score would gain it anyway).
      const have = statNumber(game, session, p.id, cf) - Math.max(0, cf.min ?? 0);
      if (have < amt)
        return void toast(quiet ? `${name} doesn’t have that much to convert` : `${name} only has ${formatStat(cf, Math.max(0, have))} to convert`);
      logged(
        session,
        `${name}: ${formatStat(cf, amt)} → score`,
        () => {
          addStat(game, session, p.id, cf, -amt);
          for (const e of applyScore(session, game, [p.id], amt, `Converted from ${cf.name}`)) if (hidden) e.quiet = 'Converted: a counter changed';
        },
        undefined,
        hidden ? `${name}: a counter changed, converted to score` : undefined,
      );
    }
    convertAmt = null;
  }
</script>

<div
  class="pc"
  class:on
  class:flash={playerCards.flash === p.id}
  class:drop-on={dropHover.at === `player:${p.id}`}
  style:--c={p.color}
  bind:this={cardEl}
  role="group"
  aria-label="{p.name}'s card"
  ondragover={(e) => {
    if (!itemFromElsewhere()) return;
    e.preventDefault();
    dropHover.at = `player:${p.id}`;
  }}
  ondragleave={(e) => !cardEl?.contains(e.relatedTarget as Node) && dropHover.at === `player:${p.id}` && (dropHover.at = null)}
  ondrop={dropItem}
>
  <div class="row head" data-player-id={p.id}>
    <button
      class="who"
      onclick={ontoggle}
      style:background={on ? p.color : undefined}
      style:color={on ? textOn(p.color) : undefined}
      aria-pressed={on}
      draggable={st ? 'true' : undefined}
      ondragstart={st ? (e) => e.dataTransfer?.setData('text/x-player', p.id) : undefined}
      title="Select (key {session.players.findIndex((x) => x.id === p.id) + 1}) · right-click for their menu{st ? ' · drag onto a party to join it' : ''}"
    >
      <Avatar player={p} size={28} />
      <span class="name">{p.name}</span>
    </button>
    <span class="score">{formatPoints(score(session, p.id), game.settings.currencySymbol)}</span>
    <span class="spacer"></span>
    {#if pos && st}
      {@const w = st}
      <button
        class="tiny"
        class:on={pos.down}
        title="Knocked out (shown grey and tipped over)"
        aria-label="{name} knocked out"
        aria-pressed={!!pos.down}
        onclick={() => logged(session, `${name} ${pos.down ? 'gets up' : 'is knocked out'}`, () => (w.positions[p.id].down = !pos.down))}>💫</button
      >
      <button
        class="tiny"
        class:on={pos.hidden}
        title="Hide their avatar from the screen"
        aria-label="Hide {name}'s avatar"
        aria-pressed={!!pos.hidden}
        onclick={() => logged(session, `${name} ${pos.hidden ? 'shown' : 'hidden'}`, () => (w.positions[p.id].hidden = !pos.hidden))}>🫥</button
      >
    {/if}
    {#if hasSecrets}
      <!-- One window: the host-only stats' values and the secret items' names, here only when asked for. -->
      <button
        class="tiny"
        class:on={unmasked}
        aria-pressed={unmasked}
        title={unmasked ? 'Hide the host-only stats and secret items again' : 'Shows their host-only stats and secret items here (viewers see them too)'}
        onclick={() => (unmasked = !unmasked)}>{unmasked ? '🙈 Hide' : '👁 Show'}</button
      >
    {/if}
    <button
      class="tiny"
      title="Show {p.name}'s sheet on screen (I)"
      aria-label="Show {p.name}'s sheet on screen"
      onclick={() => (app.live.overlay = { kind: 'sheet', nonce: newId(), playerId: p.id })}>📺</button
    >
  </div>
  {#if fields.length}
    <!-- Two stats a line (name, value, name, value), so a card stays short. -->
    <div class="stats">
      {#each fields as f (f.id)}
        {@const v = statValue(game, session, p.id, f)}
        <span class="k" title="{f.name}: {hostOnly(f) ? 'host only' : statWhere(f) === 'sheet' ? 'on the player sheet' : 'on the stats strip'}">
          {f.name}{hostOnly(f) ? ' 🔒' : ''}
        </span>
        <span class="v">
          {#if !statSeenBy(f, viewer, p.id)}
            <!-- One window: its value stays off stream (± still work, unseen) until 👁 Show. -->
            {#if f.type === 'number'}<button class="tiny" onclick={() => bump(f.id, -1)} aria-label="{p.name} {f.name} minus 1">−</button>{/if}
            <span class="hid" title="Host only: 👁 Show shows it (viewers see it too)">•••</span>
            {#if f.type === 'number'}<button class="tiny" onclick={() => bump(f.id, 1)} aria-label="{p.name} {f.name} plus 1">+</button>{/if}
          {:else if f.type === 'number'}
            <button class="tiny" onclick={() => bump(f.id, -1)} aria-label="{p.name} {f.name} minus 1">−</button>
            <!-- Its max is in the tooltip (the stats strip's bar shows it too): the box fits beside the next stat's name. -->
            <input
              class="sn"
              type="number"
              value={v}
              aria-label="{p.name} {f.name}"
              title={f.max === undefined ? undefined : `Up to ${f.max}`}
              onchange={(e) => {
                // Emptied (to type another): the stat stays as it was.
                if (e.currentTarget.value.trim()) set(f.id, e.currentTarget.value);
                // Kept within min and max: the box shows what it became (even when that's what it was).
                e.currentTarget.value = String(statValue(game, session, p.id, f));
              }}
              onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
            <button class="tiny" onclick={() => bump(f.id, 1)} aria-label="{p.name} {f.name} plus 1">+</button>
          {:else if f.type === 'checkbox'}
            <input type="checkbox" checked={!!v} onchange={(e) => set(f.id, e.currentTarget.checked)} aria-label="{p.name} {f.name}" />
          {:else if f.type === 'tags'}
            <input
              class="txt"
              value={Array.isArray(v) ? v.join(', ') : ''}
              placeholder="tag, tag"
              aria-label="{p.name} {f.name}"
              onchange={(e) =>
                set(f.id, [
                  ...new Set(
                    e.currentTarget.value
                      .split(',')
                      .map((t) => t.trim())
                      .filter(Boolean),
                  ),
                ])}
            />
          {:else}
            <input class="txt" value={String(v)} aria-label="{p.name} {f.name}" onchange={(e) => set(f.id, e.currentTarget.value)} />
          {/if}
        </span>
      {/each}
    </div>
  {/if}
  <div class="inv">
    {#each items as e (e.id)}
      {@const def = itemDef(game, e.item)}
      {@const hid = !itemSeenBy(def, viewer, p.id)}
      {@const about = hid ? undefined : (def?.hostNotes ?? def?.description)}
      {@const shown = shownName(e)}
      <div
        class="row it"
        role="group"
        aria-label={shown}
        oncontextmenu={(ev) =>
          showMenu(
            ev,
            menuOf({
              heading: `${shown}${e.qty > 1 ? ` ×${e.qty}` : ''}`,
              verbs: [
                ...(def?.wearable
                  ? [
                      {
                        label: e.equipped ? 'Unequip' : 'Equip',
                        onclick: () => wear(e, def.name),
                      },
                    ]
                  : []),
                ...(def?.onUse?.length ? [{ label: 'Use…', onclick: () => (using = e.id) }] : []),
              ],
              // (Where it goes: to another player, or onto the stage.)
              move: [
                ...session.players
                  .filter((x) => x.id !== p.id)
                  .map((o) => ({ label: `Give ${e.qty > 1 ? howMany(e.id, e.qty) + ' ' : ''}to ${o.name}`, onclick: () => give(e.id, o.id) })),
                ...(pos ? [{ label: '⬇ Drop it here', onclick: () => drop(e.id) }] : []),
              ],
              // (Off this player: the item stays in the game.)
              delete: { label: '🗑 Remove', onclick: () => remove(e.id) },
            }),
          )}
      >
        <!-- Only the name drags: a press on the buttons, the amount box or Give → that moves a little is still a press. -->
        <span
          class="nm"
          draggable="true"
          ondragstart={(ev) => {
            itemDrag.now = { from: p.id, entryId: e.id, n: howMany(e.id, e.qty) };
            ev.dataTransfer?.setData('text/x-item', e.id);
            if (ev.dataTransfer) ev.dataTransfer.effectAllowed = 'move';
          }}
          ondragend={dragDone}
          role="presentation"
          title="{shown}{about ? `: ${about}` : ''}{hid ? ' (👁 Show shows it, viewers see it too)' : ''} · drag onto another player to give it{pos
            ? ', or onto the stage to drop it there'
            : ''}"
        >
          {shown}{e.qty > 1 ? ` ×${e.qty}` : ''}{secretItem(e.item) && !hid ? ' 🔒' : ''}
        </span>
        <!-- The buttons stay together: on the name's line, or all on the next one. -->
        <span class="acts">
          {#if def?.wearable}
            <button class="tiny" class:on={e.equipped} aria-pressed={!!e.equipped} onclick={() => wear(e, def.name)}>
              {e.equipped ? 'Unequip' : 'Equip'}
            </button>
          {/if}
          {#if def?.onUse?.length}<button class="tiny" class:on={using === e.id} aria-pressed={using === e.id} onclick={() => (using = e.id)}>Use</button>{/if}
          {#if e.qty > 1}
            <input
              class="qty"
              type="number"
              min="1"
              max={e.qty}
              value={amounts[e.id] ?? 1}
              oninput={(ev) => (amounts[e.id] = +ev.currentTarget.value)}
              aria-label="How many of {shown}"
              title="How many to give, drop or remove"
            />
          {/if}
          <select
            class="tiny"
            aria-label="Give {shown} to"
            onchange={(ev) => {
              const to = ev.currentTarget.value;
              ev.currentTarget.value = '';
              // Let go of the keys: shortcuts ignore a focused select, and arrow keys would give it to someone else.
              ev.currentTarget.blur();
              if (to) give(e.id, to);
            }}
          >
            <option value="">Give →</option>
            {#each session.players.filter((x) => x.id !== p.id) as o (o.id)}<option value={o.id}>{o.name}</option>{/each}
          </select>
          {#if pos}<button
              class="tiny"
              title="Drop it on this screen (it can be picked up again)"
              aria-label="Drop {shown} on this screen"
              onclick={() => drop(e.id)}>⬇</button
            >{/if}
          <button
            class="tiny danger"
            title="Remove {e.qty > 1 ? 'that many' : 'it'} (Undo brings it back)"
            aria-label="Remove {shown}"
            onclick={() => remove(e.id)}>🗑</button
          >
        </span>
      </div>
      {#if using === e.id && def?.onUse?.length}
        <InlineAsk
          text={hid
            ? `${name} uses ${shown} (👁 Show says what it does). ${def.wearable ? 'Use it?' : 'Use it up?'}`
            : `${name} uses ${def.name}: ${def.onUse.map((a) => describeAction(game, a, 'use', teams, hide ? bs : undefined, masked)).join(', ')}. ${def.wearable ? 'Use it?' : 'Use it up?'}`}
          ok="Use"
          onok={() => use(e.id)}
          oncancel={() => (using = null)}
        />
      {/if}
    {/each}
    <select
      class="tiny add"
      aria-label="Give {p.name} an item"
      onchange={(ev) => {
        const v = ev.currentTarget.value;
        ev.currentTarget.value = '';
        // Let go of the keys: shortcuts ignore a focused select, and arrow keys would give another item.
        ev.currentTarget.blur();
        giveNew(v);
      }}
    >
      <option value="">＋ Item…</option>
      {#each game.items ?? [] as it (it.id)}<option value={it.id}>{maskedItemLabel(game, it, viewer)}</option>{/each}
      <option value="*">Something else…</option>
    </select>
    {#if naming}
      <InlineAsk field="Name of the item" ok="Give" onok={giveMadeUp} oncancel={() => (naming = false)} />
    {/if}
  </div>
  {#if currencies.length}
    <div class="row conv">
      <input class="num" type="number" min="0" placeholder="Amt" bind:value={convertAmt} aria-label="Amount to convert" />
      {#if currencies.length > 1}
        <!-- Shows the one the buttons use (the first, until another is picked). -->
        <select class="tiny" value={cf?.id} onchange={(e) => (convertField = e.currentTarget.value)} aria-label="Currency">
          {#each currencies as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
        </select>
      {/if}
      <button class="tiny" disabled={!convertAmt} onclick={() => convert(true)} title="Take it off the score, add it to {cf?.name}">Score → {cf?.name}</button>
      <button class="tiny" disabled={!convertAmt} onclick={() => convert(false)} title="Take it off {cf?.name}, add it to the score">{cf?.name} → Score</button>
    </div>
  {/if}
</div>

<style>
  .pc {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 5px;
    border: 2px solid var(--c);
    border-radius: 8px;
    min-width: 250px;
    flex: 0 1 300px;
    font-size: 12px;
  }
  .pc.on {
    box-shadow: 0 0 0 2px var(--c);
  }
  /* A dragged item would go to them. */
  .pc.drop-on {
    outline: 2px dashed var(--accent);
    outline-offset: 2px;
  }
  /* Asked for from their menu. */
  .pc.flash {
    animation: flash 0.4s ease 3;
  }
  @keyframes flash {
    50% {
      box-shadow:
        0 0 0 4px var(--c),
        0 0 18px var(--c);
    }
  }
  .it .nm[draggable='true'] {
    cursor: grab;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
  }
  /* One line: a long name is cut short (it's in full on the stats strip and the sheet), so 📺 stays beside it. */
  .head {
    flex-wrap: nowrap;
  }
  .who {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    font-weight: 700;
    padding: 2px 8px 2px 2px;
    /* (Selected, it's filled with their color, as a player's chip is.) */
    border-color: var(--control-border);
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .score {
    font-weight: 700;
  }
  .stats {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto minmax(0, 1fr);
    gap: 3px 4px;
    align-items: center;
  }
  .k {
    max-width: 64px;
    opacity: 0.85;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* The second stat on a line stands apart from the first. */
  .k:nth-child(4n + 3) {
    margin-left: 6px;
  }
  .v {
    display: flex;
    align-items: center;
    gap: 2px;
    min-width: 0;
  }
  /* A host-only stat's value, in one window until 👁 Show: where its box would be. */
  .hid {
    flex: 1;
    min-width: 24px;
    text-align: center;
    opacity: 0.7;
  }
  .num {
    width: 64px;
    padding: 1px 4px;
  }
  /* A stat's number: − and + do what the box's spinners would, so they're hidden (they'd cover the number). */
  .sn {
    flex: 1;
    min-width: 24px;
    padding: 1px 3px;
    appearance: textfield;
  }
  .sn::-webkit-inner-spin-button {
    display: none;
  }
  .v .tiny {
    padding: 1px 4px;
  }
  .txt {
    flex: 1;
    min-width: 0;
    padding: 1px 4px;
  }
  .tiny {
    font-size: 12px;
    padding: 1px 6px;
  }
  .inv {
    display: flex;
    flex-direction: column;
    gap: 2px;
    border-top: 1px solid var(--border);
    padding-top: 3px;
  }
  .qty {
    width: 44px;
    padding: 0 3px;
  }
  /* A long name is cut short (it's in full in its tooltip). */
  .nm {
    flex: 1;
    min-width: 60px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .acts {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-left: auto;
  }
  /* A long item or player name never widens the card (the Give → list gets narrower). */
  .add,
  .acts {
    max-width: 100%;
  }
  .acts select {
    min-width: 0;
  }
  .add {
    align-self: flex-start;
  }
</style>
