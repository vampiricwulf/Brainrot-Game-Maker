<!--
  Host controls for whatever tool overlay is on screen, in fixed places on its first row: its name, the spin or roll in
  one slot (🎡 Spin!, then ↻ Spin again, greyed while it turns; 🎲 Roll!, then ↻ Roll again), ✎ Edit wheel and ＋ Spin another
  wheel too…, the result. Putting it away is the blue button's step (a tile's own: Show question ▶ or ▦ Done ▶ board;
  any other: Next ▶), or Esc, so there's no Close here; a question pop-up keeps ✕ Close until its answer is up. Then the
  result's actions and score cards.
-->
<script lang="ts">
  import { onDestroy, onMount, tick, untrack } from 'svelte';
  import { app } from '../../lib/app.svelte';
  import { keyNote } from '../../lib/touch.svelte';
  import { textOn } from '../../lib/colors';
  import { overlayDoneAt, tileToolUp } from '../../lib/live';
  import type { Game, Outcome, ScoreEvent, Session } from '../../lib/model';
  import {
    addWheel,
    cardDone as isCardDone,
    cardsKey,
    cardsOf,
    removeWheel,
    rollDice,
    scoreCards,
    scoreCardsLeft,
    spinFor,
    spinSegments,
    spinWheel,
    wheelEdited,
    wheelSpentUp,
  } from '../../lib/overlay';
  import { rescued } from '../../lib/focusrescue';
  import { faceText, isRespin, outcomeText, rollOutcome, rollResult, sliceLabel } from '../../lib/tools';
  import ActionCard from './ActionCard.svelte';
  import WheelEdit from './WheelEdit.svelte';
  import ShopControls from './ShopControls.svelte';
  import CardOffers from './CardOffers.svelte';
  import AskedControls from './AskedControls.svelte';
  import { newId, PLAYER_WHEEL, type Action } from '../../lib/model';
  import { outcomeActions, outcomeButtons, panelWords } from '../../lib/actions';
  import { teamsOn } from '../../lib/buzz';
  import { buzzerOn } from '../../lib/remote.svelte';
  import { hint, toast } from '../../lib/app.svelte';
  import { talkTitle } from '../rpg/hostops';
  import { setPicker } from '../../lib/toolset';
  import { copyText, standingsText } from '../standings';
  import { askedUp, currentClueInfo, toolOnlyClue } from '../../lib/session';
  import { liveGame } from '../../lib/tokens';
  import { boardNow, moverUp, setTurn } from '../boardgame/bgops';
  import { turnKey } from '../../lib/boardgame';
  import { offerMenu, step, type NextAction } from './slots.svelte';
  import { dropMenu } from '../../lib/menustate.svelte';
  import { stepItem, type StageItem } from './stagemenu';
  import { FLOW, rollOffHeading, VERBS } from './verbs';
  import StepButton from './StepButton.svelte';
  import { keepRow } from './offered.svelte';
  import { movesAway, outcomeRefused, runOutcome as runButton, type OutcomeWhere } from './outcomerun';
  import { announce } from '../../lib/announce';
  import { wheelUp } from '../whosup';

  let {
    game,
    session,
    selected = [],
    ring = false,
    dual = false,
    buyFirst = false,
    onclose,
    onaway,
  }: {
    game: Game;
    session: Session;
    selected?: string[];
    /** An audience window is open (in one window this box is on stream: an offer here says no card's words). */
    dual?: boolean;
    /** The spin or roll is what's left first (the check's ring: a tile's own tool not spun yet). */
    ring?: boolean;
    /** A shop's Buy row before its buyer row (a narrow box: see ShopControls). */
    buyFirst?: boolean;
    /** Esc's close (a score effect not given: the first one says so). */
    onclose: () => void;
    /**
     * A slice's or a face's ↔ Move pressed in a board-game round, which puts the tool away (MERGES-3-SPEC §B.5): the
     * play screen asks about a score card of this spin left first (the check: Esc there is Not yet, N again the move
     * without it, `label` naming it as its button does), then runs `then` (keep the other buttons, put the tool away,
     * move). Without it, `then` runs at once.
     */
    onaway?: (then: () => void, label: string) => void;
  } = $props();
  /** Each player is a team: the 🎯 wheel picks a team. */
  const teams = $derived(buzzerOn(game.settings) && teamsOn(game.settings));
  const o = $derived(app.live.overlay);
  /** A question pop-up up now (under any tool: its box shows once the tool is put away). */
  const asked = $derived(askedUp(session));
  let now = $state(Date.now());
  onMount(() => {
    const id = setInterval(() => (now = Date.now()), 200);
    return () => clearInterval(id);
  });
  const busy = $derived(!!o && now < overlayDoneAt(o));
  /** A score card dealt with (see overlay.ts: closing the tool asks first while one isn't). */
  const cardDone = (key: string): boolean => isCardDone(o, session, key);
  /** The game as the show has its tokens, for the buttons' words (one shown on the plates mid-show by name). A step's kept
   * words go by the game's own (never naming a 🔒 one after it's hidden again). */
  const liveNow = $derived(liveGame(game, session));
  /** A wheel or dice tile's own wheel or dice: its clue id. */
  const ownTile = $derived.by(() => {
    const info = session.phase === 'clue' ? currentClueInfo(session, game) : undefined;
    return info && tileToolUp(app.live, info.clue) ? info.clue.id : undefined;
  });
  /** The points it gave (`given`) go down as its tile's: ↩ Put back (keep tile) then waits for an Undo, as after an award. */
  function tileGave(tile: string | undefined, given: (e: ScoreEvent) => boolean): void {
    if (tile) for (const e of session.scoreLog) if (!e.clueId && given(e)) e.toolTile = tile;
  }
  /** Its score cards (the game screen keeps who each is for: see overlay.ts scoreDraft). */
  const cards = $derived(scoreCards(o, now));
  /** The added wheel whose edit box is open (by its key). */
  let editExtra = $state<string | null>(null);
  const editedExtra = $derived(o?.kind === 'wheel' ? o.extra?.find((w) => w.key === editExtra) : undefined);

  const outcome = $derived.by((): Outcome | undefined => {
    if (o?.kind === 'wheel' && o.result !== null && o.spin) return o.segments[o.result];
    if (o?.kind === 'dice' && o.roll) return rollOutcome(o.roll).main;
    return undefined;
  });
  /** What the outcome is called: a slice left blank is "Slice 3", a die face left blank its number. */
  const outcomeName = $derived(
    o?.kind === 'wheel' && o.result !== null ? sliceLabel(o.segments[o.result], o.result) : o?.kind === 'dice' && o.roll ? outcomeText(o.roll) : '',
  );
  const resultText = $derived.by(() => {
    if (o?.kind === 'wheel' && o.spin && (o.result !== null || o.extra?.length))
      return [
        o.result !== null ? sliceLabel(o.segments[o.result], o.result) : '',
        ...(o.extra ?? []).map((w) => (w.result !== null ? sliceLabel(w.segments[w.result], w.result) : '')),
      ]
        .filter(Boolean)
        .join(' · ');
    if (o?.kind === 'dice' && o.roll) return rollResult(o.roll);
    return '';
  });
  const actionKey = $derived(o ? cardsKey(o) : '');
  const lastRoll = $derived(session.rollLog?.at(-1));
  /** This spin's roll-log entries (one per wheel spun together: a spent one, or one added since, didn't spin). */
  const spunExtras = $derived(o?.kind === 'wheel' && o.spin ? (o.extra ?? []).filter((w) => w.spin && w.spin.startedAt >= o.spin!.startedAt).length : 0);
  const spinRolls = $derived(spunExtras ? (session.rollLog ?? []).slice(-(1 + spunExtras)) : lastRoll ? [lastRoll] : []);
  /** The spin's entry the "Who was it for?" chips show and set (not a 🎯 Pick a player wheel's, whose result is a player). */
  const tagRoll = $derived([...spinRolls].reverse().find((r) => !r.picked) ?? lastRoll);
  /** The other dice whose faces have effects (the first one's is `outcome`): each gets its buttons and score card. */
  const otherFaces = $derived(o?.kind === 'dice' && o.roll ? rollOutcome(o.roll).others : []);
  /** What another die came to: its face's label, else what it shows, else "Die 2". */
  const faceLabel = (f: (typeof otherFaces)[number]): string =>
    f.face.label.trim() || (o?.kind === 'dice' && o.roll?.dice[f.i] ? faceText(o.roll.dice[f.i]) : `Die ${f.i + 1}`);
  /** The other wheels spun with this one, once they've landed. */
  const extraResults = $derived(
    o?.kind === 'wheel' ? (o.extra ?? []).flatMap((w) => (w.spin && w.result !== null && w.segments[w.result] ? [{ w, seg: w.segments[w.result] }] : [])) : [],
  );
  /** Slices that landed and are off the wheel (not ones deleted in the editor since, nor any once it isn't "land once"). */
  const removed = $derived.by(() => {
    if (o?.kind !== 'wheel' || !o.wheelId) return 0;
    const w = game.wheels.find((x) => x.id === o.wheelId);
    if (!w?.removeAfterLanding) return 0;
    const ids = new Set(w.segments.map((s) => s.id));
    return (session.removedSegments?.[o.wheelId] ?? []).filter((id) => ids.has(id)).length;
  });
  /** A "land once" wheel with every slice landed: no spin until they're restored (it would start over unannounced). */
  const spent = $derived(o?.kind === 'wheel' && wheelSpentUp(o, session, game));

  /** The player the "Pick a player" wheel landed on. */
  const picked = $derived(
    o?.kind === 'wheel' && o.players && o.result !== null && o.spin ? session.players.find((p) => p.id === o.segments[o.result!]?.id) : undefined,
  );
  /** A board game's turn, where the wheel offers it (there's no picker there): whose turn it is now. */
  const turnBs = $derived(boardNow(game, session).bs);
  const turnOf = $derived(turnBs?.order[turnBs.turn]);
  /** The wheel's player now has the go: the board's picker, or a board game's turn. */
  const pickedUp = $derived(!!picked && (turnBs ? turnOf === picked.id : session.currentPickerId === picked.id));
  /** Give the wheel's player the go: ★ the picker on a board, 🎲 their turn in a board game (as P then their number). */
  function makePicked(id: string): void {
    wheelUp({ game, session, setPicker: (pid, how) => setPicker(session, pid, how), setTurn: (pid) => setTurn(game, session, pid), hint, announce }, id);
  }

  /**
   * Who this spin was for: the player the player wheel picked, else the players tagged, else the player a 🎯 wheel
   * spun with it landed on. Every effect of the spin (slice actions, score cards) starts with them.
   */
  const chosen = $derived(o ? spinFor(o, session) : []);

  /** Where this box's buttons run (a 🤫 card one offers shows in this box, under what it came to). */
  const where = (): OutcomeWhere => ({ game, session, live: app.live, selected, chosen, teams, dual, at: 'tool' });

  /** Every slice's and face's buttons this box shows now, by what each came to (as their rows head them). */
  function buttonRows(): { from: string; actions: Action[] }[] {
    if (!o || (o.kind !== 'wheel' && o.kind !== 'dice')) return [];
    const diceName = o.kind === 'dice' ? o.name : '';
    return [
      { from: `${o.name} → ${outcomeName}`, actions: outcomeButtons(outcome?.actions) },
      ...otherFaces.map((f) => ({ from: `${diceName} → ${faceLabel(f)}`, actions: outcomeButtons(f.face.actions) })),
      ...extraResults.map((r) => ({ from: `${r.w.name} → ${sliceLabel(r.seg, r.w.result ?? 0)}`, actions: outcomeButtons(r.seg.actions) })),
    ];
  }

  /**
   * A slice's ↔ Move in a board-game round (the owner's answer (b)): a score card left is asked about first (onaway), then
   * the other buttons go to a row under the landing box, for the player the spin was for, the tool goes, and the piece
   * walks. Refused (nobody to move, nobody tagged, nowhere to go), nothing is put away.
   */
  function moveAway(a: Action, from: string): void {
    const w = where();
    const why = outcomeRefused(w, a);
    if (why) return void toast(why, 3000);
    // (As it is now: the card check may take a while, and the box is gone when it's done.)
    const now: OutcomeWhere = { ...w, chosen: [...w.chosen], selected: [...w.selected] };
    // (Not the one pressed: only its own row's, two dice that came to the same face each having theirs.)
    const all = buttonRows();
    const mine = all.findIndex((r) => r.from === from && r.actions.includes(a));
    const rows = all.map((r, i) => (i === mine ? { ...r, actions: r.actions.filter((x) => x !== a) } : r));
    const bs = boardNow(game, session).bs;
    const turn = bs ? turnKey(session.currentRound, bs) : '';
    const then = () => {
      keepRow({ rows, chosen: now.chosen, round: session.currentRound, turn });
      app.live.overlay = null;
      toast(runButton(now, a, from), 3000);
    };
    // (Its words as the box shows them: masked in one window, as the button is.)
    if (onaway) onaway(then, panelWords(liveNow, session, a, !dual, teams));
    else then();
  }

  /** A slice's action button: for the players it was for (see `chosen`), else the selected. `from` names it in the log. */
  function runOutcome(a: Action, from: string): void {
    if (movesAway({ game, session }, a)) return moveAway(a, from);
    // (Its tile and the score log before it ran: the action can put something else up in the wheel's place.)
    const tile = ownTile;
    const before = new Set(session.scoreLog.map((e) => e.id));
    // (Its step says a 🔒 secret item it gives or takes both ways: one window says “an item”.)
    toast(runButton(where(), a, from), 3000);
    tileGave(tile, (e) => !before.has(e.id));
    // The button can go with what it did (a question pop-up replaces the wheel): the keys go to the main button, not to
    // the Amount box, where R, Esc and N mean nothing.
    void tick().then(() => {
      const f = document.activeElement;
      if (!f || f === document.body) document.querySelector<HTMLElement>('.panel [data-next]:not(:disabled)')?.focus({ preventScroll: true });
    });
  }

  /** Who won the roll-off, once it's rolled: what it did (the board's picker, who goes first, the win, the answer order). */
  const rolloffText = $derived.by(() => {
    if (o?.kind !== 'rolloff' || busy) return '';
    const name = (id: string) => session.players.find((p) => p.id === id)?.name ?? '?';
    if (o.purpose === 'buzz') return `Answering order: ${o.ranking.map(name).join(', ')}`;
    return `${name(o.winner)} ${o.purpose === 'tiebreak' ? 'wins the game' : session.phase === 'board' || session.phase === 'clue' ? 'picks first' : 'goes first'}`;
  });
  // Screen readers hear how it landed (on the stage and here, not in the status line), once it has.
  const landedSaid = $derived(rolloffText || (resultText && !busy ? `Result: ${resultText}` : ''));
  $effect(() => {
    if (landedSaid) announce(landedSaid);
  });

  /** The wheel landed or the dice came up. */
  const landed = $derived(!busy && ((o?.kind === 'wheel' && !!o.spin) || (o?.kind === 'dice' && !!o.roll)));
  /**
   * It landed, a score card went (confirmed or skipped), or it closed: the keys go on to the blue button (Show question ▶,
   * ▦ Done ▶ board, Next ▶), not stay on the side button they fell to while Spin! was off or the card's button went.
   * (Never from a button or box the host chose.)
   */
  function keysToMain(): void {
    // (The blue button wakes on the game screen's own clock, a frame or two after this box sees the landing: it waits
    // for it, half a second at most.)
    let frames = 30;
    const to = () => {
      const a = document.activeElement;
      if (a && a !== document.body && !(rescued() && a.closest('.panel'))) return;
      const b = document.querySelector<HTMLButtonElement>('.panel [data-next]');
      if (b?.disabled && frames-- > 0) return void requestAnimationFrame(to);
      if (b && !b.disabled) b.focus({ preventScroll: true });
    };
    void tick().then(to);
  }
  $effect(() => {
    if (landed) untrack(keysToMain);
  });
  const cardsLeft = $derived(scoreCardsLeft(o, session, now).length);
  let cardsBefore = 0;
  $effect(() => {
    const n = cardsLeft;
    if (n < cardsBefore) untrack(keysToMain);
    cardsBefore = n;
  });
  onDestroy(keysToMain);

  /** The wheel landed on a "Spin again" slice: its line says so (its slot, ↻ Spin again, wears the ring). */
  const again = $derived(o?.kind === 'wheel' && !!o.spin && o.result !== null && isRespin(o.segments[o.result]));

  /** A wheel/dice tile with nothing to ask, showing its own tool: closing it goes back to the board (the tile is done). */
  const tileDone = $derived.by(() => {
    const info = session.phase === 'clue' ? currentClueInfo(session, game) : undefined;
    return !!info && !!o && toolOnlyClue(info.clue) && o.kind === info.clue.type;
  });

  /**
   * A board game's own roll (or its movement wheel): its turn box rolls again (🎲 Roll), and it's the turn player's, so
   * the box here has no ↻ Roll again nor "Who was it for?".
   */
  const boardMover = $derived(moverUp(game, session, o));
  const spin = () => spinWheel(app.live, session, game);
  const roll = () => o?.kind === 'dice' && rollDice(app.live, session, o.preset, o.mover, true);

  /**
   * The spin or roll's place in the box, after its name, its one slot: 🎡 Spin! (then ↻ Spin again in its place, greyed
   * while it turns), 🎲 Roll! then ↻ Roll again (W, D). It wears the ring while it's what's left first (a tile's own tool
   * not spun yet, or landed on a "Spin again" slice). None for the partner's wheel (the 🤝 box spins it again) or a board
   * game's own roll. Closing it is the blue button's (Show question ▶, ▦ Done ▶ board, Next ▶), or Esc.
   */
  const spinPlace = $derived.by((): NextAction | null => {
    if (o?.kind === 'wheel' && !o.partnerFor && !boardMover) {
      const why = spent && !busy ? { title: 'Every slice has landed: Restore them to spin again' } : {};
      return step(!o.spin ? VERBS.spin : VERBS.spinAgain, spin, { disabled: busy || spent, ...why });
    }
    if (o?.kind === 'dice' && !boardMover) return step(o.roll ? VERBS.rollAgain : VERBS.roll, roll, { disabled: busy });
    return null;
  });
  /** ＋ Spin another wheel too… ▾: its menu (the stage's menu opens it too, dropped from the button). */
  let another = $state<HTMLButtonElement>();
  function anotherMenu(e: MouseEvent): void {
    dropMenu(e, [
      { heading: 'Spin another wheel too' },
      ...game.wheels.map((w) => ({ label: w.name, onclick: () => addWheel(app.live, session, game, w.id, teams) })),
      { label: `🎯 Pick a ${teams ? 'team' : 'player'}`, onclick: () => addWheel(app.live, session, game, PLAYER_WHEEL, teams) },
    ]);
  }
  // (After the stage's menu has closed: its button drops this one.)
  const pickAnother = () => setTimeout(() => another?.click());
  // The stage's menu: the box's buttons in their order, the spin or roll first and the way out last.
  offerMenu('tool', () => {
    if (!o) return [];
    const out: StageItem[] = [];
    if (spinPlace) out.push(stepItem(spinPlace, o.kind === 'dice' ? 'roll' : 'spin'));
    if (o.kind === 'wheel') {
      out.push({
        label: '✎ Edit wheel',
        disabled: !!o.editing,
        hint: 'Turn slices off or change their chances for this spin',
        onclick: () => ((o.editing = true), (editExtra = null)),
      });
      out.push({ label: '＋ Spin another wheel too…', disabled: busy, onclick: pickAnother });
      if (removed && o.wheelId) {
        const id = o.wheelId;
        out.push({
          label: `Restore ${removed} used slice${removed === 1 ? '' : 's'}`,
          onclick: () => {
            if (!session.removedSegments) return;
            session.removedSegments[id] = [];
            for (const w of [o, ...(o.extra ?? [])]) if (w.wheelId === id && !w.spin) w.segments = spinSegments(w, session, game);
          },
        });
      }
    }
    if (picked && !busy && !(o.kind === 'wheel' && o.partnerFor) && !pickedUp) {
      const who = picked;
      out.push(
        turnBs
          ? { label: '🎲 Make it their turn', hint: `Make it ${who.name}’s turn`, onclick: () => makePicked(who.id) }
          : { label: `★ Make ${who.name} the picker`, onclick: () => makePicked(who.id) },
      );
    }
    if (o.kind === 'scoreboard')
      out.push({ label: '📋 Copy standings', onclick: () => copyText(standingsText(game, session), 'Standings copied: paste them in chat') });
    if (o.kind === 'shop') out.push({ id: 'close', label: '✕ Close shop', keys: 'Esc', onclick: () => (app.live.overlay = null) });
    return out;
  });

  function tag(id: string): void {
    if (!o || (o.kind !== 'wheel' && o.kind !== 'dice') || !tagRoll) return;
    const cur = tagRoll.playerIds ?? [];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    // Every wheel spun together goes in the log for the same players (a 🎯 wheel's keeps the player it picked).
    for (const r of spinRolls) if (!r.picked) r.playerIds = next;
    o.tagged = next;
  }
</script>

{#if o}
  <div class="tc" data-tool-controls>
    <!-- (A shop's name heads its Buyer row instead, in ShopControls: a line less, so its Buy row is in sight in a short
         panel.) -->
    {#if o.kind !== 'shop'}
      <div class="row">
        {#if o.kind === 'wheel'}
          <b>🎡 {o.name}</b>
          {#if spinPlace}<StepButton step={spinPlace} {ring} />{/if}
          <button
            class="small"
            class:on={o.editing}
            aria-pressed={!!o.editing}
            onclick={() => ((o.editing = !o.editing), o.editing && (editExtra = null))}
            title="Turn slices off or change their chances for this spin"
          >
            ✎ Edit wheel{wheelEdited(o, session) ? ' (edited)' : ''}
          </button>
          {#each o.extra ?? [] as w (w.key)}
            <span class="xw" class:on={editExtra === w.key}>
              ＋ {w.name}{w.pool ? ' (edited)' : ''}
              <button
                class="ghost tiny"
                aria-pressed={editExtra === w.key}
                onclick={() => ((editExtra = editExtra === w.key ? null : w.key), editExtra && (o.editing = false))}
                aria-label="Edit {w.name} for this spin"
                title="Turn slices off or change their chances for this spin">✎</button
              >
              <button
                class="ghost tiny danger"
                disabled={busy}
                onclick={() => removeWheel(app.live, w.key)}
                aria-label="Stop spinning {w.name}"
                title="Take {w.name} off this spin">🗑</button
              >
            </span>
          {/each}
          <!-- (A menu, not a list box: ↓ on a closed list box would add a wheel at once.) -->
          <button class="small" bind:this={another} aria-haspopup="menu" disabled={busy} title="Spin several wheels at once" onclick={anotherMenu}
            >＋ Spin another wheel too… ▾</button
          >
          {#if spent && !busy}<span class="warn small" role="status">Every slice has landed: Restore to spin again</span>
          {:else if again && landed}<span class="small" role="status">↻ It landed on {outcomeName}: spin again{keyNote('W')}</span>{/if}
          {#if removed}
            <button
              class="ghost small"
              onclick={() => {
                if (!o.wheelId || !session.removedSegments) return;
                session.removedSegments[o.wheelId] = [];
                // Back on the wheel on screen now, not only at the next spin (unless it's showing a result).
                for (const w of [o, ...(o.extra ?? [])]) if (w.wheelId === o.wheelId && !w.spin) w.segments = spinSegments(w, session, game);
              }}
            >
              Restore {removed} used slice{removed === 1 ? '' : 's'}
            </button>
          {/if}
        {:else if o.kind === 'dice'}
          <b>🎲 {o.name}</b>
          {#if spinPlace}<StepButton step={spinPlace} {ring} />{/if}
        {:else if o.kind === 'rolloff'}
          <b>{rollOffHeading(o.purpose, session.phase)}</b>
          {#if !busy && o.purpose === 'buzz'}
            <span>Answering order: {o.ranking.map((id) => session.players.find((p) => p.id === id)?.name ?? '?').join(' → ')}</span>
          {:else if !busy}
            <!-- (What it did: the board's picker, else, as viewers are told, who goes first; a board game's turn.) -->
            <span
              >{session.players.find((p) => p.id === o.winner)?.name}
              {o.purpose === 'tiebreak' ? 'wins the game.' : session.phase === 'board' || session.phase === 'clue' ? 'picks first.' : 'goes first.'}</span
            >
          {:else}<span class="muted">Rolling…</span>{/if}
        {:else if o.kind === 'popup'}
          <!-- (A 💬 Talk's title is its object's name: one window's is masked while it's a secret.) -->
          <b>🖼️ {talkTitle(game, session, o, !dual)}</b>
        {:else if o.kind === 'sheet'}
          {@const i = session.players.findIndex((p) => p.id === o.playerId)}
          <b>📺 {session.players[i]?.name ?? 'Player'}'s sheet</b>
          <button
            class="small"
            disabled={i <= 0}
            onclick={() => (app.live.overlay = { kind: 'sheet', nonce: newId(), playerId: session.players[i - 1].id })}
            aria-label="Previous player's sheet">◀</button
          >
          <button
            class="small"
            disabled={i >= session.players.length - 1}
            onclick={() => (app.live.overlay = { kind: 'sheet', nonce: newId(), playerId: session.players[i + 1].id })}
            aria-label="Next player's sheet">▶</button
          >
        {:else}
          <b>📊 Standings on screen</b>
          {#if o.kind === 'scoreboard' && o.under}
            <span class="muted small"
              >{FLOW.next.label} (or S) puts the {o.under.kind === 'rolloff' ? 'roll-off' : o.under.kind === 'popup' ? 'pop-up' : o.under.kind} back</span
            >
          {/if}
          <button
            class="small"
            onclick={() => copyText(standingsText(game, session), 'Standings copied: paste them in chat')}
            title="The standings as one line of text, for chat"
          >
            📋 Copy standings
          </button>
        {/if}
        <span class="spacer"></span>
        {#if resultText && !busy}<span class="result" title={resultText}>Result: <b>{resultText}</b></span>{/if}
        <!-- No Close here: putting it away is the blue button's (Show question ▶, ▦ Done ▶ board, Next ▶), or Esc. (A
             question pop-up before its answer keeps ✕ Close: AskedControls.) -->
      </div>
    {/if}
    <!-- An outcome's When it lands list, in its order: its buttons (a ⏱️ countdown among them) in one row, then its score
         cards. -->
    {#if outcomeButtons(outcome?.actions).length && !busy && (o.kind === 'wheel' || o.kind === 'dice')}
      <div class="row">
        <span class="muted small">{outcomeName}:</span>
        {#each outcomeButtons(outcome?.actions) as a (a.id)}<button class="small" onclick={() => runOutcome(a, `${o.name} → ${outcomeName}`)}
            >{panelWords(liveNow, session, a, !dual, teams)}</button
          >{/each}
      </div>
    {/if}
    {#if !busy}
      {#each otherFaces as f (f.i)}
        {@const label = faceLabel(f)}
        {@const diceName = o.kind === 'dice' ? o.name : ''}
        <!-- (Its name heads its row, its buttons after it: a die with only cards still says which they're for.) -->
        <div class="row">
          <span class="muted small">Die {f.i + 1} → {label}:</span>
          {#each outcomeButtons(f.face.actions) as a (a.id)}<button class="small" onclick={() => runOutcome(a, `${diceName} → ${label}`)}
              >{panelWords(liveNow, session, a, !dual, teams)}</button
            >{/each}
        </div>
        {#each cardsOf(cards, `${actionKey}-die${f.i}`) as card (card.key)}
          {#if !cardDone(card.key)}<ActionCard {card} {game} {session} tile={ownTile} />{/if}
        {/each}
      {/each}
      {#each extraResults as r (r.w.key)}
        {@const label = sliceLabel(r.seg, r.w.result ?? 0)}
        {#if outcomeActions(r.seg.actions).length}
          <div class="row">
            <span class="muted small">{r.w.name} → {label}:</span>
            {#each outcomeButtons(r.seg.actions) as a (a.id)}<button class="small" onclick={() => runOutcome(a, `${r.w.name} → ${label}`)}
                >{panelWords(liveNow, session, a, !dual, teams)}</button
              >{/each}
          </div>
          {#each cardsOf(cards, `${actionKey}-${r.w.key}`) as card (card.key)}
            {#if !cardDone(card.key)}<ActionCard {card} {game} {session} tile={ownTile} />{/if}
          {/each}
        {/if}
      {/each}
    {/if}
    <!-- A 🤫 card a slice's or a face's button offered: here, under what it came to. -->
    <CardOffers {game} {session} {dual} at="tool" />
    {#if o.kind === 'shop'}
      <ShopControls {game} {session} {selected} {dual} {buyFirst} />
    {/if}
    {#if o.kind === 'wheel' && o.editing}
      {#key o.nonce}<WheelEdit {o} {game} {session} disabled={busy} />{/key}
    {/if}
    {#if o.kind === 'wheel' && editedExtra}
      <div class="muted small">Editing <b>{editedExtra.name}</b>:</div>
      {#key editedExtra.key}<WheelEdit o={editedExtra} {game} {session} disabled={busy} />{/key}
    {/if}
    <!-- (Not the partner wheel's: who it landed on is the partner clue's partner, not the board's picker. In a board game
         there's no picker: it gives them the turn.) -->
    {#if picked && !busy && !(o.kind === 'wheel' && o.partnerFor)}
      <div class="row">
        {#if pickedUp}
          <span class="muted small">{turnBs ? `🎲 It’s ${picked.name}’s turn.` : `★ ${picked.name} picks the next clue.`}</span>
        {:else if turnBs}
          <button class="small" onclick={() => makePicked(picked.id)} title="Make it {picked.name}’s turn" data-player-id={picked.id}>
            🎲 Make it their turn
          </button>
        {:else}
          <button class="small" onclick={() => makePicked(picked.id)} title="Mark them as the player who picks the next clue" data-player-id={picked.id}>
            ★ Make {picked.name} the picker
          </button>
        {/if}
      </div>
    {:else if (o.kind === 'wheel' || o.kind === 'dice') && resultText && !busy && !(o.kind === 'wheel' && (o.players || o.members))}
      <!-- (A board game's own roll is the turn player's: the log says so already.) -->
      {#if !boardMover}
        <div class="row">
          <span class="muted small">Who was it for? (optional, kept in 📜 Log)</span>
          {#each session.players as p (p.id)}
            {@const on = tagRoll?.playerIds?.includes(p.id)}
            <button
              class="chip"
              style:border-color={p.color}
              style:background={on ? p.color : undefined}
              style:color={on ? textOn(p.color) : undefined}
              aria-pressed={!!on}
              data-player-id={p.id}
              onclick={() => tag(p.id)}>{p.name}</button
            >
          {/each}
        </div>
      {/if}
      {#each cardsOf(cards, actionKey) as card (card.key)}
        {#if !cardDone(card.key)}<ActionCard {card} {game} {session} tile={ownTile} />{/if}
      {/each}
    {/if}
  </div>
{:else if asked}
  <!-- A question pop-up (Session.asked), with no tool over it. -->
  <AskedControls {game} {session} {asked} {dual} {onclose} />
{/if}

<style>
  .tc {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    border: 1px solid var(--accent);
    border-radius: 8px;
    background: rgba(79, 124, 255, 0.08);
  }
  .chip {
    border-width: 2px;
    padding: 2px 8px;
    font-size: 12px;
  }
  .small {
    font-size: 12px;
  }
  .warn {
    color: var(--warn);
  }
  .xw.on {
    outline: 1px solid var(--accent);
  }
  .xw {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 1px 2px 1px 8px;
    border-radius: 6px;
    background: var(--panel-2);
    font-size: 12px;
  }
  .tiny {
    font-size: 12px;
    padding: 0 4px;
  }
  .result {
    max-width: 50%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
