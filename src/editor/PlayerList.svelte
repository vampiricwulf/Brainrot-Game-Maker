<!--
  Editable player roster with enforced unique colors. Used on the pre-game screen (the game's players) and in the in-game Players
  dialog. Rows reorder by dragging their ⋮⋮ grip, with ▲▼ or Alt+↑/↓; ＋ Add player and (before the game) Enter in a
  name add the next player, typing in their name (in the game, Enter keeps the name and goes to the window's Done: each
  player added shows on stream at once); F2 in a row renames it. A row has a right-click menu (Shift+F10 too), before
  the game and in it (rosterMenu: its phone's lines while the room is up; 🗑 Remove player… in the game). While the
  buzzer room is up each row shows its phone and its 📱 Free seat, ↩ Let back and ⛔ Kick; with Teams, each team's people
  under it. Before the game the start scores are behind ± Start scores, by ＋ Add player (remembered on this computer;
  shown whenever one isn't 0). In the game, in 👥 Players with tokens (docs/HOST-UX-SPEC.md 4.4), the roster's tools (the
  name box, color, picture, order, phone, delete, ＋ Add player) fold behind the window's ✎ Edit players (`tools` false):
  a row is then its number, its name and what's under it (their score and tokens); renaming one from elsewhere asks for
  them first (`onedit`).
-->
<script lang="ts">
  import { isColorTaken, nextFreeColor, textOn } from '../lib/colors';
  import { tick, untrack } from 'svelte';
  import { RememberedFold } from '../lib/fold.svelte';
  import { intoSight } from '../lib/insight';
  import { DragOrder, rowKeys } from '../lib/dragorder.svelte';
  import { newId, wholePoints } from '../lib/model';
  import { toast } from '../lib/app.svelte';
  import { announce } from '../lib/announce';
  import { isMenuKey, keyMenu, showMenu, type MenuEntry } from '../lib/menustate.svelte';
  import { rosterMenu } from '../play/playermenu';
  import type { PhoneWord } from '../play/phonewords';
  import type { RowPhone, TeamRow } from '../play/host/rowphone';
  import type { RosterPhone } from '../play/playermenu';
  import InlineAsk from '../play/host/InlineAsk.svelte';
  import { isTextField } from '../lib/undokeys';
  import { commit, joinTyping } from '../lib/history.svelte';
  import Avatar from '../lib/rpg/Avatar.svelte';
  import ColorBox from '../lib/ColorBox.svelte';
  import MediaPicker from './slide/MediaPicker.svelte';
  import { mediaDrop, pickOwnFile } from '../lib/mediadrop';
  import type { Snippet } from 'svelte';

  interface P {
    id: string;
    name: string;
    color: string;
    startScore?: number;
    avatar?: string;
  }
  let {
    players = $bindable(),
    max = 8,
    showScores = false,
    inGame = false,
    onremove,
    avatars = false,
    quiet = false,
    record = (_label, fn) => fn(),
    rowMenu = false,
    onraise,
    teams = false,
    members,
    team,
    onkickall,
    onkickmember,
    onmove,
    phone,
    phoneActs,
    onfree,
    onletback,
    onkick,
    below,
    starts,
    startsNote,
    startsSet = false,
    tools = true,
    onedit,
  }: {
    players: P[];
    max?: number;
    showScores?: boolean;
    /** In a running game: row numbers are the scoring keys, so say that reordering changes them. */
    inGame?: boolean;
    /** Replaces the plain removal (e.g. to ask first and keep the player restorable mid-game). */
    onremove?: (id: string) => void;
    /** Offer a picture per player (RPG avatars, player sheets). */
    avatars?: boolean;
    /**
     * Viewers see this window (the pre-game screen in one window): a player's picture comes from this computer, never
     * the picker, which lists the game's pictures by name, and no toast names a file.
     */
    quiet?: boolean;
    /** Makes a change one named step (the editor's undo history). */
    record?: (label: string, fn: () => void) => void;
    /** Right-click a row for its menu (the pre-game screen). */
    rowMenu?: boolean;
    /** At the most players: raise ⚖ Rules › Most players by one (left out when it can't go higher). */
    onraise?: () => void;
    /** Phone buzzer teams are on: each row is a team (the words say "team"). */
    teams?: boolean;
    /** Teams: the people on a team (joined from their phones), shown under its row. */
    members?: (id: string) => string[];
    /**
     * Teams, while the buzzer room is up: each team's people and phones. Its row says how many are on it (or nobody
     * yet, 🔒 locked out, 📵 lost 0:40) with ⛔ Kick all (it asks first, right under the row), and under it each person
     * with Move to… and ⛔ (in place of the "On it:" line).
     */
    team?: (id: string) => TeamRow;
    /** Teams: ⛔ Kick all, once asked: everyone off the team, those phones kept off it for 2 minutes. */
    onkickall?: (id: string) => void;
    /** Teams: take one person (their phone) off their team. */
    onkickmember?: (seatId: string, member: string, name: string) => void;
    /** Teams: put one person on another team. */
    onmove?: (member: string, seatId: string, name: string) => void;
    /** While the buzzer room is up: each row's phone in words ("📱 in", "📵 lost 0:12"), where the name's chip was. */
    phone?: (id: string) => PhoneWord;
    /**
     * While the buzzer room is up (not with Teams): what each row's phone buttons can do, drawn right after its phone
     * word: 📱 Free seat (a phone holds the seat), ↩ Let back (kicked in the last 2 minutes, in Kick's place) and ⛔ Kick.
     */
    phoneActs?: (id: string) => RowPhone;
    /** 📱 Free seat (new phone): they tap their name on another phone. Blocks nobody. */
    onfree?: (id: string) => void;
    /** ↩ Let back: the phone kicked off the seat may take it again now. */
    onletback?: (id: string) => void;
    /** ⛔ Kick: the seat back from their phone, which can't take it for 2 minutes (at once: it doesn't ask). */
    onkick?: (id: string) => void;
    /** In the game, under each row (lined up with its name): their tokens and stats (a game that has some). */
    below?: Snippet<[string]>;
    /**
     * Before the game, in a game with stats of players' own: each player's own starting values, under their row while
     * the start scores show (the button says ± Starting values then).
     */
    starts?: Snippet<[string]>;
    /** Under the list while the starting values show: a line said once for every row (one window's 🔒 host-only stats). */
    startsNote?: Snippet;
    /** A player has a starting value of their own: they stay in sight, as a start score that isn't 0 does. */
    startsSet?: boolean;
    /**
     * The roster's tools show (the name box, color, picture, order, phone, delete, ＋ Add player). False in 👥 Players
     * with tokens until ✎ Edit players opens them: each row its number and name, then what's under it.
     */
    tools?: boolean;
    /** Their tools asked for while folded (✎ Rename…, F2): open them (the name box is typed in once they're there). */
    onedit?: () => void;
  } = $props();
  /** Why a row's phone buttons are greyed. */
  const DOWN = 'The buzzer room isn’t reachable right now';
  const LOCKED_OUT = 'Lock seats keeps new phones out: untick 🔒 Lock seats to let their phone in';
  /** Teams: the team whose ⛔ Kick all is asking first (right under its row), or null. */
  let askAll = $state<string | null>(null);
  /** ⛔ Kick all's question: how many phones it takes off, and for how long they're kept out. */
  const kickAllText = (name: string, n: number) =>
    `Take everyone off ${name}? ${n === 1 ? 'The phone on it can’t' : `The ${n} phones on it can’t`} join it again for 2 minutes.`;
  // (Everyone left the team meanwhile, or the room went: the question goes with them, never coming back by itself.)
  $effect(() => {
    if (!askAll) return;
    const t = team?.(askAll);
    if (!t || t.down || !t.people.length) askAll = null;
  });
  /** "Player" or "Team" (each row is a team when phone buzzer teams are on). */
  const noun = $derived(teams ? 'Team' : 'Player');
  const lower = $derived(noun.toLowerCase());
  let list = $state<HTMLElement>();
  /** The player whose avatar picker is open. */
  let picking = $state<string | null>(null);
  /** A player's picture to pick: the picker, or on stream (`quiet`) a file from this computer. */
  function pickPicture(p: P): void {
    if (quiet) void pickOwnFile({ kind: 'image', onpick: (id) => (p.avatar = id) });
    else picking = p.id;
  }

  /** The start score column (rare: a new host takes it for the live score), behind ± Start scores. */
  const scoreFold = new RememberedFold('jb.startScoresOpen');
  /** A start score that isn't 0 always shows (the fold opens by itself, and stays so). */
  const scoreSet = $derived(showScores && (players.some((p) => (p.startScore ?? 0) !== 0) || (!!starts && startsSet)));
  $effect(() => {
    const on = scoreSet;
    untrack(() => scoreFold.need(on));
  });
  const scoresShown = $derived(showScores && (scoreFold.open || scoreSet));

  function add(): P | undefined {
    if (players.length >= max) return;
    const color = nextFreeColor(players.map((p) => p.color));
    // The next number no one has yet (Player 3 deleted from 1–4: the new one isn't a second Player 4).
    let k = players.length + 1;
    while (players.some((x) => x.name.trim().toLowerCase() === `${noun} ${k}`.toLowerCase())) k++;
    const p: P = { id: newId(), name: `${noun} ${k}`, color };
    if (showScores) p.startScore = 0;
    players.push(p);
    return p;
  }

  /** Typing in a player's name (all of it selected). */
  async function editName(p: P): Promise<HTMLInputElement | undefined> {
    if (!tools) onedit?.();
    await tick();
    const box = list?.querySelector<HTMLInputElement>(`[data-place="player:${p.id}"] input.name`) ?? undefined;
    box?.select();
    return box;
  }

  /** ＋ Add player: the next player, typing in their name. */
  function addAndName(): void {
    // Before the game, the name typed so far is a step of its own in the editor's history, not part of this addition…
    if (!inGame) commit();
    const p = add();
    if (!p) return;
    void editName(p).then((box) => {
      // …and the name typed in the new player's box joins the addition ("Added player “Bo”").
      if (box && !inGame && document.activeElement === box) joinTyping(box);
    });
  }

  /**
   * Enter in a name: before the game, the next player, typing in their name (keyboard-first roster entry). In the game,
   * the name is kept and the keys go to the window's Done (a second Enter closes it): a player added there is on stream
   * at once.
   */
  function nameKey(e: KeyboardEvent): void {
    if (e.key !== 'Enter' || e.isComposing || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    if (inGame) {
      const box = e.currentTarget as HTMLInputElement;
      // (Its Done is marked: at the foot, or in the title row by ✕ in one window.)
      const done = box.closest('[role="dialog"]')?.querySelector<HTMLElement>('button[data-done]');
      if (done) done.focus();
      else box.blur();
      return;
    }
    if (players.length >= max) return void toast(`${max} ${lower}s at most`);
    addAndName();
  }

  // In a running game a player is removed (their points can be restored); otherwise the roster's entry is deleted.
  const removeWord = $derived(inGame ? 'Remove' : 'Delete');
  /** A running game keeps at least one player (its turns, parties and scoreboard need someone). */
  const lastOne = $derived(inGame && players.length <= 1);
  /**
   * Before the game (no undo history there): the player just deleted, for the note's Undo. A team's people (`n`) go back
   * to picking a team on their phones: its Undo brings back the team, not them.
   */
  let undone = $state<{ p: P; at: number; n: number } | null>(null);
  function remove(p: P): void {
    if (lastOne) return void toast(`The game needs at least one ${lower}: add another first`);
    const at = players.indexOf(p);
    if (onremove) onremove(p.id);
    else {
      const n = members?.(p.id).length ?? 0;
      players.splice(at, 1);
      undone = { p: $state.snapshot(p), at, n };
    }
    // The focus goes on to the next row's delete button (or ＋ Add player), not to the page. (A removal that asks
    // first has put it on the question.)
    void tick().then(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      const dels = list?.querySelectorAll<HTMLButtonElement>('button.del');
      (dels?.[Math.min(at, dels.length - 1)] ?? list?.querySelector<HTMLButtonElement>('button.add'))?.focus();
    });
  }
  // Brought back another way (Ctrl+Z): the note goes, so its Undo can't add them twice.
  $effect(() => {
    if (undone && players.some((x) => x.id === undone?.p.id)) undone = null;
  });
  function undoRemove(): void {
    if (!undone || players.length >= max || players.some((x) => x.id === undone?.p.id)) return void dismissUndo();
    const back = undone.p;
    players.splice(Math.min(undone.at, players.length), 0, back);
    undone = null;
    // The keys go to the name of the one brought back (not selected: a stray key mustn't replace it), not to the page.
    void tick().then(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      list?.querySelector<HTMLInputElement>(`[data-place="player:${back.id}"] input.name`)?.focus();
    });
  }
  /** The note's ✕: it goes, and the keys go on to ＋ Add player (not to the page). */
  function dismissUndo(): void {
    undone = null;
    void tick().then(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      list?.querySelector<HTMLButtonElement>('button.add')?.focus();
    });
  }

  /** The row's own box (its color, its start score), to open or type in from its menu. */
  const rowBox = <T extends HTMLElement>(p: P, sel: string) => list?.querySelector<T>(`[data-place="player:${p.id}"] ${sel}`) ?? undefined;

  /** Something in the row's tools: folded (✎ Edit players closed), they're asked for first. */
  function withTools(fn: () => void): void {
    if (tools) return fn();
    onedit?.();
    void tick().then(fn);
  }

  /** Its phone, for its menu while the room is up (a team's: ⛔ Kick all), or none. */
  function rowPhoneMenu(p: P): RosterPhone | undefined {
    if (team) {
      const t = team(p.id);
      return {
        down: t.down,
        on: t.people.length > 0,
        canFree: false,
        letBack: false,
        free: () => {},
        letIn: () => {},
        kick: () => {},
        kickAll: () => askKick(p.id, true),
      };
    }
    if (!phoneActs) return undefined;
    const a = phoneActs(p.id);
    return {
      ...a,
      free: () => onfree?.(p.id),
      letIn: () => onletback?.(p.id),
      kick: () => askKick(p.id, false),
    };
  }

  /** A row's menu: color, picture, start score (before the game), rename, move, its phone, delete (or remove, in the game). */
  function items(p: P, i: number): MenuEntry[] {
    return rosterMenu(p.name || `${noun} ${i + 1}`, i, players.length, teams ? 'team' : 'player', {
      rename: () => void editName(p),
      // (Its color box opens the app's color picker on a click: folded, once the tools are back.)
      color: () => withTools(() => rowBox<HTMLInputElement>(p, 'input[type="color"]')?.click()),
      picture: avatars ? () => withTools(() => pickPicture(p)) : undefined,
      startScore: showScores
        ? () => {
            // (The column opens first, when it's folded away.)
            scoreFold.set(true);
            void tick().then(() => {
              const box = rowBox<HTMLInputElement>(p, 'input.score');
              box?.focus();
              box?.select();
            });
          }
        : undefined,
      move: (d) => move(i, d),
      remove: () => remove(p),
      phone: rowPhoneMenu(p),
      removeLabel: inGame ? 'remove' : 'delete',
    });
  }

  /**
   * ⛔ Kick from phone… (or a team's ⛔ Kick all…) from a row's menu: it asks right under the row (before the game there's
   * no panel strip, and in the game this list covers it), Keep them with the keys.
   */
  let askKickOne = $state<string | null>(null);
  function askKick(id: string, all: boolean): void {
    if (all) {
      askKickOne = null;
      askAll = id;
    } else {
      askAll = null;
      askKickOne = id;
    }
  }
  // (Their phone left meanwhile, or the room went: the question goes, never coming back by itself.)
  $effect(() => {
    if (!askKickOne) return;
    const a = phoneActs?.(askKickOne);
    if (!a || a.down || !a.on) askKickOne = null;
  });

  /**
   * A row's right-click menu (not in its name box, which keeps the browser's own, nor on what's under the row: a token
   * chip's or the score's own menu, a team's people, a question asked there).
   */
  function menu(e: MouseEvent, p: P, i: number): void {
    if (!rowMenu || e.defaultPrevented || isTextField(e.target)) return;
    if (e.target instanceof Element && e.target.closest('.below')) return;
    showMenu(e, items(p, i));
  }

  /** In a row: F2 renames it; with its menu, Shift+F10 (or the menu key) opens it, in its name box too. */
  function rowKey(e: KeyboardEvent, p: P, i: number): void {
    if (e.defaultPrevented) return;
    if (rowMenu && isMenuKey(e)) return void keyMenu(e, items(p, i), e.target instanceof HTMLElement ? e.target : undefined);
    if (e.key !== 'F2' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    void editName(p);
  }

  /** ✎ Rename… from elsewhere (a player's menu): their name, ready to type over, their row in sight and flashing. */
  export function rename(id: string): void {
    const p = players.find((x) => x.id === id);
    // (The name box focused first, then the row brought into sight and held: never under 👥 Players' sticky head.)
    if (p) void editName(p).then(() => flashRow(id));
    else flashRow(id);
  }

  /** A name in the room's needs-attention line (▶ Play): their row in sight, flashing, the keys on their name. */
  export function focusRow(id: string): void {
    flashRow(id);
    void tick().then(() => list?.querySelector<HTMLInputElement>(`[data-place="player:${CSS.escape(id)}"] input.name`)?.focus({ preventScroll: true }));
  }

  /** The row asked for from elsewhere (I, a name in the room's needs-attention line): in sight, flashing a moment. */
  let flashing = $state<string | null>(null);
  let flashTimer: ReturnType<typeof setTimeout> | undefined;
  // (Held in sight while 👥 Players settles: it gets its place in the host panel a frame after it opens.)
  let stopSight: (() => void) | undefined;
  $effect(() => () => stopSight?.());
  export function flashRow(id: string): void {
    flashing = null;
    clearTimeout(flashTimer);
    stopSight?.();
    void tick().then(() => {
      flashing = id;
      const row = list?.querySelector<HTMLElement>(`[data-place="player:${CSS.escape(id)}"]`);
      if (row) stopSight = intoSight(row, 1200);
      flashTimer = setTimeout(() => (flashing = null), 1200);
    });
  }

  function setColor(p: P, color: string, input: HTMLInputElement): void {
    const others = players.filter((o) => o.id !== p.id).map((o) => o.color);
    if (isColorTaken(color, others)) {
      toast(`Another ${lower} already has that color`);
      input.value = p.color;
      return;
    }
    p.color = color;
  }

  /** Move a player `d` places up (−) or down the list (the others close up). */
  function move(i: number, d: number): void {
    const j = i + d;
    if (!d || j < 0 || j >= players.length) return;
    const p = players[i];
    record(`Moved ${lower} “${p.name}” ${d < 0 ? 'up' : 'down'}`, () => {
      players.splice(i, 1);
      players.splice(j, 0, p);
    });
    announce(`${p.name || `${noun} ${i + 1}`} moved to ${j + 1} of ${players.length}`);
  }

  /** ▲▼: moving a row drops the focus, so it goes back to the moved row's same arrow (the other one at an end). */
  function nudge(i: number, d: -1 | 1): void {
    const id = players[i].id;
    move(i, d);
    void tick().then(() => {
      const row = list?.querySelector(`[data-place="player:${id}"]`);
      const same = row?.querySelector<HTMLButtonElement>(d < 0 ? 'button.up' : 'button.down');
      (same && !same.disabled ? same : row?.querySelector<HTMLButtonElement>(d < 0 ? 'button.down' : 'button.up'))?.focus();
    });
  }

  const rows = new DragOrder();

  /** Names more than one player has (ignoring case and spaces at the ends), as the first of them writes it. */
  const sameNames = $derived.by(() => {
    const seen = new Map<string, { name: string; n: number }>();
    for (const p of players) {
      const key = p.name.trim().toLocaleLowerCase();
      if (!key) continue;
      const s = seen.get(key);
      if (s) s.n++;
      else seen.set(key, { name: p.name.trim(), n: 1 });
    }
    return [...seen.values()].filter((s) => s.n > 1).map((s) => s.name);
  });
</script>

<div class="players" bind:this={list}>
  {#if scoresShown && players.length}
    <!-- Column headings: a row like the others with only its headings showing, so they line up (and wrap) the same. -->
    <div class="cols" aria-hidden="true" inert>
      <span class="grip">⋮⋮</span>
      <span class="num"></span>
      <ColorBox tabindex={-1} />
      {#if avatars}<span class="av-btn"><Avatar player={players[0]} size={30} /></span>{/if}
      <span class="name"></span>
      {#if phone}<span class="phone-group"
          ><span class="chip"></span>{#if phoneActs}<span class="acts"></span>{/if}</span
        >{:else}<span class="chip"></span>{/if}
      <span class="score">Start score (tonight)</span>
      <span class="moves"><span class="btn">▲</span><span class="btn">▼</span><span class="btn">🗑</span></span>
    </div>
  {/if}
  <div class="rows" role="list" aria-label="{noun}s">
    {#each players as p, i (p.id)}
      {@const line = rows.lineAt(p.id)}
      <!-- (Its keys come from the boxes and buttons in it: F2, Shift+F10, Alt+↑/↓.) -->
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <div
        class="player"
        data-place="player:{p.id}"
        class:drop-before={line === 'before'}
        class:drop-after={line === 'after'}
        class:dragging={rows.dragging === p.id}
        class:flash={flashing === p.id}
        style:--c={p.color}
        role="listitem"
        ondragover={(e) => rows.over(e, p.id)}
        ondrop={(e) => {
          const m = rows.drop(
            e,
            players.map((x) => x.id),
          );
          if (m) move(m.from, m.to - m.from);
        }}
        oncontextmenu={(e) => menu(e, p, i)}
        onkeydown={(e) => rowKey(e, p, i)}
        use:rowKeys={{ move: (d) => move(i, d) }}
      >
        {#if tools}
          <!-- Only the grip drags (dragging over a name box selects its text). -->
          <span
            class="grip"
            draggable="true"
            ondragstart={(e) => rows.start(e, p.id, (e.currentTarget as HTMLElement).parentElement)}
            ondragend={() => rows.end()}
            aria-hidden="true"
            title="Drag to reorder (or Alt+↑/↓){inGame ? ' (the number keys follow the order)' : ''}">⋮⋮</span
          >
        {/if}
        <span class="num muted">{i + 1}</span>
        {#if !tools}
          <!-- (Folded: their name alone, in their color; ✎ Edit players brings back the box and the rest.) -->
          <span class="chip named" dir="auto" style:background={p.color} style:color={textOn(p.color)} data-roster-name={p.id}
            >{p.name || `${noun} ${i + 1}`}</span
          >
        {:else}
          <ColorBox value={p.color} onchange={(e) => setColor(p, e.currentTarget.value, e.currentTarget)} aria-label="Color for {p.name}" />
          {#if avatars}
            <div class="pop">
              <button
                class="ghost av-btn"
                onclick={() => pickPicture(p)}
                use:mediaDrop={{ kind: 'image', onpick: (id) => (p.avatar = id), quiet }}
                aria-label="Picture for {p.name}"
                title="Avatar picture (RPG rounds, player sheets): click, or drop a picture here"
              >
                <Avatar player={p} size={30} />
              </button>
              <!-- (On the picture's corner: the row keeps its shape with or without one.) -->
              {#if p.avatar}<button
                  class="tiny unpic"
                  onclick={() => (p.avatar = undefined)}
                  aria-label="Clear {p.name}'s picture"
                  title="Clear the picture: the colored disc shows instead (it stays in 🖼️ Media)">⌫</button
                >{/if}
              {#if picking === p.id && !quiet}
                <MediaPicker kind="image" onpick={(id) => ((p.avatar = id), (picking = null))} onclose={() => (picking = null)} />
              {/if}
            </div>
          {/if}
          <!-- (A name left blank plays as "Player N": the placeholder says so.) -->
          <input
            class="name"
            dir="auto"
            bind:value={p.name}
            placeholder="{noun} {i + 1}"
            aria-label="{noun} {i + 1} name"
            style:border-color={p.color}
            onkeydown={nameKey}
          />
          {#if phone}
            <!-- Their phone, in the chip's place: its words, then what can be done to it (one group, never split by a wrap). -->
            {@const w = phone(p.id)}
            <span class="phone-group" data-phone-group={p.id}>
              <span
                class="chip phone {w.tone}"
                title={w.title}
                data-phone-word={p.id}
                data-phone-offline={w.tone === 'warn' && phoneActs?.(p.id).away ? p.id : undefined}>{w.text}</span
              >
              {#if phoneActs}
                {@const a = phoneActs(p.id)}
                {@const who = p.name || `${noun} ${i + 1}`}
                <span class="acts">
                  {#if a.on && a.canFree && onfree}
                    <!-- The harmless one first, solid while their phone is lost (they're likely on a new one). -->
                    <button
                      class="small free"
                      class:ghost={!a.away}
                      onclick={() => onfree(p.id)}
                      disabled={a.down}
                      aria-label="Free seat: {who}’s (moved phone)"
                      title={a.down ? DOWN : "They're on a new phone or browser: free the seat so they can tap their name there. Blocks nobody."}
                      >📱<span class="word">{' '}Free seat</span><span class="why">{' '}(new phone)</span></button
                    >
                  {/if}
                  {#if a.letBack && onletback}
                    <!-- Kicked a moment ago (by mistake, the wrong row): that phone can be let back before its 2 minutes are up. -->
                    <button
                      class="small ghost letback"
                      onclick={() => onletback(p.id)}
                      disabled={a.down}
                      aria-label="Let back: {who}’s phone"
                      title={a.down ? DOWN : 'Let the phone you kicked take this seat again now'}>↩<span class="word">{' '}Let back</span></button
                    >
                  {:else if a.on && onkick}
                    <button
                      class="ghost small kick danger"
                      onclick={() => onkick(p.id)}
                      disabled={a.down}
                      aria-label="Kick {who}: take their seat back from their phone"
                      title={a.down
                        ? DOWN
                        : `Kick: take the seat back. That phone, and any on the same Wi-Fi, can't take it again for 2 minutes (they can pick another free name). ${who} stays in the game: 🗑 Remove takes them out.`}
                      >⛔<span class="word">{' '}Kick</span></button
                    >
                  {/if}
                </span>
              {/if}
            </span>
          {:else if team}
            <!-- Teams: how many are on it, in the chip's place, then ⛔ Kick all (it asks first). -->
            {@const t = team(p.id)}
            {@const n = t.people.length}
            <span class="phone-group" data-phone-group={p.id}>
              {#if !t.down && !n && t.locked}
                <span class="chip phone" title={LOCKED_OUT}>🔒 locked out</span>
              {:else}
                <span class="chip phone" class:good={!t.down && n > 0} title={t.down ? DOWN : undefined}
                  >{t.down ? '📱 out of reach' : n ? `${n} on it` : 'nobody yet'}</span
                >
              {/if}
              {#if t.lost}<span class="lost small" data-phone-offline={p.id}>{t.lost}</span>{/if}
              {#if n && onkickall}
                <!-- (Its words set it apart from each person's ⛔ right under it.) -->
                <button
                  class="ghost small danger kickall"
                  onclick={() => (askAll = p.id)}
                  disabled={t.down}
                  aria-label="Take everyone off {p.name}"
                  aria-expanded={askAll === p.id}
                  title={t.down ? DOWN : "Take everyone off this team: those phones can't join it again for 2 minutes (it asks first)"}>⛔ Kick all</button
                >
              {/if}
            </span>
          {:else}
            <span class="chip" dir="auto" style:background={p.color} style:color={textOn(p.color)}>{p.name || '—'}</span>
          {/if}
          {#if scoresShown}
            <!-- (Whole points, within what reads on screen: made so once it's typed, not while the box is cleared to retype.) -->
            <input
              class="score"
              type="number"
              step="1"
              bind:value={p.startScore}
              onchange={() => (p.startScore = wholePoints(p.startScore) ?? 0)}
              aria-label="{p.name || `${noun} ${i + 1}`}'s start score"
            />
          {/if}
          <!-- ▲ ▼ 🗑 together: a narrow row wraps them as one, never splits them. -->
          <span class="moves">
            <button class="ghost tiny up" onclick={() => nudge(i, -1)} disabled={i === 0} aria-label="Move {p.name || `${lower} ${i + 1}`} up">▲</button>
            <button
              class="ghost tiny down"
              onclick={() => nudge(i, 1)}
              disabled={i === players.length - 1}
              aria-label="Move {p.name || `${lower} ${i + 1}`} down">▼</button
            >
            <button
              class="ghost tiny del danger"
              onclick={() => remove(p)}
              disabled={lastOne}
              aria-label="{removeWord} {p.name}"
              title={lastOne ? `The game needs at least one ${lower}: add another first` : `${removeWord} ${p.name} (Undo brings it back)`}>🗑</button
            >
          </span>
        {/if}
        {#if askKickOne === p.id}
          {@const who = p.name || `${noun} ${i + 1}`}
          <!-- (Asked right here, as ⛔ Kick all is: Keep them has the keys.) -->
          <div class="below askrow">
            <InlineAsk
              text="Kick {who} from their phone? That phone (and any on the same Wi-Fi) can’t take {who}’s seat for 2 minutes."
              cancel="Keep them"
              ok="⛔ Kick"
              danger
              onok={() => {
                askKickOne = null;
                onkick?.(p.id);
              }}
              oncancel={() => (askKickOne = null)}
            />
          </div>
        {/if}
        {#if team}
          {@const t = team(p.id)}
          {#if askAll === p.id && t.people.length}
            <!-- (Asked right here, not in the panel's strip: before the game there's none, and in the game this list is
                 over it. Keep them has the keys, so Enter or Esc never takes a whole team off by accident.) -->
            <div class="below askrow">
              <InlineAsk
                text={kickAllText(p.name, t.people.length)}
                cancel="Keep them"
                ok="⛔ Kick all"
                danger
                onok={() => {
                  askAll = null;
                  onkickall?.(p.id);
                }}
                oncancel={() => (askAll = null)}
              />
            </div>
          {/if}
          {#if t.people.length}
            <!-- Each person on it, by the name they joined with, lined up with the team's name. -->
            <ul class="below people" aria-label="On {p.name}">
              {#each t.people as m (m.member)}
                <li class="person" data-member={m.member}>
                  <span class="who" dir="auto">{m.name}</span>
                  {#if t.down}<span class="muted">📱 out of reach</span>{:else if m.connected}<span class="good">📱 in</span>{:else}<span
                      class="lost"
                      title="Their phone dropped out: it comes back by itself">📵 lost</span
                    >{/if}
                  {#if onmove && players.length > 1}
                    <select
                      class="small move"
                      aria-label="Move {m.name} to another team"
                      value=""
                      disabled={t.down}
                      onchange={(e) => {
                        const to = e.currentTarget.value;
                        e.currentTarget.value = '';
                        if (to) onmove(m.member, to, m.name);
                      }}
                    >
                      <option value="">Move to…</option>
                      {#each players.filter((x) => x.id !== p.id) as o (o.id)}
                        <option value={o.id}>{o.name}</option>
                      {/each}
                    </select>
                  {/if}
                  {#if onkickmember}
                    <button
                      class="ghost small"
                      onclick={() => onkickmember(p.id, m.member, m.name)}
                      disabled={t.down}
                      aria-label="Take {m.name} off {p.name}"
                      title={t.down ? DOWN : "Take them off the team: that phone can't join it again for 2 minutes"}>⛔</button
                    >
                  {/if}
                </li>
              {/each}
            </ul>
          {:else if !t.down && !t.locked}
            <span class="on-team muted small">Nobody on it yet</span>
          {/if}
        {:else if members}
          {@const on = members(p.id)}
          <span class="on-team muted small" dir="auto">{on.length ? `On it: ${on.join(', ')}` : 'Nobody on it yet'}</span>
        {/if}
        {#if below}<div class="below">{@render below(p.id)}</div>{/if}
        {#if starts && scoresShown}<div class="below starts" data-starts={p.id}>{@render starts(p.id)}</div>{/if}
      </div>
    {/each}
  </div>
  {#if starts && startsNote && scoresShown}{@render startsNote()}{/if}
  {#if tools}
    <div class="row">
      <button class="add" onclick={addAndName} disabled={players.length >= max}>＋ Add {lower}</button>
      {#if showScores}
        <!-- (Folded away while every start score is 0; one that isn't keeps them in sight.) -->
        <button
          class="small ghost"
          aria-pressed={scoresShown}
          disabled={scoreSet}
          onclick={() => scoreFold.set(!scoreFold.open)}
          title={scoreSet
            ? starts
              ? 'A start score isn’t 0, or a starting value is set, so they stay in sight'
              : 'A start score isn’t 0, so they stay in sight'
            : starts
              ? `Points a ${lower} has before the first clue (0 unless you set one), and where they start each stat (its Start unless you set one). Start scores are for tonight only; each ${lower}’s own starting tokens and stats are kept with the game`
              : `Points a ${lower} has before the first clue (0 unless you set one), for tonight only: not kept with the game`}
          data-start-scores>{starts ? '± Starting values' : '± Start scores'}</button
        >
      {/if}
      <span class="muted">
        {players.length}/{max}
        <!-- (The keys' range as ⚖ Rules › Most players says it: 1 to the most, 1–9 for the first 9 past nine.) -->
        {lower}s · each color must be unique{inGame ? ` · reordering changes the number keys (${max > 9 ? '1–9, the first 9 only' : `1–${max}`})` : ''}
      </span>
      {#if players.length >= max && onraise}
        <button class="small" onclick={onraise} title="⚖ Rules › Most {lower}s">Raise Most {lower}s to {max + 1}</button>
      {/if}
    </div>
  {/if}
  {#if sameNames.length}
    <!-- Allowed (it's their name), but the scoreboard and the log can't tell them apart. -->
    <p class="warn small same" role="status">
      ⚠ {noun}s share a name ({sameNames.map((n) => `“${n}”`).join(', ')}): viewers can't tell them apart on the scores.{teams ? '' : ' Add an initial?'}
    </p>
  {/if}
  {#if undone}
    <div class="undo-note" role="status">
      <span>Deleted <b>{undone.p.name}</b>{undone.n ? `: its ${undone.n === 1 ? '1 person picks' : `${undone.n} people pick`} a team again` : ''}</span>
      <button class="small" onclick={undoRemove} disabled={players.length >= max}>↶ Undo</button>
      <button class="small ghost" onclick={dismissUndo} aria-label="Dismiss">✕</button>
    </div>
  {/if}
</div>

<style>
  .same {
    margin: 0;
    color: var(--warn);
    font-size: 12px;
  }
  .undo-note {
    display: flex;
    gap: 8px;
    align-items: center;
    align-self: flex-start;
    padding: 4px 6px 4px 12px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--panel-2);
  }
  .players {
    /* (A row's phone buttons read their room from the list's width: see the queries below.) */
    container-type: inline-size;
  }
  .players,
  .rows {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .player,
  .cols {
    position: relative;
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
  }
  /* (Brought into sight clear of 👥 Players' fade at its foot: lib/insight.ts.) */
  .player {
    scroll-margin-block: 4px 28px;
  }
  /* Teams: who joined, under the team's row (lined up with its name). */
  .on-team {
    flex-basis: 100%;
    padding-left: 30px;
    margin-top: -4px;
  }
  /* Teams: each person on it, under the team's row. */
  .people {
    list-style: none;
    margin: -4px 0 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .person {
    display: flex;
    gap: 8px;
    align-items: center;
    min-height: 24px;
    font-size: 13px;
  }
  .person .who {
    min-width: 5em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .person .move {
    max-width: 9em;
  }
  .person .good,
  .chip.phone.good {
    color: var(--good);
  }
  .lost {
    color: var(--warn);
    white-space: nowrap;
  }
  .below {
    flex-basis: 100%;
    padding-left: 30px;
    box-sizing: border-box;
  }
  /* Their own starting values: in a row that wraps, under the name. */
  .below.starts {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    align-items: center;
  }
  .player.dragging {
    opacity: 0.5;
  }
  /* Asked for from elsewhere (✎ Rename…, I, a name in the room's line): it flashes a moment. */
  .player.flash {
    animation: rowflash 0.6s ease-in-out 2;
    border-radius: 6px;
  }
  @keyframes rowflash {
    50% {
      box-shadow: 0 0 0 3px var(--c);
    }
  }
  /* Where a dragged row goes. */
  .player.drop-before::before,
  .player.drop-after::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    height: 2px;
    background: var(--accent);
  }
  .player.drop-before::before {
    top: -5px;
  }
  .player.drop-after::after {
    bottom: -5px;
  }
  /* (One width whatever the font draws ⋮⋮ with: 4px in Segoe UI, 20px in DejaVu Sans, so a row fits the same.) */
  .grip {
    flex: none;
    width: 14px;
    white-space: nowrap;
    cursor: grab;
    color: var(--muted);
    font-size: 12px;
    letter-spacing: -2px;
  }
  .num {
    width: 16px;
    text-align: right;
  }
  /* Narrower when the row is short of room (the pre-game screen's column, a phone word and its buttons' room in the
     row at 1280px), so ▲ ▼ 🗑 stay on the row's line with about 25px to spare; up to 200px when there's room. */
  .name {
    flex: 1 1 80px;
    min-width: 80px;
    max-width: 200px;
    border-left-width: 6px;
  }
  /* The same width on every row (a long name ends in "…"), so the rows line up and wrap at the same place. */
  .chip {
    box-sizing: border-box;
    flex: none;
    width: 110px;
    padding: 3px 10px;
    border-radius: 999px;
    font-weight: 700;
    font-size: 12px;
    text-align: center;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* A row's phone, in words, while the buzzer room is up. */
  .chip.phone {
    padding-inline: 6px;
    border: 1px solid var(--border);
    font-weight: 400;
    color: var(--muted);
  }
  .chip.phone.good {
    color: var(--good);
  }
  .chip.phone.warn {
    color: var(--warn);
  }
  /* A row's phone, its words and its buttons: one group that wraps as one (like ▲ ▼ 🗑), never split. Its buttons keep
     one room on every row, so the start scores still line up. */
  .phone-group {
    display: inline-flex;
    flex: none;
    gap: 8px;
    align-items: center;
  }
  .acts {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    min-width: 13.5em;
    font-size: 12px;
  }
  .acts .kick,
  .acts .letback {
    margin-left: 6px;
  }
  .cols .acts {
    height: 0;
  }
  /* A narrow list (a phone hosting): 📱 Free seat without its "(new phone)"; narrower still, 📱, ↩ and ⛔ only, their
     words in their names and tooltips. */
  @container (max-width: 380px) {
    .acts .why {
      display: none;
    }
    .acts {
      min-width: 9em;
    }
  }
  @container (max-width: 320px) {
    .acts .word {
      display: none;
    }
    .acts {
      min-width: 0;
    }
  }
  .unpic {
    position: absolute;
    top: -6px;
    right: -8px;
    min-width: 0;
    padding: 0 4px;
    border-radius: 999px;
    line-height: 1.3;
  }
  .moves {
    display: flex;
    gap: 8px;
    flex: none;
  }
  /* 🗑 a little apart from ▲ ▼, as at the end of every list's row (the headings row keeps the same room). */
  .moves .del,
  .moves .btn:last-child {
    margin-left: 6px;
  }
  .score {
    /* Room for 7 digits and the spinner (12400 reads whole). */
    width: calc(8ch + 24px);
    flex: none;
  }
  /* The headings row: only its headings show (the rest keeps their room). */
  .cols {
    margin-bottom: -4px;
  }
  .cols > :global(:not(.score)) {
    visibility: hidden;
  }
  /* (The color box is ColorBox's.) */
  .cols :global(input) {
    height: 0;
    padding-block: 0;
    border-block-width: 0;
  }
  .cols .name {
    border: 1px solid transparent;
    border-left-width: 6px;
  }
  .cols .av-btn,
  .cols .chip,
  .cols .btn {
    height: 0;
    padding-block: 0;
    overflow: hidden;
  }
  /* As wide as the row's ▲ ▼ 🗑 (button.tiny). */
  .cols .btn {
    display: inline-block;
    min-width: 22px;
    padding-inline: 5px;
    border: 1px solid transparent;
    font-size: 12px;
  }
  .cols .av-btn {
    display: inline-block;
    border: 1px solid transparent;
  }
  .cols .score {
    color: var(--muted);
    font-size: 12px;
    padding-left: 2px;
  }
  .pop {
    position: relative;
  }
  .av-btn {
    padding: 0;
    border-radius: 50%;
    line-height: 0;
  }
  /* On ▶ Play's page before the game, on a touch screen: ▲ ▼ 🗑 are 32px squares to tap (Play.svelte), 🗑 further apart
     from ▼ so a tap meant for one doesn't land on the other. The headings row keeps their room. */
  @media (hover: none) {
    :global(.pregame) .moves .del,
    :global(.pregame) .moves .btn:last-child {
      margin-left: 16px;
    }
    :global(.pregame) .cols .btn {
      min-width: 32px;
    }
  }
</style>
