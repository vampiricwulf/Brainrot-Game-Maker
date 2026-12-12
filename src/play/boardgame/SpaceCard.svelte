<!--
  The host's card for a place on the board (like an RPG object's card): a space clicked on the board, or an off-board
  zone (its label on the stage, or its line in 📍 Spaces…). Its notes, who is on it (in it), its buttons (for the
  selected players, else whoever's turn it is), putting players there; a space's are its landing and passing ones, with
  ▶ Run all and revealing a secret space; a zone's are its one list, with 📺 Show its screen (MERGES-3-SPEC §Z.2). Esc
  closes it. Every change is one undoable step.
-->
<script lang="ts">
  import { app, toast } from '../../lib/app.svelte';
  import { textOn } from '../../lib/colors';
  import {
    describeAction,
    needsPlayers,
    overruleHint,
    picksWho,
    runAction,
    screenTargetWords,
    uniqueAsk,
    whoArrow,
    needsTail,
    whoFor,
    type ActionOn,
    type RunContext,
  } from '../../lib/actions';
  import { teamsOn } from '../../lib/buzz';
  import { buzzerOn } from '../../lib/remote.svelte';
  import type { Action, BoardGameRound, BoardGameState, BoardSpace, BoardZone, Game, Session } from '../../lib/model';
  import { liveGame } from '../../lib/tokens';
  import { spaceSaid, spaceShown, unrevealed } from '../../lib/boardgame';
  import { spaceSeen } from '../../lib/hidden';
  import { nameList } from '../../lib/session';
  import { logged } from '../../lib/toolset';
  import {
    actsShown,
    decidingAction,
    landerToPick,
    markPassRan,
    passRan,
    playerName,
    runLanding,
    runSpace,
    runZoneAction,
    sendNow,
    setSpaceShown,
    spaceActText,
    spacePlace,
  } from './bgops';
  import { offersIn } from '../host/offered.svelte';

  let {
    game,
    session,
    space,
    zone,
    round,
    bs,
    selected,
    turnId,
    dual,
    onclose,
    onpick,
  }: {
    game: Game;
    session: Session;
    /** The space whose card it is (else `zone`). */
    space?: BoardSpace;
    /** The off-board zone whose card it is (MERGES-3-SPEC §Z.2): no passing row, ▶ Run all, nor Show / Hide to viewers. */
    zone?: BoardZone;
    round: BoardGameRound;
    bs: BoardGameState;
    selected: string[];
    /** Whose turn it is (the buttons are for them when nobody is selected). */
    turnId: string | undefined;
    /**
     * An audience window is open. In one window (on stream), this card, toasts and the log say “?” for a secret space not
     * revealed yet (and its note waits).
     */
    dual: boolean;
    onclose: () => void;
    /** A landing run here put up a question for everyone with nobody picked: pick these (the lander, HOST-UX-SPEC 1.11). */
    onpick?: (ids: string[]) => void;
  } = $props();

  // Who its "Host picks who" buttons are for (HOST-UX-SPEC 4.3, whoFor): the selected players, else whose turn it is; each
  // such button says so (→ Bob).
  const aim = $derived(whoFor(game, session, selected));
  const who = $derived(aim.ids.length ? aim.ids : turnId ? [turnId] : []);
  const whoNames = $derived(nameList(who.map((id) => playerName(session, id))) || 'nobody');
  const on = $derived(session.players.filter((p) => (space ? bs.positions[p.id]?.space === space.id : !!zone && bs.positions[p.id]?.zone === zone.id)));
  /** How its spaces are seen now (what the host showed: Session.reveals, hidden.ts). */
  const seen = $derived(spaceSeen(session, round.id));
  const hidden = $derived(!!space && unrevealed(seen, space));
  const isStart = $derived(!!space && (round.start ?? round.spaces[0]?.id) === space.id);
  /** Each player is a team (phone buzzers with Teams): the 🎯 wheel is "Pick a team". */
  const teams = $derived(buzzerOn(game.settings) && teamsOn(game.settings));
  /** Its buttons (one window: a secret space's 📝 notes wait for 👁 Show to viewers, as its notes field does). */
  const land = $derived(space ? actsShown(seen, space, space.onLand, !dual) : []);
  const pass = $derived(space ? actsShown(seen, space, space.onPass, !dual) : []);
  /** A zone's own buttons (a zone is never secret: all of them). */
  const own = $derived(zone?.actions ?? []);
  /** A button's words (a Send to a secret space says “?” in one window, as on the landing row). */
  /** (As the show has its tokens: one shown on the plates mid-show by name.) */
  const live = $derived(liveGame(game, session));
  // (One window: a Show / Hide of a map screen names it only once the party has stood on it.)
  const actText = (a: Action, on: ActionOn) =>
    ((!dual && screenTargetWords(live, session, a)) || describeAction(live, a, on, teams, dual ? undefined : seen)) +
    needsTail(game, session, a, !dual) +
    (picksWho(a, game) ? whoArrow(session, who.length ? { by: 'picked', ids: who } : aim) : '');
  /** A button that needs a token says how to overrule it (HOST-UX-SPEC 4.5). */
  const needsTitle = (a: Action) => (a.needs ? 'Shift+click runs it without the token it needs' : undefined);
  /**
   * Its passing buttons count for the last move (as the turn box's Passed buttons do): that move passed this space, or
   * landed on it (landing counts as passing), didn't go back, and the buttons are for its mover.
   */
  const passCounts = $derived.by(() => {
    const last = bs.last;
    return !!space && !!last && !last.back && (last.passed.includes(space.id) || last.landed === space.id) && who.includes(last.playerId);
  });

  /** A landing run here (`run`): a question it put up for everyone, nobody picked, picks who it's for (HOST-UX-SPEC 1.11). */
  function landing(run: () => string): string {
    const asked = session.asked?.id;
    const said = run();
    const pick = landerToPick(session, asked, who.length === 1 ? who[0] : undefined, selected);
    if (pick) onpick?.(pick);
    return said;
  }

  /** `anyway` (Shift+click): one that needs a token runs without it (HOST-UX-SPEC 4.5). */
  function run(a: Action, on: 'land' | 'pass', anyway = false): void {
    if (!space) return;
    if (needsPlayers(a, game) && !who.length) return void toast('Pick who it’s for first');
    // (For the players picked: nobody picked, it does nothing, and a landing isn't run.)
    if ('who' in a && a.who === 'selected' && !selected.length) return void toast('Pick who it’s for first (1–9)');
    // (A score card waits where ▶ Run all puts it: under the landing box when the turn landed here, so Next turn ▶ asks.)
    const ctx: RunContext = {
      game,
      session,
      live: app.live,
      board: round,
      bs,
      hide: !dual,
      selected,
      chosen: who,
      teams,
      ...(anyway ? { anyway: true } : {}),
      ...offersIn(session, `space:${space.id}`),
      offerScore: offersIn(session, spacePlace(bs, space), bs).offerScore,
    };
    // (A one of a kind for several players: who gets it is picked first, 1–9, HOST-UX-SPEC 1.10.)
    const ask = uniqueAsk(ctx, a);
    if (ask) return void toast(ask);
    const words = spaceActText(game, seen, space, a, on, teams, session);
    const go = () => runAction(ctx, a, ...words);
    // (Where the turn's move landed: its landing counts as run.)
    if (on === 'land') {
      const said = landing(() => runLanding(game, session, space, go));
      return void toast(overruleHint(said), 3000);
    }
    // (A passing one for the move that passed (or landed on) this space, for its mover: one step with its mark, as the
    // turn box's Passed button does, so the check doesn't ask about it again and an Undo takes both back.)
    if (passCounts && bs.last) {
      if (passRan(bs.last, space, a)) return void toast('Already run in this move');
      let said = '';
      logged(
        session,
        words[0],
        () => {
          said = go();
          markPassRan(bs, space, a);
        },
        undefined,
        words[1],
      );
      return void toast(overruleHint(said), 3000);
    }
    toast(overruleHint(go()), 3000);
  }

  /** ▶ Run all (or ▶ Start): every landing action, for whoever its buttons are for. */
  function runAll(s: BoardSpace): void {
    const said = landing(() => runSpace(game, session, app.live, s, who, 'onLand', !dual));
    toast(said, 3000);
  }

  /** A zone's button, for the selected players, else whoever's turn it is: its 🤫 offer waits under this card. */
  function runOwn(z: BoardZone, a: Action, anyway = false): void {
    toast(overruleHint(runZoneAction(game, session, app.live, z, a, who, selected, !dual, `zone:${z.id}`, anyway)), 3000);
  }

  /** 👁 Show to viewers, or 🙈 Hide from viewers (any space: a plain one hides as a “?” tile). */
  function showIt(s: BoardSpace, shown: boolean): void {
    setSpaceShown(session, round, s, shown);
  }
</script>

{#if zone}
  <div class="card" role="dialog" aria-label="Zone: {zone.name}" data-zone-card>
    <div class="row head">
      <b>🌀 {zone.name}</b>
      <span class="tag">Off the board</span>
      <span class="spacer"></span>
      <button class="ghost small" onclick={onclose} aria-label="Close" title="Esc">✕</button>
    </div>
    <!-- (A zone's notes aren't secret: they're on the notes row while someone is in it too.) -->
    {#if zone.hostNotes}<div class="notes">📝 {zone.hostNotes}</div>{/if}
    <div class="row">
      <span class="muted small">In it:</span>
      {#each on as p (p.id)}
        <span class="chip" style:background={p.color} style:color={textOn(p.color)} data-player-id={p.id}>{p.name}</span>
      {:else}
        <span class="muted small">nobody</span>
      {/each}
    </div>
    {#if own.length}
      <div class="row" data-zone-buttons>
        <span class="muted small">Its buttons{who.length ? ` (${whoNames})` : ''}:</span>
        {#each own as a (a.id)}<button class="small" title={needsTitle(a)} onclick={(e) => runOwn(zone, a, e.shiftKey)}>{actText(a, 'zone')}</button>{/each}
      </div>
    {:else}
      <span class="muted small">No buttons in this zone.</span>
    {/if}
    <div class="row">
      <button
        class="small"
        disabled={!who.length || who.every((id) => bs.positions[id]?.zone === zone.id)}
        onclick={() => sendNow(game, session, who, { zone: zone.id }, !dual)}
      >
        📍 Send {selected.length ? `the selected (${selected.length})` : playerName(session, turnId)} here
      </button>
      {#if bs.zoneShown === zone.id}<button class="small ghost" onclick={() => (bs.zoneShown = null)} title="Viewers see the board again"
          >📺 Back to the board</button
        >
      {:else}<button class="small" onclick={() => (bs.zoneShown = zone.id)} title="Viewers see its screen (📺 On screen says so too)">📺 Show its screen</button
        >{/if}
    </div>
  </div>
{:else if space}
  <div class="card" role="dialog" aria-label="Space: {spaceSaid(seen, space, !dual)}">
    <div class="row head">
      <b>{spaceShown(round, seen, space.id, !dual)}</b>
      {#if isStart}<span class="tag">🏁 Start</span>{/if}
      {#if space.secret || hidden}<span class="vis" class:off={hidden}>{hidden ? '🙈 Hidden from viewers' : '👁 Viewers see it'}</span>{/if}
      <span class="spacer"></span>
      <button class="ghost small" onclick={onclose} aria-label="Close" title="Esc">✕</button>
    </div>
    <!-- (One window: a secret space's note waits for 👁 Show to viewers, as its name does.) -->
    {#if space.hostNotes && (dual || !hidden)}<div class="notes">📝 {space.hostNotes}</div>{/if}
    <div class="row">
      <span class="muted small">Here:</span>
      {#each on as p (p.id)}
        <span class="chip" style:background={p.color} style:color={textOn(p.color)} data-player-id={p.id}>{p.name}</span>
      {:else}
        <span class="muted small">nobody</span>
      {/each}
    </div>
    {#if land.length}
      <div class="row">
        <span class="muted small">Landing on it{who.length ? ` (${whoNames})` : ''}:</span>
        {#each land as a (a.id)}<button class="small" title={needsTitle(a)} onclick={(e) => run(a, 'land', e.shiftKey)}>{actText(a, 'land')}</button>{/each}
        {#if land.length > 1}
          <button
            class="small"
            onclick={() => runAll(space)}
            title={land.some(decidingAction) ? 'Its roll (or spin, or question) first: then press the outcome it comes to' : 'Every landing action, in order'}
            >▶ {land.some(decidingAction) ? 'Start' : 'Run all'}</button
          >
        {/if}
      </div>
    {/if}
    {#if pass.length}
      <div class="row">
        <span class="muted small">Passing it:</span>
        {#each pass as a (a.id)}{@const ran = passCounts && passRan(bs.last, space, a)}<button
            class="small"
            disabled={ran}
            title={ran ? 'Run in this move' : needsTitle(a)}
            onclick={(e) => run(a, 'pass', e.shiftKey)}>{ran ? '✓ ' : ''}{actText(a, 'pass')}</button
          >{/each}
      </div>
    {/if}
    {#if !space.onLand?.length && !space.onPass?.length}<span class="muted small">No buttons on this space.</span>{/if}
    <div class="row">
      <button
        class="small"
        disabled={!who.length || who.every((id) => bs.positions[id]?.space === space.id)}
        onclick={() => sendNow(game, session, who, { space: space.id }, !dual)}
      >
        📍 Move {selected.length ? `the selected (${selected.length})` : playerName(session, turnId)} here
      </button>
      <span class="muted small">or drag a piece onto it</span>
      {#if hidden}<button class="small" onclick={() => showIt(space, true)}>👁 Show to viewers</button>
      {:else}<button
          class="small ghost"
          onclick={() => showIt(space, false)}
          title="Viewers see a “?” in its place until you show it again (Ctrl+Z puts it back)">🙈 Hide from viewers</button
        >{/if}
    </div>
  </div>
{/if}

<style>
  .card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    border: 1px solid var(--accent);
    border-radius: 8px;
    background: rgba(79, 124, 255, 0.08);
  }
  .row {
    display: flex;
    gap: 6px;
    align-items: center;
    flex-wrap: wrap;
  }
  .tag {
    font-size: 12px;
    padding: 1px 6px;
    border-radius: 6px;
    background: var(--panel-2);
  }
  .vis {
    font-size: 12px;
    color: var(--good);
  }
  .vis.off {
    color: var(--warn);
  }
  .notes {
    font-size: 12px;
    background: var(--panel-2);
    padding: 2px 8px;
    border-radius: 6px;
  }
  .chip {
    padding: 1px 8px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 700;
  }
  .small {
    font-size: 12px;
  }
</style>
