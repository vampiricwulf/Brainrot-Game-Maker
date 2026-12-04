<!--
  The buzzer room's needs-attention line (▶ Play's 📱 card and the 📱 chip's pop-up): who needs the host, in the 👥
  rows' own words ("Bob 📵 lost 0:40 · Cy ⛔ kicked 1:10", then "📱 waiting: Dee, Eve"), or "Everyone’s in". Each name is
  a button to their row in 👥 Players (`onpick`), and keeps data-player-id, so a right-click gives the host's player
  menu. Names and phone states are public (the rows show them on stream in one window too).
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import type { Session } from '../lib/model';
  import { remote } from '../lib/remote.svelte';
  import { phoneAwaySince } from './host/phoneaway.svelte';
  import { roomAttention } from './phonewords';

  let {
    session,
    teams = false,
    notBack = [],
    onpick,
  }: {
    session: Session;
    teams?: boolean;
    /** A room started again: the players (teams) whose phone isn't in it yet, by id. */
    notBack?: readonly string[];
    /** A name clicked: their row in 👥 Players. */
    onpick: (id: string) => void;
  } = $props();

  let now = $state(Date.now());
  onMount(() => {
    // (Every second: "lost 0:12" counts up.)
    const t = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(t);
  });
  const a = $derived(
    roomAttention(session.players, remote.phones, {
      online: remote.status === 'online',
      now,
      kicked: remote.kicked,
      awaySince: phoneAwaySince,
      locked: !!session.remote?.locked,
      notBack,
      teams,
    }),
  );
</script>

<div class="attention small" data-room-attention role="status">
  {#if a.down}
    <span class="muted">📱 out of reach</span>
  {:else if a.allIn}
    <span class="good">Everyone’s in</span>
  {:else}
    {#if a.problems.length}
      <span class="line"
        >{#each a.problems as x, i (`${x.id}:${x.name}`)}{#if i}<span class="muted" aria-hidden="true">{' · '}</span>{/if}<button
            class="link"
            data-attention={x.id}
            data-player-id={x.id}
            title="Their row in 👥 Players"
            onclick={() => onpick(x.id)}>{x.name}</button
          >{' '}<span class="warn">{x.word}</span>{/each}</span
      >
    {/if}
    {#if a.waiting.length}
      <span class="line muted"
        >📱 waiting:{' '}{#each a.waiting as x, i (x.id)}{#if i},{' '}{/if}<button
            class="link"
            data-attention={x.id}
            data-player-id={x.id}
            title="Their row in 👥 Players"
            onclick={() => onpick(x.id)}>{x.name}</button
          >{/each}{#if a.more}{' '}+{a.more} more{/if}</span
      >
    {/if}
  {/if}
</div>

<style>
  .attention {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .small {
    font-size: 12px;
  }
  .good {
    color: var(--good);
  }
  .warn {
    color: var(--warn);
    white-space: nowrap;
  }
  .link {
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    font-weight: 600;
    text-decoration: underline dotted;
    cursor: pointer;
  }
</style>
