<!--
  One player's own starting values (the pre-game 👥 Players › ± Starting values, under their row): a box for each stat
  of players' own, blank for the stat's Start. In one window this page is on stream, so a 🔒 host-only stat (its name
  and its values) isn't there: a line says how many are left out and where they're set (📊 Stats & items). A sample player nobody
  renamed isn't kept with the game, so it has none: its row says to rename it first.
-->
<script lang="ts">
  import type { Game, StatValue } from '../lib/model';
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
    /** Viewers see this page (one window): host-only stats are left out. */
    onStream: boolean;
    onset: (field: string, v: StatValue | undefined) => void;
  } = $props();

  const kept = $derived(game.players.find((p) => p.id === id));
  const fields = $derived(playerFields(game).filter((f) => !onStream || statWhere(f) !== 'hidden'));
  const secret = $derived(playerFields(game).length - fields.length);
</script>

{#if kept}
  {#each fields as f (f.id)}
    <StatStartInput
      field={statWhere(f) === 'hidden' ? { ...f, name: `🔒 ${f.name}` } : f}
      value={kept.stats?.[f.id]}
      label="{name} starting {f.name}"
      onset={(v) => onset(f.id, v)}
    />
  {/each}
  {#if secret}<span class="muted small" data-starts-secret
      >＋ {secret} 🔒 host-only stat{secret === 1 ? '' : 's'}: this page is on stream (one window), so {secret === 1 ? 'its' : 'their'} starting values are set in
      📊 Stats & items › 🔒 Host-only starting values</span
    >{/if}
{:else}
  <span class="muted small">A sample player: rename them to give them starting values of their own.</span>
{/if}
