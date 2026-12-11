<!--
  A Question's quick text fields (Question, with "(slide 2 of 3)" when it has more; Answer; the open 🤫 card's words;
  📝 Host notes): the main text of each slide, so a plain question never needs the canvas. One part for every place a
  Question is asked (a tile, the tiebreaker, a pop-up) and the Final, which shares the editor parts. With `plain` (a
  📽️ Just slides tile) the slide's box is Text and there's no Answer.
-->
<script lang="ts">
  import { editedGame } from '../../lib/app.svelte';
  import { clip } from '../../lib/buzzproto';
  import { followClueText } from '../../lib/cluetext';
  import { clueCardName, setSlideText, slideText, type ClueCard, type Slide } from '../../lib/model';
  import { slideHasContent } from '../../lib/usage';
  import SameAsAnswer from '../SameAsAnswer.svelte';

  let {
    kind,
    qslide,
    at,
    count,
    qplaceholder,
    answer,
    notes,
    notesField = 'notes',
    plain = false,
    card,
    cardAt = 0,
    oncopy,
    dir,
    hide = false,
    qField = $bindable(),
    aField = $bindable(),
    cardField = $bindable(),
  }: {
    /** Where it sits: a tile's modal, the Final's page or the tiebreaker's (each lays its boxes out its own way). */
    kind: 'clue' | 'final' | 'tb';
    /** The question slide open below, `at` of `count`. */
    qslide: Slide;
    at: number;
    count: number;
    qplaceholder: string;
    answer: Slide;
    /** What holds the 📝 notes. */
    notes: { hostNotes?: string };
    notesField?: string;
    /** Slides with nothing to answer (a 📽️ Just slides tile): no Answer box. */
    plain?: boolean;
    /** The 🤫 card open (or last opened), its box beside the answer's; `cardAt` its place. */
    card?: ClueCard;
    cardAt?: number;
    /** ⧉ Same as the answer, in an empty card's box (left out: not offered). */
    oncopy?: () => void;
    dir?: 'auto';
    /** One window mid-show (viewers see it): the answer and the notes are "••••" (still typable) until 🫣 Peek. */
    hide?: boolean;
    qField?: HTMLTextAreaElement;
    aField?: HTMLTextAreaElement;
    cardField?: HTMLTextAreaElement;
  } = $props();
</script>

<div class="quick {kind}" class:plain class:four={!!card}>
  <!-- (A question with several question slides: the one open below.) -->
  <label class="field">
    {plain ? 'Text' : 'Question'}{count > 1 ? ` (slide ${at + 1} of ${count})` : ''}
    <textarea
      bind:this={qField}
      {dir}
      data-field="q"
      rows="2"
      placeholder={qplaceholder}
      value={slideText(qslide)}
      oninput={(e) => setSlideText(qslide, e.currentTarget.value) && followClueText(editedGame(), [qslide])}></textarea>
  </label>
  {#if !plain}
    <label class="field">
      Answer (hidden until revealed)
      <textarea
        bind:this={aField}
        {dir}
        data-field="a"
        rows="2"
        placeholder="Type the answer…"
        style:-webkit-text-security={hide ? 'disc' : undefined}
        value={slideText(answer)}
        oninput={(e) => setSlideText(answer, e.currentTarget.value) && followClueText(editedGame(), [answer])}></textarea>
    </label>
  {/if}
  {#if card}
    <!-- (The card open, else the last one opened: Card 1 at first. A long name is cut: a modal's height is fixed.
         While it's empty, ⧉ Same as the answer sits in its box's corner.) -->
    <div class="cardq" class:empty={!slideHasContent(card)}>
      <label class="field">
        🤫 {clip(clueCardName(card, cardAt), 24)} words (only who you send it to sees them)
        <textarea
          bind:this={cardField}
          dir="auto"
          data-field="card"
          rows="2"
          placeholder="Type what they’ll see…"
          value={slideText(card)}
          oninput={(e) => setSlideText(card, e.currentTarget.value) && followClueText(editedGame(), [card])}></textarea>
      </label>
      {#if !slideHasContent(card) && oncopy}<SameAsAnswer {answer} {oncopy} />{/if}
    </div>
  {/if}
  <!-- (On the tiebreaker's page, across both columns: the rule the host judges by, say "closest without going over wins".) -->
  <label class="field notes">
    Host notes (off stream, except in a single window)
    <textarea
      rows={kind === 'tb' ? 1 : 2}
      data-field={notesField}
      style:-webkit-text-security={hide ? 'disc' : undefined}
      value={notes.hostNotes ?? ''}
      oninput={(e) => (notes.hostNotes = e.currentTarget.value)}></textarea>
  </label>
</div>

<style>
  .quick {
    display: grid;
    grid-template-columns: 1.3fr 1fr 1fr;
    gap: 12px;
    /* (The boxes line up at the bottom whatever their labels wrap to: a card's is long.) */
    align-items: end;
  }
  .quick.four {
    grid-template-columns: 1.2fr 1fr 1fr 1fr;
  }
  /* (No Answer box: no column for one.) */
  .quick.plain {
    grid-template-columns: 1.3fr 1fr;
  }
  .quick.plain.four {
    grid-template-columns: 1.3fr 1fr 1fr;
  }
  /* The Final's and the tiebreaker's stay at the readable width of a page of settings. */
  .quick.final,
  .quick.tb {
    max-width: var(--page-width);
  }
  .quick.final {
    margin-bottom: 12px;
  }
  .quick.tb {
    grid-template-columns: 1fr 1fr;
    align-items: normal;
    margin-top: 12px;
  }
  .quick.tb .notes {
    grid-column: 1 / -1;
  }
  /* An empty card's box holds ⧉ Same as the answer in its corner (SameAsAnswer). */
  .cardq {
    position: relative;
    display: flex;
    flex-direction: column;
  }
  .cardq.empty textarea {
    padding-bottom: 32px;
  }
  .quick textarea {
    resize: none;
    field-sizing: content;
    min-height: calc(2lh + 14px);
    max-height: calc(4lh + 14px);
  }
  @media (max-width: 900px) {
    .quick,
    .quick.four,
    .quick.plain,
    .quick.plain.four,
    .quick.tb {
      grid-template-columns: 1fr;
    }
  }
</style>
