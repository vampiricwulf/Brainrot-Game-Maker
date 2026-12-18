<!-- The game board in stage coordinates (fills its parent). -->
<script lang="ts">
  import {
    categoryLabel,
    clueValue,
    formatPoints,
    isBoard,
    isJustSlides,
    isWagerTile,
    takesTyped,
    type Clue,
    type ClueRef,
    type Game,
    type Session,
  } from '../lib/model';
  import { scoredTiles, startsHidden, valueHidden } from '../lib/hidden';
  import { rewardBadge } from '../lib/rewards';
  import { tilePrize, tileReward } from '../lib/session';
  import { liveGame } from '../lib/tokens';
  import { autofit, softHyphens } from '../lib/autofit';
  import { CAT_FLOOR, CAT_MIN, oneWord } from '../lib/boardfit';
  import { imgFallback, mediaUrls } from '../lib/media.svelte';
  import { altHeader, altTile } from '../lib/theme';
  import { untrack } from 'svelte';
  import { stageSel } from './stagepick.svelte';

  let {
    game,
    session,
    onpick,
    ontilemenu,
    hostMarks = false,
  }: {
    game: Game;
    session: Session;
    /** A tile picked (`byKey`: with Enter or Space on it, not a click). */
    onpick?: (ref: ClueRef, byKey?: boolean) => void;
    /** Host views only: a tile's right-click menu (used tiles then stay enabled for it, but can't be picked). */
    ontilemenu?: (e: MouseEvent, ref: ClueRef) => void;
    /**
     * The host's own board with the audience window open (never on stream): a tile still to play that's a Daily Double,
     * a 🤝 partner clue, a 💰 Everyone wagers one, a ✍ one or a 📽️ Just slides one has a small badge in its corner, and its
     * name says which; and one whose value viewers don't see has it in the other corner, "🙈 $400".
     */
    hostMarks?: boolean;
  } = $props();
  /** A tile's badge and the words for it (hostMarks). */
  const markOf = (clue: Clue): [string, string] | null =>
    clue.type === 'dailyDouble'
      ? ['⭐', 'Daily Double']
      : clue.type === 'partner' && !session.plainPartners
        ? ['🤝', 'partner clue']
        : // (Before ✍: everyone always answers a wager tile, its tick says only whether phones type.)
          isWagerTile(clue)
          ? ['💰', 'everyone wagers']
          : takesTyped(clue)
            ? ['✍', 'everyone answers']
            : isJustSlides(clue)
              ? ['📽️', 'just slides']
              : null;
  const round = $derived.by(() => {
    const r = game.rounds[session.currentRound];
    return isBoard(r) ? r : undefined;
  });
  const sym = $derived(game.settings.currencySymbol);
  const intro = $derived(session.intro);
  /** The game as the show has it (a token shown on the plates mid-show is named on its tiles' 🎁 too). */
  const live = $derived(liveGame(game, session));
  const theme = $derived(game.theme);
  /** How played tiles look (the used-tile color unless the theme dims or hides them). */
  const usedLook = $derived(theme?.usedLook);
  // Tile-fill animation: each tile pops in after a random delay (stable per round).
  const delays = $derived.by(() => {
    void round?.id;
    return Array.from({ length: 200 }, () => Math.random() * 1.4);
  });
  const catShown = (ci: number) => !intro || (intro.stage === 'categories' && ci < intro.revealed);
  /** The board's values share one size: as big as the widest one allows (10 columns of "$1,000" shrink together). */
  const uid = $props.id();
  const valueGroup = `values-${uid}`;

  /**
   * The tiles with points that count: one given for shows its value (hidden.ts), read once for the whole board. (Keep it
   * above the $effect.pre that reads it: that runs at once, as the board mounts.)
   */
  const scored = $derived(scoredTiles(session.scoreLog));

  /** Tiles whose value viewers don't see, and those whose value just showed with the board up: it pops in (never as the board comes up). */
  let hiddenWere = new Set<string>();
  let popped = $state<Record<string, true>>({});
  $effect.pre(() => {
    const clues = (round?.categories ?? []).flatMap((c) => c.clues);
    const now = new Set(clues.filter((c) => round && valueHidden(session, round.id, c, scored)).map((c) => c.id));
    untrack(() => {
      for (const { id } of clues) {
        if (now.has(id)) delete popped[id];
        else if (hiddenWere.has(id)) popped[id] = true;
      }
      hiddenWere = now;
    });
  });

  /**
   * The host's board is one Tab stop (a roving tabindex): the tile last focused, else the first playable one. The
   * arrow keys go from tile to tile.
   */
  let roving = $state<string | null>(null);
  const tabTile = $derived.by(() => {
    if (!round) return null;
    const ids = round.categories.flatMap((c) => c.clues.map((cl) => cl.id));
    if (roving && ids.includes(roving)) return roving;
    for (let row = 0; row < round.values.length; row++)
      for (const cat of round.categories) {
        const cl = cat.clues[row];
        if (cl && !cl.empty && !session.used[cl.id]) return cl.id;
      }
    return ids[0] ?? null;
  });

  /**
   * The arrow keys move across the board, tile to tile (played ones too: their menu is still there). Only in the host's
   * board, where tiles can be picked.
   */
  function arrows(e: KeyboardEvent, row: number, ci: number): void {
    if (!round || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const d = ({ ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] } as Record<string, [number, number]>)[e.key];
    if (!d) return;
    // An item the host put on the stage, picked (one just dropped, the keys still on a tile): the arrows are its (they move
    // it, or seek a video on screen), not the board's.
    const picked = stageSel.id && document.querySelector(`.play [data-stage-item="${CSS.escape(stageSel.id)}"]`);
    if (picked) return;
    // The arrow keys are the board's here (not the media's ← → seek).
    e.preventDefault();
    e.stopPropagation();
    const r = Math.max(0, Math.min(round.values.length - 1, row + d[0]));
    const c = Math.max(0, Math.min(round.categories.length - 1, ci + d[1]));
    const board = (e.currentTarget as HTMLElement).closest('.board');
    board?.querySelector<HTMLElement>(`.tile[data-row="${r}"][data-cat="${c}"]`)?.focus();
  }
</script>

{#if round}
  <div
    class="board"
    data-board
    class:intro={!!intro}
    style:grid-template-columns="repeat({round.categories.length}, 1fr)"
    style:grid-template-rows="1.35fr repeat({round.values.length}, 1fr)"
  >
    {#each round.categories as cat, ci (cat.id)}
      <div class="cell header" class:alt={altHeader(theme, ci)} class:fill={intro?.stage === 'fill'} style:animation-delay="{delays[ci]}s">
        {#if catShown(ci)}
          {#if cat.image && mediaUrls[cat.image]}
            <div class="title has-image" class:revealing={!!intro}>
              <img
                class="cat-img"
                src={mediaUrls[cat.image]}
                alt={cat.title}
                draggable="false"
                style:object-fit={cat.imageFit ?? 'contain'}
                onerror={imgFallback}
              />
              {#if cat.showTitleOverImage && cat.title}
                <div
                  class="caption"
                  use:autofit={{
                    size: 40,
                    min: CAT_MIN,
                    floor: CAT_FLOOR,
                    hyphenate: true,
                    breakFirst: oneWord(cat.title),
                    enabled: true,
                    cache: true,
                    text: cat.title,
                  }}><div dir="auto">{softHyphens(cat.title)}</div></div
                >
              {/if}
            </div>
          {:else}
            <!-- Readable on a scaled-down stream: down to CAT_MIN, then (words still whole) to CAT_FLOOR; only a word too
                 long even then is hyphenated, at a syllable (softHyphens). A name that's one long word is hyphenated at
                 CAT_MIN or more first (oneWord), whatever the theme's font. -->
            <div
              class="title"
              class:revealing={!!intro}
              use:autofit={{
                size: 54,
                min: CAT_MIN,
                floor: CAT_FLOOR,
                hyphenate: true,
                breakFirst: oneWord(cat.title),
                enabled: true,
                cache: true,
                text: cat.title,
              }}
            >
              <div dir="auto">{softHyphens(cat.title)}</div>
            </div>
          {/if}
        {/if}
      </div>
    {/each}
    {#each round.values as _, row}
      {#each round.categories as cat, ci (cat.id)}
        {@const clue = cat.clues[row]}
        {@const used = clue.empty || !!session.used[clue.id]}
        {@const points = clueValue(round, row, clue)}
        <!-- 🙈 A value hidden in play: the tile's own words, or "?", until it shows; then the value takes the words' place
             (a tile not hidden keeps its words all game). A picture with no words stays a picture either way. -->
        {@const hides = startsHidden({ kind: 'value', round: round.id, clue })}
        {@const hidden = valueHidden(session, round.id, clue, scored)}
        {@const own = hides && !clue.tileFace?.text?.trim() ? '' : (clue.tileFace?.text ?? '')}
        {@const words = hides && !hidden ? '' : own}
        <!-- 🎁 What a right answer also gives, as viewers may see it (never a 🔒 host-only counter or a secret item): a badge
             in the corner until the tile is played; a tile worth no points with no face of its own shows it as its face. -->
        {@const gives = used ? '' : rewardBadge(live, tileReward(round, cat, row, clue))}
        {@const prizeFace = !hidden && !!gives && !!tilePrize(live, round, cat, row, clue)}
        <!-- (A prize face leads with 🎁, so viewers can tell it from a value.) -->
        {@const value = hidden ? '?' : prizeFace ? `🎁 ${gives}` : formatPoints(points, sym)}
        {@const mark = hostMarks && !used ? markOf(clue) : null}
        {@const worth = hostMarks && !used && hidden ? formatPoints(points, sym) : ''}
        <!-- One Tab stop for the whole board (the arrow keys reach every tile, played ones too, for their menu). -->
        <button
          class="cell tile"
          data-board-tile
          class:used
          class:alt={altTile(theme?.tilePattern, row, ci)}
          class:dim={used && usedLook === 'dim'}
          class:gone={used && usedLook === 'hidden'}
          class:host-mark={!!mark}
          data-mark={mark?.[0]}
          class:host-worth={!!worth}
          data-worth={worth ? `🙈 ${worth}` : undefined}
          data-clue={clue.id}
          data-row={row}
          data-cat={ci}
          tabindex={onpick ? (clue.id === tabTile ? 0 : -1) : undefined}
          onfocus={onpick ? () => (roving = clue.id) : undefined}
          onkeydown={onpick ? (e) => arrows(e, row, ci) : undefined}
          class:fill={intro?.stage === 'fill'}
          style:animation-delay="{delays[(row + 1) * round.categories.length + ci] ?? 0}s"
          disabled={(used && !ontilemenu) || !onpick || !!intro}
          aria-disabled={used || undefined}
          onclick={(e) => !used && onpick?.({ round: session.currentRound, cat: ci, row }, e.detail === 0)}
          oncontextmenu={ontilemenu && !clue.empty ? (e) => ontilemenu(e, { round: session.currentRound, cat: ci, row }) : undefined}
          aria-label="{categoryLabel(cat)}{hidden && !words ? ', value hidden' : ` for ${hidden ? words : value}`}{gives && !prizeFace
            ? `, also gives ${gives}`
            : ''}{worth ? `, worth ${worth}, hidden from viewers` : ''}{clue.empty ? ', empty' : used ? ', played' : mark ? `, ${mark[1]}` : ''}"
        >
          {#if !used}
            {#if clue.tileFace?.image && mediaUrls[clue.tileFace.image]}
              <img src={mediaUrls[clue.tileFace.image]} alt="" draggable="false" onerror={imgFallback} />
            {/if}
            {#if words}
              <span class="face" use:autofit={{ size: 84, enabled: true, cache: true, text: words }}><span dir="auto">{words}</span></span>
            {:else if prizeFace}
              <span
                class="face"
                class:popped={popped[clue.id]}
                data-tile-reward-face
                use:autofit={{ size: 84, min: 24, enabled: true, cache: true, text: value }}><span>{value}</span></span
              >
            {:else if !clue.tileFace?.image || (hides && own)}
              <span
                class="face"
                class:popped={popped[clue.id]}
                use:autofit={{ size: 84, min: 24, noBreak: true, enabled: true, cache: true, group: valueGroup, text: value }}
                ><span class="v">{value}</span></span
              >
            {/if}
            {#if gives && !prizeFace}<span class="gives" data-tile-reward aria-hidden="true">🎁 {gives}</span>{/if}
          {/if}
        </button>
      {/each}
    {/each}
  </div>
{/if}

<style>
  .board {
    position: absolute;
    inset: 0;
    display: grid;
    gap: var(--tile-gap, 10px);
    padding: var(--tile-gap, 10px);
    /* The board's background (gap colour / image) is drawn by AudienceView so board images can sit between it and the tiles. */
    background: transparent;
  }
  .cell {
    background: var(--tile);
    color: var(--board-text);
    display: flex;
    align-items: center;
    justify-content: center;
    text-align: center;
    overflow: hidden;
    min-width: 0;
    min-height: 0;
    border: none;
    border-radius: var(--tile-radius, 0);
    padding: 12px;
    box-shadow:
      var(--tile-ring, 0 0 0 transparent),
      inset 0 0 0 var(--tile-border-width, 3px) var(--tile-border-color, rgba(0, 0, 0, 0.35)),
      0 0 var(--glow-size, 0) var(--glow, transparent),
      var(--tile-drop, 0 0 0 transparent);
  }
  .fill {
    animation: fill-in 0.35s cubic-bezier(0.3, 1.5, 0.5, 1) both;
  }
  /* (A hidden value shown: its face alone, the tile where it was.) */
  .face.popped {
    animation: fill-in 0.35s cubic-bezier(0.3, 1.5, 0.5, 1) both;
  }
  @keyframes fill-in {
    from {
      scale: 0;
      opacity: 0;
    }
  }
  .title {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .title.has-image {
    position: relative;
    width: calc(100% + 24px);
    height: calc(100% + 24px);
    margin: -12px;
  }
  .cat-img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .caption {
    position: absolute;
    left: 6px;
    right: 6px;
    bottom: 4px;
    height: 42%;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    overflow: hidden;
    /* An outline by the names' own color (theme.ts): black round light words, a light halo round dark ones (Pastel's: a
       black outline hid them on a dark picture). */
    text-shadow:
      3px 3px 0 var(--name-shadow, var(--tile-shadow, #000)),
      -1px -1px 0 var(--name-shadow, var(--tile-shadow, #000)),
      1px -1px 0 var(--name-shadow, var(--tile-shadow, #000)),
      -1px 1px 0 var(--name-shadow, var(--tile-shadow, #000));
  }
  .title.revealing {
    animation: cat-in 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  @keyframes cat-in {
    from {
      translate: 0 -120%;
      opacity: 0;
    }
  }
  .header {
    font-family: var(--board-font);
    font-weight: 800;
    text-transform: uppercase;
    line-height: 1.05;
    text-shadow: 4px 4px 0 var(--tile-shadow, #000);
    border-bottom: var(--header-line, 6px solid #000);
    background: var(--header-bg, var(--tile));
  }
  .header.alt {
    background: var(--header-bg-2, var(--header-bg, var(--tile)));
  }
  .tile {
    font-family: var(--value-font);
    font-size: 84px;
    font-weight: 800;
    color: var(--value);
    text-shadow: var(--value-shadow, 5px 5px 0 var(--tile-shadow, #000));
    background: var(--tile-bg, var(--tile));
    cursor: pointer;
    transition: filter 0.12s;
  }
  /* (Not the buttons' hover colour: viewers see this board too, in a single window. Before .alt and .used, which win.) */
  .tile:hover {
    background: var(--tile-bg, var(--tile));
  }
  .tile:hover:not(:disabled):not(.used) {
    filter: brightness(1.25);
  }
  .tile {
    position: relative;
  }
  .tile img {
    position: absolute;
    inset: 6px;
    width: calc(100% - 12px);
    height: calc(100% - 12px);
    object-fit: contain;
  }
  .v {
    white-space: nowrap;
  }
  .face {
    position: relative;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }
  .tile.fill,
  .board.intro .tile {
    pointer-events: none;
  }
  .tile.alt {
    background: var(--tile-bg-2, var(--tile-bg, var(--tile)));
  }
  .tile.used {
    background: var(--tile-used-bg, var(--tile-used));
    cursor: default;
  }
  /* The theme's played-tile look: the tile itself, darkened; or nothing (the board's background shows). */
  .tile.used.dim {
    background: var(--tile-bg, var(--tile));
    filter: brightness(0.4) saturate(0.7);
  }
  .tile.used.dim.alt {
    background: var(--tile-bg-2, var(--tile-bg, var(--tile)));
  }
  .tile.used.gone {
    background: transparent;
    box-shadow: none;
  }
  .tile:disabled {
    opacity: 1;
  }
  /* The keys' tile on the host's board: a white ring in a dark band, plain on any tile colour (the app's thin blue ring
     is lost on a blue tile). One window takes it off until the host moves the keys with Tab or an arrow (Play's ring-off).
     On a scaled-down stage it grows to stay at least 3 screen px (the band 6), up to 3 times its size on a tiny one. */
  .tile:focus-visible {
    --ring-k: clamp(1, 1 / var(--stage-scale, 1), 3);
    --tile-ring: inset 0 0 0 calc(6px * var(--ring-k)) rgba(0, 0, 0, 0.6);
    /* (A browser without round(): its own size. Not a second declaration here: with a var() in it, that one would win
       when the CSS is read and then leave no ring at all.) */
    outline: 3px solid #fff;
    outline-offset: -9px;
  }
  /* (Up to a whole px: browsers draw an outline's width cut down to one.) */
  @supports (outline-width: round(up, 3.5px, 1px)) {
    .tile:focus-visible {
      outline: round(up, calc(3px * var(--ring-k)), 1px) solid #fff;
      outline-offset: calc(-6px * var(--ring-k) - round(up, calc(3px * var(--ring-k)), 1px));
    }
  }
  /* 🎁 A tile's reward, in the corner under its value (the host's marks are in the top one): over the tile, so the value
     keeps its size. */
  .gives {
    position: absolute;
    right: 8px;
    bottom: 6px;
    max-width: calc(100% - 16px);
    font-size: 26px;
    line-height: 1.1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    text-shadow: 2px 2px 0 var(--tile-shadow, #000);
    pointer-events: none;
  }
  /* (Drawn content: never in the tile's text, so the host's stage reads as the audience's.) */
  .tile.host-mark::after {
    content: attr(data-mark);
    position: absolute;
    top: 6px;
    right: 10px;
    font-size: 34px;
    line-height: 1;
    text-shadow: none;
  }
  .tile.host-worth::before {
    content: attr(data-worth);
    position: absolute;
    z-index: 1;
    top: 6px;
    left: 10px;
    max-width: calc(100% - 64px);
    overflow: hidden;
    font-size: 28px;
    line-height: 1.2;
    white-space: nowrap;
    text-shadow: 2px 2px 0 var(--tile-shadow, #000);
  }
</style>
