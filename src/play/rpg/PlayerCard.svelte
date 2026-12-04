<!--
  One player's tokens and stats, under their row in 👥 Players (in every round): their stats (text, Yes/no, tags; a
  game's or an opponent's token is on 👥 Players' 🏦 The game line instead), one row of token chips (− n ＋, a one-of-a-kind
  one by its picture and name; right-click or ▾ for ▶ Spend, Wear, Give to…, ⬇ Drop here, Set… and 👁 Show on the plates;
  drag a chip onto another player's card or plate to give it, or onto the stage to drop it in an RPG round), ＋ Token…,
  their sheet on screen, and in an RPG round knocked out and hidden. In one window a 🔒 stat, masked, has a ✎ Set… that
  asks its new value (never showing the one it has). Every change is one undoable step.
-->
<script module lang="ts">
  /**
   * `flash`: the card to show (from I, or 👥 Their tokens & stats on their menu): it comes into view and flashes. `ask`:
   * a card asked for from a round's box (an RPG's or a board game's 👥 by a name), for 👥 Players to open at (Play does).
   */
  export const playerCards = $state<{ flash: string | null; ask: string | null }>({ flash: null, ask: null });
</script>

<script lang="ts">
  import { menuOf, showMenu, type MenuItem } from '../../lib/menustate.svelte';
  import { app, toast } from '../../lib/app.svelte';
  import { describeAction } from '../../lib/actions';
  import { maskedTokenLabel, PANEL_VIEWER, panelViewer, statSeenBy, statShows } from '../../lib/visibility';
  import { teamsOn } from '../../lib/buzz';
  import { buzzerOn } from '../../lib/remote.svelte';
  import { mediaUrls } from '../../lib/media.svelte';
  import {
    newId,
    type BoardGameRound,
    type BoardGameState,
    type Game,
    type Player,
    type Session,
    type StatField,
    type World,
    type WorldState,
  } from '../../lib/model';
  import { addStat, chipAtZero, logged, playerFields, statValue } from '../../lib/toolset';
  import {
    chipFacts,
    chipShown,
    liveGame,
    makeUpToken,
    moveToken,
    spendLabel,
    tokenCount,
    tokenHeading,
    uniqueOffer,
    unwearToken,
    wearToken,
    wornCount,
  } from '../../lib/tokens';
  import InlineAsk from '../host/InlineAsk.svelte';
  import Peek from '../host/Peek.svelte';
  import { dragDone, dropHover, itemDrag } from '../dragdrop.svelte';
  import { bumpStat, dropHere, giveTo, setStatNow, showItems, useToken } from './hostops';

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
    /** RPG rounds: the world (avatar position, dropping tokens on the screen). */
    world?: World;
    st?: WorldState;
    /** Board-game rounds: for tokens whose spending sends players somewhere. */
    board?: BoardGameRound;
    bs?: BoardGameState;
    /**
     * One window (viewers see this card): its 🔒 tokens' and stats' names and values wait for 🫣 Peek, and its steps say
     * “a token” and “Ann’s tokens changed”; in a board game a secret space not revealed yet is “? (secret)” in what a
     * spend says.
     */
    hide?: boolean;
    /** The players selected in the host panel (what spending a token does can be for them). */
    selected: string[];
  } = $props();

  /** The tokens and stats as the show has them (made up during it, shown or hidden on the plates). */
  const live = $derived(liveGame(game, session));
  /** Their stats: text, Yes/no and tags (never spent). */
  const stats = $derived(playerFields(live).filter((f) => f.type !== 'number'));
  /**
   * Their tokens: a plain count always (🎟 0), a token held like a thing or made up during the show only while they hold
   * some (＋ Token… gives one). In one window a 🔒 one always (on stream: whether it's listed never says they hold some).
   */
  const tokens = $derived(playerFields(live).filter((f) => f.type === 'number' && chipShown(game, session, p.id, f, hide)));
  /** Every token a player can hold, for ＋ Token…. */
  const catalog = $derived(playerFields(live).filter((f) => f.type === 'number'));
  const pos = $derived(st?.positions[p.id]);
  const name = $derived(p.name);
  /** Each player is a team (phone buzzers with Teams): the 🎯 wheel is "Pick a team". */
  const teams = $derived(buzzerOn(game.settings) && teamsOn(game.settings));
  /** 🫣 Peek held: the 🔒 tokens' and stats' names and values on this card (viewers see them too, while it's held). */
  let unmasked = $state(false);
  /** One window: 🔒 tokens and stats wait for 🫣 Peek. */
  const masked = $derived(hide && !unmasked);
  /** Who sees what the card shows: in one window viewers (the panel's on stream) but while 🫣 Peek is held, else the host alone. */
  const viewer = $derived(panelViewer(masked));
  /** Not for viewers' eyes in one window (host only, or only its holder's): its steps' quiet words never name it. */
  const hostOnly = (f: StatField) => !statSeenBy(f, PANEL_VIEWER, p.id);
  /** Masked on this card now (one window, 🫣 Peek not held): "🔒 Token 1" and "•••". */
  const hid = (f: StatField) => !statSeenBy(f, viewer, p.id);
  /**
   * A token's or stat's name as the card says it: in one window a 🔒 one is "🔒 Token 1" (a stat "🔒 Stat 1") but while
   * 🫣 Peek is held, numbered among the game's as the game has them (a reveal renumbers none).
   */
  const label = (f: StatField) => maskedTokenLabel(live, f, viewer, f.type === 'number' ? tokenHeading(f) : f.name, p.id);
  /** Where a stat or token shows, in the editor's Shows words. */
  const whereWords = (f: StatField) =>
    ({
      plates: 'on the plates and the stats strip',
      'plates-sheet': 'on the plates (the player sheet otherwise)',
      hud: 'on the stats strip',
      sheet: 'on the player sheet',
      holder: 'only its holder (their phone) and the host',
      hidden: 'host only',
    })[statShows(f)];
  /**
   * One window, with something on the card to keep off stream: its 🫣 Peek, held (＋ Token…'s list counts, as it
   * numbers them).
   */
  const hasSecrets = $derived(hide && playerFields(live).some(hostOnly));
  const count = (f: StatField) => tokenCount(game, session, p.id, f);
  const worn = (f: StatField) => wornCount(live, session, p.id, f);
  /** A token's chip face, before its count: its picture, else its emoji, else its name; one of a kind: its name too. */
  const face = (f: StatField) => {
    const pic = f.icon && mediaUrls[f.icon];
    const emoji = !!f.symbol && !/^[\p{L}\p{N}\p{Sc}]/u.test(f.symbol);
    return { pic: pic || undefined, emoji: !pic && emoji ? f.symbol : undefined, name: f.unique || (!pic && !emoji) ? f.name : undefined };
  };

  // Their card was asked for (from their menu): it comes into view and flashes.
  let cardEl = $state<HTMLElement>();
  $effect(() => {
    if (playerCards.flash !== p.id || !cardEl) return;
    cardEl.scrollIntoView({ block: 'nearest' });
    const t = setTimeout(() => (playerCards.flash = null), 1200);
    return () => clearTimeout(t);
  });

  /**
   * What the card is asking inline (a browser dialog would show on stream): ▶ Spend, how many to give or drop, a token's
   * new value, a one-of-a-kind token's move from whoever holds it, or a token made up for this show.
   */
  type Ask =
    | { what: 'spend'; id: string }
    | { what: 'give'; id: string; to: string }
    | { what: 'drop'; id: string }
    | { what: 'set'; id: string }
    | { what: 'move'; id: string; from: string; text: string }
    | { what: 'new' };
  let ask = $state<Ask | null>(null);
  const tokenOf = (id: string) => catalog.find((f) => f.id === id);
  /** A token or a stat (a masked stat's ✎ Set… asks too). */
  const fieldOf = (id: string) => playerFields(live).find((f) => f.id === id);
  /** Tags as typed ("a, b, a"): trimmed, no blanks, each once. */
  const tagsOf = (typed: string) => [
    ...new Set(
      typed
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ];
  /** A masked stat's ✎ Set… answered: its new value (closing the ask first: `f` is worked out from it). */
  function setStatTo(f: StatField, v: string | boolean): void {
    ask = null;
    set(f, typeof v === 'boolean' ? v : f.type === 'tags' ? tagsOf(v) : v);
  }
  const say = (text: string | null) => text && toast(text, 3000);

  /** ± on a token: one step (hostops.ts bumpStat), "Ann’s tokens changed" for a 🔒 one in one window. */
  function bump(f: StatField, delta: number): void {
    // One of a kind someone else holds: the host's ＋ offers to move it (one step), never a second one.
    const offer = delta > 0 ? uniqueOffer(game, session, f, p.id, viewer) : null;
    if (offer) return void (ask = { what: 'move', id: f.id, from: offer.from, text: offer.text });
    say(bumpStat(game, session, p.id, f, delta, viewer));
  }

  /** Set a stat or a token (a number stays within its min and max: the log says what it became). */
  function set(f: StatField, v: string | boolean | string[]): void {
    say(setStatNow(game, session, p.id, f, v, viewer));
  }

  /** A token picked in ＋ Token…: one more of it (or "Something new…": made up for this show). */
  function addNew(id: string): void {
    if (!id) return;
    if (id === '*') return void (ask = { what: 'new' });
    const f = tokenOf(id);
    if (f) bump(f, 1);
  }

  /** A token made up for this show (never written to the game): one for them, as one step. */
  function giveMadeUp(typed: string): void {
    ask = null;
    const n = typed.trim();
    if (!n) return;
    logged(session, `${name} gets ${n}`, () => {
      const f = makeUpToken(session, n);
      addStat(liveGame(game, session), session, p.id, f, 1);
    });
  }

  function spend(id: string): void {
    ask = null;
    say(useToken(game, session, p.id, id, { world, st, board, bs, hide, selected, teams, viewer }));
  }

  /** Give `n` of a token to another player (Give to…, a drag): one step, or why not. */
  function give(id: string, to: string, n = 1): void {
    ask = null;
    say(giveTo(game, session, p.id, to, id, n, hide));
  }

  /** Drop `n` of a token on their screen (an RPG round): one step, a pile anyone can pick up. */
  function drop(id: string, n = 1): void {
    ask = null;
    say(dropHere(game, session, p.id, id, n, undefined, hide));
  }

  /** How many a typed answer is (1 or more, whole). */
  const howMany = (typed: string) => Math.max(1, Math.round(Number(typed)) || 1);

  /** What a chip's menu and face go by: its count and how many are worn, never for one masked on stream (chipFacts). */
  const facts = (f: StatField) => chipFacts(count(f), worn(f), hid(f), !!f.unique);

  /** Give to… / ⬇ Drop here: with more than one (or a masked one: always), how many is asked first. */
  const giveAsk = (f: StatField, to: string) => (facts(f).many ? (ask = { what: 'give', id: f.id, to }) : give(f.id, to));
  const dropAsk = (f: StatField) => (facts(f).many ? (ask = { what: 'drop', id: f.id }) : drop(f.id));

  /**
   * A token chip's menu (right-click, or its ▾): ▶ Spend 1 (▶ Use for kept gear), Wear / Take off, Give to…, ⬇ Drop
   * here (an RPG round), Set…, 👁 Show on the plates / Hide from the plates. Never its value (on stream in one window),
   * nor, for a masked one, anything greyed or worded by it (chipFacts).
   */
  function tokenMenu(e: MouseEvent, f: StatField, from?: HTMLElement): void {
    const k = facts(f);
    const now: MenuItem[] = [];
    // (Any token can be spent: one less, and what it does if anything. Kept gear with nothing to do has no ▶ Use. A masked
    // one: the same lines whatever kind it is, so the menu doesn't say whether it's kept, worn or what one costs.)
    if (hid(f)) now.push({ label: '▶ Spend or use', onclick: () => (ask = { what: 'spend', id: f.id }) });
    else if (f.onUse?.length || (f.spendCost ?? 1) > 0)
      now.push({ label: spendLabel(f), disabled: k.none, onclick: () => (ask = { what: 'spend', id: f.id }) });
    if (f.wearable || hid(f)) {
      now.push({
        label: 'Wear',
        disabled: k.allWorn,
        onclick: () => say(wearToken(game, session, p.id, f) ? null : hid(f) ? 'Nothing changed' : `${name} has none to wear`),
      });
      now.push({
        label: 'Take off',
        disabled: k.noneWorn,
        onclick: () => say(unwearToken(game, session, p.id, f) ? null : hid(f) ? 'Nothing changed' : `${name} wears none`),
      });
    }
    const others = session.players.filter((x) => x.id !== p.id);
    showMenu(
      e,
      menuOf({
        heading: label(f),
        now,
        // (Where it goes: to another player, or onto their screen.)
        move: [
          ...others.map((o) => ({ label: `Give to ${o.name}${k.many ? '…' : ''}`, disabled: k.none, onclick: () => giveAsk(f, o.id) })),
          ...(pos ? [{ label: '⬇ Drop here', disabled: k.none, hint: 'A pile on their screen, anyone can pick it up', onclick: () => dropAsk(f) }] : []),
        ],
        extras: [{ label: 'Set…', hint: 'Its new value, asked here', onclick: () => (ask = { what: 'set', id: f.id }) }, ...showItems(game, session, f.id)],
      }),
      from,
    );
  }

  /** A token from another player's card or plate dragged over this one: it would go to them. */
  const fromElsewhere = () => !!itemDrag.now && itemDrag.now.from !== p.id;

  /** Another player's token dropped on this card: they give it to this player. */
  function dropToken(e: DragEvent): void {
    const d = itemDrag.now;
    dragDone();
    if (!d || d.from === p.id) return;
    e.preventDefault();
    say(giveTo(game, session, d.from, p.id, d.entryId, d.n, hide));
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
    if (!fromElsewhere()) return;
    e.preventDefault();
    dropHover.at = `player:${p.id}`;
  }}
  ondragleave={(e) => !cardEl?.contains(e.relatedTarget as Node) && dropHover.at === `player:${p.id}` && (dropHover.at = null)}
  ondrop={dropToken}
>
  <!-- (Their row above has their name and score.) One line, wrapping as it must: their stats (a narrow box each), their
       tokens (a chip each: − n ＋), ＋ Token…, then 💫 🫥 👁 📺 at its end. So in one window, where 👥 Players has the
       band under the stage, a player takes a line or two and several are in sight at once. -->
  <div class="line" data-player-id={p.id}>
    {#each stats as f (f.id)}
      {@const v = statValue(live, session, p.id, f)}
      {@const nm = label(f)}
      <span class="st" data-stat={f.id}>
        <span class="k" title="{nm}: {hid(f) ? 'kept off stream here' : whereWords(f)}">{nm}{hostOnly(f) && !hid(f) ? ' 🔒' : ''}</span>
        {#if hid(f)}
          <!-- One window: its value stays off stream but while 🫣 Peek is held. Its field waits for that, so ✎ Set…
               asks its new value, never showing the one it has. -->
          <span class="hid" title="Kept off stream here: 🫣 Peek shows it (viewers see it too)">•••</span>
          <button
            class="tiny"
            aria-label="{p.name} {nm}: set"
            title="Its new value, asked here (the one it has stays off stream; viewers see what you type)"
            onclick={() => (ask = { what: 'set', id: f.id })}>✎ Set…</button
          >
        {:else if f.type === 'checkbox'}
          <input type="checkbox" checked={!!v} onchange={(e) => set(f, e.currentTarget.checked)} aria-label="{p.name} {nm}" />
        {:else if f.type === 'tags'}
          <input
            class="txt"
            value={Array.isArray(v) ? v.join(', ') : ''}
            placeholder="tag, tag"
            aria-label="{p.name} {nm}"
            onchange={(e) => set(f, tagsOf(e.currentTarget.value))}
          />
        {:else}
          <input class="txt" value={String(v)} aria-label="{p.name} {nm}" onchange={(e) => set(f, e.currentTarget.value)} />
        {/if}
      </span>
    {/each}
    {#each tokens as f (f.id)}
      {@const n = count(f)}
      {@const w = worn(f)}
      {@const nm = label(f)}
      {@const masked1 = hid(f)}
      {@const fc = face(f)}
      {@const drags = chipFacts(n, w, masked1, !!f.unique).drags}
      {@const about = masked1 ? undefined : (f.hostNotes ?? f.description)}
      <!-- A chip: its face (picture, emoji or name), − n ＋, how many are worn; right-click or ▾ for the rest. Only the
           face drags (a press on − ＋ or the box that moves a little is still a press). -->
      <span class="tk" class:held={!chipAtZero(f)} data-stat={f.id} data-token={f.id} role="group" aria-label={nm} oncontextmenu={(ev) => tokenMenu(ev, f)}>
        <span
          class="k"
          draggable={drags ? 'true' : undefined}
          ondragstart={(ev) => {
            itemDrag.now = { from: p.id, entryId: f.id, n: 1 };
            ev.dataTransfer?.setData('text/x-token', f.id);
            if (ev.dataTransfer) ev.dataTransfer.effectAllowed = 'move';
          }}
          ondragend={dragDone}
          role="presentation"
          title="{nm}{about ? `: ${about}` : ''} ({masked1 ? 'kept off stream here: 🫣 Peek shows it, viewers see it too' : whereWords(f)}){drags
            ? ` · drag onto another player’s card or plate to give one${pos ? ' (onto the stage: ⬇ drops it here)' : ''}`
            : ''}"
        >
          {#if masked1}{nm}{:else}{#if fc.pic}<img src={fc.pic} alt="" draggable="false" />{/if}{#if fc.emoji}<span class="em">{fc.emoji}</span
              >{/if}{#if fc.name}{fc.name}{/if}{hostOnly(f) ? ' 🔒' : ''}{/if}
        </span>
        <button class="tiny" onclick={() => bump(f, -1)} aria-label="{p.name} {nm} minus 1">−</button>
        {#if masked1}
          <!-- One window: its count stays off stream (± still work, unseen) but while 🫣 Peek is held. -->
          <span class="hid" title="Kept off stream here: 🫣 Peek shows it (viewers see it too)">•••</span>
        {:else if !f.unique}
          <!-- Its max is in the tooltip (the stats strip's bar shows it too). -->
          <input
            class="sn"
            type="number"
            value={n}
            aria-label="{p.name} {nm}"
            title={f.max === undefined ? undefined : `Up to ${f.max}`}
            onchange={(e) => {
              // Emptied (to type another): the token stays as it was.
              if (e.currentTarget.value.trim()) set(f, e.currentTarget.value);
              // Kept within min and max: the box shows what it became (even when that's what it was).
              e.currentTarget.value = String(count(f));
            }}
            onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
        {:else}
          <span class="held-n" title={n ? `${p.name} holds it` : `${p.name} doesn’t hold it`}>{n ? '✔' : '—'}</span>
        {/if}
        <button class="tiny" onclick={() => bump(f, 1)} aria-label="{p.name} {nm} plus 1">＋</button>
        {#if w && !masked1}<span class="worn" title="How many they wear">({w} worn)</span>{/if}
        <button
          class="tiny more"
          aria-label="{nm}: more"
          title="Spend, wear, give, drop, set, show on the plates (or right-click it)"
          onclick={(ev) => tokenMenu(ev, f, ev.currentTarget)}>▾</button
        >
      </span>
    {/each}
    <select
      class="tiny add"
      aria-label="Give {p.name} a token"
      onchange={(ev) => {
        const v = ev.currentTarget.value;
        ev.currentTarget.value = '';
        // Let go of the keys: shortcuts ignore a focused select, and arrow keys would give another token.
        ev.currentTarget.blur();
        addNew(v);
      }}
    >
      <option value="">＋ Token…</option>
      {#each catalog as f (f.id)}<option value={f.id}>{label(f)}</option>{/each}
      <option value="*">Something new (this show only)…</option>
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
        <!-- One window: the 🔒 tokens' and stats' names and values, here only while it's held. -->
        <Peek
          mode="hold"
          bind:on={unmasked}
          what="🫣 Peek at {name}'s 🔒 tokens and stats"
          title="Hold to see their 🔒 tokens and stats here: this panel is on stream, so viewers see them too while you hold it"
        />
      {/if}
      <button
        class="tiny"
        title="Show {p.name}'s sheet on screen (Shift+I: the selected player's)"
        onclick={() => (app.live.overlay = { kind: 'sheet', nonce: newId(), playerId: p.id })}>📺 Show sheet</button
      >
    </span>
  </div>
  {#if ask}
    {@const a = ask}
    {@const f = 'id' in a ? fieldOf(a.id) : undefined}
    <!-- (Each time it asks, it comes into view in 👥 Players, which scrolls: the last card's would open below its edge.) -->
    <div class="ask" {@attach (el) => (void ask, el.scrollIntoView({ block: 'nearest' }))}>
      {#if a.what === 'new'}
        <InlineAsk field="Name of the token (this show only)" ok="Give" onok={giveMadeUp} oncancel={() => (ask = null)} />
      {:else if f && a.what === 'spend'}
        {@const verb = (f.spendCost ?? 1) === 0 ? 'uses' : `spends ${f.spendCost ?? 1}`}
        {@const ok = (f.spendCost ?? 1) === 0 ? 'Use' : 'Spend'}
        <InlineAsk
          text={hid(f)
            ? `${name} spends or uses ${label(f)} (🫣 Peek in 👥 Players says what it does). Go ahead?`
            : f.onUse?.length
              ? `${name} ${verb} ${tokenHeading(f)}: ${f.onUse.map((x) => describeAction(live, x, 'use', teams, hide ? bs : undefined, masked)).join(', ')}. ${ok} it?`
              : `${name} ${verb} ${tokenHeading(f)}. ${ok} it?`}
          ok={hid(f) ? 'OK' : ok}
          onok={() => spend(f.id)}
          oncancel={() => (ask = null)}
        />
      {:else if f && a.what === 'give'}
        {@const to = session.players.find((x) => x.id === a.to)?.name ?? 'them'}
        <InlineAsk
          text="How many {label(f)} does {name} give {to}?"
          field="How many"
          number
          value="1"
          ok="Give"
          onok={(v) => give(f.id, a.to, howMany(v))}
          oncancel={() => (ask = null)}
        />
      {:else if f && a.what === 'drop'}
        <InlineAsk
          text="How many {label(f)} does {name} drop here?"
          field="How many"
          number
          value="1"
          ok="⬇ Drop"
          onok={(v) => drop(f.id, howMany(v))}
          oncancel={() => (ask = null)}
        />
      {:else if f && a.what === 'set' && f.type === 'checkbox'}
        <!-- (A masked Yes/no stat: on or off, never saying which it is now.) -->
        <InlineAsk
          text="{name}’s {label(f)}:"
          alt="— Off"
          onalt={() => setStatTo(f, false)}
          ok="✔ On"
          onok={() => setStatTo(f, true)}
          oncancel={() => (ask = null)}
        />
      {:else if f && a.what === 'set' && f.type !== 'number'}
        <!-- (A masked text or tags stat: the new one typed, blank to clear it.) -->
        <InlineAsk
          text="{name}’s new {label(f)}:"
          field="{name}’s {label(f)}"
          placeholder={f.type === 'tags' ? 'tag, tag' : undefined}
          blankOk
          ok="✎ Set"
          onok={(v) => setStatTo(f, v)}
          oncancel={() => (ask = null)}
        />
      {:else if f && a.what === 'set'}
        <!-- (Not the count it has: in one window the panel is on stream, and this box is for the new one.) -->
        <InlineAsk
          text="{name}’s new {label(f)}:"
          field="{name}’s {label(f)}"
          number
          ok="✎ Set"
          onok={(v) => {
            // (Set first: `f` is worked out from the ask, which closing clears.)
            const t = f;
            ask = null;
            if (v.trim() && Number.isFinite(Number(v))) set(t, v);
          }}
          oncancel={() => (ask = null)}
        />
      {:else if f && a.what === 'move'}
        <InlineAsk
          text={a.text}
          ok="Move"
          onok={() => {
            // (Read before closing: `a` and `f` are worked out from the ask, which closing clears.)
            const [from, t] = [a.from, f];
            ask = null;
            say(moveToken(game, session, from, p.id, t, 1, viewer));
          }}
          oncancel={() => (ask = null)}
        />
      {/if}
    </div>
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
  /* A host-only stat's value, in one window but while 🫣 Peek is held: where its box would be. */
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
  .tk .tiny {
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
  /* A token: a chip, its face then − n ＋ (and ▾ for its menu). */
  .tk {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    max-width: 100%;
    padding: 1px 2px 1px 8px;
    border: 1px solid var(--border);
    border-radius: 999px;
  }
  .tk .k[draggable='true'] {
    cursor: grab;
  }
  .tk img {
    height: 18px;
    width: 18px;
    object-fit: contain;
    vertical-align: middle;
    margin-right: 2px;
  }
  .tk .em {
    margin-right: 2px;
  }
  .worn {
    opacity: 0.8;
  }
  .held-n {
    min-width: 18px;
    text-align: center;
    opacity: 0.85;
  }
  .more {
    padding: 1px 3px;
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
