<!--
  ✎ Question… on an "❓ Ask a question" button (ActionListEditor): every part of its Question in one modal, as a tile has
  them. Worth, Who answers, ✍ Everyone answers (with its multiple choices) and ⏱️ Countdown (s) on one row; the quick
  fields (Question, Answer, 📝 Host notes); the slide tabs (Question 1…n, Answer, ＋ Slide, 🗑 Delete slide) over the
  open slide. In play in one window (✎ Edit board, viewers see it), the answer, the notes and the choices' ✔ stay "••••"
  until 🫣 Peek: the Answer tab too.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { editedGame } from '../../lib/app.svelte';
  import { clip } from '../../lib/buzzproto';
  import { followClueText } from '../../lib/cluetext';
  import { step } from '../../lib/history.svelte';
  import { modal } from '../../lib/modal';
  import { questionSlides, slideText, type Action } from '../../lib/model';
  import { addClueSlide, deleteClueSlide, questionHolder } from '../../lib/ops';
  import Peek from '../../play/host/Peek.svelte';
  import ChoicesEditor from '../ChoicesEditor.svelte';
  import RewardDialog from '../RewardDialog.svelte';
  import { rewardsOffered, rewardWords } from '../../lib/rewards';
  import { HOST_VIEWER } from '../../lib/visibility';
  import SlideEditor from '../slide/SlideEditor.svelte';
  import { slideKeyOf } from '../SlideTabs.svelte';
  import QuestionOptions from './QuestionOptions.svelte';
  import QuestionQuick from './QuestionQuick.svelte';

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
  /** The tab open: a question slide (0: the first) or the answer. */
  let side = $state<'q' | 'a'>('q');
  let qi = $state(0);
  const qslides = $derived(questionSlides(holder));
  const at = $derived(Math.min(qi, qslides.length - 1));
  const open = $derived(side === 'a' && !hide ? a.answer : qslides[at]);
  const slideKey = $derived(side === 'a' && !hide ? 'a' : slideKeyOf(qslides[at]));
  let qField = $state<HTMLTextAreaElement>();
  let box = $state<HTMLDivElement>();
  const first = $derived(clip(slideText(a.question).replace(/\s+/g, ' ').trim(), 40));
  const title = $derived(`❓ Question${first ? `: ${first}` : ''}`);
  /** 🎁 What a right answer also gives (tokens each player holds): its own window, as a tile's. Not in one window mid-show. */
  let rewarding = $state(false);
  const gives = $derived(a.onRight?.length ? rewardWords(editedGame(), a.onRight, HOST_VIEWER) : '');

  function addSlide(): void {
    const from = side === 'q' ? at : qslides.length - 1;
    qi = step(`Added question slide ${from + 2} to the question`, () => {
      const i = addClueSlide(holder, from);
      followClueText(editedGame(), [questionSlides(holder)[i]]);
      return i;
    });
    side = 'q';
    void tick().then(() => qField?.focus());
  }
  function deleteSlide(): void {
    qi = step(`Deleted question slide ${at + 1} of the question`, () => deleteClueSlide(holder, at), { notify: true });
  }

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
    <QuestionQuick
      kind="clue"
      qslide={qslides[at]}
      {at}
      count={qslides.length}
      qplaceholder="Type the question…"
      answer={a.answer}
      notes={a}
      {hide}
      bind:qField
    />
    <div class="tabs" role="tablist" aria-label="Its slides">
      {#each qslides as s, i (slideKeyOf(s))}
        <button role="tab" aria-selected={side === 'q' && at === i} class:on={side === 'q' && at === i} onclick={() => ((side = 'q'), (qi = i))}
          >Question{qslides.length > 1 ? ` ${i + 1}` : ''}</button
        >
      {/each}
      <button
        role="tab"
        aria-selected={side === 'a' && !hide}
        class:on={side === 'a' && !hide}
        disabled={hide}
        title={hide ? 'Viewers see this window, so the answer slide stays shut (🫣 Peek opens it)' : undefined}
        onclick={() => (side = 'a')}>Answer{hide ? ' ••••' : ''}</button
      >
      <span class="spacer"></span>
      <button class="small" onclick={addSlide} title="A question slide after this one: N shows them in order in play">＋ Slide</button>
      {#if side === 'q' && qslides.length > 1}
        <button class="small danger" onclick={deleteSlide}>🗑 Delete slide</button>
      {/if}
    </div>
    <div class="body">
      {#key slideKey}
        <SlideEditor
          slide={open}
          fill
          quickfield={side === 'a' && !hide ? 'a' : 'q'}
          badge={side === 'a' && !hide ? 'ANSWER' : undefined}
          placeholder={side === 'a' && !hide ? 'Click to type the answer' : 'Click to type the question'}
        />
      {/key}
    </div>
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
  .tabs {
    display: flex;
    gap: 4px;
    align-items: center;
    flex-wrap: wrap;
    border-bottom: 1px solid var(--border);
    padding-bottom: 4px;
  }
  .tabs [role='tab'].on {
    border-color: var(--accent);
    background: rgba(79, 124, 255, 0.15);
  }
  .body {
    flex: 1;
    min-height: 320px;
    display: flex;
    flex-direction: column;
  }
  .small {
    font-size: 12px;
  }
</style>
