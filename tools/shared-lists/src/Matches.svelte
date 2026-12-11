<script lang="ts">
  // The pairs matched or suggested by name (a title with no MyAnimeList id, and another site's title that goes by the
  // same name or nearly): each can be answered "same" or "different", and the answer changed.
  import type { Decision, MatchSide, TitleMatch } from './lib/merge';
  import { entryUrl, SITE_SHORT, type Kind } from './lib/types';

  let {
    matches,
    answer,
    open,
    close,
  }: {
    matches: TitleMatch[];
    answer: (key: string, decision: Decision | null) => void;
    open: (e: MouseEvent, url: string) => void;
    close: () => void;
  } = $props();

  /** A dialog of the browser's own: the keys stay inside it, Esc closes it, and what was in focus has it again after. */
  let dialog = $state<HTMLDialogElement>();
  $effect(() => {
    if (dialog && !dialog.open) dialog.showModal();
  });
  /** Closed as the browser closes it (which says so: `close`), so the focus goes back where it was. */
  const shut = () => dialog?.close();

  // What still needs an answer first, then the nearest names.
  const sorted = $derived([...matches].sort((a, b) => Number(waiting(b)) - Number(waiting(a)) || b.score - a.score));

  const waiting = (m: TitleMatch) => !m.sure && m.decision === null;
  const about = (s: MatchSide) => [s.format, s.year].filter(Boolean).join(', ');
  const url = (kind: Kind, s: MatchSide) => entryUrl({ kind, ...s });

  function standing(m: TitleMatch): string {
    if (m.decision === 'same') return 'You said: same';
    if (m.decision === 'different') return 'You said: different';
    return m.sure ? 'Same name: taken as the same' : 'Suggested';
  }
</script>

<!-- (A click beside the box, on the dark around it, closes it: Esc and ✕ are how the keys do.) -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} aria-label="Titles matched by name" onclose={close} onclick={(e) => e.target === e.currentTarget && shut()} data-test="matches">
  <div class="box">
    <header>
      <h2>Titles matched by name</h2>
      <button onclick={shut} aria-label="Close" title="Close (Esc)">✕</button>
    </header>
    <p class="why">
      Most titles are matched by the sites’ own ids. These are the rest: a title one site has no MyAnimeList id for, next to another site’s title with the same
      name or one close to it. Your answers are kept, and saved with the comparison.
    </p>
    {#if !sorted.length}
      <p class="none">Nothing here: every shared title was matched by id.</p>
    {:else}
      <ul>
        {#each sorted as m (m.key)}
          <li class:waiting={waiting(m)} class:applied={m.applied} data-test="match">
            <div class="pair">
              {#each [m.a, m.b] as s (s.site + s.siteId)}
                <div>
                  <span class="site {s.site}">{SITE_SHORT[s.site]}</span>
                  <a href={url(m.kind, s)} target="_blank" rel="noopener noreferrer" onclick={(e) => open(e, url(m.kind, s))}>{s.title}</a>
                  <span class="about">{about(s)}</span>
                </div>
              {/each}
            </div>
            <div class="answer">
              <span class="state">{standing(m)}{m.score < 1 ? ` · ${Math.round(m.score * 100)}% alike` : ''}</span>
              <button class:on={m.applied} onclick={() => answer(m.key, m.sure ? null : 'same')} disabled={m.applied}>Same</button>
              <button class:on={m.decision === 'different'} onclick={() => answer(m.key, 'different')} disabled={m.decision === 'different'}>Different</button>
              {#if !m.sure && m.decision !== null}
                <button onclick={() => answer(m.key, null)} title="Forget this answer">Undo</button>
              {/if}
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</dialog>

<style>
  dialog {
    width: min(820px, calc(100vw - 24px));
    max-width: none;
    max-height: calc(100vh - 24px);
    padding: 0;
    background: var(--panel);
    color: var(--text);
    border: 1px solid var(--line);
    border-radius: 10px;
    overflow: hidden;
  }
  dialog[open] {
    display: flex;
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.6);
  }
  .box {
    flex: 1;
    min-height: 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    padding: 16px 18px;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  h2 {
    margin: 0;
    font-size: 17px;
  }
  .why,
  .none {
    color: var(--muted);
    margin: 8px 0 12px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    overflow: auto;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 12px;
    align-items: center;
    justify-content: space-between;
    padding: 8px 10px;
    border: 1px solid var(--line);
    border-left: 3px solid var(--line);
    border-radius: 6px;
    margin-bottom: 6px;
  }
  li.waiting {
    border-left-color: var(--warn);
  }
  li.applied {
    border-left-color: var(--good);
  }
  .pair {
    display: grid;
    gap: 3px;
    min-width: 0;
  }
  .about {
    color: var(--muted);
    font-size: 12px;
    margin-left: 4px;
  }
  .site {
    display: inline-block;
    width: 44px;
  }
  .answer {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    justify-content: flex-end;
    margin-left: auto;
  }
  .state {
    color: var(--muted);
    font-size: 12px;
    margin-right: 4px;
  }
  button.on {
    opacity: 1;
    border-color: var(--good);
    color: var(--good);
  }
</style>
