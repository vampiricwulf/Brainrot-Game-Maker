<!--
  💠 New token: the one box a token is made in (docs/HOST-UX-SPEC.md 2.2), the same in the editor and in a show. Its name,
  its look (the thing it's made from, or an emoji for a bare name) and three ticks, so nothing has to be finished on
  another page. The name starts empty unless the host typed it (a text box's words, an object's Name, a space's name):
  never a file's, which would reach the plates on stream. Enter makes it, Esc cancels. A name the game has gives that
  token, said under the name, its ticks the token's own (grey). Where it's drawn is its home's (a box under a button, the
  💠 Prize section, a pop-up). Opened on a token to change it (`self`: a token made in a show, its ✎ This token…), its
  button is `ok` (Save) and another token's name is refused.
-->
<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { mediaUrls } from './media.svelte';
  import type { Game, Id, StatField } from './model';
  import { draftProblem, type TokenDraft } from './newtoken';
  import { HOST_VIEWER, type Viewer } from './visibility';

  let {
    draft: start,
    game,
    viewer = HOST_VIEWER,
    heldBack,
    oneWindow = false,
    heading = '💠 New token',
    who,
    self,
    ok = '＋ Make token',
    more,
    onmake,
    oncancel,
  }: {
    /** How it opens (newtoken.ts tokenDraft). */
    draft: TokenDraft;
    /** The game whose names it checks (in a show, the game with tonight's tokens in it). */
    game: Pick<Game, 'statFields'>;
    /** Who reads the box: the panel in one window may not be told a 🔒 token's name ("Pick another name"). */
    viewer?: Viewer;
    /** A token viewers haven't seen yet (a prize not out): its name is refused as a 🔒 one's is. */
    heldBack?: (f: StatField) => boolean;
    /** In a show in one window (the box is on stream): no 🔒 tick, a line on where to set it instead. */
    oneWindow?: boolean;
    heading?: string;
    /** A line of its home's, under the ticks (in a show: who gets it). */
    who?: Snippet;
    /** The token it changes (its name is its own; another's is refused). */
    self?: Id;
    /** Its button's words. */
    ok?: string;
    /** Its home's buttons after Cancel (💾 Keep for next time). */
    more?: Snippet;
    /** Made: the draft as it stands, or `use`, the token of that name the game has. */
    onmake: (draft: TokenDraft, use?: StatField) => void;
    oncancel: () => void;
  } = $props();

  // (The box opens once with what it's made from: it doesn't follow the draft it was opened with.)
  // svelte-ignore state_referenced_locally
  let name = $state(start.name);
  // svelte-ignore state_referenced_locally
  let symbol = $state(start.symbol ?? '');
  // svelte-ignore state_referenced_locally
  let unique = $state(start.unique);
  // svelte-ignore state_referenced_locally
  let onPlates = $state(start.onPlates);
  // svelte-ignore state_referenced_locally
  let hidden = $state(start.hidden);
  let input = $state<HTMLInputElement>();
  /** Its width, measured: one row from 560px (.wide). */
  let w = $state(0);

  const draft = $derived<TokenDraft>({ ...start, name, ...(start.look === 'emoji' ? { symbol } : {}), unique, onPlates, hidden: !oneWindow && hidden });
  const problem = $derived(draftProblem(game, draft, viewer, heldBack, self));
  const used = $derived(problem?.kind === 'use' ? problem.f : undefined);
  const off = $derived(!!problem && problem.kind !== 'use');
  const thumb = $derived(start.look === 'picture' && start.icon ? mediaUrls[start.icon] : undefined);

  onMount(() => {
    input?.focus({ preventScroll: true });
    input?.select();
  });

  function make(): void {
    if (!off) onmake(draft, used);
  }

  function onkeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      // (Only this box: not the window around it.)
      e.stopPropagation();
      oncancel();
    } else if (
      e.key === 'Enter' &&
      (e.target as HTMLElement).matches?.('input[type="text"], input:not([type])') &&
      !e.isComposing &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      e.preventDefault();
      make();
    }
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<!-- (Wide, 560px or more, measured: one row, Name · its look · the ticks · the buttons. Not a container query: a size
     container would collapse it in a pop-up that sizes to its content.) -->
<div class="token-box" class:wide={w >= 560} bind:clientWidth={w} data-token-name data-token-box data-takes-esc {onkeydown}>
  <b class="head">{heading}</b>
  <label class="field">Name<input bind:this={input} bind:value={name} placeholder="Its name" autocomplete="off" data-autofocus /></label>
  {#if problem && problem.kind !== 'empty'}<p class="said small" class:warn={problem.kind === 'refused'} data-token-said>{problem.say}</p>{/if}
  {#if start.look === 'picture'}
    <div class="look" data-token-look
      >Look: this picture{#if thumb}<img src={thumb} alt="" />{/if}</div
    >
  {:else if start.look === 'words'}
    <div class="look" data-token-look>Look: its words</div>
  {:else if start.look === 'mark'}
    <div class="look" data-token-look>Look: {start.symbol}</div>
  {:else}
    <label class="field emoji" title="An emoji to show with its name (or leave it empty)"
      >Emoji<input bind:value={symbol} placeholder="🍄" autocomplete="off" maxlength="8" /></label
    >
  {/if}
  <div class="ticks">
    <label class="check" title="Only one exists: one player holds it at a time"
      ><input type="checkbox" checked={used ? !!used.unique : unique} disabled={!!used} onchange={(e) => (unique = e.currentTarget.checked)} /> One of a kind</label
    >
    <label class="check" title="Shows on its holder’s score plate"
      ><input
        type="checkbox"
        checked={used ? !!used.onPlates : onPlates && !draft.hidden}
        disabled={!!used || draft.hidden}
        onchange={(e) => (onPlates = e.currentTarget.checked)}
      /> On the plates</label
    >
    {#if oneWindow}
      <p class="muted small">🔒 Host only: from its menu afterwards (what you type here is on stream)</p>
    {:else}
      <label class="check" title="Viewers never see it, or who holds it"
        ><input type="checkbox" checked={used ? used.audience === 'hidden' : hidden} disabled={!!used} onchange={(e) => (hidden = e.currentTarget.checked)} /> 🔒
        Host only</label
      >
    {/if}
  </div>
  {#if who}<div class="whoslot">{@render who()}</div>{/if}
  <div class="row">
    <button class="small primary" disabled={off} title={off ? problem?.say : 'Enter'} onclick={make}>{used ? `Use ${used.name}` : ok}</button>
    <button class="small" onclick={oncancel} title="Esc">Cancel</button>
    {@render more?.()}
  </div>
</div>

<style>
  .token-box {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .head {
    font-size: 13px;
  }
  .said {
    margin: 0;
    color: var(--muted);
  }
  .said.warn {
    color: var(--warn, #f5a623);
  }
  .look {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
  }
  .look img {
    width: 40px;
    height: 40px;
    object-fit: contain;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.06);
  }
  .emoji input {
    width: 6em;
  }
  .ticks {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .ticks p {
    margin: 0;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  /* Where it has the width (👥 Players, the one-window Bank): its heading, what it says and who gets it each a line, then
     one line: Name (22em at most) · its look · the ticks · the buttons. */
  .token-box.wide {
    display: grid;
    /* (The ticks keep 20.5em: the two ticks on one line and the one-window 🔒 line on two, not five, with wider fonts
       too (DejaVu Sans, Linux's: 19em was too little there, and the one-window Bank's menu scrolled). The Name box takes
       up to its 22em from what is left, 6em at least.) */
    grid-template-columns: minmax(6em, 22em) auto minmax(20.5em, 1fr) auto;
    align-items: end;
    gap: 6px 12px;
  }
  .wide > :is(.head, .said, .whoslot) {
    grid-column: 1 / -1;
  }
  .wide > :is(.said, .whoslot) {
    order: 1;
  }
  .wide > :is(.field, .look, .ticks, .row) {
    order: 2;
  }
  .wide .ticks {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 2px 12px;
    align-items: center;
  }
  /* A finger's size on a touch screen. */
  @media (pointer: coarse) {
    .ticks .check,
    .row button {
      min-height: 32px;
    }
  }
</style>
