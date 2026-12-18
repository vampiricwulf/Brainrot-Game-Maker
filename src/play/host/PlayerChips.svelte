<!--
  The players' chips (HOST-UX-SPEC 4.2): one block for every round kind. Each chip is the player's number key and name
  (a click selects them or lets them go, the rest staying selected, as the key does), their score (a click sets it), the round's headline token, and
  in a Jeopardy round the clue's mark and ✔ / ✘ (`judge`, HostPanel's). Whose turn it is, or who picks next, wears the
  ★. A right-click or a long press on a chip opens the player's menu (Play's hostMenu reads data-player-id). In one
  window the chips are on stream: a name, a score, whose turn, never a token.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Game, Player, Session } from '../../lib/model';
  import { formatPoints } from '../../lib/model';
  import { score } from '../../lib/session';
  import { textOn } from '../../lib/colors';
  import { formatStat, headlineField, statValue } from '../../lib/toolset';
  import { scrollMore } from '../../lib/scrollmore';
  import { touchScreen } from '../../lib/touch.svelte';

  let {
    game,
    session,
    selected,
    ontoggle,
    oncommit,
    scoring = true,
    star,
    turns = false,
    marking = false,
    passed = [],
    keysGone = false,
    editingScore = $bindable(null),
    scoreBox,
    away,
    judge,
    draggable = false,
    inRound = false,
    minHeight = 0,
    el = $bindable(),
    only,
    more,
  }: {
    game: Game;
    session: Session;
    selected: string[];
    /** A chip's click: select them, or let them go (the rest stay selected, as a number key does). */
    ontoggle: (id: string) => void;
    /** The score typed in a chip's box. */
    oncommit: (id: string, value: string) => void;
    /** Points can be given now: a chip's name is a button that selects. */
    scoring?: boolean;
    /** Who wears the ★: the picker, or whose turn it is (`turns`). */
    star?: string;
    turns?: boolean;
    /** On the board and in a clue: each chip keeps its mark's room (HostPanel's chipSlots). */
    marking?: boolean;
    /** Passed from their phone. */
    passed?: string[];
    /** The number keys type points into the Amount box: their room kept, unseen. */
    keysGone?: boolean;
    editingScore?: string | null;
    /** The score button's width (and its edit box's): HostPanel's, so a mark never widens it. */
    scoreBox?: (id: string) => string | undefined;
    away?: Snippet<[string, string]>;
    judge?: Snippet<[Player, number]>;
    /** An adventure's chip can be dragged onto a party to join it. */
    draggable?: boolean;
    /** In an adventure's box (its right half): its own room, two rows of chips in sight. */
    inRound?: boolean;
    minHeight?: number;
    el?: HTMLElement;
    /** Just these players (an adventure's "＋N more ▾" list), each with the number key it has among all of them: a copy
     *  of the block (data-chips-copy), not bound to `el`. */
    only?: string[];
    /** The block's last child (an adventure's "＋N more ▾" button). */
    more?: Snippet;
  } = $props();

  const sym = $derived(game.settings.currencySymbol);
  const head = $derived(headlineField(game, session));
  /** The score button's least width (and its edit box's): a digit's room more than it shows, so a score that grows by a
   *  digit rarely widens the chip. An adventure's chips (no ✔ / ✘, no marks) keep less room around it (see .inround). */
  const boxW = (id: string) =>
    inRound
      ? `max(44px, ${formatPoints(score(session, id), sym).length + 1}ch + 12px)`
      : (scoreBox?.(id) ?? `max(70px, ${formatPoints(score(session, id), sym).length + 1}ch + 16px)`);
</script>

{#snippet rows()}
  {#each session.players as p, i (p.id)}
    {#if !only || only.includes(p.id)}
      {@const on = selected.includes(p.id)}
      {@const up = star === p.id && session.phase !== 'end'}
      <div
        class="p"
        data-player-row
        class:on
        class:picker={up && !turns}
        class:turn={up && turns}
        data-turn={up && turns ? '' : undefined}
        class:passed={passed.includes(p.id)}
        style:--c={p.color}
        role="group"
        aria-label={p.name}
        data-player-id={p.id}
        {draggable}
        ondragstart={draggable ? (e) => e.dataTransfer?.setData('text/x-player', p.id) : undefined}
      >
        {#if scoring}
          <button
            class="sel"
            onclick={() => ontoggle(p.id)}
            style:background={on ? p.color : undefined}
            style:color={on ? textOn(p.color) : undefined}
            aria-pressed={on}
            title={inRound
              ? `Select (key ${i + 1}) · ${touchScreen.on ? 'long-press' : 'right-click'} for their menu${draggable ? ' · drag onto a party to join it' : ''}`
              : `Toggle (key ${i + 1})`}
          >
            <!-- (Its number key: none on a touch screen, and the chip's room is better spent there, a 320px phone's
               chips on one line.) -->
            <span class="key not-touch" class:gone={keysGone}>{i + 1}</span>
            <span class="who" dir="auto" title={p.name}>{p.name}</span>{@render away?.(p.id, p.name)}
          </button>
        {:else}
          <span class="sel name"><span class="who" dir="auto" title={p.name}>{p.name}</span>{@render away?.(p.id, p.name)}</span>
        {/if}
        {#if editingScore === p.id}
          <!-- svelte-ignore a11y_autofocus -->
          <!-- (As wide as the score button it stands in for: opening it moves no other chip.) -->
          <input
            class="score-edit"
            style:width={boxW(p.id)}
            type="text"
            inputmode="text"
            autocomplete="off"
            spellcheck="false"
            autofocus
            aria-label="{p.name}’s score"
            value={score(session, p.id)}
            onfocus={(e) => e.currentTarget.select()}
            onkeydown={(e) => {
              if (e.key === 'Enter') oncommit(p.id, e.currentTarget.value);
              // Cancel: stop editing first, so the blur that follows doesn't commit the typed value.
              if (e.key === 'Escape') editingScore = null;
            }}
            onblur={(e) => {
              if (editingScore !== p.id) return;
              oncommit(p.id, e.currentTarget.value);
              // (Clicked away from something that isn't a number: oncommit said so, and the box closes rather than
              // staying open, unfocused, over the score.)
              if (editingScore === p.id) editingScore = null;
            }}
          />
        {:else}
          <!-- (Named for whose it is: on its own, a screen reader would say only "$0".) -->
          <button
            class="score ghost"
            onclick={() => (editingScore = p.id)}
            title="Set this score"
            aria-label="{p.name}’s score: {formatPoints(score(session, p.id), sym)}"
            style:min-width={boxW(p.id)}
          >
            {formatPoints(score(session, p.id), sym)}
          </button>
        {/if}
        {#if head}
          {@const v = formatStat(head, statValue(game, session, p.id, head))}
          {@const words = head.symbol ? v : `${head.name} ${v}`}
          <!-- (A digit's room more than it needs: 9 to 10 mid-clue doesn't widen the chip and wrap the row.) -->
          <span class="headnum" data-headline style:min-width="{words.length + 1}ch" title="{head.name}: the plates' big number this round">{words}</span>
        {/if}
        {@render judge?.(p, i)}
      </div>
    {/if}
  {/each}
  {@render more?.()}
{/snippet}

{#if only}
  <!-- (A copy of some of the chips: the real ones all the same, a click selects, a right-click opens their menu.) -->
  <div class="players" class:inround={inRound} data-chips-copy class:marking>
    {@render rows()}
  </div>
{:else}
  <div
    class="players"
    class:inround={inRound}
    data-host-players
    class:marking
    bind:this={el}
    style:min-height={minHeight ? `${minHeight}px` : undefined}
    use:scrollMore
  >
    {@render rows()}
  </div>
{/if}

<style>
  .players {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  /* Under the stage on a short window, many players' chips scroll in their own box (a row stays in sight): the buttons
     under them stay in the window, and the page never scrolls the stage away. (The same in a phone on its side's
     column, the one window's panel beside the stage.) */
  :global(.panel:not(.side)) > .players,
  :global(.panel.side:not(.dual)) > .players {
    flex-shrink: 1000;
    min-height: 48px;
    overflow: auto;
    /* (Room for a selected chip's ring.) */
    padding: 2px;
    margin: -2px;
  }
  /* While more chips are below what shows (a short window, a laptop at 200% zoom: one chip a row, one row in sight), the
     cut row fades out at the box's foot, as the round's box does (data-more: see scrollmore.ts), so it reads as more
     players below. A mask: it takes no room (no row of its own in the wrapping chips) and never takes a click. Scrolled
     to the end, it goes, and the last chip shows whole. */
  :global(.panel:not(.side)) > .players:global([data-more]),
  :global(.panel.rounds) > .players:global([data-more]) {
    mask-image: linear-gradient(#000 calc(100% - 18px), transparent);
  }
  /* A 🤝 partner clue's panel keeps one height (see .partnerclue), so there it's the action part that gives up height
     first (it scrolls, ✔ Got it / ✘ Missed or the steal's row kept at its foot), down to room for that row and the main
     button: the chips stay whole, quick buttons and all, while there's room. Then they scroll, as above. The same at
     the end and in the tiebreaker (held too), down to one row of buttons: every score in sight to fix, and every
     player to pick the winner from. */
  :global(.panel:is(.partnerclue, .keepchips):not(.dual)) > .players {
    flex-shrink: 1;
  }
  /* And in a clue whose tile has a box of its own (its 🤫 cards, a wheel or dice tile's tool: .tilebox), on a window
     680px tall or more: the chips get the room first (HostPanel's .tilebox has the rest of it). */
  @media (min-height: 680px) {
    :global(.panel.tilebox:not(.dual)) > .players {
      flex-shrink: 1;
    }
  }
  /* A board game's chips (HOST-UX-SPEC 4.2): whole, never squeezed by the round's box under them, up to two rows in one
     window (four in the audience window's column); past that they scroll in their own box, a row in sight. */
  :global(.panel.rounds) > .players {
    flex-shrink: 0;
    overflow: auto;
    padding: 2px;
    margin: -2px;
    max-height: 100px;
  }
  :global(.panel.rounds.dual) > .players {
    max-height: 204px;
  }
  /* Beside the stage on a short window (under 640px tall: a laptop at 125%, a phone on its side), one row in sight, the
     rest scroll, so the turn box under them keeps its slot where a click reaches it. */
  @media (max-height: 640px) {
    :global(.panel.rounds.side) > .players {
      max-height: 46px;
      /* (A row: not the 48px Jeopardy's taller chips keep.) */
      min-height: 46px;
    }
  }
  /* A phone held upright, one window: two rows of chips (three players on a 320 to 390px phone) would leave the round's
     box under them no room at all, so there they give way first, as Jeopardy's do, down to a row in sight (the rest
     scroll): the box keeps a few rows, and the fixed bar stays on screen. */
  @media (orientation: portrait) and (max-width: 600px) {
    :global(.panel.rounds:not(.dual):not(.side)) > .players {
      flex-shrink: 1000;
      min-height: 46px;
    }
  }
  /* (A touch screen: a board game's chips' buttons 32px to tap, as every control of the round: HOST-UX-SPEC 4.2. An
     adventure's get it from its box.) */
  @media (hover: none) {
    :global(.panel.rounds) > .players button {
      min-height: 32px;
    }
  }
  /* An adventure's chips, in its box beside the pad and the map: never a scrolling box of their own (the box folds the
     ones that don't fit behind "＋N more ▾"), and no negative margin, which made the box scroll sideways by 2px. The
     padding is room for a selected chip's ring. */
  .players.inround {
    padding: 2px;
    flex-shrink: 0;
  }
  /* Each as wide as its name and score, never cut to a set column (a name too long for 14em is: see .who), and spaced a
     little closer than Jeopardy's, so three chips of the default names ("Player 1"…) sit in a row of the box's right
     half at 1280 in one window even in a wider font (CI's), as HOST-UX-SPEC 4.2 item 5 has it. The buttons keep their
     height. */
  .players.inround {
    gap: 6px;
  }
  .players.inround > .p {
    gap: 3px;
    padding-inline: 2px;
  }
  /* (A flex box: no space between the number key and the name.) */
  .players.inround .sel {
    display: inline-flex;
    align-items: center;
    padding-inline: 6px;
  }
  .players.inround .key {
    margin-right: 3px;
  }
  .players.inround .score {
    padding-inline: 6px;
  }
  /* (Never wider than the panel: a chip too wide for it, on a 320px phone, folds its mark and ✔ / ✘ under its name and
     score. Their room is kept either way, so where it folds is set for the round: no ✔ / ✘ refolds it.) */
  .p {
    display: flex;
    flex-wrap: wrap;
    max-width: 100%;
    min-width: 0;
    align-items: center;
    gap: 4px;
    border: 2px solid var(--c);
    border-radius: 8px;
    padding: 3px;
  }
  /* (A 320px window: the chip's parts a little closer, so a short name's chip stays one line. ✔ / ✘ stay as far apart.
     The same in a phone on its side's column, 300px wide at its narrowest.) */
  @media (max-width: 340px) {
    .p {
      gap: 2px;
    }
  }
  :global(.panel.side:not(.dual)) .p {
    gap: 2px;
  }
  .p.on {
    box-shadow: 0 0 0 2px var(--c);
  }
  /* Passed from their phone: faded, still clickable (a host can still pick them). */
  .p.passed {
    opacity: 0.55;
  }
  /* (Read out as words, not "black star"; a browser without alt text for it keeps the plain star.) On the name's corner,
     taking no room: the chip keeps its width as the pick goes to another player. (Not on Game over: nobody picks next,
     and a star there reads as the winner's.) */
  .p:is(.picker, .turn) .sel::after {
    content: '★';
    content: '★' / ', picks next';
    position: absolute;
    top: -9px;
    right: -7px;
    font-size: 13px;
    line-height: 1;
    color: var(--warn);
    pointer-events: none;
  }
  /* A board game's or an adventure's turn: the same ★, read out as theirs. */
  .p.turn .sel::after {
    content: '★' / ', their turn';
  }
  /* (A little narrower than the panel's buttons, as the score is: room for ✔ / ✘ at their size, so a crowded row of chips
     wraps no sooner.) */
  .sel {
    position: relative;
    font-weight: 700;
    border: none;
    padding-inline: 10px;
  }
  .sel.name {
    padding: 6px 10px;
  }
  /* A very long name ends in "…", so its row never runs past the panel. */
  .who {
    display: inline-block;
    max-width: 14em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    vertical-align: bottom;
  }
  .key {
    font-size: 12px;
    opacity: 0.7;
    margin-right: 4px;
  }
  /* The keys are in the Amount box: number keys type the points there, not pick (the key's room kept). */
  .key.gone {
    visibility: hidden;
  }
  .score {
    font-weight: 700;
    min-width: 70px;
    border: none;
    padding-inline: 8px;
  }
  /* The round's headline token beside the score (the plates' big number), bold as the score. */
  .headnum {
    font-weight: 700;
    font-size: 13px;
    white-space: nowrap;
    padding-inline: 2px;
  }
  .score-edit {
    font-weight: 700;
    /* (Its text as wide as the button's: 7px and its 1px edge, the button's 8px.) */
    padding-inline: 7px;
  }
  /* On the board and in a clue the chips are ✔ / ✘'s height with them or without (a game that doesn't take points for a
     wrong answer keeps no room for them on the board): opening a clue never makes the rows taller. And no taller than
     the chips were before ✔ / ✘ grew (thinner above and below them): a crowded 🤝 partner clue still has every chip in
     sight. */
  .players.marking > .p {
    padding-block: 1px;
    min-height: 38px;
  }
</style>
