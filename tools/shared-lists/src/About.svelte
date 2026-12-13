<script lang="ts">
  // ⓘ About: the version, updates (Check for updates, the box that has it check on its own, what changed since this
  // version) and the source. A dialog of the browser's own, as Matches.svelte is.
  import { onMount, tick } from 'svelte';
  import UpdateControls from './UpdateControls.svelte';
  import { inTauri } from './lib/net';
  import { pick, RELEASES, REPO } from './lib/update';
  import { checkForUpdate, setAuto, update } from './lib/update.svelte';
  import { isNewer } from '../../../src/shared/semver';

  let {
    start,
    close,
    go,
    busy,
    saveNow,
    say,
  }: {
    /** Where it opens: at its top, on Updates, or on what's new. */
    start: 'top' | 'updates' | 'whats-new';
    close: () => void;
    go: (e: MouseEvent, url: string) => void;
    busy: boolean;
    saveNow: () => Promise<void>;
    say: (text: string, bad?: boolean) => void;
  } = $props();

  const desktop = inTauri();
  const SOURCE = `https://github.com/${REPO}/tree/main/tools/shared-lists`;

  let dialog = $state<HTMLDialogElement>();
  $effect(() => {
    if (dialog && !dialog.open) dialog.showModal();
  });
  /** Closed as the browser closes it (which says so: `close`), so the focus goes back where it was. */
  const shut = () => dialog?.close();

  /** The newest version offered. One the hourly check found shows here at once, while the notice waits for a still moment. */
  const newest = $derived(
    update.status === 'checking'
      ? null
      : ((update.held ?? (update.status === 'available' || update.status === 'installing' ? update.found : null))?.latest ?? null),
  );
  /** What changed in Shared Lists since this version (the held offer's, if there is one). */
  const shown = $derived(update.held ?? update.found);
  const steps = $derived(!!newest && update.downloading === newest.version);
  /** Releases came out since this one, but none changed Shared Lists. */
  const brainrotOnly = $derived(update.status === 'current' && !!update.found?.latest && isNewer(update.found.latest.version, __APP_VERSION__));

  /** When GitHub last answered: a time today, else the date. */
  function checkedWhen(at: number): string {
    const d = new Date(at);
    const today = d.toDateString() === new Date().toDateString();
    return today ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  let doneBtn = $state<HTMLButtonElement>();
  // The download was opened: its button gave way to the steps, and the keys go to their Done.
  $effect(() => {
    if (steps && doneBtn) doneBtn.focus();
  });

  onMount(async () => {
    if (start === 'top') return;
    await tick();
    dialog?.querySelector(start === 'updates' ? '#updates' : '#whats-new')?.scrollIntoView({ block: 'start' });
  });
</script>

<!-- (A click beside the box, on the dark around it, closes it: Esc and ✕ are how the keys do.) -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} aria-label="About Shared Lists" onclose={close} onclick={(e) => e.target === e.currentTarget && shut()} data-test="about">
  <div class="box">
    <header>
      <h2>About Shared Lists</h2>
      <button onclick={shut} aria-label="Close" title="Close (Esc)">✕</button>
    </header>
    <dl>
      <dt>Version</dt>
      <dd class="selectable" data-test="about-version">
        {__APP_VERSION__} ({desktop ? 'Windows desktop app' : 'single HTML file'}{__RELEASE__ ? '' : ', a test build'})
      </dd>

      <dt>Updates</dt>
      <dd id="updates" class="updates">
        <!-- (No white space in it between its parts: with nothing to say it is empty.) -->
        <span role="status" data-test="about-update"
          >{#if update.status === 'checking'}Checking…{:else if newest && update.status !== 'installing'}Version {newest.version} is out.{:else if brainrotOnly}✓
            Nothing new for Shared Lists: the releases since this one changed Brainrot Games Maker only.{:else if update.status === 'current'}✓ This is the
            newest version.{:else if update.status === 'failed'}{update.error}.{:else if update.status === 'idle' && !update.auto}Not checked on its own (the
            box below is off).{:else if update.status === 'idle' && !__RELEASE__}Not checked on its own (a test build).{/if}<!--
          -->{#if update.error && (update.status === 'available' || update.status === 'current')}{' '}<span
              class="muted">{update.error}.</span
            >{/if}<!--
          -->{#if update.checkedAt && update.status !== 'checking'}{' '}<span class="muted"
              >(checked {checkedWhen(update.checkedAt)})</span
            >{/if}</span
        >
        {#if update.failed}<span class="bad" data-test="about-failed">{update.failed}</span>{/if}
        {#if newest && steps}
          <p class="steps" data-test="update-steps">
            {pick(newest).html
              ? `Downloading ${newest.version} in a new tab.`
              : `${newest.version}’s page is open in a new tab: download shared-lists.html there.`} Then save it over your old Shared Lists file (same name, same
            folder) and open it. The comparison kept here comes along.
            <button bind:this={doneBtn} onclick={() => (update.downloading = '')} title="Put these steps away">Done</button>
          </p>
        {:else if newest}
          <span class="controls"><UpdateControls release={newest} {busy} {saveNow} {say} {go} showSteps={() => {}} /></span>
        {:else}
          <a href={`${RELEASES}/latest`} target="_blank" rel="noreferrer" onclick={(e) => go(e, `${RELEASES}/latest`)}>Latest release ↗</a>
        {/if}
        <button onclick={() => checkForUpdate(true)} disabled={update.status === 'checking' || update.status === 'installing'} data-test="about-check"
          >Check for updates</button
        >
      </dd>

      <dt>On its own</dt>
      <dd>
        <label class="auto"
          ><input type="checkbox" checked={update.auto} onchange={(e) => setAuto(e.currentTarget.checked)} data-test="about-auto" /> Check for updates when it starts,
          then every hour</label
        >
        <span class="muted small">(kept on this computer, not in the comparison or its file)</span>
      </dd>

      {#if newest && shown}
        <dt>What’s new</dt>
        <dd class="new">
          <h3 id="whats-new">What’s new in Shared Lists since {__APP_VERSION__}</h3>
          {#if shown.changes.length}
            <ul data-test="about-changes">
              {#each shown.changes as c, i (i)}
                <li><span class="muted">{c.version} · {c.section}</span> {c.text}</li>
              {/each}
            </ul>
          {/if}
          {#if !shown.complete}
            <p>
              More releases came out before these: their notes are <a href={RELEASES} target="_blank" rel="noreferrer" onclick={(e) => go(e, RELEASES)}
                >on GitHub ↗</a
              >
            </p>
          {/if}
          <p><a href={newest.page} target="_blank" rel="noreferrer" onclick={(e) => go(e, newest.page)}>The release on GitHub ↗</a></p>
        </dd>
      {/if}

      <dt>Source</dt>
      <dd><a href={SOURCE} target="_blank" rel="noreferrer" onclick={(e) => go(e, SOURCE)}>GitHub: {REPO} ↗</a></dd>
    </dl>
  </div>
</dialog>

<style>
  dialog {
    width: min(560px, calc(100vw - 24px));
    max-width: none;
    max-height: calc(100vh - 24px);
    padding: 0;
    background: var(--panel);
    color: var(--text);
    border: 1px solid var(--line);
    border-radius: 10px;
    overflow: hidden;
  }
  /* (The box inside scrolls, not the dialog: a click on its scroll bar would be a click beside the box, closing it.) */
  dialog[open] {
    display: flex;
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.6);
  }
  .box {
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow: auto;
    padding: 16px 18px;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
  }
  h2 {
    margin: 0;
    font-size: 17px;
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 10px 14px;
    margin: 14px 0 0;
  }
  dt {
    color: var(--muted);
  }
  dd {
    margin: 0;
    min-width: 0;
  }
  .updates {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
  }
  .updates [role='status'] {
    flex-basis: 100%;
  }
  .controls {
    display: inline-flex;
    gap: 6px;
  }
  .selectable {
    user-select: text;
  }
  .muted {
    color: var(--muted);
  }
  .small {
    font-size: 12px;
  }
  .bad {
    color: var(--bad);
    flex-basis: 100%;
  }
  .steps {
    margin: 0;
    flex-basis: 100%;
  }
  .steps button {
    margin-left: 6px;
  }
  .auto {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .auto input {
    margin: 0;
    accent-color: var(--accent);
  }
  .new h3 {
    margin: 0 0 6px;
    font-size: 14px;
  }
  .new ul {
    margin: 0 0 6px;
    padding-left: 18px;
  }
  .new li {
    margin-bottom: 4px;
  }
  .new p {
    margin: 0 0 4px;
  }
  /* A narrow window: each name over its value. */
  @media (max-width: 480px) {
    dl {
      grid-template-columns: 1fr;
      gap: 2px;
    }
    dd {
      margin-bottom: 8px;
    }
  }
</style>
