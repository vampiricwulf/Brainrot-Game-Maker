<!-- The stats strip: each player's avatar, name, score and the tokens and stats marked "On the stats strip" (bars, hearts, counts, tags). -->
<script lang="ts">
  import { textOn } from '../../lib/colors';
  import { formatPoints, type Game, type Player, type Session } from '../../lib/model';
  import { score } from '../../lib/session';
  import { chipAtZero, formatStat, headlineField, statColor, statValue } from '../../lib/toolset';
  import { liveGame, shownStats, STAGE_VIEWER } from '../../lib/visibility';
  import Avatar from '../../lib/rpg/Avatar.svelte';
  import { dropHover } from '../dragdrop.svelte';

  let {
    game,
    session,
    players,
    showScore = true,
    host = false,
    draggable = false,
  }: {
    game: Game;
    session: Session;
    players: Player[];
    showScore?: boolean;
    /** The host's copy: right-clicking a card gives that player's menu, and a dragged token or object lights it up. */
    host?: boolean;
    /** The host's copy of an RPG round: a card can be dragged onto a party (they join it). */
    draggable?: boolean;
  } = $props();
  // (What viewers see, as the show has it (liveGame): the tokens and stats on the strip, never a 🔒 host-only or
  // holder-only one, nor a game's or opponent's token.)
  /** The round's headline token: the big number in the score's place (the score after it, small). */
  const head = $derived(headlineField(game, session));
  const fields = $derived(shownStats(liveGame(game, session), STAGE_VIEWER, 'hud').filter((f) => f.id !== head?.id));
  // Smaller cards when there's a lot on them. Always one row (the stage is scaled into the room above it, so a second
  // row would only shrink the play): past 6 players the cards are compact and share the width; past 9 they drop the
  // avatar (the name, in the player's colour, is on the card).
  const compact = $derived(players.length > 6 || players.length * (1 + fields.length) > 12);
  const many = $derived(players.length > 6);
  const noAvatar = $derived(players.length > 9);
  /**
   * More hearts than this (a few players: 10, more: 5) show as "♥ 7/10": a long row of hearts would push what comes
   * after it (the gold) under the next card.
   */
  const heartsUpTo = $derived(players.length <= 3 ? 10 : 5);
</script>

<div class="strip" class:compact class:many role="list">
  {#each players as p (p.id)}
    <div
      class="card"
      class:drop-on={host && dropHover.at === `player:${p.id}`}
      style:--c={p.color}
      data-player-id={host ? p.id : undefined}
      role="listitem"
      draggable={draggable ? 'true' : undefined}
      ondragstart={draggable ? (e) => e.dataTransfer?.setData('text/x-player', p.id) : undefined}
      title={draggable ? 'Right-click for their menu · drag onto a party to join it' : undefined}
    >
      {#if !noAvatar}<Avatar player={p} size={many ? 52 : compact ? 64 : 92} />{/if}
      <div class="info">
        <div class="name" style:background={p.color} style:color={textOn(p.color)}>{p.name}</div>
        <div class="stats">
          {#if head}<span class="score" title={head.name}>{formatStat(head, statValue(game, session, p.id, head))}</span>{#if showScore}<span class="num"
                >{formatPoints(score(session, p.id), game.settings.currencySymbol)}</span
              >{/if}
          {:else if showScore}<span class="score">{formatPoints(score(session, p.id), game.settings.currencySymbol)}</span>{/if}
          {#each fields as f (f.id)}
            {@const v = statValue(game, session, p.id, f)}
            {#if f.type === 'number' && f.display === 'bar' && f.max}
              <span class="bar" title="{f.name} {v}" style:--fc={statColor(f)}>
                <span class="fill" style:width="{Math.max(0, Math.min(100, (Number(v) / f.max) * 100))}%"></span>
                <span class="lbl">{f.name} {v}</span>
              </span>
            {:else if f.type === 'number' && f.display === 'hearts' && Math.max(f.max ?? 0, Number(v)) > heartsUpTo}
              <span class="hearts count" title="{f.name} {v}" style:color={statColor(f)}>♥ {v}{f.max ? `/${f.max}` : ''}</span>
            {:else if f.type === 'number' && f.display === 'hearts'}
              <span class="hearts" title="{f.name} {v}" style:color={statColor(f)}>
                {'♥'.repeat(Math.max(0, Math.min(20, Number(v))))}{f.max ? '♡'.repeat(Math.max(0, Math.min(20, f.max) - Math.max(0, Number(v)))) : ''}
              </span>
            {:else if f.type === 'tags'}
              {#each Array.isArray(v) ? [...new Set(v)] : [] as tag (tag)}<span class="tag">{tag}</span>{/each}
            {:else if f.type === 'checkbox'}
              {#if v}<span class="tag">{f.name}</span>{/if}
            {:else if f.type === 'number' && f.unique}
              <!-- (One of a kind: its name while they hold it, no number.) -->
              {#if Number(v) > 0}<span class="tag" style:color={f.color}>{f.symbol ? `${f.symbol} ` : ''}{f.name}</span>{/if}
            {:else if f.type === 'number' && !chipAtZero(f) && !Number(v)}
              <!-- (A token held like a thing, a Potion: only while they hold some.) -->
            {:else if v !== '' && v !== undefined}
              <span class="num" style:color={f.color}>{f.symbol ? '' : `${f.name} `}{formatStat(f, v)}</span>
            {/if}
          {/each}
        </div>
      </div>
    </div>
  {/each}
</div>

<style>
  .strip {
    display: flex;
    gap: 12px;
    justify-content: center;
    flex-wrap: nowrap;
    padding: 10px 16px;
    background: rgba(0, 0, 0, 0.75);
  }
  /* Many players: compact cards sharing the width evenly. */
  .many {
    gap: 8px;
    padding: 8px 12px;
  }
  .many .card {
    flex: 1 1 0;
    max-width: 300px;
    gap: 8px;
    padding: 6px 12px 6px 6px;
    border-radius: 18px;
  }
  .many .info {
    flex: 1;
  }
  /* The score on a line of its own, the rest under it (a narrow card has no room for both side by side). */
  .strip.many .stats {
    flex-wrap: wrap;
    gap: 0 8px;
    font-size: 22px;
    line-height: 1.15;
  }
  .many .stats > .bar {
    flex: 1 1 60px;
    min-width: 40px;
  }
  /* Big enough to read once the stream is scaled down (720p, a phone): about 1.5× the old size. */
  /*
   * An even share of the width each, but no wider than the card needs: a short name keeps its whole card and what it
   * doesn't need goes to the long ones (otherwise each card shrank in proportion to its width, "Ann" down to "A").
   */
  .card {
    display: flex;
    align-items: center;
    flex: 1 1 0;
    max-width: max-content;
    min-width: 0;
    gap: 12px;
    padding: 8px 18px 8px 8px;
    border-radius: 60px;
    background: rgba(0, 0, 0, 0.65);
    border: 3px solid var(--c);
    color: #fff;
  }
  .card[draggable='true'] {
    cursor: grab;
  }
  .card.drop-on {
    outline: 6px dashed #fff;
    outline-offset: 4px;
  }
  .info {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }
  .name {
    font-family: 'Anton', 'Oswald', sans-serif;
    font-size: 38px;
    line-height: 1;
    padding: 3px 10px;
    border-radius: 6px;
    align-self: flex-start;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .compact .name {
    font-size: 26px;
  }
  .stats {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
    font-size: 32px;
    font-weight: 700;
  }
  /* One row of cards: the bars give way before anything goes onto a second line. */
  .strip .stats {
    flex-wrap: nowrap;
  }
  .stats > * {
    flex: none;
  }
  .compact .stats {
    font-size: 24px;
  }
  .score {
    color: #ffcc00;
  }
  .bar {
    position: relative;
    display: inline-block;
    width: 190px;
    min-width: 70px;
    flex: 0 1 190px;
    height: 34px;
    border-radius: 17px;
    background: rgba(255, 255, 255, 0.15);
    overflow: hidden;
  }
  .compact .bar {
    width: 140px;
    height: 28px;
  }
  .compact .lbl {
    font-size: 19px;
    line-height: 28px;
  }
  .fill {
    position: absolute;
    inset: 0 auto 0 0;
    background: var(--fc);
    transition: width 0.4s ease;
  }
  .lbl {
    position: relative;
    display: block;
    text-align: center;
    font-size: 23px;
    line-height: 34px;
    text-shadow: 1px 1px 0 #000;
  }
  .hearts {
    letter-spacing: 1px;
  }
  .hearts.count {
    letter-spacing: 0;
    white-space: nowrap;
  }
  .tag {
    padding: 1px 8px;
    border-radius: 10px;
    background: #4f7cff;
    font-size: 0.75em;
  }
</style>
