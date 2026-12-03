<!--
  The top of 👥 Players, above the players' rows (each with their stats and items under it): 🏦 The game, one line with the
  game's and opponents' counters (a 🏦 Pot, The Boss: HP), and ⇄ Convert, score to or from a currency for the players
  picked here (the ones selected in the host panel to begin with). Every change is one undoable step. In one window (the
  panel's on stream) a 🔒 host-only counter's value is •••, as on a player's card, and its steps say "a counter changed".
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { toast } from '../../lib/app.svelte';
  import { textOn } from '../../lib/colors';
  import { GAME_OWNER, type Game, type Session } from '../../lib/model';
  import { counterName, currencyFields, gameFields, statFields, statValue } from '../../lib/toolset';
  import { maskedStatLabel, panelViewer, statSeenBy } from '../../lib/visibility';
  import { bumpStat, convertNow, counterHeading, setStatNow } from './hostops';

  let {
    game,
    session,
    selected,
    hide = false,
  }: {
    game: Game;
    session: Session;
    /** The players selected in the host panel: ⇄ Convert starts with them. */
    selected: string[];
    /** One window: what's here is on stream (host-only values as •••). */
    hide?: boolean;
  } = $props();

  const viewer = $derived(panelViewer(hide));
  const counters = $derived(gameFields(game));
  const currencies = $derived(currencyFields(game));
  /**
   * A counter's name here: in one window a 🔒 host-only one is "🔒 Counter 2" (numbered as on the players' cards), its
   * name kept off stream as its value is.
   */
  const allFields = $derived(statFields(game));
  const label = (f: (typeof counters)[number], name = f.name) => maskedStatLabel(allFields, f, viewer, name);

  function bump(f: (typeof counters)[number], d: number): void {
    const said = bumpStat(game, session, GAME_OWNER, f, d, viewer);
    if (said) toast(said);
  }

  /** Who ⇄ Convert converts for: the selected players to begin with, then as clicked here. */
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
    {#if counters.length}
      <div class="row game" role="group" aria-label="The game's counters" data-game-counters>
        <span class="lead">🏦 The game</span>
        {#each counters as f (f.id)}
          {@const seen = statSeenBy(f, viewer, GAME_OWNER)}
          {@const nm = label(f, counterName(f))}
          {@const v = statValue(game, session, GAME_OWNER, f)}
          <span class="c" data-game-counter={f.id}>
            <span class="k" title={seen ? nm : `${nm}: host only (viewers don’t see it)`}
              >{seen ? counterHeading(f) : nm}{seen && !statSeenBy(f, panelViewer(true), GAME_OWNER) ? ' 🔒' : ''}</span
            >
            {#if f.type === 'number'}
              <button class="tiny" onclick={() => bump(f, -1)} aria-label="{nm} minus 1">−</button>
              {#if seen}
                <input
                  class="sn"
                  type="number"
                  value={v}
                  aria-label={nm}
                  title={f.max === undefined ? undefined : `Up to ${f.max}`}
                  onchange={(e) => {
                    if (e.currentTarget.value.trim()) setStatNow(game, session, GAME_OWNER, f, e.currentTarget.value);
                    e.currentTarget.value = String(statValue(game, session, GAME_OWNER, f));
                  }}
                  onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                />
              {:else}
                <span class="hid" title="Host only: viewers see this window">•••</span>
              {/if}
              <button class="tiny" onclick={() => bump(f, 1)} aria-label="{nm} plus 1">＋</button>
            {:else if !seen}
              <span class="hid" title="Host only: viewers see this window">•••</span>
            {:else if f.type === 'checkbox'}
              <input type="checkbox" checked={!!v} onchange={(e) => setStatNow(game, session, GAME_OWNER, f, e.currentTarget.checked)} aria-label={nm} />
            {:else}
              <input
                class="txt"
                value={Array.isArray(v) ? v.join(', ') : String(v)}
                aria-label={nm}
                onchange={(e) =>
                  setStatNow(
                    game,
                    session,
                    GAME_OWNER,
                    f,
                    f.type === 'tags'
                      ? e.currentTarget.value
                          .split(',')
                          .map((t) => t.trim())
                          .filter(Boolean)
                      : e.currentTarget.value,
                  )}
              />
            {/if}
          </span>
        {/each}
      </div>
    {/if}
    {#if currencies.length}
      <div class="row conv" role="group" aria-label="Convert score">
        <span class="lead">⇄ Convert</span>
        <input class="num" type="number" min="0" placeholder="Amt" bind:value={amt} aria-label="Amount to convert" />
        {#if currencies.length > 1}
          <!-- Shows the one the buttons use (the first, until another is picked). -->
          <select class="tiny" value={cf?.id} onchange={(e) => (currency = e.currentTarget.value)} aria-label="Currency">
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
  /* (🏦 The game and ⇄ Convert share a line when there's room.) */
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
  .c {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 1px 6px;
    border: 1px solid var(--border);
    border-radius: 999px;
  }
  .k {
    margin-right: 2px;
  }
  .hid {
    min-width: 24px;
    text-align: center;
    opacity: 0.7;
  }
  .sn {
    width: 56px;
    padding: 1px 3px;
    appearance: textfield;
  }
  .sn::-webkit-inner-spin-button {
    display: none;
  }
  .num {
    width: 64px;
    padding: 1px 4px;
  }
  .txt {
    width: 120px;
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
