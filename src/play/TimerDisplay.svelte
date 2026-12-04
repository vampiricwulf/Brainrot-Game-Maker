<!-- Countdown clock + TIME'S UP banner, drawn in stage coordinates. -->
<script lang="ts">
  import { clockNow } from '../lib/clocknow.svelte';
  import { clockText, timerRemaining, type TimerState } from '../lib/live';

  let {
    timer,
    middle,
  }: {
    timer: TimerState;
    /** On the board: the clock is centred on this line (the score bar's), at its right end, not in the top corner. */
    middle?: number;
  } = $props();
  // (The host's status line and go-on check read the same moment: see clockNow.)
  const now = $derived(clockNow());

  const left = $derived(timerRemaining(timer, now));
  // (Past a minute it reads m:ss, "5:00", smaller to keep in the clock's box: the box keeps its size.)
  const text = $derived(clockText(left));
  const frac = $derived(timer.total ? left / timer.total : 0);
  const done = $derived(timer.expired || left <= 0);
  const urgent = $derived(!done && left <= 5);
  /**
   * TIME'S UP's moment (its slam and fade, or reduced motion's 3 s): a window opened or reloaded later doesn't play it
   * again over the question. (Not marked yet: this window's own 0, a moment before the host's, shows it at once.)
   */
  const fresh = $derived(timer.expiredAt === undefined ? !timer.expired : now - timer.expiredAt < 3200);
  // (Its own value: a live update that replaces `timer` with the same stamp doesn't move the banner along again.)
  const expiredAt = $derived(timer.expiredAt);
</script>

<div
  class="timer"
  class:urgent
  class:done
  class:paused={timer.startedAt === null && !done}
  class:on-bar={middle !== undefined}
  style:top={middle !== undefined ? `${middle}px` : undefined}
>
  <div class="num" class:mins={text.length === 4} class:long={text.length > 4}>{text}</div>
  <div class="bar"><div class="fill" style:width="{frac * 100}%"></div></div>
</div>
{#if done && fresh}
  <!-- Shown late (a window reloaded or opened within its moment), it joins the slam and fade where they are by now. -->
  {@const age = expiredAt === undefined ? 0 : Math.max(0, Date.now() - expiredAt)}
  <div class="timesup" style:--age="{age}ms">TIME'S UP!</div>
{/if}

<style>
  .timer {
    position: absolute;
    top: 30px;
    right: 30px;
    width: 220px;
    padding: 12px 16px;
    border-radius: 18px;
    background: rgba(0, 0, 0, 0.7);
    border: 4px solid #fff;
    color: #fff;
    text-align: center;
    z-index: 45; /* over a tool or pop-up on screen (it was hidden under them), under the cover */
    font-family: var(--value-font);
  }
  .timer.on-bar {
    translate: 0 -50%;
  }
  .num {
    font-size: 90px;
    line-height: 1;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  .num.mins {
    font-size: 72px;
    line-height: 1.25;
  }
  .num.long {
    font-size: 58px;
    line-height: 1.55;
  }
  .bar {
    height: 14px;
    margin-top: 8px;
    background: rgba(255, 255, 255, 0.2);
    border-radius: 7px;
    overflow: hidden;
  }
  .fill {
    height: 100%;
    background: var(--value);
    transition: width 0.1s linear;
  }
  .urgent {
    border-color: #ff3b3b;
    animation: pulse 0.5s ease-in-out infinite alternate;
  }
  .urgent .fill {
    background: #ff3b3b;
  }
  .paused {
    opacity: 0.6;
  }
  .timesup {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-family: var(--value-font);
    font-size: 220px;
    font-weight: 900;
    color: #fff;
    -webkit-text-stroke: 10px #000;
    paint-order: stroke fill;
    text-shadow: 0 0 60px #ff0000;
    z-index: 50;
    /* Then it gets out of the way, so viewers can read the question again (the red clock at 0 stays). */
    animation:
      slam 0.5s cubic-bezier(0.3, 1.6, 0.5, 1) both,
      shake 0.4s 0.5s linear 2,
      fade-out 0.5s 2.5s forwards;
    animation-delay: calc(0s - var(--age, 0s)), calc(0.5s - var(--age, 0s)), calc(2.5s - var(--age, 0s));
    pointer-events: none;
  }
  .done {
    border-color: #ff3b3b;
  }
  @keyframes pulse {
    to {
      scale: 1.08;
    }
  }
  @keyframes slam {
    from {
      scale: 3;
      opacity: 0;
    }
  }
  @keyframes fade-out {
    to {
      opacity: 0;
    }
  }
  @keyframes shake {
    25% {
      translate: -20px 0;
    }
    75% {
      translate: 20px 0;
    }
  }
</style>
