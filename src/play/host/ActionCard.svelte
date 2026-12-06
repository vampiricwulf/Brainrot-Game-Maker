<!--
  A score card: pick who it applies to, preview, then confirm or skip. Two sources (MERGES-3-SPEC §S.5): a wheel/dice
  outcome's (`card`: a Score action with Host confirms as a card), whose draft is the game screen's (app.live: see
  overlay.ts scoreDraft), so the check before going on can give it the same way; or a button's card waiting under what ran
  it (`wait`: offered.svelte.ts), whose draft is its own, headed with what ran it (in one window, its quiet words).
-->
<script lang="ts">
  import { app } from '../../lib/app.svelte';
  import { textOn } from '../../lib/colors';
  import { formatPoints, type Game, type Id, type Session } from '../../lib/model';
  import { applyScoreCard, draftDeltas, draftPick, scoreDraft, type ScoreCard } from '../../lib/overlay';
  import { needsSource } from '../../lib/tools';
  import { scoreWords } from '../../lib/actions';
  import { confirmScore, pickScore, scoreNow, skipScore, type WaitingScore } from './offered.svelte';

  let {
    card,
    wait,
    game,
    session,
    tile,
    dual = false,
  }: {
    /** A wheel's or dice's card. */
    card?: ScoreCard;
    /** Or a button's card waiting under what ran it. */
    wait?: WaitingScore;
    game: Game;
    session: Session;
    /** A wheel or dice tile's own tool: the points go down as that tile's. */
    tile?: Id;
    /** An audience window is open: a waiting card's heading names what ran it (one window: its quiet words). */
    dual?: boolean;
  } = $props();

  const action = $derived(card ? card.action : wait!.action);
  const sym = $derived(game.settings.currencySymbol);
  const draft = $derived(card ? scoreDraft(app.live, game, session, card) : { targets: wait!.targets, source: wait!.source });
  const targets = $derived(draft.targets);
  const source = $derived(draft.source);
  const now = $derived(card ? draftDeltas(app.live, game, session, card) : scoreNow(session, wait!));
  const byId = $derived(Object.fromEntries(session.players.map((p) => [p.id, p])));
  /** (A waiting card's key can't meet a wheel's: the check's focus finds each by it.) */
  const key = $derived(card ? card.key : `wait-${wait!.key}`);
  const pick = (id: Id, src = false) => (card ? draftPick(app.live, game, session, card, id, src) : pickScore(wait!.key, id, src));
  const skip = () => (card ? applyScoreCard(game, session, app.live, card.key, { skip: true }) : skipScore(wait!.key));
  const confirm = () => (card ? applyScoreCard(game, session, app.live, card.key, { tile }) : confirmScore(game, session, wait!.key));
</script>

<!-- (In sight as it comes, its Skip and Confirm above all: in one window the host panel can keep one height, and it
     scrolls. Its last row, not the card: a card taller than the room would show its top and hide its foot.) -->
<div class="ac" data-score-card={key} {@attach (el) => el.lastElementChild?.scrollIntoView({ block: 'nearest' })}>
  {#if wait}
    <!-- (What ran it, as its step says it: one window's words never name a secret space, a 🔒 token or a hidden object.) -->
    <div><b>{!dual && wait.quiet ? wait.quiet : wait.reason}</b> <span class="muted small">(only if you confirm)</span></div>
  {:else}
    <div><b>Score effect:</b> {scoreWords(action, sym)} <span class="muted small">(only if you confirm)</span></div>
  {/if}
  <!-- (A wheel slice saved with it: say why Confirm never lights up.) -->
  {#if card && action.kind === 'addRollTimes' && !card.rollTotal}<div class="warn small" role="status">No dice were rolled: this gives no points (Skip it).</div
    >{/if}
  <div class="row">
    <span class="muted small">For:</span>
    {#each session.players as p (p.id)}
      <button
        class="chip"
        style:border-color={p.color}
        style:background={targets.includes(p.id) ? p.color : undefined}
        style:color={targets.includes(p.id) ? textOn(p.color) : undefined}
        aria-pressed={targets.includes(p.id)}
        disabled={source === p.id}
        title={source === p.id ? `${action.kind === 'steal' ? 'Stolen from' : 'Swapped with'}: pick someone else` : undefined}
        data-player-id={p.id}
        onclick={() => pick(p.id)}>{p.name}</button
      >
    {/each}
  </div>
  {#if needsSource(action)}
    <div class="row">
      <span class="muted small">{action.kind === 'steal' ? 'Steal from:' : 'Swap with:'}</span>
      {#each session.players as p (p.id)}
        <button
          class="chip"
          class:src={source === p.id}
          style:border-color={p.color}
          aria-pressed={source === p.id}
          data-player-id={p.id}
          onclick={() => pick(p.id, true)}>{p.name}</button
        >
      {/each}
    </div>
  {/if}
  <div class="row">
    {#each Object.entries(now.deltas) as [id, d]}
      <span class="delta" class:neg={d < 0}>{byId[id]?.name}: {d > 0 ? '+' : '−'}{formatPoints(Math.abs(d), sym)}</span>
    {/each}
    <span class="spacer"></span>
    <button class="ghost small" onclick={skip}>Skip</button>
    <button class="good small" disabled={!now.ready} onclick={confirm}>Confirm</button>
  </div>
</div>

<style>
  .ac {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    border: 1px solid var(--warn);
    border-radius: 8px;
  }
  .chip {
    border-width: 2px;
    padding: 2px 8px;
    font-size: 12px;
  }
  .chip.src {
    outline: 2px solid #fff;
  }
  .small {
    font-size: 12px;
  }
  .delta {
    font-weight: 700;
    color: var(--good);
  }
  .delta.neg {
    color: var(--bad);
  }
</style>
