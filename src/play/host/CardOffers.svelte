<!--
  🤫 The cards actions offered (partner-clues spec §12.1, §12.2): an RPG object's, an item's, a wheel slice's, a die
  face's or a board space's 🤫 Send a card button ran. Each asks who gets its card ("Goblin: 🤫 Card for whoever set it
  off → Ann"), with 📤 Send (or the 📋 copy buttons) and Skip. Nothing goes to a phone but by that 📤 Send: the same
  sending as 🤫 Cards (its Out now, ↻ Send again, ↩ Take back). In one window this is on stream: it
  names players and counts what's on the card, never says it. With `at`, the offers made there (a landing box, a
  space's or an object's card, the tool's box), shown under it; without, the rest, at the top of the panel. At the
  landing box ('land'), after its offers, the row of a wheel's or dice's buttons kept once a slice's ↔ Move put the tool
  away (offered.svelte.ts keptRow), each set under what it came to, reading as they did in the tool's box. After the 🤫
  offers (before the kept row), the 💯 score cards waiting there (MERGES-3-SPEC §S.5): a button's card the host confirms
  or skips, its names and points public, its heading in one window the quiet words of what ran it.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { app, toast } from '../../lib/app.svelte';
  import { panelWords } from '../../lib/actions';
  import { teamsOn } from '../../lib/buzz';
  import type { Action, Game, Session } from '../../lib/model';
  import { buzzerOn } from '../../lib/remote.svelte';
  import { sentToText } from '../../lib/sentcards';
  import { liveGame } from '../../lib/tokens';
  import ActionCard from './ActionCard.svelte';
  import CardSend from './CardSend.svelte';
  import { arrived, dropOffer, dropOffersBut, keptRow, offersAt, scoresAt, showPlace } from './offered.svelte';
  import { runOutcome } from './outcomerun';

  let {
    game,
    session,
    dual = false,
    at,
    selected = [],
  }: {
    game: Game;
    session: Session;
    dual?: boolean;
    at?: string;
    /** The players the host has selected (a kept button with Who "Selected players" is for them). */
    selected?: string[];
  } = $props();

  // A round left: what its buttons offered goes (it was never sent).
  $effect(() => {
    if (at) return;
    const r = session.currentRound;
    untrack(() => dropOffersBut(r));
  });
  // This place shows its own offers while it's on screen.
  $effect(() => {
    const here = at;
    if (here) return untrack(() => showPlace(here));
  });
  const list = $derived(offersAt(session.currentRound, at));
  /** The score cards waiting here (up: their step in the log, not confirmed). */
  const scores = $derived(scoresAt(session, at));
  /** The kept row, under the landing box (this round's). */
  const kept = $derived(at === 'land' && keptRow.now?.round === session.currentRound ? keptRow.now : null);
  const teams = $derived(buzzerOn(game.settings) && teamsOn(game.settings));
  /** (A button's words, as the show has its tokens: as in the tool's box.) */
  const liveNow = $derived(liveGame(game, session));
  /** A kept button: for the player the spin was for, as in the tool's box; a 🤫 card it offers waits here. */
  function runKept(a: Action, from: string): void {
    if (!kept) return;
    toast(runOutcome({ game, session, live: app.live, selected, chosen: kept.chosen, teams, dual, at: 'land' }, a, from), 3000);
  }

  /**
   * An offer comes into view (the button pressed may be far from it). A new one has its 📤 Send (or 🪟 Show) take the
   * keys; one moving here when its place went doesn't.
   */
  function arrive(el: HTMLElement, key: number): void {
    el.scrollIntoView({ block: 'nearest' });
    if (arrived.has(key)) return;
    arrived.add(key);
    el.querySelector<HTMLElement>('button.primary:not(:disabled)')?.focus({ preventScroll: true });
  }
</script>

{#each list as o (o.key)}
  <!-- (One window: what offered it, a secret space not revealed yet as “? (secret)”, as its step says it.) -->
  {@const from = !dual && o.quiet ? o.quiet : o.from}
  <div class="offer" role="group" aria-label="Card offered: {from}" data-card-offer {@attach (el) => arrive(el, o.key)}>
    <div class="row">
      <b class="small">{from}</b>
      <span class="muted small">(only if you send it)</span>
      <span class="spacer"></span>
      <button class="ghost small" onclick={() => dropOffer(o.key)} title="Close it without sending the card (once you’ve copied it, say)">Skip</button>
    </div>
    <CardSend
      {game}
      {session}
      {dual}
      preset={o}
      onsent={(c) => {
        dropOffer(o.key);
        toast(`${c.label} sent to ${sentToText(session, c.to)}`, 3000);
      }}
    />
  </div>
{/each}
{#each scores as o (o.key)}
  <ActionCard wait={o} {game} {session} {dual} />
{/each}
{#if kept}
  {#each kept.rows as r, i (i)}
    <div class="row kept" data-kept-row>
      <span class="muted small">From {r.from}:</span>
      {#each r.actions as a (a.id)}<button class="small" onclick={() => runKept(a, r.from)}>{panelWords(liveNow, session, a, !dual, teams)}</button>{/each}
    </div>
  {/each}
{/if}

<style>
  .offer {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    border: 1px solid var(--warn);
    border-radius: 8px;
  }
  .small {
    font-size: 12px;
  }
</style>
