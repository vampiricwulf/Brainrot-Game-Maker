<!--
  One player's full sheet for the audience (📺): avatar, score, their tokens ("⛑ Helmet ×2 (1 worn)") and their stats,
  as viewers see them and as the show has them (liveGame: a token shown on the plates mid-show is on it too). Never a 🔒
  host-only or holder-only one, not even as "a token". Every token line fits: in columns and smaller as there are more,
  "+N more" past the smallest size (lib/sheetfit.ts), never a cut line.
-->
<script lang="ts">
  import { textOn } from '../../lib/colors';
  import { fitSheet, sheetSteps, type SheetStep } from '../../lib/sheetfit';
  import { mediaUrls } from '../../lib/media.svelte';
  import { formatPoints, type Game, type Session, type StatField } from '../../lib/model';
  import { score } from '../../lib/session';
  import { chipAtZero, formatStat, statNumber, statValue } from '../../lib/toolset';
  import { liveGame, wornCount, wornTokens } from '../../lib/tokens';
  import { shownStats, STAGE_VIEWER } from '../../lib/visibility';
  import AvatarToken from '../../lib/rpg/AvatarToken.svelte';

  let { game, session, playerId }: { game: Game; session: Session; playerId: string } = $props();
  const p = $derived(session.players.find((x) => x.id === playerId));
  const live = $derived(liveGame(game, session));
  const fields = $derived(shownStats(live, STAGE_VIEWER, playerId));
  const madeUp = $derived(new Set((session.madeUp ?? []).map((f) => f.id)));
  /**
   * Their tokens, in the game's order, then the ones made up during the show: a plain count (🎟 0, hearts) even at 0; one
   * held like a thing (a Potion, a Helmet, Mario) or made up during the show only while they hold some.
   */
  const tokens = $derived(
    fields.flatMap((f) => {
      if (f.type !== 'number') return [];
      const n = statNumber(live, session, playerId, f);
      if (n === 0 && (!chipAtZero(f) || madeUp.has(f.id))) return [];
      return [{ f, n, worn: f.wearable ? wornCount(live, session, playerId, f) : 0 }];
    }),
  );
  const stats = $derived(fields.filter((f) => f.type !== 'number'));
  /** A token's emoji, when its symbol is one (not a letter, a digit or a currency sign: "$" goes with the number). */
  const emojiOf = (f: StatField): string | undefined => (f.symbol && !/^[\p{L}\p{N}\p{Sc}]/u.test(f.symbol) ? f.symbol : undefined);
  /**
   * How many, as the sheet says it: one of a kind, nothing ("(worn)" when worn); one held like a thing, "×2" past one, and
   * how many are worn ("×2 (1 worn)"); a plain count, its number ("12", "7 / 10" for a bar).
   */
  function howMany(f: StatField, n: number, worn: number): string {
    const wearing = worn > 0 ? (n > 1 ? `(${worn} worn)` : '(worn)') : '';
    if (f.unique) return wearing;
    if (!chipAtZero(f)) return [n > 1 ? `×${n.toLocaleString()}` : '', wearing].filter(Boolean).join(' ');
    return formatStat({ ...f, symbol: emojiOf(f) ? undefined : f.symbol }, n);
  }

  // The fit (lib/sheetfit.ts): measured again whenever what the sheet says changes, and once the fonts are in (Anton
  // arriving changes the widths). Layout pixels, so it measures the same inside the scaled stage.
  let sheetEl = $state<HTMLElement>();
  const fitKey = $derived(
    JSON.stringify([
      p?.name,
      tokens.map((t) => [t.f.name, emojiOf(t.f), howMany(t.f, t.n, t.worn), !!(t.f.icon && mediaUrls[t.f.icon])]),
      p ? stats.map((f) => [f.name, formatStat(f, statValue(live, session, p.id, f))]) : [],
    ]),
  );
  function fit(): void {
    const el = sheetEl;
    if (!el?.isConnected) return;
    const cols = el.querySelector<HTMLElement>('[data-sheet-cols]');
    const linesBox = el.querySelector<HTMLElement>('[data-sheet-lines]');
    const more = el.querySelector<HTMLElement>('[data-sheet-more]');
    if (!cols || !linesBox || !more) return;
    const lines = Array.from(linesBox.querySelectorAll<HTMLElement>('[data-sheet-line]'));
    const statsBox = el.querySelector<HTMLElement>('[data-sheet-stats]');
    const n = lines.length;
    const linesOver = (step: SheetStep, shown: number): boolean => {
      cols.style.setProperty('--line', `${step.size}px`);
      cols.style.setProperty('--cols', String(step.cols));
      cols.style.setProperty('--rows', String(Math.max(1, Math.ceil((shown + (shown < n ? 1 : 0)) / step.cols))));
      lines.forEach((l, i) => (l.hidden = i >= shown));
      more.hidden = shown === n;
      more.textContent = `+${n - shown} more`;
      return linesBox.scrollHeight > linesBox.clientHeight + 1;
    };
    const statsOver = (): boolean => !!statsBox && statsBox.scrollHeight > statsBox.clientHeight + 1;
    const steps = sheetSteps(!stats.length);
    let best = fitSheet(steps, n, (step, shown) => linesOver(step, shown) || statsOver());
    // More stats than the sheet holds even at the smallest step (clipped at their column's foot, spec §6.10): they
    // don't fit with no token line either, so they don't take the token lines away; those fit at that step on their own.
    linesOver(best, best.shown);
    if (best.shown < n && statsOver()) best = fitSheet([steps[steps.length - 1]], n, linesOver);
    linesOver(best, best.shown);
  }
  $effect(() => {
    void fitKey;
    if (!sheetEl) return;
    fit();
    void document.fonts?.ready.then(() => fit());
  });
</script>

{#if p}
  <div class="sheet" style:--c={p.color} bind:this={sheetEl}>
    <div class="head">
      <AvatarToken player={p} size={220} worn={wornTokens(game, session, p.id)} name={false} />
      <div>
        <div class="name" style:background={p.color} style:color={textOn(p.color)}>{p.name}</div>
        <div class="score">{formatPoints(score(session, p.id), game.settings.currencySymbol)}</div>
      </div>
    </div>
    <div class="cols" class:solo={!stats.length} data-sheet-cols>
      <div class="inv" data-sheet-tokens>
        <div class="k">Tokens</div>
        {#if !tokens.length}<div class="muted">None yet.</div>{/if}
        <div class="lines" data-sheet-lines>
          {#each tokens as t (t.f.id)}
            {@const pic = t.f.icon ? mediaUrls[t.f.icon] : undefined}
            {@const many = howMany(t.f, t.n, t.worn)}
            {@const emoji = pic ? undefined : emojiOf(t.f)}
            <!-- (One line of words, "⛑ Helmet ×2 (1 worn)", after its picture if it has one.) -->
            <div class="it" data-sheet-line>
              {#if pic}<img src={pic} alt="" draggable="false" />{/if}<span class="tn"
                >{emoji ? `${emoji} ` : ''}{t.f.name}{#if many}{' '}<span class="v" style:color={t.f.color}>{many}</span>{/if}</span
              >
            </div>
          {/each}
          <div class="it more" data-sheet-more hidden></div>
        </div>
      </div>
      {#if stats.length}
        <div class="stats" data-sheet-stats>
          <div class="k">Stats</div>
          {#each stats as f (f.id)}
            {@const v = statValue(live, session, p.id, f)}
            <div class="stat"><span class="k">{f.name}</span><span class="v" style:color={f.color}>{formatStat(f, v) || '—'}</span></div>
          {/each}
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .sheet {
    position: absolute;
    inset: 80px 160px;
    display: flex;
    flex-direction: column;
    gap: 30px;
    padding: 40px 50px;
    border-radius: 30px;
    background: rgba(0, 0, 20, 0.92);
    border: 8px solid var(--c);
    color: #fff;
  }
  .head {
    display: flex;
    gap: 40px;
    align-items: center;
  }
  .name {
    font:
      90px 'Anton',
      'Oswald',
      sans-serif;
    padding: 4px 30px;
    border-radius: 14px;
    line-height: 1.1;
  }
  .score {
    margin-top: 10px;
    font:
      60px 'Anton',
      'Oswald',
      sans-serif;
    color: #ffcc00;
  }
  .cols {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: minmax(0, 1fr);
    gap: 40px;
    flex: 1;
    min-height: 0;
    /* (A token line's size, set by the fit: 38px as the sheet always was, down to 20px.) */
    --line: 38px;
  }
  .cols.solo {
    grid-template-columns: 1fr;
  }
  .stats {
    min-height: 0;
    overflow: hidden;
  }
  .stat {
    display: flex;
    justify-content: space-between;
    gap: 20px;
    font-size: calc(var(--line) * 40 / 38);
    padding: 6px 0;
    border-bottom: 2px solid rgba(255, 255, 255, 0.15);
  }
  .k {
    opacity: 0.75;
    font-size: 36px;
  }
  .stat .k {
    font-size: calc(var(--line) * 36 / 38);
  }
  .v {
    font-weight: 800;
  }
  .inv {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
  }
  /* The token lines: in columns, top to bottom then across, as many columns and rows as the fit set. */
  .lines {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    display: grid;
    grid-auto-flow: column;
    grid-template-columns: repeat(var(--cols, 1), minmax(0, 1fr));
    grid-template-rows: repeat(var(--rows, 1), auto);
    align-content: start;
    gap: calc(var(--line) * 10 / 38) 40px;
  }
  .it {
    display: flex;
    align-items: center;
    gap: calc(var(--line) * 16 / 38);
    font-size: var(--line);
  }
  .it[hidden] {
    display: none;
  }
  .it.more {
    opacity: 0.6;
  }
  .tn {
    flex: 1;
    min-width: 0;
    /* (A long name wraps inside its column, never past it.) */
    overflow-wrap: anywhere;
  }
  .it img {
    width: calc(var(--line) * 64 / 38);
    height: calc(var(--line) * 64 / 38);
    object-fit: contain;
    font-size: 48px;
    text-align: center;
  }
  .muted {
    opacity: 0.6;
    font-size: 34px;
  }
</style>
