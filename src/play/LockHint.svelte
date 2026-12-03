<!--
  🔒 Lock seats, as a hint by the room's own box (tokens spec §8): a game with holder-only tokens, phone buzzers on and
  its seats not locked. A phone can then switch to another seat and see that seat's holder-only tokens; one click locks
  the seats, and the hint goes. It names no token (in one window the host panel is on stream).
-->
<script lang="ts">
  let { onlock }: { onlock: () => void } = $props();
</script>

<p class="hint small" data-lock-hint>
  <span>🔒 Lock seats so players can't switch seats and peek.</span>
  <button class="small" onclick={onlock} title="Locks the seats: no new phones, and no phone moves to another seat (players already in can come back)"
    >🔒 Lock seats</button
  >
</p>

<style>
  .hint {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    margin: 0;
    color: var(--warn);
  }
  .small {
    font-size: 12px;
  }
</style>
