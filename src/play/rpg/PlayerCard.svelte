<!--
  One player's stats and items, under their row in 👥 Players (in every round): their own stats (±; a game's or an
  opponent's counter is on 👥 Players' 🏦 The game line instead), inventory (equip, use, give, drop, remove; drag an item
  onto another player's card to give it, ⬇ drops it on their screen: the stage behind 👥 Players is out of reach while
  it's open), their sheet on screen, and in an RPG round knocked out and hidden. Every change is one undoable step.
-->
<script module lang="ts">
  /**
   * `flash`: the card to show (from I, or 👥 Their stats & items on their menu): it comes into view and flashes. `ask`: a
   * card asked for from a round's box (an RPG's or a board game's 👥 by a name), for 👥 Players to open at (Play does).
   */
  export const playerCards = $state<{ flash: string | null; ask: string | null }>({ flash: null, ask: null });
</script>

<script lang="ts">
  import { menuOf, showMenu } from '../../lib/menustate.svelte';
  import { app, toast } from '../../lib/app.svelte';
  import { describeAction } from '../../lib/actions';
  import { itemSeenBy, itemWords, maskedItemLabel, maskedStatLabel, PANEL_VIEWER, panelViewer, statSeenBy, statShows } from '../../lib/visibility';
  import { teamsOn } from '../../lib/buzz';
  import { buzzerOn } from '../../lib/remote.svelte';
  import { newId, type BoardGameRound, type BoardGameState, type Game, type Player, type Session, type World, type WorldState } from '../../lib/model';
  import { entryName, giveItem, inventory, itemDef, logged, playerFields, statFields, statValue } from '../../lib/toolset';
  import InlineAsk from '../host/InlineAsk.svelte';
  import { dragDone, dropHover, itemDrag } from '../dragdrop.svelte';
  import { bumpStat, count, dropEntry, giveEntry, setStatNow, useEntry } from './hostops';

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
    /** The players selected in the host panel (an item's Use can be for them). */
    selected: string[];
  } = $props();

  const fields = $derived(playerFields(game));
  const items = $derived(inventory(session, p.id));
  const pos = $derived(st?.positions[p.id]);
  const name = $derived(p.name);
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
  /**
   * A stat's name as the card says it: in one window a 🔒 host-only one is "🔒 Counter 1" until 👁 Show secrets (its
   * name, too, is kept off stream), numbered among the game's host-only stats as 👥 Players' 🏦 The game line has them.
   */
  const allFields = $derived(statFields(game));
  const statLabel = (f: (typeof fields)[number]) => maskedStatLabel(allFields, f, viewer);
  /** Where a stat shows, in the editor's Shows words. */
  const statWhereWords = (f: (typeof fields)[number]) =>
    ({
      plates: 'on the plates and the stats strip',
      'plates-sheet': 'on the plates (the player sheet otherwise)',
      hud: 'on the stats strip',
      sheet: 'on the player sheet',
      hidden: 'host only',
    })[statShows(f)];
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

  // Their card was asked for (from their menu): it comes into view and flashes.
  let cardEl = $state<HTMLElement>();
  $effect(() => {
    if (playerCards.flash !== p.id || !cardEl) return;
    cardEl.scrollIntoView({ block: 'nearest' });
    const t = setTimeout(() => (playerCards.flash = null), 1200);
    return () => clearTimeout(t);
  });

  /** ± on a stat: one step (hostops.ts bumpStat), "a counter changed" for a host-only one in one window. */
  function bump(fieldId: string, delta: number): void {
    const f = fields.find((x) => x.id === fieldId);
    const said = f && bumpStat(game, session, p.id, f, delta, viewer);
    if (said) toast(said);
  }

  /** Set a stat (a number stays within the field's min and max: the log says what it became). */
  function set(fieldId: string, v: string | boolean | string[]): void {
    const f = fields.find((x) => x.id === fieldId);
    if (f) setStatNow(game, session, p.id, f, v);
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
    using = null;
    const said = useEntry(game, session, p.id, entryId, { world, st, board, bs, hide, selected, teams, viewer });
    if (said) toast(said, 3000);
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
</script>

<div
  class="pc"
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
  <!-- (Their row above has their name and score.) One line, wrapping as it must: their stats (a narrow box each), their
       items (a chip each, its buttons beside it), ＋ Item…, then 💫 🫥 👁 📺 at its end. So in one window, where 👥 Players
       has the band under the stage, a player takes a line or two and several are in sight at once. -->
  <div class="line" data-player-id={p.id}>
    {#each fields as f (f.id)}
      {@const v = statValue(game, session, p.id, f)}
      {@const nm = statLabel(f)}
      <span class="st" data-stat={f.id}>
        <span class="k" title="{nm}: {hostOnly(f) ? 'host only' : statWhereWords(f)}">{nm}{hostOnly(f) && nm === f.name ? ' 🔒' : ''}</span>
        {#if !statSeenBy(f, viewer, p.id)}
          <!-- One window: its value stays off stream (± still work, unseen) until 👁 Show secrets. -->
          {#if f.type === 'number'}<button class="tiny" onclick={() => bump(f.id, -1)} aria-label="{p.name} {nm} minus 1">−</button>{/if}
          <span class="hid" title="Host only: 👁 Show secrets shows it (viewers see it too)">•••</span>
          {#if f.type === 'number'}<button class="tiny" onclick={() => bump(f.id, 1)} aria-label="{p.name} {nm} plus 1">＋</button>{/if}
        {:else if f.type === 'number'}
          <button class="tiny" onclick={() => bump(f.id, -1)} aria-label="{p.name} {nm} minus 1">−</button>
          <!-- Its max is in the tooltip (the stats strip's bar shows it too). -->
          <input
            class="sn"
            type="number"
            value={v}
            aria-label="{p.name} {nm}"
            title={f.max === undefined ? undefined : `Up to ${f.max}`}
            onchange={(e) => {
              // Emptied (to type another): the stat stays as it was.
              if (e.currentTarget.value.trim()) set(f.id, e.currentTarget.value);
              // Kept within min and max: the box shows what it became (even when that's what it was).
              e.currentTarget.value = String(statValue(game, session, p.id, f));
            }}
            onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
          <button class="tiny" onclick={() => bump(f.id, 1)} aria-label="{p.name} {nm} plus 1">＋</button>
        {:else if f.type === 'checkbox'}
          <input type="checkbox" checked={!!v} onchange={(e) => set(f.id, e.currentTarget.checked)} aria-label="{p.name} {nm}" />
        {:else if f.type === 'tags'}
          <input
            class="txt"
            value={Array.isArray(v) ? v.join(', ') : ''}
            placeholder="tag, tag"
            aria-label="{p.name} {nm}"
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
          <input class="txt" value={String(v)} aria-label="{p.name} {nm}" onchange={(e) => set(f.id, e.currentTarget.value)} />
        {/if}
      </span>
    {/each}
    {#each items as e (e.id)}
      {@const def = itemDef(game, e.item)}
      {@const hid = !itemSeenBy(def, viewer, p.id)}
      {@const about = hid ? undefined : (def?.hostNotes ?? def?.description)}
      {@const shown = shownName(e)}
      <span
        class="it"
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
              // (Where it goes: to another player, or onto their screen.)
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
          title="{shown}{about ? `: ${about}` : ''}{hid
            ? ' (👁 Show secrets shows it, viewers see it too)'
            : ''} · drag onto another player’s card to give it{pos ? ' (⬇ drops it on their screen)' : ''}"
        >
          {shown}{e.qty > 1 ? ` ×${e.qty}` : ''}{secretItem(e.item) && !hid ? ' 🔒' : ''}
        </span>
        <!-- The buttons stay together, beside the name. -->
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
            class="tiny give"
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
      </span>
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
    <span class="end">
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
        <!-- One window: the host-only stats' names and values and the secret items' names, here only when asked for. -->
        <button
          class="tiny"
          class:on={unmasked}
          aria-pressed={unmasked}
          title={unmasked
            ? 'Hide the host-only stats and secret items again'
            : 'Shows their host-only stats and secret items here: this panel is on stream, so viewers see them too'}
          onclick={() => (unmasked = !unmasked)}>{unmasked ? '🙈 Hide secrets' : '👁 Show secrets'}</button
        >
      {/if}
      <button
        class="tiny"
        title="Show {p.name}'s sheet on screen (Shift+I: the selected player's)"
        onclick={() => (app.live.overlay = { kind: 'sheet', nonce: newId(), playerId: p.id })}>📺 Show sheet</button
      >
    </span>
  </div>
  {#each items as e (e.id)}
    {@const def = itemDef(game, e.item)}
    {#if using === e.id && def?.onUse?.length}
      {@const hid = !itemSeenBy(def, viewer, p.id)}
      {@const shown = shownName(e)}
      <InlineAsk
        text={hid
          ? `${name} uses ${shown} (👁 Show secrets says what it does). ${def.wearable ? 'Use it?' : 'Use it up?'}`
          : `${name} uses ${def.name}: ${def.onUse.map((a) => describeAction(game, a, 'use', teams, hide ? bs : undefined, masked)).join(', ')}. ${def.wearable ? 'Use it?' : 'Use it up?'}`}
        ok="Use"
        onok={() => use(e.id)}
        oncancel={() => (using = null)}
      />
    {/if}
  {/each}
  {#if naming}
    <InlineAsk field="Name of the item" ok="Give" onok={giveMadeUp} oncancel={() => (naming = false)} />
  {/if}
</div>

<style>
  .pc {
    display: flex;
    flex-direction: column;
    gap: 3px;
    /* (Under their row: a line of their color down its left, as their row's chip has.) */
    border-left: 2px solid var(--c);
    padding: 2px 0 2px 8px;
    font-size: 12px;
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
  .line {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 10px;
  }
  /* A stat: its name, then − box ＋ (a narrow box: numbers are short). */
  .st {
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }
  .k {
    max-width: 110px;
    margin-right: 2px;
    opacity: 0.85;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* A host-only stat's value, in one window until 👁 Show secrets: where its box would be. */
  .hid {
    min-width: 44px;
    text-align: center;
    opacity: 0.7;
  }
  /* A stat's number: − and ＋ do what the box's spinners would, so they're hidden (they'd cover the number). */
  .sn {
    width: 52px;
    padding: 1px 3px;
    appearance: textfield;
  }
  .sn::-webkit-inner-spin-button {
    display: none;
  }
  .st .tiny {
    padding: 1px 4px;
  }
  .txt {
    width: 110px;
    padding: 1px 4px;
  }
  .tiny {
    font-size: 12px;
    padding: 1px 6px;
  }
  /* An item: a chip with its buttons. */
  .it {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: 100%;
    padding: 1px 2px 1px 8px;
    border: 1px solid var(--border);
    border-radius: 999px;
  }
  .it .nm[draggable='true'] {
    cursor: grab;
  }
  .qty {
    width: 44px;
    padding: 0 3px;
  }
  /* A long name is cut short (it's in full in its tooltip). */
  .nm {
    min-width: 30px;
    max-width: 160px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .acts {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    min-width: 0;
  }
  /* A long player name never widens the chip (the Give → list gets narrower). */
  .give {
    min-width: 0;
    max-width: 90px;
  }
  .add {
    max-width: 130px;
  }
  /* 💫 🫥 👁 📺 at the line's end (on its own line's right when it wraps). */
  .end {
    display: inline-flex;
    gap: 4px;
    margin-left: auto;
  }
</style>
