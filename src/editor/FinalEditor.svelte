<!--
  A Final Jeopardy round: its name, category, think time, who types, its rules and choices, over its Question (QuestionBody:
  the slides, the answer, the notes and its 🤫 cards, offered in the host panel from the wagers to the last reveal).
-->
<script lang="ts">
  import { app } from '../lib/app.svelte';
  import { step as record } from '../lib/history.svelte';
  import type { ClueSide, Place } from '../lib/nav.svelte';
  import { ownTextTargets, textStyleTargets } from '../lib/ops';
  import { finalName, MAX_CARDS, type FinalRound, type TextEl } from '../lib/model';
  import { FINAL_GOES_TO, finalGoesToLabel } from '../lib/partner';
  import ChoicesEditor from './ChoicesEditor.svelte';
  import QuestionBody from './question/QuestionBody.svelte';
  import RoundRulesFields from './RoundRulesFields.svelte';

  let { round }: { round: FinalRound } = $props();

  /** The Final at a question slide (the first one has no id), at its answer or at one of its cards. */
  const place = (side: ClueSide, slide?: string): Place => ({ tab: 'round', round: round.id, part: { kind: 'final', side, slide } });
  /** The same read back: the tab an undo shows. */
  const tabOf = (to: Place) => (to.tab === 'round' && to.round === round.id && to.part?.kind === 'final' ? to.part : null);

  /** ✍ Players type their answers on their phones (on unless unticked): a step with its own name in the history. */
  function setPhoneAnswers(on: boolean): void {
    record(
      on ? `${finalName(round)}: players type their answers on their phones` : `${finalName(round)}: players answer out loud or on paper`,
      () => {
        if (on) delete round.phoneAnswersOff;
        else round.phoneAnswersOff = true;
      },
      { place: { tab: 'round', round: round.id } },
    );
  }

  // "This round" is this Final's own slides (as a Slides round's is); "the whole game" is every clue's. It starts on
  // questions + answers (stylescope): a Final mostly has one question slide, so its other questions are none.
  const styleTargets = (el: TextEl, scope: string) =>
    scope.startsWith('game') ? textStyleTargets(app.game, null, el, scope) : ownTextTargets(round, el, scope);
</script>

<!-- (One box for the page under the header: the slide refits as the fields above it grow or shrink, see fitheight.) -->
<div>
  <div class="grid">
    <label class="field">
      Round name
      <input bind:value={round.name} placeholder="Final Jeopardy!" maxlength="40" data-round-name />
    </label>
    <label class="field">Category<input bind:value={round.category} placeholder="e.g. Internet History" data-field="final-category" /></label>
    <label class="field"
      >Think time (seconds)<input
        type="number"
        min="5"
        value={round.timerSeconds ?? 30}
        oninput={(e) => {
          // Emptied to type a new number: it keeps the one it had.
          const v = Math.floor(+e.currentTarget.value);
          if (e.currentTarget.value.trim() !== '' && v > 0) round.timerSeconds = v;
        }}
        onchange={(e) => {
          // At least 5 seconds (what the game plays).
          round.timerSeconds = Math.max(5, round.timerSeconds ?? 30);
          e.currentTarget.value = String(round.timerSeconds);
        }}
      /></label
    >
    <!-- (Whether players at 0 or less play it is in ⚖ This round's rules, below: as ⚖ Game rules say, or its own.) -->
    <label
      class="check"
      title="With phone buzzers: once the question shows, each player in it types their answer on their phone (on a team, anyone on it) until you show the answer. Only you see them until you reveal each one. Off, or without phone buzzers: they answer out loud or on paper."
    >
      <input type="checkbox" checked={!round.phoneAnswersOff} onchange={(e) => setPhoneAnswers(e.currentTarget.checked)} data-final-typed />
      ✍ Players type their answers on their phones
    </label>
    <!-- (Shown for the same place as a clue's: the Final is always played by everyone in it, so it's ticked and fixed.) -->
    <label class="check" title="🚫 No Pass (everyone must play): always on here, since everyone in the Final plays it; their phones never offer Pass">
      <input type="checkbox" checked disabled aria-label="🚫 No Pass (everyone must play)" data-must-fixed />
      🚫 No Pass (everyone must play)
    </label>
    <!-- (On the fields' lines, so the slide under them keeps its room.) -->
    <RoundRulesFields {round} />
    <!-- (Wagers go up to their score, or the game's floor in ⚖ Game rules; the wager screen says so, by its Ignore the limit.) -->
    <span class="hint">
      While the category is up you tick who plays and enter each wager in private (with phone buzzers, players send theirs from their phone), then they're
      revealed player by player.
    </span>
    {#if !round.phoneAnswersOff}
      <!-- Its multiple choices, used while players type their answers on their phones. -->
      <div class="choices"><ChoicesEditor owner={round} where={() => finalName(round)} place={{ tab: 'round', round: round.id }} final /></div>
    {:else if round.choices?.length}
      <!-- Unticked, they're kept but unused: shown dimmed and out of reach, saying so (with none, nothing shows). -->
      <div class="choices off" data-choices-off>
        <span class="hint">Off while players don’t type their answers: tick ✍ above to use these choices (they’re kept).</span>
        <div class="dim" inert><ChoicesEditor owner={round} where={() => finalName(round)} place={{ tab: 'round', round: round.id }} final /></div>
      </div>
    {/if}
  </div>
  <QuestionBody
    holder={round}
    name={finalName(round)}
    what={`“${finalName(round)}”`}
    {place}
    {tabOf}
    quick={{ kind: 'final', qplaceholder: 'Type the final question…', notes: round, notesField: 'round-notes' }}
    click={{ q: 'the final question', a: 'the final answer' }}
    goes={{
      list: FINAL_GOES_TO,
      label: finalGoesToLabel,
      title:
        'Who this card starts with in the Final’s panel: everyone ticked to play it on the wager screen (it follows the ticks), or nobody until you choose. You can give it to anyone then',
      start: 'playing',
      who: 'the players',
    }}
    full={`A Final holds ${MAX_CARDS} cards`}
    styletargets={styleTargets}
    stylescope="round-qa"
    layout="page"
    home="final"
  />
</div>

<style>
  /* The fields stay at the readable width of a page of settings; the slide under them fills the screen (QuestionBody). */
  .grid {
    max-width: var(--page-width);
  }
  .grid {
    display: flex;
    gap: 12px;
    margin: 0 0 16px;
    flex-wrap: wrap;
  }
  .hint {
    align-self: end;
  }
  .grid input:not([type='checkbox']) {
    width: 280px;
  }
  .grid .check {
    align-self: end;
  }
  /* (A row of its own, under the switch and the hint.) */
  .grid .choices {
    flex-basis: 100%;
    max-width: 960px;
  }
  .choices.off .hint {
    display: block;
    margin-bottom: 4px;
  }
  .choices.off .dim {
    opacity: 0.5;
  }
</style>
