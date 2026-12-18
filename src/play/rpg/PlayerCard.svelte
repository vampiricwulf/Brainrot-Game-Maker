<!--
  One player's tokens and stats, under their row in 👥 Players (in every round): their stats (text, Yes/no, tags; a
  game's or an opponent's token is on 👥 Players' 🏦 The game line instead), their tokens one line a token (hostops.ts
  tokenLines, the same lines as their right-click menu's and the 🏦 Bank's "What Ann holds": docs/HOST-UX-SPEC.md 4.4):
  "🧪 Potion ×2", a press or a right-click opening the one token menu (hostops.ts tokenMenu: − 1 · ＋ 1 · ✎ Set…,
  ▶ Spend, Wear, Give to…, ⬇ Drop here and 👁 Show on the plates, its questions asked under the card in TokenAsk), its
  ▶ Spend on the line when spending it does something; drag a line onto another player's card or plate to give one, or
  onto the stage to drop it in an RPG round), ＋ Give a token… (any token of the game, or ＋ New token…), their sheet on
  screen, and in an RPG round knocked out and hidden. In one window a 🔒 token is a masked chip as before ("🔒 Token 2"
  − ••• ＋ ▾), and a 🔒 stat, masked, has a ✎ Set… that asks its new value (never showing the one it has). A 🔒 token's
  🔒 is a button where 👁 Show on the plates is offered: it asks "Reveal 💍 Cursed ring to viewers?" under the card (in
  one window "Reveal 🔒 Token 2 to viewers?", never its name), 👁 Reveal or Not yet. Every change is one undoable step.
-->
<script module lang="ts">
  /**
   * `flash`: the card to show (from I, or 👥 Their sheet on their menu): it comes into view and flashes. `ask`:
   * a card asked for from a round's box (an RPG's or a board game's 👥 by a name), for 👥 Players to open at (Play does).
   */
  export const playerCards = $state<{ flash: string | null; ask: string | null }>({ flash: null, ask: null });
</script>

<script lang="ts">
  import { tick } from 'svelte';
  import { intoSight } from '../../lib/insight';
  import { showMenu } from '../../lib/menustate.svelte';
  import { app, toast } from '../../lib/app.svelte';
  import { maskedTokenLabel, PANEL_VIEWER, panelViewer, statSeenBy, statShows } from '../../lib/visibility';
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
  import { chipAtZero, lastAction, logged, playerFields, statValue, stepText } from '../../lib/toolset';
  import { chipFacts, chipShown, liveGame, tokenCount, tokenHeading, uniqueOffer, wornCount } from '../../lib/tokens';
  import { prizeHeldBack } from '../../lib/prizes';
  import InlineAsk from '../host/InlineAsk.svelte';
  import TokenAsk from '../host/TokenAsk.svelte';
  import Peek from '../host/Peek.svelte';
  import { dragDone, dropHover, itemDrag } from '../dragdrop.svelte';
  import {
    bankMake,
    bumpStat,
    giveTo,
    revealAsk,
    setStatNow,
    showNow,
    TOKEN_LINE_HINT,
    tokenLines,
    tokenMenu as oneTokenMenu,
    type TokenAskReq,
  } from './hostops';
  import { GIVE_A_TOKEN } from '../playermenu';
  import TokenBox from '../../lib/TokenBox.svelte';
  import { tokenDraft, type TokenDraft } from '../../lib/newtoken';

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
    /** RPG rounds: the world (avatar position, dropping tokens on the screen). (▶ Spend reads the round itself: hostops spendNow.) */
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
  /** Every token a player can hold. */
  const catalog = $derived(playerFields(live).filter((f) => f.type === 'number'));
  /**
   * ＋ Token…'s list: every one, but in one window a prize viewers may not have seen yet (prizes prizeHeldBack: the
   * panel's on stream), which 💠 Give hands over once it's in sight. (Never a 🔒 one: masked, it names nothing.)
   */
  const offered = $derived(catalog.filter((f) => !prizeHeldBack(game, session, f, viewer, p.id)));
  const pos = $derived(st?.positions[p.id]);
  const name = $derived(p.name);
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
      plates: 'on the plates',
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
    // (Its row, so their name is in sight with it; held while 👥 Players settles into the host panel.)
    const stop = intoSight(cardEl.closest<HTMLElement>('[data-place^="player:"]') ?? cardEl, 1200);
    const t = setTimeout(() => (playerCards.flash = null), 1200);
    return () => {
      clearTimeout(t);
      stop();
    };
  });

  /**
   * What the card is asking inline (a browser dialog would show on stream): a token menu's question (TokenAsk: its new
   * value, how many to give or drop, a one-of-a-kind token's move from whoever holds it), a masked stat's new value, or
   * a token made up for this show, or whether to reveal a 🔒 token (its 🔒 clicked). (▶ Spend never asks: Ctrl+Z takes
   * it back.)
   */
  type Ask = { what: 'token'; req: TokenAskReq } | { what: 'set'; id: string } | { what: 'new' } | { what: 'reveal'; id: string };
  let ask = $state<Ask | null>(null);
  const tokenOf = (id: string) => catalog.find((f) => f.id === id);
  /**
   * A 🔒 token's 🔒 as a button (hostops revealAsk): what it asks, or null where it's plain (one viewers see, as the show
   * has it, or the plates showing nothing but the score). In one window it names the token masked, 🫣 Peek held or not.
   */
  const reveal = (f: StatField) => revealAsk(game, session, f, p.id, hide);
  /** A reveal asked about that can't be any more (shown meanwhile, the round's plates changed): the ask goes. */
  $effect(() => {
    const a = ask;
    if (a?.what !== 'reveal') return;
    const f = tokenOf(a.id);
    if (!f || !reveal(f)) ask = null;
  });
  /**
   * 👁 Reveal: on the plates (and the sheets) for every holder, for this show, as one step (Ctrl+Z hides it again). The
   * 🔒 that asked goes with the ask, so the keys go to its line (a masked chip's ▾; else they'd fall to the page, Tab starting over).
   */
  function revealNow(id: string): void {
    ask = null;
    showNow(game, session, id, true);
    void tick().then(() => cardEl?.querySelector<HTMLElement>(`[data-token="${CSS.escape(id)}"] :is(.more, .ln)`)?.focus({ preventScroll: true }));
  }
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

  /**
   * Their token lines (hostops.ts tokenLines, the same as their menu's and the Bank's "What Ann holds"), by token: one
   * a token viewers may see as the card shows it now (🫣 Peek held: the host's eyes), its questions asked under it.
   */
  const lineOf = $derived(
    new Map(
      tokenLines(game, session, p.id, {
        viewer,
        oneWindow: hide,
        home: 'card',
        pos: !!pos,
        selected,
        say: (t) => say(t),
        ask: (req) => (ask = { what: 'token', req }),
      }).map((l) => [l.id, l]),
    ),
  );

  /** ± on a token: one step (hostops.ts bumpStat), "Ann’s tokens changed" for a 🔒 one in one window. */
  function bump(f: StatField, delta: number): void {
    // One of a kind someone else holds: the host's ＋ offers to move it (one step), never a second one.
    const offer = delta > 0 ? uniqueOffer(game, session, f, p.id, viewer) : null;
    if (offer) return void (ask = { what: 'token', req: { what: 'move', field: f.id, player: p.id } });
    say(bumpStat(game, session, p.id, f, delta, viewer));
  }

  /** Set a stat or a token (a number stays within its min and max: the log says what it became). */
  function set(f: StatField, v: string | boolean | string[]): void {
    say(setStatNow(game, session, p.id, f, v, viewer));
  }

  /** A token picked in ＋ Token…: one more of it (or ＋ New token…: the 💠 New token box, for tonight). */
  function addNew(id: string): void {
    if (!id) return;
    if (id === '*') return void (ask = { what: 'new' });
    const f = tokenOf(id);
    if (f) bump(f, 1);
  }

  /**
   * ＋ New token…'s box made one: a token the game has by that name (any case) is given as the Bank gives it (one of a
   * kind someone else has: the move asked here), else a token for tonight with its look and ticks (never written to the
   * game until 💾 Keep for next time), as one step, said as the Bank says it (hostops bankMake). Not given (a name it
   * mustn't name in one window: "Pick another name"): said, the box staying for another.
   */
  function giveMadeUp(draft: TokenDraft): void {
    const before = lastAction(session)?.id;
    const res = bankMake(game, session, draft, [p.id], { viewer, oneWindow: hide });
    if (!res) return;
    if (!res.ask && lastAction(session)?.id === before) return void say(res.say);
    ask = null;
    if (res.ask) ask = { what: 'token', req: res.ask };
    else say(res.say);
  }

  /**
   * A token chip's menu (right-click, or its ▾): the one token menu (hostops.ts tokenMenu): − 1 · ＋ 1 · ✎ Set…, ▶ Spend
   * 1 (▶ Use for kept gear), Wear / Take off, Give to…, ⬇ Drop here (an RPG round), 👁 Show on the plates / Hide from
   * the plates. Never its value (on stream in one window), nor, for a masked one, anything greyed or worded by it. Its
   * questions are asked here, under the chip.
   */
  function tokenMenu(e: MouseEvent, f: StatField, from?: HTMLElement): void {
    showMenu(
      e,
      oneTokenMenu(game, session, f, p.id, {
        viewer,
        oneWindow: hide,
        home: 'card',
        pos: !!pos,
        selected,
        say: (t) => say(t),
        ask: (req) => (ask = { what: 'token', req }),
      }),
      from,
    );
  }

  /** A token's line (or a masked chip's face) dragged: one of it goes where it's dropped. */
  function dragLine(ev: DragEvent, f: StatField): void {
    itemDrag.now = { from: p.id, entryId: f.id, n: 1 };
    ev.dataTransfer?.setData('text/x-token', f.id);
    if (ev.dataTransfer) ev.dataTransfer.effectAllowed = 'move';
  }

  /** A token from another player's card or plate, or from the 🏦 Bank, dragged over this one: it would go to them. */
  const fromElsewhere = () => !!itemDrag.now && itemDrag.now.from !== p.id;

  /**
   * Another player's token dropped on this card: they give it to this player. One from the 🏦 Bank (at the top of
   * 👥 Players): this player gets it, the Bank's way (Shift held at the drop: Shift+click), its question asked here.
   */
  function dropToken(e: DragEvent): void {
    const d = itemDrag.now;
    dragDone();
    if (!d || d.from === p.id) return;
    e.preventDefault();
    if (d.from === null) {
      const res = d.give(p.id, e.shiftKey);
      if (res.ask) ask = { what: 'token', req: res.ask };
      else say(res.say ?? null);
      return;
    }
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
      {@const masked1 = hid(f)}
      {@const l = lineOf.get(f.id)}
      {@const nm = label(f)}
      {@const rv = reveal(f)}
      {#if masked1}
        {@const n = count(f)}
        {@const w = worn(f)}
        {@const drags = chipFacts(n, w, masked1, !!f.unique).drags}
        <!-- One window, a 🔒 one: a chip, "🔒 Token 2" then − ••• ＋ and ▾ (its count stays off stream; ± still work,
             unseen), right-click or ▾ for the rest. Only the face drags. -->
        <span class="tk" class:held={!chipAtZero(f)} data-stat={f.id} data-token={f.id} role="group" aria-label={nm} oncontextmenu={(ev) => tokenMenu(ev, f)}>
          <!-- (Its 🔒 first, as a button where it can be revealed, then the face "Token 2" (the space between them kept, so
               its words still read "🔒 Token 2"). Outside the face, which drags and is cut short with "…".) -->
          {#if rv}{@render lock(f.id, rv.label)}{/if}
          <span
            class="k"
            draggable={drags ? 'true' : undefined}
            ondragstart={(ev) => dragLine(ev, f)}
            ondragend={dragDone}
            role="presentation"
            title="{nm} (kept off stream here: 🫣 Peek shows it, viewers see it too){drags
              ? ` · drag onto another player’s card or plate to give one${pos ? ' (onto the stage: ⬇ drops it here)' : ''}`
              : ''}">{rv ? nm.replace(/^🔒 /, '') : nm}</span
          >
          <button class="tiny" onclick={() => bump(f, -1)} aria-label="{p.name} {nm} minus 1">−</button>
          <span class="hid" title="Kept off stream here: 🫣 Peek shows it (viewers see it too)">•••</span>
          <button class="tiny" onclick={() => bump(f, 1)} aria-label="{p.name} {nm} plus 1">＋</button>
          <button
            class="tiny more"
            aria-label="{nm}: more"
            title="Spend, wear, give, drop, set, show on the plates (or right-click it)"
            onclick={(ev) => tokenMenu(ev, f, ev.currentTarget)}>▾</button
          >
        </span>
      {:else if l}
        {@const fc = face(f)}
        {@const about = f.hostNotes ?? f.description}
        <!-- A line (hostops.ts tokenLines, the same as their menu's and the Bank's): "🧪 Potion ×2", a press (or a
             right-click) opening its token menu, then its ▶ Spend when spending it does something. It drags while they
             hold some: onto another player's card or plate to give one. -->
        <span class="tk line1" data-stat={f.id} data-token={f.id} data-token-line role="group" aria-label={nm} oncontextmenu={(ev) => tokenMenu(ev, f)}>
          <button
            class="ln"
            draggable={l.n > 0 ? 'true' : undefined}
            ondragstart={(ev) => dragLine(ev, f)}
            ondragend={dragDone}
            title="{TOKEN_LINE_HINT}{about ? ` · ${about}` : ''} ({whereWords(f)}){l.n > 0
              ? ` · drag onto another player’s card or plate to give one${pos ? ' (onto the stage: ⬇ drops it here)' : ''}`
              : ''}"
            onclick={(ev) => tokenMenu(ev, f, ev.currentTarget)}
            >{#if fc.pic}<img src={fc.pic} alt="" draggable="false" />{/if}{l.label}{hostOnly(f) && !rv ? ' 🔒' : ''}</button
          >
          {#if rv}{@render lock(f.id, rv.label)}{/if}
          {#if l.spend}
            {@const sp = l.spend}
            <button class="ln spend" title={sp.hint} disabled={sp.disabled} onclick={sp.onclick}>{sp.label}</button>
          {/if}
        </span>
      {/if}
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
      <option value="">{GIVE_A_TOKEN}</option>
      {#each offered as f (f.id)}<option value={f.id}>{label(f)}</option>{/each}
      <option value="*" title="A token for tonight (💾 Keep for next time is on its menu)">＋ New token…</option>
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
  {#snippet lock(id: string, what: string)}
    <!-- A 🔒 token's 🔒: asks to reveal it to viewers (named masked in one window). -->
    <button class="tiny lock" title="Reveal to viewers…" aria-label="{what}: reveal to viewers…" onclick={() => (ask = { what: 'reveal', id })}>🔒</button>
  {/snippet}
  {#if ask}
    {@const a = ask}
    {@const f = a.what === 'set' ? fieldOf(a.id) : undefined}
    <!-- (Each time it asks, it comes into view in 👥 Players, which scrolls: the last card's would open below its edge.) -->
    <div class="ask" {@attach (el) => (void ask, intoSight(el))}>
      {#if a.what === 'new'}
        <TokenBox
          draft={tokenDraft()}
          game={live}
          {viewer}
          heldBack={(f) => prizeHeldBack(game, session, f, viewer, p.id)}
          oneWindow={hide}
          onmake={giveMadeUp}
          oncancel={() => (ask = null)}
        >
          {#snippet who()}<p class="for" data-token-for>For {name}</p>{/snippet}
        </TokenBox>
      {:else if a.what === 'reveal'}
        {@const rf = tokenOf(a.id)}
        {@const rv = rf && reveal(rf)}
        {#if rv}
          <!-- (Not yet has the keys, as the app's asks do: Enter or Space there changes nothing.) -->
          <InlineAsk text={rv.text} ok="👁 Reveal" cancel="Not yet" onok={() => revealNow(a.id)} oncancel={() => (ask = null)} />
        {/if}
      {:else if a.what === 'token'}
        <TokenAsk
          {game}
          {session}
          ask={a.req}
          {viewer}
          oneWindow={hide}
          onclose={() => (ask = null)}
          onsay={(t) => say(t)}
          onstep={(s) => say(stepText(s, hide))}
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
      {:else if f && a.what === 'set'}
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
    /* (Brought into sight clear of 👥 Players' fade at its foot: lib/insight.ts.) */
    scroll-margin-block: 4px 28px;
  }
  .ask {
    scroll-margin-block: 4px 28px;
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
  /* A token's line (docs/HOST-UX-SPEC.md 4.4): its words a button opening its menu, then ▶ Spend; 28px tall (32 on a
     touch screen). No chip border: each button is one. */
  .tk.line1 {
    padding: 0;
    border: none;
    gap: 4px;
  }
  .ln {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 28px;
    padding: 2px 10px;
    font-size: 12px;
    border-radius: 999px;
    white-space: nowrap;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .ln[draggable='true'] {
    cursor: grab;
  }
  .ln img {
    height: 18px;
    width: 18px;
    object-fit: contain;
  }
  .more {
    padding: 1px 3px;
  }
  .tk .lock {
    padding: 1px 3px;
  }
  /* A touch screen: a 🔒 to reveal is 32px to tap. */
  @media (hover: none) {
    .tk .lock {
      min-width: 32px;
      min-height: 32px;
    }
    .ln {
      min-height: 32px;
    }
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
  .for {
    margin: 0;
    font-weight: 600;
  }
</style>
