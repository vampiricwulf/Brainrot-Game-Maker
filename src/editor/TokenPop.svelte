<!--
  The 💠 New token box (TokenBox) as a small window dropped from where it was asked for: a thing's 💠 Make this a token…
  on an RPG screen, a list's ＋ New token…, a board space's ＋ Token on this space…, 💠 Tokens & stats' ＋ New token….
  The keys are its own while it's open (the slide editor under it takes none); Esc or Cancel puts it away, the keys back
  where they were.
-->
<script lang="ts">
  import { anchored } from '../lib/anchored';
  import { editedGame } from '../lib/app.svelte';
  import { modal } from '../lib/modal';
  import type { StatField } from '../lib/model';
  import type { TokenDraft } from '../lib/newtoken';
  import TokenBox from '../lib/TokenBox.svelte';
  import { panelViewer } from '../lib/visibility';

  let {
    draft,
    anchor,
    oneWindow = false,
    onmake,
    oncancel,
  }: {
    /** How the box opens (newtoken.ts tokenDraft). */
    draft: TokenDraft;
    /** What it drops from (left out: the element it's placed in). */
    anchor?: HTMLElement | null;
    /** In a show in one window (✎ Edit screen, on stream): no 🔒 tick, and a 🔒 token's name answers "Pick another name". */
    oneWindow?: boolean;
    onmake: (draft: TokenDraft, had?: StatField) => void;
    oncancel: () => void;
  } = $props();
</script>

<div class="token-pop" role="dialog" aria-modal="true" aria-label="New token" use:modal use:anchored={{ anchor }} data-token-pop>
  <TokenBox {draft} game={editedGame()} viewer={panelViewer(oneWindow)} {oneWindow} {onmake} {oncancel} />
</div>

<style>
  .token-pop {
    width: 280px;
    max-height: 70vh;
    overflow: auto;
    padding: 10px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--panel);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
    text-align: left;
  }
</style>
