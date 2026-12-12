<!--
  Dice / wheel / roll-off / scoreboard / 🏅 Rank buttons, usable any time (spec §6.6), 🤫 Cards (Out now, the cards out,
  folded, then Send a card), 🎭 Deal… and the 🪟 card window (partner-clues spec §11, §12.2, §13.6), the 🏦 Bank (every
  token, to give to the players picked in it: Bank.svelte, docs/TOKEN-BANK-SPEC.md Part C), and 🔇 Stop sounds while a
  round intro or the Final's think music may play.
-->
<script lang="ts">
  import { onDestroy, tick, untrack } from 'svelte';
  import { anchored } from '../../lib/anchored';
  import { scrollMore } from '../../lib/scrollmore';
  import { modalOpen } from '../../lib/modal';
  import { app, toast } from '../../lib/app.svelte';
  import { popupBlocked } from '../../lib/platform';
  import { GAME_OWNER, type Game, type SentCard, type Session } from '../../lib/model';
  import { counterName, shopSells, statValue } from '../../lib/toolset';
  import { counterChips, counterHeading } from '../rpg/hostops';
  import { liveGame, tokenFields } from '../../lib/tokens';
  import { openShop } from './shopops';
  import { contextMenu, dropMenu } from '../../lib/menustate.svelte';
  import { openCategories, openCategoryWheel, openPlayerWheel, openQuickWheel, openTemplateWheel, openWheel, quickDice, rollDice } from '../../lib/overlay';
  import { WHEEL_TEMPLATES } from '../../lib/wheeltemplates';
  import { parseDice, parseQuickWheel, QUICK_DICE } from '../../lib/tools';
  import { audience } from '../../lib/sync.svelte';
  import { cardsLeftOffSends, sendOf, teamsOn } from '../../lib/buzz';
  import { buzzerOn, remote, roomHasCards, roomHasFiles } from '../../lib/remote.svelte';
  import { outRows, wireId } from '../../lib/sentcards';
  import { dealHeld, dealOut, dealPhonesLate, dealState, dealtHere } from '../../lib/deals';
  import { cardWindow, closeCardWindow, openCardWindow } from '../../lib/cardwindow.svelte';
  import CardSend from './CardSend.svelte';
  import CardsOut from './CardsOut.svelte';
  import DealDialog from './DealDialog.svelte';
  import Bank from './Bank.svelte';
  import { bank, closeBank } from './bankbox.svelte';
  import { dragDone, dropHover, itemDrag } from '../dragdrop.svelte';
  import { outRowLine } from './cardrow';

  let {
    game,
    session,
    dual = false,
    selected = [],
    own,
    asking = false,
    onrolloff,
    onstopsounds,
    oncardtakeback,
    onpartnertakeback,
    ondealgone,
    onrank,
    rankOn = false,
  }: {
    game: Game;
    session: Session;
    /** An audience window is open: viewers don't see this window. */
    dual?: boolean;
    /** The players selected (the first buys in a shop opened from 🛒 Shop…). */
    selected?: string[];
    /** Who buys in a shop opened from 🛒 Shop… with nobody selected: the RPG party's first member, the board game's turn. */
    own?: string;
    /**
     * The panel's strip asks something (HostPanel's `asking`): in one window it lies over this row and makes it inert,
     * so the 🏦 Bank's box closes (a question of its own with it, as its Cancel).
     */
    asking?: boolean;
    onrolloff: (ids: string[], sides: number) => void;
    /**
     * 🔇 Stop sounds: shown while something viewers hear is playing (a row of Playing now: the slide's media, the round
     * intro's or think music, a button's long sound, the RPG music), or waits under ⬛; it stops all of it.
     */
    onstopsounds?: () => void;
    /** ↩ Take back a card sent from 🤫 Cards › Send a card or from a tile's panel. */
    oncardtakeback: (id: string) => void;
    /** ↩ Take back a 🤝 partner clue's card (its id on the clue) from Out now: from every phone, as its 🤝 box's ↩ does. */
    onpartnertakeback?: (card: string) => void;
    /** A 🎭 deal's cards were taken back (↩ Take the cards back, or a new deal). */
    ondealgone: (cards: SentCard[]) => void;
    /** 🏅 Rank: opens the Rank row (again: closes it), where there's something to rank (left out: not now). */
    onrank?: () => void;
    /** The Rank row is open. */
    rankOn?: boolean;
  } = $props();
  type Menu = 'dice' | 'wheel' | 'rolloff' | 'cards' | 'deal' | 'win' | 'bank';
  /**
   * The game's and opponents' tokens (🏦 Pot, The Boss: HP), as the show has them, plated or not: the 🏦 chip's face
   * says the first one's value ("🏦 Pot 500 · 1 more"). In one window never a 🔒 one.
   */
  const chips = $derived(counterChips(game, session, !dual));
  /**
   * The 🏦 chip, the Bank's (Shift+B): in any game with a token of any kind (the game's, the players', one made up
   * tonight), and while its box is open in one with none yet (a player's ＋ Give a token… opens its New token box there).
   * It reads "🏦 Bank" when it has no game token to name.
   */
  const anyToken = $derived(tokenFields(game, session).length > 0);
  /** The shops with something to sell. */
  const openShops = $derived((game.shops ?? []).filter((sh) => shopSells(liveGame(game, session), sh)));
  /** The chip's first token: its own symbol and name ("🏦 Pot"), or 🔢 and its name for one with none ("🔢 Boss: HP"). */
  const chipHead = (f: (typeof chips)[number]) => (counterHeading(f) === counterName(f) ? `🔢 ${counterName(f)}` : counterHeading(f));
  let menu = $state<Menu | null>(null);
  /** The 🏦 chip: Shift+B gives it the keys, so Tab goes on into the Bank's box. */
  let bankChip = $state<HTMLElement | null>(null);
  // The Bank's box is open while `bank.open` (Shift+B and 👥 Players change it from Play): kept in step with `menu` both
  // ways, so another tool's box closes it and it closes the others. Bank to menu first: mounted with the Bank open
  // (Shift+B with the controls hidden shows them, then opens it), the box opens rather than being shut by `menu`'s null.
  $effect(() => {
    const open = bank.open;
    untrack(() => {
      if (open && menu !== 'bank') {
        menu = 'bank';
        // (Opened by its key: the keys on its chip, so Tab goes into the box.)
        opener = bankChip;
        bankChip?.focus({ preventScroll: true });
      } else if (!open && menu === 'bank') menu = null;
    });
  });
  $effect(() => {
    const m = menu;
    untrack(() => {
      if ((m === 'bank') !== bank.open) {
        if (m === 'bank') bank.open = true;
        else closeBank();
      }
    });
  });
  // In one window a question in the panel's strip makes this row inert: the Bank closes rather than stay there dead.
  $effect(() => {
    if (asking && !dual && bank.open) untrack(closeBank);
  });
  // (Gone, the controls hidden: closed, so it never comes back by itself with them.)
  onDestroy(closeBank);

  /**
   * The player whose score plate (or avatar, piece: anything of theirs on the stage) a 🏦 Bank token dragged over the
   * tools row's backdrop is over: the backdrop lies over the stage while the Bank is open, so it takes the drop and looks
   * under itself, at the topmost thing there only (a sheet, Standings or a pop-up over a plate takes nothing, as the
   * stage's own drops stop there). Only on the stage, and only a player in the game; null for anything else (no drop).
   */
  function bankOver(e: DragEvent): string | null {
    if (itemDrag.now?.from !== null) return null;
    const top = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el !== e.currentTarget);
    const id = top?.closest<HTMLElement>('[data-stage-box] [data-player-id]')?.dataset.playerId;
    return id && session.players.some((p) => p.id === id) ? id : null;
  }
  /** A Bank token dropped on a plate: that player gets it, the Bank's way (Shift held: Shift+click); a question goes in the Bank. */
  function bankDrop(e: DragEvent): void {
    const d = itemDrag.now;
    const to = bankOver(e);
    dragDone();
    if (d?.from !== null || !to) return;
    e.preventDefault();
    const res = d.give(to, e.shiftKey);
    if (res.ask) bank.ask = res.ask;
    else if (res.say) toast(res.say, 3000);
  }
  /** Whose cards the 🪟 card window shows (names only). */
  const winName = $derived(cardWindow.open ? session.players.find((p) => p.id === cardWindow.seat)?.name : undefined);
  /**
   * The 🤫 cards out now (sent from 🤫 Cards › Send a card or from a tile's panel, and the open 🤝 partner clue's, one
   * row per card): 🤫 Cards says how many, never what, and its box lists them in Out now. A 🎭 deal's are under 🎭 Deal….
   */
  const listed = $derived(outRows(game, session));
  const out = $derived(listed.length);
  /** Each player is a team: the 🎯 wheel picks a team. */
  const teams = $derived(buzzerOn(game.settings) && teamsOn(game.settings));
  /** The buzzer room's phones get the cards the host sends (else the host copies them, or shows them in 🪟). */
  const cardsOn = $derived(buzzerOn(game.settings) && !!remote.code && remote.status !== 'off' && remote.status !== 'error' && roomHasCards());
  /**
   * A card out isn't all on the phones (a picture that didn't go up, a phone late for it…): its row in Out now is
   * orange and says what, and so is 🤫 Cards, as nothing else in sight would say so once its box is closed.
   */
  const outWarn = $derived.by(() => {
    if (!out) return false;
    const off = cardsOn ? cardsLeftOffSends(game, session) : new Set<string>();
    return listed.some((r) => outRowLine(game, session, r, cardsOn && roomHasFiles(), off, cardsOn).warn);
  });
  const deal = $derived(session.deal ?? null);
  /** What 🎭's tooltip says to do next, by how the deal stands. */
  const DEAL_TIPS: Record<string, string> = {
    'not sent': '📤 Send it, or deal it again',
    sent: 'send it again, take the cards back, or show who was who',
    'handed out': 'copy each card to its player, take the cards back, or show who was who',
    'cards back': '📤 Send puts them out again, or show who was who',
    'on screen': 'viewers see who was who. Click it on the stage, or 🙈 Hide who was who here',
  };
  /** 🎭 Deal…'s button says how the deal stands: "Spy night · sent", "· on screen" while Who was who is up… */
  const dealNow = $derived(dealState(deal, deal ? dealHeld(game, session).length : 0, cardsOn));
  /**
   * The deal's cards out don't all reach their phones: some never go (more than the phones hold), a phone came after
   * they went, or someone dealt in has no phone here (copy theirs). Orange, as the cards out are: the deal's box says
   * which. (In one window by phone only, a part or not, as the box counts them.)
   */
  const dealWarn = $derived.by(() => {
    const d = deal;
    if (!d || d.stage !== 'sent' || !cardsOn) return false;
    const mine = dealOut(game, session).map(wireId);
    if (!mine.length) return false;
    const off = cardsLeftOffSends(game, session);
    const phones = new Set(app.live.phones ?? []);
    return (
      mine.some((id) => off.has(id)) ||
      (dual ? remote.cardsLate.some((l) => mine.includes(sendOf(l.id))) : dealPhonesLate(d, remote.phones) > 0) ||
      dealtHere(d, session).some((t) => !t.member && !phones.has(t.seat))
    );
  });
  let custom = $state('');
  let quickList = $state('');
  // Players left out of the roll-off; everyone else rolls (so players added or removed mid-game just work).
  let skipped = $state<string[]>([]);
  const who = $derived(session.players.filter((p) => !skipped.includes(p.id)).map((p) => p.id));
  let sides = $state<number | null>(untrack(() => game.settings.rollOffDie || 20));
  /** A die from d2 to d1000 (a blank box, or a d1 that would tie every round, can't be rolled). */
  const sidesOk = $derived(!!sides && sides >= 2 && sides <= 1000);

  /** On a board: how many of its categories have clues left (null: not on a board, or a 💰 wager tile of it is up, as in a Final). */
  const cats = $derived(session.phase !== 'final' && game.rounds[session.currentRound]?.mode === 'board' ? openCategories(game, session).length : null);

  /** The button that opened the menu: Esc gives it the focus back. */
  let opener: HTMLElement | null = null;

  /** Open (or close) a menu from its button. */
  function toggle(m: Menu, e: MouseEvent): void {
    menu = menu === m ? null : m;
    opener = e.currentTarget as HTMLElement;
    // (🤫 Cards opens with Out now folded, every time: in one window it says who got each card, so only on a click.)
    if (menu === 'cards') outOpen = false;
  }
  /** 🤫 Cards' Out now is unfolded (only while its box is open: it opens folded again). */
  let outOpen = $state(false);
  /** 🤫 Cards' box, to find a row of Out now in. */
  let cardsBox = $state<HTMLElement | null>(null);
  /** Send a card's "Out now ▴": Out now unfolded, and the card's row (by its label) scrolled into sight. */
  function showOut(label: string): void {
    outOpen = true;
    void tick().then(() => cardsBox?.querySelector(`[data-card-out="${CSS.escape(label)}"]`)?.scrollIntoView({ block: 'nearest' }));
  }
  /** What 🤫 Cards' tooltip says: what it's for, or how many are out and what to do. */
  const cardsTip = $derived(
    // (Never the Final by name: this is on stream in one window, mid-board and over a 💰 Everyone wagers tile too.)
    out
      ? `🤫 Cards · ${out} out: ${outWarn ? '⚠ one isn’t all on the phones: open Out now to see which, and what to do' : 'Out now sends one again or takes it back; Send a card sends another'}`
      : '🤫 Cards: send a private card to some players’ phones, any time (one of your 🤫 Cards, one made on a question, or a quick one), or show it in a 🪟 card window for one with no phone: only they see it, never on stream',
  );
  /** A Tab (or Shift+Tab) press is moving the focus now (until the next task), while a menu is open. */
  let tabbing = false;
  /**
   * Tab (or Shift+Tab) out of an open menu and its button closes it, as a click outside does: it's a pop-up of its
   * button, not a window left over the panel without the keys. The focus stays where it went (the next tool). Only for
   * Tab: the app moving the focus by itself (a check or an offer coming up, a step's main button) leaves it open, with
   * what's typed in it, and so does Tab into a window over it or into what sits over the windows ([data-over-modal]: a
   * toast, the Undo note, a picker).
   */
  function leave(e: FocusEvent, m: Menu): void {
    const to = e.relatedTarget;
    if (!tabbing || menu !== m || !(to instanceof Element) || (e.currentTarget as HTMLElement).contains(to)) return;
    if (modalOpen() || to.closest('[data-over-modal]')) return;
    menu = null;
  }
  /**
   * Where a menu goes (see anchored.ts): up from its button, whole in the window and over everything else; in a single
   * window inside the host panel (it grows for it), so it doesn't cover the stage viewers see.
   */
  const at = $derived({ side: 'above' as const, gap: 6, within: audience.open ? null : '.panel' });

  /**
   * Close the menu after picking from it: the focus goes back to its button (else it would drop to the page, and the
   * keyboard would have to start over), or to the panel's blue button when it's on screen (Next ▶, which puts the tool
   * away; W or D spins or rolls it).
   */
  function done(): void {
    menu = null;
    void tick().then(() => (document.querySelector<HTMLElement>('.panel [data-next]:not(:disabled)') ?? opener)?.focus());
  }

  function dice(sides: number, count: number, name?: string): void {
    rollDice(app.live, session, quickDice(sides, count, name));
    done();
  }

  /** Open a wheel, with its edit box open when `edit` (to change this spin's slices or chances first). */
  function wheel(open: () => void, edit = false): void {
    open();
    const o = app.live.overlay;
    if (o?.kind === 'wheel') o.editing = edit;
    done();
  }

  function quickWheel(edit: boolean): void {
    const options = parseQuickWheel(quickList);
    if (options.length < 2) return toast('Add at least two options');
    wheel(() => openQuickWheel(app.live, options), edit);
  }

  /**
   * 🪟 The card window for a player (from this click: a popup needs one). From 🤫 Cards the box stays open, so the card
   * can go to the window next; from the 🪟 button's own menu, it closes.
   */
  function cardWindowFor(id: string): void {
    if (!openCardWindow(id)) return void toast(popupBlocked(), 5000);
    if (menu === 'win') done();
  }

  function rollCustom(): void {
    const d = parseDice(custom);
    if (d) dice(d.sides, d.count, custom.trim());
    else toast('Use dice notation like d20 or 2d6: 1–20 dice of 2–1000 sides');
  }
</script>

<!-- Esc closes an open menu (even from its text boxes) and does nothing else: no overlay closed, no clue left. (Not
     while a window opened from it is over it, 🗜 Make smaller's: Esc closes that one.) Tab is noted: Tab out of a menu
     closes it (leave). -->
<svelte:window
  onkeydowncapture={(e) => {
    if (menu && e.key === 'Tab') {
      tabbing = true;
      setTimeout(() => (tabbing = false));
    }
    // (A menu opened from the Bank, a token's ▾: Esc closes that first.)
    if (menu && e.key === 'Escape' && !modalOpen() && !(menu === 'bank' && contextMenu.open)) {
      e.stopImmediatePropagation();
      // (The Bank asking in its own line: Esc is the question's Cancel first. Its own asks too, ＋ Something new…'s name
      // or a 🔒 game token's reveal: their Cancel / Not yet, an InlineAsk's first button.)
      if (menu === 'bank') {
        if (bank.ask) return void (bank.ask = null);
        // (Its 💠 New token box: Cancel. In a game with no token yet, the Bank was only that box: it closes too.)
        if (bank.make) {
          bank.make = null;
          if (anyToken) return;
          menu = null;
          return void opener?.focus();
        }
        const cancel = document.querySelector<HTMLButtonElement>('[data-bank="tools"] [data-ask] button');
        if (cancel) return void cancel.click();
      }
      menu = null;
      opener?.focus();
    }
  }}
/>

<!-- 🪟 The card window: open it for a player (or switch it to another), or close it. -->
{#snippet winPick()}
  <div class="muted small">
    <b>🪟 Card window</b>: a window with only one {teams ? 'team’s' : 'player’s'} 🤫 cards (pictures and videos too), for a {teams ? 'team' : 'player'} with no phone.
    Share just it with them (a Discord DM call), turn the laptop round, or put it on a second screen. Never share it with viewers.
  </div>
  <div class="row wins">
    {#each session.players as p (p.id)}
      <button class="small" aria-pressed={cardWindow.seat === p.id} aria-label="Card window for {p.name}" onclick={() => cardWindowFor(p.id)}
        >🪟 <span style:color={p.color}>●</span> {p.name}{cardWindow.seat === p.id ? ' ✓' : ''}</button
      >
    {/each}
    {#if cardWindow.open}
      <button class="small ghost" onclick={() => (closeCardWindow(), done())}>✕ Close the card window</button>
    {/if}
  </div>
{/snippet}

<div class="tl" class:open={!!menu}>
  <div class="pop" onfocusout={(e) => leave(e, 'dice')}>
    <button
      onclick={(e) => toggle('dice', e)}
      title={session.phase === 'boardgame' ? 'D rolls the round’s own dice (or spins its wheel)' : 'D rolls the last dice again'}
      aria-haspopup="dialog"
      aria-expanded={menu === 'dice'}>🎲 Dice</button
    >
    {#if menu === 'dice'}
      <div class="menu" role="dialog" aria-label="Dice" use:anchored={at}>
        <div class="grid">
          {#each QUICK_DICE as q}<button class="small" onclick={() => dice(q.sides, q.count, q.label)}>{q.label}</button>{/each}
        </div>
        <div class="row custom">
          <input
            placeholder="e.g. 3d37"
            aria-label="Custom dice, like 3d37"
            title="How many dice and how many sides, like 2d6 or d20 (up to 20 dice of 2 to 1000 sides)"
            bind:value={custom}
            onkeydown={(e) => e.key === 'Enter' && rollCustom()}
          />
          <button onclick={rollCustom}>Roll</button>
        </div>
        {#if game.dice.length}
          <div class="muted small">Saved dice</div>
          {#each game.dice as p (p.id)}
            <button class="small item" onclick={() => (rollDice(app.live, session, p), done())}>{p.name}</button>
          {/each}
        {/if}
      </div>
    {/if}
  </div>
  <div class="pop" onfocusout={(e) => leave(e, 'wheel')}>
    <!-- (What W does, as 🎲 Dice's says D: wKey() in Play.svelte.) -->
    <button
      onclick={(e) => toggle('wheel', e)}
      title={game.wheels.length
        ? 'W spins the wheel on screen, or opens your first saved wheel'
        : 'W spins the wheel on screen (no saved wheels to open: pick a ready-made or quick one here)'}
      aria-haspopup="dialog"
      aria-expanded={menu === 'wheel'}>🎡 Wheel</button
    >
    {#if menu === 'wheel'}
      <div class="menu" role="dialog" aria-label="Wheels" use:anchored={at}>
        <div class="wl">
          <button
            class="small item"
            disabled={session.players.length < 2}
            title={session.players.length < 2
              ? `Needs at least two ${teams ? 'teams' : 'players'}`
              : `A wheel of the ${teams ? 'teams' : 'players'}, in their colors`}
            onclick={() => wheel(() => openPlayerWheel(app.live, session, teams))}>🎯 Pick a {teams ? 'team' : 'player'}</button
          >
          <button
            class="small ghost"
            disabled={session.players.length < 2}
            aria-label="Edit Pick a {teams ? 'team' : 'player'}, then spin"
            title="Leave {teams ? 'teams' : 'players'} out or change their chances for this spin"
            onclick={() => wheel(() => openPlayerWheel(app.live, session, teams), true)}>✎</button
          >
        </div>
        {#if cats !== null}
          <div class="wl">
            <button
              class="small item"
              disabled={cats < 2}
              title={cats < 2 ? 'Needs at least two categories with clues left' : 'A wheel of the categories with clues left'}
              onclick={() => wheel(() => openCategoryWheel(app.live, game, session))}>🗂 Pick a category</button
            >
            <button
              class="small ghost"
              disabled={cats < 2}
              aria-label="Edit Pick a category, then spin"
              title="Leave categories out or change their chances for this spin"
              onclick={() => wheel(() => openCategoryWheel(app.live, game, session), true)}>✎</button
            >
          </div>
        {/if}
        {#each game.wheels as w (w.id)}
          <div class="wl">
            <button class="small item" onclick={() => wheel(() => openWheel(app.live, session, w))}>{w.name}</button>
            <button
              class="small ghost"
              aria-label={`Edit ${w.name}, then spin`}
              title="Change slices or chances for this spin (the saved wheel stays as it is)"
              onclick={() => wheel(() => openWheel(app.live, session, w), true)}>✎</button
            >
          </div>
        {:else}
          <!-- (A play-only page has no editor to make them in.) -->
          <div class="muted small">
            {app.playerOnly
              ? 'No saved wheels in this game: use a ready-made or quick one.'
              : "No saved wheels yet: make them in the editor's 🎡 tab, or use a ready-made or quick one."}
          </div>
        {/each}
        <!-- Ready-made ones, spun as they are (✎ Edit wheel's Save as keeps one in the game). A menu, not a list box: on a
             closed list box ↓ (to look through it) would put one on stream at once. -->
        <button
          class="small"
          aria-haspopup="menu"
          title="Spin a ready-made wheel as it is (✎ Edit wheel’s Save as keeps it in the game)"
          onclick={(e) =>
            dropMenu(e, [
              { heading: 'Spin a ready-made wheel' },
              ...WHEEL_TEMPLATES.map((t) => ({
                label: `${t.icon} ${t.name}`,
                onclick: () => wheel(() => openTemplateWheel(app.live, t, game.settings.currencySymbol)),
              })),
            ])}>📋 Ready-made wheel ▾</button
        >
        <div class="muted small">Quick wheel (one option per line)</div>
        <textarea rows="4" bind:value={quickList} placeholder={'Sing a song\nDo 10 push-ups x2\nSkip'} aria-label="Quick wheel options"></textarea>
        <div class="muted small">End a line with x2, x3… to make it that many times as likely.</div>
        <div class="row">
          <button class="small" onclick={() => quickWheel(false)}>Open quick wheel</button>
          <button class="small" onclick={() => quickWheel(true)} title="Open it with the edit box: colors, chances, and Save as">✎ Open & edit</button>
        </div>
      </div>
    {/if}
  </div>
  <div class="pop" onfocusout={(e) => leave(e, 'rolloff')}>
    <button
      onclick={(e) => toggle('rolloff', e)}
      title="Everyone you tick rolls a die: the highest {session.phase === 'board' || session.phase === 'clue' ? 'picks' : 'goes first'} (O rolls for everyone)"
      aria-haspopup="dialog"
      aria-expanded={menu === 'rolloff'}>🏁 Roll-off</button
    >
    {#if menu === 'rolloff'}
      <div class="menu" role="dialog" aria-label="Roll-off" use:anchored={at}>
        <div class="muted small">Everyone included rolls; tied leaders re-roll.</div>
        {#each session.players as p (p.id)}
          <label class="check small">
            <input
              type="checkbox"
              checked={who.includes(p.id)}
              onchange={(e) => (skipped = e.currentTarget.checked ? skipped.filter((x) => x !== p.id) : [...skipped, p.id])}
            />
            <span style:color={p.color}>●</span>
            {p.name}
          </label>
        {/each}
        <label class="check small">Die: d<input type="number" min="2" max="1000" bind:value={sides} class="n" /></label>
        <button
          class="primary small"
          disabled={who.length < 1 || !sidesOk}
          title={sidesOk ? '' : 'Pick a die from d2 to d1000'}
          onclick={() => {
            onrolloff(who, Math.round(sides!));
            done();
          }}>Roll for {who.length}</button
        >
      </div>
    {/if}
  </div>
  <div class="pop" onfocusout={(e) => leave(e, 'cards')}>
    <!-- (One button for the cards: what's out, counted, and sending one. Its words go on a narrow window, as 🎭's do:
         then it reads 🤫 2, orange when a card out isn't all on the phones.) -->
    <button
      class:cardsout={out > 0}
      class:warn={outWarn}
      onclick={(e) => toggle('cards', e)}
      aria-haspopup="dialog"
      aria-expanded={menu === 'cards'}
      data-cards-tool
      data-cards-out-count={out}
      title={cardsTip}
      >🤫 <span class="word">{out ? 'Cards · ' : 'Cards'}</span>{#if out}{out}<span class="word">{' out'}</span>{/if}</button
    >
    {#if menu === 'cards'}
      <!-- Out now (the cards out, folded: in one window it says who got each card), then Send a card, its Lasts and
           📤 Send pinned at the box's foot, the card window's picker above them (see CardSend). -->
      <div class="menu wide" role="dialog" aria-label="Cards" use:anchored={at} use:scrollMore bind:this={cardsBox}>
        {#if out}
          <button
            class="small ghost fold"
            class:warn={outWarn}
            data-out-now
            aria-expanded={outOpen}
            title={outOpen ? 'Fold the cards out away' : 'The cards out now: who got each one (never what’s on it), ↻ Send again, ↩ Take back'}
            onclick={() => (outOpen = !outOpen)}>{outOpen ? '▾' : '▸'} Out now ({out}){outWarn ? ' ⚠' : ''}</button
          >
          {#if outOpen}<CardsOut {game} {session} {dual} ontakeback={oncardtakeback} {onpartnertakeback} />{/if}
        {:else}
          <div class="muted small" data-out-none>Nothing out now</div>
        {/if}
        <div class="head">Send a card</div>
        <CardSend {game} {session} {dual} pinned onshowout={showOut}>
          {#snippet more()}<div class="winpick">{@render winPick()}</div>{/snippet}
        </CardSend>
      </div>
    {/if}
  </div>
  <div class="pop" onfocusout={(e) => leave(e, 'deal')}>
    <!-- (Its name is cut short to keep the row's room: the tooltip says it whole. The words go on a narrow window, as
         🤫 Cards' do: then the outline, orange when a phone missed it, says there's a deal.) -->
    <button
      onclick={(e) => toggle('deal', e)}
      aria-haspopup="dialog"
      aria-expanded={menu === 'deal'}
      class:on={!!deal}
      class:dealt={!!deal}
      class:warn={dealWarn}
      data-deal-tool={dealNow ?? 'none'}
      title={!deal
        ? '🎭 Deal…: secret parts for everyone (a spy, a wolf, a captain…), each on their own phone: nothing goes until you send it'
        : `🎭 ${deal.name} · ${dealNow}: ${dealWarn && !deal.shown ? '⚠ a phone hasn’t got its card, open it to see which and what to do' : (DEAL_TIPS[dealNow ?? ''] ?? '')}`}
      >🎭 <span class="word"
        >{#if deal}<span class="dname">{deal.name}</span> · {dealNow}{:else}Deal…{/if}</span
      ></button
    >
    {#if menu === 'deal'}
      <div class="menu wide" class:roomy={!audience.open} role="dialog" aria-label="Deal" use:anchored={at}>
        <DealDialog {game} {session} {dual} ongone={ondealgone} />
      </div>
    {/if}
  </div>
  <!-- (Its own button only while it's open, saying whose cards it shows: it's opened from 🤫 Cards.) -->
  {#if winName || menu === 'win'}
    <div class="pop" onfocusout={(e) => leave(e, 'win')}>
      <button
        onclick={(e) => toggle('win', e)}
        aria-haspopup="dialog"
        aria-expanded={menu === 'win'}
        class="on"
        title="The card window: show another player’s cards, or close it">🪟 {winName ? `Card window: ${winName}` : 'Card window'}</button
      >
      {#if menu === 'win'}
        <div class="menu" role="dialog" aria-label="Card window" use:anchored={at}>
          {@render winPick()}
        </div>
      {/if}
    </div>
  {/if}
  {#if onrank}
    <button
      onclick={() => ((menu = null), onrank())}
      aria-pressed={rankOn}
      data-rank-tool
      title={rankOn
        ? '🏅 Rank is open: click to close it, nothing given (Shift+Q)'
        : '🏅 Rank: place the players best first, and give placement points as one step (Shift+Q)'}>🏅 <span class="word">Rank</span></button
    >
  {/if}
  <!-- 🛒 Shop… in every round (RPG and board game rounds too): for the selected player, else the round's own. -->
  <!-- (A shop with nothing in stock is left out: it would open empty on stream. The checklist says so.) -->
  {#if openShops.length}
    <!-- (A menu, not a list box: ↓ on a closed list box would open a shop on stream at once.) -->
    <button
      aria-haspopup="menu"
      title="A shop on the stage: buy for the selected player (else {session.phase === 'rpg'
        ? 'the party’s first player'
        : session.phase === 'boardgame'
          ? 'the player whose turn it is'
          : 'the picker'}; a player’s menu has 🛒 Shop for them)"
      onclick={(e) => {
        menu = null;
        dropMenu(e, [{ heading: 'Open a shop' }, ...openShops.map((sh) => ({ label: sh.name, onclick: () => openShop(game, session, sh.id, selected, own) }))]);
      }}>🛒 <span class="word">Shop…</span> ▾</button
    >
  {/if}
  <!-- (In a game with no token yet, only while its box is open: a player's ＋ Give a token… opened its New token box.) -->
  {#if anyToken || menu === 'bank'}
    {@const f = chips[0]}
    {@const said = chips.map((c) => `${counterName(c)} ${statValue(liveGame(game, session), session, GAME_OWNER, c)}`).join(', ')}
    <div class="pop" onfocusout={(e) => leave(e, 'bank')}>
      <button
        class="cchip"
        bind:this={bankChip}
        data-bank-chip
        data-counter-chip={f?.id}
        aria-haspopup="dialog"
        aria-expanded={menu === 'bank'}
        title="🏦 Bank (Shift+B): every token. Pick who gets one there, then click it{said ? `. ${said}` : ''}"
        onclick={(e) => toggle('bank', e)}
        >{#if f}{chipHead(f)}
          {statValue(liveGame(game, session), session, GAME_OWNER, f)}{chips.length > 1 ? ` · ${chips.length - 1} more` : ''}
          ▾{:else}🏦 <span class="word">Bank</span> ▾{/if}</button
      >
      {#if menu === 'bank'}
        <div class="menu wide" class:roomy={!audience.open} role="dialog" aria-label="Bank" use:anchored={at} use:scrollMore>
          <Bank {game} {session} {dual} {selected} {teams} />
        </div>
      {/if}
    </div>
  {/if}
  {#if onstopsounds}
    <button
      class="stop"
      onclick={() => ((menu = null), onstopsounds())}
      title="🔇 Stop sounds (Shift+M): everything viewers hear stops: the slide's video and sound, the intro or think music, a button's sound, the RPG music"
      >🔇 <span class="word">Stop sounds</span></button
    >
  {/if}
  {#if winName}
    <span class="warn small winwarn" role="status" data-card-window-warn
      >⚠ The 🪟 card window shows {winName}’s cards: share only the game window with viewers.</span
    >
  {/if}
</div>

<!-- (A 🏦 Bank token dragged out of its box over a score plate: the backdrop takes the drop for the plate under it.) -->
{#if menu}<div
    class="backdrop"
    onclick={() => (menu = null)}
    ondragover={(e) => {
      const to = bankOver(e);
      if (to) e.preventDefault();
      if (itemDrag.now?.from === null) dropHover.at = to ? `player:${to}` : null;
    }}
    ondragleave={() => dropHover.at?.startsWith('player:') && (dropHover.at = null)}
    ondrop={bankDrop}
    role="presentation"
  ></div>{/if}

<style>
  .cchip {
    border-radius: 999px;
    white-space: nowrap;
  }
  .tl {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  /* With a mouse, up to 1240px wide: 🤫 and 🎭 alone (their tooltips say what they do, and they're still read out by
     name), so on the board the tools and the round's ◀ / picker / ▶ stay on one line. A touch screen shows no
     tooltips: there they keep their words (the row wraps in the panel on a phone, never into the stage). */
  @media (max-width: 1240px) and (hover: hover) {
    .tl .word {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  /* On a touch screen, a phone held upright and not tall (up to 800px: 360×740), a tablet on its side shorter than
     768px up to 1240px wide (1024×700: the panel's at its shortest there, and with their words the row takes two lines),
     or any window up to 500px tall (a phone on its side), 🤫 and 🎭 as their signs after all: their words would take
     the tools row a line more, out of the room the moment's box needs there (a 🎲 roll's, a round's; on its side, the
     fixed bar too). */
  @media (hover: none) and (max-width: 560px) and (max-height: 800px),
    (hover: none) and (max-width: 1240px) and (max-height: 767px),
    (hover: none) and (max-height: 500px) {
    .tl .word {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  /* (And up to 1280px wide 🔇 Stop sounds as 🔇 and a deal's state as 🎭: they come and go beside 🤫 Cards in full.) */
  @media (max-width: 1280px) {
    .tl :is(.stop, .dealt) .word {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  /* (Both at once, the round intro's music still on and a deal on the table: 🔇 and 🎭 up to 1520px wide.) */
  @media (max-width: 1520px) {
    .tl:has(.stop):has(.dealt) :is(.stop, .dealt) .word {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  /* A deal's name, cut short (its tooltip says it whole): its state after it always shows in full. */
  .dname {
    display: inline-block;
    max-width: 5em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    vertical-align: bottom;
  }
  .pop {
    position: relative;
  }
  /* Above the backdrop while a menu is open, so another tool's button switches menus in one click. (Only then: the
     📜 Log open over the panel stays over them.) */
  .open > .pop > button,
  .open > button {
    position: relative;
    z-index: 61;
  }
  /* Placed by anchored.ts (fixed to the window, over everything). */
  .menu {
    width: 260px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
    overflow: auto;
  }
  .menu.wide {
    width: 380px;
    max-width: calc(100vw - 24px);
  }
  /* 🎭 Deal… in one window, the panel under the stage: wider, so the ready-made deal's name reads whole and two parts sit
     side by side, in the room the stage never takes. (Beside the stage the panel is narrow: it keeps 380px there.) */
  :global(.panel:not(.side)) .menu.wide.roomy {
    width: 600px;
  }
  /* A short menu scrolls (its parts keep their size). */
  .menu > * {
    flex-shrink: 0;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 4px;
  }
  .item {
    text-align: left;
  }
  /* A touch screen (no mouse): the menus' own buttons and boxes (🎲 Dice's d4…2d6, its Roll and saved dice, 🎡 Wheel's
     and 🏁 Roll-off's) at least 32px to tap, and the dice a little further apart. (A tick box's row, its label,
     not the box itself, which would only stretch.) */
  @media (hover: none) {
    .menu :is(button, input:not([type='checkbox']), label.check) {
      min-height: 32px;
    }
    .grid {
      gap: 6px;
    }
  }
  .wl {
    display: flex;
    gap: 4px;
  }
  .wl .item {
    flex: 1;
  }
  .small {
    font-size: 12px;
  }
  .n {
    width: 70px;
  }
  input:not([type]) {
    flex: 1;
    min-width: 0;
  }
  /* Roll as tall as its field, whatever its text size (beside the stage the column's buttons are smaller). */
  .custom > button {
    align-self: stretch;
  }
  /* Out now's fold: a line of the box, not a button among its others. */
  .fold {
    align-self: flex-start;
    font-weight: 700;
  }
  .head {
    font-size: 12px;
    font-weight: 700;
    opacity: 0.8;
    padding-top: 8px;
    border-top: 1px solid var(--border);
  }
  .winpick {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-top: 8px;
    border-top: 1px solid var(--border);
  }
  .wins {
    flex-wrap: wrap;
  }
  .winwarn {
    flex-basis: 100%;
    color: var(--warn);
  }
  /* (A deal out, the card window open: an outline.) */
  .on {
    outline: 1px solid var(--accent);
  }
  .cardsout.warn,
  .fold.warn,
  .dealt.warn {
    border-color: var(--warn);
    color: var(--warn);
  }
  .dealt.warn {
    outline-color: var(--warn);
  }
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 55;
  }
</style>
