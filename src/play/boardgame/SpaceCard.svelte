<!--
  The host's card for a space clicked on the board (like an RPG object's card): its notes, who is on it, its landing
  and passing action buttons (for the selected players, else whoever's turn it is), putting players there, and
  revealing a secret space. Esc closes it. Every change is one undoable step.
-->
<script lang="ts">
  import { app, toast } from '../../lib/app.svelte';
  import { textOn } from '../../lib/colors';
  import { describeAction, needsPlayers, runAction, screenTargetWords } from '../../lib/actions';
  import { teamsOn } from '../../lib/buzz';
  import { buzzerOn } from '../../lib/remote.svelte';
  import type { Action, BoardGameRound, BoardGameState, BoardSpace, Game, Session } from '../../lib/model';
  import { liveGame } from '../../lib/tokens';
  import { spaceSaid, spaceShown, unrevealed } from '../../lib/boardgame';
  import { spaceSeen } from '../../lib/hidden';
  import { nameList } from '../../lib/session';
  import { actsShown, decidingAction, playerName, runLanding, runSpace, sendNow, setSpaceShown, spaceActText } from './bgops';
  import { offerIn } from '../host/offered.svelte';

  let {
    game,
    session,
    space,
    round,
    bs,
    selected,
    turnId,
    dual,
    onclose,
  }: {
    game: Game;
    session: Session;
    space: BoardSpace;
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
  } = $props();

  const who = $derived(selected.length ? selected : turnId ? [turnId] : []);
  const whoNames = $derived(nameList(who.map((id) => playerName(session, id))) || 'nobody');
  const on = $derived(session.players.filter((p) => bs.positions[p.id]?.space === space.id));
  /** How its spaces are seen now (what the host showed: Session.reveals, hidden.ts). */
  const seen = $derived(spaceSeen(session, round.id));
  const hidden = $derived(unrevealed(seen, space));
  const isStart = $derived((round.start ?? round.spaces[0]?.id) === space.id);
  /** Each player is a team (phone buzzers with Teams): the 🎯 wheel is "Pick a team". */
  const teams = $derived(buzzerOn(game.settings) && teamsOn(game.settings));
  /** Its buttons (one window: a secret space's 📝 notes wait for 👁 Show to viewers, as its notes field does). */
  const land = $derived(actsShown(seen, space, space.onLand, !dual));
  const pass = $derived(actsShown(seen, space, space.onPass, !dual));
  /** A button's words (a Send to a secret space says “?” in one window, as on the landing row). */
  /** (As the show has its tokens: one shown on the plates mid-show by name.) */
  const live = $derived(liveGame(game, session));
  // (One window: a Show / Hide of a map screen names it only once the party has stood on it.)
  const actText = (a: Action, on: 'land' | 'pass') =>
    (!dual && screenTargetWords(live, session, a)) || describeAction(live, a, on, teams, dual ? undefined : seen);

  function run(a: Action, on: 'land' | 'pass'): void {
    if (needsPlayers(a, game) && !who.length) return void toast('Pick who it’s for first');
    // (For the players picked: nobody picked, it does nothing, and a landing isn't run.)
    if ('who' in a && a.who === 'selected' && !selected.length) return void toast('Pick who it’s for first (1–9)');
    const go = () =>
      runAction(
        { game, session, live: app.live, board: round, bs, hide: !dual, selected, chosen: who, teams, offerCard: offerIn(session, `space:${space.id}`) },
        a,
        ...spaceActText(game, seen, space, a, on, teams, session),
      );
    // (Where the turn's move landed: its landing counts as run.)
    toast(on === 'land' ? runLanding(game, session, space, go) : go(), 3000);
  }

  /** 👁 Show to viewers, or 🙈 Hide from viewers (any space: a plain one hides as a “?” tile). */
  function showIt(shown: boolean): void {
    setSpaceShown(session, round, space, shown);
  }
</script>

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
      {#each land as a (a.id)}<button class="small" onclick={() => run(a, 'land')}>{actText(a, 'land')}</button>{/each}
      {#if land.length > 1}
        <button
          class="small"
          onclick={() => toast(runSpace(game, session, app.live, space, who, 'onLand', !dual), 3000)}
          title={land.some(decidingAction) ? 'Its roll (or spin, or question) first: then press the outcome it comes to' : 'Every landing action, in order'}
          >▶ {land.some(decidingAction) ? 'Start' : 'Run all'}</button
        >
      {/if}
    </div>
  {/if}
  {#if pass.length}
    <div class="row">
      <span class="muted small">Passing it:</span>
      {#each pass as a (a.id)}<button class="small" onclick={() => run(a, 'pass')}>{actText(a, 'pass')}</button>{/each}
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
    {#if hidden}<button class="small" onclick={() => showIt(true)}>👁 Show to viewers</button>
    {:else}<button class="small ghost" onclick={() => showIt(false)} title="Viewers see a “?” in its place until you show it again (Ctrl+Z puts it back)"
        >🙈 Hide from viewers</button
      >{/if}
  </div>
</div>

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
