<!--
  The Question editor, one body for every place a Question is edited (a tile's window, the Final's page, the tiebreaker's,
  a question button's window): the quick boxes (Question, Answer, the open 🤫 card's words, 📝 Host notes), the slide tabs with the
  open slide's tools, the open card's bar, the slide editor with 📱 On their phone, and the note about the question above
  the answer. Each place keeps its own head over it (a tile's Type and Value, a Final's category and Think time, a
  button's Worth and Who answers) and says what it's called, where an undo leads and who its cards go to.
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
    type Clue,
    type ClueCard,
    type ExtraSlide,
    type FinalRound,
    type Slide,
    type SlideElement,
    type TextEl,
    type Tiebreaker,
  } from '../../lib/model';
  import type { SlideHolder } from '../../lib/ops';
  import CardBar from '../CardBar.svelte';
  import PhoneCardPreview from '../PhoneCardPreview.svelte';
  import PrizeAdd from '../PrizeAdd.svelte';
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
    whole,
    clue,
    stylecategory = false,
    plain = false,
    gives = false,
    side = $bindable('q'),
    qi = $bindable(0),
    onCard = $bindable(false),
    ci = $bindable(0),
    phoneView = $bindable(false),
  }: {
    /** The Question: a tile's clue, the Final's round, the tiebreaker, a question button dressed as a clue (questionHolder). */
    holder: SlideHolder & CardHolder;
    /** Its name in the history: "Memes $400", "Final Jeopardy!", "the tiebreaker", "the question". */
    name: string;
    /** The same in the slide tabs' steps and tooltips, where it's said another way. */
    what?: string;
    /** Where one of its tabs is: a question slide (the first has no id), the answer, a card. An undo leads there. */
    place: (side: ClueSide, slide?: string) => Place;
    /**
     * The tab a place an undo went to names, when it's one of this Question's (none: it stays on the one open). Left out:
     * the place opens the tab itself (a tile's window, which an undo can find on another tile).
     */
    tabOf?: (to: Place) => { side?: ClueSide; slide?: string } | null | undefined;
    /** The quick boxes' own: how they're laid out, the question's placeholder (`more`: a later slide's), what holds the notes. */
    quick: { kind: 'clue' | 'final' | 'tb'; qplaceholder: string; more?: string; notes: { hostNotes?: string }; notesField?: string; dir?: 'auto' };
    /** "Click to type …" on an empty question slide (`more`: a later one) and answer. */
    click: { q: string; a: string; more?: string };
    /**
     * Its cards' Goes to: the choices (a tile's go by the card open), their words, the box's tooltip, who a new card starts
     * with (left out: the tile's own start), and a card tab's tooltip: who can see one ("the players you send it to").
     */
    goes: {
      list: CardGoesTo[] | ((card: ClueCard) => CardGoesTo[]);
      label: (to: CardGoesTo, long?: boolean) => string;
      title: string;
      start?: CardGoesTo;
      who: string;
    };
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
    /** How it sits: on a page that scrolls (the slide refits the room left), filling a window, or a tile's window. */
    layout: 'page' | 'window' | 'tile';
    /** Viewers see this (a question button's window in a show in one window): the answer, the notes and the cards are shut… */
    masked?: boolean;
    /** …until 🫣 Peek. (📱 On their phone stays off: it names the card's files.) */
    peeked?: boolean;
    /** Which answers the note's Turn off is for, in its tooltip. */
    recapwhose?: string;
    /** Its whole question can be copied and pasted (📋 Copy question, 📋 Paste question): which home this is. Left out: not. */
    home?: 'final' | 'tiebreaker';
    /** …or by the place itself (a tile's: `undoPlace`, where the tab open is). */
    whole?: { copy: () => void; paste: (undoPlace: Place) => void };
    /** A tile's clue, for a partner clue's lines in 📱 On their phone, and so its slide editor starts afresh on another tile. */
    clue?: Clue;
    /** "Use this style elsewhere" offers its category too (a tile's). */
    stylecategory?: boolean;
    /**
     * A tile with no answer step (📽️ Just slides): its slides are "Slide 1, 2…", as a slides round's, with no Answer tab or
     * box, and its cards have nothing of the answer it keeps.
     */
    plain?: boolean;
    /**
     * The pictures and words on its question slides and its answer can be 💠 Prizes, handed out in play (a tile's, not a
     * 💰 wager one's; a Final's).
     */
    gives?: boolean;
    /**
     * The tab open (`side`, or with `onCard` a card's), the question slide and the card open (0: the first), kept while
     * another tab is, and 📱 On their phone (kept on while moving between cards). A tile's window holds them: they go on
     * while it has no body (⬚ Empty tile) and as it walks from tile to tile.
     */
    side?: Side;
    qi?: number;
    onCard?: boolean;
    ci?: number;
    phoneView?: boolean;
  } = $props();

  const win = $derived(layout === 'window');
  const page = $derived(layout === 'page');
  const tile = $derived(layout === 'tile');
  const hide = $derived(masked && !peeked);

  // ---------- Its tabs: Question 1…n · 🤫 Card 1…k, or their names · Answer ----------
  /** The tab under a card's, shown when its card goes (a tile's is always the question's). */
  const under = $derived<Side>(tile && onCard ? 'q' : side);
  const qslides = $derived(questionSlides(holder));
  const at = $derived(Math.min(qi, Math.max(0, qslides.length - 1)));
  const qslide = $derived(qslides[at]);
  const cards = $derived(cardSlides(holder));
  const cardAt = $derived(Math.min(ci, Math.max(0, cards.length - 1)));
  /** The card open, else the last one opened (Card 1 at first). None while the cards are shut. */
  const card = $derived<ClueCard | undefined>(hide ? undefined : cards[cardAt]);
  /** The tab shown: a card's when there's one to show (deleted, undone, shut: the question or the answer). */
  const shown = $derived<ClueSide>(onCard && card ? 'card' : under === 'a' && !plain && !hide ? 'a' : 'q');
  /** A question slide or the answer is open, whose pictures and words can be 💠 Prizes (never a 🤫 card's). */
  const prizes = $derived(gives && shown !== 'card');
  const slideKey = $derived(slideKeyOf(shown === 'card' ? card : shown === 'q' ? qslide : undefined));
  /** 📺 On stream › Show the question above the answer: its ▶ Preview draws the question's band, as the stage does. */
  const recap = $derived(shown === 'a' && editedGame().settings.stream?.questionOnAnswer ? questionText(qslides.at(-1)) : '');

  /** The card it shows: never one viewers would see, 🫣 Peek or not (it names its files). */
  const phoneCard = $derived(shown === 'card' && phoneView && !masked ? card : undefined);
  /** In a window: beside the slide editor from this width of the two, as SavedCardEditor's (🤫 Cards) rule; else above its inspector. */
  const BESIDE_MIN = 1080;
  let editWidth = $state(0);
  const beside = $derived(!win || editWidth >= BESIDE_MIN);

  let bar = $state<ReturnType<typeof CardBar>>();
  let tabs = $state<ReturnType<typeof SlideTabs>>();
  let qField = $state<HTMLTextAreaElement>();
  let aField = $state<HTMLTextAreaElement>();
  let cardField = $state<HTMLTextAreaElement>();
  /** The keys in its Question box, ready to type. */
  export function focusQuestion(): void {
    qField?.focus();
  }
  /** The keys in the box of the tab open: the question's, the answer's or the card's. */
  export function focusOpen(): void {
    (shown === 'a' ? aField : shown === 'card' ? cardField : qField)?.focus();
  }

  /** Where the tab open now is. */
  const openPlace = (): Place =>
    shown === 'card' ? place('card', card!.id) : shown === 'a' ? place('a') : place('q', (qslide as Partial<ExtraSlide> | undefined)?.id);

  // ---------- The whole question, copied and pasted ----------
  function copyWhole(): void {
    if (home) copyQuestion({ home, holder: holder as FinalRound | Tiebreaker, name });
  }
  function pasteWhole(undoPlace: Place): void {
    if (!home) return;
    const done = pasteCopiedQuestion({ home, holder: holder as FinalRound | Tiebreaker, name, place: place('q'), undoPlace });
    // (The question that came in, from its first slide.)
    if (done) ((onCard = false), (side = 'q'), (qi = 0), (ci = 0));
  }

  const wholeActs = $derived(whole ?? (home && { copy: copyWhole, paste: pasteWhole }));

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
    if (!tabOf) return;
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
  {plain}
  qplaceholder={plain ? 'Type what the slide says…' : at && quick.more ? quick.more : quick.qplaceholder}
  answer={holder.answerSlide}
  notes={quick.notes}
  notesField={quick.notesField}
  {hide}
  card={win && shown !== 'card' ? undefined : card}
  {cardAt}
  oncopy={plain ? undefined : steps.sameAsAnswer}
  dir={quick.dir}
  bind:qField
  bind:aField
  bind:cardField
/>
<SlideTabs
  bind:this={tabs}
  {holder}
  {plain}
  {tile}
  bind:side={() => under, (v) => (side = v)}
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
      `🤫 ${clueCardName(c, i)}: only ${goes.who} see it, never on stream. It starts with ${goes.label(c.to, false)}. F2: rename it${tile ? '; right-click: its menu' : ''}`,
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
  onquestioncopy={wholeActs?.copy}
  onquestionpaste={wholeActs && (() => wholeActs.paste(openPlace()))}
/>
{#if shown === 'card' && card}
  <CardBar
    bind:this={bar}
    {card}
    index={cardAt}
    goesList={typeof goes.list === 'function' ? goes.list(card) : goes.list}
    goesTo={goes.label}
    goesTitle={goes.title}
    question={qslides}
    answer={plain ? undefined : holder.answerSlide}
    bind:phoneView
    phoneOff={masked}
    ongoes={steps.goesTo}
    ondone={() => void tabs?.focusTab()}
  />
{/if}
<!-- (📱 On their phone sits beside the slide editor, or in a narrow window above its inspector, never over its toolbar or
     inspector.) -->
<div class:card-edit={page} class:body={win} class:tile-edit={tile} bind:clientWidth={editWidth}>
  {#key `${clue?.id ?? ''}-${slideKey}`}
    <!-- (Its pictures can be 🙈 Hidden in play, as a clue's: never on its 🤫 cards. Masked, viewers see this window:
         `quiet`, no file named.) -->
    <SlideEditor
      coverable
      quiet={masked}
      gives={prizes}
      rewardhint={tile}
      tools={prizes ? prizeTools : undefined}
      slide={shown === 'card' ? card! : shown === 'a' ? holder.answerSlide : qslide}
      {styletargets}
      {stylescope}
      {stylecategory}
      quickfield={shown}
      placeholder={shown === 'card'
        ? 'Click to type what they’ll see'
        : `Click to type ${plain ? 'on the slide' : (shown === 'q' && at && click.more) || click[shown]}`}
      badge={shown === 'card'
        ? `🤫 ${win ? '' : `${clip(clueCardName(card!, cardAt), 16).toUpperCase()} · `}ONLY WHO YOU SEND IT TO SEES IT`
        : shown === 'a'
          ? 'ANSWER'
          : undefined}
      tabbed
      fill={!page}
      fitheight={page}
      sidetop={phoneCard && !beside ? phone : undefined}
      previewabove={recap}
    />
  {/key}
  {#if beside}{@render phone()}{/if}
</div>
<!-- (No clue but a tile's: elsewhere a card has no role or hint line, and is its players' own, as sessionCards sends it.) -->
{#snippet phone()}{#if phoneCard}<PhoneCardPreview game={editedGame()} {clue} card={phoneCard} />{/if}{/snippet}
<!-- (💠 Tokens ▾: a token's picture onto the slide, already set to give it.) -->
{#snippet prizeTools(add: (el: SlideElement) => void)}<PrizeAdd slide={shown === 'a' ? holder.answerSlide : qslide} {add} />{/snippet}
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
  /* (A tile's window the same, a little lower at least: its slide is there to see on a short screen.) */
  .tile-edit {
    display: flex;
    gap: 8px;
    flex: 1 1 0;
    min-height: 300px;
    min-width: 0;
  }
  .body > :global(.se),
  .tile-edit > :global(.se) {
    min-width: 0;
  }
  /* (A narrow window: the slide, 📱 On their phone and the inspector one under another, as SlideModal and the clue editor
     have them; in a row the slide editor would take its full width and the window would scroll sideways.) */
  @media (max-width: 900px) {
    .card-edit,
    .body,
    .tile-edit {
      flex-direction: column;
    }
    .tile-edit {
      flex: none;
    }
  }
  /* Above the inspector, as in 🤫 Cards: a tall card scrolls inside it, so the inspector keeps its height. */
  .body :global(.sidecol > .phone-preview) {
    flex: none;
    max-height: min(30vh, 280px);
  }
</style>
