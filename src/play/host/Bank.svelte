<!--
  🏦 The Bank (docs/TOKEN-BANK-SPEC.md, Part C): every token in one list, in the 🏦 chip's box on the tools row (Shift+B).
  Top to bottom: its title row (Find a token past 12 tokens, 🫣 Peek in one window when something is kept off stream,
  ✕), "Give [1] to: [Ann] [Bob]…" (its own picks, started from who is selected in the panel when it opens: a click on a
  name here changes nothing on stream, and the number keys keep their show jobs), its question line, 🏦 The game's
  tokens (GameTokens.svelte), then the players' tokens by group (lib/bank.ts bankList). Click a token: the players picked
  get it (hostops.ts bankGive: one step, its words toasted; Shift+click moves a one of a kind someone else has without
  asking). Or drag it, with a mouse, onto a name here (that one player gets it, whoever is picked), onto a score plate
  (the tools row's backdrop takes that drop: ToolLauncher) or, in 👥 Players, onto a card (PlayerCard); Shift held at
  the drop is Shift+click. A token's ▾: who has it, − 1 / ＋ 1 on each holder's line, their name for its token menu. A list, not a
  supply: a give makes tokens. In one window it's on stream: a 🔒 token is "🔒 Token 2" and nothing else, and a prize
  viewers may not have seen is held back, "＋ Prizes not out yet", until 🫣 Peek (a toggle, off when the Bank closes).
  `home`: 'tools', the 🏦 chip's box (its questions in the shared `bank.ask`, so Esc and the strip reach them); 'players',
  folded at the top of 👥 Players (PlayersTools.svelte), without 🏦 The game a second time, its title or ✕ (its fold is
  its title), its questions its own.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { intoSight } from '../../lib/insight';
  import { toast } from '../../lib/app.svelte';
  import { textOn } from '../../lib/colors';
  import { bankAfter, bankFind, bankHolders, bankList, type BankRow } from '../../lib/bank';
  import { mediaUrls } from '../../lib/media.svelte';
  import { dropMenu, type MenuEntry } from '../../lib/menustate.svelte';
  import { GAME_OWNER, type Game, type Session } from '../../lib/model';
  import { andList, liveGame, tokenOf } from '../../lib/tokens';
  import { dropRest } from '../../lib/oneshot';
  import { gameFields, lastAction, stepText } from '../../lib/toolset';
  import { touchScreen } from '../../lib/touch.svelte';
  import { PANEL_VIEWER, panelViewer, statSeenBy } from '../../lib/visibility';
  import { bankGive, bankMake, bumpStat, showItems, TOKEN_LINE_HINT, tokenLines, tokenMenu } from '../rpg/hostops';
  import TokenBox from '../../lib/TokenBox.svelte';
  import { tokenDraft, type TokenDraft } from '../../lib/newtoken';
  import { prizeHeldBack } from '../../lib/prizes';
  import type { StatField } from '../../lib/model';
  import { dragDone, dropHover, itemDrag } from '../dragdrop.svelte';
  import type { BankResult, TokenAskReq } from '../rpg/hostops';
  import { bank, closeBank, type BankMake } from './bankbox.svelte';
  import GameTokens from './GameTokens.svelte';
  import Peek from './Peek.svelte';
  import TokenAsk from './TokenAsk.svelte';

  let {
    game,
    session,
    dual = false,
    selected = [],
    teams = false,
    home = 'tools',
  }: {
    game: Game;
    session: Session;
    /** An audience window is open: viewers don't see this window (nothing masked). */
    dual?: boolean;
    /** The players selected in the host panel when the Bank opens: its picks start as them. */
    selected?: string[];
    /** Each player is a team ("pick one team"). */
    teams?: boolean;
    /** Where it is: the 🏦 chip's box on the tools row, or folded at the top of 👥 Players. */
    home?: 'tools' | 'players';
  } = $props();

  const inTools = untrack(() => home === 'tools');
  /** 👥 Players' Bank: its question, its own (the tools row's is the shared `bank.ask`, for Esc and the strip). */
  let ownAsk = $state<TokenAskReq | null>(null);
  /** What the Bank is asking in its own line. */
  const asked = $derived(inTools ? bank.ask : ownAsk);
  function setAsk(a: TokenAskReq | null): void {
    if (inTools) bank.ask = a;
    else ownAsk = a;
  }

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
  /** 👥 Players' Bank: its 💠 New token box, its own (the tools row's is the shared `bank.make`, for Esc and the doors). */
  let ownMake = $state<BankMake | null>(null);
  /** The 💠 New token box, open (＋ New token…, a player's ＋ Give a token…, the stage's 💠 Make it a token…). */
  const making = $derived(inTools ? bank.make : ownMake);
  function setMake(m: BankMake | null): void {
    if (inTools) bank.make = m;
    else ownMake = m;
  }
  /**
   * A new token made with nobody picked: it waits in a line of its own for who gets it (the next name clicked here, or in
   * the tools row's Bank a number key that selects a player). ✕ or Esc drops it; nothing is saved, and closing the Bank
   * drops it too.
   */
  let waiting = $state<{ draft: TokenDraft; make: BankMake } | null>(null);

  /** What the list is made by: the panel's eyes (on stream in one window). */
  const listViewer = $derived(panelViewer(!dual));
  /** What a give and its words go by: the panel's eyes, but the host's while 🫣 Peek is on. */
  const viewer = $derived(panelViewer(!dual && !peek));
  // 🫣 Peek turned off while the Bank asks about a 🔒 token (its move, how many): the question goes, so a masked token is
  // never asked about.
  $effect(() => {
    const a = asked;
    if (!a || dual || peek) return;
    const f = tokenOf(game, session, a.field);
    if (!f || !statSeenBy(f, PANEL_VIEWER)) untrack(() => setAsk(null));
  });
  const list = $derived(bankList(game, session, listViewer, { peek: !dual && peek }));
  const live = $derived(liveGame(game, session));
  /** 🏦 The game's tokens (👥 Players has them on its own line above its Bank, so not a second time there). */
  const gameTokens = $derived(inTools ? gameFields(live).filter((f) => f.type === 'number') : []);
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

  /**
   * Token `id`, `n` of it, to `to` the Bank's way (`move`: Shift held, with a mouse): How many goes back to 1 after a
   * give. What to toast, or the question to ask.
   */
  function giveTo(id: string, to: readonly string[], n: number, move: boolean): BankResult {
    const before = lastAction(session)?.id;
    const res = bankGive(game, session, id, to, n, { viewer, oneWindow: !dual, move: move && !touchScreen.on, teams });
    if (lastAction(session)?.id !== before) many = 1;
    return res;
  }

  // Whatever the Bank's line asks (a click, a drop on a name, the ▾ menu, or a drop on a plate, which ToolLauncher puts
  // in `bank.ask`) takes the line from the New token box: closed, it never comes back once the question goes.
  $effect(() => {
    if (asked) untrack(() => setMake(null));
  });
  // Opened for someone (a player's ＋ Give a token…, the stage's 💠 Make it a token…): they're the ones picked, and the
  // New token box opens when it's asked for.
  $effect(() => {
    const f = inTools ? bank.for : null;
    if (!f) return;
    untrack(() => {
      bank.for = null;
      picks = f.to.filter(inGame);
      waiting = null;
      setAsk(null);
      if (f.make) setMake(f.make);
    });
  });

  // The question / name line comes and goes above the tokens: where the box can't grow, the list moves a row under the
  // pointer, so the rest of the double-click that opened or answered it is dropped (it would give another token). Only
  // that: quick clicks on a count still each give. (Its press too: the name box keeps the focus. Each part dropped moves
  // `lineAt` on, so a slow triple-click's third is dropped too.)
  const lineAt = { at: 0 };
  $effect(() => {
    void asked;
    void making;
    lineAt.at = Date.now();
  });
  function restOfLine(e: MouseEvent): void {
    if (!dropRest(lineAt, Date.now(), e.detail)) return;
    e.preventDefault();
    e.stopPropagation();
  }

  /** How a give from here goes: the Bank's eyes, one window, teams. */
  const how = $derived({ viewer, oneWindow: !dual, teams });

  /** The game's tokens, tonight's with them: the names the New token box checks. */
  const liveNames = $derived(liveGame(game, session));
  /** A prize viewers haven't seen (one window, 🫣 Peek off): the New token box refuses its name, as a 🔒 one's. */
  const heldBack = (f: StatField) => prizeHeldBack(game, session, f, viewer);

  /**
   * The New token box's ＋ Make token: given to the players picked (a name the game has gives that token: hostops
   * bankMake), or with nobody picked, waiting for who gets it. One of a kind with several picked says so, the box staying.
   */
  function made(draft: TokenDraft): void {
    const m = making;
    if (!m) return;
    if (!here.length) {
      setMake(null);
      return void (waiting = { draft, make: m });
    }
    const before = lastAction(session)?.id;
    const res = bankMake(game, session, draft, here, how, m.from);
    if (!res) return;
    // (Not made, and not a question: the box stays, for another name or fewer names picked.)
    if (!res.ask && lastAction(session)?.id === before) return void say(res.say);
    setMake(null);
    show(res);
  }

  /** The New token box's Cancel (Esc): it closes; the tools row's Bank, in a game with no tokens yet, with it. */
  function cancelMake(): void {
    setMake(null);
    if (inTools && !list.count && !gameTokens.length) closeBank();
  }

  /** The waiting token, to player `id` (one step), and the line goes. */
  function giveWaiting(id: string): void {
    const w = waiting;
    waiting = null;
    const res = w ? bankMake(game, session, w.draft, [id], how, w.make.from) : null;
    if (res) show(res);
  }

  // In the tools row's Bank, a number key that selects a player (the panel's selection) gives them the waiting name.
  let selectedWas = untrack(() => [...selected]);
  $effect(() => {
    const now = selected.filter(inGame);
    const added = now.filter((id) => !selectedWas.includes(id));
    selectedWas = [...now];
    if (inTools && added.length && untrack(() => waiting)) untrack(() => giveWaiting(added[0]));
    // (The New token box open: the number key picks who gets it, in the box's line and the names row.)
    else if (inTools && added.length && untrack(() => making)) untrack(() => (picks = [added[0]]));
  });

  /** What a give comes to, here: its question in the Bank's line, else its words toasted. */
  function show(res: BankResult): void {
    if (res.ask) {
      setMake(null);
      setAsk(res.ask);
    } else say(res.say);
  }

  /** A click on a token (`move`: Shift held, with a mouse): the players picked get it, or its question is asked here. */
  function give(r: BankRow, move: boolean): void {
    show(giveTo(r.id, here, k, move));
  }

  /** A token's face dragged (a mouse): it goes to the one player it's dropped on, as a click for them would. */
  function dragStart(e: DragEvent, r: BankRow): void {
    const n = k;
    itemDrag.now = { from: null, entryId: r.id, n, give: (to, move) => giveTo(r.id, [to], n, move) };
    e.dataTransfer?.setData('text/x-token', r.id);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
  }
  /** A Bank token over a name here: that one player would get it. */
  const fromBank = () => itemDrag.now?.from === null;
  /** A Bank token dropped on a name here: that player gets it, whoever is picked (Shift held: Shift+click). */
  function dropOn(e: DragEvent, id: string): void {
    const d = itemDrag.now;
    dragDone();
    if (d?.from !== null) return;
    e.preventDefault();
    show(d.give(id, e.shiftKey));
  }

  /** What a token's chip says in its tooltip, by who is picked (C.12). */
  function tip(r: BankRow): string {
    if (r.masked)
      return touchScreen.on
        ? 'Kept off stream here. 🫣 Peek shows it (viewers see it too)'
        : 'Kept off stream here. Click gives it. Shift+click also moves it if it is one of a kind someone else has. 🫣 Peek shows it (viewers see it too)';
    if (!here.length) return touchScreen.on ? 'Click who gets it first' : `Click who gets it first, or drag it onto a name or a ${inTools ? 'plate' : 'card'}`;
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
      ask: (a: TokenAskReq | null) => (setMake(null), setAsk(a)),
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

  /**
   * "What Ann holds" (the tools row's Bank, one player picked): her token lines (hostops.ts tokenLines, the same as her
   * menu's and her card's in 👥 Players: docs/HOST-UX-SPEC.md 4.4), a press opening that token's menu, its ▶ Spend
   * beside it. As the Bank sees them: in one window no 🔒 one (but while 🫣 Peek is on).
   */
  const holder = $derived(inTools && here.length === 1 ? session.players.find((p) => p.id === here[0]) : undefined);
  const holds = $derived(
    holder
      ? tokenLines(game, session, holder.id, {
          viewer,
          oneWindow: !dual,
          home: 'card',
          selected: here,
          ask: (a) => (setMake(null), setAsk(a)),
          say: (t) => say(t),
        })
      : [],
  );

  /** Find a token's Enter: with one token left, it's pressed. */
  function findKey(e: KeyboardEvent): void {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (found.length === 1) give(found[0], false);
  }
</script>

<div class="bank" data-bank={home} role="presentation" onmousedowncapture={restOfLine} onclickcapture={restOfLine}>
  {#if inTools || findShown || (!dual && (list.hides || gameHides))}
    <div class="title">
      {#if inTools}<strong>🏦 Bank</strong>{/if}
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
      {#if inTools}<button class="ghost x" title="Close (Esc)" aria-label="Close" onclick={closeBank}>✕</button>{/if}
    </div>
  {/if}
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
        class:drop-on={dropHover.at === `bank:${p.id}`}
        data-bank-name={p.id}
        title={on ? `${p.name} gets it (click to leave them out)` : `${p.name} gets it too`}
        onclick={() => {
          // (A name waiting for who gets it: this one, at once; they're the one picked after.)
          if (waiting) {
            picks = [p.id];
            return giveWaiting(p.id);
          }
          picks = on ? here.filter((x) => x !== p.id) : [...here, p.id];
        }}
        ondragover={(e) => {
          if (!fromBank()) return;
          e.preventDefault();
          dropHover.at = `bank:${p.id}`;
        }}
        ondragleave={() => dropHover.at === `bank:${p.id}` && (dropHover.at = null)}
        ondrop={(e) => dropOn(e, p.id)}>{cut(p.name, 10)}</button
      >
    {/each}
    {#if !here.length && !waiting}<span class="muted hint" data-bank-hint
        >{touchScreen.on ? 'tap who gets it' : 'click who gets it, or drag a token onto a name'}</span
      >{/if}
  </div>
  {#if waiting}
    <!-- (data-ask: Esc in the tools row's Bank presses its ✕, as an InlineAsk's Cancel.) -->
    <div class="wait" data-bank-wait data-ask {@attach (el) => intoSight(el, 300)}>
      <span>“{waiting.draft.name.trim()}” is ready: {touchScreen.on ? 'tap who gets it' : `click who gets it${inTools ? ' (1–9)' : ''}`}</span><button
        class="ghost x"
        title="Don’t make it"
        aria-label="Don’t make it"
        onclick={() => (waiting = null)}>✕</button
      >
    </div>
  {/if}
  {#if asked}
    <!-- (In sight where the Bank scrolls, each new question too: lib/insight.ts.) -->
    <div class="ask" data-bank-ask {@attach (el) => (void asked, intoSight(el, 300))}>
      <TokenAsk
        {game}
        {session}
        ask={asked}
        {viewer}
        oneWindow={!dual}
        home="card"
        onclose={() => setAsk(null)}
        onsay={(t) => say(t)}
        onstep={(step) => say(stepText(step, !dual && !peek))}
      />
    </div>
  {:else if making}
    {@const m = making}
    <div class="ask" data-bank-ask data-bank-make {@attach (el) => intoSight(el, 300)}>
      {#key m}
        <TokenBox draft={m.draft} game={liveNames} {viewer} {heldBack} oneWindow={!dual} onmake={made} oncancel={cancelMake}>
          {#snippet who()}
            <p class="for" data-token-for>
              {#if here.length}For {andList(here.map(nameOf))}{:else if touchScreen.on}For: tap who{:else}For: pick who{inTools ? ' (1–9)' : ''}{/if}
            </p>
          {/snippet}
        </TokenBox>
      {/key}
    </div>
  {/if}
  <!-- One window, the 💠 New token box open: it takes the list's place (the names row above picks who gets it), so the
       menu doesn't scroll; made or cancelled, the list is back. (A token question in its place keeps the list.) -->
  {#if !(making && !asked && !dual)}
    {#if holder}
      <div class="holds" data-bank-holds>
        <span class="muted">{holds.length ? `What ${holder.name} holds:` : `${holder.name} holds no tokens`}</span>
        {#each holds as l (l.id)}
          <span class="chip" data-holds-token={l.id}>
            <button class="tok line" title={TOKEN_LINE_HINT} onclick={(e) => dropMenu(e, l.menu())}>{l.label}</button>
            {#if l.spend}
              {@const sp = l.spend}
              <button class="tok line" title={sp.hint} disabled={sp.disabled} onclick={sp.onclick}>{sp.label}</button>
            {/if}
          </span>
        {/each}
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
              <button
                class="tok"
                aria-disabled={!here.length}
                title={tip(r)}
                draggable={touchScreen.on ? undefined : 'true'}
                ondragstart={(e) => dragStart(e, r)}
                ondragend={dragDone}
                onclick={(e) => give(r, e.shiftKey && e.detail >= 1)}><span class="nm">{r.label}</span></button
              >
            {:else}
              {@const pic = r.icon ? mediaUrls[r.icon] : undefined}
              {@const emoji = !pic && r.symbol && !/^[\p{L}\p{N}\p{Sc}]/u.test(r.symbol) ? r.symbol : undefined}
              {@const words = emoji && r.label.startsWith(`${emoji} `) ? r.label.slice(emoji.length + 1) : r.label}
              <button
                class="tok"
                aria-disabled={!here.length}
                title={tip(r)}
                draggable={touchScreen.on ? undefined : 'true'}
                ondragstart={(e) => dragStart(e, r)}
                ondragend={dragDone}
                onclick={(e) => give(r, e.shiftKey && e.detail >= 1)}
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
        title="A token for tonight (💾 Keep for next time is on its menu)"
        onclick={() => {
          setAsk(null);
          waiting = null;
          setMake({ draft: tokenDraft() });
        }}>＋ New token…</button
      >
    </div>
  {/if}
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
  /* (Brought into sight clear of 👥 Players' fade at its foot: lib/insight.ts.) */
  .ask,
  .wait {
    scroll-margin-block: 4px 28px;
  }
  .wait {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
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
  /* A token from the Bank dragged over a name: it goes to them. */
  .who.drop-on {
    outline: 2px dashed var(--accent);
    outline-offset: 1px;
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
  /* "What Ann holds": her token lines, a row that wraps. */
  .holds {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
  }
  .holds .chip {
    gap: 4px;
  }
  .tok.line {
    min-height: 28px;
  }
  .prizes,
  .none {
    font-style: italic;
  }
  .for {
    margin: 0;
    font-weight: 600;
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
