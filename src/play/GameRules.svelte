<!--
  ⚖ Rules (every round's), in parts: Scoring, Turns, Final & specials, the countdown, the round intro, and the host panel's quick
  ✔/✘ (the buzzers are on the 📱 Phone buzzers card). On the pre-game screen, folded away until opened (this computer
  remembers whether it was open); mid-game, the same rules open in a window from the host panel, and in the editor from
  a round's ⚖ This round's rules (`folded={false}`). Saved with the game: the play screen keeps the editor's copy of it
  in step (an undoable change in its history). `notes`: the rules the round being played sets otherwise, said beside them.
  Mid-game (`onrule`), each change is one 📜 Log step too, named in plain words: Ctrl+Z on the game screen takes it back.
-->
<script lang="ts">
  import {
    countdownSeconds,
    formatPoints,
    MAX_PLAYERS,
    MAX_POINTS,
    mostPlayers,
    PICKER_POLICIES,
    WAGER_FLOOR,
    wagerFloor,
    type GameSettings,
    type PickerPolicy,
  } from '../lib/model';
  import { app } from '../lib/app.svelte';
  import { PICKER_WORDS } from '../lib/picker';
  import { PLACEMENT_DEFAULT, placementWords, readPlacement } from '../lib/rank';
  import { gameRulesGist, type RuleNotes } from '../lib/rulesgist';
  import type { SetBuzzSetting } from './BuzzerOptions.svelte';
  import { ruleStep, ruleTick } from './settingwords';

  let {
    s,
    players,
    teams = false,
    folded = true,
    hasFinal = false,
    notes = {},
    owners = {},
    level = 3,
    phones = false,
    onset,
    ringArm = false,
    onrule,
    editor = false,
    passNote = '',
  }: {
    s: GameSettings;
    /** Players in the game now ("Most players" never goes below it). */
    players: number;
    /** Phone buzzer teams are on: each player is a team (the words say "team"). */
    teams?: boolean;
    /** On the pre-game screen: a fold with its heading (mid-game, the window around it has the heading). */
    folded?: boolean;
    /** The game has a Final: its classic-rules tick shows. */
    hasFinal?: boolean;
    /** Mid-game: the rules the round being played sets otherwise, a note beside each ("this round: misses cost points"). */
    notes?: RuleNotes;
    /** Before the game: under a rule some rounds set otherwise, which ones ("Round 2 sets its own"). */
    owners?: RuleNotes;
    /** Its parts' heading level (mid-game, under the window's "Every round": 4). */
    level?: 3 | 4;
    /** Phone buzzers are on (and this copy has a buzzer server): Countdown has "Open the buzzers". */
    phones?: boolean;
    /** Changes a buzzer setting (when the buzzers open), as the 📱 card's options do. */
    onset?: SetBuzzSetting;
    /** Opened from the 📱 pop-up's "⚖ Rules ›": "Open the buzzers" is ringed and has the keys. */
    ringArm?: boolean;
    /** Mid-game: makes a change (`change` on the game's settings) as one 📜 Log step named `label`. */
    onrule?: (label: string, change: (s: GameSettings) => void) => void;
    /**
     * The editor's ⚖ Game rules… window: the phones' rule shows there too (buzzer mode itself is switched on before the
     * game).
     */
    editor?: boolean;
    /** A pass is final but the buzzer room can't hold it (an older server): said beside the tick. */
    passNote?: string;
  } = $props();

  /** One rule changed: mid-game a step of its own (onrule), else straight in the settings (the editor's history keeps it). */
  function rule(label: string, change: (x: GameSettings) => void): void {
    if (onrule) onrule(label, change);
    else change(s);
  }
  /** A tick's rule: on (`true`), or off (left out when `drop`, as a game saved without it has it). */
  function tick<K extends keyof GameSettings>(key: K, on: boolean, what: string, drop = false): void {
    if (!!s[key] === on) return;
    rule(ruleTick(what, on), (x) => {
      if (!on && drop) delete x[key];
      else (x as unknown as Record<string, boolean>)[key] = on;
    });
  }
  /** One of the round intro's settings. */
  function intro<K extends keyof GameSettings['roundIntro']>(key: K, v: GameSettings['roundIntro'][K], words: string): void {
    if (s.roundIntro[key] === v) return;
    rule(words, (x) => (x.roundIntro[key] = v));
  }
  const REVEAL_WORDS = { click: 'one at a time when I click', auto: 'one at a time automatically', off: 'all at once' } as const;

  /** "Open the buzzers", ringed and with the keys when it was asked for (ringArm). */
  function armRing(el: HTMLSelectElement): void {
    if (!ringArm) return;
    // (After the window is placed: the keys go to it, before the window's own focus.)
    queueMicrotask(() => {
      if (!el.isConnected) return;
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'center' });
    });
  }
  const part = $derived(`h${level}`);

  const OPEN_KEY = 'jb.rulesOpen';

  let open = $state(readOpen());
  function readOpen(): boolean {
    try {
      return localStorage.getItem(OPEN_KEY) === '1';
    } catch {
      return false;
    }
  }
  // The fold's own state, bound both ways (a handler that copies it after the toggle event could lag a redraw and
  // close it again); remembered on this computer.
  $effect(() => {
    const v = open ? '1' : '0';
    try {
      if (localStorage.getItem(OPEN_KEY) !== v) localStorage.setItem(OPEN_KEY, v);
    } catch {
      // Storage may be off (private mode): it opens closed next time.
    }
  });

  /** "players" or "teams". */
  const nouns = $derived(teams ? 'teams' : 'players');

  /** The rules at a glance, on the closed fold: every one that isn't the default. */
  const gist = $derived(gameRulesGist(s, { teams, hasFinal, phones }));
</script>

{#snippet note(key: keyof RuleNotes)}
  {#if notes[key]}<span class="muted small round-note" data-round-note={key}>({notes[key]})</span>{/if}
  {#if owners[key]}<span class="muted small round-own" data-round-own={key}>{owners[key]}</span>{/if}
{/snippet}

{#snippet body()}
  <div class="body">
    <svelte:element this={part} class="part">Scoring</svelte:element>
    <div class="grid">
      <label class="check"
        ><input
          type="checkbox"
          checked={s.allowNegativeScores}
          onchange={(e) => tick('allowNegativeScores', e.currentTarget.checked, 'Allow negative scores')}
        /> Allow negative scores</label
      >
      <!-- (Left out until ticked: a game saved without it takes points for a miss, as ever. A round can say otherwise.) -->
      <label
        class="check"
        title="A wrong answer (✘, a Daily Double's, a partner clue's miss, the Final's) takes nothing: the player is still marked wrong and locked out. Under this rule the Final is risk-free. Wheels, dice and buttons can still lower scores, and so can − Take with no question up and ✎ Set the score…"
      >
        <input
          type="checkbox"
          checked={!!s.missesFree}
          onchange={(e) => tick('missesFree', e.currentTarget.checked, 'Misses cost nothing', true)}
          data-misses-free
        />
        Misses cost nothing (scores never go down for a wrong answer){@render note('missesFree')}
      </label>
      <!-- (Left out until typed: 🏅 Rank gives N down to 1, PLACEMENT_DEFAULT. A round can say otherwise.) -->
      <label
        class="field"
        title="🏅 Rank's points for 1st, 2nd, 3rd… (past the last place: 0), in every round without its own. Blank: 1 for the last {teams
          ? 'team'
          : 'player'} ranked, one more each place up."
      >
        🏅 Placement points{@render note('placement')}
        <input
          value={placementWords(s.placement)}
          placeholder={PLACEMENT_DEFAULT}
          onchange={(e) => {
            // ("5, 3, 2, 1, 0"; blank: back to the default, which a game leaves out; one that can't be a table keeps the last.)
            const table = readPlacement(e.currentTarget.value);
            if (table === undefined) {
              if (s.placement !== undefined) rule(ruleStep('🏅 Placement points', `back to ${PLACEMENT_DEFAULT}`), (x) => delete x.placement);
            } else if (table && JSON.stringify(table) !== JSON.stringify(s.placement))
              rule(ruleStep('🏅 Placement points', placementWords(table)), (x) => (x.placement = table));
            e.currentTarget.value = placementWords(s.placement);
          }}
          data-placement
        />
        <span class="muted small">1st, 2nd, 3rd… e.g. 5, 3, 2, 1, 0</span>
      </label>
      <label class="field">
        Points symbol
        <!-- (Before the game, as it's typed; mid-game, once it's in: one step, not one a letter.) -->
        <input
          value={s.currencySymbol ?? ''}
          oninput={onrule ? undefined : (e) => (s.currencySymbol = e.currentTarget.value)}
          onchange={onrule
            ? (e) => {
                const v = e.currentTarget.value;
                if (v !== s.currencySymbol) rule(ruleStep('Points symbol', v.trim() ? `“${v}”` : 'none'), (x) => (x.currencySymbol = v));
              }
            : undefined}
          placeholder="$, pts, 🧠, or blank"
          maxlength="6"
          title="A word (pts, coins) goes after the number: 200 pts. $, € or 🧠 goes in front: $200"
        />
      </label>
    </div>

    <svelte:element this={part} class="part">Turns</svelte:element>
    <div class="grid">
      <!-- (Left out: whoever scores picks next. Seat order and turns are for boards; a round can say otherwise.) -->
      <label
        class="field"
        title="Who picks the next tile once a clue closes, on every board without its own rule (a {teams
          ? 'team'
          : 'player'} is one seat). In seat order, and Whoever scores, else the next seat, are for boards: other rounds go by whoever scores."
      >
        Who picks next{@render note('picker')}
        <select
          value={s.picker ?? 'award'}
          onchange={(e) => {
            const v = e.currentTarget.value as PickerPolicy;
            if (!PICKER_POLICIES.includes(v) || v === (s.picker ?? 'award')) return;
            rule(ruleStep('Who picks next', PICKER_WORDS[v].toLowerCase()), (x) => (v === 'award' ? delete x.picker : (x.picker = v)));
          }}
          data-picker-rule
        >
          {#each PICKER_POLICIES as k (k)}<option value={k}>{PICKER_WORDS[k]}</option>{/each}
        </select>
      </label>
      <label class="field">
        Most {nouns}
        <input
          type="number"
          min={Math.max(1, players)}
          max={MAX_PLAYERS}
          value={s.maxPlayers}
          onchange={(e) => {
            // Never fewer than the players already listed; emptied (or not a number), it keeps the last value.
            const v = e.currentTarget.value.trim() === '' ? NaN : +e.currentTarget.value;
            const n = Number.isFinite(v) ? mostPlayers(Math.round(v), players) : s.maxPlayers;
            if (n !== s.maxPlayers) rule(ruleStep(`Most ${nouns}`, String(n)), (x) => (x.maxPlayers = n));
            e.currentTarget.value = String(s.maxPlayers);
          }}
        />
      </label>
    </div>
    {#if s.maxPlayers > 9}
      <p class="muted small">While hosting, the number keys 1–9 pick only the first 9 {nouns}: click the others.</p>
    {:else}
      <p class="muted small">While hosting, the number keys 1–{s.maxPlayers} pick {nouns}.</p>
    {/if}
    {#if phones || editor}
      <div class="grid">
        <!-- (On in a new game; left out when unticked, as a game saved before the rule has it.) -->
        <label
          class="check"
          title="Phone buzzers: a player who taps Pass is out of that clue and can’t take it back. You still can: right-click the player, ↩ Take back their pass, or ↺ Reset buzzers (0) for everyone. Unticked: players take their own pass back."
          data-pass-final
        >
          <input type="checkbox" checked={!!s.passFinal} onchange={(e) => tick('passFinal', e.currentTarget.checked, 'A pass is final', true)} />
          📱 A pass is final (no taking it back)
          {#if passNote}<span class="warn small round-own" role="status" data-pass-final-note>⚠ {passNote}</span>{/if}
        </label>
      </div>
    {/if}

    <svelte:element this={part} class="part">Final & specials</svelte:element>
    <div class="grid">
      {#if hasFinal}
        <!-- (Left out until ticked: players at 0 or less play. A Final's own rules can say otherwise either way.) -->
        <label
          class="check"
          title="As on TV: {nouns} with a score of 0 or less sit out every Final whose own rules (⚖ This round's rules) don't say otherwise. You can still tick one in at the wagers."
        >
          <input
            type="checkbox"
            checked={!!s.finalClassic}
            onchange={(e) => tick('finalClassic', e.currentTarget.checked, 'Classic Final', true)}
            data-final-classic
          />
          Classic Final: {nouns} at 0 or less sit it out{@render note('finalClassic')}
        </label>
      {/if}
      <!-- (Left out until ticked: a game saved without it has no steals. Each partner clue can say otherwise.) -->
      <label
        class="check"
        title="After ✘ Missed on a 🤝 partner clue, everyone else can answer it for the tile's value (the buzzers open for them, or you pick who).{app.playerOnly
          ? ''
          : ' Each partner clue can say otherwise in the editor.'}"
      >
        <input
          type="checkbox"
          checked={!!s.partnerSteal}
          onchange={(e) => tick('partnerSteal', e.currentTarget.checked, 'Steals after a partner clue’s miss', true)}
        /> A miss on a partner clue lets the others steal it
      </label>
      <!-- (Left out until ticked: the wager stays hidden until the host's Show wager, as before.) -->
      <label
        class="check"
        title="Puts the wager on the stage as a Daily Double's question opens, as Show wager does. Unticked, it stays hidden until you show it."
      >
        <input
          type="checkbox"
          checked={!!s.ddShowWager}
          onchange={(e) => tick('ddShowWager', e.currentTarget.checked, 'Show the Daily Double wager when the question opens', true)}
          data-dd-show-wager
        /> Show the Daily Double wager when the question opens
      </label>
      <label
        class="field"
        title="Daily Doubles and the Final: {nouns} can wager up to their score, or up to this much when they have less (0 or negative too). Blank: {WAGER_FLOOR}. While hosting, Ignore the limit lets you take any wager."
      >
        Wagers go up to their score, or at least
        <input
          type="number"
          min="0"
          step="1"
          value={wagerFloor(s)}
          onchange={(e) => {
            // A whole number, 0 or more (blank: back to the default, which a game leaves out); anything else keeps the last.
            if (e.currentTarget.validity.badInput) return void (e.currentTarget.value = String(wagerFloor(s)));
            const t = e.currentTarget.value.trim();
            const v = t === '' ? WAGER_FLOOR : +t;
            const n = Number.isSafeInteger(v) && v >= 0 && v <= MAX_POINTS ? v : wagerFloor(s);
            const words = ruleStep('Wagers go up to their score, or at least', formatPoints(n, s.currencySymbol));
            if (n === WAGER_FLOOR) {
              if (s.wagerFloor !== undefined) rule(words, (x) => delete x.wagerFloor);
            } else if (n !== s.wagerFloor) rule(words, (x) => (x.wagerFloor = n));
            e.currentTarget.value = String(wagerFloor(s));
          }}
          data-wager-floor
        />
        <span class="muted small">{formatPoints(wagerFloor(s), s.currencySymbol)} for a {teams ? 'team' : 'player'} with less</span>
      </label>
    </div>

    <svelte:element this={part} class="part">Countdown</svelte:element>
    <div class="grid">
      <label class="field">
        Default clue countdown (seconds, blank = none)
        <input
          type="number"
          min="0"
          step="1"
          value={s.defaultTimerSeconds ?? ''}
          onchange={(e) => {
            // Whole seconds, at least 1 (blank or 0: no countdown).
            const n = countdownSeconds(e.currentTarget.value);
            if (n !== s.defaultTimerSeconds) rule(ruleStep('Default clue countdown', n === null ? 'none' : `${n} s`), (x) => (x.defaultTimerSeconds = n));
            e.currentTarget.value = n === null ? '' : String(n);
          }}
        />
      </label>
      <label class="check" data-auto-clock
        ><input
          type="checkbox"
          checked={s.timerAutoStart}
          onchange={(e) => tick('timerAutoStart', e.currentTarget.checked, 'Start the countdown when a question shows')}
        />
        Start the countdown when a question shows
        <span class="muted small round-own" data-auto-clock-note>The Final always starts its own countdown; a partner clue starts it on 📤 Send and start.</span
        ></label
      >
      {#if phones && onset}
        <!-- When the phones' buzzers open (only with phone buzzers on; the value is kept while they're off). -->
        <label class="field" title="From the next clue: a clue already open keeps how it opened" data-buzz-arm>
          Open the buzzers
          <select
            class:ring={ringArm}
            value={s.buzzArm ?? 'open'}
            use:armRing
            onchange={(e) => onset('buzzArm', e.currentTarget.value === 'host' ? 'host' : undefined, 'When the buzzers open')}
          >
            <option value="open">When the clue opens</option>
            <option value="host">When I press U (after reading it)</option>
          </select>
        </label>
      {/if}
    </div>
    <!-- (A play-only page has no clue editor.) -->
    <p class="muted small">You can also start a countdown any time with <b>T</b>{app.playerOnly ? '' : ", and set any clue's own time in the clue editor"}.</p>

    <svelte:element this={part} class="part">Round intro</svelte:element>
    <div class="grid">
      <label class="check"
        ><input
          type="checkbox"
          checked={s.roundIntro.titleCard}
          onchange={(e) => intro('titleCard', e.currentTarget.checked, ruleTick('Show each round’s title card', e.currentTarget.checked))}
        /> Show each round's title card</label
      >
      <label class="check"
        ><input
          type="checkbox"
          checked={s.roundIntro.tileFill}
          onchange={(e) => intro('tileFill', e.currentTarget.checked, ruleTick('Tiles fill in with an animation', e.currentTarget.checked))}
        /> Tiles fill in with an animation</label
      >
      <label class="field">
        Reveal categories
        <select
          value={s.roundIntro.categoryReveal}
          onchange={(e) => {
            const v = e.currentTarget.value as keyof typeof REVEAL_WORDS;
            if (v in REVEAL_WORDS) intro('categoryReveal', v, ruleStep('Reveal categories', REVEAL_WORDS[v]));
          }}
        >
          <option value="click">One at a time when I click (N)</option>
          <option value="auto">One at a time automatically</option>
          <option value="off">All at once</option>
        </select>
      </label>
    </div>

    <svelte:element this={part} class="part">Host panel</svelte:element>
    <div class="grid">
      <label class="check">
        <input type="checkbox" checked={s.deductOnWrong} onchange={(e) => tick('deductOnWrong', e.currentTarget.checked, 'Quick ✔/✘ buttons')} /> Show quick ✔/✘ buttons
        (one click for right or wrong)
      </label>
    </div>
  </div>
{/snippet}

{#if folded}
  <details class="rules" bind:open data-place="play:rules">
    <!-- A heading of its own, so the rules' sections aren't read as part of the card above. -->
    <summary><h2>⚖ Rules</h2> <span class="muted small">{gist}</span></summary>
    {@render body()}
  </details>
{:else}
  {@render body()}
{/if}

<style>
  .rules {
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 8px 12px;
  }
  summary {
    cursor: pointer;
  }
  summary h2 {
    display: inline;
    margin: 0;
    font-size: 15px;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-top: 4px;
  }
  /* Asked for from the 📱 pop-up: ringed as a box's next action is. */
  select.ring {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .part {
    margin: 8px 0 0;
    font-size: 14px;
  }
  p {
    margin: 0;
  }
  .small {
    font-size: 12px;
  }
  .round-note {
    margin-left: 4px;
  }
  /* (A line of its own under the rule: in a tick's row, wrapped under its words.) */
  .round-own {
    display: block;
  }
  label.check:has(> .round-own) {
    flex-wrap: wrap;
    row-gap: 0;
  }
  label.check > .round-own {
    flex-basis: 100%;
    padding-left: 21px;
  }
  .grid {
    display: grid;
    gap: 10px 12px;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    /* A field (its label above its box) lines up with the checkboxes beside it, middle to middle. */
    align-items: center;
  }
  /* A label that wraps keeps its checkbox full size. */
  .check input[type='checkbox'] {
    flex: none;
  }
</style>
