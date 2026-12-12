<!--
  💠 Give (docs/JUST-SLIDES-SPEC.md, area G): the tokens the slide on stage hands out (a tile's, a Slides round's, a Final's,
  beside 🙈 Hidden here; a board game zone's screen, on the board game's tools row: docs/HOST-UX-SPEC.md 2.4): one press
  gives one to the player named (who's selected, else on a tile who was marked right, else who picked the tile; in a
  board game whose turn it is), as one undoable step. Only prizes viewers can see now (prizes.ts prizesHere): the panel is on stream in one window, so one
  named before its card is turned would give it away, and a 🔒 token is "a token" there. A given one stays as its ✓: press
  it to take it back.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { announce } from '../../lib/announce';
  import { app, toast } from '../../lib/app.svelte';
  import type { Game, PrizeGiven, Session } from '../../lib/model';
  import {
    prizeClock,
    prizeGiven,
    prizeGoesBackTo,
    prizeHome,
    prizeReceiver,
    prizesDue,
    prizesEntering,
    prizesHere,
    prizeShowing,
    prizeWords,
    shownSecs,
    type Prize,
    type PrizeClock,
  } from '../../lib/prizes';
  import { tokenOf } from '../../lib/tokens';
  import { holderName, stepText } from '../../lib/toolset';
  import { touchScreen } from '../../lib/touch.svelte';
  import { isTextField } from '../../lib/undokeys';
  import { panelViewer, statSeenBy } from '../../lib/visibility';
  import type { TokenAskReq } from '../rpg/hostops';
  import { givePress, takePress } from './giveops';
  import { panelGuard } from './slots.svelte';

  let {
    game,
    session,
    selected,
    dual = true,
    onasktoken,
  }: {
    game: Game;
    session: Session;
    /** The players picked on the panel: the first one gets it. */
    selected: string[];
    dual?: boolean;
    /** A one-of-a-kind token someone else holds: the panel's strip asks to move it. */
    onasktoken?: (a: TokenAskReq) => void;
  } = $props();

  const viewer = $derived(panelViewer(!dual));
  const slide = $derived(prizeHome(game, session)?.slide);
  const due = $derived(prizesDue(game, session, app.live));

  // When each one's entrance began on the stage, since its slide last came up: one that comes in late is listed once it's in.
  const on = $derived(prizeShowing(game, session, app.live));
  const entering = $derived(prizesEntering(game, session, app.live));
  let clock = $state.raw<PrizeClock>({ on: '', at: {} });
  let now = $state(Date.now());
  $effect(() => {
    const [showing, ids] = [on, entering];
    // (Its card turned, or what was over the stage gone: `now` only ticks while one is waited for, so it's read again.)
    void due;
    untrack(() => {
      now = Date.now();
      clock = prizeClock(clock, showing, ids, now);
    });
  });
  const prizes = $derived(prizesHere(game, session, { live: app.live, shownFor: (el) => shownSecs(clock, on, el.id, now) }));
  const waiting = $derived(due.length > prizes.length);
  $effect(() => {
    if (!waiting) return;
    const t = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(t);
  });

  const to = $derived(prizeReceiver(game, session, selected));
  const who = $derived(to ? holderName(session, to) : '');
  const keys = $derived(Math.min(9, session.players.length) > 1 ? `1–${Math.min(9, session.players.length)}` : '1');

  const guard = panelGuard();
  /** The step just made, said to a screen reader (the group itself shows it). */
  const sayStep = () => {
    const a = session.actionLog?.at(-1);
    if (a) announce(stepText(a, !dual));
  };
  function give(p: Prize, e: MouseEvent): void {
    const home = prizeHome(game, session);
    if (!to || !home) return;
    // (Shift+click moves a one of a kind without asking: the browser's Shift+click would select text too.)
    if (e.shiftKey && e.detail >= 1 && !isTextField(document.activeElement)) getSelection()?.removeAllRanges();
    const got = givePress(guard, e, game, session, p.el, to, { viewer, live: app.live });
    if (got?.did === 'given') sayStep();
    else if (got?.did === 'ask') onasktoken?.({ what: 'move', field: p.f.id, player: to, prize: { item: p.el.id, clue: home.key } });
    else if (got?.why) toast(got.why, 3000);
  }
  function take(item: string, g: PrizeGiven, e: MouseEvent): void {
    const said = takePress(guard, e, game, session, item, g);
    if (said) toast(said, 3000);
    else if (said === '') sayStep();
  }
</script>

{#if prizes.length}
  <div class="here-group" role="group" aria-label="Give" data-give-row>
    {#if to}
      <span class="nm" title="Give {who}:">Give <span class="who">{who}</span>:</span>
    {:else}
      <span class="nm">Give:</span>
      <span class="hint">{touchScreen.on ? 'tap who gets it' : `pick who gets it (${keys})`}</span>
    {/if}
    {#each prizes as p (p.el.id)}
      {#each prizeGiven(session, p.el.id) as g (g.at)}
        {@const f = tokenOf(game, session, g.token)}
        {@const what = prizeWords(f, g.n, viewer, g.to, p.el, slide?.elements)}
        {@const name = holderName(session, g.to)}
        {@const gone = !session.players.some((x) => x.id === g.to)}
        <!-- (A masked move never says who it came from.) -->
        {@const from = f && statSeenBy(f, viewer, g.to) ? prizeGoesBackTo(game, session, g) : undefined}
        <button
          class="small given"
          data-given={p.el.id}
          disabled={gone}
          aria-label="Take {what} back from {name}"
          title={gone
            ? `${name} is out of the game`
            : from
              ? `Given. Press to give it back to ${holderName(session, from)}`
              : `Given. Press to take it back from ${name}`}
          onclick={(e) => take(p.el.id, g, e)}>✓ {what} to {name}</button
        >
      {/each}
      {#if p.left}
        {@const what = prizeWords(p.f, p.left, viewer, to, p.el, slide?.elements)}
        <button
          class="small"
          data-give={p.el.id}
          disabled={!to}
          aria-label={to ? `Give ${what} to ${who}` : `Give ${what}`}
          title={to
            ? `Give it to ${who}${touchScreen.on ? '' : ' (Ctrl+Z takes it back). Shift+click: one of a kind someone else has moves without asking'}`
            : touchScreen.on
              ? 'Tap who gets it first'
              : `Pick who gets it first (${keys})`}
          onclick={(e) => give(p, e)}>{what}</button
        >
      {/if}
    {/each}
  </div>
{/if}

<style>
  .nm {
    display: inline-flex;
    white-space: pre;
  }
  .who {
    max-width: 12em;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .given {
    opacity: 0.65;
  }
</style>
