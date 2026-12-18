<!--
  Move by: what a board-game round moves by, the one picker the editor and the host share (SEVEN-CHANGES-SPEC §1.4).
  A native select of the game's dice, the standard dice, ✎ Type your own dice…, one space a turn and the game's wheels
  (and, in the editor, ＋ Add dice… and ＋ Add wheel…), with a small box of its own for typed dice. It never writes the
  round: it hands a whole new mover to `onpick`, only when it differs from `mover`. Typed dice are checked first, so
  half-typed text ("2d") is never the round's dice.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { MOVER_ADD_DICE, MOVER_ADD_WHEEL, MOVER_OWN, MOVER_TYPE, moverPick, moverTyped, moverValue } from './boardgame';
  import type { Game, Mover } from './model';
  import { DICE_HOW, diceNotation, parseDice, QUICK_DICE, STD_DICE } from './tools';

  let {
    game,
    mover,
    onpick,
    onadd,
    small = false,
    disabled,
    title,
  }: {
    game: Pick<Game, 'dice' | 'wheels'>;
    mover: Mover;
    onpick: (m: Mover) => void;
    /** The editor's ＋ Add dice… and ＋ Add wheel… (without it they aren't listed). */
    onadd?: (kind: 'wheel' | 'dice') => void;
    /** The host's row. */
    small?: boolean;
    /** Why it can't be changed now: the select is disabled, and this is its tooltip. */
    disabled?: string;
    title?: string;
  } = $props();

  const value = $derived(moverValue(game, mover));
  /** The one line only the round's mover now shows: a deleted wheel or dice, or typed dice. */
  const own = $derived.by((): string | null => {
    const m = mover;
    if (m.kind === 'wheel') return game.wheels.some((w) => w.id === m.wheel) ? null : '⚠ Deleted wheel — pick another';
    if (m.kind !== 'dice') return null;
    if (m.diceId) return game.dice.some((d) => d.id === m.diceId) ? null : '⚠ Deleted dice — pick another';
    if (value !== MOVER_OWN) return null;
    const d = parseDice(m.dice);
    return d ? `🎲 ${diceNotation(d)}` : `⚠ “${m.dice.trim()}”: rolls a d6`;
  });

  let typing = $state(false);
  let text = $state('');
  let refused = $state(false);
  let box = $state<HTMLInputElement>();

  // (Disabled, a roll going: the typing box closes.)
  $effect(() => {
    if (disabled) typing = false;
  });

  function pick(m: Mover): void {
    if (JSON.stringify(m) !== JSON.stringify(mover)) onpick(m);
  }

  async function openTyping(): Promise<void> {
    text = value === MOVER_OWN && mover.kind === 'dice' ? mover.dice.trim() : '';
    refused = false;
    typing = true;
    await tick();
    box?.focus();
    box?.select();
  }

  function useTyped(): void {
    const m = moverTyped(game, text);
    if (!m) {
      refused = true;
      box?.focus();
      return;
    }
    typing = false;
    refused = false;
    pick(m);
  }

  function onchange(e: Event & { currentTarget: HTMLSelectElement }): void {
    const sel = e.currentTarget;
    const v = sel.value;
    // (It follows the round, not the click: a pick refused or still to come mustn't leave it saying what the round
    // isn't. And unfocused, so the host's keys are the show's again.)
    sel.value = value;
    sel.blur();
    if (v === MOVER_TYPE) void openTyping();
    else if (v === MOVER_ADD_DICE || v === MOVER_ADD_WHEEL) onadd?.(v === MOVER_ADD_DICE ? 'dice' : 'wheel');
    else {
      const m = moverPick(game, v);
      if (m) pick(m);
    }
  }

  /** The select's list is open now (an engine that can't say: taken as open, so the select keeps the keys). */
  function listOpen(sel: HTMLSelectElement): boolean {
    try {
      return sel.matches(':open');
    } catch {
      return true;
    }
  }

  function keys(e: KeyboardEvent): void {
    // (Neither is the show's: Enter here isn't Next, Esc doesn't put the stage away.)
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      useTyped();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      typing = false;
    }
  }
</script>

<label class={small ? 'small mb' : 'field'}
  >Move by
  <select
    class:small
    aria-label="Move by"
    {value}
    disabled={!!disabled}
    title={disabled ?? title}
    {onchange}
    onkeydown={(e) => {
      // (The host's row: Esc on it, its list closed, hands the keys back to the show, as a pick does.)
      if (small && e.key === 'Escape') e.currentTarget.blur();
    }}
    onclick={(e) => {
      // (The host's row: its list closed by picking the option it already shows, by Enter or a click, no change to
      // blur it: the keys go back to the show all the same. A change came first and blurred it already.)
      if (small && !listOpen(e.currentTarget)) e.currentTarget.blur();
    }}
    onkeyup={(e) => {
      // (Esc in the open list reaches the page only as its key going up: the list closed, the keys go back too.)
      if (small && e.key === 'Escape' && !listOpen(e.currentTarget)) e.currentTarget.blur();
    }}
  >
    {#if own}<option {value}>{own}</option>{/if}
    {#if game.dice.length}
      <optgroup label="This game's dice">
        {#each game.dice as d (d.id)}<option value={`id:${d.id}`}>🎲 {d.name}</option>{/each}
      </optgroup>
    {/if}
    <optgroup label="Standard dice">
      {#each QUICK_DICE as q (q.label)}<option value={STD_DICE + q.label}>🎲 {q.label}</option>{/each}
    </optgroup>
    <option value={MOVER_TYPE}>✎ Type your own dice…</option>
    <option value="step">👣 One space a turn (pick the way)</option>
    {#if game.wheels.length}
      <optgroup label="Wheels">
        {#each game.wheels as w (w.id)}<option value={w.id}>🎡 {w.name}</option>{/each}
      </optgroup>
    {/if}
    {#if onadd}
      <option value={MOVER_ADD_DICE}>＋ Add dice…</option>
      <option value={MOVER_ADD_WHEEL}>＋ Add wheel…</option>
    {/if}
  </select>
</label>
{#if typing}
  <span class="mb-type">
    <input
      bind:this={box}
      bind:value={text}
      class:small
      aria-label="Your own dice"
      placeholder="2d6, d20, 3d4"
      title="How many dice and how many sides, like 2d6 or d20 (up to 20 dice of 2 to 1000 sides), or the name of this game's saved dice"
      oninput={() => (refused = false)}
      onkeydown={keys}
    />
    <button class:small onclick={useTyped}>Use these dice</button>
    <button class="ghost" class:small onclick={() => (typing = false)}>Cancel</button>
    {#if refused}<span class="warn small" role="status">{DICE_HOW}</span>{/if}
  </span>
{/if}

<style>
  .mb {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  select {
    max-width: 100%;
  }
  select.small {
    max-width: 14em;
  }
  .mb-type {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .mb-type input {
    width: 9em;
  }
</style>
