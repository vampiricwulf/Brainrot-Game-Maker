<!--
  The desktop app's audience and scores windows have no frame (nothing but the stage on stream): their own ✕ Close and a
  strip along the top to drag the window by, only while the mouse moves over the window (`shown`: AudienceApp's one
  src/lib/hoverreveal.ts timer, which shows the cursor and the host-left notice too). The edges resize it as usual.
  Never a tooltip or a focus: nothing stays on screen once the mouse is still or away, and keys keep going to the host.
  `note` (the host window closed): its words in the strip.
-->
<script lang="ts">
  import { fade } from 'svelte/transition';
  import { toggleFullscreen } from '../lib/platform';

  let { what, shown, note = '' }: { what: string; shown: boolean; note?: string } = $props();

  async function thisWindow() {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    return getCurrentWindow();
  }

  /** Drag the window by the strip; a double-click there toggles full-screen, as anywhere else in the window. */
  function drag(e: MouseEvent): void {
    if (e.button !== 0) return;
    // (No focus or text selection either.)
    e.preventDefault();
    if (e.detail === 2) {
      void toggleFullscreen();
      return;
    }
    thisWindow()
      .then((w) => w.startDragging())
      .catch((err) => console.warn('Could not drag the window', err));
  }

  function close(): void {
    thisWindow()
      .then((w) => w.close())
      .catch((err) => console.warn('Could not close the window', err));
  }
</script>

{#if shown}
  <!-- (The window's own double-click toggles full-screen: the strip's is handled above, once.) -->
  <div class="controls" data-window-controls transition:fade={{ duration: 120 }}>
    <div class="strip" role="presentation" onmousedown={drag} ondblclick={(e) => e.stopPropagation()}>
      {#if note}<span class="note" data-window-note>{note}</span>{/if}
    </div>
    <button
      type="button"
      class="close"
      tabindex="-1"
      aria-label={`Close ${what}`}
      onmousedown={(e) => e.preventDefault()}
      ondblclick={(e) => e.stopPropagation()}
      onclick={close}>✕</button
    >
  </div>
{/if}

<style>
  .controls {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    height: 32px;
    z-index: 1000;
    display: flex;
  }
  .strip {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0));
    cursor: move;
  }
  /* (The strip still drags the window under its words.) */
  .note {
    pointer-events: none;
    max-width: calc(100% - 16px);
    padding: 3px 10px;
    border-radius: 6px;
    background: rgba(229, 72, 77, 0.9);
    color: #fff;
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .close {
    width: 46px;
    height: 32px;
    border: 0;
    border-radius: 0;
    padding: 0;
    background: rgba(0, 0, 0, 0.6);
    color: #fff;
    font-size: 15px;
    line-height: 32px;
    cursor: pointer;
  }
  .close:hover {
    background: #e81123;
  }
</style>
