<!-- A fixed 1920×1080 logical canvas, scaled and letterboxed to fit its container (its scale in `--stage-scale`, for what
     must keep a size in screen pixels, such as the board's focus ring). -->
<script lang="ts">
  import { setContext, type Snippet } from 'svelte';
  import { SLIDE_H, SLIDE_W } from './model';

  /**
   * `hostOnly`: a copy no viewer sees (the host's mirror of the audience window, an editor preview): it follows the
   * computer's reduced-motion setting like the rest of the host's screen. Others follow "Reduce motion on stream".
   */
  let { children, background = '#000', hostOnly = false }: { children: Snippet; background?: string; hostOnly?: boolean } = $props();
  let w = $state(0);
  let h = $state(0);
  const scale = $derived(Math.min(w / SLIDE_W, h / SLIDE_H) || 0);
  // Children (e.g. the slide editor's drag handles) convert screen pixels to stage pixels with this.
  setContext('stage', {
    get scale() {
      return scale;
    },
  });
</script>

<div class="frame" bind:clientWidth={w} bind:clientHeight={h}>
  <div
    class="stage"
    data-stage={hostOnly ? undefined : ''}
    style:width="{SLIDE_W}px"
    style:height="{SLIDE_H}px"
    style:background
    style:transform="translate(-50%, -50%) scale({scale})"
    style:--stage-scale={scale || 1}
  >
    {@render children()}
  </div>
</div>

<style>
  .frame {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    /* The audience window sets a chroma-key color here (the theme's stage background). */
    background: var(--letterbox, #000);
    /* What viewers see follows the game's theme, not the host's display settings (a Windows contrast theme would
       repaint it in system colors, the chroma key too). Inherited: the editor's previews keep their colors as well. */
    forced-color-adjust: none;
  }
  .stage {
    position: absolute;
    left: 50%;
    top: 50%;
    transform-origin: center;
    overflow: hidden;
  }
</style>
