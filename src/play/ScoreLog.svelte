<script module lang="ts">
  export type LogTab = 'history' | 'scores' | 'rolls';
</script>

<script lang="ts">
  import { formatPoints, roundName, type Game, type RollEvent, type ScoreEvent, type Session } from '../lib/model';
  import { ROUND_MODES } from '../lib/modes';
  import { ordinal } from '../lib/rank';
  import { clueMarks, describeStep, giveTo, nameList, reasonText, stepAmount, stepOf, switchChain, switchPast, toggleEvent, toggleStep } from '../lib/session';
  import { redoStepBlocker, timelineRows, type TimelineRow } from '../lib/timeline';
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
    tab = $bindable('history'),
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
    tab?: LogTab;
    /** Put a used tile back on the board. */
    onreopen?: (clueId: string) => void;
    /** 🕘 History: undo everything newer than this row. */
    onback: (row: TimelineRow) => void;
    /** 🕘 History: redo up to this (undone) row. */
    onredoto: (row: TimelineRow) => void;
    /** 🕘 History: ↷ Redo just this (an undone score row), the steps undone before it staying undone. */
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
  // One row per award: the events of a multi-player award (or a swap) are grouped, newest first.
  /** Points spent or earned inside a step (a purchase, a sale): that step undoes them, with its tokens and stock. */
  const inStep = $derived(new Set((session.actionLog ?? []).flatMap((a) => a.score?.map((e) => e.id) ?? [])));
  const steps = $derived.by(() => {
    const out: { key: string; events: ScoreEvent[] }[] = [];
    for (const e of session.scoreLog) {
      const key = stepOf(e);
      const last = out[out.length - 1];
      if (last?.key === key) last.events.push(e);
      else out.push({ key, events: [e] });
    }
    return out.reverse();
  });
  const rolls = $derived([...(session.rollLog ?? [])].reverse());
  /** A roll still going on stage: "… spinning" (a wheel) or "… rolling" (dice, a roll-off) in place of its result, until it lands. */
  const stillSpinning = (id: string) => spinning.includes(id);
  const going = (r: RollEvent | undefined) => (r && r.source !== 'wheel' ? '… rolling' : '… spinning');
  /** A History row's words (a roll still going: its name, without the result). */
  function rowText(row: TimelineRow): string {
    if (row.kind !== 'roll' || !stillSpinning(row.id)) return row.text;
    const r = session.rollLog?.find((x) => x.id === row.id);
    return `${r?.name ?? 'Spin'}: ${going(r)}`;
  }
  let expanded = $state<Record<string, boolean>>({});
  const icon = { wheel: '🎡', dice: '🎲', rolloff: '🏁' } as const;
  const time = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const name = (id: string) => (byId[id] ? byId[id].name + (removed.has(id) ? ' (removed)' : '') : '(removed player)');
  /** "+$200", "−$200", or "$0" (a Final judgment with nothing wagered). */
  const amount = (d: number) => `${d > 0 ? '+' : d < 0 ? '−' : ''}${formatPoints(Math.abs(d), sym)}`;
  /** A Final judgment says which it was; a miss that cost nothing (Misses cost nothing), what it would have taken. */
  const judged = (e: ScoreEvent) =>
    // (🏅 A ranking's place: "🏅 Scenario 3 · 2nd".)
    e.rank
      ? ` · ${ordinal(e.rank.place)}`
      : e.right === undefined
        ? ''
        : e.right
          ? ' ✔'
          : e.stake
            ? ` ✘ cost nothing (was −${formatPoints(e.stake, sym)})`
            : ' ✘';

  // ---------- 🕘 History ----------

  const rows = $derived(timelineRows(session, game, sym, hide, undos));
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
  /** A jump of more than one step, waiting for its inline OK. */
  let asking = $state<TimelineRow | null>(null);
  // Anything done since it was asked changes how many steps it is: it's asked again.
  $effect(() => {
    void rows;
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
   * ⇄ Give to… and ⇄ Switch to ✔ / ✘ for one player's counted score change(s) (`events`): points given to the wrong
   * player move to another, as one step that keeps the clue; a verdict on a clue switches, as ✔ / ✘ on the open clue
   * would. None for a removed player's, for a step's own points, or a Final's (its rows re-judge it).
   */
  function fixItems(events: ScoreEvent[]): MenuEntry[] {
    const live = events.filter((e) => !e.undone);
    const who = live[0]?.playerId;
    // (Nor a 🏅 ranking's points: 🏅 Rank it again to change them.)
    if (!who || live.some((e) => e.playerId !== who || inStep.has(e.id) || e.clueId?.startsWith('final:') || e.rank) || removed.has(who) || !byId[who])
      return [];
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
        label: `⇄ Give to ${p.name}`,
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
    const mark = e?.clueId && !e.clueId.startsWith('final:') ? clueMarks(session, e.clueId, e.ts)[who] : undefined;
    if (e && mark)
      out.push({
        label: `⇄ Switch to ${mark.right ? '✘' : '✔'}`,
        onclick: () => {
          // (🎁 What the switch to ✔ didn't give, as ✔ says it: "Bob has Mario: not given".)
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

  /**
   * A History row's right-click menu (Shift+F10 on its buttons too): its own words as the heading, all a viewer could
   * read on it (in one window the quiet ones), then what its buttons do and, for a score, undoing or restoring just
   * that one. Words selected to copy keep the browser's Copy.
   */
  function rowMenu(e: MouseEvent, row: TimelineRow, reopen: string | undefined): void {
    if (browserMenuFits(e.target, window.getSelection())) return;
    const items: MenuEntry[] = [
      { heading: rowText(row) },
      undone(row)
        ? { label: '↷ Redo to here', onclick: () => jump(row) }
        : {
            label: '↶ Undo to here',
            onclick: () => jump(row),
            disabled: row.steps === 0,
            hint: row.steps ? `Undo the ${row.steps} step${row.steps === 1 ? '' : 's'} after this` : 'Nothing after it',
          },
    ];
    if (row.kind === 'score') {
      const fixes = row.state === 'done' ? fixItems(row.events) : [];
      if (fixes.length) items.push({ sep: true }, ...fixes, { sep: true });
      if (row.clueId && onreopen)
        items.push({ label: '↩ Put back on the board', onclick: () => onreopen(row.clueId!), disabled: !reopen, hint: 'Put this tile back on the board' });
      if (row.state === 'done')
        items.push({
          label: '✕ Don’t count',
          onclick: () => toggleStep(session, row.id),
          hint: 'Only this one: the steps after it stay (↩ Count again brings it back)',
        });
      else if (row.state === 'redo' && onredoone) {
        // Waiting for Redo: brought back on its own, when it doesn't depend on a step Redo brings back before it.
        const blocker = redoStepBlocker(session, row.id, undos, sym, hide);
        items.push({
          label: '↷ Redo just this',
          onclick: () => onredoone(row),
          disabled: !!blocker,
          ...(blocker ? { detail: blocker } : { hint: 'Only this one: the steps undone before it stay undone' }),
        });
      } else
        items.push({
          label: '↩ Count again',
          onclick: () => toggleStep(session, row.id),
          hint: held(session.scoreLog.filter((e) => stepOf(e) === row.id)) ?? 'Only this one',
        });
    }
    showMenu(e, items);
  }

  // In the host panel (one window) it covers the panel: the keys go into it, the panel under it is out of reach
  // meanwhile, and closed, the keys go back to what opened it (📜 Log).
  let box = $state<HTMLElement>();
  onMount(() => {
    // (With an audience window it opens beside the panel, which keeps the keys: screen readers are told where it is.)
    if (!area) return void announce('Log open, after the host panel');
    const from = document.activeElement as HTMLElement | null;
    const panel = box?.parentElement?.querySelector<HTMLElement>('.panel');
    panel?.setAttribute('inert', '');
    box?.querySelector<HTMLButtonElement>('header button[aria-pressed="true"]')?.focus();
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
>
  <header class="row">
    <button class="tab" class:on={tab === 'history'} aria-pressed={tab === 'history'} onclick={() => (tab = 'history')}>🕘 History</button>
    <button class="tab" class:on={tab === 'scores'} aria-pressed={tab === 'scores'} onclick={() => (tab = 'scores')}>Scores ({steps.length})</button>
    <button class="tab" class:on={tab === 'rolls'} aria-pressed={tab === 'rolls'} onclick={() => (tab = 'rolls')}>Rolls ({session.rollLog?.length ?? 0})</button
    >
    <span class="spacer"></span>
    <button class="ghost small" onclick={onclose} aria-label="Close">✕</button>
  </header>
  {#if tab === 'history'}
    <p class="muted small intro">
      Newest first. <b>↶ Undo to here</b> undoes everything after a step, <b>↷ Redo to here</b> brings undone steps back. Ctrl+Z and Ctrl+Y (or Ctrl+Shift+Z) go one
      at a time. Right-click an undone score to redo just that one.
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
          {@const reopen = row.kind === 'score' && row.clueId && onreopen && session.used[row.clueId] ? row.clueId : undefined}
          <div
            class="item"
            class:redo={undone(row)}
            class:off={row.kind === 'score' && row.state === 'off'}
            class:moment={row.kind === 'roll'}
            class:current={it.current}
            class:asked={asking?.kind === row.kind && asking.id === row.id}
            role="listitem"
            aria-current={it.current ? 'step' : undefined}
            oncontextmenu={(e) => rowMenu(e, row, reopen)}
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
            <span class="text" class:selectable={!hide}>{rowText(row)}</span>
            {#if reopen || undone(row) || back}
              <span class="acts">
                {#if reopen}
                  <button class="small ghost" onclick={() => onreopen?.(reopen)} title="Put this tile back on the board">↩ Put back on the board</button>
                {/if}
                {#if undone(row)}
                  <button class="small" onclick={() => jump(row)} title="Redo {row.steps} step{row.steps === 1 ? '' : 's'}, up to this one"
                    >↷ Redo to here</button
                  >
                {:else if back}
                  <button class="small" onclick={() => jump(row)} title="Undo the {row.steps} step{row.steps === 1 ? '' : 's'} after this"
                    >↶ Undo to here</button
                  >
                {/if}
              </span>
            {/if}
          </div>
        {/if}
      {:else}
        <div class="muted">Nothing yet. Scores, moves, tokens and rolls show up here, and you can go back to any point.</div>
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
  {:else if tab === 'rolls'}
    <div class="list">
      {#each rolls as r (r.id)}
        <div class="roll">
          <div><span>{icon[r.source]}</span> <b>{r.name}</b> <span class="muted small">{time(r.ts)}</span></div>
          <div class:selectable={!hide}>{stillSpinning(r.id) ? going(r) : r.result}</div>
          {#if r.playerIds?.length && !stillSpinning(r.id)}
            <div class="small">For: {nameList(r.playerIds.map((id) => byId[id]?.name ?? '?'))}</div>
          {/if}
        </div>
      {:else}
        <div class="muted">No spins or rolls yet.</div>
      {/each}
    </div>
  {:else}
    <div class="list">
      {#each steps as step (step.key)}
        {@const first = step.events[0]}
        {@const allUndone = step.events.every((e) => e.undone)}
        {@const clueId = first.clueId}
        <div class="step">
          {#if step.events.length === 1}
            {@const p = byId[first.playerId]}
            <div class="ev" class:undone={first.undone}>
              <span class="dot" style:background={p?.color ?? '#666'}></span>
              <span class="who">{name(first.playerId)}</span>
              <span class="delta" class:neg={first.delta < 0}>{amount(first.delta)}</span>
              <span class="why muted" class:selectable={!hide}>{reasonText(first, hide)}{judged(first)} · {time(first.ts)}</span>
              {#if inStep.has(first.id)}
                <span class="muted small" title="Undo it in 🕘 History (the token and the stock go back with it)">in a step</span>
              {:else}
                {@const fixes = fixItems([first])}
                <!-- (Its buttons share one cell, side by side: they never sit on top of each other.) -->
                <span class="btns">
                  <button class="small ghost" onclick={() => toggleEvent(session, first.id)} title={held([first])}
                    >{first.undone ? '↩ Count again' : '✕ Don’t count'}</button
                  >
                  {#if fixes.length}
                    <button
                      class="small ghost"
                      aria-haspopup="menu"
                      aria-label="⇄ Give to… or switch"
                      title="Give it to another player, or switch the verdict"
                      onclick={(ev) => dropMenu(ev, fixes)}>⇄</button
                    >
                  {/if}
                </span>
              {/if}
            </div>
          {:else}
            <div class="ev" class:undone={allUndone}>
              <span class="dots">
                {#each step.events as e (e.id)}<span class="dot" style:background={byId[e.playerId]?.color ?? '#666'}></span>{/each}
              </span>
              <button class="who link" onclick={() => (expanded[step.key] = !expanded[step.key])} aria-expanded={!!expanded[step.key]}>
                {expanded[step.key] ? '▾' : '▸'}
                {step.events.length} players
              </button>
              <span class="delta" class:neg={first.delta < 0}>{stepAmount(step.events, sym)}</span>
              <span class="why muted" class:selectable={!hide}
                >{nameList(step.events.map((e) => name(e.playerId)))} · {reasonText(first, hide)} · {time(first.ts)}</span
              >
              {#if step.events.some((e) => inStep.has(e.id))}
                <span class="muted small" title="Undo it in 🕘 History (the token and the stock go back with it)">in a step</span>
              {:else}
                <span class="btns">
                  <button class="small ghost" onclick={() => toggleStep(session, step.key)} title={allUndone ? held(step.events) : undefined}
                    >{allUndone ? '↩ Count again' : '✕ Don’t count'}</button
                  >
                </span>
              {/if}
            </div>
            {#if expanded[step.key]}
              {#each step.events as e (e.id)}
                {@const p = byId[e.playerId]}
                <div class="ev sub" class:undone={e.undone}>
                  <span class="dot" style:background={p?.color ?? '#666'}></span>
                  <span class="who">{name(e.playerId)}</span>
                  <span class="delta" class:neg={e.delta < 0}>{amount(e.delta)}</span>
                  {#if e.rank}<span class="muted small">{ordinal(e.rank.place)}</span>{/if}
                  {#if !inStep.has(e.id)}<span class="btns"
                      ><button
                        class="small ghost"
                        onclick={() => toggleEvent(session, e.id)}
                        title={e.rank && !e.undone ? 'Takes back the whole ranking' : held([e])}>{e.undone ? '↩ Count again' : '✕ Don’t count'}</button
                      ></span
                    >{/if}
                </div>
              {/each}
            {/if}
          {/if}
          {#if clueId && onreopen && session.used[clueId]}
            <button class="small ghost reopen" onclick={() => onreopen(clueId)} title="Put this tile back on the board">↩ Put back on the board</button>
          {/if}
        </div>
      {:else}
        <div class="muted">No score changes yet.</div>
      {/each}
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
  .roll {
    padding: 6px 8px;
    background: var(--panel-2);
    border-radius: 6px;
  }
  .small {
    font-size: 12px;
  }
  header {
    padding: 12px;
    border-bottom: 1px solid var(--border);
  }
  .list {
    overflow-y: auto;
    padding: 8px 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  /* A long list scrolls: its rows keep their height (shrunk, a row that wraps would overlap the next). */
  .step,
  .item,
  .round {
    flex-shrink: 0;
  }
  .step {
    display: flex;
    flex-direction: column;
    gap: 2px;
    background: var(--panel-2);
    border-radius: 6px;
  }
  .ev {
    display: grid;
    grid-template-columns: auto 1fr auto auto;
    grid-template-areas: 'dot who delta btn' '. why why btn';
    column-gap: 8px;
    align-items: center;
    padding: 6px 8px;
  }
  .ev.sub {
    grid-template-areas: 'dot who delta btn';
    padding: 2px 8px 2px 24px;
  }
  .ev.undone {
    opacity: 0.45;
  }
  .ev.undone .delta {
    text-decoration: line-through;
  }
  .dot {
    grid-area: dot;
    display: inline-block;
    width: 12px;
    height: 12px;
    border-radius: 50%;
  }
  .dots {
    grid-area: dot;
    display: flex;
    gap: 2px;
  }
  .who {
    grid-area: who;
    font-weight: 600;
  }
  .link {
    background: none;
    border: none;
    padding: 0;
    text-align: left;
  }
  .delta {
    grid-area: delta;
    font-weight: 700;
    color: var(--good);
  }
  .delta.neg {
    color: var(--bad);
  }
  .why {
    grid-area: why;
    font-size: 12px;
  }
  /* The row's buttons, side by side in one cell (each in a cell of its own, they'd sit on top of each other). */
  .btns {
    grid-area: btn;
    display: flex;
    gap: 4px;
    justify-content: flex-end;
  }
  .reopen {
    align-self: flex-start;
    margin: 0 8px 6px;
  }
  /* 🕘 History */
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
  .item.redo .text {
    font-style: italic;
  }
  .item.off .text {
    text-decoration: line-through;
  }
  .item.moment .text {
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
  /* A row without buttons has the whole width for its text. */
  .text:last-child {
    grid-column: 3 / -1;
  }
  /*
    The row's buttons have their own column at its end (one above the other when there are two), so they never cover
    its text; they show when it's pointed at or tabbed to (they stay in the tab order).
  */
  .acts {
    display: flex;
    flex-direction: column;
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
