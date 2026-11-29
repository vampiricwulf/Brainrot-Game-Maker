<!--
  The covered items on stage now (the slide's, and those the host put on the stage), by what their cover says (1, 2,
  3… or their label: what viewers see, never what's under it): one press uncovers one, or covers it again; 👁 Uncover all.
  The same as a click on one on the stage, as undoable steps.
-->
<script lang="ts">
  import type { Game, Session } from '../../lib/model';
  import { coverablesNow, coverLabel, isCovered, itemsOnStage, slideOnStage, stageMoment } from '../../lib/stageitems';
  import { coverAll, uncover, uncoverAll } from './stageops';

  let { game, session }: { game: Game; session: Session } = $props();

  const slide = $derived(slideOnStage(session, game));
  const items = $derived(itemsOnStage(session, stageMoment(session, game)));
  const all = $derived(coverablesNow(slide, items));
  const left = $derived(all.filter((e) => isCovered(e, session.uncovered)).length);
  /** Its card's words, numbered among what it's on (the slide's, or the stage's own items). */
  const label = (id: string): string => {
    const own = slide?.elements.some((e) => e.id === id) ? slide.elements : items;
    const el = own.find((e) => e.id === id);
    return el ? coverLabel(el, own) : '?';
  };
</script>

{#if all.length}
  <div class="covers" role="group" aria-label="Covered items" data-cover-row>
    <span class="nm">🙈 Covered</span>
    {#each all as el (el.id)}
      {@const shut = isCovered(el, session.uncovered)}
      <button
        class="small"
        class:open={!shut}
        aria-pressed={!shut}
        data-cover={el.id}
        title={shut ? 'Uncover it (or click it on the stage)' : 'Cover it again'}
        onclick={() => uncover(session, el.id, shut)}>{shut ? '' : '👁 '}{label(el.id)}</button
      >
    {/each}
    {#if left}
      <button class="small" onclick={() => uncoverAll(session, slide, items)}>👁 Uncover all</button>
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
</style>
