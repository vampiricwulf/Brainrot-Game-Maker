<!--
  📋 Question ▾: 📋 Copy question and 📋 Paste question, the whole question of a tile, a Final or the tiebreaker. In the
  open slide's group (SlideGroup), and alone on an ⬚ Empty tile, which has no slides to show (a paste brings it back).
-->
<script lang="ts">
  import { dropMenu } from '../lib/menustate.svelte';

  let {
    oncopy,
    onpaste,
    copied,
  }: {
    oncopy: () => void;
    onpaste: () => void;
    /** A question (or a whole clue) is copied. */
    copied: boolean;
  } = $props();
</script>

<button
  class="ghost small"
  onclick={(e) =>
    dropMenu(e, [
      {
        label: '📋 Copy question',
        hint: 'Its slides, answer, notes, choices and 🤫 cards, to paste in a tile’s, a Final’s or the tiebreaker’s editor, here or in another game',
        onclick: oncopy,
      },
      {
        label: '📋 Paste question',
        disabled: !copied,
        hint: copied
          ? 'In place of this one: its slides, answer, notes, choices and 🤫 cards. The countdown and the ✍ tick here stay (Undo brings this one back)'
          : 'Copy a question first (📋 Copy question, or 📋 Copy clue in a tile’s menu)',
        onclick: onpaste,
      },
    ])}
  aria-haspopup="menu"
  title="Copy the whole question, or paste a copied one in place of this">📋 Question ▾</button
>

<style>
  /* (One of the slide's group's buttons: SlideGroup's look.) */
  button {
    flex: none;
    border-radius: 6px;
    line-height: 1.25;
  }
</style>
