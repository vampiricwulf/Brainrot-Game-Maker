<!-- The tiebreaker clue: optional, played from the end screen when players are tied for first. -->
<script lang="ts" module>
  import { app } from '../lib/app.svelte';
  import { step } from '../lib/history.svelte';
  import { questionSlides, textSlide } from '../lib/model';
  import { slideHasContent } from '../lib/usage';
  import { followClueText } from '../lib/cluetext';

  /**
   * The tiebreaker on (empty, its text the theme's clue text) or off: its tick box, and its tab's menu. Off throws it
   * away at once: when it had something in it, the note at the bottom offers Undo.
   */
  export function setTiebreaker(on: boolean): void {
    const game = app.game;
    const tb = game.tiebreaker;
    if (on === !!tb) return;
    // (Something in it: a slide's words or pictures, notes, ✍ and its choices, a countdown of its own.)
    const lost =
      !on &&
      !!tb &&
      ([...questionSlides(tb), tb.answerSlide].some(slideHasContent) ||
        !!tb.hostNotes?.trim() ||
        !!tb.everyone ||
        !!tb.choices?.length ||
        !!tb.cards?.length ||
        (tb.timerSeconds !== undefined && tb.timerSeconds !== null));
    step(
      on ? 'Tiebreaker on' : 'Tiebreaker off',
      () => {
        const slides = { questionSlide: textSlide(), answerSlide: textSlide() };
        // (Its text takes the theme's clue text.)
        if (on) followClueText(game, [slides.questionSlide, slides.answerSlide]);
        game.tiebreaker = on ? slides : undefined;
      },
      { notify: lost },
    );
  }
</script>

<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { toast } from '../lib/app.svelte';
  import { take, type Place } from '../lib/nav.svelte';
  import { cardFromAnswer, ownTextTargets, textStyleTargets } from '../lib/ops';
  import { cardSlides, clueCardName, clueCardWords, MAX_CARDS, type CardGoesTo, type ClueCard, type ExtraSlide, type TextEl } from '../lib/model';
  import { addCard, deleteCard, duplicateCard, moveCard, TB_GOES_TO, tbGoesToLabel } from '../lib/partner';
  import { clip } from '../lib/buzzproto';
  import CardBar from './CardBar.svelte';
  import PhoneCardPreview from './PhoneCardPreview.svelte';
  import SlideEditor from './slide/SlideEditor.svelte';
  import SlideTabs, { slideKeyOf } from './SlideTabs.svelte';
  import PageHeader from './PageHeader.svelte';
  import QuestionQuick from './question/QuestionQuick.svelte';
  import QuestionOptions from './question/QuestionOptions.svelte';
  import ChoicesEditor from './ChoicesEditor.svelte';
  import RecapNote from './RecapNote.svelte';
  import { questionText } from '../lib/buzz';

  let tbSide = $state<'q' | 'a'>('q');
  // Like a board clue, it can have several question slides, shown in order before the answer.
  /** The question slide open (0: the first), kept while the Answer tab is open. */
  let qi = $state(0);
  const qslides = $derived(app.game.tiebreaker ? questionSlides(app.game.tiebreaker) : []);
  const at = $derived(Math.min(qi, Math.max(0, qslides.length - 1)));
  const qslide = $derived(qslides[at]);
  /** 📺 On stream › Show the question above the answer: its ▶ Preview draws the question's band, as the stage does. */
  const recap = $derived(app.game.settings.stream?.questionOnAnswer ? questionText(qslides.at(-1)) : '');
  let qField = $state<HTMLTextAreaElement>();
  // ---------- 🤫 Cards ----------
  // Its cards: slides only the tied players the host sends them to see, offered in the tiebreaker's box in play. Their
  // tabs come after the question slides (Question 1…n · 🤫 Card 1…k, or their names · Answer), as a Final's do.
  /** A card's tab is open (`tbSide` is kept for when another opens). */
  let onCard = $state(false);
  /** The card open (0: Card 1), kept while another tab is open. */
  let ci = $state(0);
  /** 📱 On their phone: the open card as a phone gets it, beside the slide. */
  let phoneView = $state(false);
  let bar = $state<ReturnType<typeof CardBar>>();
  let tabs = $state<ReturnType<typeof SlideTabs>>();
  let cardField = $state<HTMLTextAreaElement>();
  const cards = $derived(app.game.tiebreaker ? cardSlides(app.game.tiebreaker) : []);
  const cardAt = $derived(Math.min(ci, Math.max(0, cards.length - 1)));
  const card = $derived<ClueCard | undefined>(cards[cardAt]);
  /** The tab shown: a card's when there's one to show (deleted, undone: the question or the answer). */
  const shown = $derived<'q' | 'a' | 'card'>(onCard && card ? 'card' : tbSide);
  const cardPlace = (c: ClueCard): Place => ({ tab: 'tiebreaker', card: c.id });
  const openPlace = (): Place =>
    shown === 'card' && card
      ? cardPlace(card)
      : { tab: 'tiebreaker', side: tbSide, slide: tbSide === 'q' && at > 0 ? (qslides[at] as Partial<ExtraSlide> | undefined)?.id : undefined };
  /** A change to the cards as one named step; the card it returns opens (-1: none left, the question opens). */
  function cardStep(label: string, fn: () => number, notify = false): void {
    const tb = app.game.tiebreaker;
    if (!tb) return;
    const undoPlace = openPlace();
    const place = openPlace();
    const to = step(
      label,
      () => {
        const i = fn();
        const c = cardSlides(tb)[i];
        // (Filled in once it's made: the history reads the place after.)
        Object.assign(place, c ? cardPlace(c) : { tab: 'tiebreaker', side: 'q' });
        return i;
      },
      { place, undoPlace, notify },
    );
    if (to < 0) ((onCard = false), (tbSide = 'q'));
    else ((onCard = true), (ci = to));
  }
  /** ＋ 🤫 Card: a new card at the end, starting with the tied players, its words box ready to type in. */
  function newCardTab(): void {
    const tb = app.game.tiebreaker;
    if (!tb) return;
    cardStep(`Added card ${cards.length + 1} to the tiebreaker`, () => {
      const c = addCard(tb, 'playing');
      if (c) followClueText(app.game, [c]);
      return cardSlides(tb).length - 1;
    });
    void tick().then(() => cardField?.focus());
  }
  function deleteCardTab(): void {
    const tb = app.game.tiebreaker;
    if (!tb || !card) return;
    cardStep(`Deleted ${clueCardWords(card, cardAt)} of the tiebreaker`, () => deleteCard(tb, cardAt), true);
    if (!cardSlides(tb).length) void tabs?.focusTab();
  }
  function duplicateCardTab(): void {
    const tb = app.game.tiebreaker;
    if (!tb || !card) return;
    if (cards.length >= MAX_CARDS) return void toast(`The tiebreaker holds ${MAX_CARDS} cards`);
    cardStep(`Duplicated ${clueCardWords(card, cardAt)} of the tiebreaker`, () => duplicateCard(tb, cardAt));
  }
  function moveCardTab(d: -1 | 1): void {
    const tb = app.game.tiebreaker;
    if (!tb || !card || cardAt + d < 0 || cardAt + d >= cards.length) return;
    cardStep(`Moved ${clueCardWords(card, cardAt)} of the tiebreaker ${d < 0 ? 'earlier' : 'later'}`, () => moveCard(tb, cardAt, d));
  }
  /** Who the open card starts with in the tiebreaker's box. */
  function setGoesTo(to: CardGoesTo): void {
    const c = card;
    if (!c) return;
    step(`${clueCardWords(c, cardAt, true)} of the tiebreaker goes to ${tbGoesToLabel(to, false)}`, () => (c.to = to), { place: cardPlace(c) });
  }
  /** ⧉ Same as the answer: a copy of the answer slide on the open (empty) card, once. */
  function copyAnswer(): void {
    const tb = app.game.tiebreaker;
    const c = card;
    if (!tb || !c) return;
    step(`Copied the answer onto ${clueCardWords(c, cardAt)} of the tiebreaker`, () => cardFromAnswer(tb, c), { place: cardPlace(c) });
  }

  // An undo or redo here shows the side (and the slide), or the card, it changed.
  const handled = { seq: 0 };
  $effect(() => {
    const place = take(handled);
    if (place?.tab !== 'tiebreaker') return;
    if (place.card) {
      onCard = true;
      ci = Math.max(0, untrack(() => app.game.tiebreaker?.cards)?.findIndex((c) => c.id === place.card) ?? 0);
      return;
    }
    if (!place.side) return;
    onCard = false;
    tbSide = place.side;
    if (place.side === 'q') qi = place.slide ? Math.max(0, (app.game.tiebreaker?.extraSlides?.findIndex((s) => s.id === place.slide) ?? -1) + 1) : 0;
  });

  /** What tells the open slide apart, so the slide editor starts afresh on another one (the first one has no id). */
  const slideKey = $derived(slideKeyOf(shown === 'card' ? card : tbSide === 'q' ? qslide : undefined));
  // "This round" is the tiebreaker's own slides (it starts on questions + answers, as a Final's does); "the whole game"
  // is every clue's.
  const styleTargets = (el: TextEl, scope: string) => {
    const tb = app.game.tiebreaker;
    return !tb || scope.startsWith('game') ? textStyleTargets(app.game, null, el, scope.replace('round', 'game')) : ownTextTargets(tb, el, scope);
  };
</script>

<!-- (One box for the page: the slide refits as the fields above it grow or shrink, see fitheight.) -->
<div class="tb">
  <PageHeader title="Tiebreaker clue" sub="Optional. If players are tied for first at the end, the host can play this clue to settle it." />
  {#snippet toggle()}
    <label class="check">
      <input
        type="checkbox"
        checked={!!app.game.tiebreaker}
        onchange={(e) => {
          const on = e.currentTarget.checked;
          setTiebreaker(on);
          // Ticked: the keys go to its question, ready to type (the checkbox's page has gone).
          if (on) void tick().then(() => qField?.focus());
        }}
      /> Include a tiebreaker clue
    </label>
  {/snippet}
  {#if !app.game.tiebreaker}
    <!-- Off: what it is, with the switch that turns it on. -->
    <div class="empty">
      <span class="ic" aria-hidden="true">❓</span>
      <p><b>No tiebreaker in this game.</b></p>
      <p class="muted">
        When two or more players tie for first after the last round, the host can play one more clue (or roll off) to pick the winner. Without one here, the
        host can still roll off on the end screen.
      </p>
      {@render toggle()}
    </div>
  {:else}
    {@render toggle()}
    {@const tb = app.game.tiebreaker}
    <!-- Its options: ✍ the tied players type their answer on their phones (with multiple choice), and its ⏱️ Countdown. -->
    <div class="opts">
      <QuestionOptions
        q={tb}
        only={['everyone', 'countdown']}
        what="tiebreaker"
        everyoneWords="(the tied players type their answer on their phones)"
        everyoneTitle="✍ Everyone answers: the tied players type their answer on their phones (only you see them) instead of buzzing; ✔ crowns one, ✘ marks one wrong. Without phones it's answered out loud."
      />
    </div>
    {#if tb.everyone}
      <ChoicesEditor owner={tb} where={() => 'the tiebreaker'} place={{ tab: 'tiebreaker' }} />
    {/if}
    <!-- Quick text: the main text of each slide, so a plain tiebreaker never needs the canvas. -->
    <QuestionQuick
      kind="tb"
      {qslide}
      {at}
      count={qslides.length}
      qplaceholder="Type the tiebreaker question…"
      answer={tb.answerSlide}
      notes={tb}
      {card}
      {cardAt}
      oncopy={copyAnswer}
      bind:qField
      bind:cardField
    />
    <SlideTabs
      bind:this={tabs}
      holder={tb}
      bind:side={tbSide}
      bind:qi
      bind:ci
      bind:onCard
      what="the tiebreaker"
      place={(sd, slide) => ({ tab: 'tiebreaker', side: sd, slide })}
      cards={{
        list: cards,
        onadd: newCardTab,
        onname: () => void tick().then(() => bar?.focusName()),
        title: (c, i) =>
          `🤫 ${clueCardName(c, i)}: only the tied players you send it to see it, never on stream. It starts with ${tbGoesToLabel(c.to, false)}. F2: rename it`,
        place: (id) => ({ tab: 'tiebreaker', card: id }),
        onduplicate: duplicateCardTab,
        onmove: moveCardTab,
        ondelete: deleteCardTab,
        onsame: copyAnswer,
        onphone: () => (phoneView = !phoneView),
        phone: phoneView,
      }}
      onadded={() => void tick().then(() => qField?.focus())}
    />
    {#if shown === 'card' && card}
      <CardBar
        bind:this={bar}
        {card}
        index={cardAt}
        goesList={TB_GOES_TO}
        goesTo={tbGoesToLabel}
        goesTitle="Who this card starts with in the tiebreaker’s box: the tied players, or nobody until you choose one of them. Only the tied players can get it"
        question={qslides}
        answer={tb.answerSlide}
        bind:phoneView
        ongoes={setGoesTo}
        ondone={() => void tabs?.focusTab()}
      />
    {/if}
    <div class="card-edit">
      {#key slideKey}
        <SlideEditor
          coverable
          slide={shown === 'card' && card ? card : tbSide === 'q' ? qslide : tb.answerSlide}
          styletargets={styleTargets}
          stylescope="round-qa"
          quickfield={shown}
          placeholder={shown === 'card'
            ? 'Click to type what they’ll see'
            : tbSide === 'q'
              ? 'Click to type the tiebreaker question'
              : 'Click to type the tiebreaker answer'}
          badge={shown === 'card' && card
            ? `🤫 ${clip(clueCardName(card, cardAt), 16).toUpperCase()} · ONLY WHO YOU SEND IT TO SEES IT`
            : tbSide === 'a'
              ? 'ANSWER'
              : undefined}
          tabbed
          fitheight
          previewabove={shown === 'a' ? recap : ''}
        />
      {/key}
      {#if shown === 'card' && card && phoneView}<PhoneCardPreview game={app.game} {card} />{/if}
    </div>
    {#if shown === 'a' && recap}<RecapNote whose="Every answer" />{/if}
  {/if}
</div>

<style>
  /* The header and fields stay at the readable width of a page of settings; the slide under them fills the screen, as
     a slides round's does, never smaller than it is at that width (see FinalEditor). */
  .tb > :global(.page-header) {
    max-width: var(--page-width);
  }
  .tb {
    --fit-floor: var(--page-slide-width);
  }
  /* The slide editor takes the width 📱 On their phone leaves. */
  .card-edit {
    display: flex;
    gap: 8px;
    min-height: 420px;
  }
  .card-edit > :global(.se) {
    min-width: 0;
    flex: 1;
  }
  .opts {
    display: flex;
    gap: 12px;
    align-items: flex-end;
    flex-wrap: wrap;
    max-width: var(--page-width);
  }
  .opts :global(.check) {
    min-height: 31px;
  }
  .opts :global(input[type='number']) {
    width: 9ch;
  }
  .opts :global(.more-words) {
    font-size: 12px;
    opacity: 0.75;
  }
  .empty {
    max-width: 640px;
    margin-top: 8px;
    padding: 24px;
    border: 2px dashed var(--border);
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    text-align: center;
  }
  .empty p {
    margin: 0;
  }
  .empty .ic {
    font-size: 32px;
  }
</style>
