<!-- The tiebreaker clue: optional, played from the end screen when players are tied for first. -->
<script lang="ts" module>
  import { app } from '../lib/app.svelte';
  import { step } from '../lib/history.svelte';
  import { questionSlides, textSlide } from '../lib/model';
  import { slideHasContent } from '../lib/usage';
  import { followClueText } from '../lib/cluetext';

  /**
   * The tiebreaker on (empty, its text the theme's clue text) or off: its tick box, and its tab's menu. Off throws it
   * away at once: when it had something in it, the note at the bottom offers Undo.
   */
  export function setTiebreaker(on: boolean): void {
    const game = app.game;
    const tb = game.tiebreaker;
    if (on === !!tb) return;
    // (Something in it: a slide's words or pictures, notes, ✍ and its choices, a countdown of its own.)
    const lost =
      !on &&
      !!tb &&
      ([...questionSlides(tb), tb.answerSlide].some(slideHasContent) ||
        !!tb.hostNotes?.trim() ||
        !!tb.everyone ||
        !!tb.choices?.length ||
        (tb.timerSeconds !== undefined && tb.timerSeconds !== null));
    step(
      on ? 'Tiebreaker on' : 'Tiebreaker off',
      () => {
        const slides = { questionSlide: textSlide(), answerSlide: textSlide() };
        // (Its text takes the theme's clue text.)
        if (on) followClueText(game, [slides.questionSlide, slides.answerSlide]);
        game.tiebreaker = on ? slides : undefined;
      },
      { notify: lost },
    );
  }
</script>

<script lang="ts">
  import { tick } from 'svelte';
  import { take } from '../lib/nav.svelte';
  import { ownTextTargets, textStyleTargets } from '../lib/ops';
  import { type TextEl } from '../lib/model';
  import SlideEditor from './slide/SlideEditor.svelte';
  import SlideTabs, { slideKeyOf } from './SlideTabs.svelte';
  import PageHeader from './PageHeader.svelte';
  import QuestionQuick from './question/QuestionQuick.svelte';
  import QuestionOptions from './question/QuestionOptions.svelte';
  import ChoicesEditor from './ChoicesEditor.svelte';

  let tbSide = $state<'q' | 'a'>('q');
  // Like a board clue, it can have several question slides, shown in order before the answer.
  /** The question slide open (0: the first), kept while the Answer tab is open. */
  let qi = $state(0);
  const qslides = $derived(app.game.tiebreaker ? questionSlides(app.game.tiebreaker) : []);
  const at = $derived(Math.min(qi, Math.max(0, qslides.length - 1)));
  const qslide = $derived(qslides[at]);
  let qField = $state<HTMLTextAreaElement>();
  // An undo or redo here shows the side (and the slide) it changed.
  const handled = { seq: 0 };
  $effect(() => {
    const place = take(handled);
    if (place?.tab !== 'tiebreaker' || !place.side) return;
    tbSide = place.side;
    if (place.side === 'q') qi = place.slide ? Math.max(0, (app.game.tiebreaker?.extraSlides?.findIndex((s) => s.id === place.slide) ?? -1) + 1) : 0;
  });

  /** What tells the open slide apart, so the slide editor starts afresh on another one (the first one has no id). */
  const slideKey = $derived(slideKeyOf(tbSide === 'q' ? qslide : undefined));
  // "This round" is the tiebreaker's own slides (it starts on questions + answers, as a Final's does); "the whole game"
  // is every clue's.
  const styleTargets = (el: TextEl, scope: string) => {
    const tb = app.game.tiebreaker;
    return !tb || scope.startsWith('game') ? textStyleTargets(app.game, null, el, scope.replace('round', 'game')) : ownTextTargets(tb, el, scope);
  };
</script>

<!-- (One box for the page: the slide refits as the fields above it grow or shrink, see fitheight.) -->
<div class="tb">
  <PageHeader title="Tiebreaker clue" sub="Optional. If players are tied for first at the end, the host can play this clue to settle it." />
  {#snippet toggle()}
    <label class="check">
      <input
        type="checkbox"
        checked={!!app.game.tiebreaker}
        onchange={(e) => {
          const on = e.currentTarget.checked;
          setTiebreaker(on);
          // Ticked: the keys go to its question, ready to type (the checkbox's page has gone).
          if (on) void tick().then(() => qField?.focus());
        }}
      /> Include a tiebreaker clue
    </label>
  {/snippet}
  {#if !app.game.tiebreaker}
    <!-- Off: what it is, with the switch that turns it on. -->
    <div class="empty">
      <span class="ic" aria-hidden="true">❓</span>
      <p><b>No tiebreaker in this game.</b></p>
      <p class="muted">
        When two or more players tie for first after the last round, the host can play one more clue (or roll off) to pick the winner. Without one here, the
        host can still roll off on the end screen.
      </p>
      {@render toggle()}
    </div>
  {:else}
    {@render toggle()}
    {@const tb = app.game.tiebreaker}
    <!-- Its options: ✍ the tied players type their answer on their phones (with multiple choice), and its ⏱️ Countdown. -->
    <div class="opts">
      <QuestionOptions
        q={tb}
        only={['everyone', 'countdown']}
        what="tiebreaker"
        everyoneWords="(the tied players type their answer on their phones)"
        everyoneTitle="✍ Everyone answers: the tied players type their answer on their phones (only you see them) instead of buzzing; ✔ crowns one, ✘ marks one wrong. Without phones it's answered out loud."
      />
    </div>
    {#if tb.everyone}
      <ChoicesEditor owner={tb} where={() => 'the tiebreaker'} place={{ tab: 'tiebreaker' }} />
    {/if}
    <!-- Quick text: the main text of each slide, so a plain tiebreaker never needs the canvas. -->
    <QuestionQuick kind="tb" {qslide} {at} count={qslides.length} qplaceholder="Type the tiebreaker question…" answer={tb.answerSlide} notes={tb} bind:qField />
    <SlideTabs
      holder={tb}
      bind:side={tbSide}
      bind:qi
      what="the tiebreaker"
      place={(sd, slide) => ({ tab: 'tiebreaker', side: sd, slide })}
      onadded={() => void tick().then(() => qField?.focus())}
    />
    {#key slideKey}
      <SlideEditor
        coverable
        slide={tbSide === 'q' ? qslide : tb.answerSlide}
        styletargets={styleTargets}
        stylescope="round-qa"
        quickfield={tbSide}
        placeholder={tbSide === 'q' ? 'Click to type the tiebreaker question' : 'Click to type the tiebreaker answer'}
        badge={tbSide === 'a' ? 'ANSWER' : undefined}
        tabbed
        fitheight
      />
    {/key}
  {/if}
</div>

<style>
  /* The header and fields stay at the readable width of a page of settings; the slide under them fills the screen, as
     a slides round's does, never smaller than it is at that width (see FinalEditor). */
  .tb > :global(.page-header) {
    max-width: var(--page-width);
  }
  .tb {
    --fit-floor: var(--page-slide-width);
  }
  .opts {
    display: flex;
    gap: 12px;
    align-items: flex-end;
    flex-wrap: wrap;
    max-width: var(--page-width);
  }
  .opts :global(.check) {
    min-height: 31px;
  }
  .opts :global(input[type='number']) {
    width: 9ch;
  }
  .opts :global(.more-words) {
    font-size: 12px;
    opacity: 0.75;
  }
  .empty {
    max-width: 640px;
    margin-top: 8px;
    padding: 24px;
    border: 2px dashed var(--border);
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    text-align: center;
  }
  .empty p {
    margin: 0;
  }
  .empty .ic {
    font-size: 32px;
  }
</style>
