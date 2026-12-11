<!--
  A 🤫 card's bar (a tile's, in the clue editor; a Final's, in its editor): its Card name (the host's own: phones never
  get it), who it starts with, a note when it shows the answer, and 📱 On their phone (🗑 Delete card is with the card's
  other buttons, right after the tabs; ⧉ Same as the answer is in an empty card's words box). Typing the name is one
  undo step (the watcher names it "Renamed card “…”"); Enter in it goes back to the card's tab.
-->
<script lang="ts">
  import { editedGame } from '../lib/app.svelte';
  import { CARD_NAME_MAX, clueCardWords, type CardGoesTo, type ClueCard, type Slide } from '../lib/model';
  import { sameAsAnswer, setCardName } from '../lib/partner';
  import { slideHasContent } from '../lib/usage';
  import { nameGivesAway } from '../lib/validate';

  let {
    card,
    index,
    goesList,
    goesTo,
    goesTitle,
    question,
    answer,
    phoneView = $bindable(false),
    phoneOff = false,
    ongoes,
    ondone,
  }: {
    card: ClueCard;
    /** Its place (0: Card 1): the name's placeholder and fallback. */
    index: number;
    goesList: CardGoesTo[];
    goesTo: (to: CardGoesTo, long?: boolean) => string;
    /** Goes to's tooltip (a tile's or a Final's words). */
    goesTitle: string;
    /**
     * Its tile's or Final's question slides: what the name mustn't repeat either (a Final's cards, and a Daily Double's,
     * are in the host panel before its question is shown).
     */
    question: Slide[];
    /** Its tile's or Final's answer slide (whether the card shows it, and what the name mustn't repeat). None on a tile with no answer step. */
    answer?: Slide;
    phoneView: boolean;
    /** 📱 On their phone is off: viewers see this window (it would name the card's files on stream). */
    phoneOff?: boolean;
    ongoes: (to: CardGoesTo) => void;
    /** Enter in the Card name box: done naming it (the focus goes back to its tab). */
    ondone: () => void;
  } = $props();
  const uid = $props.id();

  let nameBox = $state<HTMLInputElement>();
  /** F2 or a double-click on its tab: the name box, its text selected. */
  export function focusName(): void {
    nameBox?.focus();
    nameBox?.select();
  }
  /** Its name repeats what's on it, the question or the answer: in one window viewers read a card's name in the host panel. */
  const repeats = $derived(nameGivesAway(editedGame(), card, answer ? [...question, answer] : question));
  const note = $derived(
    `For you to tell the cards apart: its tab, the host panel, 🤫 Cards and the checklist show it instead of “Card ${index + 1}”. Phones never get it, nor 📋 Copy words. In one window viewers can read it in the host panel: call it what it’s for (“Clue tip”, “Leader’s hint”), never what’s on it. F2 on its tab comes here.`,
  );
</script>

<!-- Its name, who it starts with (it can go to anyone when it's handed out), and whether it shows the answer. -->
<div class="cardbar row" role="group" aria-label={clueCardWords(card, index, true)}>
  <label class="check name" title={note}>
    Card name
    <input
      bind:this={nameBox}
      data-field="card-name"
      maxlength={CARD_NAME_MAX}
      placeholder="Card {index + 1}"
      aria-describedby="card-name-note-{uid}"
      value={card.name ?? ''}
      oninput={(e) => setCardName(card, e.currentTarget.value)}
      onkeydown={(e) => {
        if (e.key !== 'Enter' || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
        e.preventDefault();
        ondone();
      }}
    />
  </label>
  <!-- (Hidden: read once, as the box's description, never again on its own in browse mode.) -->
  <span hidden id="card-name-note-{uid}">{note}</span>
  <label class="check" title={goesTitle}>
    Goes to
    <select value={goesList.includes(card.to) ? card.to : 'nobody'} onchange={(e) => ongoes(e.currentTarget.value as CardGoesTo)}>
      {#each goesList as to (to)}<option value={to}>{goesTo(to)}</option>{/each}
    </select>
  </label>
  {#if answer && slideHasContent(card) && sameAsAnswer({ answerSlide: answer }, card)}
    <span class="hint">This card shows the answer: whoever you send it to sees it</span>
  {/if}
  <!-- (Always there, so a screen reader hears the line when it shows; on a line of its own under the rest.) -->
  <span role="status" class="said"
    >{#if repeats}<span class="small info" data-name-repeats
        >ℹ Its name repeats what’s on the card{answer ? ', the question or the answer' : ' or the tile’s slides'}: in one window viewers can read a card’s name
        in the host panel</span
      >{/if}</span
  >
  <!-- (At the end of the bar: when it wraps, it goes to the next line, still at its end.) -->
  <span class="end">
    <button
      class="small"
      class:on={phoneView && !phoneOff}
      aria-pressed={phoneView && !phoneOff}
      disabled={phoneOff}
      onclick={() => (phoneView = !phoneView)}
      title={phoneOff
        ? 'Viewers see this window, so the card isn’t drawn as a phone gets it here (it names its files): see it in the editor or with an audience window'
        : 'The card exactly as a player’s phone gets it: its words, then its pictures and videos one under another, and what won’t reach a phone. It goes only to the phones you send it to, never on stream, and nothing goes until you send it. The buzzer server keeps it until the tile closes (a Final’s: until the Final ends) or you take it back, its pictures and videos up to 10 minutes longer; a partner clue’s ⇡ Get it ready puts them there before you send, where no phone can get them. Without a phone, you copy it to them (📋).'}
      >📱 On their phone</button
    >
  </span>
</div>

<style>
  .cardbar {
    padding: 4px 0;
  }
  .name input {
    width: 16ch;
  }
  .end {
    display: flex;
    gap: 8px;
    margin-left: auto;
  }
  .said:not(:empty) {
    flex-basis: 100%;
    order: 1;
  }
  .info {
    color: var(--muted);
  }
</style>
