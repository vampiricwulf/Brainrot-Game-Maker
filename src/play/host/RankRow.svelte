<!--
  🏅 Rank: the Amount row's place while it's open (Shift+Q, 🏅 Rank in the tools row, or a ranked cover uncovered). Its
  heading is what viewers can read (a cover's label, the clue's name, the round's), never what's under a cover. The
  players' chips: pressing their numbers (or clicking them) places them best first, again takes them out; = ties the last
  one placed with the one before; anyone left unplaced sat out (no place, no points). ✔ Give points (Enter) gives them
  all as one step; ✕ Cancel (Esc) gives nothing. The host panel's .row.award wraps it, so it is the Amount row's height.
-->
<script lang="ts">
  import { formatPoints, type Game, type Session } from '../../lib/model';
  import { medal, ordinal } from '../../lib/rank';
  import { touchScreen } from '../../lib/touch.svelte';
  import { rankPreview, type RankNow } from './rankops';

  let {
    game,
    session,
    rank,
    sym,
    onpick,
    ontie,
    ongive,
    oncancel,
  }: {
    game: Game;
    session: Session;
    rank: RankNow;
    sym: string;
    onpick: (id: string) => void;
    ontie: () => void;
    ongive: () => void;
    oncancel: () => void;
  } = $props();

  const results = $derived(rankPreview(game, rank.round, rank.order));
  /** Placed first, best first; then the rest, in seat order (unplaced: they sit this one out). */
  const chips = $derived([
    ...rank.order.flatMap((r) => session.players.filter((p) => p.id === r.id)),
    ...session.players.filter((p) => !rank.order.some((r) => r.id === p.id)),
  ]);
  const placedAll = $derived(rank.order.length === session.players.length);
</script>

<span class="nm" title="🏅 Rank {rank.heading}">🏅 <span class="head" dir="auto">{rank.heading}</span></span>
<span class="chips" role="group" aria-label="Placed best first">
  {#each chips as p (p.id)}
    {@const r = results.find((x) => x.id === p.id)}
    {@const k = session.players.findIndex((x) => x.id === p.id) + 1}
    {@const place = r ? medal(r.place) || ordinal(r.place) : ''}
    <button
      class="small chip"
      class:placed={!!r}
      style:--c={p.color}
      data-rank-player={p.id}
      data-rank-place={r?.place ?? 'out'}
      aria-pressed={!!r}
      aria-label={r ? `${p.name}: ${ordinal(r.place)}${r.points ? `, ${formatPoints(r.points, sym)}` : ''} (again: take them out)` : `Place ${p.name} next`}
      title={r ? 'Placed: again takes them out' : `Place them next${!touchScreen.on && k <= 9 ? ` (${k})` : ''}; left unplaced, they sit this one out`}
      onclick={() => onpick(p.id)}
      >{#if r}<b>{place}</b>{' '}{/if}<span class="who" dir="auto">{p.name}</span>{#if r?.points}{' '}+{formatPoints(
          r.points,
          sym,
        )}{/if}{#if !r && !touchScreen.on && k <= 9}<kbd aria-hidden="true">{k}</kbd>{/if}</button
    >
  {/each}
</span>
{#if rank.order.length && !placedAll}<span class="muted small out">rest: sat out</span>{/if}
<button
  class="small ghost"
  disabled={rank.order.length < 2}
  onclick={ontie}
  title="The last one placed ties with the one before: they share the place (=)"
  aria-pressed={!!rank.order.at(-1)?.tie}>= Tie</button
>
<span class="spacer"></span>
<button class="good" disabled={!rank.order.length} onclick={ongive} title="Give the placement points, as one step (Ctrl+Z takes it back)"
  >✔ Give points <kbd aria-hidden="true">⏎</kbd></button
>
<button class="ghost" onclick={oncancel} title="Close it, nothing given (Esc)">✕ Cancel</button>

<style>
  .nm {
    font-weight: 600;
    white-space: nowrap;
    max-width: 14em;
    overflow: hidden;
    text-overflow: ellipsis;
    flex: 0 1 auto;
    min-width: 3em;
  }
  /* (Many players: the chips scroll sideways, no scrollbar to change the row's height; Tab to one brings it into sight.) */
  .chips {
    display: flex;
    gap: 4px;
    min-width: 0;
    flex: 0 1 auto;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .chips::-webkit-scrollbar {
    display: none;
  }
  .chip {
    border-left: 4px solid var(--c);
    white-space: nowrap;
    opacity: 0.7;
    flex: 0 0 auto;
  }
  .chip.placed {
    opacity: 1;
  }
  .chip kbd {
    margin-left: 4px;
  }
  .out {
    white-space: nowrap;
  }
  .spacer {
    flex: 1;
  }
  button {
    white-space: nowrap;
  }
</style>
