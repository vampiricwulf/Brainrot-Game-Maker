<!-- A slides round: slides shown one after another (an introduction, the rules, a break), nothing to answer. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { app } from '../lib/app.svelte';
  import { take } from '../lib/nav.svelte';
  import { textStyleTargets } from '../lib/ops';
  import { questionSlides, roundName, setSlideText, slideText, type SlideElement, type SlidesRound, type TextEl } from '../lib/model';
  import { followClueText } from '../lib/cluetext';
  import SlideEditor from './slide/SlideEditor.svelte';
  import SlideTabs, { slideKeyOf } from './SlideTabs.svelte';
  import RoundRulesFields from './RoundRulesFields.svelte';
  import PrizeAdd from './PrizeAdd.svelte';

  let { round }: { round: SlidesRound } = $props();
  // (SlideTabs' Answer side never opens here.)
  let side = $state<'q' | 'a'>('q');
  let qi = $state(0);
  const slides = $derived(questionSlides(round));
  const at = $derived(Math.min(qi, Math.max(0, slides.length - 1)));
  const slide = $derived(slides[at]);
  let qField = $state<HTMLTextAreaElement>();

  // An undo or redo here shows the slide it changed.
  const handled = { seq: 0 };
  $effect(() => {
    const place = take(handled);
    if (place?.tab !== 'round' || place.round !== untrack(() => round.id) || place.part?.kind !== 'slides') return;
    const id = place.part.slide;
    qi = id ? Math.max(0, (untrack(() => round.extraSlides)?.findIndex((s) => s.id === id) ?? -1) + 1) : 0;
  });

  // "This round" is this round's own slides; "the game" the game's questions and every slides round's slides.
  const styleTargets = (el: TextEl, scope: string) => textStyleTargets(app.game, null, el, scope, null, scope.startsWith('game') ? undefined : round);
</script>

<!-- (One box for the page under the header: the slide refits as the fields above it grow or shrink, see fitheight.) -->
<div>
  <div class="grid">
    <label class="field">
      Round name
      <!-- (Left empty, it plays under the name its tab shows.) -->
      <input bind:value={round.name} placeholder={roundName(round, app.game.rounds.indexOf(round))} maxlength="40" data-round-name />
    </label>
    <label class="field grow">
      Host notes (off stream, except in a single window)
      <textarea rows="1" data-field="round-notes" value={round.hostNotes ?? ''} oninput={(e) => (round.hostNotes = e.currentTarget.value)}></textarea>
    </label>
    <!-- (On the fields' line, so the slide under them keeps its room.) -->
    <RoundRulesFields {round} />
  </div>
  <SlideTabs
    holder={round}
    bind:side
    bind:qi
    what={`round “${roundName(round, app.game.rounds.indexOf(round))}”`}
    plain
    place={(_, slide) => ({ tab: 'round', round: round.id, part: { kind: 'slides', slide } })}
    onadded={() => void tick().then(() => qField?.focus())}
  />
  <!-- Quick text: the slide's main text, so a plain slide never needs the canvas. Under the slide tabs, with the slide it
     edits. -->
  <label class="field quick">
    {slides.length > 1 ? `Text (slide ${at + 1} of ${slides.length})` : 'Text'}
    <textarea
      bind:this={qField}
      rows="2"
      data-field="q"
      placeholder="Type what the slide says…"
      value={slideText(slide)}
      oninput={(e) => setSlideText(slide, e.currentTarget.value) && followClueText(app.game, [slide])}></textarea>
  </label>
  {#key `${round.id}-${slideKeyOf(slide)}`}
    <!-- (Its pictures and words can be 💠 Prizes, handed out in play as a tile's: docs/HOST-UX-SPEC.md 2.4.) -->
    <SlideEditor
      {slide}
      coverable
      gives
      tools={prizeTools}
      styletargets={styleTargets}
      styleslides
      quickfield="q"
      placeholder="Click to type on the slide"
      tabbed
      fitheight
    />
  {/key}
</div>
<!-- (💠 Tokens ▾: a token's picture onto the slide, already set to give it.) -->
{#snippet prizeTools(add: (el: SlideElement) => void)}<PrizeAdd {slide} {add} />{/snippet}

<style>
  /* The fields stay at the readable width of a page of settings; the slide under them fills the screen, as a board does. */
  .grid,
  .quick {
    max-width: var(--page-width);
  }
  .grid {
    display: flex;
    gap: 12px;
    margin: 0 0 8px;
    flex-wrap: wrap;
    align-items: end;
  }
  .grid input {
    width: 280px;
  }
  .grow {
    flex: 1;
    min-width: 240px;
  }
  /* ⚖ This round's rules, folded, stays on the fields' line however long its gist (cut short, in full in its tooltip),
     so the slide under them keeps its room; opened, it takes a line of its own. */
  .grid :global(.round-rules:not([open])) {
    max-width: 340px;
    min-width: 0;
  }
  .grid :global(.round-rules:not([open]) summary) {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* (A gap between it and the slide's 🅣 Text / 🖼️ Picture row, which otherwise sits on its border.) */
  .quick {
    margin-bottom: 8px;
  }
  .quick textarea {
    resize: none;
    field-sizing: content;
    min-height: calc(2lh + 14px);
    max-height: calc(6lh + 14px);
  }
  .grow textarea {
    resize: none;
    field-sizing: content;
    max-height: calc(4lh + 14px);
  }
</style>
