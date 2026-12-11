<!--
  🤫 An open tile's own cards, on any tile but a partner clue (which hands its cards out in its Distribute list):
  partner-clues spec §11, §12.2, 🤫 Just you and 💡 Insider tip; or a Final's (FinalControls: from the wagers to the
  last reveal). Each card made in the editor's 🤫 Card tabs, with who it goes to (its Goes to: whoever picked it, a Daily
  Double's player, everyone else, everyone playing the Final; the chips change it), 📤 Send to their phones, then
  ↻ Send again and ↩ Take back (in 🤫 Cards › Out now too), or 📋 copying it to them, or 🪟 showing it in the card
  window open for one of them.
  Nothing goes until the host presses, and the tile or the Final plays as it always does. A tile's card sent here lasts
  until the tile closes; a Final's until the Final ends, and starts with everyone playing it (it follows the ticks until
  its chips are touched). A question pop-up's cards (`asked`: its Goes to, whoever set it off or everyone) go as a copy
  and last until it's put away; the tiebreaker's (`tied`) go to the tied players only, until ↩ Back to results. In one window this panel is on stream: it names and counts a card (its name is the host's,
  "Card 2" when it has none), never says what's on it, nor names its pictures.
-->
<script lang="ts">
  import { app, toast } from '../../lib/app.svelte';
  import { announce } from '../../lib/announce';
  import { cardsFullText, cardsLeftOffSends, roomCardsFull, teamsOn } from '../../lib/buzz';
  import { cardWindow } from '../../lib/cardwindow.svelte';
  import { phoneCan, retryFiles } from '../../lib/cardfiles.svelte';
  import { textOn } from '../../lib/colors';
  import {
    cardSlides,
    clueCardName,
    clueCardWords,
    finalName,
    type CardGoesTo,
    type CardTo,
    type Clue,
    type ClueCard,
    type ClueRef,
    type AskedQuestion,
    type FinalRound,
    type Game,
    type Id,
    type SentCard,
    type Session,
  } from '../../lib/model';
  import { askGoesToLabel, cardCopyText, cardSummary, finalGoesToLabel, tbGoesToLabel, tileGoesToLabel } from '../../lib/partner';
  import { cardLinks, cardWords, phoneCard } from '../../lib/phonecard';
  import { buzzerOn, remote, roomHasCards, roomHasFiles } from '../../lib/remote.svelte';
  import { askRecipients, cardsOut, finalRecipients, sendCard, sendCardAgain, sentToText, tbRecipients, tileRecipients, wireId } from '../../lib/sentcards';
  import { askedSaid, clueNameSeen, tbTag } from '../../lib/session';
  import { copyText } from '../standings';
  import { canCopyPicture, copyCardPicture, hasPicture } from './cardcopy';
  import { leftLine, sentLine, slowKinds, slowLine } from './cardrow';
  import ShrinkButton from './ShrinkButton.svelte';
  import { offerExposed } from './slots.svelte';
  import { recipientsOf, toggleRecipient } from './tilecardpicks.svelte';

  let {
    game,
    session,
    clue,
    final,
    tile,
    asked,
    tied,
    ontakeback,
    ring = null,
  }: {
    game: Game;
    session: Session;
    /** The tile that's open (not a partner clue); or `final`. */
    clue?: Clue;
    /** The Final being played: its cards (FinalControls, from the wagers to the last reveal). */
    final?: FinalRound;
    /** With `final`: it's a 💰 Everyone wagers tile that is up (session.ts wagerTile), here. Its cards last until it closes. */
    tile?: ClueRef;
    /** A question pop-up up: its Question's cards (as it was asked). */
    asked?: AskedQuestion;
    /** The tiebreaker: the tied players (its cards go to them only). */
    tied?: Id[];
    /** ↩ Take back: the card goes from every phone it was sent to. */
    ontakeback: (id: Id) => void;
    /** The box button that wears the ring ('card:<id>': that card's 📤 Send is due before 👁 Reveal answer). */
    ring?: string | null;
  } = $props();

  /** Whose cards: the tile's, the Final's, a pop-up's or the tiebreaker's (exactly one is given): its id here. */
  const holderId = $derived(final ? final.id : asked ? `ask:${asked.id}` : tied ? tbTag(session) : clue!.id);
  const cards = $derived(final ? cardSlides(final) : asked ? (asked.q.cards ?? []) : tied ? (game.tiebreaker?.cards ?? []) : cardSlides(clue!));
  /** A pop-up's or the tiebreaker's: each card goes as a copy (`card`: its id on the Question). */
  const copied = $derived(!!asked || !!tied);
  const until = $derived<SentCard['until']>(final ? (tile ? 'tile' : 'round') : asked ? 'ask' : tied ? 'tb' : 'tile');
  const lasts = $derived(
    final && !tile ? 'until the Final ends' : asked ? 'until the question is put away' : tied ? 'until ↩ Back to results' : 'until the tile closes',
  );
  /** Who can get one: on the tiebreaker the tied players only. */
  const chipPlayers = $derived(tied ? session.players.filter((p) => tied.includes(p.id)) : session.players);
  /**
   * During a Final's wagers, and its question while phones take answers, a card sits above the wager or answer box on
   * the phone: more than one or two push the box down, past the bottom of the screen.
   */
  const boxUp = $derived(
    !!final && (session.finalStep === 'wagers' || (session.finalStep === 'question' && !!session.final?.answers && !session.final.answersLocked)),
  );
  const aside = $derived(boxUp ? ' (on their phone it sits above the wager or answer box: one or two per player keep the box in sight)' : '');
  const teams = $derived(buzzerOn(game.settings) && teamsOn(game.settings));
  /** A buzzer room is open for this game. */
  const room = $derived(buzzerOn(game.settings) && !!remote.code && remote.status !== 'off' && remote.status !== 'error');
  /** Its phones get the cards the host sends (else the host copies them: 📋). */
  const cardsOn = $derived(room && roomHasCards());
  const filesOn = $derived(cardsOn && roomHasFiles());
  /** An older buzzer server: no cards on phones, the host copies them. */
  const older = $derived(room && remote.status === 'online' && !roomHasCards());
  const phones = $derived(new Set(app.live.phones ?? []));
  /** Where its cards are from, on the words copied for a player (a tile's value not while it's hidden). */
  const where = $derived(
    tile
      ? clueNameSeen(game, session, tile)
      : final
        ? finalName(final)
        : asked
          ? askedSaid(asked)
          : tied
            ? 'the tiebreaker'
            : session.currentClue
              ? clueNameSeen(game, session, session.currentClue)
              : '',
  );
  const can = $derived(phoneCan(session));

  /** Who a card starts with: its Goes to on the tile, or on a Final everyone playing it (the wager screen's ticks, now). */
  const starts = (card: ClueCard): CardTo[] =>
    final ? finalRecipients(session, card) : asked ? askRecipients(session, card) : tied ? tbRecipients(session, tied, card) : tileRecipients(session, card);
  /** Its Goes to in words. */
  const startsWith = (to: CardGoesTo): string =>
    final ? finalGoesToLabel(to) : asked ? askGoesToLabel(to) : tied ? tbGoesToLabel(to) : tileGoesToLabel(clue!.type, to);
  /**
   * Who a card goes to: who the host chose (the chips), else its Goes to. Kept in tilecardpicks.svelte.ts, so the
   * check before going on knows it with the controls hidden too.
   */
  const recipients = (card: ClueCard): CardTo[] => recipientsOf(session, holderId, card, () => starts(card)).filter((t) => !tied || tied.includes(t.seat));
  const toggle = (card: ClueCard, id: Id): void => toggleRecipient(holderId, card, recipients(card), id);
  /** The card's latest send that's out now (from here, or 🤫 Send a card…). */
  const sentOf = (card: ClueCard): SentCard | undefined =>
    [...cardsOut(game, session)]
      .reverse()
      .find((c) =>
        copied ? c.until === until && c.card === card.id : !c.partner && 'clue' in c.content && c.content.clue === holderId && c.content.card === card.id,
      );

  /** Phones get cards, and the buzzer room has all it takes: ↩ Take one back first (the 🪟 card window has no limit). */
  const full = $derived(cardsOn && roomCardsFull(game, session));
  /** The cards out that never reach a phone (their ids on the wire): more than the room takes (see CardsOut). */
  const leftOff = $derived(cardsOn ? cardsLeftOffSends(game, session) : new Set<string>());
  /**
   * 📤 Send: this card to its players' phones now, until the tile closes (a Final's: until the Final ends). `to`: 🪟 Show,
   * to the card window's player alone (no phones get cards).
   */
  function send(card: ClueCard, i: number, to = recipients(card)): void {
    const over = cardsOn && roomCardsFull(game, session);
    if (over) return toast(cardsFullText(game, session), 4000);
    // (A copy of what's on it: never its name, Goes to or line, which phones never get.)
    const content: SentCard['content'] = copied ? { slide: { background: card.background, elements: card.elements } } : { clue: holderId, card: card.id };
    const c = sendCard(game, session, { to, content, until, ...(copied ? { card: card.id } : {}) }, Date.now(), over);
    if (!c) return toast(`Choose who gets ${clueCardWords(card, i)} first`);
    announce(`${clueCardWords(card, i, true)} ${cardsOn ? 'sent to' : 'shown in the 🪟 card window to'} ${sentToText(session, c.to, teams)}`);
  }
  /** The card window is open for one of a card's players (a whole seat): 🪟 Show puts it there. */
  const windowSeat = (to: CardTo[]): Id | null => (cardWindow.open && cardWindow.seat && to.some((t) => t.seat === cardWindow.seat) ? cardWindow.seat : null);
  const nameOf = (id: Id) => session.players.find((p) => p.id === id)?.name ?? '?';
  /** ↻ Send again: under a new id, so a phone that came late (a new phone for the seat) gets it too. */
  function again(c: SentCard, card: ClueCard, i: number): void {
    retryFiles(game, session, [card]);
    if (sendCardAgain(game, session, c.id)) announce(`${clueCardWords(card, i, true)} sent again to ${sentToText(session, c.to, teams)}`);
  }
  /**
   * 📋 Copy words: the card's words and links, named for who they're for (by its place, never its name). Nothing of it
   * shows on screen.
   */
  function copyWords(card: ClueCard, i: number, to: CardTo[]): void {
    const names = to.map((t) => sentToText(session, [t], teams));
    void copyText(cardCopyText(game, card, i + 1, where, names), `${clueCardWords(card, i, true)}’s words copied: paste them to ${names.join(', ') || 'them'}`);
  }

  // One window: the status line's ⚠ Viewers see this chip says what viewers can read here.
  offerExposed(
    () =>
      `⚠ Viewers can see this window: they can read a card’s name here, never what’s on it${app.playerOnly ? '' : ' (check the cards in the editor’s 🤫 Card tabs)'}.`,
  );
</script>

{#snippet chip(card: ClueCard, i: number, id: Id, on: boolean)}
  {@const p = session.players.find((x) => x.id === id)}
  {@const nophone = cardsOn && !phones.has(id)}
  <button
    class="chip"
    style:border-color={p?.color}
    style:background={on ? p?.color : undefined}
    style:color={on ? textOn(p?.color ?? '#888') : undefined}
    aria-pressed={on}
    aria-label="{clueCardWords(card, i, true)} to {p?.name}{nophone ? ' (no phone here)' : ''}"
    title={nophone
      ? `${p?.name} has no phone here: copy the card to ${teams ? 'the team' : 'them'} (📋), or show it in the 🪟 card window`
      : teams
        ? `Every phone on ${p?.name} gets it`
        : undefined}
    onclick={() => toggle(card, id)}
  >
    {p?.name}{#if on}&nbsp;✓{/if}{#if nophone}<span class="part" aria-hidden="true">📵</span>{/if}
  </button>
{/snippet}

<div
  class="tilecards"
  data-tile-cards={final || copied ? undefined : true}
  data-final-cards={final ? true : undefined}
  data-ask-cards={asked ? true : undefined}
  data-tb-cards={tied ? true : undefined}
>
  <div class="row">
    {#if final}
      <b>🤫 This {tile ? 'tile' : 'Final'}’s cards</b>
      <span class="muted small">only who you send one to sees it, {lasts}</span>
    {:else if asked}
      <b>🤫 This question’s cards</b>
      <span class="muted small">only who you send one to sees it, until the question is put away</span>
    {:else if tied}
      <b>🤫 The tiebreaker’s cards</b>
      <span class="muted small">only the tied players can get one, until ↩ Back to results</span>
    {:else}
      <b>🤫 This tile’s cards</b>
      <span class="muted small">only who you send one to sees it; the tile plays as usual</span>
    {/if}
  </div>
  {#each cards as card, i (card.id)}
    {@const n = i + 1}
    {@const w = clueCardWords(card, i)}
    {@const nm = clueCardName(card, i)}
    {@const out = sentOf(card)}
    {@const to = out ? out.to : recipients(card)}
    {@const off = !!out && leftOff.has(wireId(out))}
    {@const copying = !cardsOn || off || to.some((t) => !phones.has(t.seat))}
    {@const copyable = !!cardWords(card) || cardLinks(game, card).length > 0}
    {@const pc = cardsOn ? phoneCard(game, card, filesOn ? can : { ...can, files: null }) : null}
    {@const left = pc ? leftLine(pc.left) : ''}
    {@const slow = pc ? slowLine(slowKinds(pc.items)) : ''}
    {@const state = out ? sentLine(game, session, out, filesOn, off, cardsOn) : null}
    <div
      class="row card"
      data-tile-card={n}
      role="group"
      aria-label="{clueCardWords(card, i, true)}: {state ? `${out?.label}, ${state.text}` : cardsOn ? 'not sent' : sentToText(session, to, teams)}"
    >
      <b class="cname" title={nm}>{nm}</b>
      <span class="muted small">· {cardSummary(game, card)}</span>
      <span aria-hidden="true">→</span>
      {#if out && state}
        <span>{sentToText(session, out.to, teams)}</span>
        <!-- (Without phones, an orange row is a card changed in the editor since: it's out of the window, and says what to do.) -->
        <span class="small" class:warn={state.warn} data-card-state
          >· {cardsOn || state.warn ? state.text : 'in the 🪟 card window'} · listed as {out.label}</span
        >
      {:else}
        {#each chipPlayers as p (p.id)}
          {@render chip(
            card,
            i,
            p.id,
            to.some((t) => t.seat === p.id),
          )}
        {/each}
        {#if !to.length}<span class="muted small" title="It starts with {startsWith(card.to)}">nobody yet</span>{/if}
      {/if}
      <span class="spacer"></span>
      {#if cardsOn}
        {#if out}
          {#if !off}<button
              class="small"
              onclick={() => again(out, card, i)}
              aria-label="Send {w} again"
              title="Sends it again under a new id: a phone that came late (a player on a new phone) gets it too, with what’s on the card now"
              >↻ Send again</button
            >{/if}
          <button class="ghost small" onclick={() => ontakeback(out.id)} aria-label="Take {w} back" title="Takes it off every phone it went to"
            >↩ Take back</button
          >
        {:else}
          <button
            class="small"
            class:ring={ring === `card:${card.id}`}
            data-box="card:{card.id}"
            onclick={() => send(card, i)}
            disabled={!to.length || full}
            aria-label="Send {w}"
            title={full
              ? cardsFullText(game, session)
              : to.length
                ? `Sends it to ${sentToText(session, to, teams)} now, ${lasts}${aside}`
                : 'Choose who gets it first'}>📤 Send</button
          >
        {/if}
      {:else if out}
        <button class="ghost small" onclick={() => ontakeback(out.id)} aria-label="Take {w} back" title="Takes it out of the 🪟 card window">↩ Take back</button
        >
      {:else if windowSeat(to)}
        {@const seat = windowSeat(to)!}
        <button
          class="small"
          onclick={() => send(card, i, [{ seat }])}
          aria-label="Show {w} to {nameOf(seat)}"
          title="Shows it in the 🪟 card window, to {nameOf(seat)} alone, {lasts}">🪟 Show {nameOf(seat)}</button
        >
      {/if}
      {#if copying}
        <button
          class="small"
          onclick={() => copyWords(card, i, to)}
          disabled={!to.length || !copyable}
          title={!to.length
            ? 'Choose who gets it first'
            : copyable
              ? 'Copies “For … only” with the card’s words and links, to paste in a DM'
              : 'This card has no words or links: 📋 Copy picture'}>📋 Copy words</button
        >
      {/if}
      {#if hasPicture(game, card) && canCopyPicture && (copying || !!left)}
        <button
          class="small"
          onclick={() => copyCardPicture(game, card, clueCardWords(card, i, true), sentToText(session, to, teams))}
          disabled={!to.length}
          title="Copies the card’s picture, to paste in a DM">📋 Copy picture</button
        >
      {/if}
    </div>
    <!-- (🗜 Make smaller: the files of it that are big, or too big for the buzzer server, made smaller for phones.) -->
    {#if left}<div class="small warn left"><span data-card-left={n}>{left}</span><ShrinkButton {game} items={pc?.items ?? []} which="big" /></div>{/if}
    {#if slow}<div class="small muted"><span data-card-slow={n}>{slow}</span><ShrinkButton {game} items={pc?.items ?? []} which="slow" /></div>{/if}
  {/each}
  {#if full && cards.some((c) => !sentOf(c))}<div class="small warn" data-cards-full>{cardsFullText(game, session)}</div>{/if}
  {#if older}<span class="muted small">This buzzer server is older: copy the cards to them (📋).</span>{/if}
</div>

<style>
  .tilecards {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    border: 1px solid #8a6bd1;
    border-radius: 8px;
    background: rgba(138, 107, 209, 0.1);
  }
  .card {
    padding-top: 4px;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
  }
  /* (A long name is cut: the tooltip has it whole.) */
  .cname {
    max-width: 22ch;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chip {
    border-width: 2px;
    padding: 2px 8px;
    font-size: 12px;
  }
  .part {
    margin-left: 4px;
    font-size: 12px;
    opacity: 0.8;
  }
  .small {
    font-size: 12px;
  }
  .warn {
    color: var(--warn);
  }
</style>
