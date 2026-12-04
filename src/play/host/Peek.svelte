<!--
  🫣 Peek (peeks.svelte.ts; not peek.svelte.ts, which a case-blind disk would take for this file): in one window, shows here what the panel keeps masked, the words always the same. Held (the
  pointer down on it, or Space / Enter held once Tabbed to) or a toggle where the host types or clicks behind it. On, it's pressed, the
  status line's ⚠ Viewers see this chip lights, and a small ⚠ Viewers see this beside it says so where that chip is
  covered (👥 Players and ⚙ Buttons… lie over the whole panel). Gone (its box closed), it's off.
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { countPeek, peekAfter, type PeekEvent, type PeekMode } from './peeks.svelte';

  let {
    mode,
    on = $bindable(false),
    title,
    what,
    class: cls = '',
  }: {
    mode: PeekMode;
    /** Whether it's on: what it uncovers shows while it is. */
    on?: boolean;
    title: string;
    /** Its name for screen readers, when "🫣 Peek" alone wouldn't say what it uncovers. */
    what?: string;
    class?: string;
  } = $props();

  countPeek(() => on);
  onDestroy(() => {
    if (on) on = false;
  });
  const set = (ev: PeekEvent) => (on = peekAfter(mode, on, ev));
  const hold = $derived(mode === 'hold');
  /**
   * Held, and given the keys by a press of the pointer (a browser focuses a pressed button and leaves it there): Space
   * and Enter go on doing their jobs in Play, never holding it, so a later Space (a video's pause) or Enter (the box's
   * job) doesn't show what it covers. Reached with Tab, they hold it. Cleared when it loses the keys.
   */
  let byPointer = false;
  /**
   * Held, pressed: the pointer is captured, so the button moving from under it (its ⚠ Viewers see this coming beside
   * it, the words it uncovers widening what's before it) doesn't let go of it; letting go of the button does.
   */
  function press(e: PointerEvent & { currentTarget: HTMLButtonElement }): void {
    byPointer = true;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // (No such pointer, as in a synthetic event: it holds as it did.)
    }
    set('down');
  }
  /**
   * A toggle, clicked: it takes the keys, as Chrome gives them, so the box around it can turn it off when the keys
   * leave (⚙ Buttons…' answer row), in Firefox and Safari on a Mac too, which don't focus a clicked button.
   */
  function toggle(e: MouseEvent & { currentTarget: HTMLButtonElement }): void {
    e.currentTarget.focus();
    set('click');
  }
</script>

<span class="peekwrap {cls}">
  <button
    type="button"
    class="ghost tiny peek"
    class:on
    aria-pressed={on}
    aria-label={what}
    {title}
    data-peek={mode}
    onpointerdown={hold ? press : undefined}
    onpointerup={hold ? () => set('up') : undefined}
    onpointerleave={hold ? () => set('leave') : undefined}
    onpointercancel={hold ? () => set('cancel') : undefined}
    onblur={hold ? () => ((byPointer = false), set('blur')) : undefined}
    onkeydown={hold ? (e) => !byPointer && (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), set('keydown')) : undefined}
    onkeyup={hold ? () => set('keyup') : undefined}
    onclick={hold ? undefined : toggle}>🫣 Peek</button
  >{#if on}<span class="warn" data-peek-warn>⚠ Viewers see this</span>{/if}
</span>

<style>
  .peekwrap {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .peek.on {
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 20%, transparent);
  }
  .warn {
    font-size: 12px;
    font-weight: 600;
    color: var(--warn);
    white-space: nowrap;
  }
</style>
