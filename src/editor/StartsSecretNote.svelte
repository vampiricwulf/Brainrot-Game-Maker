<!--
  Under the pre-game 👥 Players list with ± Starting values open, in one window (the page is on stream): how many 🔒
  tokens and stats (host only, or only their holder's) each player's boxes leave out, and where their starting values
  are set. Said once for the list, not under every player.
-->
<script lang="ts">
  import type { Game } from '../lib/model';
  import { playerFields } from '../lib/toolset';
  import { statWhere } from '../lib/visibility';

  let { game }: { game: Game } = $props();
  const secret = $derived(playerFields(game).filter((f) => statWhere(f) === 'hidden' || statWhere(f) === 'holder').length);
</script>

{#if secret}<p class="muted small" data-starts-secret>
    ＋ {secret} 🔒 token{secret === 1 ? '' : 's'} or stat{secret === 1 ? '' : 's'}: this page is on stream (one window), so {secret === 1 ? 'its' : 'their'} starting
    values are set in 💠 Tokens & stats › 🔒 Host-only starting values
  </p>{/if}

<style>
  p {
    margin: 4px 0 0;
  }
</style>
