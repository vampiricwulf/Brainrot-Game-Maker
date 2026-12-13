<!--
  💠 Tokens ▾, a slide editor's add button: the tokens players hold, each put on the slide with a press, and one for a new
  token. What a token becomes there (`make`) and how a new one is made (`onnew`) are its home's: an RPG screen's piles, a
  tile's slide's prizes (PrizeAdd).
-->
<script module lang="ts">
  import { app, editedGame } from '../lib/app.svelte';
  import { dropMenu, type MenuEntry } from '../lib/menustate.svelte';
  import type { SlideElement, StatField } from '../lib/model';
  import { goTo } from '../lib/nav.svelte';
  import { playerTokens } from '../lib/toolset';
  import { HOST_VIEWER, maskedTokenLabel, tokenHeading, type Viewer } from '../lib/visibility';

  export interface TokensAddProps {
    /** Puts an item on the slide (the slide editor's). */
    add: (el: SlideElement) => void;
    /** What a token becomes on it. */
    make: (f: StatField) => SlideElement;
    /** ＋ New token…: opens the New token box (dropping from `from`, the button), which makes one and puts it on the slide. */
    onnew: (from?: HTMLElement) => void;
    /** The button's tooltip. */
    title: string;
    /** ＋ New token…'s tooltip. */
    hint: string;
    /** Who reads the menu: in a show in one window (on stream) viewers too, so a 🔒 token is “🔒 Token 2” there. */
    viewer?: Viewer;
  }

  /** Its menu. With no tokens yet, it makes one here, or goes to 💠 Tokens & stats. */
  export function tokensMenu({ add, make, onnew, hint, viewer = HOST_VIEWER }: Omit<TokensAddProps, 'title'>): MenuEntry[] {
    const game = editedGame();
    const list = playerTokens(game);
    return list.length
      ? [
          ...list.map((f) => ({ label: maskedTokenLabel(game, f, viewer, tokenHeading(f)), onclick: () => add(make(f)) })),
          { sep: true as const },
          { label: '＋ New token…', hint, onclick: () => onnew() },
        ]
      : [
          { heading: 'No tokens yet' },
          { label: '＋ New token…', hint, onclick: () => onnew() },
          // (Live in play, there's no editor to go to.)
          ...(app.editGame ? [] : [{ label: '💠 Go to Tokens & stats', onclick: () => void goTo({ tab: 'stats' }) }]),
        ];
  }
</script>

<script lang="ts">
  let { title, ...menu }: TokensAddProps = $props();
  let btn = $state<HTMLButtonElement>();
</script>

<!-- (A second click, Esc or a click elsewhere closes the menu. Its New token box drops from this button.) -->
<button bind:this={btn} onclick={(e) => dropMenu(e, tokensMenu({ ...menu, onnew: () => menu.onnew(btn) }))} aria-haspopup="menu" {title}>💠 Tokens ▾</button>
