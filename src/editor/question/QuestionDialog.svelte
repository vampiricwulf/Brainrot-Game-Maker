<!--
  ✎ Question… on an "❓ Ask a question" button (ActionListEditor): every part of its Question in one modal, as a tile has
  them. Its own: Worth, Who answers, ✍ Everyone answers (with its multiple choices), ⏱️ Countdown (s) and its 🎁, over its
  Question (QuestionBody: the quick boxes, the slide tabs with their tools, the cards, the slide editor). In play in one
  window (✎ Edit board, viewers see it), the answer, the notes, the cards and the choices' ✔ stay "••••" until 🫣 Peek:
  the Answer and card tabs too, by click, key or menu. 📱 On their phone is off there even with 🫣 Peek: it names the
  card's files, and viewers see this window.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { editedGame } from '../../lib/app.svelte';
  import { clip } from '../../lib/buzzproto';
  import { followClueText } from '../../lib/cluetext';
  import { buttonPlace } from '../../lib/historylabel';
  import { modal } from '../../lib/modal';
  import type { ClueSide, Place } from '../../lib/nav.svelte';
  import { MAX_CARDS, slideText, type Action } from '../../lib/model';
  import { questionHolder } from '../../lib/ops';
  import { ASK_GOES_TO, askGoesToLabel } from '../../lib/partner';
  import Peek from '../../play/host/Peek.svelte';
  import ChoicesEditor from '../ChoicesEditor.svelte';
  import RewardDialog from '../RewardDialog.svelte';
  import { rewardsOffered, rewardWords } from '../../lib/rewards';
  import { HOST_VIEWER } from '../../lib/visibility';
  import QuestionBody from './QuestionBody.svelte';
  import QuestionOptions from './QuestionOptions.svelte';

  let {
    a,
    masked = false,
    peeked = false,
    onclose,
  }: {
    a: Extract<Action, { do: 'question' }>;
    /** One window (viewers see this window): the answer, the notes and the choices' ✔ wait for 🫣 Peek. */
    masked?: boolean;
    /** Its row's 🫣 Peek was on when ✎ Question… was pressed: it opens peeking. */
    peeked?: boolean;
    onclose: () => void;
  } = $props();

  // (Opened from a row whose 🫣 Peek was on: on here too; off again as the dialog goes.)
  // svelte-ignore state_referenced_locally
  let peek = $state(peeked);
  const hide = $derived(masked && !peek);
  const holder = $derived(questionHolder(a));
  let box = $state<HTMLDivElement>();
  const first = $derived(clip(slideText(a.question).replace(/\s+/g, ' ').trim(), 40));
  const title = $derived(`❓ Question${first ? `: ${first}` : ''}`);
  /** 🎁 What a right answer also gives (tokens each player holds): its own window, as a tile's. Not in one window mid-show. */
  let rewarding = $state(false);
  const gives = $derived(a.onRight?.length ? rewardWords(editedGame(), a.onRight, HOST_VIEWER) : '');

  /** The page under this window (the button's space, object, token, slice…): an undo made here stays there. */
  const under = untrack(() => buttonPlace(editedGame(), a.id));
  /** A tab of this window, as a step has it: the page under it, with the part only this window reads. */
  const place = (side: ClueSide, slide?: string): Place => ({ ...(under ?? { tab: 'title' }), ask: { action: a.id, side, slide } });
  /** The same read back: the tab an undo shows. */
  const tabOf = (to: Place) => (to.ask?.action === a.id ? to.ask : null);

  /** Esc closes it (the slide editor takes an Esc that deselects first), unless it's for a picker open inside. */
  function key(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || (e.target as HTMLElement).closest?.('input, textarea, select')) return;
    const dialogs = document.querySelectorAll('[role="dialog"]');
    if (dialogs[dialogs.length - 1] !== box) return;
    e.stopImmediatePropagation();
    onclose();
  }
</script>

<svelte:window onkeydown={key} />

<div class="modal-backdrop" role="presentation" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="modal question-modal" role="dialog" aria-modal="true" aria-label={title} data-question-dialog use:modal bind:this={box}>
    <div class="modal-head">
      <h2 class="modal-title">{title}</h2>
      {#if masked}
        <Peek
          mode="toggle"
          bind:on={peek}
          what="Peek at the answer"
          title={peek ? 'Hide the answer again' : 'Shows the answer, its slide, the notes and the right choice here (viewers see them too)'}
        />
      {/if}
      <button class="primary" onclick={onclose}>Done</button>
      <button class="ghost modal-x" onclick={onclose} aria-label="Close" title="Close (Esc)">✕</button>
    </div>
    <div class="opts">
      <label class="field" title="The Amount box's number when it comes up (blank: none)"
        >Worth<input
          type="number"
          class="secs"
          value={a.value ?? ''}
          oninput={(e) => {
            const n = Number(e.currentTarget.value);
            if (e.currentTarget.value.trim() === '' || !Number.isFinite(n)) delete a.value;
            else a.value = n;
          }}
        /></label
      >
      <label class="field" title="Whose phone gets the answer box with ✍ Everyone answers (anyone can still be marked ✔ / ✘)"
        >Who answers<select
          value={a.answers ?? 'all'}
          onchange={(e) => (e.currentTarget.value === 'trigger' ? (a.answers = 'trigger') : delete a.answers)}
          aria-label="Who answers"
        >
          <option value="all">Everyone</option>
          <option value="trigger">Whoever set it off</option>
        </select></label
      >
      <QuestionOptions q={a} only={['everyone', 'countdown']} what="question" />
      {#if !masked && rewardsOffered(editedGame())}
        <button
          class="small"
          data-question-reward
          onclick={() => (rewarding = true)}
          aria-label="Also gives: {gives || 'none'}"
          title="What a right answer also gives (tokens), with its points or instead of them (Worth blank or 0)">🎁 {gives || 'Gives…'}</button
        >
      {/if}
    </div>
    {#if a.everyone}
      {#if hide}
        <p class="muted small">
          🔤 {a.choices?.length ? `${a.choices.length} choices, the right one hidden` : 'Multiple choice'}: viewers see this window (🫣 Peek shows them).
        </p>
      {:else}
        <!-- (Its answer slide is `answer`: the holder says it as a clue's, for ＋ Multiple choice's A.) -->
        <ChoicesEditor owner={holder} where={() => 'the question'} />
      {/if}
    {/if}
    <QuestionBody
      {holder}
      name="the question"
      {place}
      {tabOf}
      quick={{ kind: 'clue', qplaceholder: 'Type the question…', notes: a }}
      click={{ q: 'the question', a: 'the answer' }}
      goes={{
        list: ASK_GOES_TO,
        label: askGoesToLabel,
        title:
          'Who this card starts with in the question’s box in play: whoever set it off (the lander, the clicker, the spin’s player), everyone, or nobody until you choose',
        start: 'picker',
        who: 'the players you send it to',
      }}
      full={`A question holds ${MAX_CARDS} cards`}
      addtitle="A 🤫 card: a slide only the players you send it to see (in play, from the question’s box), until it’s put away"
      fulltitle={`A question holds ${MAX_CARDS} cards`}
      newslide={(s) => followClueText(editedGame(), [s])}
      layout="window"
      {masked}
      peeked={peek}
      recapwhose="Every answer"
    />
  </div>
</div>

{#if rewarding}
  <RewardDialog
    title="The question also gives"
    actions={a.onRight}
    onchange={(list) => (list?.length ? (a.onRight = list) : delete a.onRight)}
    onclose={() => (rewarding = false)}
  />
{/if}

<style>
  .question-modal {
    width: min(1400px, 100%);
    height: min(900px, 100%);
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .opts {
    display: flex;
    gap: 12px;
    align-items: end;
    flex-wrap: wrap;
  }
  .opts :global(.check) {
    align-self: center;
  }
  .opts :global(input[type='number']) {
    width: 80px;
  }
  .opts :global(.more-words) {
    font-size: 12px;
    opacity: 0.75;
  }
  /* (The window's own gap is the room around the tabs.) */
  .question-modal > :global(.tabs) {
    margin: 0;
    flex-shrink: 0;
  }
  .small {
    font-size: 12px;
  }
</style>
