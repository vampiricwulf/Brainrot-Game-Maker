<!--
  A list of tokens to pick from that ends with ＋ New token… (docs/HOST-UX-SPEC.md 2.4): the 💠 New token box, made in
  place and picked at once, as a shop list's ＋ New shop… is. A button's 💠 Give or take tokens, a 🎁 reward's, a pile's
  token. Its own lines before the tokens (no token yet, a deleted one) are its home's (`head`).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { StatField } from '../lib/model';
  import { tokenDraft, type TokenDraft } from '../lib/newtoken';
  import { tokenHeading } from '../lib/visibility';
  import { makeToken } from './prizetoken';
  import TokenPop from './TokenPop.svelte';

  let {
    value,
    tokens,
    onpick,
    label = 'Token',
    head,
    labelOf = tokenHeading,
    draft = tokenDraft,
    canMake = true,
    disabled = false,
  }: {
    /** The token picked (or a value of `head`'s). */
    value: string | undefined;
    /** The tokens it lists, in order. */
    tokens: StatField[];
    /** A pick: a token's id (a new one's too, in the step that makes it), or a value of `head`'s. */
    onpick: (value: string) => void;
    /** Its aria-label. */
    label?: string;
    /** Lines before the tokens (<option>s). */
    head?: Snippet;
    /** A token's words in the list. */
    labelOf?: (f: StatField) => string;
    /** How the box opens (a bare name's, by default). */
    draft?: () => TokenDraft;
    /** ＋ New token… is offered (not where the panel is on stream, one window). */
    canMake?: boolean;
    disabled?: boolean;
  } = $props();

  /** The line's value: no token's id. */
  const NEW = '+new-token';
  let sel = $state<HTMLSelectElement>();
  let making = $state(false);

  function made(d: TokenDraft, had?: StatField): void {
    making = false;
    makeToken(d, `New token “${d.name.trim()}”`, (f) => onpick(f.id), had);
  }
</script>

<select
  bind:this={sel}
  value={value ?? ''}
  aria-label={label}
  {disabled}
  onchange={(e) => {
    const v = e.currentTarget.value;
    if (v !== NEW) return onpick(v);
    // (The pick stays as it was until the box makes one.)
    e.currentTarget.value = value ?? '';
    making = true;
  }}
>
  {@render head?.()}
  {#each tokens as f (f.id)}<option value={f.id}>{labelOf(f)}</option>{/each}
  {#if canMake}<option value={NEW} title="A new token, made here and picked">＋ New token…</option>{/if}
</select>
{#if making}
  <TokenPop draft={draft()} anchor={sel} onmake={made} oncancel={() => (making = false)} />
{/if}
