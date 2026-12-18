<!--
  Renders a Slide in 1920×1080 logical coordinates (place inside a Stage).
  mode 'edit': static, no autoplay (the slide editor draws its own interaction layer on top).
  mode 'play': entrance animations run and media registers with the host's playback controls.
-->
<script lang="ts">
  import type { FitResult } from '../autofit';
  import { imageFallback, cssUrl, embedName, linkHost } from '../links';
  import { mediaUrls } from '../media.svelte';
  import type { MediaRole } from '../mediactl.svelte';
  import type { Reveals, Slide, SlideElement } from '../model';
  import TextBox from './TextBox.svelte';
  import ShapeView from './ShapeView.svelte';
  import MediaPlayer from './MediaPlayer.svelte';
  import MissingMedia from './MissingMedia.svelte';
  import YouTubeEmbed from './YouTubeEmbed.svelte';
  import PlayerEmbed from './PlayerEmbed.svelte';
  import { coverLabel, isCovered } from '../stageitems';

  let {
    slide,
    mode = 'play',
    role = 'single',
    fallbackBg = 'var(--tile)',
    placeholder,
    onfit,
    card = false,
    givesLabel,
    reveals,
    onuncover,
    stage = false,
  }: {
    slide: Slide;
    mode?: 'edit' | 'play';
    role?: MediaRole;
    fallbackBg?: string;
    /** Edit mode: shown in the slide's main text box while it's empty ("Click to type the question"). */
    placeholder?: string;
    /** Edit mode: told each text element's fitted font size. */
    onfit?: (id: string, r: FitResult) => void;
    /** A 🤫 card's (the card editors'): a YouTube video's Sound only isn't used there, as phones show the video. */
    card?: boolean;
    /** Edit mode: what an item gives in play, worn as a badge ("💠 Mario"). Never in play, in either window. */
    givesLabel?: (el: SlideElement) => string | undefined;
    /** Play: what the host showed (Session.reveals, hidden.ts): covered items not shown show as their cover to viewers. */
    reveals?: Reveals;
    /** Play, the host's window: a click on a covered item uncovers it (and does nothing else). */
    onuncover?: (id: string) => void;
    /** The host's items on the stage: their media's rows say so ("Stage video"). */
    stage?: boolean;
  } = $props();

  /** Seen only by the host (the editor, or the host's copy of the stage), never by viewers. */
  const hostSees = $derived(mode === 'edit' || role === 'mirror');
  // Secret objects and hotspots are the host's alone: viewers (and OBS) never get them drawn at all.
  // (A covered item hidden outright is the same to viewers until it's uncovered.)
  const hiddenFromViewers = (el: SlideElement) =>
    el.secret || (el.kind === 'shape' && el.hotspot) || (mode === 'play' && el.cover?.look === 'hidden' && isCovered(el, reveals));
  const sorted = $derived([...slide.elements].filter((e) => hostSees || !hiddenFromViewers(e)).sort((a, b) => a.zIndex - b.zIndex));
  const mainText = $derived(slide.elements.find((e) => e.kind === 'text')?.id);
  const bgImage = $derived(slide.background.image ? mediaUrls[slide.background.image] : undefined);
  const hostView = $derived(hostSees);
  /** Nothing of the slide's own behind its text: white text there takes the theme's stage text color. */
  const onTile = $derived(fallbackBg === 'var(--tile)' && !slide.background.color && !slide.background.gradient && !slide.background.image);

  function label(el: SlideElement): string {
    if (el.kind === 'embed') return embedName(el.embedKind, el.url);
    if (el.kind === 'video' || el.kind === 'audio')
      return stage ? (el.kind === 'video' ? 'Stage video' : 'Stage sound') : `${el.kind === 'video' ? 'Video' : 'Audio'}`;
    return el.kind;
  }

  // Pictures that wouldn't load (keyed by address): online ones (a Drive picture tries its thumbnail first), and
  // stored files the browser can't show (damaged, or not really pictures: one kept from before they were checked).
  let broken = $state<Record<string, boolean>>({});
  function imgError(e: Event, src: string): void {
    const img = e.currentTarget as HTMLImageElement;
    const next = imageFallback(src);
    if (next && img.src !== next) img.src = next;
    else broken[src] = true;
  }

  /** An item that shows without playing (a blur can cover it: a player under a blur would still be heard). */
  const stillItem = (el: SlideElement) =>
    el.kind === 'text' || el.kind === 'image' || el.kind === 'shape' || (el.kind === 'embed' && el.embedKind === 'remoteImage');

  /** An item coming out from under its cover (only then: a slide coming up shows its uncovered items as they are). */
  function uncoverIn(_: Element): { duration: number; css: (t: number) => string } {
    return { duration: 450, css: (t) => `opacity: ${t}; transform: perspective(900px) rotateY(${(1 - t) * 90}deg) scale(${0.85 + 0.15 * t})` };
  }
</script>

{#snippet item(el: SlideElement, typed: boolean, entrance: SlideElement['entrance'])}
  {#if el.kind === 'text'}
    <TextBox
      {el}
      {onTile}
      edit={mode === 'edit'}
      placeholder={el.id === mainText ? placeholder : undefined}
      onfit={mode === 'edit' && onfit ? (r) => onfit(el.id, r) : undefined}
      typewriter={typed ? entrance : undefined}
    />
  {:else if el.kind === 'image'}
    {@const src = mediaUrls[el.editedMedia ?? el.media] ?? mediaUrls[el.media]}
    {#if src && broken[src]}
      <!-- Viewers (and OBS) see an empty spot; only the host is told why. -->
      {#if hostView}<div class="missing">
          <span>{src.startsWith('blob:') ? "Couldn't show this picture (a damaged file?)" : `Couldn't load the picture from ${linkHost(src)}`}</span>
        </div>{/if}
    {:else if src}
      <img {src} alt="" style:object-fit={el.fit} style:border-radius="{el.radius ?? 0}px" draggable="false" onerror={(e) => imgError(e, src)} />
    {:else}
      <!-- A file missing from this computer: only the host is told (viewers see an empty spot). -->
      {#if hostView}<div class="missing"><span>Missing image</span></div>{/if}
    {/if}
  {:else if el.kind === 'shape'}
    <ShapeView {el} />
  {:else if el.kind === 'video' || el.kind === 'audio'}
    {@const src = mediaUrls[el.media]}
    {#if src || mode === 'edit'}
      <MediaPlayer {el} {src} {mode} {role} {stage} label={label(el)} />
    {:else}
      {#if hostView}<div class="missing"><span>Missing {el.kind}</span></div>{/if}
      <MissingMedia id={el.id} kind={el.kind} {role} {stage} label={label(el)} />
    {/if}
  {:else if el.kind === 'embed'}
    {#if el.embedKind === 'youtube'}
      <YouTubeEmbed {el} {mode} {role} {card} label={label(el)} />
    {:else if el.embedKind === 'drive' || el.embedKind === 'streamable'}
      <PlayerEmbed {el} {mode} {role} label={label(el)} />
    {:else if el.embedKind === 'remoteImage'}
      <img src={el.url} alt="" style:object-fit={el.fit ?? 'contain'} style:border-radius="{el.radius ?? 0}px" draggable="false" />
    {:else}
      <MediaPlayer {el} src={el.url} {mode} {role} {stage} label={label(el)} />
    {/if}
  {/if}
{/snippet}

<div
  class="slide"
  style:background-color={slide.background.color ?? (slide.background.gradient ? undefined : fallbackBg)}
  style:background-image={[bgImage ? cssUrl(bgImage) : '', slide.background.gradient ?? ''].filter(Boolean).join(', ') || undefined}
  style:background-size={slide.background.fit ?? 'cover'}
>
  <!-- The typewriter entrance: a text box types its own letters; any other item wipes in from the left. -->
  {#each sorted as el (el.id)}
    {@const entrance = mode === 'play' ? el.entrance : undefined}
    {@const typed = entrance?.type === 'typewriter' && el.kind === 'text'}
    {@const anim = typed ? undefined : entrance}
    {@const covered = mode === 'play' && isCovered(el, reveals)}
    {@const prize = mode === 'edit' ? givesLabel?.(el) : undefined}
    <div
      class="el {anim ? `anim anim-${anim.type}` : ''}"
      class:secret={el.secret}
      class:hotspot={el.kind === 'shape' && el.hotspot}
      data-el={el.id}
      style:left="{el.x}px"
      style:top="{el.y}px"
      style:width="{el.w}px"
      style:height="{el.h}px"
      style:transform="rotate({el.rotation}deg)"
      style:opacity={el.opacity}
      style:z-index={el.zIndex}
      style:animation-delay={anim ? `${anim.delay}s` : undefined}
      style:animation-duration={anim ? `${anim.duration}s` : undefined}
    >
      {#if !el.cover}
        {@render item(el, typed, entrance)}
        {#if prize}<div class="badges"><span class="gives-badge">{prize}</span></div>{/if}
      {:else if covered && !hostView}
        <!-- Viewers (one window: the host too) see its cover, never what's under it (a card isn't the item at all). -->
        <!-- (Only what's still can be blurred: a video, a sound or an online player would play under it, so it's a card.) -->
        {#if el.cover.look === 'blur' && stillItem(el)}
          <div class="under blurred" aria-hidden="true">{@render item(el, typed, entrance)}</div>
        {:else}
          <div class="cover-card" style:--cover={el.cover.color} aria-hidden="true">
            <span>{coverLabel(el, slide.elements)}</span>
          </div>
        {/if}
        {#if onuncover}<button
            class="uncover-hit"
            data-uncover={el.id}
            title="Show to viewers"
            aria-label="Show {coverLabel(el, slide.elements)} to viewers"
            onclick={(e) => (e.stopPropagation(), onuncover(el.id))}
          ></button>{/if}
      {:else}
        <div class="under" class:covered in:uncoverIn>{@render item(el, typed, entrance)}</div>
        {#if covered || mode === 'edit'}
          <div class="badges">
            <span class="cover-badge">🙈 {coverLabel(el, slide.elements)}</span>
            {#if prize}<span class="gives-badge">{prize}</span>{/if}
          </div>
        {/if}
        {#if covered}
          {#if onuncover}<button
              class="uncover-hit"
              data-uncover={el.id}
              title="Show to viewers"
              aria-label="Show {coverLabel(el, slide.elements)} to viewers"
              onclick={(e) => (e.stopPropagation(), onuncover(el.id))}
            ></button>{/if}
        {/if}
      {/if}
    </div>
  {/each}
</div>

<style>
  .slide {
    position: absolute;
    inset: 0;
    background-position: center;
    background-repeat: no-repeat;
    overflow: hidden;
  }
  .el {
    position: absolute;
    box-sizing: border-box;
  }
  /* Host only (viewers never get these): faded, with a dashed outline. */
  .el.secret {
    opacity: 0.45 !important;
    outline: 3px dashed rgba(255, 255, 255, 0.8);
    outline-offset: 2px;
  }
  /* A covered item: what's under it fills its box (and comes out with a turn when it's uncovered). */
  .under {
    width: 100%;
    height: 100%;
  }
  /* The host's copy (two windows) and the editor: faded and dashed, with its cover's label. */
  .under.covered {
    opacity: 0.45;
    outline: 3px dashed rgba(255, 255, 255, 0.85);
    outline-offset: 2px;
  }
  .under.blurred {
    filter: blur(48px) saturate(0.6);
    overflow: hidden;
  }
  .cover-card {
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    display: grid;
    place-items: center;
    container-type: size;
    background: var(--cover, var(--tile));
    border: 6px solid rgba(255, 255, 255, 0.85);
    border-radius: 18px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
    color: var(--value, #ffcc00);
    font-family: var(--value-font);
    text-align: center;
    overflow: hidden;
  }
  .cover-card > span {
    font-size: min(55cqh, 32cqw);
    line-height: 1;
    padding: 0 4%;
    overflow-wrap: anywhere;
    text-shadow: 0.06em 0.06em 0 #000;
  }
  .badges {
    position: absolute;
    left: 8px;
    top: 8px;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    pointer-events: none;
  }
  .cover-badge,
  .gives-badge {
    padding: 4px 12px;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.75);
    color: #fff;
    font:
      600 28px/1.2 system-ui,
      sans-serif;
  }
  /* (Over the item, seen through in every state: the app's buttons light up under the pointer, this one never does.) */
  .el > .uncover-hit,
  .el > .uncover-hit:hover:not(:disabled) {
    position: absolute;
    inset: 0;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
    cursor: pointer;
  }
  .el > .uncover-hit:focus-visible {
    outline: 4px solid #ffcc00;
    outline-offset: 2px;
  }
  .el.hotspot {
    outline: 3px dashed #ffcc00;
    background: rgba(255, 204, 0, 0.12);
  }
  img {
    width: 100%;
    height: 100%;
    display: block;
  }
  .missing {
    width: 100%;
    height: 100%;
    display: grid;
    place-items: center;
    /* (Smaller in a small box, rather than spilling onto the slide.) */
    box-sizing: border-box;
    overflow: hidden;
    container-type: size;
    padding: 4px;
    text-align: center;
    line-height: 1.1;
    overflow-wrap: anywhere;
    font-size: 36px;
    color: #fff;
    background: repeating-linear-gradient(45deg, #333, #333 20px, #444 20px, #444 40px);
  }
  .missing > span {
    font-size: min(36px, 14cqw, 30cqh);
  }

  /* Entrance animations (spec §5.3) */
  .anim {
    animation-fill-mode: both;
    animation-timing-function: cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .anim-fade {
    animation-name: fade;
  }
  .anim-pop {
    animation-name: pop;
    animation-timing-function: cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  .anim-slide-left {
    animation-name: slide-left;
  }
  .anim-slide-right {
    animation-name: slide-right;
  }
  .anim-slide-up {
    animation-name: slide-up;
  }
  .anim-slide-down {
    animation-name: slide-down;
  }
  .anim-typewriter {
    animation-name: typewriter;
    animation-timing-function: steps(24, end);
  }
  .anim-shake {
    animation-name: shake;
    animation-timing-function: linear;
  }
  .anim-spin {
    animation-name: spin;
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
  @keyframes pop {
    from {
      scale: 0;
      opacity: 0;
    }
  }
  @keyframes slide-left {
    from {
      translate: -2200px 0;
    }
  }
  @keyframes slide-right {
    from {
      translate: 2200px 0;
    }
  }
  @keyframes slide-up {
    from {
      translate: 0 1300px;
    }
  }
  @keyframes slide-down {
    from {
      translate: 0 -1300px;
    }
  }
  @keyframes typewriter {
    from {
      clip-path: inset(0 100% 0 0);
    }
    to {
      clip-path: inset(0 0 0 0);
    }
  }
  @keyframes shake {
    0%,
    100% {
      translate: 0 0;
    }
    10%,
    30%,
    50%,
    70%,
    90% {
      translate: -24px 0;
    }
    20%,
    40%,
    60%,
    80% {
      translate: 24px 0;
    }
  }
  @keyframes spin {
    from {
      rotate: -360deg;
      scale: 0;
    }
  }
</style>
