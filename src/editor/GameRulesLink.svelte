<!--
  "⚖ Game rules…" in the editor, wherever a round or a clue says "as ⚖ Game rules say": the game's rules in a window,
  the same ones as on the ▶ Play screen. Each change is an editor step (the game watcher records it, as any edit).
-->
<script lang="ts">
  import { app } from '../lib/app.svelte';
  import { teamsOn } from '../lib/buzz';
  import { isFinal } from '../lib/model';
  import { modal } from '../lib/modal';
  import { buzzerOn } from '../lib/remote.svelte';
  import GameRules from '../play/GameRules.svelte';

  let open = $state(false);
  const game = $derived(app.game);
</script>

<button
  type="button"
  class="small ghost"
  onclick={() => (open = true)}
  title="The rules for the whole game: scoring, who picks next, the Final, the countdown…"
  data-game-rules-link>⚖ Game rules…</button
>
{#if open}
  <div class="modal-backdrop" role="presentation" onclick={(e) => e.target === e.currentTarget && (open = false)}>
    <div class="modal lg" role="dialog" aria-label="Game rules" use:modal={{ esc: () => (open = false) }} data-game-rules-window>
      <div class="modal-head">
        <h2 class="modal-title">⚖ Game rules</h2>
        <button class="ghost modal-x" onclick={() => (open = false)} aria-label="Close" title="Close (Esc)">✕</button>
      </div>
      <p class="muted">For the whole game. A round's own rules (⚖ This round's rules, on its page) go before these.</p>
      <GameRules
        s={game.settings}
        players={game.players.length}
        teams={buzzerOn(game.settings) && teamsOn(game.settings)}
        folded={false}
        hasFinal={game.rounds.some(isFinal)}
        editor
      />
      <div class="modal-foot"><button class="primary" onclick={() => (open = false)}>Done</button></div>
    </div>
  </div>
{/if}
