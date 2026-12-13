<script lang="ts">
  // How each account scores: its scores counted (the bars) and the distribution that fits them best (the curve), every
  // account over the others on one plot, each in its own colour. Bars and Curves, in its heading, put either away
  // and bring it back. The accounts under the plot are its legend and its switches: a click hides one or shows it,
  // and pointing at one brings it to the front. Beside each is what was fitted: which distribution, its parameters,
  // and how well it fits. Alone (focused) the plot has the window, and each account also says how the distributions
  // that weren't chosen did.
  import Expand from './Expand.svelte';
  import { whoColor } from './lib/charts';
  import {
    barsOf,
    curveOf,
    FAMILY_NAME,
    fitScores,
    MIN_FIT,
    offBy,
    quality,
    type Fitted,
    type Knot,
    type Model,
    type Param,
    type Quality,
    type ScoreBar,
  } from './lib/fit';
  import { tip, type Tip } from './lib/tip.svelte';
  import type { Drawn } from './lib/ui.svelte';
  import { accountKey, SITE_SHORT, type AccountData } from './lib/types';
  import { scoreText } from './lib/view';

  let {
    lists,
    fits,
    hidden,
    toggle,
    only,
    showAll,
    draw,
    toggleDraw,
    hue = 'var(--accent)',
    focused = false,
    expand,
  }: {
    lists: AccountData[];
    /** Each account's scores, counted and fitted, in the accounts' order. */
    fits: Fitted[];
    /** The accounts (their keys) left out of the plot. */
    hidden: string[];
    toggle: (key: string) => void;
    /** Shows one account alone. */
    only: (key: string) => void;
    showAll: () => void;
    /** Whether the bars are drawn, and the curves. */
    draw: Drawn;
    toggleDraw: (what: keyof Drawn) => void;
    hue?: string;
    focused?: boolean;
    expand?: () => void;
  } = $props();

  /** The account pointed at (its key): drawn over the others, which fade. */
  let lit = $state('');
  /** The score under the pointer; null before it has been over the plot. */
  let at = $state<number | null>(null);
  let plot = $state<HTMLElement>();
  /** The card's width: in a narrow one, an account's numbers run on under its name instead of standing in columns. */
  let width = $state(0);
  const slim = $derived(width > 0 && width < 640);

  const series = $derived(
    lists.map((l, i) => {
      const key = accountKey(l.account);
      const fit = fits[i] ?? fitScores([]);
      const bars = barsOf(fit.sample, fit.best);
      return {
        key,
        name: l.display,
        site: l.account.site,
        color: whoColor(i),
        fit,
        bars,
        knots: curveOf(bars),
        how: fit.best ? quality(fit.best) : null,
        /** The share of its scores its bars and its curve differ by. */
        off: offBy(bars),
        shown: !hidden.includes(key),
      };
    }),
  );
  /** The accounts drawn: those shown that have a score. */
  const drawn = $derived(series.filter((s) => s.shown && s.bars.length));
  const off = $derived(series.filter((s) => !s.shown).length);

  /** The scores the plot runs over: 0.5 to 10.5, and as far as any account's scale goes beyond that (shown or not, so the plot holds still). */
  const span = $derived.by((): [number, number] => {
    const all = series.flatMap((s) => s.bars);
    return [Math.min(0.5, ...all.map((b) => b.from)), Math.max(10.5, ...all.map((b) => b.to))];
  });
  /** The whole scores along the foot. */
  const marks = $derived(Array.from({ length: Math.floor(span[1]) - Math.ceil(span[0]) + 1 }, (_, i) => Math.ceil(span[0]) + i));
  /**
   * How far up the plot goes, and the lines across it: round shares, a few of them. It is as tall as the accounts with
   * a curve need: one without (every score the same, or two) would flatten them all under its one bar, so its bars
   * are cut off at the top instead, and say there how tall they are.
   */
  const rise = $derived.by(() => {
    const fitted = drawn.filter((s) => s.knots.length > 1);
    // (Of what is drawn: with the bars put away, the curves have the plot's whole height.)
    const heights = (fitted.length ? fitted : drawn).flatMap((s) => [
      ...(draw.bars ? s.bars.map((b) => b.height) : []),
      ...(draw.curves ? s.knots.map((k) => k[1]) : []),
    ]);
    const most = Math.max(0.05, ...heights);
    const step = [0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5].find((s) => most / s <= 5) ?? 10;
    const top = Math.ceil((most * 1.04) / step) * step;
    return { top, lines: Array.from({ length: Math.round(top / step) }, (_, i) => (i + 1) * step) };
  });

  /** The bars cut off at the top of the plot, from the left: each says there how tall it is (every other one a line lower, clear of its neighbour). */
  const cut = $derived(
    (draw.bars ? drawn : [])
      .flatMap((s) => s.bars.filter((b) => b.height > rise.top).map((b) => ({ key: s.key, color: s.color, at: (b.from + b.to) / 2, share: b.share })))
      .sort((a, b) => a.at - b.at),
  );

  const px = (score: number) => Number((((score - span[0]) / (span[1] - span[0])) * 1000).toFixed(1));
  const py = (height: number) => Number(((1 - height / rise.top) * 1000).toFixed(1));

  /** The bars' outline, as one line of steps from the foot and back to it. */
  function steps(bars: ScoreBar[]): string {
    return `M${px(bars[0].from)},1000` + bars.map((b) => `V${py(b.height)}H${px(b.to)}`).join('') + 'V1000';
  }
  /** The curve: level over the half bar at each end, and bent through each bar's point between. */
  function bend(knots: Knot[], bars: ScoreBar[]): string {
    let d = `M${px(bars[0].from)},${py(knots[0][1])}H${px(knots[0][0])}`;
    for (let i = 1; i < knots.length; i++) {
      const [x0, y0, m0] = knots[i - 1];
      const [x1, y1, m1] = knots[i];
      const third = (x1 - x0) / 3;
      d += `C${px(x0 + third)},${py(y0 + m0 * third)} ${px(x1 - third)},${py(y1 - m1 * third)} ${px(x1)},${py(y1)}`;
    }
    return d + `H${px(bars[bars.length - 1].to)}`;
  }

  /** A share as said: "31%", and under a tenth "5.6%". */
  const percent = (share: number) => `${share > 0 && share < 0.0995 ? (share * 100).toFixed(1) : Math.round(share * 100)}%`;
  const figure = (v: number) => String(Number(v.toPrecision(3))).replace('-', '−');
  const params = (list: Param[]) => list.map((p) => `${p.name} ${figure(p.value)}${p.limit ? ' (its limit)' : ''}`).join(' · ');

  /** An account's mean score and its scores' standard deviation. */
  const usual = ({ n, mean, sd }: Fitted['sample']) => (n ? `${scoreText(mean, 2)}${n > 1 ? ` ± ${scoreText(sd, 2)}` : ''}` : '');

  /** Why an account has no curve. */
  function why(fit: Fitted): string {
    const { n, counts, grid } = fit.sample;
    if (fit.why === 'none') return 'No scores among the titles shown.';
    if (fit.why === 'few') return `Only ${n} score${n === 1 ? '' : 's'}: too few to fit a curve to (it takes ${MIN_FIT}).`;
    if (fit.why === 'same') return `Every score is ${scoreText(grid.lo + counts.findIndex((c) => c > 0) * grid.step)}: there is no spread to fit.`;
    return 'Only two different scores: any curve would fit them, and say nothing.';
  }

  /** What is said of how well a model fits, when pointed at. */
  function story(name: string, m: Model, how: Quality, off: number | null, n: number): Tip {
    const lines = off === null ? [] : [`Its bars and its curve differ by ${percent(off)} of its ${n} scores.`];
    if (m.chi) {
      const p = m.chi.p < 0.001 ? 'p under 0.001' : `p = ${figure(m.chi.p)}`;
      lines.push(`Chi-square ${figure(m.chi.value)} on ${m.chi.df} degree${m.chi.df === 1 ? '' : 's'} of freedom, ${p}.`);
      if (how === 'fits') lines.push('That is no more than chance would do: the scores could well be this distribution’s.');
      else if (how === 'close') lines.push(`That is more than chance would do, but not by much (effect size w = ${figure(m.chi.w)}).`);
      else lines.push(`That is more than chance would do, and by some way (effect size w = ${figure(m.chi.w)}): the curve is a rough guide.`);
    } else {
      lines.push('Too few scores to test whether that is chance: the curve is a rough guide.');
    }
    return { title: `${name}: ${FAMILY_NAME[m.family]}`, lines };
  }

  /** The distributions that weren't chosen, and how far behind the best each was. */
  const others = (fit: Fitted) =>
    fit.models
      .slice(1)
      .map((m) => `${FAMILY_NAME[m.family]} +${figure(Number(m.behind.toFixed(m.behind < 10 ? 1 : 0)))}`)
      .join(' · ');

  /** The accounts with something to draw of what is asked for: with the bars put away, those with a curve. */
  const inPlot = $derived(draw.bars ? drawn : draw.curves ? drawn.filter((s) => s.knots.length > 1) : []);
  /** Why the plot is empty ('' when it isn't). */
  const nothing = $derived(
    !drawn.length
      ? 'No account is shown: click one below.'
      : !draw.bars && !draw.curves
        ? 'The bars and the curves are both put away: Bars or Curves, above, brings one back.'
        : !inPlot.length
          ? 'None of the accounts shown has a curve: Bars, above, shows their scores.'
          : '',
  );

  /** What the plot says under the pointer: of each account drawn, its bar there and what its curve has there (whichever are drawn). */
  const said = $derived.by((): Tip => {
    if (at === null) return { title: 'Score distribution', lines: ['Move along the plot for each account’s scores there.'] };
    const here = inPlot.map((s) => ({ s, bar: s.bars.find((b) => at! > b.from && at! <= b.to) }));
    const labels = new Set(here.map((h) => h.bar?.label));
    return {
      title: labels.size === 1 && here[0]?.bar ? `Scored ${here[0].bar.label}` : `Scored around ${scoreText(Math.round(at * 2) / 2)}`,
      lines: here.map(({ s, bar }) => {
        if (!bar) return `${s.name}: no score here.`;
        const where = labels.size > 1 ? ` at ${bar.label}` : '';
        const curve = draw.curves && bar.expect !== null ? `its curve has ${percent(bar.expect)}` : '';
        if (!draw.bars) return `${s.name}: ${curve}${where}.`;
        return `${s.name}: ${bar.count} of ${s.fit.sample.n}${where} (${percent(bar.share)})${curve ? `; ${curve}` : ''}.`;
      }),
    };
  });

  function point(e: PointerEvent) {
    if (!plot) return;
    const box = plot.getBoundingClientRect();
    if (box.width) at = span[0] + Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * (span[1] - span[0]);
  }

  function click(e: MouseEvent, key: string) {
    if (e.shiftKey) only(key);
    else toggle(key);
  }
</script>

<section class="card wide2" class:focused class:slim data-chart="scores" style:--hue={hue} bind:clientWidth={width}>
  <header class="card-head">
    <h3>Score distribution</h3>
    <div class="tools">
      <div class="seg small" role="group" aria-label="What the plot draws">
        <button
          class:on={draw.bars}
          aria-pressed={draw.bars}
          onclick={() => toggleDraw('bars')}
          title={draw.bars ? 'Put the bars away: the curves alone' : 'Draw the bars: each account’s scores, counted'}
          data-test="draw-bars">Bars</button
        >
        <button
          class:on={draw.curves}
          aria-pressed={draw.curves}
          onclick={() => toggleDraw('curves')}
          title={draw.curves ? 'Put the curves away: the bars alone' : 'Draw the curves: the distribution fitted to each account’s scores'}
          data-test="draw-curves">Curves</button
        >
      </div>
      {#if off}
        <button class="clear" onclick={showAll} title="Show every account in the plot again" data-test="show-all">Show all {series.length}</button>
      {/if}
      {#if expand}<Expand title="Score distribution" {focused} {expand} />{/if}
    </div>
  </header>
  <p class="hint"
    >The bars count each account’s scores; its curve is the distribution that fits them best. Heights are shares of that account’s own scores, for each point of
    score. Bars and Curves put either away. Click an account to hide it or show it; Shift-click to show it alone.</p
  >
  <div class="body">
    {#if !series.some((s) => s.bars.length)}
      <p class="none" data-test="no-scores">None of the titles shown has a score.</p>
    {:else}
      <div class="chart">
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="plot" class:crowd={drawn.length > 4} bind:this={plot} use:tip={inPlot.length ? said : undefined} onpointermove={point} data-test="plot">
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            role="img"
            aria-label="Each account’s scores as bars, with the curve fitted to them: the accounts under it have the numbers"
          >
            {#each rise.lines as line (line)}<line class="level" x1="0" x2="1000" y1={py(line)} y2={py(line)} />{/each}
            {#if draw.bars}
              {#each drawn as s (s.key)}
                <path class="fill" class:lit={lit === s.key} class:dim={lit && lit !== s.key} d="{steps(s.bars)}Z" fill={s.color} data-fill={s.key} />
              {/each}
              {#each drawn as s (s.key)}
                <path class="edge" class:lit={lit === s.key} class:dim={lit && lit !== s.key} d={steps(s.bars)} stroke={s.color} />
              {/each}
            {/if}
            {#each draw.curves ? drawn : [] as s (s.key)}
              {#if s.knots.length > 1}
                <path
                  class="curve"
                  class:rough={s.how === 'rough' || s.how === 'untested'}
                  class:lit={lit === s.key}
                  class:dim={lit && lit !== s.key}
                  d={bend(s.knots, s.bars)}
                  stroke={s.color}
                  data-curve={s.key}
                />
              {/if}
            {/each}
          </svg>
          {#each rise.lines as line (line)}<span class="share" style:bottom="{(line / rise.top) * 100}%">{Math.round(line * 100)}%</span>{/each}
          {#each cut as c, i (c.key + c.at)}
            <span class="cut" class:low={i % 2 === 1} class:dim={lit && lit !== c.key} style:left="{px(c.at) / 10}%" style:color={c.color} data-cut={c.key}
              >▲ {percent(c.share)}</span
            >
          {/each}
          {#if nothing}<p class="none over" data-test="nothing-drawn">{nothing}</p>{/if}
        </div>
        <div class="foot" aria-hidden="true">
          {#each marks as mark (mark)}<span style:left="{px(mark) / 10}%">{mark}</span>{/each}
        </div>
      </div>
    {/if}

    <ul class="fits" data-test="fits">
      <li class="heads" aria-hidden="true">
        <span>Account</span>
        <span class="n">Scores</span>
        <span class="n" title="The mean of its scores, and their standard deviation">Mean ± SD</span>
        <span title="The distribution that fits its scores best, of Gaussian, Gamma, Beta, Student’s t and Skew-normal (by AICc)">Best fit</span>
        <span>Its parameters</span>
        <span title="How well the best fit does">Fit</span>
      </li>
      {#each series as s (s.key)}
        {@const best = s.fit.best}
        <li
          class:off={!s.shown}
          class:lit={lit === s.key}
          onpointerenter={() => (lit = s.shown && s.bars.length ? s.key : '')}
          onpointerleave={() => (lit = '')}
          data-key={s.key}
        >
          <button
            class="who"
            aria-pressed={s.shown}
            onclick={(e) => click(e, s.key)}
            onfocus={() => (lit = s.shown && s.bars.length ? s.key : '')}
            onblur={() => (lit = '')}
            title={s.shown ? `Hide ${s.name} in the plot (Shift-click: show it alone)` : `Show ${s.name} in the plot`}
            style:--who={s.color}><i></i><span class="site {s.site}">{SITE_SHORT[s.site]}</span><span class="name">{s.name}</span></button
          >
          <span class="n"><span class="label">Scores</span> {s.fit.sample.n}</span>
          <span class="n"
            >{#if s.fit.sample.n}<span class="label">Mean ± SD</span> {usual(s.fit.sample)}{/if}</span
          >
          {#if best}
            <span class="family" data-test="family"><span class="label">Best fit</span> {FAMILY_NAME[best.family]}</span>
            <span class="params" data-test="params"
              >{params(best.params)}{#if best.family === 'beta'}<small class="over"
                  >over {scoreText(s.bars[0].from, 2)} to {scoreText(s.bars[s.bars.length - 1].to, 2)}</small
                >{/if}{#if focused && s.fit.models.length > 1}<small class="then" title="How far behind the best each was, in AICc: under 2 is nearly as good"
                  >Then {others(s.fit)}</small
                >{/if}</span
            >
            <span class="how {s.how}" use:tip={story(s.name, best, s.how ?? 'untested', s.off, s.fit.sample.n)} data-test="how"
              ><span class="label">Fit</span>
              {s.how}{#if s.off !== null && (s.how === 'close' || s.how === 'rough')}<small class="over">off {percent(s.off)}</small>{/if}</span
            >
          {:else}
            <span class="why" data-test="why">{why(s.fit)}</span>
          {/if}
        </li>
      {/each}
    </ul>
    {#if focused}
      <p class="hint">
        Each distribution is fitted to what it expects of every score that can be given, and the best is the one with the lowest AICc, which charges for each
        parameter. “Fits” is a chi-square test’s word: the scores differ from the curve no more than chance would. “Close” and “rough” differ by more, a little
        or a lot; a dashed curve is a rough guide (a rough fit, or too few scores to test). Point at a fit for its numbers.
      </p>
    {/if}
  </div>
</section>

<style>
  .body {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  /* Alone, the card is as tall as the window lets it be: the plot takes what the accounts under it leave, and both scroll if they must. */
  .focused .body {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }
  .chart {
    display: flex;
    flex-direction: column;
    /* (Room for the shares beside the lines, and over the top one.) */
    padding: 6px 0 0 30px;
  }
  .focused .chart {
    flex: 1 0 260px;
  }
  .plot {
    position: relative;
    height: 180px;
    border-bottom: 1px solid var(--line);
  }
  .focused .plot {
    flex: 1;
    height: auto;
    min-height: 200px;
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  path,
  line {
    vector-effect: non-scaling-stroke;
    fill: none;
  }
  .level {
    stroke: var(--line);
    stroke-width: 1;
    stroke-dasharray: 2 4;
  }
  /* The bars: a wash of the account's colour, light enough that several over one another still show each one's edge. */
  .fill {
    stroke: none;
    opacity: 0.16;
  }
  .crowd .fill {
    opacity: 0.08;
  }
  .edge {
    stroke-width: 1.25;
    stroke-linejoin: round;
    opacity: 0.85;
  }
  .curve {
    stroke-width: 2.5;
    stroke-linecap: round;
  }
  .curve.rough {
    stroke-dasharray: 7 5;
  }
  /* The account pointed at stands out, and the others stand back. */
  .fill.lit {
    opacity: 0.4;
  }
  .curve.lit {
    stroke-width: 3.5;
  }
  .dim {
    opacity: 0.18;
  }
  .fill.dim {
    opacity: 0.03;
  }
  .share {
    position: absolute;
    right: 100%;
    margin-right: 5px;
    transform: translateY(50%);
    font-size: 10px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  /* Where a bar taller than the plot is cut off: how tall it is. */
  .cut {
    position: absolute;
    top: 3px;
    transform: translateX(-50%);
    padding: 0 4px;
    border-radius: 3px;
    background: var(--panel);
    font-size: 11px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    pointer-events: none;
  }
  .cut.low {
    top: 19px;
  }
  .foot {
    position: relative;
    height: 16px;
    font-size: 11px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .foot span {
    position: absolute;
    top: 2px;
    transform: translateX(-50%);
  }
  .none.over {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    margin: 0;
    padding: 0 12px;
    text-align: center;
  }

  /* The accounts: the plot's legend and its switches, with what was fitted to each. A row an account, in columns. */
  .fits {
    list-style: none;
    margin: 0;
    padding: 0;
    flex: none;
    display: grid;
    grid-template-columns: minmax(0, max-content) auto auto auto minmax(0, 1fr) auto;
    font-size: 13px;
  }
  .fits li {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: subgrid;
    align-items: baseline;
    padding: 2px 0;
    border-radius: 5px;
  }
  .fits li > * {
    padding-right: 12px;
  }
  .heads {
    color: var(--muted);
    font-size: 11px;
    border-bottom: 1px solid var(--line);
    border-radius: 0;
  }
  .heads span:first-child {
    padding-left: 5px;
  }
  .n {
    text-align: right;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  li.lit {
    background: var(--raised);
  }
  li.off > span {
    opacity: 0.45;
  }
  /* What a number is, for a screen reader; and for the eye in a narrow card, which has no headings. */
  .label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .who {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    min-width: 0;
    max-width: 240px;
    margin-right: 12px;
    padding: 1px 8px 1px 5px;
    background: none;
    border-color: transparent;
    white-space: nowrap;
  }
  .who:hover {
    border-color: var(--who);
  }
  /* The account's colour in the plot; hollow when it is hidden. */
  .who i {
    flex: none;
    align-self: center;
    width: 11px;
    height: 11px;
    border-radius: 3px;
    border: 2px solid var(--who);
    background: var(--who);
  }
  .who[aria-pressed='false'] i {
    background: none;
  }
  .who[aria-pressed='false'] .name {
    color: var(--muted);
    text-decoration: line-through;
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .family {
    font-weight: 600;
    white-space: nowrap;
  }
  .params {
    font-variant-numeric: tabular-nums;
  }
  .why {
    grid-column: 4 / -1;
  }
  .why,
  small {
    color: var(--muted);
  }
  small {
    font-size: 12px;
  }
  small.over {
    margin-left: 6px;
  }
  small.then {
    display: block;
  }
  .how {
    white-space: nowrap;
  }
  /* A narrow card: an account's numbers run on under its name, each saying what it is. */
  .slim .fits {
    display: block;
  }
  .slim .fits .heads {
    display: none;
  }
  .slim .fits li {
    display: flex;
    flex-wrap: wrap;
    gap: 0 14px;
    padding: 4px 0 6px;
    border-top: 1px solid var(--line);
    border-radius: 0;
  }
  .slim .fits li > * {
    padding-right: 0;
  }
  .slim .who {
    flex: 1 0 100%;
    max-width: 100%;
    margin-right: 0;
  }
  .slim .params,
  .slim .why {
    flex: 1 0 100%;
  }
  .slim .label {
    position: static;
    width: auto;
    height: auto;
    clip-path: none;
    color: var(--muted);
    font-size: 11px;
    font-weight: 400;
  }
  .how.fits {
    color: var(--good);
  }
  .how.close {
    color: var(--text);
  }
  .how.rough,
  .how.untested {
    color: var(--warn);
  }
</style>
