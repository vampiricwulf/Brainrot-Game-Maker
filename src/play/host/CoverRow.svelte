<!--
  🙈 Hidden here: what's hidden on stage now, or was (the slide's covered items, the hidden objects of the RPG screens
  viewers follow but the one on the RPG box's Objects here line, whose objects have their own 👁 there, those the host
  put on the stage), by what viewers see of it (a card's 1, 2, 3… or its label, never
  what's under it; an object's name, or in one window its “🙈 Hidden object 1”): one press shows one, another hides it
  again; ✨ Show all (Q shows the next one, in this order). The same as a click on one on the stage, or an object's
  card's button, as undoable steps. One 🏅 Ranked when uncovered opens 🏅 Rank on it.
-->
<script lang="ts">
  import type { Game, Session } from '../../lib/model';
  import { hiddenNow, type Hideable } from '../../lib/hidden';
  import { itemsOnStage, slideOnStage, stageMoment } from '../../lib/stageitems';
  import { clickWord } from '../../lib/touch.svelte';
  import { hereLabel, hereRow, hideAllAgain, showAll, showHere } from './stageops';
  import { onObjectsLine } from '../rpg/hostops';

  let { game, session, dual = true }: { game: Game; session: Session; dual?: boolean } = $props();

  const slide = $derived(slideOnStage(session, game));
  const items = $derived(itemsOnStage(session, stageMoment(session, game)));
  // (An adventure's objects on its box's Objects here line have their own 👁 there: HOST-UX-SPEC 4.2. Those of another
  // party's screen in split view stay here.)
  const line = $derived(onObjectsLine(game, session));
  /** What this row lists (and its ✨ Show all and 🙈 Hide them all again act on): all but the Objects here line's. */
  const keep = (h: Hideable) => !line(h);
  const all = $derived(hereRow(game, session, slide, items).filter(keep));
  const left = $derived(all.filter((h) => hiddenNow(session, h)).length);
</script>

{#if all.length}
  <div class="here-group" role="group" aria-label="Hidden here" data-cover-row>
    <span class="nm">🙈 Hidden here</span>
    {#each all as h (h.kind === 'object' ? `o:${h.el.id}` : h.kind === 'item' ? h.el.id : '')}
      {@const shut = hiddenNow(session, h)}
      {@const label = hereLabel(game, session, slide, items, h, !dual)}
      <!-- (Named by what pressing it does: its number alone says neither that, nor whether it's hidden now.) -->
      <button
        class="small"
        class:open={!shut}
        data-cover={h.kind === 'item' ? h.el.id : undefined}
        data-hidden-object={h.kind === 'object' ? h.el.id : undefined}
        aria-label={shut ? `Show ${label} to viewers` : `Hide ${label} again`}
        title={shut
          ? `Show it to viewers (${h.kind === 'item' ? `or ${clickWord()} it on the stage; ` : ''}Q shows the next one, in order)`
          : 'Hide it from viewers again'}
        onclick={() => showHere(game, session, slide, items, h, shut)}>{shut ? '' : '👁 '}{label}</button
      >
    {/each}
    {#if left}
      <button class="small" onclick={() => showAll(game, session, slide, items, keep)}>✨ Show all</button>
    {:else}
      <button class="small ghost" onclick={() => hideAllAgain(game, session, slide, items, keep)}>🙈 Hide them all again</button>
    {/if}
  </div>
{/if}

<style>
  .open {
    opacity: 0.65;
  }
</style>
