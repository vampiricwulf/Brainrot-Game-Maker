<!--
  Someone asking to join from their phone. In the room (▶ Play's 📱 card, the 📱 chip's pop-up): "📱 Dee wants to join
  [✔ Add as a new player] [Give them Ann’s seat (lost)] [✕ No]", one "Give them …" for each seat they could take
  (`seats`: a 📵 lost one's, or one no phone has; the third on under ▾). The ▶ Play bar by Start game ▶ has the short line
  (`line`: "✔ Add" / "✕ No", kept to one line, a long name ends in "…").
-->
<script module lang="ts">
  import { remote } from '../lib/remote.svelte';

  /** The phones asking to join now: a name typed, not answered yet. */
  export const joinAsks = () => remote.phones.filter((p) => !p.seatId && p.pendingName && p.connected && !remote.answered.includes(p.conn));
</script>

<script lang="ts">
  import type { PhoneInfo } from '../lib/buzzproto';
  import { oneShot } from '../lib/oneshot';
  import type { GiveSeat } from './phonewords';

  let {
    phone,
    full = false,
    down = false,
    line = false,
    onadd,
    onreject,
    seats = [],
    ongive,
  }: {
    phone: PhoneInfo;
    /** The game has its most players (⚖ Rules). */
    full?: boolean;
    /** The room is out of reach: nothing said would get there. */
    down?: boolean;
    line?: boolean;
    onadd: (conn: string, name: string) => void;
    onreject: (conn: string) => void;
    /** The seats they could be given instead (not in the `line`): a 📵 lost one's first. */
    seats?: readonly GiveSeat[];
    /** Give this phone that seat (a lost phone holding it is let go first). */
    ongive?: (conn: string, seatId: string) => void;
  } = $props();
  const downTitle = 'The buzzer room isn’t reachable right now';
  const give = $derived(line || !ongive ? [] : seats);
  const giveLabel = (s: GiveSeat) => `Give them ${s.name}’s seat${s.lost ? ' (lost)' : ''}`;
  const giveTitle = (s: GiveSeat) =>
    down
      ? downTitle
      : s.lost
        ? `${s.name}’s phone dropped out: this phone takes their seat (score and all), and the lost one can’t take it back`
        : `No phone has ${s.name}’s seat yet: this phone takes it (score and all), no new player`;
</script>

<!-- (A double-click counts once: the next one asking takes this line's place under the pointer.) -->
<span class="join-ask" class:line>
  <span class="who" title={line ? `${phone.pendingName} wants to join` : undefined}>📱 <b dir="auto">{phone.pendingName}</b> wants to join</span>
  <button
    class="good small"
    use:oneShot
    disabled={full || down}
    title={down ? downTitle : full ? 'The game is full (⚖ Rules › Most players)' : 'Add them as a new player'}
    onclick={() => onadd(phone.conn, phone.pendingName ?? '')}>{line ? '✔ Add' : '✔ Add as a new player'}</button
  >
  {#snippet giveButton(s: GiveSeat)}
    <button class="small give" use:oneShot disabled={down} title={giveTitle(s)} data-give-seat={s.id} onclick={() => ongive?.(phone.conn, s.id)}
      >{giveLabel(s)}</button
    >
  {/snippet}
  {#each give.slice(0, 2) as s (s.id)}{@render giveButton(s)}{/each}
  {#if give.length > 2}
    <!-- (Rare: three seats or more to give. The rest under one ▾.) -->
    <details class="more">
      <summary class="small" aria-label="More seats to give them ({give.length - 2})" title="More seats to give them">▾</summary>
      <span class="more-seats"
        >{#each give.slice(2) as s (s.id)}{@render giveButton(s)}{/each}</span
      >
    </details>
  {/if}
  <button
    class="small"
    use:oneShot
    onclick={() => onreject(phone.conn)}
    disabled={down}
    aria-label="Turn {phone.pendingName} away"
    title={down ? downTitle : 'Turn them away'}>✕ No</button
  >
</span>

<style>
  .join-ask {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    min-width: 0;
    max-width: 100%;
  }
  .join-ask.line {
    flex-wrap: nowrap;
  }
  .line .who {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  button {
    flex: none;
  }
  .more {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .more > summary {
    cursor: pointer;
    list-style: none;
    padding: 2px 8px;
    border-radius: 6px;
    border: 1px solid var(--control-border);
  }
  .more > summary::-webkit-details-marker {
    display: none;
  }
  .more-seats {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 6px;
  }
</style>
