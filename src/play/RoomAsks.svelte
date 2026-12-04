<!--
  The buzzer room's own lines (▶ Play's 📱 card and the 📱 chip's pop-up): who's asking to join first (✔ Add as a new
  player, Give them Ann’s seat (lost) for each seat they could take, ✕ No),
  how many phones are still on the join screen, ⚠ Room full, and the room's error. The players themselves, and what can
  be done to each one's phone, are on their rows in 👥 Players.
-->
<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import type { Session } from '../lib/model';
  import { FULL_SHOWN_MS, remote, roomCanFree } from '../lib/remote.svelte';
  import { MAX_PHONES } from '../lib/buzzproto';
  import JoinAsk, { joinAsks } from './JoinAsk.svelte';
  import { giveSeats } from './phonewords';

  let {
    session,
    max,
    onadd,
    onreject,
    ongive,
    teams = false,
    after,
  }: {
    session: Session;
    /** Most players the game takes (⚖ Rules). */
    max: number;
    /** Add the person waiting on this phone as a new player. */
    onadd: (conn: string, name: string) => void;
    onreject: (conn: string) => void;
    /** Give the person waiting on this phone a seat: a 📵 lost player's, or one no phone has. */
    ongive?: (conn: string, seatId: string) => void;
    teams?: boolean;
    /** Right after the asks (the room's needs-attention line). */
    after?: Snippet;
  } = $props();

  // "Room full" shows for a while after the room last turned a phone away.
  let now = $state(Date.now());
  onMount(() => {
    const t = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(t);
  });
  const roomFull = $derived(!!remote.fullAt && now - remote.fullAt < FULL_SHOWN_MS);
  const waiting = $derived(joinAsks());
  /** The seats they could take instead (an older buzzer server can't free a seat: none). */
  const seats = $derived(waiting.length && ongive && !teams && roomCanFree() ? giveSeats(session.players, remote.phones, { now, kicked: remote.kicked }) : []);
  const full = $derived(session.players.length >= max);
  /** The room can't be reached right now: what the asks' buttons say wouldn't get to it (they're greyed out). */
  const down = $derived(remote.status !== 'online');
  /** Phones open on the join screen that haven't picked a name (teams: a team) yet. */
  const picking = $derived(remote.phones.filter((p) => !p.seatId && !p.pendingName && p.connected).length);
</script>

{#if waiting.length}
  <!-- Who's asking to join, first. (The ▶ Play bar's Show ↓ brings this into sight, with the keys on it.) -->
  <div class="asks" role="status" data-join-asks tabindex="-1" aria-label="Asking to join">
    {#each waiting as w (w.conn)}
      <div class="ask"><JoinAsk phone={w} {full} {down} {onadd} {onreject} {seats} {ongive} /></div>
    {/each}
  </div>
{/if}
{@render after?.()}
{#if picking}
  <p class="muted small note">
    {picking === 1 ? '1 more phone is' : `${picking} more phones are`} on the join screen, not {teams ? 'on a team' : 'a player'} yet.
  </p>
{/if}
{#if roomFull}
  <p class="warn small" role="status">
    {#if teams}
      ⚠ Room full: a buzzer room takes {MAX_PHONES} phones at once. Phones still on the join screen make way after a few idle seconds, but once {MAX_PHONES} people
      are on teams nobody else can join until someone leaves (⛔ on a person's row in 👥 Teams takes them off).
    {:else}
      ⚠ Room full: too many phones are connected, so some were turned away. They try again by themselves; idle ones make room for players.
    {/if}
  </p>
{/if}
{#if remote.status === 'online' && remote.error}
  <p class="warn small selectable" role="alert">⚠ {remote.error}</p>
{/if}

<style>
  .small {
    font-size: 12px;
  }
  .asks {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .ask {
    display: flex;
  }
  .warn {
    color: var(--warn);
    margin: 0;
  }
  .note {
    margin: 0;
  }
</style>
