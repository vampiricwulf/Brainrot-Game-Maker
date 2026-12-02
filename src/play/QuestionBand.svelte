<!--
  The question above the answer (📺 On stream › Show the question above the answer): the question's words in a band
  across the top of a 1920×1080 stage, cut short to fit two lines' room. The stage draws it over a clue's or the Final's
  answer slide (AudienceView), and the clue editor's ▶ Preview of the answer draws it the same way (SlideEditor), the
  slide smaller under it by stagefit's QUESTION_BAND.
-->
<script lang="ts">
  import { fade } from 'svelte/transition';
  import { autofit } from '../lib/autofit';
  import { QUESTION_BAND } from './stagefit';

  let {
    text,
    top = 20,
    right = 24,
    fit = '',
  }: {
    /** The question's words (questionText: none hidden from viewers). */
    text: string;
    /** Its top edge on the stage (under a badge's band when one is up). */
    top?: number;
    /** Room kept at its right (the countdown's corner, when the countdown is up). */
    right?: number;
    /** What else changes the room its words have (the countdown coming and going), so they fit again. */
    fit?: string;
  } = $props();
</script>

<div class="recap" data-question-recap style:top="{top}px" style:right="{right}px" style:height="{QUESTION_BAND - 36}px" in:fade={{ duration: 300 }}>
  <span class="words" dir="auto" use:autofit={{ size: 52, min: 24, enabled: true, text: `${text}|${fit}` }}><span>{text}</span></span>
</div>

<style>
  /* The question above the answer: a band across the top, the slide drawn smaller under it. */
  .recap {
    position: absolute;
    left: 24px;
    z-index: 15;
    box-sizing: border-box;
    padding: 8px 24px;
    border-radius: 18px;
    background: rgba(0, 0, 0, 0.7);
    color: #fff;
    font-family: var(--board-font);
    font-weight: 700;
    pointer-events: none;
    display: grid;
  }
  .recap .words {
    display: grid;
    align-items: center;
    text-align: center;
    line-height: 1.15;
    overflow: hidden;
    white-space: pre-line;
  }
</style>
