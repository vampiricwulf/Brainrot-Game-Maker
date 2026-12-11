<!--
  🏦 The Bank (docs/TOKEN-BANK-SPEC.md, Part C): every token in one list, in the 🏦 chip's box on the tools row (Shift+B).
  Top to bottom: its title row (Find a token past 12 tokens, 🫣 Peek in one window when something is kept off stream,
  ✕), "Give [1] to: [Ann] [Bob]…" (its own picks, started from who is selected in the panel when it opens: a click on a
  name here changes nothing on stream, and the number keys keep their show jobs), its question line, 🏦 The game's
  tokens (GameTokens.svelte), then the players' tokens by group (lib/bank.ts bankList). Click a token: the players picked
  get it (hostops.ts bankGive: one step, its words toasted; Shift+click moves a one of a kind someone else has without
  asking). A token's ▾: who has it, − 1 / ＋ 1 on each holder's line, their name for its token menu. A list, not a
  supply: a give makes tokens. In one window it's on stream: a 🔒 token is "🔒 Token 2" and nothing else, and a prize
  viewers may not have seen is held back, "＋ Prizes not out yet", until 🫣 Peek (a toggle, off when the Bank closes).
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { toast } from '../../lib/app.svelte';
  import { textOn } from '../../lib/colors';
  import { bankAfter, bankFind, bankHolders, bankList, type BankRow } from '../../lib/bank';
  import { mediaUrls } from '../../lib/media.svelte';
  import { dropMenu, type MenuEntry } from '../../lib/menustate.svelte';
  import { GAME_OWNER, type Game, type Session } from '../../lib/model';
  import { andList, liveGame, tokenOf } from '../../lib/tokens';
  import { gameFields, lastAction } from '../../lib/toolset';
  import { touchScreen } from '../../lib/touch.svelte';
  import { PANEL_VIEWER, panelViewer, statSeenBy } from '../../lib/visibility';
  import { bankGive, bankNew, bumpStat, showItems, tokenMenu } from '../rpg/hostops';
  import { bank, closeBank } from './bankbox.svelte';
  import GameTokens from './GameTokens.svelte';
  import InlineAsk from './InlineAsk.svelte';
  import Peek from './Peek.svelte';
  import TokenAsk from './TokenAsk.svelte';

  let {
    game,
    session,
    dual = false,
    selected = [],
    teams = false,
  }: {
    game: Game;
    session: Session;
    /** An audience window is open: viewers don't see this window (nothing masked). */
    dual?: boolean;
    /** The players selected in the host panel when the Bank opens: its picks start as them. */
    selected?: string[];
    /** Each player is a team ("pick one team"). */
    teams?: boolean;
  } = $props();

  const inGame = (id: string) => session.players.some((p) => p.id === id);
  /** Who gets a token: the selected players when it opened, then as clicked here (never the panel's selection). */
  let picks = $state<string[]>(untrack(() => selected.filter(inGame)));
  const here = $derived(picks.filter(inGame));
  /** How many each gets: 1 to begin with and after every give, so a later click never gives 5 by accident. */
  let many = $state<number | null>(1);
  const k = $derived(Math.max(1, Math.round(many ?? 1) || 1));
  let find = $state('');
  /** 🫣 Peek on (one window): the 🔒 tokens and the prizes not out shown here, viewers seeing them too. */
  let peek = $state(false);
  /** ＋ Something new… asks for its name. */
  let naming = $state(false);

  /** What the list is made by: the panel's eyes (on stream in one window). */
  const listViewer = $derived(panelViewer(!dual));
  /** What a give and its words go by: the panel's eyes, but the host's while 🫣 Peek is on. */
  const viewer = $derived(panelViewer(!dual && !peek));
  // 🫣 Peek turned off while the Bank asks about a 🔒 token (its move, how many): the question goes, so a masked token is
  // never asked about.
  $effect(() => {
    const a = bank.ask;
    if (!a || dual || peek) return;
    const f = tokenOf(game, session, a.field);
    if (!f || !statSeenBy(f, PANEL_VIEWER)) untrack(() => (bank.ask = null));
  });
  const list = $derived(bankList(game, session, listViewer, { peek: !dual && peek }));
  const live = $derived(liveGame(game, session));
  const gameTokens = $derived(gameFields(live).filter((f) => f.type === 'number'));
  /** A game token kept off stream in one window: 🫣 Peek shows it too. */
  const gameHides = $derived(!dual && gameTokens.some((f) => !statSeenBy(f, PANEL_VIEWER, GAME_OWNER)));
  /** Find a token: past 12 tokens in the box. */
  const findShown = $derived(list.count + gameTokens.length > 12);
  const groups = $derived(
    list.groups.flatMap((g) => {
      const rows = findShown ? bankFind(g.rows, find) : g.rows;
      return rows.length ? [{ ...g, rows }] : [];
    }),
  );
  const found = $derived(groups.flatMap((g) => g.rows));
  /** With one group only (The game's counting as one), it has no heading (C.4). */
  const headed = $derived(groups.length + (gameTokens.length ? 1 : 0) > 1);
  const who = $derived(teams ? 'team' : 'player');
  const nameOf = (id: string) => session.players.find((p) => p.id === id)?.name ?? '';
  /** A name cut at `n` letters, with "…" (its whole self in the tooltip). */
  const cut = (s: string, n: number) => {
    const cs = [...s];
    return cs.length > n ? `${cs.slice(0, n - 1).join('')}…` : s;
  };
  const say = (text: string | null | undefined) => text && toast(text, 3000);

  /** A click on a token (`move`: Shift held, with a mouse): the players picked get it, or its question is asked here. */
  function give(r: BankRow, move: boolean): void {
    const before = lastAction(session)?.id;
    const res = bankGive(game, session, r.id, here, k, { viewer, oneWindow: !dual, move: move && !touchScreen.on, teams });
    if (res.ask) {
      naming = false;
      bank.ask = res.ask;
      return;
    }
    say(res.say);
    if (lastAction(session)?.id !== before) many = 1;
  }

  /** What a token's chip says in its tooltip, by who is picked (C.12). */
  function tip(r: BankRow): string {
    if (r.masked)
      return touchScreen.on
        ? 'Kept off stream here. 🫣 Peek shows it (viewers see it too)'
        : 'Kept off stream here. Click gives it. Shift+click also moves it if it is one of a kind someone else has. 🫣 Peek shows it (viewers see it too)';
    if (!here.length) return 'Click who gets it first';
    const names = andList(here.map(nameOf));
    const holders = bankHolders(r);
    const most = r.max !== undefined && r.kind !== 'unique' ? `Up to ${r.max.toLocaleString()} each` : '';
    if (r.kind === 'unique') {
      const h = r.holders[0];
      if (h && !h.out && here.length === 1 && h.id !== here[0])
        return touchScreen.on
          ? `${h.name} has it. Tap: ask to move it to ${names}`
          : `${h.name} has it. Click: ask to move it to ${names}. Shift+click: move it without asking`;
      return here.length > 1 ? `${r.label} is one of a kind: pick one ${who}` : `Give ${names} ${r.label} (Ctrl+Z takes it back)`;
    }
    if (here.length > 1) return `Give ${names} ${k} ${r.label} each, as one step (Ctrl+Z takes it back)`;
    return [`Give ${names} ${k} ${r.label} (Ctrl+Z takes it back)`, holders, most].filter(Boolean).join('. ');
  }

  /** A token's ▾: who has it (− 1 / ＋ 1 on each line, the name opening their token menu), then 👁 Show on the plates. */
  function whoMenu(e: MouseEvent, r: BankRow): void {
    const f = tokenOf(game, session, r.id);
    if (!f || r.masked) return;
    const ctx = {
      viewer,
      oneWindow: !dual,
      home: 'card' as const,
      selected: here,
      ask: (a: typeof bank.ask) => ((naming = false), (bank.ask = a)),
      say: (t: string) => say(t),
    };
    const lines: MenuEntry[] = [{ heading: r.label }];
    for (const h of r.holders) {
      if (h.out) {
        lines.push({ label: `${h.name} (out) · ${h.n.toLocaleString()}`, onclick: () => {}, disabled: true });
        continue;
      }
      lines.push({
        row: `${h.name} · ${h.n.toLocaleString()}`,
        rowHint: `${h.name}’s ${r.label}: its menu (Spend, Give to…, ✎ Set…)`,
        items: [
          { label: '− 1', onclick: () => say(bumpStat(game, session, h.id, f, -1, viewer)) },
          { label: '＋ 1', onclick: () => say(bumpStat(game, session, h.id, f, 1, viewer)) },
        ],
        onrow: () => tokenMenu(game, session, f, h.id, ctx),
      });
    }
    if (!r.holders.length) lines.push({ label: 'Nobody has any', onclick: () => {}, disabled: true });
    const extras = showItems(game, session, f.id);
    if (extras.length) lines.push({ sep: true }, ...extras);
    dropMenu(e, lines);
  }

  /** Find a token's Enter: with one token left, it's pressed. */
  function findKey(e: KeyboardEvent): void {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (found.length === 1) give(found[0], false);
  }
</script>

<div class="bank" data-bank>
  <div class="title">
    <strong>🏦 Bank</strong>
    {#if findShown}
      <input class="find" type="search" placeholder="Find a token" aria-label="Find a token" bind:value={find} onkeydown={findKey} />
    {/if}
    <span class="grow"></span>
    {#if !dual && (list.hides || gameHides)}
      <Peek
        mode="toggle"
        bind:on={peek}
        what="🫣 Peek at the 🔒 tokens"
        title={peek ? 'Hide the 🔒 tokens again' : 'Shows the 🔒 tokens here: this panel is on stream, so viewers see them too until you turn it off'}
      />
    {/if}
    <button class="ghost x" title="Close (Esc)" aria-label="Close" onclick={closeBank}>✕</button>
  </div>
  <div class="give" role="group" aria-label="Who gets it">
    <span>Give</span>
    <input class="many" type="number" min="1" aria-label="How many to give" bind:value={many} />
    <span>to:</span>
    {#each session.players as p (p.id)}
      {@const on = here.includes(p.id)}
      <button
        class="tiny who"
        style:border-color={p.color}
        style:background={on ? p.color : undefined}
        style:color={on ? textOn(p.color) : undefined}
        aria-pressed={on}
        data-bank-name={p.id}
        title={on ? `${p.name} gets it (click to leave them out)` : `${p.name} gets it too`}
        onclick={() => (picks = on ? here.filter((x) => x !== p.id) : [...here, p.id])}>{cut(p.name, 10)}</button
      >
    {/each}
    {#if !here.length}<span class="muted hint" data-bank-hint>{touchScreen.on ? 'tap who gets it' : 'click who gets it'}</span>{/if}
  </div>
  {#if bank.ask}
    <div class="ask" data-bank-ask>
      <TokenAsk {game} {session} ask={bank.ask} {viewer} oneWindow={!dual} home="card" onclose={() => (bank.ask = null)} onsay={(t) => say(t)} />
    </div>
  {:else if naming}
    <div class="ask" data-bank-ask>
      <InlineAsk
        text="Name of the token (this show only)"
        field="Name of the token"
        ok="Give"
        onok={(v) => {
          naming = false;
          say(bankNew(game, session, v, here));
        }}
        oncancel={() => (naming = false)}
      />
    </div>
  {/if}
  {#if gameTokens.length}
    {#if headed}<div class="head">The game</div>{/if}
    <GameTokens {game} {session} hide={!dual && !peek} lead="" />
  {/if}
  {#each groups as g (g.kind)}
    {#if headed}<div class="head" data-bank-group={g.kind}>{g.kind === 'prizes' ? `＋ ${g.heading}` : g.heading}</div>{/if}
    <div class="chips">
      {#each g.rows as r (r.id)}
        <span class="chip" data-bank-token={r.id}>
          {#if r.masked}
            <button class="tok" aria-disabled={!here.length} title={tip(r)} onclick={(e) => give(r, e.shiftKey)}><span class="nm">{r.label}</span></button>
          {:else}
            {@const pic = r.icon ? mediaUrls[r.icon] : undefined}
            {@const emoji = !pic && r.symbol && !/^[\p{L}\p{N}\p{Sc}]/u.test(r.symbol) ? r.symbol : undefined}
            {@const words = emoji && r.label.startsWith(`${emoji} `) ? r.label.slice(emoji.length + 1) : r.label}
            <button class="tok" aria-disabled={!here.length} title={tip(r)} onclick={(e) => give(r, e.shiftKey)}
              >{#if pic}<img src={pic} alt="" draggable="false" />{:else if emoji}<span class="sym">{emoji}</span>{/if}<span class="nm"
                >{cut(words, 16)}{r.locked ? ' 🔒' : ''}</span
              >{#if bankAfter(r)}<span class="muted">{bankAfter(r)}</span>{/if}</button
            ><button class="tok more" aria-label="{r.label}: who has it" title={bankHolders(r) || 'Nobody has any'} onclick={(e) => whoMenu(e, r)}>▾</button>
          {/if}
        </span>
      {/each}
    </div>
  {/each}
  {#if findShown && find.trim() && !found.length}
    <div class="muted none">No token called “{find.trim()}”</div>
  {/if}
  {#if list.prizesHeld}
    <div class="muted prizes" data-bank-prizes title="Prizes viewers haven’t seen yet: 🫣 Peek shows them (viewers see them too)">＋ Prizes not out yet</div>
  {/if}
  <div>
    <button
      class="tiny new"
      title="A token made up for this show only (never saved to the game)"
      onclick={() => {
        bank.ask = null;
        naming = true;
      }}>＋ Something new…</button
    >
  </div>
</div>

<style>
  .bank {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12px;
  }
  .bank > * {
    flex-shrink: 0;
  }
  .title,
  .give {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 6px;
  }
  .title strong {
    font-size: 13px;
  }
  .grow {
    flex: 1;
  }
  .find {
    flex: 1 1 120px;
    min-width: 0;
    padding: 2px 6px;
  }
  .x {
    padding: 2px 8px;
  }
  .many {
    width: 52px;
    padding: 1px 4px;
  }
  .tiny {
    font-size: 12px;
    padding: 1px 6px;
  }
  .who {
    border-width: 2px;
    white-space: nowrap;
  }
  .hint {
    font-style: italic;
  }
  .head {
    font-weight: 700;
    opacity: 0.8;
    padding-top: 6px;
    border-top: 1px solid var(--border);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .chip {
    display: inline-flex;
    align-items: stretch;
    max-width: 100%;
  }
  .tok {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 24px;
    padding: 1px 8px;
    font-size: 12px;
    border-radius: 999px;
    white-space: nowrap;
    max-width: 100%;
  }
  .chip:has(.more) > .tok:first-child {
    border-top-right-radius: 0;
    border-bottom-right-radius: 0;
  }
  .tok.more {
    padding: 1px 5px;
    border-top-left-radius: 0;
    border-bottom-left-radius: 0;
    border-left-width: 0;
  }
  .tok[aria-disabled='true'] {
    opacity: 0.55;
  }
  .tok img {
    width: 20px;
    height: 20px;
    object-fit: contain;
  }
  .nm {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .prizes,
  .none {
    font-style: italic;
  }
  /* A touch screen (no mouse): the chips and the names at least 32px to tap. */
  @media (hover: none) {
    .tok,
    .who,
    .x,
    .new,
    .many,
    .find {
      min-height: 32px;
    }
  }
</style>
