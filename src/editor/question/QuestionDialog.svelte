<!--
  ✎ Question… on an "❓ Ask a question" button (ActionListEditor): every part of its Question in one modal, as a tile has
  them. Worth, Who answers, ✍ Everyone answers (with its multiple choices) and ⏱️ Countdown (s) on one row; the quick
  fields (Question, Answer, 📝 Host notes); the slide tabs with the open slide's tools, their keys and menus (SlideTabs, as
  a Final's) over the open slide, with the open card's bar (its name, Goes to: whoever set it off, everyone
  or nobody, and 📱 On their phone: the card as a phone gets it, laid out as 🤫 Cards lay it out, beside the slide editor
  when the window has room for the slide, its inspector and a phone's width, else above the inspector so the slide keeps
  its size). In play in one window (✎ Edit board, viewers see it), the answer, the notes, the cards and the choices' ✔
  stay "••••" until 🫣 Peek: the Answer and card tabs too, by click, key or menu. 📱 On their phone is off there even with 🫣 Peek: it names the
  card's files, and viewers see this window.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { editedGame } from '../../lib/app.svelte';
  import { clip } from '../../lib/buzzproto';
  import { followClueText } from '../../lib/cluetext';
  import { buttonPlace } from '../../lib/historylabel';
  import { modal } from '../../lib/modal';
  import { take, type ClueSide, type Place, type Side } from '../../lib/nav.svelte';
  import { clueCardName, MAX_CARDS, questionSlides, slideText, type Action, type ClueCard, type ExtraSlide } from '../../lib/model';
  import { questionHolder } from '../../lib/ops';
  import { ASK_GOES_TO, askGoesToLabel } from '../../lib/partner';
  import CardBar from '../CardBar.svelte';
  import RecapNote from '../RecapNote.svelte';
  import { questionText } from '../../lib/buzz';
  import PhoneCardPreview from '../PhoneCardPreview.svelte';
  import Peek from '../../play/host/Peek.svelte';
  import ChoicesEditor from '../ChoicesEditor.svelte';
  import RewardDialog from '../RewardDialog.svelte';
  import { rewardsOffered, rewardWords } from '../../lib/rewards';
  import { HOST_VIEWER } from '../../lib/visibility';
  import SlideEditor from '../slide/SlideEditor.svelte';
  import SlideTabs, { slideKeyOf } from '../SlideTabs.svelte';
  import { cardSteps } from './cardsteps.svelte';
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
  let side = $state<Side>('q');
  let qi = $state(0);
  const qslides = $derived(questionSlides(holder));
  const at = $derived(Math.min(qi, qslides.length - 1));
  // Its 🤫 cards: their tabs after the question slides; shut in one window until 🫣 Peek, as the answer is.
  let onCard = $state(false);
  let ci = $state(0);
  let phoneView = $state(false);
  /** 📱 On their phone beside the slide editor from this width of the dialog's body, as SavedCardEditor's (🤫 Cards) rule. */
  const BESIDE_MIN = 1080;
  let bodyWidth = $state(0);
  const beside = $derived(bodyWidth >= BESIDE_MIN);
  let bar = $state<ReturnType<typeof CardBar>>();
  let tabs = $state<ReturnType<typeof SlideTabs>>();
  let cardField = $state<HTMLTextAreaElement>();
  const cards = $derived(a.cards ?? []);
  const cardAt = $derived(Math.min(ci, Math.max(0, cards.length - 1)));
  const card = $derived<ClueCard | undefined>(hide ? undefined : cards[cardAt]);
  const cardOpen = $derived(onCard && !!card);
  /** The card 📱 On their phone shows: the open one, never in one window, as viewers see it (it names files), 🫣 Peek or not. */
  const phoneCard = $derived(cardOpen && phoneView && !masked ? card : undefined);
  const open = $derived(cardOpen ? card! : side === 'a' && !hide ? a.answer : qslides[at]);
  /** The answer's tab is open, and really shows it. */
  const onAnswer = $derived(!cardOpen && side === 'a' && !hide);
  /** 📺 On stream › Show the question above the answer: its ▶ Preview draws the question's band, as the stage does. */
  const recap = $derived(editedGame().settings.stream?.questionOnAnswer ? questionText(qslides.at(-1)) : '');
  const slideKey = $derived(cardOpen ? slideKeyOf(card) : side === 'a' && !hide ? 'a' : slideKeyOf(qslides[at]));
  let qField = $state<HTMLTextAreaElement>();
  let box = $state<HTMLDivElement>();
  const first = $derived(clip(slideText(a.question).replace(/\s+/g, ' ').trim(), 40));
  const title = $derived(`❓ Question${first ? `: ${first}` : ''}`);
  /** 🎁 What a right answer also gives (tokens each player holds): its own window, as a tile's. Not in one window mid-show. */
  let rewarding = $state(false);
  const gives = $derived(a.onRight?.length ? rewardWords(editedGame(), a.onRight, HOST_VIEWER) : '');

  // ---------- Its steps ----------
  /** The page under this window (the button's space, object, token, slice…): an undo made here stays there. */
  const under = untrack(() => buttonPlace(editedGame(), a.id));
  /** A tab of this window, as a step has it: the page under it, with the part only this window reads. */
  const place = (sd: ClueSide, slide?: string): Place => ({ ...(under ?? { tab: 'title' }), ask: { action: a.id, side: sd, slide } });
  const steps = cardSteps({
    holder: () => holder,
    name: () => 'the question',
    start: () => 'picker',
    goes: (to) => askGoesToLabel(to, false),
    full: () => `A question holds ${MAX_CARDS} cards`,
    place: (id) => (id ? place('card', id) : place('q')),
    openPlace: () =>
      cardOpen ? place('card', card!.id) : side === 'a' && !hide ? place('a') : place('q', (qslides[at] as Partial<ExtraSlide> | undefined)?.id),
    at: () => cardAt,
    open: (i) => (i < 0 ? ((onCard = false), (side = 'q')) : ((onCard = true), (ci = i))),
  });
  /** ＋ 🤫 Card: a new card at the end, starting with whoever set it off, its words box ready to type in. */
  function addCardTab(): void {
    if (cards.length >= MAX_CARDS) return;
    steps.add();
    void tick().then(() => cardField?.focus());
  }
  function deleteCardTab(): void {
    steps.remove();
    // (The last one: its bar goes with the button pressed, so the keys go on from the question's tab, not the top.)
    if (!a.cards?.length) void tabs?.focusTab();
  }

  // An undo or redo of a step made here shows the tab it changed.
  const handled = { seq: 0 };
  $effect(() => {
    const ask = take(handled)?.ask;
    if (!ask?.side || ask.action !== untrack(() => a.id)) return;
    untrack(() => {
      if (ask.side === 'card') {
        onCard = true;
        ci = Math.max(0, a.cards?.findIndex((c) => c.id === ask.slide) ?? 0);
        return;
      }
      onCard = false;
      side = ask.side!;
      if (side === 'q') qi = ask.slide ? Math.max(0, (a.extraSlides?.findIndex((s) => s.id === ask.slide) ?? -1) + 1) : 0;
    });
  });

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
      card={cardOpen ? card : undefined}
      {cardAt}
      oncopy={steps.sameAsAnswer}
      bind:qField
      bind:cardField
    />
    <SlideTabs
      bind:this={tabs}
      {holder}
      bind:side
      bind:qi
      bind:ci
      bind:onCard
      {masked}
      peeked={peek}
      what="the question"
      {place}
      newslide={(s) => followClueText(editedGame(), [s])}
      cards={{
        list: cards,
        onadd: addCardTab,
        onname: () => void tick().then(() => bar?.focusName()),
        title: (c, i) =>
          `🤫 ${clueCardName(c, i)}: only the players you send it to see it, never on stream. It starts with ${askGoesToLabel(c.to, false)}. F2: rename it`,
        place: (id) => place('card', id),
        onduplicate: steps.duplicate,
        onmove: steps.move,
        ondelete: deleteCardTab,
        onsame: steps.sameAsAnswer,
        onphone: () => (phoneView = !phoneView),
        phone: phoneView,
        addtitle: 'A 🤫 card: a slide only the players you send it to see (in play, from the question’s box), until it’s put away',
        fulltitle: `A question holds ${MAX_CARDS} cards`,
      }}
      onadded={() => void tick().then(() => qField?.focus())}
    />
    {#if cardOpen && card}
      <CardBar
        bind:this={bar}
        {card}
        index={cardAt}
        goesList={ASK_GOES_TO}
        goesTo={askGoesToLabel}
        goesTitle="Who this card starts with in the question’s box in play: whoever set it off (the lander, the clicker, the spin’s player), everyone, or nobody until you choose"
        question={qslides}
        answer={a.answer}
        bind:phoneView
        phoneOff={masked}
        ongoes={steps.goesTo}
        ondone={() => void tabs?.focusTab()}
      />
    {/if}
    <!-- (📱 On their phone sits beside the slide editor, or above its inspector, as in 🤫 Cards, never over its toolbar
         or inspector.) -->
    <div class="body" bind:clientWidth={bodyWidth}>
      {#key slideKey}
        <!-- (Its pictures can be 🙈 Hidden in play, as a clue's: covered at each firing; never on its 🤫 cards.) -->
        <SlideEditor
          slide={open}
          fill
          tabbed
          coverable
          sidetop={phoneCard && !beside ? preview : undefined}
          quickfield={cardOpen ? 'card' : side === 'a' && !hide ? 'a' : 'q'}
          badge={cardOpen ? '🤫 ONLY WHO YOU SEND IT TO SEES IT' : side === 'a' && !hide ? 'ANSWER' : undefined}
          previewabove={onAnswer ? recap : ''}
          placeholder={cardOpen ? 'Click to type what they’ll see' : side === 'a' && !hide ? 'Click to type the answer' : 'Click to type the question'}
        />
      {/key}
      {#if phoneCard && beside}{@render preview()}{/if}
    </div>
    <!-- (No clue: a question's card has no role or hint line, as the Final's and the tiebreaker's.) -->
    {#snippet preview()}{#if phoneCard}<PhoneCardPreview game={editedGame()} card={phoneCard} />{/if}{/snippet}
    {#if onAnswer && recap}<RecapNote whose="Every answer" />{/if}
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
  .body {
    flex: 1;
    min-height: 320px;
    display: flex;
    gap: 8px;
  }
  .body > :global(.se) {
    min-width: 0;
  }
  /* (A narrow window: the slide, 📱 On their phone and the inspector one under another, as SlideModal and the clue editor
     have them; in a row the slide editor would take its full width and the dialog would scroll sideways.) */
  @media (max-width: 900px) {
    .body {
      flex-direction: column;
    }
  }
  /* Above the inspector, as in 🤫 Cards: a tall card scrolls inside it, so the inspector keeps its height. */
  .body :global(.sidecol > .phone-preview) {
    flex: none;
    max-height: min(30vh, 280px);
  }
  .small {
    font-size: 12px;
  }
</style>
