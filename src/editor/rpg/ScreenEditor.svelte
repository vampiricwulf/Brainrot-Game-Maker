<!-- One RPG screen: the slide editor with an Object section for classes, plus arrival points and piles of tokens. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { editedGame } from '../../lib/app.svelte';
  import { newShapeEl, newTextEl, type Screen, type Slide, type SlideElement, type StatField, type World } from '../../lib/model';
  import { tokenDraft, type TokenDraft } from '../../lib/newtoken';
  import { enemyObject } from '../../lib/rpgpresets';
  import { clearSpot, hiddenInPlay, setHiddenInPlay, type Box, type PlayLook } from '../../lib/rpg';
  import type { MenuExtra } from '../../lib/layerlabel';
  import SlideEditor from '../slide/SlideEditor.svelte';
  import TokensAdd from '../TokensAdd.svelte';
  import { maskedTokenLabel, panelViewer } from '../../lib/visibility';
  import { canGive, makeToken } from '../prizetoken';
  import { makePile, thingDraft, tokenItem } from '../tokenitem';
  import TokenPop from '../TokenPop.svelte';
  import ObjectPanel from './ObjectPanel.svelte';
  import { SCREEN_NOUNS } from '../slide/nouns';

  /**
   * `slide`: one of the screen's other looks, edited instead of its own slide. `avatars`: where the players stand on it
   * (editing live): what's added starts clear of them.
   */
  let {
    world,
    screen,
    slide,
    avatars = [],
    oneWindow = false,
  }: {
    world: World;
    screen: Screen;
    slide?: Slide;
    avatars?: Box[];
    /**
     * ✎ Edit screen in a show in one window: viewers see it, so its New token box is the panel's (TokenPop) and the slide
     * editor names no file (`quiet`).
     */
    oneWindow?: boolean;
  } = $props();
  const game = $derived(editedGame());

  /** A new object, moved clear of the players standing on the screen (live). */
  function clear(el: SlideElement): SlideElement {
    return Object.assign(el, clearSpot(el.x, el.y, el.w, el.h, avatars));
  }

  function spawnPoint(): SlideElement {
    const el = newShapeEl('ellipse');
    Object.assign(el, { x: 900, y: 700, w: 120, h: 120, hotspot: true, fill: 'transparent', strokeWidth: 0, name: 'Arrival point', role: { class: 'spawn' } });
    return clear(el);
  }

  /**
   * A pile of a token placed on the screen (its picture, or its emoji and name as text), ready to be picked up. In one
   * window a 🔒 token's is its masked name as words (“💠 🔒 Token 2”), never its name or its picture.
   */
  function pile(f: StatField): SlideElement {
    const said = maskedTokenLabel(game, f, panelViewer(oneWindow));
    const look = said === f.name ? f : { ...f, name: said, symbol: '', icon: undefined };
    return clear({ ...tokenItem(look), role: { class: 'item', item: f.id, qty: 1 } });
  }

  /** A doorway or a character to place: a big emoji (swap it for a picture, or class any object with Class). */
  function placeholder(cls: 'doorway' | 'npc'): SlideElement {
    const door = cls === 'doorway';
    const el: SlideElement = { ...newTextEl(door ? '🚪' : '🧙', { x: door ? 1500 : 1180, y: 600, w: 260, h: 300 }), size: 200, uppercase: false };
    el.name = door ? 'Doorway' : 'Character';
    el.role = { class: cls };
    return clear(el);
  }

  /** A doorway goes on to where it leads: the panel's ＋ Add where it leads is open, its screen list has the focus. */
  async function addDoorway(add: (el: SlideElement) => void): Promise<void> {
    add(placeholder('doorway'));
    await tick();
    document.querySelector<HTMLButtonElement>('button[data-add-leads]')?.click();
    await tick();
    document.querySelector<HTMLSelectElement>('select[aria-label="Leads to: screen"]')?.focus();
  }

  /** A character goes on to its name, typed over (“Character” is selected). */
  async function addCharacter(add: (el: SlideElement) => void): Promise<void> {
    add(placeholder('npc'));
    await tick();
    const name = document.querySelector<HTMLInputElement>('input[data-field="object-name"]');
    name?.focus();
    name?.select();
  }

  /** An enemy (a character set up to fight) goes on to its name, typed over, like a character. */
  async function addEnemy(add: (el: SlideElement) => void): Promise<void> {
    add(clear(enemyObject(game)));
    await tick();
    const name = document.querySelector<HTMLInputElement>('input[data-field="object-name"]');
    name?.focus();
    name?.select();
  }

  /**
   * 💠 Tokens ▾ › ＋ New token…: the New token box, dropping from that button. With a picture or a text box selected that
   * has no class yet it's made from that thing, which becomes a pile of it; else (nothing selected, or a pile, a character,
   * a doorway… selected, which stays as it is) from a bare name, and a pile of it (its emoji and name as words) goes on
   * this screen, in the same step.
   */
  let making = $state<{ anchor: HTMLElement | null; el?: SlideElement; add: (el: SlideElement) => void } | null>(null);
  function newTokenHere(add: (el: SlideElement) => void, sel: SlideElement | undefined, anchor?: HTMLElement): void {
    making = { anchor: anchor ?? null, el: sel && canGive(sel) && !sel.role ? sel : undefined, add };
  }
  function made(draft: TokenDraft, had?: StatField): void {
    const m = making;
    making = null;
    if (!m) return;
    const name = draft.name.trim();
    const thing = m.el;
    if (thing)
      makeToken(draft, `New token “${name}” from ${thing.kind === 'text' ? 'these words' : 'this picture'}: a pile here`, (f) => makePile(thing, f), had);
    else makeToken(draft, `New token “${name}” and a pile of it here`, (f) => m.add(pile(f)), had);
  }

  /**
   * An object's own entries in its right-click menu: 🙈 Hidden in play ▸ (Not hidden, Under a numbered card, Blurred,
   * Gone: its panel's select), and ＋ Add button… (the kinds, under its panel's ＋ Add button) for one that has buttons.
   */
  /** 🙈 Hidden in play's looks, as its panel's select says them. */
  const PLAY_LOOKS: [PlayLook, string][] = [
    ['', 'Not hidden'],
    ['card', 'Under a numbered card'],
    ['blur', 'Blurred'],
    ['gone', 'Gone'],
  ];

  function menuextras(el: SlideElement): MenuExtra[] {
    const buttons = !!el.role && el.role.class !== 'spawn' && el.role.class !== 'blocker';
    const now = hiddenInPlay(el);
    return [
      ...(canGive(el)
        ? [
            {
              label: '💠 Make this a token…',
              title: 'A new token with this as its look',
              // (Its panel's button, which the box drops from.)
              onclick: () => void tick().then(() => document.querySelector<HTMLButtonElement>('.insp .obj [data-make-token]')?.click()),
            },
          ]
        : []),
      {
        label: '🙈 Hidden in play',
        title: 'Viewers don’t see it until you show it in play (👁 Show to viewers, or Q)',
        sub: PLAY_LOOKS.map(([look, label]) => ({ label, on: now === look, onclick: () => setHiddenInPlay(el, look) })),
      },
      ...(buttons
        ? [
            {
              label: '＋ Add button…',
              title: 'A button on its card in play (you always confirm it)',
              onclick: () =>
                void tick().then(() => {
                  const add = document.querySelector<HTMLButtonElement>('.insp .obj [data-add-action]');
                  add?.focus();
                  add?.click();
                }),
            },
          ]
        : []),
    ];
  }
</script>

<!-- (Objects on a screen, as the rest of the RPG says: its 💠 Tokens ▾ adds a pile of tokens, so they aren't “items” here.) -->
<!-- (In one window the editor is on stream: `quiet`, its layers and pickers name no file, as ✎ Edit items’ do.) -->
<SlideEditor
  slide={slide ?? screen.slide}
  quiet={oneWindow}
  placeholder="Click to type"
  fill
  fallbackBg="#2f6b3a"
  hotspots
  coverable="screen"
  {menuextras}
  nouns={SCREEN_NOUNS}
>
  {#snippet objectsection(el: SlideElement)}
    <ObjectPanel {el} {world} slide={slide ?? screen.slide} {oneWindow} />
  {/snippet}
  {#snippet tools(add: (el: SlideElement) => void, sel?: SlideElement)}
    <button onclick={() => addDoorway(add)} title="Leads to another screen (any map): pick where in its settings">🚪 Doorway</button>
    <button onclick={() => addCharacter(add)} title="Someone to talk to: 💬 Talk, own stats, maybe a 🛒 Shop">🧙 Character</button>
    <button onclick={() => addEnemy(add)} title="Something to fight: a character with its own HP and Power, and buttons for the fight">👹 Enemy</button>
    <button onclick={() => add(spawnPoint())} title="Where players appear when they arrive on this screen (never shown to viewers)">🚩 Arrival point</button>
    <TokensAdd
      {add}
      viewer={panelViewer(oneWindow)}
      make={pile}
      onnew={(from) => newTokenHere(add, sel, from)}
      title="Put a pile of a token on this screen, for players to pick up"
      hint="A new token, and a pile of it on this screen (a picture or text box selected that has no class yet becomes its pile)"
    />
    {#if making}
      <TokenPop
        draft={making.el ? thingDraft(game, making.el, true) : tokenDraft()}
        anchor={making.anchor}
        {oneWindow}
        onmake={made}
        oncancel={() => (making = null)}
      />
    {/if}
  {/snippet}
</SlideEditor>
