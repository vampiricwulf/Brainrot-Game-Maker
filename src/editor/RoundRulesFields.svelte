<!--
  ⚖ This round's rules (Forge Phase 1): what a round can say apart from ⚖ Game rules, each left out to go by them. Whether
  a miss costs anything, its 🏅 placement points, the counter that's the big number on the plates, and (a board) who
  picks next. Only the ones its kind of round has (model.ts ROUND_RULES); folded until opened, its gist on the fold.
  Each change is one editor step, named here.
-->
<script lang="ts">
  import { app } from '../lib/app.svelte';
  import { step } from '../lib/history.svelte';
  import { ROUND_RULES, roundName, type PickerPolicy, type Round, type RoundRules } from '../lib/model';
  import { placementWords, readPlacement } from '../lib/rank';
  import { playerFields } from '../lib/toolset';
  import { STAGE_VIEWER, statSeenBy } from '../lib/visibility';

  let { round }: { round: Round } = $props();

  const game = $derived(app.game);
  const has = $derived(ROUND_RULES[round.mode]);
  /** The round's rules (a board's picker too). */
  const rules = $derived(round as RoundRules & { picker?: PickerPolicy });
  const name = $derived(roundName(round, game.rounds.indexOf(round)));

  /** Who picks next, in the words on the control. */
  const PICKERS: Record<PickerPolicy, string> = {
    award: 'Whoever scores picks next',
    stay: 'The picker keeps the pick',
    seat: 'In seat order',
    alternate: 'Whoever scores, else the next seat',
  };

  /** The counters that can be the big number on the plates: each player's own number viewers see (toolset headlineField). */
  const counters = $derived(playerFields(game).filter((f) => f.type === 'number' && statSeenBy(f, STAGE_VIEWER)));
  /** The headline set, when it can't be one (gone, host only, not a number): said, as a shop's deleted currency is. */
  const badHeadline = $derived(rules.headline && !counters.some((f) => f.id === rules.headline) ? rules.headline : null);

  /** The rules this round sets, on the closed fold. */
  const gist = $derived(
    [
      has.includes('missesFree') && rules.missesFree !== undefined ? (rules.missesFree ? 'Misses cost nothing' : 'Misses cost points') : '',
      has.includes('placement') && rules.placement ? `🏅 ${placementWords(rules.placement)}` : '',
      has.includes('headline') && rules.headline ? `Plates: ${game.statFields?.find((f) => f.id === rules.headline)?.name ?? '⚠ a deleted counter'}` : '',
      has.includes('picker') && rules.picker ? PICKERS[rules.picker] : '',
    ]
      .filter(Boolean)
      .join(' · ') || 'As ⚖ Game rules say',
  );

  /** Set one of the round's rules (`undefined`: as ⚖ Game rules say), as one step named `label`. */
  function set<K extends 'missesFree' | 'placement' | 'headline' | 'picker'>(key: K, value: (RoundRules & { picker?: PickerPolicy })[K], label: string): void {
    const r = round as RoundRules & { picker?: PickerPolicy };
    if (JSON.stringify(r[key] ?? null) === JSON.stringify(value ?? null)) return;
    step(`${label} in round “${name}”`, () => {
      if (value === undefined) delete r[key];
      else r[key] = value;
    });
  }

  const asGame = $derived(game.settings.missesFree ? 'cost nothing' : 'cost points');
  const pickerAsGame = $derived(game.settings.pickerFollowsAward !== false ? 'whoever scores picks next' : 'the picker keeps the pick');
</script>

{#if has.length}
  <details class="round-rules" data-round-rules>
    <summary><b>⚖ This round's rules</b> <span class="muted small">{gist}</span></summary>
    <div class="fields">
      {#if has.includes('missesFree')}
        <label class="field" title="Whether a wrong answer takes points in this round. Left as the game's rules say, ⚖ Game rules decide.">
          Misses<select
            value={rules.missesFree === undefined ? '' : rules.missesFree ? 'free' : 'cost'}
            onchange={(e) => {
              const v = e.currentTarget.value;
              set(
                'missesFree',
                v === '' ? undefined : v === 'free',
                v === '' ? 'Misses as the game’s rules say' : v === 'free' ? 'Misses cost nothing' : 'Misses cost points',
              );
            }}
            data-round-misses
          >
            <option value="">As ⚖ Game rules say ({asGame})</option>
            <option value="free">Cost nothing</option>
            <option value="cost">Cost points</option>
          </select>
        </label>
      {/if}
      {#if has.includes('placement')}
        <label class="field" title="🏅 Rank's points for 1st, 2nd, 3rd… in this round (past the last: 0). Blank: as ⚖ Game rules say.">
          🏅 Placement points
          <input
            value={placementWords(rules.placement)}
            placeholder={placementWords(game.settings.placement) || 'N down to 1'}
            onchange={(e) => {
              const table = readPlacement(e.currentTarget.value);
              // (Not a table, "5, x": it keeps what it had.)
              if (table !== null) set('placement', table, table ? `Placement points ${placementWords(table)}` : 'Placement points as the game’s rules say');
              e.currentTarget.value = placementWords(rules.placement);
            }}
            data-round-placement
          />
        </label>
      {/if}
      {#if has.includes('headline')}
        <label
          class="field"
          title="The big number on the score plates in this round (the score goes onto the plate's row). Each player's own number that viewers see."
        >
          Big number on the plates<select
            value={rules.headline ?? ''}
            onchange={(e) => {
              const id = e.currentTarget.value || undefined;
              const f = game.statFields?.find((x) => x.id === id);
              set('headline', id, f ? `Plates show ${f.name}` : 'Plates show the score');
            }}
            data-round-headline
          >
            <option value="">The score (the game’s default)</option>
            {#if badHeadline}<option value={badHeadline}
                >⚠ {game.statFields?.some((f) => f.id === badHeadline) ? 'Can’t be shown' : 'Deleted'} — pick another</option
              >{/if}
            {#each counters as f (f.id)}<option value={f.id}>{f.name}</option>{/each}
          </select>
        </label>
      {/if}
      {#if has.includes('picker')}
        <label class="field" title="Who picks the next tile once a clue closes in this round">
          Who picks<select
            value={rules.picker ?? ''}
            onchange={(e) => {
              const v = (e.currentTarget.value || undefined) as PickerPolicy | undefined;
              set('picker', v, v ? `Who picks: ${PICKERS[v].toLowerCase()}` : 'Who picks as the game’s rules say');
            }}
            data-round-picker
          >
            <option value="">As ⚖ Game rules say ({pickerAsGame})</option>
            {#each Object.entries(PICKERS) as [k, words] (k)}<option value={k}>{words}</option>{/each}
          </select>
        </label>
      {/if}
    </div>
  </details>
{/if}

<style>
  .round-rules {
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 4px 10px;
  }
  summary {
    cursor: pointer;
  }
  .fields {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    align-items: flex-end;
    padding: 6px 0 4px;
  }
</style>
