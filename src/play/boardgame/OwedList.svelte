<!--
  What the turn's move owes, by the blue button (HOST-UX-SPEC 3.2): the spaces passed and landed on, a line each, each
  action its own small button, a run one marked ✓. The blue button runs every line not run yet (“▶ Coin: Coins +2 ▶ next
  turn”); these are for one at a time, or again. In one window it sits in the column right of the round's box, above the
  blue button; beside the stage, right above the button.
-->
<script lang="ts">
  import { app, hint, toast } from '../../lib/app.svelte';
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
  import { spaceById, spaceShown, unrevealed } from '../../lib/boardgame';
  import { spaceSeen } from '../../lib/hidden';
  import type { Action, BoardSpace, Game, Session } from '../../lib/model';
  import { liveGame } from '../../lib/tokens';
  import { logged } from '../../lib/toolset';
  import { actsShown, boardNow, landerToPick, landingRan, markPassRan, passRan, revealSpace, runLanding, spaceActText } from './bgops';
  import { offersIn } from '../host/offered.svelte';

  let { game, session, selected = $bindable(), dual }: { game: Game; session: Session; selected: string[]; dual: boolean } = $props();

  const now_ = $derived(boardNow(game, session));
  const round = $derived(now_.round);
  const bs = $derived(now_.bs);
  const last = $derived(bs?.last);
  const landed = $derived(round && last?.landed ? spaceById(round, last.landed) : undefined);
  // (The space landed on shows its passing buttons with its own, once: not here too after a loop round it.)
  const passed = $derived(
    round && last
      ? last.passed
          .filter((id) => id !== last.landed)
          .map((id) => spaceById(round, id))
          .filter((s): s is BoardSpace => !!s?.onPass?.length)
      : [],
  );
  // (A 🤫 card these buttons offer shows under the turn box, where the landing's go.)
  const ctx = $derived<RunContext>({
    game,
    session,
    live: app.live,
    board: round,
    bs,
    hide: !dual,
    selected,
    teams: buzzerOn(game.settings) && teamsOn(game.settings),
    ...offersIn(session, 'land', bs),
  });
  /** How its spaces are seen now (what the host showed: Session.reveals, hidden.ts). */
  const seen = $derived(spaceSeen(session, round?.id ?? ''));
  /** A space's name here: in one window (on stream), a secret one not revealed yet is “?”, as on the board. */
  const shown = (id: string | undefined) => (round && bs ? spaceShown(round, seen, id, !dual) : '?');
  /** (A button's words, as the show has its tokens: one shown on the plates mid-show by name. A step's words, kept, go by the game's: `g`.) */
  const liveNow = $derived(liveGame(game, session));
  // (One window: a Show / Hide of a map screen names it only once the party has stood on it.)
  const actText = (a: Action, on: ActionOn, g: Game = liveNow) =>
    (!dual && screenTargetWords(g, session, a)) || describeAction(g, a, on, ctx.teams, dual ? undefined : seen);
  /** A button's name here: what it does, and (a "Host picks who" one) who, the mover these are for (→ Ann, HOST-UX-SPEC 4.3). */
  const label = (a: Action, on: ActionOn) =>
    actText(a, on) +
    needsTail(game, session, a, !dual) +
    (last && picksWho(a, game) ? whoArrow(session, whoFor(game, session, selected, { picked: [last.playerId] })) : '');
  /** The landing's own list ran (by the blue button, a button here, its card…). */
  const ran = $derived(!!last && landingRan(session, last));

  /** A button that needs a token says how to overrule it (HOST-UX-SPEC 4.5). */
  const needsTitle = (a: Action) => (a.needs ? 'Shift+click runs it without the token it needs' : undefined);

  /** A passed or landed space's button: logged with the space's name, as from its card. `anyway` (Shift+click): one that needs a token runs without it. */
  function run(s: BoardSpace, a: Action, who: string, on: 'land' | 'pass', anyway = false): void {
    if (needsPlayers(a, game) && !who) return void hint('Pick who it’s for first');
    // (For the players picked: nobody picked, it does nothing, and the landing isn't run.)
    if ('who' in a && a.who === 'selected' && !selected.length) return void hint('Pick who it’s for first (1–9)');
    // (A one of a kind for several players: who gets it is picked first, HOST-UX-SPEC 1.10.)
    const ask = uniqueAsk({ ...ctx, chosen: [who] }, a);
    if (ask) return void hint(ask);
    const words: [string, string?] = bs ? spaceActText(game, seen, s, a, on, !!ctx.teams, session) : [`${s.name}: ${actText(a, on, game)}`];
    const go = () => runAction({ ...ctx, chosen: [who], ...(anyway ? { anyway: true } : {}) }, a, ...words);
    // (The landing's own: it counts as run, for the blue button. A question it put up, for everyone: the lander picked, so
    // ✔ marks them.)
    if (on === 'land') {
      const asked = session.asked?.id;
      toast(overruleHint(runLanding(game, session, s, go)), 3000);
      const pick = landerToPick(session, asked, who, selected);
      if (pick) selected = pick;
      return;
    }
    // (A passing one: one step, with its mark, so the blue button doesn't run it again and its button is ticked; an Undo
    // takes both back.)
    if (passRan(last, s, a)) return;
    let said = '';
    logged(
      session,
      words[0],
      () => {
        said = go();
        if (bs) markPassRan(bs, s, a);
      },
      undefined,
      words[1],
    );
    toast(overruleHint(said), 3000);
  }
</script>

{#if round && bs && last && (passed.length || landed)}
  <!-- One line per space: the spaces passed, then the one landed on (in sight after each move). -->
  <div class="row acts" data-landing>
    {#each passed as s (s.id)}
      <span class="line">
        <span class="muted small">Passed {shown(s.id)}:</span>
        {#each actsShown(seen, s, s.onPass, !dual) as a (a.id)}{@const done = passRan(last, s, a)}<button
            class="small"
            disabled={done}
            title={done ? 'Run in this move' : needsTitle(a)}
            onclick={(e) => run(s, a, last.playerId, 'pass', e.shiftKey)}>{done ? '✓ ' : ''}{label(a, 'pass')}</button
          >{/each}
      </span>
    {/each}
    {#if landed}
      <!-- Landing on a space counts as passing it too (landing on Start still pays), unless sent back onto it (passed on
           the way there this turn, it's still owed) or put there by hand. -->
      {@const passOn = last.byHand || (last.back && !last.passed.includes(landed.id)) ? [] : actsShown(seen, landed, landed.onPass, !dual)}
      <!-- (One window: a secret space's 📝 notes wait for 👁 Show to viewers, as its name does: actsShown.) -->
      {@const landOn = actsShown(seen, landed, landed.onLand, !dual)}
      <span class="line">
        <span
          class="small"
          title={ran && landOn.length
            ? 'Its actions ran in this move'
            : last.byHand
              ? 'Put there by hand: its buttons, for a correction, never run by the blue button'
              : undefined}
          >{ran && landOn.length ? '✓ ' : ''}{last.byHand ? 'Put on' : 'Landed on'} <b>{shown(landed.id)}</b>{!dual && unrevealed(seen, landed)
            ? ' (secret)'
            : ''}{passOn.length ? ' (counts as passing)' : ''}{landOn.length || passOn.length ? ':' : '.'}</span
        >
        {#each passOn as a (a.id)}{@const done = passRan(last, landed, a)}<button
            class="small"
            disabled={done}
            title={done ? 'Run in this move' : needsTitle(a)}
            onclick={(e) => run(landed, a, last.playerId, 'pass', e.shiftKey)}>{done ? '✓ ' : ''}{label(a, 'pass')}</button
          >{/each}
        {#each landOn as a (a.id)}<button class="small" title={needsTitle(a)} onclick={(e) => run(landed, a, last.playerId, 'land', e.shiftKey)}
            >{label(a, 'land')}</button
          >{/each}
        {#if unrevealed(seen, landed)}<button class="small ghost" onclick={() => revealSpace(session, round, landed)}>👁 Show to viewers</button>{/if}
        <!-- (One window: a secret space's note waits for 👁 Show to viewers, as its name does.) -->
        {#if landed.hostNotes && !dual && !unrevealed(seen, landed)}<span class="notes">📝 {landed.hostNotes}</span>{/if}
      </span>
    {/if}
  </div>
{/if}

<style>
  /* (In the blue button's cell: a line of its own, as wide as the cell, adding nothing to its width.) */
  .acts {
    flex: 1 0 100%;
    contain: inline-size;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    padding: 4px 8px;
    border: 1px solid var(--accent);
    border-radius: 8px;
    background: rgba(79, 124, 255, 0.08);
    max-height: 9.5em;
    overflow: auto;
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 6px;
    align-items: center;
  }
  .small {
    font-size: 12px;
  }
  .acts button {
    min-height: 28px;
  }
  @media (hover: none) {
    .acts button {
      min-height: 32px;
    }
  }
  .notes {
    background: var(--panel-2);
    padding: 2px 8px;
    border-radius: 6px;
    font-size: 12px;
  }
</style>
