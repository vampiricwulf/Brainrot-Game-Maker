<!--
  A Question's options, each shown by place (a tile, the tiebreaker, a pop-up): ✍ Everyone answers and ⏱️ Countdown (s).
  Drawn inline (no box of their own), so they sit in the place's own row of options among its own fields (a tile's
  Value, No Pass…); `only` picks the ones drawn here, in that order. Their row's styles reach them (`.opts :global(…)`).
-->
<script module lang="ts">
  /** The tooltip of "✍ Players type their answers on their phones", where everyone plays the question (a Final, a 💰 wager tile). */
  export const PLAYERS_TYPE_TITLE =
    'With phone buzzers: once the question shows, each player in it types their answer on their phone (on a team, anyone on it) until you show the answer. Only you see them until you reveal each one. Off, or without phone buzzers: they answer out loud or on paper.';
</script>

<script lang="ts">
  import { editedGame } from '../../lib/app.svelte';
  import { clueCountdown, type QuestionParts } from '../../lib/model';

  let {
    q,
    only,
    disabled = false,
    what = 'clue',
    everyoneWords = '(in secret, on their phones)',
    everyoneOff,
    everyoneTitle = '✍ Everyone answers (in secret, on their phones). With phone buzzers: nobody buzzes; every player types an answer on their phone, only you see them, and you mark each right or wrong. Without phones it plays as usual.',
  }: {
    /** What holds the parts (a tile, the tiebreaker, a question button). */
    q: QuestionParts;
    only: readonly ('everyone' | 'countdown')[];
    disabled?: boolean;
    /** What the countdown starts with, in its tooltip ("when this clue opens"). */
    what?: string;
    /** ✍'s small words after "✍ Everyone answers", and its tooltip. */
    everyoneWords?: string;
    everyoneTitle?: string;
    /** ✍ can't be used here, and why (its tooltip): greyed and unticked, the tick it has kept as it is. */
    everyoneOff?: string;
  } = $props();
</script>

{#each only as part (part)}
  {#if part === 'everyone'}
    <label class="check" title={everyoneOff ?? everyoneTitle}
      ><input
        type="checkbox"
        disabled={disabled || !!everyoneOff}
        aria-label="✍ Everyone answers {everyoneWords}"
        bind:checked={() => !everyoneOff && !!q.everyone, (v) => (v ? (q.everyone = true) : delete q.everyone)}
      />
      ✍ Everyone answers<span class="more-words typed-words">{' '}{everyoneWords}</span></label
    >
  {:else}
    <label class="field" title="Countdown when this {what} opens. Blank = game default, 0 = no countdown.">
      ⏱️ Countdown (s)
      <!-- Whole seconds, at least 1 (blank: the game's default, 0: none). -->
      <input
        type="number"
        min="0"
        step="1"
        class="secs"
        {disabled}
        placeholder={editedGame().settings.defaultTimerSeconds ? String(editedGame().settings.defaultTimerSeconds) : 'none'}
        value={q.timerSeconds ?? ''}
        oninput={(e) => (q.timerSeconds = clueCountdown(e.currentTarget.value))}
        onchange={(e) => (e.currentTarget.value = q.timerSeconds === null || q.timerSeconds === undefined ? '' : String(q.timerSeconds))}
      />
    </label>
  {/if}
{/each}
