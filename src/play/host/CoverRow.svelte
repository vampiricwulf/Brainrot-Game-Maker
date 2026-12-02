<!--
  The covered items on stage now (the slide's, and those the host put on the stage), by what their cover says (1, 2,
  3… or their label: what viewers see, never what's under it): one press uncovers one, or covers it again; ✨ Uncover all
  (Q uncovers the next one, in this order).
  The same as a click on one on the stage, as undoable steps. One 🏅 Ranked when uncovered opens 🏅 Rank on it.
-->
<script lang="ts">
  import type { Game, Session } from '../../lib/model';
  import { coverablesNow, isCovered, itemsOnStage, slideOnStage, stageMoment } from '../../lib/stageitems';
  import { clickWord } from '../../lib/touch.svelte';
  import { coverAll, coverLabelNow, uncover, uncoverAll } from './stageops';

  let { game, session }: { game: Game; session: Session } = $props();

  const slide = $derived(slideOnStage(session, game));
  const items = $derived(itemsOnStage(session, stageMoment(session, game)));
  const all = $derived(coverablesNow(slide, items));
  const left = $derived(all.filter((e) => isCovered(e, session.uncovered)).length);
  /** Its card's words, numbered among what it's on (the slide's, or the stage's own items). */
  const label = (id: string): string => coverLabelNow(slide, items, id) ?? '?';
</script>

{#if all.length}
  <div class="covers" role="group" aria-label="Covered items" data-cover-row>
    <span class="nm">🙈 Covered</span>
    {#each all as el (el.id)}
      {@const shut = isCovered(el, session.uncovered)}
      <!-- (Named by what pressing it does: its number alone says neither that, nor whether it's covered now.) -->
      <button
        class="small"
        class:open={!shut}
        data-cover={el.id}
        aria-label={shut ? `Uncover ${label(el.id)}` : `Cover ${label(el.id)} again`}
        title={shut ? `Uncover it (or ${clickWord()} it on the stage; Q uncovers the next one, in order)` : 'Cover it again'}
        onclick={() => uncover(session, el.id, shut, label(el.id), !!el.cover?.ranked)}>{shut ? '' : '👁 '}{label(el.id)}</button
      >
    {/each}
    {#if left}
      <button class="small" onclick={() => uncoverAll(session, slide, items)}>✨ Uncover all</button>
    {:else}
      <button class="small ghost" onclick={() => coverAll(session, slide, items)}>🙈 Cover them all again</button>
    {/if}
  </div>
{/if}

<style>
  .covers {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding: 6px 8px;
    background: var(--panel-2);
    border-radius: 8px;
  }
  .nm {
    font-weight: 600;
    margin-right: 4px;
  }
  .small {
    padding: 2px 10px;
  }
  .open {
    opacity: 0.65;
  }
  /* A touch screen: big enough for a finger. */
  @media (hover: none) {
    .small {
      min-height: 32px;
      min-width: 32px;
    }
  }
</style>
