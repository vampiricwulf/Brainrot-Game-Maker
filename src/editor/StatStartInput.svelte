<!--
  One player's own starting value for one stat ("all mammals start with 4 gold"), as the pre-game 👥 Players shows it
  under their row (± Starting values). Blank (or the stat's own choice) is the stat's Start, its grey hint: `onset`
  gets `undefined` then, and the player's own value goes. The box is the stat's kind: a number, words, Yes/no or tags.
-->
<script lang="ts">
  import type { StatField, StatValue } from '../lib/model';

  let {
    field,
    value,
    label,
    onset,
  }: {
    field: StatField;
    /** The player's own starting value (left out: the stat's Start). */
    value: StatValue | undefined;
    /** What a screen reader hears: "Ann starting HP". */
    label: string;
    onset: (v: StatValue | undefined) => void;
  } = $props();

  /** Tags are typed as a list, "poisoned, cursed" (read when the box is left, so a comma being typed stays put). */
  const tagList = (v: string): string[] => [
    ...new Set(
      v
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ];
</script>

<label class="start" title="Where this player starts {field.name} (blank: the stat’s Start, the same for everyone)">
  <span class="name" dir="auto">{field.symbol ? `${field.symbol} ` : ''}{field.name}</span>
  {#if field.type === 'number'}
    <input
      type="number"
      class="n"
      placeholder={String(field.start ?? 0)}
      value={typeof value === 'number' ? value : ''}
      oninput={(e) => {
        const v = e.currentTarget.value;
        if (v === '') onset(undefined);
        else if (Number.isFinite(+v)) onset(+v);
      }}
      aria-label={label}
      data-start-stat={field.id}
    />
  {:else if field.type === 'text'}
    <input
      placeholder={String(field.start ?? '')}
      value={typeof value === 'string' ? value : ''}
      oninput={(e) => {
        // Emptied: their own value goes (they start with the stat's, the box's grey hint).
        const v = e.currentTarget.value;
        onset(v === '' ? undefined : v);
      }}
      aria-label={label}
      data-start-stat={field.id}
    />
  {:else if field.type === 'checkbox'}
    <select
      value={value === undefined ? '' : value ? 'yes' : 'no'}
      onchange={(e) => {
        const v = e.currentTarget.value;
        onset(v === '' ? undefined : v === 'yes');
      }}
      aria-label={label}
      data-start-stat={field.id}
    >
      <option value="">({field.start === true ? 'yes' : 'no'})</option>
      <option value="yes">Yes</option>
      <option value="no">No</option>
    </select>
  {:else}
    <input
      placeholder={Array.isArray(field.start) ? field.start.join(', ') : ''}
      value={Array.isArray(value) ? value.join(', ') : ''}
      onchange={(e) => {
        const v = e.currentTarget.value;
        onset(v.trim() ? tagList(v) : undefined);
      }}
      aria-label={label}
      data-start-stat={field.id}
    />
  {/if}
</label>

<style>
  .start {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
  }
  .name {
    color: var(--muted);
    max-width: 14ch;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .n {
    width: 64px;
  }
  input:not(.n) {
    width: 120px;
  }
</style>
