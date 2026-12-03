<!--
  One player's full sheet for the audience (📺): avatar, score, their tokens ("⛑ Helmet ×2 (1 worn)") and their stats,
  as viewers see them and as the show has them (liveGame: a token shown on the plates mid-show is on it too). Never a 🔒
  host-only or holder-only one, not even as "a token".
-->
<script lang="ts">
  import { textOn } from '../../lib/colors';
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
  const fields = $derived(shownStats(live, STAGE_VIEWER, 'sheet', playerId));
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
</script>

{#if p}
  <div class="sheet" style:--c={p.color}>
    <div class="head">
      <AvatarToken player={p} size={220} worn={wornTokens(game, session, p.id)} name={false} />
      <div>
        <div class="name" style:background={p.color} style:color={textOn(p.color)}>{p.name}</div>
        <div class="score">{formatPoints(score(session, p.id), game.settings.currencySymbol)}</div>
      </div>
    </div>
    <div class="cols">
      <div class="inv" data-sheet-tokens>
        <div class="k">Tokens</div>
        {#each tokens as t (t.f.id)}
          {@const pic = t.f.icon ? mediaUrls[t.f.icon] : undefined}
          {@const many = howMany(t.f, t.n, t.worn)}
          {@const emoji = pic ? undefined : emojiOf(t.f)}
          <!-- (One line of words, "⛑ Helmet ×2 (1 worn)", after its picture if it has one.) -->
          <div class="it">
            {#if pic}<img src={pic} alt="" draggable="false" />{/if}<span class="tn"
              >{emoji ? `${emoji} ` : ''}{t.f.name}{#if many}{' '}<span class="v" style:color={t.f.color}>{many}</span>{/if}</span
            >
          </div>
        {:else}
          <div class="muted">None yet.</div>
        {/each}
      </div>
      <div class="stats" data-sheet-stats>
        {#if stats.length}<div class="k">Stats</div>{/if}
        {#each stats as f (f.id)}
          {@const v = statValue(live, session, p.id, f)}
          <div class="stat"><span class="k">{f.name}</span><span class="v" style:color={f.color}>{formatStat(f, v) || '—'}</span></div>
        {/each}
      </div>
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
    gap: 40px;
    min-height: 0;
  }
  .stat {
    display: flex;
    justify-content: space-between;
    gap: 20px;
    font-size: 40px;
    padding: 6px 0;
    border-bottom: 2px solid rgba(255, 255, 255, 0.15);
  }
  .k {
    opacity: 0.75;
    font-size: 36px;
  }
  .v {
    font-weight: 800;
  }
  .inv {
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow: hidden;
  }
  .it {
    display: flex;
    align-items: center;
    gap: 16px;
    font-size: 38px;
  }
  .tn {
    flex: 1;
    min-width: 0;
  }
  .it img {
    width: 64px;
    height: 64px;
    object-fit: contain;
    font-size: 48px;
    text-align: center;
  }
  .muted {
    opacity: 0.6;
    font-size: 34px;
  }
</style>
