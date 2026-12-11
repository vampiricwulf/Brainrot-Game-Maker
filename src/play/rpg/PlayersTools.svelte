<!--
  The top of 👥 Players, above the players' rows (each with their tokens and stats under it): 🏦 The game, one line with
  the game's and opponents' tokens (host/GameTokens.svelte: a 🏦 Pot, The Boss: HP; right-click one for 👁 Show on the
  plates), and Convert,
  score to or from any token the players hold, for the players picked here (the ones selected in the host panel to
  begin with). Every change is one undoable step. In one window (the panel's on stream) a 🔒 token is "🔒 Token 2" with
  its value •••, as on a player's card, and its steps say "a token changed". A 🔒 token's 🔒 is a button, as on a card:
  it asks under the line to reveal it to viewers (masked in one window), 👁 Reveal or Not yet.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { toast } from '../../lib/app.svelte';
  import { textOn } from '../../lib/colors';
  import type { Game, Session } from '../../lib/model';
  import { gameFields } from '../../lib/toolset';
  import { heldTokens, liveGame, maskedTokenLabel } from '../../lib/tokens';
  import { panelViewer } from '../../lib/visibility';
  import { convertNow } from './hostops';
  import GameTokens from '../host/GameTokens.svelte';

  let {
    game,
    session,
    selected,
    hide = false,
  }: {
    game: Game;
    session: Session;
    /** The players selected in the host panel: Convert starts with them. */
    selected: string[];
    /** One window: what's here is on stream (host-only values as •••). */
    hide?: boolean;
  } = $props();

  const viewer = $derived(panelViewer(hide));
  /** The tokens and stats as the show has them (made up during it, shown or hidden on the plates). */
  const live = $derived(liveGame(game, session));
  const counters = $derived(gameFields(live));
  /** What Convert offers: every token the players hold. */
  const currencies = $derived(heldTokens(game, session));
  /**
   * A token's name here: in one window a 🔒 one is "🔒 Token 2" (numbered as on the players' cards), its name kept off
   * stream as its value is.
   */
  const label = (f: (typeof counters)[number], name = f.name) => maskedTokenLabel(live, f, viewer, name);

  /** Who Convert converts for: the selected players to begin with, then as clicked here. */
  let picks = $state<string[]>(untrack(() => [...selected]));
  const here = $derived(picks.filter((id) => session.players.some((p) => p.id === id)));
  let amt = $state<number | null>(null);
  let currency = $state('');
  const cf = $derived(currencies.find((f) => f.id === currency) ?? currencies[0]);
  const cfName = $derived(cf ? label(cf) : '');
  const why = $derived(!here.length ? 'Pick who first (their names here)' : !amt ? 'Type how much first' : '');

  function convert(toCurrency: boolean): void {
    if (!cf || !amt || !here.length) return;
    const said = convertNow(game, session, here, cf, amt, toCurrency, viewer);
    if (said) toast(said, 4000);
    amt = null;
  }
</script>

{#if counters.length || currencies.length}
  <div class="pt" data-players-tools>
    <GameTokens {game} {session} {hide} />
    {#if currencies.length}
      <div class="row conv" role="group" aria-label="Convert score">
        <span class="lead">Convert</span>
        <input class="num" type="number" min="0" placeholder="Amt" bind:value={amt} aria-label="Amount to convert" />
        {#if currencies.length > 1}
          <!-- Shows the one the buttons use (the first, until another is picked). -->
          <select class="tiny" value={cf?.id} onchange={(e) => (currency = e.currentTarget.value)} aria-label="Token to convert">
            {#each currencies as c (c.id)}<option value={c.id}>{label(c)}</option>{/each}
          </select>
        {/if}
        <button class="tiny" disabled={!!why} onclick={() => convert(true)} title={why || `Take it off their score, add it to their ${cfName}`}
          >Score → {cfName}</button
        >
        <button class="tiny" disabled={!!why} onclick={() => convert(false)} title={why || `Take it off their ${cfName}, add it to their score`}
          >{cfName} → Score</button
        >
        <span class="for muted">for</span>
        {#each session.players as pl (pl.id)}
          {@const on = here.includes(pl.id)}
          <button
            class="tiny who"
            style:border-color={pl.color}
            style:background={on ? pl.color : undefined}
            style:color={on ? textOn(pl.color) : undefined}
            aria-pressed={on}
            title={on ? `${pl.name} is converted for (click to leave them out)` : `Convert for ${pl.name} too`}
            onclick={() => (picks = on ? picks.filter((x) => x !== pl.id) : [...here, pl.id])}>{pl.name}</button
          >
        {/each}
      </div>
    {/if}
  </div>
{/if}

<style>
  /* (🏦 The game and Convert share a line when there's room.) */
  .pt {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 18px;
    margin-bottom: 6px;
    font-size: 12px;
  }
  .row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 6px;
  }
  .lead {
    font-weight: 700;
  }
  .num {
    width: 64px;
    padding: 1px 4px;
  }
  .tiny {
    font-size: 12px;
    padding: 1px 6px;
  }
  .who {
    border-width: 2px;
  }
</style>
