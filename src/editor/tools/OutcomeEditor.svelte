<!--
  Edit what a wheel slice / die face means: its label, and in ▸ More its details, media and When it lands list (buttons
  the host presses, a ⏱️ countdown among them, and score cards the host confirms), in that order in play.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { app } from '../../lib/app.svelte';
  import { imgFallback, mediaUrls } from '../../lib/media.svelte';
  import { newId, type MediaKind, type Outcome } from '../../lib/model';
  import { allWorldsAsOne } from '../../lib/rpg';
  import MediaPicker from '../slide/MediaPicker.svelte';
  import { mediaDrop } from '../../lib/mediadrop';
  import ActionListEditor from '../rpg/ActionListEditor.svelte';

  let {
    outcome,
    placeholder = 'Label',
    labelkey,
    dice = false,
    respin,
    name,
    labelName,
  }: {
    outcome: Outcome;
    placeholder?: string;
    /** Which row it is, for screen readers ("slice 2"): ▸ More says whose details it opens. */
    name?: string;
    /** The label box's name for screen readers (the placeholder, unless the row names it: "Slice 2 label"). */
    labelName?: string;
    /** Keys in the label box (a wheel's Enter for the next slice). */
    labelkey?: (e: KeyboardEvent) => void;
    /** A die face or a dice total: "+ dice total × N" means something (a wheel has no roll). */
    dice?: boolean;
    /**
     * A wheel's slice: whether landing on it spins again, and switching that. On, a "↻ again" tag after its label (a
     * click turns it off); in ▸ More, its tick.
     */
    respin?: { on: boolean; toggle: () => void; note?: string };
  } = $props();
  let open = $state(false);
  let picking = $state<MediaKind | null>(null);
  const media = $derived(outcome.media ? app.game.media.find((m) => m.id === outcome.media) : undefined);
  const extras = $derived(!!(outcome.details || outcome.media || outcome.actions?.length));
  let listEl = $state<HTMLElement>();

  /** ＋ points: a +500 score card the host confirms, first in the list, the keys in its number. */
  function addPoints(): void {
    const id = newId();
    outcome.actions = [{ id, do: 'score', amount: 500, card: true }, ...(outcome.actions ?? [])];
    void tick().then(() => listEl?.querySelector<HTMLElement>(`[data-action="${id}"] input[type=number]`)?.focus());
  }
</script>

<div class="oe">
  <div class="row">
    <input class="label" bind:value={outcome.label} {placeholder} aria-label={labelName ?? placeholder} onkeydown={labelkey} />
    {#if respin?.on}
      <button
        class="ghost tiny again"
        aria-pressed="true"
        onclick={respin.toggle}
        title="Landing here spins the wheel again{respin.note ?? ''}: a click stops that">↻ again</button
      >
    {/if}
    <!-- (Every row has one: its name for screen readers says whose it is, after the words in sight.) -->
    <button class="ghost small" class:has={extras} onclick={() => (open = !open)} aria-expanded={open} title="Details, media, and what happens when it lands">
      {open ? '▾' : '▸'} More{#if name}<span class="sr-only">{` details for ${name}`}</span>{/if}{extras ? ' •' : ''}
    </button>
  </div>
  {#if open}
    <div class="more">
      {#if respin}
        <label class="check small" title={respin.note ? `It never gets used up${respin.note}` : undefined}
          ><input type="checkbox" checked={respin.on} onchange={respin.toggle} /> Spin again when it lands here</label
        >
      {/if}
      <label class="field">
        Details shown on reveal
        <textarea
          rows="2"
          value={outcome.details ?? ''}
          oninput={(e) => (outcome.details = e.currentTarget.value || undefined)}
          placeholder="e.g. Talk in an accent until your next correct answer"></textarea>
      </label>
      <div class="row">
        <span class="muted small">Media:</span>
        {#if media}
          {#if media.kind === 'image' && mediaUrls[media.id]}<img src={mediaUrls[media.id]} alt="" onerror={imgFallback} draggable="false" />{/if}
          <span class="small">{media.name}</span>
          <button class="ghost small" onclick={() => (outcome.media = undefined)} aria-label="⌫ Clear {media.name}" title="Clear it (it stays in 🖼️ Media)"
            >⌫ Clear</button
          >
        {/if}
        {#each ['image', 'video', 'audio'] as const as k}
          {@const what = k === 'image' ? 'a picture' : k === 'video' ? 'a video' : 'a sound'}
          <div class="pop">
            <button
              class="small"
              onclick={() => (picking = k)}
              use:mediaDrop={{ kind: ['image', 'video', 'audio'], onpick: (id) => (outcome.media = id) }}
              title="Add {what} (or drop one here)"
              aria-label="Add {what}">{k === 'image' ? '🖼️' : k === 'video' ? '🎞️' : '🔊'}</button
            >
            {#if picking === k}
              <MediaPicker kind={k} onpick={(id) => ((outcome.media = id), (picking = null))} onclose={() => (picking = null)} />
            {/if}
          </div>
        {/each}
      </div>
      <div class="row">
        <b class="small">When it lands</b>
        <button class="small" onclick={addPoints} title="A score card first in the list: +500, for whoever it was for, given when you confirm it"
          >＋ points</button
        >
        <span class="muted small">In this order: buttons you press, and score cards you confirm</span>
      </div>
      <div bind:this={listEl}>
        <ActionListEditor bind:actions={outcome.actions} world={allWorldsAsOne(app.game)} outcome={dice ? 'dice' : 'wheel'} />
      </div>
    </div>
  {/if}
</div>

<style>
  /* Its label row sits in the row around it (a wheel slice, a die face), and "More" goes on a line of its own under
     that row, full width, when the row wraps. */
  .oe {
    display: contents;
  }
  .oe > .row {
    flex: 1;
    min-width: 0;
  }
  /* The words get the room: about 18 letters before anything else on the row wraps. */
  .label {
    flex: 1;
    min-width: 18ch;
  }
  .again {
    color: var(--accent);
    flex: none;
  }
  .has {
    color: var(--accent);
  }
  .more {
    order: 1;
    flex-basis: 100%;
    margin: 0 0 4px;
    padding: 8px;
    border-left: 2px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .pop {
    position: relative;
  }
  img {
    height: 26px;
    border-radius: 3px;
  }
</style>
