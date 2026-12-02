<!-- The players' cards, one each (PlayerCard): in the RPG and board game host panels, and in any other round in the
     cards window over the host panel. Clicking a card's name selects or deselects them. -->
<script lang="ts">
  import type { BoardGameRound, BoardGameState, Game, Session, World, WorldState } from '../../lib/model';
  import PlayerCard from './PlayerCard.svelte';

  let {
    game,
    session,
    world,
    st,
    board,
    bs,
    hide = false,
    selected = $bindable(),
    el = $bindable(),
  }: {
    game: Game;
    session: Session;
    /** RPG rounds: the world and its state (avatars, dropping items on the screen). */
    world?: World;
    st?: WorldState;
    /** Board-game rounds: for items whose Use sends players somewhere. */
    board?: BoardGameRound;
    bs?: BoardGameState;
    /** One window: the cards are on stream (see PlayerCard's hide). */
    hide?: boolean;
    selected: string[];
    /** The cards' box (the RPG host scrolls the first card into sight). */
    el?: HTMLElement;
  } = $props();
</script>

<div class="cards" bind:this={el} data-player-cards>
  {#each session.players as pl (pl.id)}
    <PlayerCard
      {game}
      {session}
      player={pl}
      {world}
      {st}
      {board}
      {bs}
      {hide}
      {selected}
      ontoggle={() => (selected = selected.includes(pl.id) ? selected.filter((x) => x !== pl.id) : [...selected, pl.id])}
    />
  {/each}
</div>

<style>
  .cards {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    max-height: var(--cards-max, 260px);
    overflow: auto;
  }
</style>
