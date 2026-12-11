<!--
  🤫 Cards › Out now, the cards out now (partner-clues spec §12.2): those sent from 🤫 Cards › Send a card or from a
  tile's or a Final's panel, each by the label the app gave it ("Card 2 → Ann · ✓ seen"), never what's on it, with
  ↻ Send again, ↩ Take back and the 📋 copy buttons. In one window this list is on stream: 🤫 Cards shows only how many
  are out, and Out now opens folded, unfolded only when the host asks for it. With the audience window open, a card from the editor's 🤫 Cards, a tile's or
  a Final's also says which it is. The open 🤝 partner clue's cards with any send are grouped under its tile
  ("🤝 Movies $200"), one row per card across its sends, as its 🤝 box's rows read them (its card names and who has it
  with their part are on stream in its box too): ↻ Send again, ↩ Take back and 📋 are that box's own verbs, and 📤 Send
  changes stays in the box.
-->
<script lang="ts">
  import { announce } from '../../lib/announce';
  import { cardsLeftOffSends, teamsOn } from '../../lib/buzz';
  import { phoneCan, retryFiles } from '../../lib/cardfiles.svelte';
  import {
    clueCardName,
    clueCardWords,
    finalName,
    isFinal,
    savedCardName,
    type Clue,
    type Game,
    type Id,
    type SentCard,
    type Session,
    type Slide,
  } from '../../lib/model';
  import { cardCopyText, cardRecipients, copyWordsText, markCopied, partnerRules, sendAgain, sendState, sentTo, sentWords, toName } from '../../lib/partner';
  import { cardLinks, cardWords, phoneCard } from '../../lib/phonecard';
  import { buzzerOn, remote, roomHasCards, roomHasFiles } from '../../lib/remote.svelte';
  import { outRows, sendCardAgain, sentSlide, sentToText, tileCard, wireId, type CardHolder, type OutRow } from '../../lib/sentcards';
  import { askedUp, clueNameHere, findClueRef } from '../../lib/session';
  import { copyText } from '../standings';
  import { canCopyPicture, copyCardPicture, hasPicture } from './cardcopy';
  import { leftLine, outRowLine, slowKinds, slowLine } from './cardrow';
  import ShrinkButton from './ShrinkButton.svelte';

  let {
    game,
    session,
    dual = false,
    ontakeback,
    onpartnertakeback,
  }: {
    game: Game;
    session: Session;
    dual?: boolean;
    ontakeback: (id: Id) => void;
    /** ↩ Take back a 🤝 partner clue's card (its id on the clue): from every phone, as its 🤝 box's ↩ does. */
    onpartnertakeback?: (card: Id) => void;
  } = $props();

  type PartnerRow = Extract<OutRow, { kind: 'partner' }>;
  /** The open partner clue's group: its rows, and its cards shown in the 🪟 card window (listed there too, display only). */
  type Group = { kind: 'group'; clue: Id; where: string; rows: PartnerRow[]; shown: SentCard[] };
  // (A 🎭 deal's cards are listed under 🎭 Deal…, counted, never one by one.)
  const rows = $derived(outRows(game, session));
  /**
   * What Out now shows, in the order sent: each card out, and the partner clue's group at the place of its first card
   * (its cards with any send; and one of them shown in the 🪟 card window, listed there too, as its own row stays).
   */
  const blocks = $derived.by((): (OutRow | Group)[] => {
    const out: (OutRow | Group)[] = [];
    const open = session.partner?.clue;
    const groupOf = (clue: Id): Group => {
      let g = out.find((b): b is Group => b.kind === 'group' && b.clue === clue);
      if (!g) {
        const ref = findClueRef(game, clue);
        g = { kind: 'group', clue, where: ref ? clueNameHere(game, session, ref, dual) : '', rows: [], shown: [] };
        out.push(g);
      }
      return g;
    };
    for (const r of rows) {
      if (r.kind === 'partner') {
        groupOf(r.clue).rows.push(r);
        continue;
      }
      out.push(r);
      const k = r.card.content;
      if (open && 'clue' in k && k.clue === open && r.card.until === 'tile') groupOf(open).shown.push(r.card);
    }
    return out;
  });
  const teams = $derived(buzzerOn(game.settings) && teamsOn(game.settings));
  const room = $derived(buzzerOn(game.settings) && !!remote.code && remote.status !== 'off' && remote.status !== 'error');
  const cardsOn = $derived(room && roomHasCards());
  const filesOn = $derived(cardsOn && roomHasFiles());
  /** What the phones can get (with files off, none from this computer). */
  const can = $derived(filesOn ? phoneCan(session) : { ...phoneCan(session), files: null });
  /**
   * The cards out that never reach a phone (their ids on the wire): more than the room takes, as a 🎭 deal handed out
   * before it took cards took them past that.
   */
  const leftOff = $derived(cardsOn ? cardsLeftOffSends(game, session) : new Set<string>());
  const LASTS: Record<SentCard['until'], string> = {
    round: 'until the round ends',
    tile: 'until the tile closes',
    host: 'until you take it back',
    ask: 'until the question is put away',
    tb: 'until ↩ Back to results',
  };
  /** A question pop-up's or the tiebreaker's card out: the question's name and the card's ("Riddle cat · Card 1"). */
  const questionFrom = (c: SentCard): string => {
    const a = c.until === 'ask' ? askedUp(session) : null;
    const list = c.until === 'tb' ? (game.tiebreaker?.cards ?? []) : a && a.id === c.ask ? (a.q.cards ?? []) : [];
    const i = list.findIndex((x) => x.id === c.card);
    const where = c.until === 'tb' ? 'Tiebreaker' : (a?.from ?? '');
    return i < 0 ? where : `${where} · ${clueCardName(list[i], i)}`;
  };
  /** How long a card lasts, in words: one that lasts a Final's round lasts "until the Final ends" (it names no card). */
  const lastsOf = (c: SentCard): string =>
    c.until === 'round' && isFinal(game.rounds.find((r) => r.id === c.round)) ? 'until the Final ends' : LASTS[c.until];
  /** Where a tile's or a Final's card is: its tile as the board says it ("Movies $200"), or the Final's name. */
  const holderWhere = (h: CardHolder): string => {
    if ('mode' in h) return finalName(h);
    const ref = findClueRef(game, h.id);
    return ref ? clueNameHere(game, session, ref, dual) : '';
  };

  function again(c: SentCard): void {
    const slide = sentSlide(game, c);
    if (slide) retryFiles(game, session, [slide]);
    if (sendCardAgain(game, session, c.id)) announce(`${c.label} sent again to ${sentToText(session, c.to, teams)}`);
  }
  /**
   * What of a card won't reach the phones, counted (never named, as in a tile's panel), and for a file that didn't go
   * up, what to do: the row would otherwise say "sent" and "✓ seen" while the phone waits for it.
   */
  function leftOf(slide: Slide): string {
    const left = phoneCard(game, slide, can).left;
    const line = leftLine(left);
    if (!line || !left.some((l) => l.why === 'failed')) return line;
    return `${line}: ↻ Send again tries again${hasPicture(game, slide) && canCopyPicture ? ', or 📋 Copy picture' : ''}`;
  }
  function copyWords(c: SentCard): void {
    const slide = sentSlide(game, c);
    if (!slide) return;
    const names = c.to.map((t) => sentToText(session, [t], teams));
    void copyText(copyWordsText(game, slide, c.label, names), `${c.label}’s words copied: paste them to ${names.join(', ')}`);
  }

  // ---------- A 🤝 partner clue's card: its 🤝 box's verbs ----------

  /** The partner clue a row's card is on. */
  const clueOf = (r: PartnerRow): Clue | undefined => {
    const h = tileCard(game, r.clue, r.card.id)?.holder;
    return h && !('mode' in h) ? h : undefined;
  };
  /** Who a partner card was sent to, each with their part ("Bob (describer)"): names and parts only. */
  function partnerWho(r: PartnerRow): string {
    const s = session.partner;
    const clue = clueOf(r);
    return s && clue ? sentWords(session, s, partnerRules(clue), r.card.id) : '';
  }
  /** ↻ Send again: under a new id, to everyone it's out to now, so a phone that came late gets it too. */
  function partnerAgain(r: PartnerRow): void {
    const s = session.partner;
    if (!s) return;
    retryFiles(game, session, [r.card]);
    if (sendAgain(session, s, r.card))
      announce(
        `${clueCardWords(r.card, r.n - 1, true)} sent again to ${sentTo(session, s, r.card.id)
          .map((t) => toName(session, t))
          .join(', ')}`,
      );
  }
  /** Who the 🤝 box's 📋 copies a card for (its chips now), noted so its 📋 mark agrees. */
  function partnerCopyFor(r: PartnerRow): string[] {
    const s = session.partner;
    if (!s) return [];
    const to = cardRecipients(session, s, r.card);
    markCopied(
      s,
      r.card.id,
      to.map((t) => t.seat),
    );
    return to.map((t) => toName(session, t));
  }
  function partnerCopyWords(r: PartnerRow, where: string): void {
    const names = partnerCopyFor(r);
    void copyText(
      cardCopyText(game, r.card, r.n, where, names),
      `${clueCardWords(r.card, r.n - 1, true)}’s words copied: paste them to ${names.join(', ') || 'them'}`,
    );
  }
  function partnerCopyPicture(r: PartnerRow): void {
    const names = partnerCopyFor(r);
    void copyCardPicture(game, r.card, clueCardWords(r.card, r.n - 1, true), names.join(', ') || 'them');
  }
  /** A card of the open partner clue shown in the 🪟 card window (a Card N row of its own): its name on the clue. */
  const shownName = (c: SentCard): string => {
    const k = c.content;
    const t = 'clue' in k ? tileCard(game, k.clue, k.card) : undefined;
    return t ? clueCardName(t.card, t.n - 1) : c.label;
  };
</script>

{#snippet plain(c: SentCard)}
  {@const slide = sentSlide(game, c)}
  {@const off = leftOff.has(wireId(c))}
  {@const state = outRowLine(game, session, { kind: 'card', card: c }, filesOn, leftOff, cardsOn)}
  {@const items = cardsOn && slide && !off ? phoneCard(game, slide, can).items : []}
  {@const left = cardsOn && slide && !off ? leftOf(slide) : ''}
  {@const slow = slowLine(slowKinds(items))}
  <div class="row" data-card-out={c.label} role="group" aria-label="{c.label} to {sentToText(session, c.to, teams)}: {state.text}">
    <b>{c.label}</b>
    <span aria-hidden="true">→</span>
    <span>{sentToText(session, c.to, teams)}</span>
    {#if dual && 'saved' in c.content}
      <!-- (Two windows only: in one, a 🤫 Card's name next to who got it would be on stream.) -->
      {@const id = c.content.saved}
      {@const i = game.cards?.findIndex((x) => x.id === id) ?? -1}
      {#if i >= 0}<span class="muted small" data-card-from>· 🤫 {savedCardName(game.cards![i], i)}</span>{/if}
    {:else if dual && (c.until === 'ask' || c.until === 'tb')}
      <!-- (Two windows only, as a tile's: its question's name and the card's.) -->
      {@const from = questionFrom(c)}
      {#if from}<span class="muted small" data-card-from>· {from}</span>{/if}
    {:else if dual && 'clue' in c.content}
      <!-- (Two windows only: in one, a card's name next to who got it would be on stream.) -->
      {@const t = tileCard(game, c.content.clue, c.content.card)}
      {#if t}<span class="muted small" data-card-from>· {holderWhere(t.holder)} · {clueCardName(t.card, t.n - 1)}</span>{/if}
    {/if}
    <span class="small" class:warn={state.warn} data-card-state>· {state.text}</span>
    <span class="muted small">· {lastsOf(c)}</span>
  </div>
  <!-- (🗜 Make smaller: the files of it that are big, or too big for the buzzer server, made smaller for phones.) -->
  {#if left}<div class="small warn"><span data-card-left={c.label}>{left}</span><ShrinkButton {game} {items} which="big" /></div>{/if}
  {#if slow}<div class="small muted"><span data-card-slow={c.label}>{slow}</span><ShrinkButton {game} {items} which="slow" /></div>{/if}
  <div class="row btns">
    {#if cardsOn && !off}
      <button
        class="small"
        onclick={() => again(c)}
        aria-label="Send {c.label} again"
        title="Sends it again under a new id: a phone that came late (a player on a new phone) gets it too">↻ Send again</button
      >
    {/if}
    <button class="ghost small" onclick={() => ontakeback(c.id)} aria-label="Take {c.label} back" title="Takes it off every phone it went to"
      >↩ Take back</button
    >
    {#if slide && (cardWords(slide) || cardLinks(game, slide).length)}
      <button
        class="small"
        onclick={() => copyWords(c)}
        aria-label="Copy {c.label}’s words"
        title="Copies “For … only” with the card’s words and links, to paste in a DM (nothing of it shows here)">📋 Copy words</button
      >
    {/if}
    {#if slide && hasPicture(game, slide) && canCopyPicture}
      <button class="small" onclick={() => copyCardPicture(game, slide, c.label, sentToText(session, c.to, teams))} aria-label="Copy {c.label}’s picture"
        >📋 Copy picture</button
      >
    {/if}
  </div>
{/snippet}

{#snippet partnerRow(r: PartnerRow, where: string)}
  {@const name = clueCardName(r.card, r.n - 1)}
  {@const who = partnerWho(r)}
  {@const off = r.sends.some((x) => leftOff.has(wireId(x)))}
  {@const st = session.partner ? sendState(session, session.partner, r.card) : 'unsent'}
  {@const state = outRowLine(game, session, r, filesOn, leftOff, cardsOn)}
  {@const items = cardsOn && !off ? phoneCard(game, r.card, can).items : []}
  {@const left = cardsOn && !off ? leftOf(r.card) : ''}
  {@const slow = slowLine(slowKinds(items))}
  <div class="row" data-partner-out={name} role="group" aria-label="{name} to {who}: {state.text}">
    <b>{name}</b>
    <span aria-hidden="true">→</span>
    <span>{who}</span>
    <span class="small" class:warn={state.warn} data-card-state>· {state.text}</span>
    <span class="muted small">· {LASTS.tile}</span>
  </div>
  {#if left}<div class="small warn"><span data-card-left={name}>{left}</span><ShrinkButton {game} {items} which="big" /></div>{/if}
  {#if slow}<div class="small muted"><span data-card-slow={name}>{slow}</span><ShrinkButton {game} {items} which="slow" /></div>{/if}
  <div class="row btns">
    {#if cardsOn && !off && (st === 'sent' || st === 'edited')}
      <button
        class="small"
        onclick={() => partnerAgain(r)}
        aria-label="Send {name} again"
        title="Sends it again under a new id, to everyone it's out to: a phone that came late (a player on a new phone) gets it too">↻ Send again</button
      >
    {/if}
    {#if onpartnertakeback}
      <button
        class="ghost small"
        onclick={() => onpartnertakeback(r.card.id)}
        aria-label="Take {name} back"
        title="Takes it off every phone it went to (its row in the 🤝 box reads not sent)">↩ Take back</button
      >
    {/if}
    {#if cardWords(r.card) || cardLinks(game, r.card).length}
      <button
        class="small"
        onclick={() => partnerCopyWords(r, where)}
        aria-label="Copy {name}’s words"
        title="Copies “For … only” with the card’s words and links, to paste in a DM (nothing of it shows here)">📋 Copy words</button
      >
    {/if}
    {#if hasPicture(game, r.card) && canCopyPicture}
      <button class="small" onclick={() => partnerCopyPicture(r)} aria-label="Copy {name}’s picture">📋 Copy picture</button>
    {/if}
  </div>
{/snippet}

<div class="out" data-cards-out>
  {#each blocks as b (b.kind === 'group' ? `g:${b.clue}` : b.kind === 'card' ? b.card.id : `p:${b.card.id}`)}
    {#if b.kind === 'card'}
      {@render plain(b.card)}
    {:else if b.kind === 'group'}
      <div class="group" role="group" aria-label="🤝 {b.where}" data-partner-group={b.clue}>
        <div class="head small">🤝 {b.where}</div>
        {#each b.rows as r (r.card.id)}
          {@render partnerRow(r, b.where)}
        {/each}
        <!-- (One shown in the 🪟 card window is a Card N row of its own, its buttons there: listed here too, as it is.) -->
        {#each b.shown as c (c.id)}
          <div class="row muted small" data-partner-shown={c.label}>
            {shownName(c)} → {sentToText(session, c.to, teams)} · shown in the 🪟 card window as {c.label}
          </div>
        {/each}
      </div>
    {/if}
  {:else}
    <div class="muted small">No cards out.</div>
  {/each}
  {#if !dual}
    <span class="exposed">⚠ Viewers can see this window: it says who got each card, never what’s on it.</span>
  {/if}
</div>

<style>
  .out {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .group {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-left: 6px;
    border-left: 2px solid rgba(255, 255, 255, 0.12);
  }
  .head {
    font-weight: 600;
  }
  .btns {
    padding-bottom: 6px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  }
  .small {
    font-size: 12px;
  }
  .warn {
    color: var(--warn);
  }
  .exposed {
    color: var(--warn);
    font-size: 12px;
  }
</style>
