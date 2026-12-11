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
  import { tokenHeading } from '../lib/visibility';

  export interface TokensAddProps {
    /** Puts an item on the slide (the slide editor's). */
    add: (el: SlideElement) => void;
    /** What a token becomes on it. */
    make: (f: StatField) => SlideElement;
    /** ＋ Add new token…: makes one and puts it on the slide. */
    onnew: () => void;
    /** The button's tooltip. */
    title: string;
    /** ＋ Add new token…'s tooltip. */
    hint: string;
    /** What that item says when the game has no tokens yet, where it says something else then. */
    firstlabel?: string;
  }

  /** Its menu. With no tokens yet, it makes one here, or goes to 💠 Tokens & stats. */
  export function tokensMenu({ add, make, onnew, hint, firstlabel = '＋ Add new token…' }: Omit<TokensAddProps, 'title'>): MenuEntry[] {
    const list = playerTokens(editedGame());
    return list.length
      ? [
          ...list.map((f) => ({ label: tokenHeading(f), onclick: () => add(make(f)) })),
          { sep: true as const },
          { label: '＋ Add new token…', hint, onclick: onnew },
        ]
      : [
          { heading: 'No tokens yet' },
          { label: firstlabel, hint, onclick: onnew },
          // (Live in play, there's no editor to go to.)
          ...(app.editGame ? [] : [{ label: '💠 Go to Tokens & stats', onclick: () => void goTo({ tab: 'stats' }) }]),
        ];
  }
</script>

<script lang="ts">
  let { title, ...menu }: TokensAddProps = $props();
</script>

<!-- (A second click, Esc or a click elsewhere closes the menu.) -->
<button onclick={(e) => dropMenu(e, tokensMenu(menu))} aria-haspopup="menu" {title}>💠 Tokens ▾</button>
