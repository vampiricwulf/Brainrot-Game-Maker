<!--
  The name of a token made from a tile's slide, typed before it's made. Always empty to start with: the name reaches the
  plates on stream, and a file's name must never get there by a press of Enter. Enter makes it, Esc cancels.
-->
<script lang="ts">
  import { onMount } from 'svelte';

  let { hint, onmake, oncancel }: { hint: string; onmake: (name: string) => void; oncancel: () => void } = $props();
  let name = $state('');
  let input = $state<HTMLInputElement>();
  const named = $derived(name.trim());
  onMount(() => input?.focus({ preventScroll: true }));

  function onkeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      // (Only this box: not the tile's window around it.)
      e.stopPropagation();
      oncancel();
    } else if (e.key === 'Enter' && e.target === input && !e.isComposing && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (named) onmake(named);
    }
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="token-name" data-token-name {onkeydown}>
  <label class="field">New token’s name<input bind:this={input} bind:value={name} autocomplete="off" /></label>
  <div class="row">
    <button class="small" disabled={!named} onclick={() => onmake(named)}>＋ Make token</button>
    <button class="small" onclick={oncancel}>Cancel</button>
  </div>
  <p class="muted small">{hint}</p>
</div>

<style>
  .token-name {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  p {
    margin: 0;
  }
</style>
