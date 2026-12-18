<!-- Players' name plates + scores along the bottom of the stage (name + color only, spec §14). -->
<script module lang="ts">
  /**
   * What the plates' big number was last shown as in this window (the score, or a round's headline token's id): a
   * plate drawn in a round whose big number is another shows the new one as it is, never counting from the old one's.
   */
  let bigShown = $state<string | null>(null);
</script>

<script lang="ts">
  import { whosUp } from '../lib/picker';
  import { textOn } from '../lib/colors';
  import { autofit } from '../lib/autofit';
  import { formatPoints, pointsTag, type Game, type Session } from '../lib/model';
  import { score } from '../lib/session';
  import { untrack } from 'svelte';
  import { chipWidth, plateRest, plateRow, plateRowRoom, plateScores, SCORE_CHIP } from './flow';
  import { dragDone, dropHover, itemDrag, plateMore } from './dragdrop.svelte';
  import { counterName, formatStat, gamePlates, headlineField, plateThings, statColor, statNumber, statValue, type PlateThing } from '../lib/toolset';
  import { GAME_OWNER } from '../lib/model';
  import type { Pop } from '../lib/live';
  import { mediaUrls } from '../lib/media.svelte';
  import { secondClick } from '../lib/oneshot';
  import { calmHere, fade, fly } from '../lib/motion.svelte';
  import { ScoreTicker } from './scoretick.svelte';
  import { BlipWatch, changeWords, plateDiffs, popWords, SAME_STEP_MS, sameStep } from './platediff.svelte';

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
    passed = [],
    pops = [],
    top = false,
  }: {
    game: Game;
    session: Session;
    onpicker?: (id: string) => void;
    /** What clicking a plate does (host only). */
    hint?: string;
    /** The host's copy: right-clicking a plate gives that player's menu. */
    host?: boolean;
    /** The player lit up instead of whoever's up (the picker, a board game's turn): the Final's spotlight; null: nobody. */
    lit?: string | null;
    /** Players with a ✔ on their plate (their Final wager is in). */
    ticks?: string[];
    /** Room kept free at the right end (px): the phone buzzers' join code's, the countdown's. */
    reserve?: number;
    /** Players with a phone buzzer connected (📱 on their plate). */
    phones?: string[];
    /** Players who passed on the open clue (Live.passed): ⏭ in the 📱 mark's place. */
    passed?: string[];
    /**
     * The score pops on stage (Live.pops): a player's own sits over their plate, one at a time, with what changed on
     * their plate's row in the same step ("✔ Ann +$200 · 🎟 +1"). A group's stays with the stage.
     */
    pops?: Pop[];
    /** The bar is at the top of the stage: its pops come in from above. */
    top?: boolean;
  } = $props();
  const sym = $derived(game.settings.currencySymbol);
  // (Whoever's up by default: the board's picker, a board game's turn.)
  const litId = $derived(lit === undefined ? whosUp(game, session) : lit);
  /**
   * The game's and opponents' tokens on the plates (🏦 Pot, The Boss: HP): a plate each after the players', as viewers
   * see them (never a host-only one) and as the show has them (one the host showed on the plates mid-show too). They
   * count among the plates for the layout (flow.ts), so pops still sit over theirs.
   */
  const extras = $derived(gamePlates(game, session));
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
  /**
   * The round's headline token (RoundRules.headline): the plates' big number in its place, the score going onto the row
   * (first). Not on the Final or the end screen. The leader glow still goes by the score.
   */
  const head = $derived(headlineField(game, session));
  /** Each plate's big number: the headline token's, else the score. */
  const big = $derived(session.players.map((p) => (head ? statNumber(game, session, p.id, head) : score(session, p.id))));
  /**
   * Every number on the plates counts to its new value (at once with Reduce motion on stream): each player's big number
   * (`p:<id>`, the score or the round's headline token) and each game or opponent token's plate (`g:<id>`).
   */
  const ticker = new ScoreTicker(() => calmHere(barEl));
  /**
   * Shown as they are, not counted to: nothing scored yet in this game (a plate shown before was another game's), or a
   * big number that's another token than the plates last showed (a new round's headline).
   */
  const snap = $derived(!session.scoreLog.length || bigShown !== (head?.id ?? ''));
  /** The game plates' numbers (a checkbox has none to count). */
  const gameNums = $derived(extras.flatMap((f) => (f.type === 'number' ? [[`g:${f.id}`, statNumber(game, session, GAME_OWNER, f)] as const] : [])));
  /** The game plates the bar drew last time (null: not yet): one that comes while it's up (shown on the plates mid-show) shows its number as it is. */
  let gameWere: Set<string> | null = null;
  $effect(() => {
    const fresh = gameWere ? gameNums.filter(([k]) => !gameWere!.has(k)) : [];
    gameWere = new Set(gameNums.map(([k]) => k));
    if (fresh.length) ticker.to(Object.fromEntries(fresh), true);
    ticker.to(Object.fromEntries([...session.players.map((p, i) => [`p:${p.id}`, big[i]] as const), ...gameNums]), snap);
    bigShown = head?.id ?? '';
  });
  $effect(() => () => ticker.stop());
  /**
   * Every big number as its plate shows it, short enough for the plate's room (its padding is .score's below: 24px on a
   * pill plate, else 8px), as it counts to a new one.
   */
  const shown = $derived(
    plateScores(
      session.players.map((p, i) => ticker.at(`p:${p.id}`, big[i], snap)),
      head ? (head.symbol ?? '') : sym,
      reserve,
      1920,
      pad,
      extras.length,
    ),
  );
  /** A game plate's number as it shows, counting to a new one like the players'. */
  const gameShown = (f: (typeof extras)[number]): string => {
    const v = statValue(game, session, GAME_OWNER, f);
    return formatStat(f, f.type === 'number' ? ticker.at(`g:${f.id}`, Number(v), snap) : v);
  };
  const NAME = 36;
  const NAME_MIN = 28;
  /**
   * What each plate's thin row shows (the tokens and Yes/no stats on the plates, in the game's order: what viewers may
   * see), and how much of it fits ("+N" for the rest). The row is there on every plate once any has something, so the scores line up; a plain
   * game has none, and its plates are as they always were.
   */
  const things = $derived(
    session.players.map((p): PlateThing[] => [
      ...(head ? [{ kind: 'stat' as const, id: SCORE_CHIP, text: formatPoints(score(session, p.id), sym) }] : []),
      ...plateThings(game, session, p.id, head?.id),
    ]),
  );
  const rowOn = $derived(things.some((t) => t.length > 0));
  /** A chip's token picture, when it has one that's loaded. */
  const picOf = (t: PlateThing): string | undefined => (t.kind === 'token' && t.icon ? mediaUrls[t.icon] : undefined);
  /**
   * A chip's words: a Yes/no stat's name; one of a kind, its name (no number; after its picture); any other token its
   * count, even 1 ("🎟 2", "Gold 1"; after its picture, the count alone). A long name is cut short: the row is thin.
   */
  const chipText = (t: PlateThing): string => {
    if (t.kind === 'stat') return t.text;
    const name = [...t.what].slice(0, 10).join('');
    if (t.unique) return name;
    return picOf(t) ? t.n.toLocaleString() : `${name} ${t.n.toLocaleString()}`;
  };
  /**
   * One pop per plate. A player's score pop sits over their plate; a count on its row that changed in the same step
   * joins it ("✔ Ann +$200 · 🎟 +1"). One that changed on its own (a token dragged over, ＋ 1 on a chip) is the coin
   * blip ("🎟 +1", "Mario +1") for a moment. Neither ever resizes the plate. The changes are this window's
   * (platediff.svelte.ts), so the plates coming back after a clue don't say again what changed during it.
   */
  const blips = new BlipWatch();
  $effect(() => blips.watch(true, (id, at) => pops.some((x) => x.playerId === id && sameStep(x.at, at))));
  $effect(() => () => blips.stop());
  /**
   * The newest score pop over player `id`'s plate (one at a time: a newer one takes its place, and so does a change of
   * a later step's blip: a purchase while a win's pop is up says the purchase, not "+$1,000 · Mario +1").
   */
  const popOf = (id: string): Pop[] => {
    const own = pops.filter((x) => x.playerId === id);
    const b = blips.shown[id];
    const last = own[own.length - 1];
    return last && !(b && last.at !== undefined && b.at > last.at + SAME_STEP_MS) ? [last] : [];
  };
  /**
   * A pop (or a blip) over a plate: no wider than the plate (and the gap a side), so it never covers the next plate's name. Its
   * name gives way ("…", or left out where too little of it would show), then its ✔ / ✘ (its green or red still says
   * which); its points always show whole.
   */
  function fitPop(node: HTMLElement) {
    const fit = () => {
      const plate = node.parentElement;
      if (!plate) return;
      const cap = plate.offsetWidth + 18;
      const who = node.querySelector<HTMLElement>('.who');
      const mark = node.querySelector<HTMLElement>('.mark');
      if (who) who.style.display = who.style.maxWidth = '';
      if (mark) mark.style.display = '';
      node.style.fontSize = '';
      if (who && node.querySelector('.amt')) {
        who.style.maxWidth = 'none';
        const room = cap - (node.offsetWidth - who.offsetWidth);
        if (who.scrollWidth > room) {
          if (room < POP_NAME_MIN) who.style.display = 'none';
          else who.style.maxWidth = `${room}px`;
        }
        if (mark && who.style.display === 'none' && node.offsetWidth > cap + 1) mark.style.display = 'none';
      }
      // Still wider than the plate (the points and what came with them: "🎟 −2 · Sword of a Thousand Truths +1"): its
      // type shrinks to fit, down to half, so the end plates' pops stay on the stage and the rewards are kept.
      if (node.offsetWidth > cap + 1) {
        const size = parseFloat(getComputedStyle(node).fontSize);
        node.style.fontSize = `${Math.max(size / 2, (size * cap) / node.offsetWidth)}px`;
      }
    };
    fit();
    // Again when its size changes for another reason (a font finishing loading, a change joining it).
    const ro = new ResizeObserver(fit);
    ro.observe(node);
    return { destroy: () => ro.disconnect() };
  }
  /** Less room than this for a pop's name ("Ch…" at best): it shows just the points (its plate says whose they are). */
  const POP_NAME_MIN = 60;
  /** A click on "+N" opens its list: the host's copy, live, with the list's place (the host panel) there to draw it. */
  const opens = $derived(host && !!onpicker && plateMore.shown);
  const rows = $derived.by(() => {
    if (!rowOn) return [];
    const room = plateRowRoom(count, reserve, 1920, pad);
    return things.map((list) => {
      const fit = plateRow(
        list.map((t) => chipWidth(chipText(t), !!picOf(t))),
        room,
      );
      return { list: list.slice(0, fit.shown), more: fit.more, ...plateRest(list, fit.shown, opens) };
    });
  });
  /**
   * "+N" clicked on the host's copy: that player's list of what it stands for opens (PlateMore.svelte, in the host
   * panel), or closes when it's theirs already. The click never makes them the picker.
   */
  // (A symbol, not an object: a plain object put in the store would come back as its proxy, never equal to this.)
  const me = Symbol('bar');
  function openMore(id: string, chip: HTMLElement): void {
    const m = plateMore.now;
    if (m?.bar === me && m.player === id) return void (plateMore.now = null);
    const i = session.players.findIndex((p) => p.id === id);
    if (rows[i]?.rest.length) plateMore.now = { player: id, anchor: chip, things: rows[i].rest, bar: me };
  }
  // The list opened from this bar follows its plate: a chip that now fits leaves it, one that no longer fits joins it,
  // and it closes when nothing is hidden any more, the player goes, or the plates do.
  $effect(() => {
    const m = plateMore.now;
    if (m?.bar !== me) return;
    if (!plateMore.shown) return void (plateMore.now = null);
    const i = session.players.findIndex((p) => p.id === m.player);
    const rest = rows[i]?.rest ?? [];
    const chip = barEl?.querySelector<HTMLElement>(`[data-player-id="${CSS.escape(m.player)}"] [data-plate-more]`);
    if (!rest.length || !chip) return void (plateMore.now = null);
    untrack(() => {
      if (JSON.stringify(m.things) !== JSON.stringify(rest)) m.things = rest;
      if (m.anchor !== chip) m.anchor = chip;
    });
  });
  $effect(() => () => {
    if (untrack(() => plateMore.now?.bar) === me) plateMore.now = null;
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
      onclick={(e) => {
        if (secondClick(e)) return;
        // ("+N" opens the list instead, on the host's copy with the panel there; the plate's other clicks, and "+N"'s with
        // the controls hidden, still make them the picker.)
        const more = opens && e.target instanceof Element ? e.target.closest<HTMLElement>('[data-plate-more]') : null;
        if (more) openMore(p.id, more);
        else onpicker?.(p.id);
      }}
      title={onpicker ? hint : undefined}
    >
      <span class="name" style:background={p.color} style:color={textOn(p.color)} title={p.name}>
        <span class="fit" use:autofit={{ size: NAME, min: NAME_MIN, noBreak: true, enabled: true, text: p.name }}
          ><span class="nm" dir="auto">{p.name}</span></span
        >
      </span>
      {#if rowOn}
        <!-- The thin row: the tokens and Yes/no stats on the plates in the game's order (a picture, then its count or
             one of a kind's name), "+N" past what fits. The host drags one of a player's tokens onto another plate. -->
        <span class="row" role="list" data-plate-row>
          {#each rows[i]?.list ?? [] as t (t.id)}
            {@const pic = picOf(t)}
            {@const drag = host && t.kind === 'token'}
            <span
              class="chip"
              role="listitem"
              draggable={drag ? 'true' : undefined}
              ondragstart={drag
                ? (e) => {
                    e.stopPropagation();
                    if (t.kind === 'token') e.dataTransfer?.setData('text/plain', t.what);
                    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
                    itemDrag.now = { from: p.id, entryId: t.id, n: 1 };
                  }
                : undefined}
              ondragend={drag ? dragDone : undefined}
              class:pic={!!pic}
              style:color={t.color}
              data-plate-chip={t.kind}
              data-token={t.kind === 'token' ? t.id : undefined}
              title={t.kind === 'token' && (pic || t.unique) ? t.what : undefined}
              >{#if pic && t.kind === 'token'}<img src={pic} alt={t.what} draggable="false" />{/if}{chipText(t)}</span
            >
          {/each}
          {#if rows[i]?.more}<span class="chip" class:opens role="listitem" data-plate-more title={rows[i].title}>+{rows[i].more}</span>{/if}
        </span>
      {/if}
      <span class="score" class:neg={s < 0}>
        <span class="fit" use:autofit={{ size: 64, min: 22, noBreak: true, enabled: true, text: String(s) }}
          ><span class="nm" title={head ? `${head.name} ${formatStat(head, s)}` : formatPoints(s, sym)}>{shown[i]}</span></span
        >
      </span>
      <!-- (A round whose big number is a token: the leader's glow still goes by the score, and its "$" says so.) -->
      {#if head && leaders.has(p.id)}<span
          class="leadtag"
          data-lead-tag
          title="Leads on points: the score decides the winner"
          role="img"
          aria-label="Leads on points">{pointsTag(sym)}</span
        >{/if}
      {#if passed.includes(p.id)}<span
          class="phone passmark"
          data-plate-passed={p.id}
          role="img"
          title="{p.name} passed on this clue"
          aria-label="Passed on this clue">{session.players.length <= 8 ? '⏭ Pass' : '⏭'}</span
        >{:else if phones.includes(p.id)}<span class="phone" title="Phone buzzer connected" aria-label="Phone buzzer connected">📱</span>{/if}
      <!-- (Their wager is in: a dot in their colour, as the answer dots show "in"; ✔ means right.) -->
      {#if ticks.includes(p.id)}<span class="tick" title="Wager in" role="img" aria-label="Wager in"></span>{/if}
      {#each popOf(p.id) as pp (pp.id)}
        {@const more = popWords(pp, plateDiffs.recent, head?.id)}
        <!-- An answer judged: ✔ / ✘ first, on green or red, the name a chip in its colour inside. -->
        <span
          class="pop anchored"
          class:right={pp.verdict === 'right'}
          class:wrong={pp.verdict === 'wrong'}
          style:background={pp.verdict ? undefined : pp.color}
          style:color={pp.verdict ? undefined : textOn(pp.color)}
          data-plate-pop
          use:fitPop
          in:fly={{ y: top ? -40 : 40, duration: 250 }}
          out:fade
          >{#if pp.verdict}<span class="mark">{pp.verdict === 'right' ? '✔' : '✘'}</span>{' '}{/if}{#if pp.who}<span
              class="who"
              style:background={pp.verdict ? pp.color : undefined}
              style:color={pp.verdict ? textOn(pp.color) : undefined}>{pp.who}</span
            >
            <span class="amt"
              >{pp.amount}{#if more.length}<span data-plate-blip>{`${pp.amount ? ' · ' : ''}${more.join(' · ')}`}</span>{/if}</span
            >{:else}<span class="who">{pp.text}</span>{/if}</span
        >
      {:else}
        {@const said = blips.shown[p.id] ? changeWords(blips.shown[p.id], head?.id) : []}
        <!-- (Not the round's headline token: it's the plate's big number, counting up itself.) -->
        {#if said.length}{#key blips.shown[p.id].key}<span
              class="blip"
              data-plate-blip
              use:fitPop
              in:fly={{ y: 10, duration: 200 }}
              out:fade={{ duration: 300 }}>{said.join(' · ')}</span
            >{/key}{/if}
      {/each}
    </button>
  {/each}
  {#each extras as f (f.id)}
    {@const c = f.color ?? statColor(f)}
    {@const v = gameShown(f)}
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
  /* A game's or opponent's token: not a player, nothing to click (the host's right-click gives its menu). */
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
  /* The leader's "$" (a round whose big number is a token): at the plate's top-left, as the 📱 mark is at its top-right,
     so the plate never changes size. */
  .leadtag {
    position: absolute;
    left: 6px;
    top: -18px;
    display: grid;
    place-items: center;
    min-width: 34px;
    height: 34px;
    padding: 0 8px;
    box-sizing: border-box;
    z-index: 1;
    border-radius: 17px;
    background: rgba(0, 0, 0, 0.75);
    border: 2px solid var(--value);
    color: #fff;
    font-size: 18px;
    font-weight: 700;
    line-height: 1;
    white-space: nowrap;
  }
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
  /* Passed on the open clue: ⏭ in 📱's place (a pill with "Pass" when the plates are wide enough), the plate unchanged. */
  .phone.passmark {
    width: auto;
    min-width: 34px;
    padding: 0 9px;
    box-sizing: border-box;
    border-radius: 17px;
    color: #fff;
    font-weight: 700;
    white-space: nowrap;
  }
  @keyframes phone-in {
    from {
      scale: 0.3;
      opacity: 0;
    }
  }
  /* The Final's "wager in": over the plate's top edge, never over its score (narrow plates have no room beside it). */
  /* Wholly above the plate (its bottom on the plate's top edge): never over the top of the name. The dot, filled in the
     player's colour (the plate's --c) with a white ring to show on any stage, sits in the box the ✔ had. */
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
  }
  .tick::after {
    content: '';
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: var(--c);
    border: 4px solid #fff;
    box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.5);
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
    /* (Heavy, and as big as a chip on each of 22 plates lets it be: read off a stream, under the score.) */
    font-size: 17px;
    font-weight: 800;
    line-height: 22px;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6);
    white-space: nowrap;
  }
  .chip[draggable='true'] {
    cursor: grab;
  }
  /* "+N" on the host's copy: a click opens the rest of that player's tokens. (Nothing more: in one window viewers see
     these plates too.) */
  .chip.opens {
    cursor: pointer;
  }
  /* A token dragged over this plate (the host's copy): it goes to them. */
  .plate.drop-on {
    box-shadow:
      0 0 0 4px #fff,
      0 0 30px 8px var(--c);
  }
  /* The coin blip: a pill over the plate's row (with Reduce motion on stream it's just there for its moment); it never
     takes room. */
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
  }
  /*
   * A score pop over its plate: a pill the height of the name strip, laid over it and clear of the score under it (as big
   * as the name, to read on a scaled-down stream). The plate keeps its size.
   */
  .pop {
    position: absolute;
    left: 50%;
    top: -12px;
    translate: -50% 0;
    z-index: 3;
    box-sizing: border-box;
    white-space: nowrap;
    font-family: var(--value-font);
    font-size: 42px;
    font-weight: 800;
    line-height: 1.1;
    padding: 2px 22px;
    border-radius: 999px;
    border: 4px solid #fff;
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.6);
    pointer-events: none;
  }
  /* A long name gives way ("…"); the points always show. */
  .pop .who {
    display: inline-block;
    max-width: 1400px;
    overflow: hidden;
    text-overflow: ellipsis;
    vertical-align: bottom;
  }
  /* The verdict, as the Final's CORRECT / WRONG stamp: green or red, white words, the name a chip in its colour. */
  .pop.right,
  .pop.wrong {
    color: #fff;
  }
  .pop.right {
    background: var(--right, #1f9d55);
  }
  .pop.wrong {
    background: #c53030;
  }
  .pop.right .who,
  .pop.wrong .who {
    box-sizing: border-box;
    padding: 0 0.25em;
    border-radius: 10px;
    box-shadow: inset 0 0 0 3px #fff;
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
