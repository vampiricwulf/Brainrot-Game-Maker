<!--
  The desktop app's audience and scores windows have no frame (nothing but the stage on stream): their own ✕ Close and a
  strip along the top to drag the window by, only while the mouse moves over the window (src/lib/hoverreveal.ts). The
  edges resize it as usual. Never a tooltip or a focus: nothing stays on screen once the mouse is still or away, and keys
  keep going to the host.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import { hoverReveal } from '../lib/hoverreveal';
  import { toggleFullscreen } from '../lib/platform';

  let { what }: { what: string } = $props();

  let shown = $state(false);

  onMount(() => {
    const reveal = hoverReveal((v) => (shown = v));
    const onmove = (e: MouseEvent) => reveal.move(e.screenX, e.screenY);
    const onleave = () => reveal.leave();
    window.addEventListener('mousemove', onmove);
    document.documentElement.addEventListener('mouseleave', onleave);
    return () => {
      window.removeEventListener('mousemove', onmove);
      document.documentElement.removeEventListener('mouseleave', onleave);
      reveal.dispose();
    };
  });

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
    <div class="strip" role="presentation" onmousedown={drag} ondblclick={(e) => e.stopPropagation()}></div>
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
    background: linear-gradient(rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0));
    cursor: move;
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
