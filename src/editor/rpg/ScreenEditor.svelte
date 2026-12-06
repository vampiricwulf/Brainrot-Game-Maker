<!-- One RPG screen: the slide editor with an Object section for classes, plus arrival points and piles of tokens. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { app, editedGame } from '../../lib/app.svelte';
  import { dropMenu } from '../../lib/menustate.svelte';
  import { step } from '../../lib/history.svelte';
  import { goTo } from '../../lib/nav.svelte';
  import { newImageEl, newShapeEl, newTextEl, type Screen, type Slide, type SlideElement, type StatField, type World } from '../../lib/model';
  import { newStatField, playerTokens } from '../../lib/toolset';
  import { tokenHeading } from '../../lib/visibility';
  import { enemyObject } from '../../lib/rpgpresets';
  import { clearSpot, hiddenInPlay, setHiddenInPlay, type Box, type PlayLook } from '../../lib/rpg';
  import type { MenuExtra } from '../../lib/layerlabel';
  import SlideEditor from '../slide/SlideEditor.svelte';
  import ObjectPanel from './ObjectPanel.svelte';
  import { SCREEN_NOUNS } from '../slide/nouns';

  /**
   * `slide`: one of the screen's other looks, edited instead of its own slide. `avatars`: where the players stand on it
   * (editing live): what's added starts clear of them.
   */
  let { world, screen, slide, avatars = [] }: { world: World; screen: Screen; slide?: Slide; avatars?: Box[] } = $props();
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

  /** A pile of a token placed on the screen: its picture (or its emoji and name as text), ready to be picked up. */
  function pileObject(f: StatField): SlideElement {
    const el: SlideElement = f.icon
      ? newImageEl(f.icon, 200, 200)
      : { ...newTextEl(`${f.symbol || '💠'} ${f.name}`), x: 760, y: 480, w: 400, h: 120, size: 60 };
    el.name = f.name;
    el.role = { class: 'item', item: f.id, qty: 1 };
    return clear(el);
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
   * A new token (“Token 1”), held like a thing (from 0, on the player sheet, priced 1), with a pile of it on this screen,
   * in one step: the rest is set in 💠 Tokens & stats.
   */
  function newTokenHere(add: (el: SlideElement) => void): void {
    const n = (game.statFields ?? []).filter((f) => f.type === 'number').length + 1;
    const f: StatField = { ...newStatField(`Token ${n}`), min: 0, audience: 'sheet', price: 1 };
    const make = () => {
      game.statFields = [...(game.statFields ?? []), f];
      add(pileObject(f));
    };
    // (Live in play, the game being edited isn't the editor's: no step of its history.)
    if (app.editGame) make();
    else step(`Added token “${f.name}” and a pile of it on this screen`, make);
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

  /**
   * The tokens players hold, under the button: a pile of one to pick up (a second click, Esc or a click elsewhere closes
   * it). With none yet, it makes one here, or goes to 💠 Tokens & stats.
   */
  function pileMenu(e: MouseEvent, add: (el: SlideElement) => void): void {
    const list = playerTokens(game);
    dropMenu(
      e,
      list.length
        ? [
            ...list.map((f) => ({ label: tokenHeading(f), onclick: () => add(pileObject(f)) })),
            { sep: true as const },
            { label: '＋ Add new token…', hint: 'Into 💠 Tokens & stats, and a pile of it onto this screen', onclick: () => newTokenHere(add) },
          ]
        : [
            { heading: 'No tokens yet' },
            { label: '＋ Add new token here', hint: 'Into 💠 Tokens & stats, and a pile of it onto this screen', onclick: () => newTokenHere(add) },
            ...(app.editGame ? [] : [{ label: '💠 Go to Tokens & stats', onclick: () => void goTo({ tab: 'stats' }) }]),
          ],
    );
  }
</script>

<!-- (Objects on a screen, as the rest of the RPG says: its 💠 Tokens ▾ adds a pile of tokens, so they aren't “items” here.) -->
<SlideEditor slide={slide ?? screen.slide} placeholder="Click to type" fill fallbackBg="#2f6b3a" hotspots coverable="screen" {menuextras} nouns={SCREEN_NOUNS}>
  {#snippet objectsection(el: SlideElement)}
    <ObjectPanel {el} {world} slide={slide ?? screen.slide} />
  {/snippet}
  {#snippet tools(add: (el: SlideElement) => void)}
    <button onclick={() => addDoorway(add)} title="Leads to another screen (any map): pick where in its settings">🚪 Doorway</button>
    <button onclick={() => addCharacter(add)} title="Someone to talk to: 💬 Talk, own stats, maybe a 🛒 Shop">🧙 Character</button>
    <button onclick={() => addEnemy(add)} title="Something to fight: a character with its own HP and Power, and buttons for the fight">👹 Enemy</button>
    <button onclick={() => add(spawnPoint())} title="Where players appear when they arrive on this screen (never shown to viewers)">🚩 Arrival point</button>
    <button onclick={(e) => pileMenu(e, add)} aria-haspopup="menu" title="Put a pile of a token on this screen, for players to pick up">💠 Tokens ▾</button>
  {/snippet}
</SlideEditor>
