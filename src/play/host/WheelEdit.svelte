<!-- The host's edit box for the wheel on screen: switch slices off, change their chances, add or rename slices.
     Edits change this run of the wheel only; 💾 Keep as a new wheel… / 💾 Keep, replacing “…”… keep them in the game (each asks in the panel's way:
     Cancel first, the answer last). -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { app, toast } from '../../lib/app.svelte';
  import { step } from '../../lib/history.svelte';
  import ColorBox from '../../lib/ColorBox.svelte';
  import { newId, type Game, type Session, type WheelPreset } from '../../lib/model';
  import { editWheel, resetWheelEdits, wheelPool, type WheelLike } from '../../lib/overlay';
  import { newSegment, onSlices, type PoolSlice } from '../../lib/tools';
  import InlineAsk from './InlineAsk.svelte';

  /** The main wheel on screen, or one spun together with it. */
  let { o, game, session, disabled }: { o: WheelLike; game: Game; session: Session; disabled: boolean } = $props();

  let rows = $state<PoolSlice[]>(untrack(() => wheelPool(o, session, game)));
  const preset = $derived(o.wheelId ? game.wheels.find((w) => w.id === o.wheelId) : undefined);
  /** A "land once" wheel's slices that have landed: listed, but out of the spin until they're restored. */
  const used = $derived(new Set(preset?.removeAfterLanding ? (session.removedSegments?.[preset.id] ?? []) : []));
  /** Switched on: what Overwrite saves (the landed ones too). */
  const on = $derived(onSlices(rows));
  /** What the next spin can land on (every slice once all have landed: the wheel waits for Restore). */
  const spinning = $derived(on.some((s) => !used.has(s.id)) ? on.filter((s) => !used.has(s.id)) : on);
  const total = $derived(spinning.reduce((a, s) => a + s.weight, 0));
  const chance = (s: PoolSlice) => (s.off || s.weight <= 0 || !total ? '—' : `${Math.round((s.weight / total) * 1000) / 10}%`);

  /** Put the edits on the wheel (this run only). */
  function apply(): void {
    if (!on.length) return toast('Keep at least one slice on the wheel');
    editWheel(o, rows, session, game);
  }

  function reset(): void {
    resetWheelEdits(o, session, game);
    rows = wheelPool(o, session, game);
  }

  // 💾 Keep as a new wheel… and 💾 Keep, replacing “…”… ask inline (a browser dialog would show on stream).
  /** The name "💾 Keep as a new wheel…" starts with (null: not asking). */
  let saveName = $state<string | null>(null);
  let askOverwrite = $state(false);

  /**
   * A saved wheel goes into the game being played and, when it's the same game, the one in the editor (a step of the
   * editor's undo history, named `label`).
   */
  function keep(label: string, change: (g: Game) => void): void {
    change(game);
    if (app.game.id === game.id && app.game !== game) step(label, () => change(app.game), { during: 'play' });
  }

  /** Ask for the new wheel's name (the keys go into its box), or whether to replace the saved wheel's slices. */
  function ask(what: 'save' | 'overwrite'): void {
    if (!on.length) return toast('Keep at least one slice on the wheel');
    saveName = what === 'save' ? (o.players ? 'Players' : `${o.name} (edited)`) : null;
    askOverwrite = what === 'overwrite';
  }

  function saveAs(name: string): void {
    if (!name) return;
    if (!on.length) return toast('Keep at least one slice on the wheel');
    saveName = null;
    const wheel: WheelPreset = {
      id: newId(),
      name,
      // (Not the slices that landed: they would be back on the new wheel.)
      segments: spinning.map((s) => ({ ...s, id: newId() })),
      spinDurationMs: preset?.spinDurationMs ?? 5000,
      removeAfterLanding: preset?.removeAfterLanding ?? false,
    };
    keep(`Saved wheel “${name}” from the show`, (g) => g.wheels.push(JSON.parse(JSON.stringify(wheel))));
    // The wheel on screen is now that saved wheel.
    o.wheelId = wheel.id;
    o.name = name;
    o.players = undefined;
    rows = JSON.parse(JSON.stringify(wheel.segments));
    editWheel(o, rows, session, game);
    // (An exported player-only file keeps it with this game in progress only.)
    toast(app.playerOnly ? `Saved "${name}" for the rest of this game` : `Saved "${name}" with the game's wheels`);
  }

  function overwrite(): void {
    askOverwrite = false;
    if (!preset || !on.length) return;
    const id = preset.id;
    keep(`Saved wheel “${preset.name}” from the show`, (g) => {
      const w = g.wheels.find((x) => x.id === id);
      if (w) w.segments = JSON.parse(JSON.stringify(on));
    });
    rows = JSON.parse(JSON.stringify(on));
    editWheel(o, rows, session, game);
    toast(`"${preset.name}" updated`);
  }
</script>

<fieldset class="we" {disabled} aria-label="Edit this wheel">
  <p class="muted small">
    Changes apply to this spin only (until the wheel is closed). {o.players ? 'Players added later join with a normal chance.' : ''}
  </p>
  <div class="slices">
    <table>
      <thead>
        <tr><th>On</th><th></th><th>Slice</th><th>Chance</th><th></th><th></th></tr>
      </thead>
      <tbody>
        {#each rows as s, i (s.id)}
          <tr class:off={s.off || used.has(s.id)}>
            <td><input type="checkbox" checked={!s.off} aria-label={`Include ${s.label}`} onchange={(e) => ((s.off = !e.currentTarget.checked), apply())} /></td
            >
            <td>
              {#if o.players}
                <span class="dot" style:background={s.color}></span>
              {:else}
                <ColorBox bind:value={s.color} onchange={apply} aria-label={`Color of ${s.label}`} />
              {/if}
            </td>
            <td>
              {#if o.players}
                {s.label}
              {:else}
                <input class="label" bind:value={s.label} onchange={apply} aria-label={`Slice ${i + 1} label`} />
              {/if}
            </td>
            <td>
              <input
                class="w"
                type="number"
                min="0"
                step="0.5"
                value={s.weight}
                aria-label={`Weight of ${s.label}`}
                title="Relative chance: 2 is twice as likely as 1"
                onchange={(e) => ((s.weight = Math.max(0, +e.currentTarget.value || 0)), apply())}
              />
            </td>
            <td class="pct"
              >{#if used.has(s.id) && !s.off}<span class="muted small" title="It already landed: Restore brings it back">landed</span>{:else}{chance(
                  s,
                )}{/if}</td
            >
            <td>
              {#if !o.players}
                <button
                  class="ghost small danger"
                  aria-label={`Remove ${s.label}`}
                  title="Remove this slice from this spin (↺ Reset slices brings it back)"
                  onclick={() => ((rows = rows.filter((x) => x !== s)), apply())}>🗑</button
                >
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <div class="row">
    {#if !o.players}
      <button class="small" onclick={() => ((rows = [...rows, newSegment(`Option ${rows.length + 1}`, rows.length)]), apply())}>＋ Add slice</button>
    {/if}
    <button class="small" onclick={() => ((rows = rows.map((s) => ({ ...s, weight: 1 }))), apply())}>Even chances</button>
    <button class="small ghost" onclick={reset} title="The wheel's slices as they were before these edits">↺ Reset slices</button>
    <span class="spacer"></span>
    <button class="small" onclick={() => ask('save')}>💾 Keep as a new wheel…</button>
    {#if preset}
      <button class="small" onclick={() => ask('overwrite')} title="Puts these slices in the saved “{preset.name}”, for the rest of the game (it asks first)"
        >💾 Keep, replacing “{preset.name}”…</button
      >
    {/if}
  </div>
  <!-- (Cancel first, the answer last, 💾 Keep as on the buttons; in the name box Enter keeps it and Esc cancels.
       Replacing is red, and Cancel has the keys, so Enter there never replaces by accident.) -->
  {#if saveName !== null}
    {#key saveName}
      <InlineAsk field="Name for the new wheel" value={saveName} ok="💾 Keep" onok={saveAs} oncancel={() => (saveName = null)} />
    {/key}
  {:else if askOverwrite && preset}
    <InlineAsk
      text="Keep these {on.length} slices in “{preset.name}”, replacing its slices?"
      ok="💾 Keep"
      danger
      focusCancel
      onok={overwrite}
      oncancel={() => (askOverwrite = false)}
    />
  {/if}
</fieldset>

<style>
  .we {
    margin: 0;
    padding: 0;
    border: none;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .slices {
    /* A small window keeps its height for the stage: the slices scroll (the buttons below stay in view). */
    max-height: clamp(100px, 100vh - 600px, 320px);
    overflow: auto;
    align-self: flex-start;
  }
  table {
    border-collapse: collapse;
    font-size: 13px;
  }
  th {
    text-align: left;
    font-weight: normal;
    font-size: 12px;
    color: var(--muted);
    padding: 0 4px;
  }
  td {
    padding: 2px 4px;
  }
  tr.off td:not(:first-child) {
    opacity: 0.45;
  }
  .label {
    width: 220px;
  }
  .w {
    width: 64px;
  }
  .pct {
    min-width: 52px;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  /* (The slices' color boxes, in ColorBox.) */
  .slices :global(input[type='color']) {
    width: 28px;
    height: 24px;
    padding: 0;
  }
  .dot {
    display: inline-block;
    width: 14px;
    height: 14px;
    border-radius: 50%;
  }
  .small {
    font-size: 12px;
  }
</style>
