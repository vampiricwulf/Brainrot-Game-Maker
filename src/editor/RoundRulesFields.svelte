<!--
  ⚖ This round's rules (Forge Phase 1): what a round can say apart from ⚖ Game rules, each left out to go by them. Whether
  a miss costs anything, its 🏅 placement points, the token that's the big number on the plates, what the plates show
  (as 💠 Tokens & stats says, nothing but the score, or only the tokens and stats picked here), (a board) who picks
  next, and (a Final) whether players at 0 or less play it. Only the ones its kind of round has (model.ts ROUND_RULES);
  folded until opened, the rules as the round plays them on the fold (rulesgist.ts), and a "⚖ Game rules…" link at its
  end. Each change is one editor step, named here.
  Mid-game (⚖ Rules in the host panel), the round being played: `game` is the game played, and `apply` makes each change
  there and in the editor's copy (one step there), so no link (the window it's in has the game's rules).
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { app } from '../lib/app.svelte';
  import { step } from '../lib/history.svelte';
  import { PICKER_POLICIES, ROUND_RULES, roundName, type Game, type PickerPolicy, type Round, type RoundRules } from '../lib/model';
  import { PICKER_WORDS } from '../lib/picker';
  import { PLACEMENT_DEFAULT, placementWords, readPlacement } from '../lib/rank';
  import { platesListWords, roundRulesGist } from '../lib/rulesgist';
  import { defaultPlates, playerFields, roundPlates, statFields } from '../lib/toolset';
  import { STAGE_VIEWER, statSeenBy, tokenHeading } from '../lib/visibility';
  import GameRulesLink from './GameRulesLink.svelte';

  type Rules = RoundRules & { picker?: PickerPolicy };

  let {
    round,
    game: inGame,
    apply,
    open = false,
  }: {
    round: Round;
    /** The game the round is in (left out: the editor's). */
    game?: Game;
    /** Mid-game: make the change (`set` on a round) in the game played and the editor's copy, as one step named `label`. */
    apply?: (label: string, set: (r: Rules) => void) => void;
    /** Opened to start with. */
    open?: boolean;
  } = $props();

  const game = $derived(inGame ?? app.game);
  /** The fold's own state (opened to start with when asked), bound both ways so a redraw never closes it. */
  let shown = $state(untrack(() => open));
  const has = $derived(ROUND_RULES[round.mode]);
  /** The round's rules (a board's picker too). */
  const rules = $derived(round as Rules);
  const name = $derived(roundName(round, game.rounds.indexOf(round)));

  /** The tokens that can be the big number on the plates: each player's own token viewers see (toolset headlineField). */
  const counters = $derived(playerFields(game).filter((f) => f.type === 'number' && statSeenBy(f, STAGE_VIEWER)));
  /** The headline set, when it can't be one (gone, host only, not a number): said, as what a shop charges is when it's gone. */
  const badHeadline = $derived(rules.headline && !counters.some((f) => f.id === rules.headline) ? rules.headline : null);

  /** The rules as this round plays them, on the closed fold: its own, then the rest as ⚖ Game rules have them. */
  const gist = $derived(roundRulesGist(game, round));

  /**
   * What "The plates show" can pick in Only these: the tokens and stats everyone sees as the game has them (never a 🔒
   * one, even one shown mid-show: this window can be on stream), the players' numbers and Yes/no stats, their text and
   * tags only in RPG and board game rounds (the thin plates have no room for words), then the game's and opponents'.
   */
  const pickable = $derived.by(() => {
    const words = round.mode === 'rpg' || round.mode === 'boardgame';
    const seen = statFields(game).filter((f) => statSeenBy(f, STAGE_VIEWER) && (words || f.type === 'number' || f.type === 'checkbox'));
    return [...seen.filter((f) => !f.owner), ...seen.filter((f) => f.owner && (f.type === 'number' || f.type === 'checkbox'))];
  });
  /** What the plates show with no choice of the round's own, in a few words: up to three headings, then "+N". */
  const platesAsTokens = $derived.by(() => {
    const d = defaultPlates(game, round.mode);
    if (d === 'none') return 'nothing but the score';
    if (!d.length) return 'nothing ticked';
    const names = d.map(tokenHeading);
    return names.length > 3 ? `${names.slice(0, 3).join(', ')} +${names.length - 3}` : names.join(', ');
  });
  /** The round's own plates list (Only these), or null. */
  const pickedPlates = $derived(Array.isArray(rules.plates) ? rules.plates : null);

  /** "The plates show" picked: as 💠 Tokens & stats says, nothing but the score, or Only these (seeded with what it shows now). */
  function setPlatesMode(v: string): void {
    if (v === 'none') return set('plates', 'none', 'On the plates', 'nothing but the score');
    if (v !== 'pick') return set('plates', undefined, 'On the plates', 'as 💠 Tokens & stats says');
    if (pickedPlates) return;
    // (Nothing moves until a tick changes: the list starts as what the round shows now.)
    const now = roundPlates(game, round);
    const ids = now === 'none' ? [] : now.flatMap((f) => (pickable.some((x) => x.id === f.id) ? [f.id] : []));
    set('plates', ids, 'On the plates', platesListWords(game, ids));
  }
  /** One tick in Only these: the list, in the game's order (ids it names that are gone or 🔒 stay, as the checklist says). */
  function setPlatesPick(id: string, on: boolean): void {
    const cur = pickedPlates ?? [];
    const order = statFields(game).map((f) => f.id);
    const ids = [...order.filter((x) => (x === id ? on : cur.includes(x))), ...cur.filter((x) => !order.includes(x))];
    set('plates', ids, 'On the plates', platesListWords(game, ids));
  }

  /**
   * Set one of the round's rules (`undefined`: as ⚖ Game rules say), as one step named `label` ("… in round “Dungeon”",
   * then `what` after a colon when given: "On the plates in round “Dungeon”: ❤ HP, 🪙 Gold").
   */
  function set<K extends 'missesFree' | 'nonPositive' | 'placement' | 'headline' | 'plates' | 'picker'>(
    key: K,
    value: Rules[K],
    label: string,
    what?: string,
  ): void {
    if (JSON.stringify(rules[key] ?? null) === JSON.stringify(value ?? null)) return;
    const change = (r: Rules) => {
      if (value === undefined) delete r[key];
      // (A list is each copy's own: the game played and the editor's.)
      else r[key] = (Array.isArray(value) ? [...value] : value) as Rules[K];
    };
    const named = `${label} in round “${name}”${what ? `: ${what}` : ''}`;
    if (apply) apply(named, change);
    else step(named, () => change(round as Rules));
  }

  const asGame = $derived(game.settings.missesFree ? 'cost nothing' : 'cost points');
  /** Who picks as ⚖ Game rules say, on a board (seat order and turns are for boards). */
  const pickerAsGame = $derived(PICKER_WORDS[game.settings.picker ?? 'award'].toLowerCase());
  // (In the gist's words, "can play" / "sit it out", so the select and the fold say the same.)
  const zeroAsGame = $derived(game.settings.finalClassic ? 'sit it out: the Classic Final' : 'can play');
</script>

{#if has.length}
  <details class="round-rules" data-round-rules bind:open={shown}>
    <summary title={gist}><b>⚖ This round's rules</b> <span class="muted small" data-round-gist>{gist}</span></summary>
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
      {#if has.includes('nonPositive')}
        <label
          class="field"
          title="Whether players with a score of 0 or less play this Final. They wager up to the game's wager floor; you can still tick anyone in or out at the wagers."
        >
          Players with a score of 0 or less<select
            value={rules.nonPositive ?? ''}
            onchange={(e) => {
              const v = e.currentTarget.value;
              const to = v === 'play' || v === 'sit' ? v : undefined;
              set(
                'nonPositive',
                to,
                to === 'play'
                  ? 'Players at 0 or less can play'
                  : to === 'sit'
                    ? 'Players at 0 or less sit it out'
                    : 'Players at 0 or less as the game’s rules say',
              );
            }}
            data-round-nonpositive
          >
            <option value="">As ⚖ Game rules say ({zeroAsGame})</option>
            <option value="play">Can play</option>
            <option value="sit">Sit it out</option>
          </select>
        </label>
      {/if}
      {#if has.includes('placement')}
        <label class="field" title="🏅 Rank's points for 1st, 2nd, 3rd… in this round (past the last: 0). Blank: as ⚖ Game rules say.">
          🏅 Placement points
          <input
            value={placementWords(rules.placement)}
            placeholder={placementWords(game.settings.placement) || PLACEMENT_DEFAULT}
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
          title="The big number on the plates in this round (the score goes onto the plate's row). Each player's own number that viewers see."
        >
          Big number on the plates<select
            value={rules.headline ?? ''}
            onchange={(e) => {
              const id = e.currentTarget.value || undefined;
              const f = game.statFields?.find((x) => x.id === id);
              set('headline', id, 'Big number', f ? f.name : 'the score');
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
      {#if has.includes('plates')}
        <label
          class="field"
          title="What the plates carry besides the big number in this round: under the score on a board, on each player’s card in RPG and board game rounds. With Only these and none ticked, a token you show with 👁 still comes; with Nothing but the score, none does."
        >
          The plates show<select
            value={rules.plates === 'none' ? 'none' : pickedPlates ? 'pick' : ''}
            onchange={(e) => setPlatesMode(e.currentTarget.value)}
            data-round-plates
          >
            <option value="">As 💠 Tokens & stats says ({platesAsTokens})</option>
            <option value="none">Nothing but the score</option>
            <option value="pick">Only these:</option>
          </select>
        </label>
        {#if pickedPlates}
          <div class="picks" role="group" aria-label="On the plates in this round" data-round-plates-picks>
            {#each pickable as f (f.id)}
              <label class="check small"
                ><input
                  type="checkbox"
                  checked={pickedPlates.includes(f.id)}
                  onchange={(e) => setPlatesPick(f.id, e.currentTarget.checked)}
                  data-round-plates-pick={f.id}
                />
                {tokenHeading(f)}{f.owner ? ' · its own plate' : ''}</label
              >
            {:else}
              <span class="muted small">No tokens or stats everyone sees yet (💠 Tokens & stats)</span>
            {/each}
          </div>
        {/if}
      {/if}
      {#if has.includes('picker')}
        <label class="field" title="Who picks the next tile once a clue closes in this round">
          Who picks next<select
            value={rules.picker ?? ''}
            onchange={(e) => {
              const v = (e.currentTarget.value || undefined) as PickerPolicy | undefined;
              set('picker', v, v ? `Who picks next: ${PICKER_WORDS[v].toLowerCase()}` : 'Who picks next as the game’s rules say');
            }}
            data-round-picker
          >
            <option value="">As ⚖ Game rules say ({pickerAsGame})</option>
            {#each PICKER_POLICIES as k (k)}<option value={k}>{PICKER_WORDS[k]}</option>{/each}
          </select>
        </label>
      {/if}
      <!-- (Not while a game is played from this copy: the host panel's ⚖ Rules changes the game being played.) -->
      {#if !apply && app.screen !== 'play'}<GameRulesLink />{/if}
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
  /* (The ticks wrap, and scroll past a few lines: ⚖ Rules mid-game keeps its height.) */
  .picks {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 12px;
    flex-basis: 100%;
    max-height: 4.6em;
    overflow-y: auto;
  }
  .fields {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    align-items: flex-end;
    padding: 6px 0 4px;
  }
</style>
