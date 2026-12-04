<!--
  🔔 Test the buzzers: a practice race (no points, nothing in the 📜 Log), its results under it. Before the game on ▶ Play's
  📱 card; during it in the 📱 chip's pop-up, on the board with no clue open and no tool up (phones.svelte.ts
  practiceMoment: a tile opening ends it).
-->
<script lang="ts">
  import { practiceLine } from '../lib/buzz';
  import type { PracticeRow } from '../lib/buzz';

  let {
    practice,
    rows,
    can,
    onstart,
    onstop,
  }: {
    /** The race now, or its results ('done'), or none yet. */
    practice: { armId: number; stage: 'ready' | 'armed' | 'done' } | null;
    rows: readonly PracticeRow[];
    /** It can run now (the room up, a phone in a seat, the moment for it). */
    can: boolean;
    onstart: () => void;
    /** ■ Done: the phones go back; the results stay. */
    onstop: () => void;
  } = $props();
</script>

<div class="buzz-test" data-buzz-test>
  <div class="row">
    {#if practice && practice.stage !== 'done'}
      <span class="small" role="status">{practice.stage === 'armed' ? '🔔 Buzzers open: buzz now!' : 'Get ready… (the phones light up in a moment)'}</span>
      <button class="small" onclick={onstop}>■ Done</button>
    {:else}
      <button
        class="small"
        onclick={onstart}
        disabled={!can}
        title={can
          ? 'A practice buzz: the phones light up BUZZ! after a moment (a buzz before that is too early), and you see who buzzed, how fast, and whose phone never did. No points, nothing in the log.'
          : 'Once a phone has joined'}>{practice ? '🔔 Test again' : '🔔 Test the buzzers'}</button
      >
      {#if !practice}<span class="muted small">A practice buzz: no points, nothing in the log</span>{/if}
    {/if}
  </div>
  {#if practice}
    <ol class="small buzz-test-rows" aria-label="Buzzer test">
      {#each rows as r (r.id)}
        <li class:warn={r.silent} class:muted={r.noPhone}>{practiceLine(r)}</li>
      {/each}
    </ol>
  {/if}
</div>

<style>
  .buzz-test-rows {
    list-style: none;
    margin: 4px 0 0;
    padding: 0;
  }
  .warn {
    color: var(--warn);
  }
</style>
