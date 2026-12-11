<!--
  A token menu's question (hostops.ts tokenQuestion), asked inline where a browser dialog would show on stream: its new
  value (✎ Set…), how many to give or drop, or moving a one-of-a-kind token from whoever holds it. Under the chip in
  👥 Players (home 'card'); the host panel's strip asks the same questions through Play's tokenAsk. ▶ Spend never asks.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Game, Session } from '../../lib/model';
  import type { Viewer } from '../../lib/visibility';
  import { tokenQuestion, type TokenAskReq } from '../rpg/hostops';
  import InlineAsk from './InlineAsk.svelte';

  let {
    game,
    session,
    ask,
    viewer,
    oneWindow,
    home = 'card',
    onclose,
    onsay,
  }: {
    game: Game;
    session: Session;
    ask: TokenAskReq;
    /** Who reads it (in one window the viewers, but while 🫣 Peek is held). */
    viewer: Viewer;
    /** One window: a step's words never name a 🔒 token. */
    oneWindow: boolean;
    home?: 'card' | 'strip';
    /** Answered or cancelled: the home stops asking. */
    onclose: () => void;
    /** What the step said, for the host. */
    onsay: (text: string) => void;
  } = $props();

  const q = $derived(tokenQuestion(game, session, ask, { viewer, oneWindow, home }));
  // Nothing to ask any more (nobody else holds the one of a kind it would move): the ask goes, so it doesn't come
  // back by itself once someone does.
  $effect(() => {
    if (!q) untrack(onclose);
  });
</script>

{#if q}
  {@const asked = q}
  <!-- (Asked again, for another player or token: a fresh box.) -->
  {#key ask}
    <InlineAsk
      text={asked.text}
      field={asked.field}
      number={asked.number}
      value={asked.value}
      ok={asked.ok}
      onok={(v) => {
        // (Answered before closing: the question is worked out from the ask, which closing clears.)
        const said = asked.onok(v);
        onclose();
        if (said) onsay(said);
      }}
      oncancel={onclose}
    />
  {/key}
{/if}
