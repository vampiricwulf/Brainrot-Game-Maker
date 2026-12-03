<!--
  One player's own starting values (the pre-game 👥 Players › ± Starting values, under their row): a box for each token
  and stat of players' own, blank for its Start. In one window this page is on stream, so a 🔒 one (host only, or only
  its holder: its name and its values) isn't there: one line under the list (StartsSecretNote, once, not under every
  row) says how many are left out and where they're set (💠 Tokens & stats). A sample player nobody renamed isn't kept with the game, so it has
  none: its row says to rename it first.
-->
<script lang="ts">
  import type { Game, StatField, StatValue } from '../lib/model';
  import { playerFields } from '../lib/toolset';
  import { statWhere } from '../lib/visibility';
  import StatStartInput from './StatStartInput.svelte';

  let {
    game,
    id,
    name,
    onStream,
    onset,
  }: {
    game: Game;
    /** The player's (or team's) id. */
    id: string;
    /** Their name, for the boxes' labels ("Ann starting HP"). */
    name: string;
    /** Viewers see this page (one window): 🔒 tokens and stats are left out. */
    onStream: boolean;
    onset: (field: string, v: StatValue | undefined) => void;
  } = $props();

  const kept = $derived(game.players.find((p) => p.id === id));
  /** Seen only by the host, or only by its holder: never on stream. */
  const locked = (f: StatField) => statWhere(f) === 'hidden' || statWhere(f) === 'holder';
  const fields = $derived(playerFields(game).filter((f) => !onStream || !locked(f)));
</script>

{#if kept}
  {#each fields as f (f.id)}
    <StatStartInput
      field={locked(f) ? { ...f, name: `🔒 ${f.name}` } : f}
      value={kept.stats?.[f.id]}
      label="{name} starting {f.name}"
      onset={(v) => onset(f.id, v)}
    />
  {/each}
{:else}
  <span class="muted small">A sample player: rename them to give them starting values of their own.</span>
{/if}
