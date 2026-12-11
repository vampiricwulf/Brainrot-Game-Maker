<!--
  💠 Give (docs/JUST-SLIDES-SPEC.md, area G): the tokens the open tile's slide hands out, beside 🙈 Hidden here: one press
  gives one to the player named (who's selected, else who was marked right, else who picked the tile), as one undoable
  step. Only prizes viewers can see now (prizes.ts prizesDue, prizeArrived): the panel is on stream in one window, so one
  named before its card is turned would give it away, and a 🔒 token is "a token" there. A given one stays as its ✓: press
  it to take it back.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { announce } from '../../lib/announce';
  import { app, toast } from '../../lib/app.svelte';
  import type { Game, PrizeGiven, Session, SlideElement } from '../../lib/model';
  import { prizeArrived, prizeGiven, prizeGoesBackTo, prizeReceiver, prizesDue, prizeWords, type Prize } from '../../lib/prizes';
  import { currentClueInfo } from '../../lib/session';
  import { roundSlideOnStage } from '../../lib/stageitems';
  import { tokenOf } from '../../lib/tokens';
  import { holderName, stepText } from '../../lib/toolset';
  import { touchScreen } from '../../lib/touch.svelte';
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
  const slide = $derived(roundSlideOnStage(session, game));
  const due = $derived(prizesDue(game, session, app.live));

  // When each was first on stage for viewers on this visit to the tile: one with a late entrance is listed once it's in.
  const visit = $derived(session.currentClue ? `${JSON.stringify(session.currentClue)} ${session.clueAt ?? 0}` : '');
  let seen = $state.raw<{ visit: string; at: Record<string, number> }>({ visit: '', at: {} });
  let now = $state(Date.now());
  $effect(() => {
    const ids = due.map((p) => p.el.id);
    const on = visit;
    untrack(() => {
      const at = seen.visit === on ? seen.at : {};
      const fresh = ids.filter((id) => !(id in at));
      if (seen.visit === on && !fresh.length) return;
      now = Date.now();
      seen = { visit: on, at: { ...at, ...Object.fromEntries(fresh.map((id) => [id, now])) } };
    });
  });
  const arrived = (el: SlideElement): boolean => prizeArrived(el, seen.visit === visit && el.id in seen.at ? (now - seen.at[el.id]) / 1000 : 0);
  const waiting = $derived(due.some((p) => !arrived(p.el)));
  $effect(() => {
    if (!waiting) return;
    const t = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(t);
  });

  const prizes = $derived(due.filter((p) => arrived(p.el)));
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
    const clue = currentClueInfo(session, game)?.clue;
    if (!to || !clue) return;
    const got = givePress(guard, e, game, session, p.el, to, { viewer, live: app.live });
    if (got?.did === 'given') sayStep();
    else if (got?.did === 'ask') onasktoken?.({ what: 'move', field: p.f.id, player: to, prize: { item: p.el.id, clue: clue.id } });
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
            ? `Give it to ${who}${touchScreen.on ? '' : ' (Ctrl+Z takes it back)'}`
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
