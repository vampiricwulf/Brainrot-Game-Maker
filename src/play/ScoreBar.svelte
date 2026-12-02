<!-- Players' name plates + scores along the bottom of the stage (name + color only, spec §14). -->
<script module lang="ts">
  /**
   * The game's and opponents' counters whose plates the host's own stage draws now (its copy of the bar, `host`): the
   * tools row's 🏦 chip leaves those to their plate's menu, and keeps the rest (no bar in an RPG round, a clue…).
   */
  export const hostPlates = $state<{ on: string[]; by: number }>({ on: [], by: 0 });
  let copies = 0;
</script>

<script lang="ts">
  import { textOn } from '../lib/colors';
  import { autofit } from '../lib/autofit';
  import { formatPoints, type Game, type Session } from '../lib/model';
  import { score } from '../lib/session';
  import { chipWidth, plateRow, plateRowRoom, plateScores, rowBlips } from './flow';
  import { dragDone, dropHover, itemDrag } from './dragdrop.svelte';
  import { counterName, formatStat, gamePlates, headlineField, plateThings, statColor, statNumber, statValue, type PlateThing } from '../lib/toolset';
  import { GAME_OWNER } from '../lib/model';
  import { mediaUrls } from '../lib/media.svelte';
  import { secondClick } from '../lib/oneshot';
  import { calmHere } from '../lib/motion.svelte';
  import { untrack } from 'svelte';
  import { ScoreTicker } from './scoretick.svelte';

  let {
    game,
    session,
    onpicker,
    hint = 'Click to make this player the current picker',
    host = false,
    lit,
    ticks = [],
    reserve = 0,
    phones = [],
  }: {
    game: Game;
    session: Session;
    onpicker?: (id: string) => void;
    /** What clicking a plate does (host only). */
    hint?: string;
    /** The host's copy: right-clicking a plate gives that player's menu. */
    host?: boolean;
    /** The player lit up instead of the picker (the Final's spotlight; null: nobody). */
    lit?: string | null;
    /** Players with a ✔ on their plate (their Final wager is in). */
    ticks?: string[];
    /** Room kept free at the right end (px): the phone buzzers' join code's, the countdown's. */
    reserve?: number;
    /** Players with a phone buzzer connected (📱 on their plate). */
    phones?: string[];
  } = $props();
  const sym = $derived(game.settings.currencySymbol);
  const litId = $derived(lit === undefined ? session.currentPickerId : lit);
  /**
   * The game's and opponents' counters on the plates (🏦 Pot, The Boss: HP): a plate each after the players', as viewers
   * see them (never a host-only one). They count among the plates for the layout (flow.ts), so pops still sit over theirs.
   */
  const extras = $derived(gamePlates(game));
  $effect(() => {
    if (!host) return;
    const me = ++copies;
    hostPlates.on = extras.map((f) => f.id);
    hostPlates.by = me;
    // (Gone, or another copy of the bar took over meanwhile: only its own list is taken away.)
    return () => void (hostPlates.by === me && (hostPlates.on = []));
  });
  const count = $derived(session.players.length + extras.length);
  // Few plates: wider plates, so long names fit. A long name shrinks a little (never below a size that reads on a
  // scaled-down stream), then ends in "…": one line, whole words, the same height on every plate.
  const wide = $derived(count <= 4);
  /**
   * The theme's leader glow: the players with the top score, when it's above 0 and someone has less (nobody leads
   * while everyone's level).
   */
  const leaders = $derived.by(() => {
    if (!game.theme?.leaderGlow || session.players.length < 2) return new Set<string>();
    const scores = session.players.map((p) => score(session, p.id));
    const top = Math.max(...scores);
    if (top <= 0 || scores.every((s) => s === top)) return new Set<string>();
    return new Set(session.players.filter((_, i) => scores[i] === top).map((p) => p.id));
  });
  /** The score's padding a side (as .score's below): 24px on a pill plate, else 8px. */
  const pad = $derived(game.theme?.plateShape === 'pill' ? 24 : 8);
  let barEl = $state<HTMLElement>();
  /** A score that changes counts to its new value (at once with Reduce motion on stream). */
  const ticker = new ScoreTicker(() => calmHere(barEl));
  /** Nothing scored yet in this game: the scores show as they are (a plate shown before was another game's). */
  const fresh = $derived(!session.scoreLog.length);
  $effect(() => ticker.to(Object.fromEntries(session.players.map((p) => [p.id, score(session, p.id)])), fresh));
  $effect(() => () => ticker.stop());
  /**
   * Every score as its plate shows it, short enough for the plate's room (its padding is .score's below: 24px on a pill
   * plate, else 8px), as it counts to a new one.
   */
  /**
   * The round's headline counter (RoundRules.headline): the plates' big number in its place, the score going onto the row
   * (first). Not on the Final or the end screen. The leader glow still goes by the score.
   */
  const head = $derived(headlineField(game, session));
  /** Each plate's big number: the headline counter's, else the score. */
  const big = $derived(session.players.map((p) => (head ? statNumber(game, session, p.id, head) : score(session, p.id))));
  const shown = $derived(
    head
      ? plateScores(big, head.symbol ?? '', reserve, 1920, pad, extras.length)
      : plateScores(
          session.players.map((p) => ticker.at(p.id, score(session, p.id), fresh)),
          sym,
          reserve,
          1920,
          pad,
          extras.length,
        ),
  );
  const NAME = 36;
  const NAME_MIN = 28;
  /**
   * What each plate's thin row shows (counters on the plates, the items held: what viewers may see), and how much of it
   * fits ("+N" for the rest). The row is there on every plate once any has something, so the scores line up; a plain
   * game has none, and its plates are as they always were.
   */
  const things = $derived(
    session.players.map((p): PlateThing[] => [
      ...(head ? [{ kind: 'stat' as const, id: '·score', text: formatPoints(score(session, p.id), sym) }] : []),
      ...plateThings(game, session, p.id, head?.id),
    ]),
  );
  const rowOn = $derived(things.some((t) => t.length > 0));
  const chipText = (t: PlateThing) =>
    t.kind === 'stat' ? t.text : `${t.icon && mediaUrls[t.icon] ? '' : [...t.name].slice(0, 10).join('')}${t.qty > 1 ? `×${t.qty}` : ''}`;
  /**
   * The coin blip: a count on a plate's row that changed ("🎟 +1", "Mario +1") pops over that plate for a moment, never
   * resizing it. Not when the row first shows, nor with Reduce motion on stream.
   */
  let blips = $state<Record<string, { text: string; key: number }>>({});
  let lastCounts: Record<string, Record<string, number>> = {};
  let blipKey = 0;
  $effect(() => {
    const now: Record<string, Record<string, number>> = {};
    const said: typeof blips = {};
    session.players.forEach((p, i) => {
      const list = things[i] ?? [];
      now[p.id] = Object.fromEntries(list.flatMap((t) => (t.kind === 'item' ? [[t.id, t.qty]] : t.n !== undefined ? [[t.id, t.n]] : [])));
      const moved = Object.entries(rowBlips(lastCounts[p.id], now[p.id]));
      if (!moved.length) return;
      const [id, d] = moved[0];
      const t = list.find((x) => x.id === id);
      const what = t?.kind === 'item' ? t.name : t?.kind === 'stat' ? t.text.slice(0, t.text.lastIndexOf(' ')) : '';
      said[p.id] = { text: `${what} ${d > 0 ? '+' : '−'}${Math.abs(d)}`, key: ++blipKey };
    });
    lastCounts = now;
    if (!Object.keys(said).length || untrack(() => calmHere(barEl))) return;
    untrack(() => (blips = { ...blips, ...said }));
    setTimeout(() => {
      blips = Object.fromEntries(Object.entries(blips).filter(([id, b]) => said[id]?.key !== b.key));
    }, 1400);
  });
  const rows = $derived.by(() => {
    if (!rowOn) return [];
    const room = plateRowRoom(count, reserve, 1920, pad);
    return things.map((list) => {
      const fit = plateRow(
        list.map((t) => chipWidth(chipText(t), t.kind === 'item' && !!t.icon && !!mediaUrls[t.icon])),
        room,
      );
      return { list: list.slice(0, fit.shown), more: fit.more };
    });
  });
</script>

<div class="bar" bind:this={barEl} style:padding-right={reserve ? `${24 + reserve}px` : undefined}>
  <!-- (A double-click on a plate is one click: it never makes them the picker and takes it away again.) -->
  {#each session.players as p, i (p.id)}
    {@const s = big[i]}
    <button
      class="plate"
      class:picker={litId === p.id}
      class:lead={leaders.has(p.id)}
      class:drop-on={host && dropHover.at === `player:${p.id}`}
      class:wide
      style:--c={p.color}
      data-player-id={host ? p.id : undefined}
      disabled={!onpicker}
      onclick={(e) => !secondClick(e) && onpicker?.(p.id)}
      title={onpicker ? hint : undefined}
    >
      <span class="name" style:background={p.color} style:color={textOn(p.color)} title={p.name}>
        <span class="fit" use:autofit={{ size: NAME, min: NAME_MIN, noBreak: true, enabled: true, text: p.name }}
          ><span class="nm" dir="auto">{p.name}</span></span
        >
      </span>
      {#if rowOn}
        <!-- The thin row: counters, then items (a picture, else its name), "+N" past what fits. -->
        <span class="row" role="list" data-plate-row>
          {#each rows[i]?.list ?? [] as t (t.id)}
            <span
              class="chip"
              role="listitem"
              draggable={host && t.kind === 'item' ? 'true' : undefined}
              ondragstart={host && t.kind === 'item'
                ? (e) => {
                    e.stopPropagation();
                    e.dataTransfer?.setData('text/plain', t.name);
                    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
                    itemDrag.now = { from: p.id, entryId: t.id, n: 1 };
                  }
                : undefined}
              ondragend={host && t.kind === 'item' ? dragDone : undefined}
              class:pic={t.kind === 'item' && !!t.icon && !!mediaUrls[t.icon]}
              style:color={t.kind === 'stat' ? t.color : undefined}
              data-plate-chip={t.kind}
              title={t.kind === 'item' ? t.name : undefined}
              >{#if t.kind === 'item' && t.icon && mediaUrls[t.icon]}<img src={mediaUrls[t.icon]} alt={t.name} draggable="false" />{/if}{chipText(t)}</span
            >
          {/each}
          {#if rows[i]?.more}<span class="chip" role="listitem" data-plate-more>+{rows[i].more}</span>{/if}
        </span>
      {/if}
      <span class="score" class:neg={s < 0}>
        <span class="fit" use:autofit={{ size: 64, min: 22, noBreak: true, enabled: true, text: String(s) }}
          ><span class="nm" title={head ? `${head.name} ${formatStat(head, s)}` : formatPoints(s, sym)}>{shown[i]}</span></span
        >
      </span>
      {#if phones.includes(p.id)}<span class="phone" title="Phone buzzer connected" aria-label="Phone buzzer connected">📱</span>{/if}
      {#if ticks.includes(p.id)}<span class="tick" title="Wager in">✔</span>{/if}
      {#if blips[p.id]}{#key blips[p.id].key}<span class="blip" data-plate-blip>{blips[p.id].text}</span>{/key}{/if}
    </button>
  {/each}
  {#each extras as f (f.id)}
    {@const c = f.color ?? statColor(f)}
    {@const v = formatStat(f, statValue(game, session, GAME_OWNER, f))}
    {@const nm = counterName(f)}
    <div class="plate game" class:wide style:--c={c} data-game-plate={host ? f.id : undefined} data-counter-plate>
      <span class="name" style:background={c} style:color={textOn(c)} title={nm}>
        <span class="fit" use:autofit={{ size: NAME, min: NAME_MIN, noBreak: true, enabled: true, text: nm }}><span class="nm" dir="auto">{nm}</span></span>
      </span>
      {#if rowOn}<span class="row"></span>{/if}
      <span class="score">
        <span class="fit" use:autofit={{ size: 64, min: 22, noBreak: true, enabled: true, text: v }}><span class="nm">{v}</span></span>
      </span>
    </div>
  {/each}
</div>

<style>
  .bar {
    position: absolute;
    inset: 0;
    display: flex;
    gap: 18px;
    padding: 18px 24px;
    justify-content: center;
    background: linear-gradient(var(--scorebar-bg, #050835), var(--scorebar-end, #000));
  }
  .plate {
    position: relative;
    flex: 1 1 0;
    max-width: 320px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    padding: 0;
    border: 4px solid var(--c);
    border-radius: var(--plate-radius, 14px);
    /* (Not clipped: the ✔ of a wager in sits over the top edge. The name strip has the corners' curve itself.) */
    background: var(--tile);
    cursor: pointer;
    transition:
      box-shadow 0.2s,
      transform 0.2s;
  }
  /* (Not the buttons' hover colour: viewers see these plates too, in a single window.) */
  .plate:hover {
    background: var(--tile);
  }
  .plate.wide {
    max-width: 420px;
  }
  /* A game's or opponent's counter: not a player, nothing to click (the host's right-click gives its menu). */
  .plate.game {
    cursor: default;
  }
  .plate:disabled {
    opacity: 1;
    cursor: default;
  }
  .plate.picker {
    box-shadow:
      0 0 0 6px #fff,
      0 0 40px 12px var(--c);
    transform: translateY(-6px);
  }
  /* The theme's leader glow, in the value color. */
  .plate.lead {
    box-shadow:
      0 0 0 4px var(--value),
      0 0 44px 14px var(--value);
  }
  .plate.lead.picker {
    box-shadow:
      0 0 0 6px #fff,
      0 0 40px 12px var(--c),
      0 0 70px 24px var(--value);
  }
  /* One line, the same height on every plate: the scores line up. */
  .name {
    flex: none;
    height: 52px;
    /* Clear of the plate's corners (a pill's round ends would cut a long name), with the name's own 4px (below). */
    padding: 0 max(6px, calc(var(--plate-radius, 14px) * 0.6 - 4px));
    border-radius: max(0px, calc(var(--plate-radius, 14px) - 4px)) max(0px, calc(var(--plate-radius, 14px) - 4px)) 0 0;
    font-family: var(--board-font);
    font-weight: 800;
    line-height: 1.1;
    overflow: hidden;
  }
  .fit {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    overflow: hidden;
  }
  .nm {
    display: block;
    max-width: 100%;
    box-sizing: border-box;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* The Final's "wager in": over the plate's top edge, never over its score (narrow plates have no room beside it). */
  .phone {
    position: absolute;
    right: 6px;
    top: -18px;
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    z-index: 1;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.75);
    border: 2px solid var(--c);
    font-size: 18px;
    animation: phone-in 0.4s ease-out;
  }
  @keyframes phone-in {
    from {
      scale: 0.3;
      opacity: 0;
    }
  }
  /* Wholly above the plate (its bottom on the plate's top edge): never over the top of the name. */
  .tick {
    position: absolute;
    left: 50%;
    top: -46px;
    translate: -50% 0;
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    z-index: 1;
    border-radius: 50%;
    /* (AudienceView's --right: a blue on a green stage key.) */
    background: var(--right, #1f9d55);
    border: 3px solid #fff;
    color: #fff;
    font-size: 26px;
    font-weight: 900;
  }
  /* The thin row (PLATE_ROW: 22px), from the score's room: the plate keeps its size. */
  .row {
    flex: none;
    height: 22px;
    display: flex;
    gap: 4px;
    justify-content: center;
    align-items: center;
    padding: 0 max(8px, calc(var(--plate-radius, 14px) * 0.5));
    overflow: hidden;
  }
  .chip {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    height: 22px;
    padding: 0 3px;
    border-radius: 11px;
    background: rgba(0, 0, 0, 0.45);
    color: var(--stage-text, #fff);
    font-family: var(--board-font);
    font-size: 16px;
    font-weight: 700;
    line-height: 22px;
    white-space: nowrap;
  }
  .chip[draggable='true'] {
    cursor: grab;
  }
  /* An item dragged over this plate (the host's copy): it goes to them. */
  .plate.drop-on {
    box-shadow:
      0 0 0 4px #fff,
      0 0 30px 8px var(--c);
  }
  /* The coin blip: over the plate's row, floating up and fading; it never takes room. */
  .blip {
    position: absolute;
    left: 50%;
    top: 40px;
    translate: -50% 0;
    z-index: 2;
    padding: 0 10px;
    border-radius: 999px;
    background: var(--value, #ffcc00);
    color: #000;
    font-family: var(--board-font);
    font-size: 22px;
    font-weight: 800;
    line-height: 30px;
    white-space: nowrap;
    pointer-events: none;
    animation: blip 1.4s ease-out forwards;
  }
  @keyframes blip {
    0% {
      opacity: 0;
      transform: translateY(10px) scale(0.6);
    }
    15% {
      opacity: 1;
      transform: translateY(0) scale(1.1);
    }
    70% {
      opacity: 1;
      transform: translateY(-14px) scale(1);
    }
    100% {
      opacity: 0;
      transform: translateY(-24px) scale(1);
    }
  }
  .chip.pic {
    padding-left: 0;
  }
  .chip img {
    width: 22px;
    height: 22px;
    object-fit: contain;
  }
  .score {
    flex: 1;
    min-height: 0;
    /* (plateScores is told this: 24px on a pill plate, else 8px.) */
    padding: 0 max(8px, calc(var(--plate-radius, 14px) * 0.5));
    font-family: var(--value-font);
    font-weight: 800;
    color: var(--stage-text, #fff);
    text-shadow: 4px 4px 0 var(--tile-shadow, #000);
  }
  /* A slanted font's last letter (Bangers' T) leans past its box: room for it, or it's cut. */
  .name .nm {
    padding: 0 4px;
  }
  .score .nm {
    /* Room for the shadow, so the last digit isn't cut. */
    padding-right: 4px;
  }
  /* Below zero: white on a dark red band (red text on the tile's blue read too faintly on a 720p stream). */
  .score.neg {
    color: #fff;
    /* (The band is always dark: a black shadow, even on light themes.) */
    text-shadow: 4px 4px 0 #000;
    background: color-mix(in srgb, var(--stage-bad, #ff6b6b) 42%, #000);
    border-radius: 0 0 max(0px, calc(var(--plate-radius, 14px) - 4px)) max(0px, calc(var(--plate-radius, 14px) - 4px));
  }
</style>
