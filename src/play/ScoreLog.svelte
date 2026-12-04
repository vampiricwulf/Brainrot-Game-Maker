<!--
  📜 Log: one list, newest first (lib/timeline.ts): every score, step and roll, "● Now", the round headings, ↶ Undo to
  here / ↷ Redo to here. An "Only scores" tick keeps the score rows and the steps with points inside. Each row's ⋯ (or
  its right-click) has its menu: ↶ Undo / ↷ Redo to here, Give to Bob, Change to ✔ / ✘, ↩ Put back on the board, ✕ Don't
  count / ↩ Count again (↷ Redo just this on an undone one); a score for several players opens ("▸ 3 players") to turn
  one player's part off or on. In one window it sits in the host panel's box (it's on stream: quiet words throughout).
-->
<script lang="ts">
  import { formatPoints, roundName, type Game, type RollEvent, type ScoreEvent, type Session } from '../lib/model';
  import { ROUND_MODES } from '../lib/modes';
  import { ordinal } from '../lib/rank';
  import { describeStep, giveTo, logMark, nameList, offBoardTag, stepOf, switchChain, switchPast, toggleEvent, toggleStep } from '../lib/session';
  import { redoStepBlocker, scoreRows, timelineRows, type TimelineRow } from '../lib/timeline';
  import { settleGains, type Undone } from '../lib/toolset';
  import { panelViewer } from '../lib/visibility';
  import InlineAsk from './host/InlineAsk.svelte';
  import { onMount } from 'svelte';
  import { announce } from '../lib/announce';
  import { toast } from '../lib/app.svelte';
  import { dropMenu, showMenu, type MenuEntry } from '../lib/menustate.svelte';
  import { browserMenuFits } from '../lib/nomenu';

  let {
    game,
    session,
    sym,
    scoresOnly = $bindable(false),
    onreopen,
    onback,
    onredoto,
    onredoone,
    onclose,
    area = null,
    beside = null,
    spinning = [],
    hide = false,
    undos = [],
  }: {
    game: Game;
    session: Session;
    sym: string;
    /** "Only scores" ticked: the score rows and the steps with points inside, nothing else (for the show, not saved). */
    scoresOnly?: boolean;
    /** Put a used tile back on the board. */
    onreopen?: (clueId: string) => void;
    /** Undo everything newer than this row. */
    onback: (row: TimelineRow) => void;
    /** Redo up to this (undone) row. */
    onredoto: (row: TimelineRow) => void;
    /** ↷ Redo just this (an undone score row), the steps undone before it staying undone. */
    onredoone?: (row: TimelineRow) => void;
    onclose: () => void;
    /** Single window: the host panel's box. The log shows in there, never over the stage viewers see. */
    area?: { top: number; left: number; width: number; height: number } | null;
    /**
     * With an audience window: the room beside the host's stage preview and info (taken from them), so the host panel
     * under them keeps its full width.
     */
    beside?: { top: number; left: number; height: number } | null;
    /** Rolls whose wheel, dice or roll-off is still going: their result waits for the landing (this log can be on stream). */
    spinning?: string[];
    /** Single window (this log is on stream): steps say their quiet text, a secret board-game space as “? (secret)”. */
    hide?: boolean;
    /** Play's Undos, newest last: the undone rows go in the order ↷ Redo brings them back. */
    undos?: readonly Undone[];
  } = $props();
  const byId = $derived(Object.fromEntries([...(session.removedPlayers ?? []), ...session.players].map((p) => [p.id, p])));
  const removed = $derived(new Set((session.removedPlayers ?? []).map((p) => p.id)));
  /** A roll still going on stage: "… spinning" (a wheel) or "… rolling" (dice, a roll-off) in place of its result, until it lands. */
  const stillSpinning = (id: string) => spinning.includes(id);
  const going = (r: RollEvent | undefined) => (r && r.source !== 'wheel' ? '… rolling' : '… spinning');
  const name = (id: string) => (byId[id] ? byId[id].name + (removed.has(id) ? ' (removed)' : '') : '(removed player)');
  /**
   * A row's words: a roll still going, its name without the result; landed, who it was for (" · For: Ann & Bob"). With
   * "Only scores" ticked, a step with points inside says them after its words.
   */
  function rowText(row: TimelineRow): string {
    if (row.kind === 'roll') {
      const r = session.rollLog?.find((x) => x.id === row.id);
      if (stillSpinning(row.id)) return `${r?.name ?? 'Spin'}: ${going(r)}`;
      return r?.playerIds?.length ? `${row.text} · For: ${nameList(r.playerIds.map((id) => byId[id]?.name ?? '?'))}` : row.text;
    }
    if (row.kind === 'action' && scoresOnly && row.score?.length) return `${row.text}: ${describeStep(session, row.score, sym, hide, game)}`;
    return row.text;
  }
  const icon = { wheel: '🎡', dice: '🎲', rolloff: '🏁' } as const;
  const time = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  /** "+$200", "−$200", or "$0" (a Final judgment with nothing wagered). */
  const amount = (d: number) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${formatPoints(Math.abs(d), sym)}`;

  const all = $derived(timelineRows(session, game, sym, hide, undos));
  /** The rows shown: every one, or with "Only scores" the scores and the steps with points (their `steps` as counted on all). */
  const rows = $derived(scoresOnly ? scoreRows(all) : all);
  const undone = (r: TimelineRow) => r.kind !== 'roll' && r.state === 'redo';
  /** The list as shown: the undone steps, "● Now", then the rest, with a heading where the round changes. */
  const items = $derived.by(() => {
    const out: ({ kind: 'now' } | { kind: 'round'; text: string } | { kind: 'row'; row: TimelineRow; current: boolean })[] = [];
    let round: number | undefined;
    let current = true;
    rows.forEach((row, i) => {
      if (!undone(row) && (i === 0 || undone(rows[i - 1]))) out.push({ kind: 'now' });
      const r = row.round !== undefined ? game.rounds[row.round] : undefined;
      if (r && row.round !== round) out.push({ kind: 'round', text: `${ROUND_MODES[r.mode].icon} ${roundName(r, row.round)}` });
      if (row.round !== undefined) round = row.round;
      // Where things stand: the newest step that counts.
      const here = current && !undone(row) && row.kind !== 'roll' && row.state === 'done';
      if (here) current = false;
      out.push({ kind: 'row', row, current: here });
    });
    if (rows.length && undone(rows[rows.length - 1])) out.push({ kind: 'now' });
    return out;
  });
  /** The score rows for several players opened ("▾ 3 players"), by row id. */
  let expanded = $state<Record<string, boolean>>({});
  /** A jump of more than one step, waiting for its inline OK. */
  let asking = $state<TimelineRow | null>(null);
  // Anything done since it was asked changes how many steps it is: it's asked again.
  $effect(() => {
    void all;
    asking = null;
  });

  function jump(row: TimelineRow): void {
    if (row.steps > 1) asking = row;
    else go(row);
  }

  /** A mark a switched verdict took back (✘ → ✔): restored, it takes the switch back (so it never counts twice). */
  const held = (events: ScoreEvent[]): string | undefined =>
    // (🏅 A ranking's: only one ranking of a thing counts, and it counts whole.)
    events.some((e) => e.undone && e.rank)
      ? 'Brings back the whole ranking, and takes back any other ranking of the same thing'
      : events.some((e) => e.undone && switchChain(session, e.id).length)
        ? 'Takes back the switched verdict that replaced it'
        : undefined;

  /**
   * Give to Bob and Change to ✔ / ✘ for one player's counted score change(s) (`events`): points given to the wrong
   * player move to another, as one step that keeps the clue; a verdict on a clue changes, as ✔ / ✘ on the open clue
   * would. None for a removed player's, or a Final's (its rows re-judge it), or a 🏅 ranking's.
   */
  function fixItems(events: ScoreEvent[]): MenuEntry[] {
    const live = events.filter((e) => !e.undone);
    const who = live[0]?.playerId;
    // (Nor a 🏅 ranking's points: 🏅 Rank it again to change them.)
    if (!who || live.some((e) => e.playerId !== who || e.clueId?.startsWith('final:') || e.rank) || removed.has(who) || !byId[who]) return [];
    // (🎁 Settled first, as play's effect would just after: what it says never names a part left out, "Bob has Mario: not
    // given" told with it.)
    const done = (made: ScoreEvent[] | null, notes: string[] = []) => {
      notes.push(...settleGains(game, session, panelViewer(hide)));
      if (made?.length) announce(`Now ${describeStep(session, made, sym, hide, game)}`);
      if (notes.length) toast(notes.join(' · '), 3000);
    };
    const out: MenuEntry[] = session.players
      .filter((p) => p.id !== who)
      .map((p) => ({
        label: `Give to ${p.name}`,
        onclick: () =>
          done(
            giveTo(
              session,
              live.map((e) => e.id),
              p.id,
            ),
          ),
        hint: 'The same points, for the same clue',
      }));
    const e = live.length === 1 ? live[0] : null;
    // (A tile's, a question pop-up's, the tiebreaker's.)
    const mark = e ? logMark(session, e) : undefined;
    if (e && mark)
      out.push({
        label: `Change to ${mark.right ? '✘' : '✔'}`,
        onclick: () => {
          // (🎁 What the change to ✔ didn't give, as ✔ says it: "Bob has Mario: not given".)
          const notes: string[] = [];
          done(switchPast(session, game, e.id, notes), notes);
        },
      });
    return out;
  }

  function go(row: TimelineRow): void {
    asking = null;
    if (undone(row)) onredoto(row);
    else onback(row);
  }

  /** The tile a score row can put back on the board (a used tile's), else none. */
  const reopenOf = (row: TimelineRow) => (row.kind === 'score' && row.clueId && onreopen && session.used[row.clueId] ? row.clueId : undefined);

  /**
   * A row's menu (its ⋯, its right-click, Shift+F10 on its buttons), headed by its own words (in one window the quiet
   * ones), in one order: ↶ Undo to here or ↷ Redo to here; for a score, Give to Bob (each other player) and Change to ✔
   * / ✘, ↩ Put back on the board, then ✕ Don't count / ↩ Count again (↷ Redo just this on an undone one).
   */
  function rowItems(row: TimelineRow): MenuEntry[] {
    const inside = row.kind === 'action' && !!row.score?.length;
    const groups: MenuEntry[][] = [
      [
        undone(row)
          ? { label: '↷ Redo to here', onclick: () => jump(row) }
          : {
              label: '↶ Undo to here',
              onclick: () => jump(row),
              disabled: row.steps === 0,
              hint: inside
                ? 'Points inside a step: ↶ Undo to here takes them back with its tokens and stock'
                : row.steps
                  ? `Undo the ${row.steps} step${row.steps === 1 ? '' : 's'} after this`
                  : 'Nothing after it',
            },
      ],
    ];
    if (row.kind === 'score') {
      groups.push(row.state === 'done' ? fixItems(row.events) : []);
      const last: MenuEntry[] = [];
      // (A board tile's only: a question pop-up's or the tiebreaker's points have no tile to put back.)
      if (row.clueId && onreopen && !offBoardTag(row.clueId))
        last.push({
          label: '↩ Put back on the board',
          onclick: () => onreopen(row.clueId!),
          disabled: !reopenOf(row),
          hint: 'Put this tile back on the board',
        });
      if (row.state === 'done')
        last.push({
          label: '✕ Don’t count',
          onclick: () => toggleStep(session, row.id),
          hint: 'Only this one: the steps after it stay (↩ Count again brings it back)',
        });
      else if (row.state === 'redo') {
        if (onredoone) {
          // Waiting for Redo: brought back on its own, when it doesn't depend on a step Redo brings back before it.
          const blocker = redoStepBlocker(session, row.id, undos, sym, hide);
          last.push({
            label: '↷ Redo just this',
            onclick: () => onredoone(row),
            disabled: !!blocker,
            ...(blocker ? { detail: blocker } : { hint: 'Only this one: the steps undone before it stay undone' }),
          });
        }
      } else
        last.push({
          label: '↩ Count again',
          onclick: () => toggleStep(session, row.id),
          hint: held(session.scoreLog.filter((e) => stepOf(e) === row.id)) ?? 'Only this one',
        });
      groups.push(last);
    }
    const out: MenuEntry[] = [{ heading: rowText(row) }];
    for (const g of groups.filter((x) => x.length)) out.push(...(out.length > 1 ? [{ sep: true } as const] : []), ...g);
    return out;
  }

  /** A row's right-click: its menu (words selected to copy keep the browser's Copy). */
  function rowMenu(e: MouseEvent, row: TimelineRow): void {
    if (browserMenuFits(e.target, window.getSelection())) return;
    showMenu(e, rowItems(row));
  }

  // In the host panel (one window) it covers the panel: the keys go into it (the first row's first button, or ✕ with
  // nothing in it; never the tick), the panel under it is out of reach meanwhile, and closed, the keys go back to what
  // opened it (📜 Log).
  let box = $state<HTMLElement>();
  onMount(() => {
    // (With an audience window it opens beside the panel, which keeps the keys: screen readers are told where it is.)
    if (!area) return void announce('Log open, after the host panel');
    const from = document.activeElement as HTMLElement | null;
    const panel = box?.parentElement?.querySelector<HTMLElement>('.panel');
    panel?.setAttribute('inert', '');
    (box?.querySelector<HTMLButtonElement>('[data-log-row] button') ?? box?.querySelector<HTMLButtonElement>('header button[aria-label="Close"]'))?.focus();
    return () => {
      panel?.removeAttribute('inert');
      const lost = !document.activeElement || document.activeElement === document.body || !!box?.contains(document.activeElement);
      // (Unless something took the keys meanwhile: a key pressed at once after, like Esc closing a wheel.)
      if (from?.isConnected && lost) setTimeout(() => (!document.activeElement || document.activeElement === document.body) && from.focus());
    };
  });
</script>

<aside
  bind:this={box}
  class:in-panel={!!area}
  class:beside={!area && !!beside}
  style:top={area ? `${area.top}px` : beside ? `${beside.top}px` : undefined}
  style:left={area ? `${area.left}px` : beside ? `${beside.left}px` : undefined}
  style:width={area ? `${area.width}px` : undefined}
  style:height={area ? `${area.height}px` : beside ? `${beside.height}px` : undefined}
  aria-label="Log"
  data-log
>
  <header class="row">
    <h2 class="title">📜 Log</h2>
    <span class="spacer"></span>
    <label class="check" title="Only the score changes, and the steps with points inside (a purchase): no rolls, moves or tokens"
      ><input type="checkbox" bind:checked={scoresOnly} /> Only scores</label
    >
    <button class="ghost small" onclick={onclose} aria-label="Close">✕</button>
  </header>
  <p class="muted small intro">
    Newest first. <b>↶ Undo to here</b> undoes everything after a step, <b>↷ Redo to here</b> brings undone steps back; Ctrl+Z and Ctrl+Y (or Ctrl+Shift+Z) go
    one at a time. A score's <b>⋯</b> (or a right-click) gives it to someone else, changes its ✔ / ✘, or turns it off with <b>✕ Don’t count</b>.
  </p>
  <!-- (A list only with something in it: its rows, round names and ● Now are all its items.) -->
  <div class="list tl" role={items.length ? 'list' : undefined}>
    {#each items as it, i (it.kind === 'row' ? `${it.row.kind}:${it.row.id}` : `${it.kind}:${i}`)}
      {#if it.kind === 'now'}
        <div class="now" role="listitem"><span><span aria-hidden="true">●</span> Now</span></div>
      {:else if it.kind === 'round'}
        <div class="round" role="listitem">{it.text}</div>
      {:else}
        {@const row = it.row}
        {@const back = !undone(row) && row.steps > 0}
        {@const reopen = reopenOf(row)}
        {@const off = row.kind === 'score' && row.state === 'off'}
        {@const many = row.kind === 'score' && row.events.length > 1 ? row.events : null}
        {@const open = !!many && !!expanded[row.id]}
        <div
          class="item"
          class:redo={undone(row)}
          class:off
          class:moment={row.kind === 'roll'}
          class:current={it.current}
          class:asked={asking?.kind === row.kind && asking.id === row.id}
          role="listitem"
          aria-current={it.current ? 'step' : undefined}
          data-log-row
          oncontextmenu={(e) => rowMenu(e, row)}
        >
          <span class="time muted">{time(row.ts)}</span>
          <span class="icon" aria-hidden="true">
            {#if undone(row)}↷
            {:else if row.kind === 'score'}
              <span class="dots"
                >{#each row.events as e (e.id)}<span class="dot" style:background={byId[e.playerId]?.color ?? '#666'}></span>{/each}</span
              >
            {:else if row.kind === 'roll'}{icon[row.source]}
            {:else}•{/if}
          </span>
          <span class="text"
            ><span class="words" class:selectable={!hide}>{rowText(row)}</span>{#if off}
              <!-- (Struck through, and said: for a screen reader, and a host who doesn't notice the strike.) -->
              <span class="nc">not counted</span>{/if}{#if many}
              <button class="link players" aria-expanded={open} onclick={() => (expanded[row.id] = !open)}>{open ? '▾' : '▸'} {many.length} players</button
              >{/if}</span
          >
          <span class="acts">
            {#if reopen}
              <button class="small ghost" onclick={() => onreopen?.(reopen)} title="Put this tile back on the board">↩ Put back on the board</button>
            {/if}
            {#if undone(row)}
              <button class="small" onclick={() => jump(row)} title="Redo {row.steps} step{row.steps === 1 ? '' : 's'}, up to this one">↷ Redo to here</button>
            {:else if back}
              <button class="small" onclick={() => jump(row)} title="Undo the {row.steps} step{row.steps === 1 ? '' : 's'} after this">↶ Undo to here</button>
            {/if}
            <!-- (The same menu as its right-click.) -->
            <button
              class="small ghost"
              aria-haspopup="menu"
              aria-label="⋯ More"
              title="Its menu (or right-click the row)"
              onclick={(ev) => dropMenu(ev, rowItems(row))}>⋯</button
            >
          </span>
          {#if many && open}
            <!-- One player's part each: ✕ Don't count / ↩ Count again for them alone (not while it waits for Redo). -->
            <div class="subs" role="group" aria-label="Each player’s part">
              {#each many as e (e.id)}
                <div class="sub" class:undone={e.undone}>
                  <span class="dot" style:background={byId[e.playerId]?.color ?? '#666'}></span>
                  <span class="who">{name(e.playerId)}</span>
                  <span class="delta" class:neg={e.delta < 0}>{amount(e.delta)}</span>
                  {#if e.rank}<span class="muted small">{ordinal(e.rank.place)}</span>{/if}
                  {#if !undone(row)}
                    <button
                      class="small ghost"
                      onclick={() => toggleEvent(session, e.id)}
                      title={e.rank && !e.undone ? 'Takes back the whole ranking' : held([e])}>{e.undone ? '↩ Count again' : '✕ Don’t count'}</button
                    >
                  {/if}
                </div>
              {/each}
            </div>
          {/if}
        </div>
      {/if}
    {:else}
      <div class="muted">
        {scoresOnly ? 'No score changes yet.' : 'Nothing yet. Scores, moves, tokens and rolls show up here, and you can go back to any point.'}
      </div>
    {/each}
  </div>
  <!-- Under the list, so the rows don't move under the pointer (a double-click's second half). -->
  {#if asking}
    {@const n = asking.steps}
    {@const row = asking}
    <div class="asking">
      <InlineAsk
        text={undone(row) ? `Redo ${n} steps, up to ${time(row.ts)}?` : `Undo ${n} steps, back to ${time(row.ts)}? Scores, moves and tokens go back.`}
        ok={undone(row) ? `Redo ${n} steps` : `Undo ${n} steps`}
        onok={() => go(row)}
        oncancel={() => (asking = null)}
      />
    </div>
  {/if}
</aside>

<style>
  aside {
    position: fixed;
    right: 0;
    top: 0;
    bottom: 0;
    width: min(460px, 100vw);
    background: var(--panel);
    border-left: 1px solid var(--border);
    z-index: 50;
    display: flex;
    flex-direction: column;
    box-shadow: -8px 0 30px rgba(0, 0, 0, 0.4);
  }
  aside.beside {
    right: auto;
    bottom: auto;
    border-bottom: 1px solid var(--border);
  }
  aside.in-panel {
    right: auto;
    bottom: auto;
    border-left: none;
    border-top: 1px solid var(--border);
    box-shadow: none;
  }
  .small {
    font-size: 12px;
  }
  header {
    padding: 12px;
    border-bottom: 1px solid var(--border);
    align-items: center;
  }
  .title {
    margin: 0;
    font-size: 15px;
  }
  .check {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 13px;
    white-space: nowrap;
  }
  .list {
    overflow-y: auto;
    padding: 8px 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  /* A long list scrolls: its rows keep their height (shrunk, a row that wraps would overlap the next). */
  .item,
  .round {
    flex-shrink: 0;
  }
  .dot {
    display: inline-block;
    width: 12px;
    height: 12px;
    border-radius: 50%;
  }
  .dots {
    display: flex;
    gap: 2px;
  }
  .who {
    font-weight: 600;
  }
  .link {
    background: none;
    border: none;
    padding: 0 4px;
    text-align: left;
    color: var(--accent);
    font-size: 12px;
  }
  .delta {
    font-weight: 700;
    color: var(--good);
  }
  .delta.neg {
    color: var(--bad);
  }
  .intro {
    margin: 0;
    padding: 8px 12px 0;
  }
  .asking {
    padding: 8px 12px;
    border-top: 1px solid var(--border);
  }
  .tl {
    gap: 2px;
  }
  .item {
    display: grid;
    grid-template-columns: 64px 24px minmax(0, 1fr) auto;
    column-gap: 6px;
    align-items: center;
    min-height: 30px;
    padding: 3px 6px;
    border: 1px solid transparent;
    border-radius: 6px;
  }
  .item:hover,
  .item:focus-within {
    background: var(--panel-2);
  }
  .item.current {
    border-color: var(--accent);
  }
  /* The step the question under the list is about. */
  .item.asked {
    border: 1px dashed var(--warn);
    opacity: 1;
  }
  .item.redo,
  .item.off {
    opacity: 0.5;
  }
  .item.redo .words {
    font-style: italic;
  }
  .item.off .words {
    text-decoration: line-through;
  }
  /* Not struck: it says why the row is. */
  .nc {
    margin-left: 6px;
    font-size: 12px;
    color: var(--muted);
  }
  .item.moment .words {
    color: var(--muted);
  }
  .time {
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .icon {
    display: flex;
    justify-content: center;
    color: var(--muted);
  }
  .icon .dots {
    flex-wrap: wrap;
    max-width: 24px;
  }
  .icon .dot {
    width: 9px;
    height: 9px;
  }
  .text {
    font-size: 13px;
    overflow-wrap: anywhere;
  }
  /*
    The row's buttons have their own column at its end, side by side (they never sit on top of each other, nor cover
    its text); they show when it's pointed at or tabbed to (they stay in the tab order).
  */
  .acts {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 2px;
    opacity: 0;
    pointer-events: none;
  }
  .item:hover .acts,
  .item:focus-within .acts {
    opacity: 1;
    pointer-events: auto;
  }
  /* A touch screen can't point at a row: they show, so a tap never presses one unseen. */
  @media (hover: none) {
    .acts {
      opacity: 1;
      pointer-events: auto;
    }
  }
  .item.redo:hover,
  .item.off:hover,
  .item.redo:focus-within {
    opacity: 1;
  }
  /* A score for several players, opened: each one's part on a line of its own under the row, across it. */
  .subs {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 2px 0 2px 94px;
  }
  .sub {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
  }
  .sub button {
    margin-left: auto;
  }
  .sub.undone {
    opacity: 0.5;
  }
  .sub.undone .delta {
    text-decoration: line-through;
  }
  .now {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 4px 0;
    color: var(--accent);
    font-size: 12px;
    font-weight: 600;
  }
  .now::before,
  .now::after {
    content: '';
    flex: 1;
    border-top: 1px dashed var(--accent);
  }
  .round {
    margin-top: 6px;
    padding: 2px 6px;
    font-size: 12px;
    font-weight: 700;
    color: var(--muted);
  }
</style>
