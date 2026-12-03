<!--
  🎁 What a right answer also gives (question rewards): a row's (under its value on the Round page), a category's (under
  its header there) or a tile's (beside its Value in the clue strip). Counters each player has their own of, added to,
  and items given, to every player judged right, with the points or instead of them (Value 0). A tile goes by its
  category's, else its row's, unless it has its own, or none.
-->
<script lang="ts">
  import { modal } from '../lib/modal';
  import type { Action } from '../lib/model';
  import ActionListEditor from './rpg/ActionListEditor.svelte';

  let {
    title,
    actions,
    note,
    inherited,
    onchange,
    onclose,
  }: {
    /** "Row 3 · $600 also gives", "Memes also gives" (a category's), "Memes $400 also gives". */
    title: string;
    /** A line on whose tiles give it (a category's: over their rows'). */
    note?: string;
    /** The list. A tile's: undefined is as the row's, null (or []) none. */
    actions: Action[] | null | undefined;
    /** A tile's: what it gives as its row's (or category's), in words ('' for nothing), and whose it is. */
    inherited?: { from: string; words: string };
    onchange: (list: Action[] | null | undefined) => void;
    onclose: () => void;
  } = $props();

  /** A tile's choice: as the row's, its own, or none. (Its own with nothing in it yet reads as its own until closed.) */
  let mode = $state<'row' | 'own' | 'none'>(
    // svelte-ignore state_referenced_locally
    !inherited ? 'own' : actions === undefined ? 'row' : actions?.length ? 'own' : 'none',
  );

  function pick(m: 'row' | 'own' | 'none'): void {
    mode = m;
    onchange(m === 'row' ? undefined : m === 'none' ? null : (actions ?? []));
  }
</script>

<div class="modal-backdrop reward-backdrop" role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="modal reward" role="dialog" aria-modal="true" aria-labelledby="reward-heading" use:modal={{ esc: onclose }} data-reward-dialog>
    <div class="modal-head">
      <h2 class="modal-title" id="reward-heading">🎁 {title}</h2>
      <button type="button" class="ghost modal-x" onclick={onclose} aria-label="Close" title="Close (Esc)">✕</button>
    </div>
    <p class="hint">
      Each player you mark right gets it, with the points (set the value to 0 to give it instead of points). Undo and ⇄ Switch take it back with them; a wrong
      answer never costs any.
    </p>
    {#if note}<p class="hint" data-reward-note>{note}</p>{/if}
    {#if inherited}
      <div class="modes" role="radiogroup" aria-label="What this tile gives">
        <label class="check"
          ><input type="radio" name="reward-mode" checked={mode === 'row'} onchange={() => pick('row')} data-autofocus={mode === 'row' || undefined} />
          As {inherited.from}{inherited.words ? ` (${inherited.words})` : ' (nothing)'}</label
        >
        <label class="check"
          ><input type="radio" name="reward-mode" checked={mode === 'own'} onchange={() => pick('own')} data-autofocus={mode === 'own' || undefined} /> Its own…</label
        >
        <label class="check"
          ><input type="radio" name="reward-mode" checked={mode === 'none'} onchange={() => pick('none')} data-autofocus={mode === 'none' || undefined} />
          None (ignore {inherited.from})</label
        >
      </div>
    {/if}
    {#if mode === 'own'}
      <ActionListEditor bind:actions={() => actions ?? [], (v) => onchange(v?.length ? v : inherited ? [] : undefined)} reward addLabel="＋ Counter or item" />
    {/if}
    <div class="modal-foot">
      <button class="primary" onclick={onclose}>Done</button>
    </div>
  </div>
</div>

<style>
  .reward-backdrop {
    z-index: calc(var(--z-modal) + 10);
  }
  .reward {
    width: min(560px, calc(100vw - 32px));
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .modes {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
</style>
