<!--
  The question pop-up's box (Session.asked, an "❓ Ask a question" button's question), "❓ Riddle cat: question": what it's worth, 🙈 Hide answer
  once it's up, and ✕ Close before it (the question goes, its answer unseen). Its 👁 Reveal answer, then Next ▶, is the
  blue button's. A tool opened over it has its own box (ToolsControls); this one shows again once that's put away.
-->
<script lang="ts">
  import type { AskedQuestion, Game, Session } from '../../lib/model';
  import { oneShot } from '../../lib/oneshot';
  import { askedHead, hideAskedAnswer } from '../../lib/session';
  import { VERBS } from './verbs';
  import CardOffers from './CardOffers.svelte';

  let { game, session, asked, dual, onclose }: { game: Game; session: Session; asked: AskedQuestion; dual: boolean; onclose: () => void } = $props();
</script>

<div class="tc" data-tool-controls data-asked>
  <div class="row">
    <b>{askedHead(asked, dual)}</b>
    {#if asked.value}<span class="muted small">worth {asked.value}</span>{/if}
    <!-- (Its 👁 Reveal answer is the blue button's.) -->
    {#if asked.revealed}<button onclick={() => hideAskedAnswer(session, asked)} title="R">🙈 Hide answer</button>{/if}
    <span class="spacer"></span>
    <!-- No Close once its answer is up: putting it away is the blue button's (Next ▶), or Esc. Before it, ✕ Close puts
         the question away unseen. -->
    {#if !asked.revealed}
      <button use:oneShot onclick={() => onclose()} title="Close it without showing the answer"
        >{VERBS.closeToolBox.label} <kbd aria-hidden="true">{VERBS.closeToolBox.key}</kbd></button
      >
    {/if}
  </div>
  <!-- A 🤫 card a button offered: here, under what it came to. -->
  <CardOffers {game} {session} {dual} at="tool" />
</div>

<style>
  .tc {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    border: 1px solid var(--accent);
    border-radius: 8px;
    background: rgba(79, 124, 255, 0.08);
  }
  .small {
    font-size: 12px;
  }
  kbd {
    font:
      11px/1 ui-monospace,
      monospace;
    padding: 1px 4px;
    margin-left: 4px;
    border: 1px solid currentColor;
    border-radius: 4px;
    opacity: 0.75;
  }
</style>
