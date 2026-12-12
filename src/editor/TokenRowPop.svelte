<!--
  ✎ This token… (docs/HOST-UX-SPEC.md 2.5): a token's row from 💠 Tokens & stats (TokenRow: its look, its name, who sees
  it, On the plates, One of a kind) in a small window dropped from where the host is, beside a pile's token, a prize's or
  a button's. 💠 Open in Tokens & stats goes to the rest (price, ▶ Spend, limits). Esc or Done puts it away; each change
  in it is a step of the editor's history, as on the page.
-->
<script lang="ts">
  import { anchored } from '../lib/anchored';
  import { app } from '../lib/app.svelte';
  import { modal } from '../lib/modal';
  import { goTo } from '../lib/nav.svelte';
  import TokenRow from './TokenRow.svelte';

  let {
    token,
    anchor,
    onclose,
  }: {
    /** The token's id. */
    token: string;
    /** What it drops from. */
    anchor?: HTMLElement | null;
    onclose: () => void;
  } = $props();
  const f = $derived(app.game.statFields?.find((x) => x.id === token && x.type === 'number'));
  // (Deleted or made a stat meanwhile, an undo say: nothing left to show.)
  $effect(() => {
    if (!f) onclose();
  });
  function open(): void {
    const id = token;
    onclose();
    void goTo({ tab: 'stats', stat: id });
  }
</script>

{#if f}
  <div class="token-row-pop" role="dialog" aria-label="💠 {f.name}" use:modal={{ esc: onclose }} use:anchored={{ anchor }} data-token-row-pop>
    <h4>💠 {f.name}</h4>
    <TokenRow {f} />
    <div class="acts">
      <button class="small ghost" onclick={open} title="Its price, ▶ Spend, limits and the rest, on its row in 💠 Tokens & stats"
        >💠 Open in Tokens & stats</button
      >
      <span class="spacer"></span>
      <button class="small primary" onclick={onclose} data-autofocus>Done</button>
    </div>
  </div>
{/if}

<style>
  .token-row-pop {
    width: min(560px, calc(100vw - 16px));
    max-height: 70vh;
    overflow: auto;
    padding: 10px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--panel);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  h4 {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .acts {
    display: flex;
    gap: 8px;
    align-items: center;
  }
</style>
