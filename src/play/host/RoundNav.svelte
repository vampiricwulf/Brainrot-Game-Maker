<!--
  ◀ Previous round, Next: <round> ▶ (or 🏆 Results ▶ after the last), and Go to round: quiet buttons at the end of the
  tools row. Leaving a round always asks first, in the panel's confirmation strip, its answers saying what they do ("12
  clues are left in Jeopardy! Go on to Double Jeopardy!? Keep playing / Next: Double Jeopardy! ▶"; an RPG or board-game
  round: "Leave Adventure for Board game?"; leave.ts), so a stray click or a double-click never jumps ahead on stream.
  Only a board played out goes on at once (the panel's blue button has the same name then, goon.ts), and a board game's
  race once a player stands on its one end space (▶ stays here, wearing the ring: the blue button is Next turn ▶ there).
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { isBoard, isSlides, playableClues, roundName, type Game, type Session } from '../../lib/model';
  import { slidePosition } from '../../lib/session';
  import { ROUND_MODES } from '../../lib/modes';
  import { hostAsk, offerMenu } from './slots.svelte';
  import { justShown } from './guard';
  import { secondClick } from '../../lib/oneshot';
  import { onVerb, rankPending } from './goon';
  import { leaveAsk } from './leave';
  import { app, clearToast, hint } from '../../lib/app.svelte';
  import { cardsHeld } from '../../lib/sentcards';
  import { raceWonNow } from '../../lib/boardgame';

  let {
    game,
    session,
    onprev,
    onnext,
    ongoto,
    unranked = [],
    ring = false,
  }: {
    game: Game;
    session: Session;
    onprev: () => void;
    onnext: () => void;
    ongoto?: (index: number) => void;
    /** 🏅 Ranked covers shown with no placements given (the check's unranked): leaving says so (an RPG round's too). */
    unranked?: { id: string; label: string }[];
    /** ▶ wears the ring the blue button wears (a board game's race won: HOST-UX-SPEC 3.2). It stays a click. */
    ring?: boolean;
  } = $props();

  const round = $derived(game.rounds[session.currentRound]);
  const board = $derived(!!round && isBoard(round));
  const left = $derived(round ? playableClues(round).filter((c) => !session.used[c.id]).length : 0);
  /** A slides round: where it is (null: one slide). */
  const slides = $derived(!!round && isSlides(round));
  const slidePos = $derived(slides ? slidePosition(session, game) : null);
  const lastSlide = $derived(slides && (!slidePos || slidePos.at >= slidePos.of));
  // (An RPG or board-game round has no clues to count: it's never "done", leaving it always asks. A slides round is done
  // on its last slide.)
  const done = $derived((board && !session.intro && left === 0) || lastSlide);
  /** A board game's race won (a player on its one end space): ▶ counts the round as done, it doesn't ask. */
  const raced = $derived(!!raceWonNow(game, session));
  const nextRound = $derived(game.rounds[session.currentRound + 1]);
  /** Where ▶ goes: the next round by its name, or null (the results). */
  const target = $derived(nextRound ? roundName(nextRound, session.currentRound + 1) : null);
  /** Its words: Next: <round> ▶, or 🏆 Results ▶ (one name, as the blue button's). */
  const nextLabel = $derived(onVerb(game, session.currentRound).label);

  // Clicks right after this row appears (e.g. the second half of a double-click on "Done ▶ board") are ignored.
  const shownAt = Date.now();
  /** Asking before moving on: to the next round (`'next'`), or to the round picked in Go to round (its index). */
  let asking = $state<'next' | number | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let picker = $state<HTMLSelectElement>();
  const setAsk = hostAsk();
  onDestroy(() => {
    clearTimeout(timer);
    if (asking !== null) setAsk(null);
  });

  // The stage's menu: back, and going on early (it asks first), as in this row. Played out, going on is the blue
  // button's step, first in the menu.
  offerMenu('board', () => [
    ...(app.test ? [] : [{ label: '◀ Previous round', disabled: session.currentRound === 0, onclick: onprev }]),
    ...(done ? [] : [{ id: 'nextround', label: nextLabel, hint: raced ? 'The race is won: it goes at once' : 'Asks first', onclick: next }]),
  ]);

  function next(): void {
    if (justShown(shownAt, Date.now(), 1)) return;
    if (done || raced) return onnext();
    ask('next');
  }

  /** ◀ Previous round goes at once: the second click of a double-click (on the new round's) isn't a second step. */
  function prev(e: MouseEvent): void {
    if (secondClick(e) || justShown(shownAt, Date.now(), e.detail)) return;
    onprev();
  }

  /**
   * A round picked in Go to round: at once when this one is played out, else asked like Next round. Picked with the
   * keys on the closed list (`keyed`: ↓, ↑ or a round's first letter, while someone only looks through it), it's held
   * there instead, the keys staying in the list, and asks only on Enter (hold).
   */
  function goto(i: number, keyed = false): void {
    unhold();
    if (i === session.currentRound) return;
    if (keyed) return hold(i);
    if (done) ongoto?.(i);
    else ask(i);
  }
  /** The last key on Go to round changed it by itself (not Enter or Space in its open list, nor Alt+↓ opening it). */
  let keyed = false;
  /** The round the keys moved the closed list to: nothing happens until Enter asks to go there (Esc or leaving it: back). */
  let held: number | null = null;

  /** What it says Enter does, while it's up. */
  let holdSay = '';
  /** ↓ or ↑ on the closed list: the round is only shown there, and a hint says what Enter does. */
  function hold(i: number): void {
    held = i;
    holdSay = `Enter: go to ${roundName(game.rounds[i], i)} (it asks first) · Esc: stay`;
    hint(holdSay);
  }
  /** Nothing held any more: its hint goes too (the question, or the list back on this round, says the rest). */
  function unhold(): void {
    held = null;
    if (app.toast === holdSay) clearToast();
  }
  /** Keys on the list: Enter asks about the round held there, Esc puts it back on this round. */
  function pickerKey(e: KeyboardEvent): void {
    if (held !== null && !e.altKey && (e.key === 'Enter' || e.key === 'Escape')) {
      e.preventDefault();
      e.stopPropagation();
      const i = held;
      unhold();
      if (e.key === 'Enter') ask(i);
      else if (picker) picker.value = String(session.currentRound);
      return;
    }
    keyed = !e.altKey && !['Enter', ' ', 'Tab'].includes(e.key);
  }
  /** The keys left the list with a round only held there: nothing happens, the list shows this round again. */
  function pickerBlur(): void {
    if (held === null) return;
    unhold();
    if (picker) picker.value = String(session.currentRound);
  }

  function stop(): void {
    asking = null;
    clearTimeout(timer);
    setAsk(null);
    // Cancel puts the list back on this round.
    if (picker) picker.value = String(session.currentRound);
  }

  /**
   * It goes after 4 s, unless someone is reading it, the pointer on it or the keyboard focus in it: then once they've
   * left it.
   */
  function lapse(): void {
    timer = setTimeout(() => (document.activeElement?.closest('.confirm') || document.querySelector('.confirm:hover') ? lapse() : stop()), 4000);
  }

  /**
   * What leaving the round takes along, said in its question: the 🎭 deal's cards and the 🤫 cards out that last until
   * the round ends ("The 🎭 Odd one out cards and 2 🤫 cards go with Round 1."), or ''. The round left is named, not
   * "it": after "Go to Round 2?", "it" would read as the round they're going to. Only the deal's name and a count: never
   * what's on a card, nor whose.
   */
  function goesWith(here: string): string {
    const held = cardsHeld(game, session).filter((c) => c.until === 'round');
    const deal = session.deal && held.some((c) => c.deal === session.deal!.id) ? `🎭 ${session.deal.name}` : '';
    const n = held.filter((c) => !c.deal).length;
    const cards = n ? `${n} 🤫 card${n === 1 ? '' : 's'}` : '';
    // (No full stop after a name that ends in its own: "go with Jeopardy!".)
    const end = `with ${here}${/[.!?]$/.test(here) ? '' : '.'}`;
    if (deal && cards) return `The ${deal} cards and ${cards} go ${end}`;
    if (deal) return `The ${deal} cards go ${end}`;
    return cards ? `The ${cards} out ${n === 1 ? 'goes' : 'go'} ${end}` : '';
  }

  function ask(what: 'next' | number): void {
    asking = what;
    clearTimeout(timer);
    lapse();
    const here = round ? roundName(round, session.currentRound) : 'this round';
    // The question says what leaving does, and its answers name it (leave.ts). A round picked in Go to round is named
    // (it may not be the next one). (A board played out only asks for a round picked with the arrow keys.)
    const q = leaveAsk({
      board,
      left,
      here,
      to: typeof what === 'number' ? roundName(game.rounds[what], what) : target,
      next: what === 'next' || what === session.currentRound + 1,
    });
    const also = [goesWith(here), ...unranked.map((u) => `${rankPending(u.label)}.`)].filter(Boolean).join(' ');
    setAsk({
      text: also ? `${q.text} ${also}` : q.text,
      ok: q.ok,
      cancel: q.cancel,
      onok: yes,
      oncancel: stop,
    });
  }

  function yes(): void {
    const what = asking;
    stop();
    if (what === 'next') onnext();
    else if (what !== null) ongoto?.(what);
  }
</script>

<div class="rn" data-round-nav>
  {#if app.test}
    <!-- ▶ Test this round: one round, nothing kept (🚪 Exit goes back to the editor). -->
    <span class="test" title="Only this round plays, and nothing is kept: 🚪 Exit goes back to the editor">🧪 Testing this round</span>
  {:else}
    <!-- (◀ alone on a narrow window and beside the stage, named in full: see HostPanel's .rn .word.) -->
    <button class="ghost" onclick={prev} disabled={session.currentRound === 0} title="Previous round">◀ <span class="word">Previous round</span></button>
  {/if}
  {#if ongoto && game.rounds.length > 2}
    <!-- Rounds can be played out of order: jump to any of them. -->
    <select
      class="pick"
      aria-label="Go to round"
      bind:this={picker}
      value={session.currentRound}
      onkeydown={pickerKey}
      onblur={pickerBlur}
      onpointerdown={() => (keyed = false)}
      onchange={(e) => goto(+e.currentTarget.value, keyed)}
    >
      <!-- (The name first, its sign after: typing a round's first letter goes to it.) -->
      {#each game.rounds as r, i (r.id)}
        <option value={i}>{roundName(r, i)} {ROUND_MODES[r.mode].icon}</option>
      {/each}
    </select>
  {/if}
  <!-- Played out, it's the blue button instead (one of them, not two): its room stays here, unseen, so ◀ Previous round
       and Go to round keep their places. (A round's long name is cut short, never its ▶: in full in its tooltip.) -->
  {#if !done}
    <button
      class="ghost next"
      class:ring
      onclick={next}
      title={`${nextLabel} · ${board ? `${left} clue${left === 1 ? '' : 's'} not played yet` : raced ? 'the race is won: it goes at once' : 'asks first'}`}
      >{#if target !== null}Next: <span class="nm">{target}</span> ▶{:else}{nextLabel}{/if}</button
    >
  {:else}
    <span class="next room" aria-hidden="true"
      >{#if target !== null}Next: <span class="nm">{target}</span> ▶{:else}{nextLabel}{/if}</span
    >
  {/if}
</div>

<style>
  /* (Never wider than the row it's in: on a 320px phone the round picker gets narrower, so ▶ stays whole and in sight.) */
  .rn {
    display: flex;
    gap: 6px;
    align-items: center;
    min-width: 0;
    max-width: 100%;
  }
  .test {
    font-size: 12px;
    padding: 2px 8px;
    border: 1px dashed var(--warn);
    border-radius: 999px;
    color: var(--warn);
    white-space: nowrap;
  }
  .pick {
    max-width: 180px;
    min-width: 0;
    flex: 0 1 auto;
    font-size: 12px;
  }
  /* (As wide as the button it keeps the place of.) */
  .room {
    visibility: hidden;
    padding: 6px 12px;
    border: 1px solid transparent;
    white-space: nowrap;
  }
  /* A round's long name on ▶ is cut short (…), as in Go to round, never "Next: " or its ▶, so on the board the tools
     and the round's ◀ / picker / ▶ stay on one line, as in a clue, and the stage keeps one size. Its room is what the
     name alone had before "Next: " came (about 2.6em less), so the row is no wider. Up to 1340px wide: room for 🔇 Stop
     sounds and the cards out beside 📊 Scoreboard (in DejaVu Sans, the widest font it's drawn in, the row needs 1330px
     with the longer cut). */
  .next .nm {
    display: inline-block;
    max-width: 8.9em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    vertical-align: bottom;
  }
  @media (max-width: 1340px) {
    .next .nm {
      max-width: 4.9em;
    }
  }
</style>
