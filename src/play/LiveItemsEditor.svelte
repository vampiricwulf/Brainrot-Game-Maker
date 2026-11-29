<!--
  The stage's own items (the pictures and text boxes the host put on it during the game) in the full slide editor: style,
  size, turn, layers, covers, the picture editor's filters and crop… Or, with `image`, just the picture editor for one
  picture. Everything done here is one undoable step (Ctrl+Z once it's closed), as the RPG's live screen editor.
-->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { modal } from '../lib/modal';
  import { app } from '../lib/app.svelte';
  import type { ImageEl, Slide } from '../lib/model';
  import { startStep } from '../lib/toolset';
  import { STAGE_EVERY } from '../lib/stageitems';
  import SlideEditor from '../editor/slide/SlideEditor.svelte';
  import ImageEditor from '../editor/slide/ImageEditor.svelte';

  let {
    key,
    id,
    image = false,
    under,
    dual = true,
    onclose,
  }: {
    /** The moment's key (or STAGE_EVERY) whose items are edited. */
    key: string;
    /** The item it opened for (the picture, with `image`). */
    id?: string;
    image?: boolean;
    /** The slide on stage, its background under the items here (only a guide: changing it here changes nothing). */
    under?: Slide;
    /** An audience window is open (else viewers see this window: the editor itself). */
    dual?: boolean;
    onclose: () => void;
  } = $props();

  const session = app.session!;
  // One step for the whole edit.
  const done = untrack(() => startStep(session, app.playGame ?? undefined));
  untrack(() => {
    session.stageItems ??= {};
    session.stageItems[key] ??= [];
  });
  // The editor's components (the picture editor, the media picker) work on the game being played while this is open,
  // and the host's own shortcuts stay off.
  app.editGame = app.playGame;
  onDestroy(() => {
    app.editGame = null;
    // (Nothing left on this moment: its list goes, as when the last item is deleted on the stage.)
    if (session.stageItems?.[key] && !session.stageItems[key].length) delete session.stageItems[key];
    done(image ? 'Edit a picture on the stage' : 'Edit the stage’s items');
  });
  const list = $derived(session.stageItems?.[key] ?? []);
  // The slide the editor changes: its items are the session's own list (Delete, its Undo and a paste replace the list
  // with a new one: that goes to the session too); its background is only the guide under them.
  const guide = { ...(untrack(() => under)?.background ?? {}) };
  const slide: Slide = {
    get background() {
      return guide;
    },
    set background(_) {},
    get elements() {
      return session.stageItems?.[key] ?? [];
    },
    set elements(v) {
      session.stageItems ??= {};
      session.stageItems[key] = v;
    },
  };
  const picture = $derived(image ? (list.find((e) => e.id === id && e.kind === 'image') as ImageEl | undefined) : undefined);

  let box = $state<HTMLElement>();
  function keyDown(e: KeyboardEvent): void {
    if (image || e.key !== 'Escape' || (e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]')) return;
    const dialogs = document.querySelectorAll('[role="dialog"]');
    if (dialogs[dialogs.length - 1] !== box) return;
    e.stopImmediatePropagation();
    onclose();
  }
</script>

<svelte:window onkeydown={keyDown} />

{#if image}
  {#if picture}<ImageEditor el={picture} {onclose} quiet={!dual} />{/if}
{:else}
  <div class="backdrop" role="presentation">
    <div class="modal" role="dialog" aria-modal="true" aria-label="Edit the stage’s items" bind:this={box} use:modal data-items-editor>
      <div class="row">
        <b class="modal-title">⚙ {key === STAGE_EVERY ? 'Items on every screen' : 'Items on the stage'}</b>
        <span class="muted small">
          {dual ? 'Viewers see changes as you make them.' : 'One window: viewers see this editor, covered items too. Open 📺 Audience to edit off stream.'}
          The slide under them is only a guide here.
        </span>
        <span class="spacer"></span>
        <button class="primary" onclick={onclose} title="Esc">Done</button>
        <button class="ghost modal-x" onclick={onclose} aria-label="Close" title="Close (Esc)">✕</button>
      </div>
      <div class="body"><SlideEditor {slide} coverable placeholder="Click to type" fill fallbackBg="var(--tile)" /></div>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 150;
    background: rgba(0, 0, 0, 0.6);
    display: grid;
    place-items: center;
    padding: 16px;
  }
  .modal {
    width: min(1400px, 100%);
    height: min(860px, 100%);
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 10px;
  }
  .body {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .small {
    font-size: 12px;
  }
</style>
