<!--
  Answers players type on their phone, which only the host sees, here: a ✍ clue's (everyone), the Final's (its
  players), or a 🤝 partner clue's typed guesses (its guessers in their side's order, no ✔ / ✘: the words wait for its
  answer, wordsUp, then show whole, the 🤝 box scrolling; a racer judged with no guess in reads as none; it never says
  locked). On a ✍ clue ✔ / ✘ on each marks it right or wrong (the clue's value, as ＋ Award / − Deduct would), once per
  player; Ctrl+Z takes one back. In a single window (viewers see this panel) only who has answered shows until the
  answer is up, in the rows (and with the room) the words then take, so the stage on stream keeps its size; then the
  words, to judge, in that room (long ones scroll). The Final's stay hidden there until each is revealed (hideUntilShown), on one line.
  Multiple choice: each pick by its letter, how many picked each (where the words show, never in the head's status, so
  a screen reader doesn't read a tally after every pick), and once the answers are locked ✔ Judge all, by the choice
  marked ✔ Right (Enter too, with nobody selected: its ⏎ shows then).
-->
<script lang="ts">
  import { textOn } from '../../lib/colors';
  import type { Session } from '../../lib/model';
  import { choiceCounts, countsLine, judgeAllPlan, letter, matchChoice, pickLabel, rightChoice, type UsableChoice } from '../../lib/choices';
  import { answerRows, answersBoxWords, judgedOn, phoneAnswers, stillAnswering } from './goon';
  import { autoSentMark } from '../../lib/buzz';
  import type { AutoSent } from '../../lib/buzzproto';
  import { offerExposed } from './slots.svelte';

  let {
    session,
    players,
    answers,
    title = '✍ Everyone answers',
    clueId,
    phones = [],
    open,
    dual = true,
    hideUntilShown = false,
    onjudge,
    choices = [],
    note = '',
    onjudgeall,
    onwall,
    enterJudges = false,
    ring = false,
    worth = '',
    loses = '',
    teams = false,
    answerUp,
    won = null,
    oneWinner = false,
    wordsUp,
    neverLocks = false,
    closed = [],
    asGiven = false,
  }: {
    session: Session;
    /** Who answers (ids), in the players' order (or, `asGiven`, in the order wanted). */
    players: string[];
    /**
     * What their phones sent, by player (teams: `by`, who on it sent it; `pick`: the choice picked; `auto`: typed and
     * not sent, the phone sent it by itself: marked ⏱️, in one window too, never with its words there).
     */
    answers: Record<string, { text: string; by?: string; pick?: string; auto?: AutoSent }>;
    title?: string;
    /** A ✍ clue: its judgments are in the score log under it. */
    clueId?: string;
    /** The players with a phone connected now. */
    phones?: string[];
    /** Phones can still send (the answer isn't on screen). */
    open: boolean;
    /** An audience window is open: this panel is off stream. */
    dual?: boolean;
    /** The Final: in a single window the words stay hidden after the answer shows too (each shows as it's revealed). */
    hideUntilShown?: boolean;
    /** ✔ / ✘ on each (none without it). */
    onjudge?: (playerId: string, sign: 1 | -1) => void;
    /** Multiple choice: the usable ones (choices.ts usableChoices), lettered as the phones letter them. */
    choices?: UsableChoice[];
    /** Said under the head (a buzzer server that can't show the choices). */
    note?: string;
    /** ✔ Judge all (once the answers are locked, with a choice marked ✔ Right). */
    onjudgeall?: () => void;
    /**
     * A ✍ clue: 📺 Show their answers on the stage once the answer is up (names: with who wrote each), or, null, off it again.
     * (Not the Final's: its answers go up one by one.)
     */
    onwall?: (names: boolean | null) => void;
    /** Nobody is selected: Enter is ✔ Judge all (its button shows ⏎). */
    enterJudges?: boolean;
    /** What a ✔ gives and a ✘ takes ("$200"), for their words: the same as the score chips' quick ✔ / ✘. */
    worth?: string;
    /** What a ✘ takes, when not `−worth` ("$0": Misses cost nothing). */
    loses?: string;
    /** ✔ Judge all is the next thing to do before ▦ Done ▶ board: it wears the ring. */
    ring?: boolean;
    /** Phone buzzer teams: each player is a team (“1 of 2 teams answered”). */
    teams?: boolean;
    /** Its answer is on screen now (left out: the open clue's, session.revealed): a question pop-up's, the tiebreaker's. */
    answerUp?: boolean;
    /** The tiebreaker's winner, crowned with no score event: judged right. */
    won?: string | null;
    /** The tiebreaker: ✔ Judge all never crowns several (judgeAllPlan's oneWinner). */
    oneWinner?: boolean;
    /**
     * In one window the words show while this holds, and hide again when it doesn't (a 🤝 partner clue: its answer is
     * on screen; its ask closes at the verdict, before that). Left out: once the answers close (goon.ts answersBoxWords).
     */
    wordsUp?: boolean;
    /** The heading never says "locked…" (a partner guess never locks: hiding the answer again reopens it). */
    neverLocks?: boolean;
    /**
     * Seats whose phone box has closed already while the box is open (a 🤝 racer judged): with no answer in, their row
     * says none came (not "waiting"), and the count stops waiting for them.
     */
    closed?: string[];
    /** The rows follow `players` as given (a 🤝 partner clue's guessers: the side's lead first), not the players' order. */
    asGiven?: boolean;
  } = $props();

  const listed = $derived(answerRows(session.players, players, asGiven));
  /**
   * “1 of 2 phones answered · Cat answers out loud”: those with a phone here (or whose answer is in) counted, as the check
   * at 👁 Reveal answer counts them.
   */
  const tally = $derived.by(() => {
    const sent = (id: string) => !!answers[id];
    const a = phoneAnswers(session.players, stillAnswering(players, sent, closed, open, phones), phones, sent, teams);
    return a.count + (a.loud ? ` · ${a.loud}` : '');
  });
  /** The answer is on screen now (the Final: its answer step; a ✍ clue: revealed), not hidden again. */
  const showing = $derived(hideUntilShown ? session.finalStep === 'answer' : (answerUp ?? session.revealed));
  /**
   * The words are on this panel: off stream, or (a ✍ clue) once the answer is up; and the heading's "locked…" once
   * answers close (goon.ts answersBoxWords, the one rule).
   */
  const shown = $derived(answersBoxWords({ dual, open, hideUntilShown, wordsUp, showing, neverLocks }));
  const words = $derived(shown.words);
  /** The heading's longest "locked…" words, for the room the line keeps (none with neverLocks). */
  const lockedRoom = $derived(answersBoxWords({ dual, open: false, showing: false, neverLocks }).locked);
  /**
   * How each player was judged on this clue (from the score log): 1 right, -1 wrong. The check before going on reads
   * the same (judgedOn), and puts the keys on the first row not judged (its ✔).
   */
  const judged = $derived({ ...(clueId ? judgedOn(session, clueId) : {}), ...(won ? { [won]: 1 as const } : {}) });
  /**
   * One window: what viewers see here. The Final's says it on its own line (each answer shows as it's revealed); a ✍
   * clue's is the status line's ⚠ Viewers see this chip.
   */
  const onStream = $derived(
    dual
      ? ' · only you see them'
      : hideUntilShown
        ? ' · viewers see this window: each answer shows here as you reveal it. Open the 📺 audience window to read them before they go on screen'
        : '',
  );
  offerExposed(() => (hideUntilShown ? null : '⚠ Viewers can see this window: it says who has answered, and the answers show here once the answer is up.'));
  const ids = $derived(listed.map((p) => p.id));
  const right = $derived(rightChoice(choices));
  /** Who ✔ Judge all would mark (nobody while answers can still change). */
  const plan = $derived(onjudgeall && right && !open ? judgeAllPlan(ids, answers, choices, judged, oneWinner, !!won) : { right: [], wrong: [] });
  const rightLetter = $derived(right ? letter(choices.indexOf(right)) : '');
  /** A single window's ✍ clue: the words' rows, counts and ✔ Judge all keep their room while those aren't there. */
  const keepRoom = $derived(!dual && !hideUntilShown);
  /**
   * The rows' height while the words were hidden: shown, they keep it (long answers scroll in it), so the stage on
   * stream doesn't shrink as the answer comes up.
   */
  let rowsBox = $state<DOMRectReadOnly>();
  let rowsH = $state(0);
  $effect(() => {
    if (keepRoom && !words && rowsBox) rowsH = rowsBox.height;
  });
  /**
   * (Not a 🤝 partner clue's, `wordsUp` given: its box sits in the 🤝 box, which scrolls above its fixed foot, so a
   * guess shows whole.)
   */
  const capH = $derived(keepRoom && wordsUp === undefined && words && rowsH > 0 ? rowsH : 0);
  /** This player can still send (the box is open and their own phone box hasn't closed). */
  const waits = (id: string) => open && !closed.includes(id);
  /** Where the words aren't shown: whether this player's is in (and once locked, that none came). */
  const inTitle = (id: string) =>
    answers[id]
      ? `Answer in${answers[id].auto ? ` (${autoSentMark(answers[id].auto)!.title})` : ''}`
      : !phones.includes(id)
        ? 'No phone connected'
        : waits(id)
          ? 'Waiting…'
          : 'No answer';
  // (In: 📨, sent; ✔ means right.)
  const inMark = (id: string) => (answers[id] ? `📨${answers[id].auto ? ' ⏱️' : ''}` : waits(id) ? '…' : '—');
  /** 📺 Show their answers: what's on the stage now for this clue (none: null). */
  const wall = $derived(clueId && session.answerWall?.clue === clueId ? session.answerWall : null);
</script>

<section class="answers" aria-label="Answers from phones">
  <div class="head">
    <b>{title}{choices.length ? ' · multiple choice' : ''}</b>
    <!-- (A single window's ✍ clue: the line keeps the room it takes once locked, its longest, so it never wraps anew.) -->
    <span class="muted small slot"
      ><span role="status">{tally}{onStream}{shown.locked}</span>{#if keepRoom}<span class="room" aria-hidden="true">{tally}{lockedRoom}</span>{/if}</span
    >
  </div>
  {#if onwall}
    <!-- 📺 Show their answers, once the answer is up (never before): its row keeps its room until then, so in one window the stage
         on stream doesn't move as it comes. -->
    <p class="wall-row" class:unseen={!session.revealed} aria-hidden={!session.revealed || undefined} inert={!session.revealed}>
      <button
        class="small"
        aria-pressed={!!wall && !wall.names}
        data-box="wall"
        onclick={() => onwall(wall && !wall.names ? null : false)}
        title={choices.length
          ? 'How many picked each choice, on the stage’s A–F (“×2”), the right one still lit: never who picked which. Press again to take them off. Ctrl+Z takes it back.'
          : 'The typed answers on the stage, grouped (“Doge ×2”), with ✔ / ✘ as you judge them: never who wrote which. Press again to take them off. Ctrl+Z takes it back.'}
        >📺 Show their answers</button
      >
      <button
        class="small"
        aria-pressed={!!wall?.names}
        data-box="wall-names"
        onclick={() => onwall(wall?.names ? null : true)}
        title={choices.length
          ? 'How many picked each choice, on the stage’s A–F, with who picked it (players, or teams). Press again to take them off. Ctrl+Z takes it back.'
          : 'The typed answers on the stage with who wrote each (players, or teams). Press again to take them off. Ctrl+Z takes it back.'}>📺 With names</button
      >
    </p>
  {/if}
  {#if note}<p class="small note">{note}</p>{/if}
  {#if words && choices.length}
    <p class="small counts" data-choice-counts>{countsLine(choiceCounts(ids, answers, choices))}</p>
  {:else if keepRoom && choices.length}
    <p class="small counts" aria-hidden="true">&nbsp;</p>
  {/if}
  {#if plan.right.length || plan.wrong.length || plan.several?.length}
    <p class="judge-all">
      <button
        class="good small"
        class:ring
        data-box="judgeall"
        onclick={onjudgeall}
        title="Right (+ the clue's value) for every {rightLetter}, wrong for every other choice (− the value, if the rules take points). Players with no answer, or words that match no choice, are left for you. One Ctrl+Z takes it all back.{enterJudges
          ? ' (Enter, with nobody selected)'
          : ''}"
        >✔ Judge all: {rightLetter} is right{#if enterJudges}{' '}<kbd aria-hidden="true">⏎</kbd>{/if}</button
      >
    </p>
  {:else if keepRoom && onjudgeall && right}
    <p class="judge-all" aria-hidden="true"></p>
  {/if}
  {#if words || keepRoom}
    <ul class:dense={!dual} class:whole={wordsUp !== undefined} class:capped={capH > 0} style:max-height={capH ? `${capH}px` : null} bind:contentRect={rowsBox}>
      {#each listed as p (p.id)}
        {#if !words}
          <!-- Single window, the words not to be seen yet: who has answered (📨), never the words. -->
          <li data-answer-in={p.id} data-player-id={p.id} title={inTitle(p.id)}>
            <span class="who" style:background={p.color} style:color={textOn(p.color)}>{p.name}</span>
            <span class="text muted">{inMark(p.id)}</span>
          </li>
        {:else}
          {@const a = answers[p.id]}
          {@const j = judged[p.id]}
          <!-- Multiple choice: a pick by its letter ("B · Stockholm"); typed words with the choice they name ("= B"), if any. -->
          {@const picked = a && choices.length ? pickLabel(choices, a.pick) : undefined}
          {@const named = a && choices.length && !picked ? matchChoice(a.text, choices) : null}
          <li data-answer-row={p.id} data-player-id={p.id} class:lines={!!a && !picked && a.text.includes('\n')}>
            <span class="who" style:background={p.color} style:color={textOn(p.color)}>{p.name}</span>
            <!-- (Each answer keeps its own direction in a <bdi>: a right-to-left one sits by the name, not at the row's far end.
                 The spaces go before the spans: one inside a span's start would be dropped.) -->
            <span class="text" class:muted={!a || (!!a.pick && !picked)} class:selectable={dual}
              >{#if a}{#if picked}<b><bdi>{picked}</bdi></b>{:else}“<bdi>{a.text}</bdi>”{#if named}{' '}<span class="muted"
                      >= {letter(choices.findIndex((c) => c.id === named))}</span
                    >{/if}{/if}{#if a.by}{' '}<span class="muted small">· {a.by}</span>{/if}{#if a.auto}{@const m = autoSentMark(a.auto)!}{' '}<span
                    class="auto small"
                    data-auto-sent={p.id}
                    title={m.title}>{m.text}</span
                  >{/if}{:else if phones.includes(p.id)}{waits(p.id) ? 'waiting…' : 'no answer'}{:else}no phone connected{/if}</span
            >
            {#if j}
              <span class="mark" class:right={j > 0} class:wrong={j < 0}>{j > 0 ? '✔ Right' : '✘ Wrong'}</span>
            {:else if onjudge}
              <!-- (One look and one name with the score chips' quick ✔ / ✘: "Right: Ann +$200".) -->
              {@const right = `Right: ${p.name}${worth ? ` +${worth}` : ''}`}
              {@const wrong = `Wrong: ${p.name}${loses ? ` ${loses}` : worth ? ` −${worth}` : ''}`}
              <button class="small verdict right" onclick={() => onjudge(p.id, 1)} aria-label={right} title={right}>✔</button>
              <button class="small verdict wrong" onclick={() => onjudge(p.id, -1)} aria-label={wrong} title={wrong}>✘</button>
            {/if}
          </li>
        {/if}
      {/each}
    </ul>
  {:else}
    <!-- The Final in a single window: on one line, who has answered (📨), never the words. -->
    <p class="small in">
      {#each listed as p (p.id)}
        <span class="who" style:background={p.color} style:color={textOn(p.color)} data-answer-in={p.id} data-player-id={p.id} title={inTitle(p.id)}
          >{p.name} {inMark(p.id)}</span
        >
      {/each}
    </p>
  {/if}
</section>

<style>
  .answers {
    max-width: 760px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .head {
    display: flex;
    gap: 10px;
    align-items: baseline;
    flex-wrap: wrap;
  }
  .slot {
    display: inline-grid;
  }
  .slot > * {
    grid-area: 1 / 1;
  }
  .room {
    visibility: hidden;
  }
  .wall-row {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin: 0;
  }
  .wall-row.unseen {
    visibility: hidden;
  }
  kbd {
    font:
      11px/1 ui-monospace,
      monospace;
    padding: 1px 4px;
    margin-left: 4px;
    border: 1px solid currentColor;
    border-radius: 4px;
    opacity: 0.75;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  /* A single window (on stream): rows side by side (2 a line in the box), so the words take less of the stage's height. */
  ul.dense {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 4px 16px;
  }
  /* (A 🤝 partner clue's lone guesser: their row takes the box's width, the guess, its name and its ⏱️ on one line.) */
  ul.dense.whole > li:only-child {
    grid-column: 1 / -1;
  }
  /* (Rows of a few lines start at their top, name and ✔ / ✘ by the first line: in sight before any scrolling.) */
  ul.capped {
    overflow-y: auto;
    align-items: start;
  }
  ul.capped li,
  li.lines {
    align-items: flex-start;
  }
  .in {
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 8px;
  }
  /* A row is as tall as its ✔ / ✘ buttons with them or without (16px a line, 2px padding and 1px border each side). */
  li {
    display: flex;
    gap: 8px;
    align-items: center;
    min-height: 22px;
  }
  button.small {
    line-height: 16px;
  }
  .who {
    flex: none;
    padding: 1px 8px;
    border-radius: 6px;
    font-weight: 700;
    max-width: 12em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* On a crowded row a long name gives way (cut short, …), not the answer: it keeps room for a few words a line. */
  li .who {
    flex-shrink: 1;
    min-width: 3em;
  }
  .text {
    flex: 1;
    min-width: 8em;
    overflow-wrap: anywhere;
  }
  /* An answer typed over a few lines shows them (one window: in the rows' room, which scrolls). */
  .text bdi {
    white-space: pre-line;
  }
  .mark {
    font-weight: 700;
  }
  /* Sent by the phone itself (typed, not sent): amber, as the phone's "Not sent yet". */
  .auto {
    color: var(--warn, var(--muted));
    font-weight: 600;
    white-space: nowrap;
  }
  .note,
  .counts,
  .judge-all {
    margin: 0;
  }
  /* (Its button's height, empty too: see li. Up to 1180px wide the host panel's buttons are a size bigger: see the
     narrow rule in HostPanel.) */
  .judge-all {
    display: flex;
    min-height: 22px;
  }
  @media (max-width: 1180px) {
    .judge-all {
      min-height: 28px;
    }
  }
  .note {
    color: var(--warn, var(--muted));
  }
  .counts {
    font-weight: 600;
  }
  .mark.right,
  .verdict.right {
    color: var(--good);
  }
  .mark.wrong,
  .verdict.wrong {
    color: var(--bad);
  }
</style>
