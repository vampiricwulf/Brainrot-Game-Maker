<!--
  A token menu's question (hostops.ts tokenQuestion), asked inline where a browser dialog would show on stream: its new
  value (✎ Set…), how many to give or drop, or moving a one-of-a-kind token from whoever holds it. Under the chip in
  👥 Players (home 'card'); the host panel's strip asks the same questions through Play's tokenAsk. ▶ Spend never asks.
  ✎ This token… on a token made tonight is its New token box again (TokenBox: name, emoji or picture, ticks, Save), each
  change one step (tokens.ts changeTonight), with 💾 Keep for next time (keeptonight.ts); the strip opens it in the 🏦
  Bank's box.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { ActionEvent, Game, Session } from '../../lib/model';
  import { draftOf, type TokenDraft } from '../../lib/newtoken';
  import { prizeHeldBack } from '../../lib/prizes';
  import TokenBox from '../../lib/TokenBox.svelte';
  import { changeTonight, liveGame, madeTonight, tokenOf } from '../../lib/tokens';
  import { lastAction, stepText } from '../../lib/toolset';
  import { statSeenBy, type Viewer } from '../../lib/visibility';
  import { tokenQuestion, type TokenAskReq } from '../rpg/hostops';
  import InlineAsk from './InlineAsk.svelte';
  import { keepItem } from './keeptonight';

  let {
    game,
    session,
    ask,
    viewer,
    oneWindow,
    home = 'card',
    onclose,
    onsay,
    onstep,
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
    /** Answered with a step that said nothing of itself (a move: moveToken's null when it worked): that step. */
    onstep?: (step: ActionEvent) => void;
  } = $props();

  const q = $derived(tokenQuestion(game, session, ask, { viewer, oneWindow, home }));
  /** ✎ This token…: tonight's token it changes (gone, or masked to `viewer` now: nothing to change here). */
  const edited = $derived.by(() => {
    if (ask.what !== 'edit' || !madeTonight(session, ask.field)) return undefined;
    const f = tokenOf(game, session, ask.field);
    return f && statSeenBy(f, viewer, ask.player) ? f : undefined;
  });
  // Nothing to ask any more (nobody else holds the one of a kind it would move, the token is gone): the ask goes, so it
  // doesn't come back by itself once someone does.
  $effect(() => {
    if (!q && !edited) untrack(onclose);
  });

  /** ✎ This token…'s Save: each change one step, its words told (refused: why, the box staying). */
  function save(draft: TokenDraft): void {
    const f = edited;
    if (!f) return;
    const before = new Set((session.actionLog ?? []).map((e) => e.id));
    const why = changeTonight(game, session, f.id, draft);
    if (why) return void onsay(why);
    const steps = (session.actionLog ?? []).filter((e) => !before.has(e.id));
    onclose();
    if (steps.length) onsay(steps.map((st) => stepText(st, oneWindow)).join(' · '));
  }
</script>

{#if edited}
  {@const f = edited}
  {#key f.id}
    <!-- (A prize viewers haven't seen is "Pick another name", as in the New token box: never “Crown” is a token already.) -->
    <TokenBox
      draft={draftOf(f)}
      game={liveGame(game, session)}
      {viewer}
      heldBack={(other) => prizeHeldBack(game, session, other, viewer)}
      self={f.id}
      heading="✎ {f.name}"
      ok="Save"
      onmake={save}
      oncancel={onclose}
    >
      {#snippet more()}
        <!-- (💾 Keep for next time: the token as it is now, saved; Save first to keep a change.) -->
        {@const k = keepItem(game, session, f.id, oneWindow, onsay)}
        <button type="button" class="small" data-keep-token disabled={k.disabled} title={k.hint} onclick={k.onclick}>{k.label}</button>
      {/snippet}
    </TokenBox>
  {/key}
{:else if q}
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
        const before = lastAction(session)?.id;
        const said = asked.onok(v);
        onclose();
        const step = lastAction(session);
        if (said) onsay(said);
        else if (step && step.id !== before) onstep?.(step);
      }}
      oncancel={onclose}
    />
  {/key}
{/if}
