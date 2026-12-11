<!--
  The Question editor, one body for every place a Question is edited (the Final's page, the tiebreaker's, a question
  button's window): the quick boxes (Question, Answer, the open 🤫 card's words, 📝 Host notes), the slide tabs with the
  open slide's tools, the open card's bar, the slide editor with 📱 On their phone, and the note about the question above
  the answer. Each place keeps its own head over it (a Final's category and Think time, a button's Worth and Who
  answers) and says what it's called, where an undo leads and who its cards go to.
  It is drawn straight into the place's own box, with no box of its own: a page's slide refits by that box (fitheight),
  and a window lays its parts out in a column.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { editedGame } from '../../lib/app.svelte';
  import { questionText } from '../../lib/buzz';
  import { clip } from '../../lib/buzzproto';
  import { take, type ClueSide, type Place, type Side } from '../../lib/nav.svelte';
  import {
    cardSlides,
    clueCardName,
    questionSlides,
    type CardGoesTo,
    type ClueCard,
    type ExtraSlide,
    type FinalRound,
    type Slide,
    type TextEl,
    type Tiebreaker,
  } from '../../lib/model';
  import type { SlideHolder } from '../../lib/ops';
  import CardBar from '../CardBar.svelte';
  import PhoneCardPreview from '../PhoneCardPreview.svelte';
  import RecapNote from '../RecapNote.svelte';
  import SlideEditor from '../slide/SlideEditor.svelte';
  import SlideTabs, { slideKeyOf } from '../SlideTabs.svelte';
  import { cardSteps, type CardHolder } from './cardsteps.svelte';
  import { copyQuestion, pasteCopiedQuestion } from './questionclip';
  import QuestionQuick from './QuestionQuick.svelte';

  let {
    holder,
    name,
    what = name,
    place,
    tabOf,
    quick,
    click,
    goes,
    full,
    addtitle,
    fulltitle,
    newslide,
    styletargets,
    stylescope,
    layout,
    masked = false,
    peeked = false,
    recapwhose,
    home,
  }: {
    /** The Question: the Final's round, the tiebreaker, a question button dressed as a clue (questionHolder). */
    holder: SlideHolder & CardHolder;
    /** Its name in the history: "Final Jeopardy!", "the tiebreaker", "the question". */
    name: string;
    /** The same in the slide tabs' steps and tooltips, where it's said another way. */
    what?: string;
    /** Where one of its tabs is: a question slide (the first has no id), the answer, a card. An undo leads there. */
    place: (side: ClueSide, slide?: string) => Place;
    /** The tab a place an undo went to names, when it's one of this Question's (none: it stays on the one open). */
    tabOf: (to: Place) => { side?: ClueSide; slide?: string } | null | undefined;
    /** The quick boxes' own: how they're laid out, the question's placeholder, what holds the notes. */
    quick: { kind: 'clue' | 'final' | 'tb'; qplaceholder: string; notes: { hostNotes?: string }; notesField?: string };
    /** "Click to type …" on an empty question slide and answer. */
    click: { q: string; a: string };
    /** Its cards' Goes to: the choices, their words, the box's tooltip, who a new card starts with, who can see one. */
    goes: { list: CardGoesTo[]; label: (to: CardGoesTo, long?: boolean) => string; title: string; start: CardGoesTo; who: string };
    /** Said when it can't hold another card. */
    full: string;
    /** ＋ 🤫 Card's tooltips, as SlideTabs has them. */
    addtitle?: string;
    fulltitle?: string;
    /** Each slide ＋ Add slide makes, inside its step. */
    newslide?: (slide: Slide) => void;
    /** "Use this style elsewhere" in the slide editor (left out: not offered). */
    styletargets?: (el: TextEl, scope: string) => TextEl[];
    stylescope?: string;
    /** How it sits: on a page that scrolls (the slide refits the room left), or filling a window. */
    layout: 'page' | 'window';
    /** Viewers see this (a question button's window in a show in one window): the answer, the notes and the cards are shut… */
    masked?: boolean;
    /** …until 🫣 Peek. (📱 On their phone stays off: it names the card's files.) */
    peeked?: boolean;
    /** Which answers the note's Turn off is for, in its tooltip. */
    recapwhose?: string;
    /** Its whole question can be copied and pasted (📋 Copy question, 📋 Paste question): which home this is. Left out: not. */
    home?: 'final' | 'tiebreaker';
  } = $props();

  const win = $derived(layout === 'window');
  const hide = $derived(masked && !peeked);

  // ---------- Its tabs: Question 1…n · 🤫 Card 1…k, or their names · Answer ----------
  let side = $state<Side>('q');
  /** The question slide open (0: the first), kept while another tab is open. */
  let qi = $state(0);
  const qslides = $derived(questionSlides(holder));
  const at = $derived(Math.min(qi, Math.max(0, qslides.length - 1)));
  const qslide = $derived(qslides[at]);
  /** A card's tab is open (`side` is kept for when another opens). */
  let onCard = $state(false);
  /** The card open (0: Card 1), kept while another tab is open. */
  let ci = $state(0);
  const cards = $derived(cardSlides(holder));
  const cardAt = $derived(Math.min(ci, Math.max(0, cards.length - 1)));
  /** The card open, else the last one opened (Card 1 at first). None while the cards are shut. */
  const card = $derived<ClueCard | undefined>(hide ? undefined : cards[cardAt]);
  /** The tab shown: a card's when there's one to show (deleted, undone, shut: the question or the answer). */
  const shown = $derived<ClueSide>(onCard && card ? 'card' : side === 'a' && !hide ? 'a' : 'q');
  const slideKey = $derived(slideKeyOf(shown === 'card' ? card : shown === 'q' ? qslide : undefined));
  /** 📺 On stream › Show the question above the answer: its ▶ Preview draws the question's band, as the stage does. */
  const recap = $derived(shown === 'a' && editedGame().settings.stream?.questionOnAnswer ? questionText(qslides.at(-1)) : '');

  /** 📱 On their phone: the open card as a phone gets it (kept on while moving between cards). */
  let phoneView = $state(false);
  /** The card it shows: never one viewers would see, 🫣 Peek or not (it names its files). */
  const phoneCard = $derived(shown === 'card' && phoneView && !masked ? card : undefined);
  /** In a window: beside the slide editor from this width of the two, as SavedCardEditor's (🤫 Cards) rule; else above its inspector. */
  const BESIDE_MIN = 1080;
  let editWidth = $state(0);
  const beside = $derived(!win || editWidth >= BESIDE_MIN);

  let bar = $state<ReturnType<typeof CardBar>>();
  let tabs = $state<ReturnType<typeof SlideTabs>>();
  let qField = $state<HTMLTextAreaElement>();
  let cardField = $state<HTMLTextAreaElement>();
  /** The keys in its Question box, ready to type. */
  export function focusQuestion(): void {
    qField?.focus();
  }

  /** Where the tab open now is. */
  const openPlace = (): Place =>
    shown === 'card' ? place('card', card!.id) : shown === 'a' ? place('a') : place('q', (qslide as Partial<ExtraSlide> | undefined)?.id);

  // ---------- The whole question, copied and pasted ----------
  const copyWhole = () => home && copyQuestion({ home, holder: holder as FinalRound | Tiebreaker, name });
  function pasteWhole(): void {
    if (!home) return;
    const done = pasteCopiedQuestion({ home, holder: holder as FinalRound | Tiebreaker, name, place: place('q'), undoPlace: openPlace() });
    // (The question that came in, from its first slide.)
    if (done) ((onCard = false), (side = 'q'), (qi = 0), (ci = 0));
  }

  // ---------- Its cards' steps ----------
  const steps = cardSteps({
    holder: () => holder,
    name: () => name,
    start: () => goes.start,
    goes: (to) => goes.label(to, false),
    full: () => full,
    place: (id) => (id ? place('card', id) : place('q')),
    openPlace,
    at: () => cardAt,
    open: (i) => (i < 0 ? ((onCard = false), (side = 'q')) : ((onCard = true), (ci = i))),
  });
  /** ＋ 🤫 Card: a new card at the end, its words box ready to type in. */
  function addCardTab(): void {
    steps.add();
    void tick().then(() => cardField?.focus());
  }
  function deleteCardTab(): void {
    steps.remove();
    // (The last one: its bar goes with the button pressed, so the keys go on from the question's tab, not the top.)
    if (!cardSlides(holder).length) void tabs?.focusTab();
  }

  // An undo or redo of a step made here shows the tab it changed.
  const handled = { seq: 0 };
  $effect(() => {
    const to = take(handled);
    const tab = to && untrack(() => tabOf(to));
    if (!tab?.side) return;
    const { side: sd, slide } = tab;
    if (sd === 'card') {
      onCard = true;
      ci = Math.max(0, untrack(() => holder.cards)?.findIndex((c) => c.id === slide) ?? 0);
      return;
    }
    onCard = false;
    side = sd;
    if (sd === 'q') qi = slide ? Math.max(0, (untrack(() => holder.extraSlides)?.findIndex((s) => s.id === slide) ?? -1) + 1) : 0;
  });
</script>

<!-- Quick text: the main text of each slide, so a plain question never needs the canvas. (In a window the card's box is
     there while its tab is open; on a page it stays, with the last card opened.) -->
<QuestionQuick
  kind={quick.kind}
  {qslide}
  {at}
  count={qslides.length}
  qplaceholder={quick.qplaceholder}
  answer={holder.answerSlide}
  notes={quick.notes}
  notesField={quick.notesField}
  {hide}
  card={win && shown !== 'card' ? undefined : card}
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
  {peeked}
  {what}
  {place}
  {newslide}
  cards={{
    list: cards,
    onadd: addCardTab,
    onname: () => void tick().then(() => bar?.focusName()),
    title: (c, i) =>
      `🤫 ${clueCardName(c, i)}: only ${goes.who} you send it to see it, never on stream. It starts with ${goes.label(c.to, false)}. F2: rename it`,
    place: (id) => place('card', id),
    onduplicate: steps.duplicate,
    onmove: steps.move,
    ondelete: deleteCardTab,
    onsame: steps.sameAsAnswer,
    onphone: () => (phoneView = !phoneView),
    phone: phoneView,
    addtitle,
    fulltitle,
  }}
  onadded={() => void tick().then(() => qField?.focus())}
  onquestioncopy={home && copyWhole}
  onquestionpaste={home && pasteWhole}
/>
{#if shown === 'card' && card}
  <CardBar
    bind:this={bar}
    {card}
    index={cardAt}
    goesList={goes.list}
    goesTo={goes.label}
    goesTitle={goes.title}
    question={qslides}
    answer={holder.answerSlide}
    bind:phoneView
    phoneOff={masked}
    ongoes={steps.goesTo}
    ondone={() => void tabs?.focusTab()}
  />
{/if}
<!-- (📱 On their phone sits beside the slide editor, or in a narrow window above its inspector, never over its toolbar or
     inspector.) -->
<div class:card-edit={!win} class:body={win} bind:clientWidth={editWidth}>
  {#key slideKey}
    <!-- (Its pictures can be 🙈 Hidden in play, as a clue's: never on its 🤫 cards.) -->
    <SlideEditor
      coverable
      slide={shown === 'card' ? card! : shown === 'a' ? holder.answerSlide : qslide}
      {styletargets}
      {stylescope}
      quickfield={shown}
      placeholder={shown === 'card' ? 'Click to type what they’ll see' : `Click to type ${click[shown]}`}
      badge={shown === 'card'
        ? `🤫 ${win ? '' : `${clip(clueCardName(card!, cardAt), 16).toUpperCase()} · `}ONLY WHO YOU SEND IT TO SEES IT`
        : shown === 'a'
          ? 'ANSWER'
          : undefined}
      tabbed
      fill={win}
      fitheight={!win}
      sidetop={phoneCard && !beside ? phone : undefined}
      previewabove={recap}
    />
  {/key}
  {#if beside}{@render phone()}{/if}
</div>
<!-- (No clue: these cards have no role or hint line, and each is its players' own, as sessionCards sends it.) -->
{#snippet phone()}{#if phoneCard}<PhoneCardPreview game={editedGame()} card={phoneCard} />{/if}{/snippet}
{#if recap}<RecapNote whose={recapwhose} />{/if}

<style>
  /* On a page the slide fills the screen's width, as a slides round's does, no taller than the window has room for, and
     never smaller than it is at a page of settings' readable width (it sits under the head's fields, so on a laptop that
     room is small: the page scrolls to it instead). */
  .card-edit {
    --fit-floor: var(--page-slide-width);
    display: flex;
    gap: 8px;
    min-height: 420px;
  }
  /* (The slide editor takes the width 📱 On their phone leaves.) */
  .card-edit > :global(.se) {
    min-width: 0;
    flex: 1;
  }
  /* In a window it takes the height the rest leaves. */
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
     have them; in a row the slide editor would take its full width and the window would scroll sideways.) */
  @media (max-width: 900px) {
    .card-edit,
    .body {
      flex-direction: column;
    }
  }
  /* Above the inspector, as in 🤫 Cards: a tall card scrolls inside it, so the inspector keeps its height. */
  .body :global(.sidecol > .phone-preview) {
    flex: none;
    max-height: min(30vh, 280px);
  }
</style>
