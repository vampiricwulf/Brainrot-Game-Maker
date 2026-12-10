<script lang="ts">
  // A chart's own button: shows it alone, as large as the window; there, goes back to all the charts.
  let { title, focused, expand }: { title: string; focused: boolean; expand: () => void } = $props();
</script>

<button
  class="expand"
  class:focused
  onclick={expand}
  aria-label={focused ? 'Back to all the charts' : `Expand ${title}`}
  title={focused ? 'Back to all the charts (Esc)' : 'Show this chart alone, as large as the window'}
  data-test="expand"
>
  <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
    <path d={focused ? 'M14 6.5H9.5V2M9.5 6.5 14 2M2 9.5h4.5V14M6.5 9.5 2 14' : 'M9.5 2H14v4.5M14 2 9 7M6.5 14H2V9.5M2 14l5-5'} />
  </svg>{#if focused}<span>All charts</span>{/if}
</button>

<style>
  .expand {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 6px;
    font-size: 12px;
    color: var(--muted);
    background: none;
    border-color: transparent;
    flex: none;
  }
  .expand:hover,
  .expand.focused {
    color: var(--text);
    border-color: var(--hue, var(--accent));
  }
  .expand.focused {
    padding: 3px 9px;
  }
  path {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
