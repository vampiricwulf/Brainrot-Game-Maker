<!-- RPG screens: what the selected item is (its class), what it does, and whether viewers see it. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { app, editedGame } from '../../lib/app.svelte';
  import { step } from '../../lib/history.svelte';
  import { COVER_LABEL_MAX, newId, type ObjectClass, type ScreenRef, type Slide, type SlideElement, type StatField, type World } from '../../lib/model';
  import type { TokenDraft } from '../../lib/newtoken';
  import { canGive, makeToken } from '../prizetoken';
  import { makePile, pileDrops, thingDraft } from '../tokenitem';
  import TokenPop from '../TokenPop.svelte';
  import TokenSelect from '../TokenSelect.svelte';
  import { addTalk, firstTalk } from '../../lib/listedit';
  import { doorWays } from '../../lib/refs';
  import { shopButtonFor } from '../../lib/rpgpresets';
  import { classLabel, findIn, hiddenInPlay, OBJECT_CLASSES, setHiddenInPlay, setPileName, type PlayLook } from '../../lib/rpg';
  import ColorBox from '../../lib/ColorBox.svelte';
  import { playerTokens } from '../../lib/toolset';
  import { maskedTokenLabel, panelViewer, tokenHeading } from '../../lib/visibility';
  import ActionListEditor from './ActionListEditor.svelte';
  import ScreenPicker from './ScreenPicker.svelte';
  import SlideModal from './SlideModal.svelte';

  /** `slide`: the one being edited (the screen's own, or one of its looks), where Reveal / Hide find the objects. */
  let {
    el,
    world,
    slide,
    oneWindow = false,
  }: {
    el: SlideElement;
    world: World;
    slide: Slide;
    /**
     * ✎ Edit screen in a show in one window (on stream): the New token box is the panel's, and the lists of tokens (a
     * pile's, its buttons') offer no ＋ New token… (docs/HOST-UX-SPEC.md 2.7).
     */
    oneWindow?: boolean;
  } = $props();
  const game = $derived(editedGame());
  let dialogueOpen = $state(false);

  const CLASSES = OBJECT_CLASSES;
  /**
   * The settings each class uses (see ObjectRole). Its buttons (🚪 Go to a screen, 💬 Talk and 🛒 Shop among them) are
   * every class's: a doorway made another kind keeps where it led, as a plain Go to a screen button.
   */
  const CLASS_KEYS: Partial<Record<ObjectClass, string[]>> = {
    doorway: ['locked'],
    item: ['item', 'qty', 'nothing'],
    npc: ['stats', 'statsShown'],
    shop: [],
  };

  /** What a class change can throw away, as the Undo notice names it. */
  const DROPPED_NAMES: Record<string, string> = {
    locked: 'lock',
    stats: 'stats',
    actions: 'buttons',
  };

  /** A card's words (left empty: its number among the screen's carded objects). */
  function setCardWords(text: string): void {
    if (!el.cover) return;
    const t = text.slice(0, COVER_LABEL_MAX);
    if (t.trim()) el.cover.label = t;
    else delete el.cover.label;
  }

  // ---------- 💠 Make this a token… (or Class › 💠 Tokens): the New token box, and the thing a pile of the token ----------
  /** The box, open for this object: from its own button, or from its Class list (Cancel leaves the class as it was). */
  let making = $state<{ id: string; anchor: HTMLElement | null } | null>(null);
  let makeBtn = $state<HTMLButtonElement>();
  let classBox = $state<HTMLSelectElement>();
  $effect.pre(() => {
    if (making && making.id !== el.id) making = null;
  });
  /** Opens the box for this object (from the right-click menu's line too, which presses the button). */
  function openMaking(anchor: HTMLElement | null = makeBtn ?? null): void {
    making = { id: el.id, anchor };
  }
  function made(draft: TokenDraft, had?: StatField): void {
    making = null;
    const name = draft.name.trim();
    const label = canGive(el)
      ? `New token “${name}” from ${el.kind === 'text' ? 'these words' : 'this picture'}: a pile here`
      : `New token “${name}”: a pile here`;
    // (A character's stats or a doorway's lock go: said, with Undo, as a class change says it.)
    makeToken(draft, label, (f) => makePile(el, f), had, pileDrops(el));
  }

  function setClass(c: string): void {
    // 💠 Tokens asks which token first: a new one, made in the box from this thing (never the game's first token).
    if (c === 'item' && el.role?.class !== 'item') {
      if (classBox) classBox.value = el.role?.class ?? '';
      return openMaking(classBox ?? null);
    }
    // Only what the new class uses carries over (a character's stats aren't a doorway's). Its buttons, 💬 Talk and
    // 🛒 Shop among them, stay, but for Scenery (no role to keep them in), spawn points and no-go areas, which have none.
    const keep = new Set<string>(c ? [...(c === 'spawn' || c === 'blocker' ? [] : ['actions']), ...(CLASS_KEYS[c as ObjectClass] ?? [])] : []);
    const old = (el.role ?? {}) as Record<string, unknown>;
    const apply = () => {
      if (!c) {
        el.role = undefined;
        return;
      }
      el.role = { ...Object.fromEntries(Object.entries(old).filter(([k]) => keep.has(k))), class: c as ObjectClass };
      if (c === 'item') el.role.qty ??= 1;
      if (c === 'spawn' || c === 'blocker') el.name ||= c === 'spawn' ? 'Arrival point' : 'No-go area';
      // A 🛒 Shop gets its 🛒 Shop button (with a new shop if the game has none), in the same step. Not a new shop in
      // the game being played (✎ Edit screen live), whose Undo would leave it: its button's ＋ New shop… makes one there.
      // (A 🧙 Character gets no empty 💬 Talk: ＋ Add dialogue slide, right there, adds one with something to type.)
      if (c === 'shop') shopButtonFor(game, el.role, owner, !app.editGame);
    };
    // Throwing away something written (stats, buttons) says so, with Undo: one arrow key on the select does it.
    const dropped = Object.keys(old).filter(
      (k) => DROPPED_NAMES[k] && !keep.has(k) && old[k] != null && old[k] !== false && !(Array.isArray(old[k]) && !(old[k] as unknown[]).length),
    );
    if (!dropped.length) return apply();
    step(`${el.name?.trim() || 'Object'}: now ${classLabel(c as ObjectClass | '')} (removed its ${dropped.map((k) => DROPPED_NAMES[k]).join(', ')})`, apply, {
      notify: true,
    });
  }

  /**
   * A doorway with no way through yet: "＋ Add where it leads" opens the Leads to picker here (the object it's open for),
   * and picking a screen makes its 🚪 Go to a screen entry, first in its buttons, in one step.
   */
  let leadsFor = $state<string | null>(null);
  const noWay = $derived(el.role?.class === 'doorway' && !doorWays(el.role.actions).length);
  function addWay(ref: ScreenRef): void {
    const r = el.role;
    if (!r) return;
    const id = newId();
    step(`“${el.name?.trim() || 'Doorway'}” leads to ${findIn(world, ref)?.screen.name ?? 'a screen'}`, () => {
      r.actions = [{ id, do: 'move', to: ref, who: 'party' }, ...(r.actions ?? [])];
    });
    leadsFor = null;
    // (The keys go on to its row's screen list, where the next pick changes it.)
    void tick().then(() => document.querySelector<HTMLSelectElement>(`[data-action="${id}"] select[aria-label="Leads to: screen"]`)?.focus());
  }
  let leadsBox = $state<HTMLElement>();
  /** Opens the Leads to picker where the button was; the keys go on to its screen list. */
  async function openLeads(): Promise<void> {
    leadsFor = el.id;
    await tick();
    leadsBox?.querySelector<HTMLSelectElement>('select[aria-label="Leads to: screen"]')?.focus();
  }
  /** Esc puts the picker away, nothing picked: the button is back, with the keys. */
  async function leadsKey(e: KeyboardEvent): Promise<void> {
    if (e.key !== 'Escape') return;
    // (Taken here: the slide editor leaves a field on Esc unless it's prevented, and nothing further up gets it.)
    e.preventDefault();
    e.stopPropagation();
    leadsFor = null;
    await tick();
    document.querySelector<HTMLButtonElement>('button[data-add-leads]')?.focus();
  }
  // Another object selected (the panel stays, with a new el) puts the picker away: back on this door, the button again.
  // So does the door getting a way through or losing it (Class changed away from Doorway and back).
  const elId = $derived(el.id);
  $effect.pre(() => {
    void elId;
    void noWay;
    leadsFor = null;
  });
  /** What a new shop made for it is called after (“Old Man’s shop”). */
  const owner = $derived(el.name?.trim() || undefined);

  const who = () => (el.name?.trim() ? `“${el.name.trim()}”` : 'the character');
  let statsEl = $state<HTMLElement>();

  /** A character's own stat: the typing goes to its name. */
  function addStat(): void {
    const r = el.role;
    if (!r) return;
    r.stats = [...(r.stats ?? []), { name: 'Power', value: 1 }];
    void tick().then(() => {
      const names = statsEl?.querySelectorAll<HTMLInputElement>('input[aria-label="Stat name"]');
      const last = names?.[names.length - 1];
      last?.focus();
      last?.select();
    });
  }

  // Deleting is done at once: the note at the bottom offers Undo.
  function removeStat(i: number): void {
    const r = el.role;
    const st = r?.stats?.[i];
    if (!r || !st) return;
    step(`Deleted stat “${st.name || 'Stat'}” of ${who()}`, () => r.stats?.splice(i, 1), { notify: true });
  }

  /** Its first 💬 Talk button: the dialogue slide a character's ＋ Add dialogue slide adds (first in its buttons) and opens. */
  const talk = $derived(firstTalk(el.role?.actions));

  function removeDialogue(): void {
    const r = el.role;
    const t = talk;
    if (!r || !t) return;
    step(
      `Deleted the dialogue slide of ${who()}`,
      () => {
        r.actions = r.actions?.filter((a) => a.id !== t.id);
        if (!r.actions?.length) r.actions = undefined;
      },
      { notify: true },
    );
  }
  const others = $derived(slide.elements.filter((e) => e.id !== el.id));
  /** What a pile can be of: the tokens each player holds their own of. */
  const tokens = $derived(playerTokens(game));
  /** The pile's select for one that gives nothing. */
  const NOTHING = '(nothing)';
</script>

<section class="obj">
  <h4>Object</h4>
  <!-- (A pile's Name typed is its own: a rename of its token leaves it; emptied, it follows its token again.) -->
  <label class="field"
    >Name<input
      value={el.name ?? ''}
      oninput={(e) => setPileName(el, e.currentTarget.value)}
      placeholder="e.g. Old Man, Cave door"
      data-field="object-name"
    /></label
  >
  {#if canGive(el)}
    <div class="row">
      <button class="small" bind:this={makeBtn} onclick={() => openMaking()} title="A new token with this as its look" data-make-token
        >💠 Make this a token…</button
      >
    </div>
  {/if}
  {#if making?.id === el.id}
    <TokenPop draft={thingDraft(game, el, true)} anchor={making.anchor} {oneWindow} onmake={made} oncancel={() => (making = null)} />
  {/if}
  <label class="field">
    Class
    <select bind:this={classBox} value={el.role?.class ?? ''} onchange={(e) => setClass(e.currentTarget.value)} aria-label="Object class">
      {#each CLASSES as [v, l, hint]}<option value={v} title={hint}>{l}</option>{/each}
    </select>
  </label>
  {#if el.role}
    {@const r = el.role}
    {#if r.class === 'doorway'}
      <!-- Where it leads is a 🚪 Go to a screen in its buttons below (each one a way through, with its Arrive at). With none
           yet, this makes the first. -->
      {#if noWay}
        {#if leadsFor === el.id}
          <!-- (Scoped by its box: a Buttons row's screen list has the same label. Its Esc comes up from the list.) -->
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div bind:this={leadsBox} onkeydown={leadsKey}><ScreenPicker {world} value={undefined} onchange={(ref) => ref && addWay(ref)} hide={oneWindow} /></div
          >
        {:else}
          <div class="row">
            <button class="small" onclick={openLeads} data-add-leads title="Where it leads: a 🚪 Go to a screen in its buttons">＋ Add where it leads</button>
          </div>
        {/if}
      {/if}
      <label class="check"><input type="checkbox" bind:checked={r.locked} /> Locked (you can still open it in play)</label>
    {:else if r.class === 'item'}
      <!-- A pile of a token each player holds (one already of a game's or an opponent's token, such as an old gold pile that
           added to the 🏦 Pot, keeps it: picking it up adds to that one value). No token: one made up when it's picked up,
           named after the object; or, from a game saved before tokens, nothing at all. -->
      {@const pile = r.nothing ? NOTHING : (r.item ?? '')}
      <div class="row">
        <input
          type="number"
          min="1"
          value={r.qty ?? 1}
          oninput={(e) => {
            const n = Math.round(+e.currentTarget.value);
            if (n >= 1) r.qty = n;
          }}
          onchange={(e) => (e.currentTarget.value = String(r.qty ?? 1))}
          class="n"
          aria-label="How many"
          disabled={!!r.nothing}
        />
        <!-- (One window: a 🔒 token is “🔒 Token 2”, as the Buttons list's token lists say it.) -->
        <TokenSelect
          value={pile}
          {tokens}
          labelOf={(f) => maskedTokenLabel(game, f, panelViewer(oneWindow), tokenHeading(f))}
          canMake={!oneWindow}
          edit={!oneWindow && !app.editGame}
          onpick={(v) => {
            if (v === NOTHING) {
              r.nothing = true;
              r.item = undefined;
            } else {
              delete r.nothing;
              r.item = v || undefined;
            }
          }}
        >
          {#snippet head()}
            {#if r.item && !tokens.some((f) => f.id === r.item)}
              <!-- (A game's or an opponent's token, as an old gold pile that added to the 🏦 Pot: it stays, and picking it up
                   adds to that one value.) -->
              {@const owned = game.statFields?.find((f) => f.id === r.item && f.type === 'number')}
              <option value={r.item}
                >{owned
                  ? `${maskedTokenLabel(game, owned, panelViewer(oneWindow), tokenHeading(owned))} (adds to its one value)`
                  : game.statFields?.some((f) => f.id === r.item)
                    ? '⚠ Not a token — pick another'
                    : '⚠ Deleted token — pick another'}</option
              >
            {/if}
            <!-- (A pile saved with no token is picked up as one named after it: until one is picked here.) -->
            {#if !r.item && !r.nothing}<option value="">None yet (made up when picked up)</option>{/if}
            {#if r.nothing}<option value={NOTHING}>Nothing (it gives nothing)</option>{/if}
          {/snippet}
        </TokenSelect>
      </div>
    {:else if r.class === 'npc'}
      <div class="stats" bind:this={statsEl}>
        {#each r.stats ?? [] as s, i (i)}
          <div class="row">
            <input bind:value={s.name} placeholder="Power" aria-label="Stat name" />
            <input type="number" bind:value={s.value} class="n" aria-label="{s.name || 'Stat'} value" />
            <button class="ghost tiny danger" onclick={() => removeStat(i)} aria-label="Delete stat" title="Delete stat (Undo brings it back)">🗑</button>
          </div>
        {/each}
        <div class="row"><button class="small" onclick={addStat}>＋ Add stat (power, HP…)</button></div>
        {#if r.stats?.length}<label class="check small"><input type="checkbox" bind:checked={r.statsShown} /> Viewers see its stats</label>{/if}
      </div>
      <div class="row">
        <button class="small" onclick={() => (talk || addTalk(r), (dialogueOpen = true))}>{talk ? '✎ Edit dialogue slide…' : '＋ Add dialogue slide'}</button>
        {#if talk}<button class="ghost small danger" onclick={removeDialogue} aria-label="Delete dialogue" title="Delete dialogue (Undo brings it back)"
            >🗑</button
          >{/if}
      </div>
    {/if}
    {#if r.class !== 'spawn' && r.class !== 'blocker'}
      <div class="muted small">Buttons in play (you always confirm them):</div>
      <ActionListEditor bind:actions={r.actions} {world} objects={others} object {owner} viewer={panelViewer(oneWindow)} />
    {/if}
  {/if}
  <label class="field" title="Viewers don't see it until you show it in play (👁 Show to viewers, or Q)"
    >🙈 Hidden in play<select value={hiddenInPlay(el)} onchange={(e) => setHiddenInPlay(el, e.currentTarget.value as PlayLook)} data-hidden-in-play>
      <option value="">Not hidden</option>
      <option value="card">Under a numbered card</option>
      <option value="blur">Blurred</option>
      <option value="gone">Gone</option>
    </select></label
  >
  {#if el.secret && el.cover?.look === 'card'}
    <div class="grid2">
      <label class="field"
        >Card's words<input
          type="text"
          maxlength={COVER_LABEL_MAX}
          placeholder="Its number"
          value={el.cover.label ?? ''}
          oninput={(e) => setCardWords(e.currentTarget.value)}
        /></label
      >
      <label class="field"
        >Card's color<ColorBox
          value={el.cover.color ?? '#060ce9'}
          oninput={(e) => el.cover && (el.cover.color = e.currentTarget.value)}
          aria-label="Card's color"
        /></label
      >
    </div>
  {/if}
  <label class="field">
    Host notes (off stream, except in a single window)
    <textarea rows="2" value={el.hostNotes ?? ''} oninput={(e) => (el.hostNotes = e.currentTarget.value || undefined)} placeholder="What it really does…"
    ></textarea>
  </label>
</section>

{#if dialogueOpen && talk}
  <SlideModal slide={talk.slide} title="Dialogue slide for {el.name || 'this character'}" quiet={oneWindow} onclose={() => (dialogueOpen = false)} />
{/if}

<style>
  .grid2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .obj {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  /* Like the inspector's other section headings. */
  h4 {
    margin: 0;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--muted);
  }
  .row {
    display: flex;
    gap: 4px;
    align-items: center;
  }
  .n {
    width: 70px;
  }
  .stats {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
</style>
