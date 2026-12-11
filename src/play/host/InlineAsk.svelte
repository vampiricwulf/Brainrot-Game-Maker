<!--
  A question asked right in the host panel, where a browser dialog (prompt, confirm) would show on stream: the
  question, a box when it wants a name, some text or a number, then Cancel (the safe answer, on the left) and the answer
  button (rightmost, filled red when it can't easily be taken back). In the box, Enter answers and Esc cancels; on any
  of its buttons, Esc cancels too.
-->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';

  let {
    text,
    field,
    value = '',
    ok,
    cancel = 'Cancel',
    danger = false,
    focusCancel = true,
    fit = false,
    alt,
    onalt,
    altDanger = false,
    alts = [],
    plain = false,
    number = false,
    blankOk = false,
    placeholder,
    onok,
    oncancel,
  }: {
    /** The question (a text box can do without one when its placeholder says it all). */
    text?: string;
    /** It wants some text: the box's placeholder and name. */
    field?: string;
    /** The text the box starts with. */
    value?: string;
    /** The answer button. */
    ok: string;
    cancel?: string;
    /** The answer can't be taken back easily (leaving the game): a red button. */
    danger?: boolean;
    /**
     * With no text box the focus goes to Cancel (the default), so Enter or Space presses the harmless choice (never the
     * host's Enter, which gives points), and Esc there cancels. False leaves the keys where they were, for a question
     * whose answer is a harmless step.
     */
    focusCancel?: boolean;
    /**
     * Its answers may be cut short (…) where what it's in is narrow (the panel's confirmation strip on a phone): each
     * one is named in full in its tooltip, and an answer's ▶ stays ("Go to <a long round name> ▶").
     */
    fit?: boolean;
    /** A second answer, between Cancel and the answer button (Leave: "Discard & leave" beside "Keep & leave"). */
    alt?: string;
    onalt?: () => void;
    /** The second answer can't be taken back (Discard & leave): red words, set apart from the answer button. */
    altDanger?: boolean;
    /**
     * More answers, after `alt`, before the answer button (▶ Play's Start: ▶ Resume it instead, 📱 Start the room);
     * `strong`: the one to press, filled.
     */
    alts?: { label: string; onclick: () => void; strong?: boolean }[];
    /** The answer button isn't the one to press (another answer is `strong`): a plain one, not filled. */
    plain?: boolean;
    /** The box takes a number of 0 or more (a price, how many are left): a spin box. */
    number?: boolean;
    /** The box may be left blank: that's an answer too (the shop's stock: unlimited). */
    blankOk?: boolean;
    /** The box's placeholder, when it isn't its name (`field`). */
    placeholder?: string;
    /** Answered (with the text typed, trimmed). */
    onok: (text: string) => void;
    oncancel: () => void;
  } = $props();

  let typed = $state(untrack(() => value));
  /** The host has typed in the box: it's theirs from then on. */
  let touched = false;
  // Until then it goes with the text it starts with (a score that changes while ✎ Set the score… asks: a plain Enter
  // there must not put the old one back), selected again if the keys are in it.
  $effect(() => {
    const now = value;
    untrack(() => {
      if (touched || typed === now) return;
      typed = now;
      void tick().then(() => document.activeElement === box && box?.select());
    });
  });
  let box = $state<HTMLInputElement>();
  let cancelBtn = $state<HTMLButtonElement>();
  /** What had the keys when it asked (🚪 Exit, Next: <round> ▶…): Cancel gives them back there. */
  let opener: HTMLElement | null = null;
  // Into the box, with the text it starts with selected so typing replaces it. (Not `autofocus`: that leaves the focus
  // on the button that asked, where typing would reach the host's shortcuts.)
  onMount(() => {
    const a = document.activeElement;
    // (Not another question's Cancel: a question asked again in its place keeps the first one's opener out of reach.)
    opener = a instanceof HTMLElement && a !== document.body && !a.closest('.ia') ? a : null;
    if (box) box.select();
    else if (focusCancel) cancelBtn?.focus();
  });
  /**
   * Cancelled: the keys go back to what asked, not to the first button of the panel around (which may be one that
   * changes the game), unless the cancel put them somewhere itself.
   */
  function cancelled(): void {
    const back = opener;
    oncancel();
    void tick().then(() => {
      const at = document.activeElement;
      if (at && at !== document.body && at.isConnected) return;
      if (back?.isConnected && !back.closest('[inert]') && !back.matches(':disabled')) back.focus({ preventScroll: true });
    });
  }
  const blank = $derived(field !== undefined && !blankOk && !typed.trim());
  /**
   * A click right after the question shows (the second half of the double-click that asked it) isn't the answer: its
   * answers count once this is on (data-ready, for screen tests to wait on).
   */
  let ready = $state(false);
  onMount(() => {
    const t = setTimeout(() => (ready = true), 400);
    return () => clearTimeout(t);
  });

  /** The answer's words apart from its ▶, so a long name can be cut short, never its ▶ (the words read the same). */
  const okWords = $derived(ok.endsWith(' ▶') ? ok.slice(0, -2) : null);

  function answer(): void {
    if (!blank) onok(typed.trim());
  }
</script>

<!-- Esc on any of its buttons cancels, as on Cancel, and goes no further: the host's Esc would close the clue under it.
     (In the box, Esc cancels too: below. Inside a window, the window's own Esc comes first.) -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  class="ia"
  role="group"
  aria-label={text ?? field}
  data-ask
  data-ready={ready || undefined}
  onkeydown={(e) => {
    if (e.key !== 'Escape' || !(e.target instanceof HTMLButtonElement)) return;
    e.stopPropagation();
    e.preventDefault();
    cancelled();
  }}
>
  {#if text}<span class="ask">{text}</span>{/if}
  {#if field !== undefined}
    <input
      bind:this={box}
      type={number ? 'number' : 'text'}
      class:n={number}
      min={number ? 0 : undefined}
      value={typed}
      oninput={(e) => ((touched = true), (typed = e.currentTarget.value))}
      placeholder={placeholder ?? field}
      aria-label={field}
      onkeydown={(e) => {
        // (Its default is held back: a question asked again in its place, keys on its Cancel, isn't pressed by it.)
        if (e.key === 'Enter') {
          e.preventDefault();
          answer();
        } else if (e.key === 'Escape') cancelled();
      }}
    />
  {/if}
  <button
    class="small ghost"
    bind:this={cancelBtn}
    title={fit ? cancel : undefined}
    onclick={cancelled}
    onkeydown={(e) => {
      // The keys stay here: Enter or Space presses Cancel (never reaching the host's shortcuts). Esc: the group's.
      if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
    }}>{cancel}</button
  >
  {#if alt && onalt}
    <button class="small ghost" class:danger={altDanger} class:apart={altDanger} title={fit ? alt : undefined} onclick={() => ready && onalt()}>{alt}</button>
  {/if}
  {#each alts as a (a.label)}
    <button class="small {a.strong ? 'primary' : 'ghost'}" title={fit ? a.label : undefined} onclick={() => ready && a.onclick()}>{a.label}</button>
  {/each}
  <button class="small {danger ? 'bad' : plain ? '' : 'primary'}" disabled={blank} title={fit ? ok : undefined} onclick={() => ready && answer()}
    >{#if okWords !== null}<span class="words">{`${okWords} `}</span>▶{:else}{ok}{/if}</button
  >
</div>

<style>
  .ia {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .ask {
    color: var(--warn);
    font-weight: 600;
    font-size: 12px;
  }
  input {
    flex: 1 1 160px;
    min-width: 100px;
    max-width: 320px;
    padding: 2px 6px;
  }
  input.n {
    flex: 0 0 90px;
    min-width: 0;
  }
  /* (A gap between it and Keep & leave, so a slip for one never presses the other.) */
  .apart {
    margin-right: 10px;
  }
</style>
