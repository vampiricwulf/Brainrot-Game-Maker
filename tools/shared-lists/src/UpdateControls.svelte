<!--
  A newer version is out: what this copy can do about it. The desktop app updates itself in place (it downloads the new
  .exe, checks its signature and name, keeps the comparison and restarts into it); a copy that can't (no key built in)
  offers the .exe to download, and the page offers the new shared-lists.html (a page can't replace its own file: ⓘ About
  then says what to do with it). In the notice under the header (`notice`: the versions are in the long words, which a
  small window leaves out) and in ⓘ About.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { inTauri } from './lib/net';
  import { pick, type Release } from './lib/update';
  import { canSelfUpdate, installUpdate, restartApp, settleHeld, update } from './lib/update.svelte';

  let {
    release,
    notice = false,
    busy,
    saveNow,
    say,
    go,
    showSteps,
  }: {
    release: Release;
    notice?: boolean;
    /** Lists or details are being read: a restart would cut them off. */
    busy: boolean;
    /** Keeps the comparison now (not a moment after, as every change is). */
    saveNow: () => Promise<void>;
    say: (text: string, bad?: boolean) => void;
    go: (e: MouseEvent, url: string) => void;
    /** Opens ⓘ About on its Updates row, where the page's steps show. */
    showSteps: () => void;
  } = $props();

  const desktop = inTauri();
  let selfUpdate = $state(false);
  onMount(() => void canSelfUpdate().then((ok) => (selfUpdate = ok)));

  const files = $derived(pick(release));
  const ready = $derived(update.installed === release.version);

  async function install(): Promise<void> {
    const { exe, sig } = files;
    if (!exe || !sig) return;
    settleHeld(release);
    update.status = 'installing';
    update.failed = '';
    try {
      // Already in place (the restart failed last time): only the restart is left.
      if (update.installed !== release.version) {
        await installUpdate(exe, sig);
        update.installed = release.version;
      }
      // Lists being read would be cut off: no restart by itself. The button says ⟳ Restart into it.
      if (busy) {
        update.status = 'available';
        say(`Version ${release.version} is ready: ⟳ Restart into it once the lists are read.`);
        return;
      }
      await saveNow();
      await restartApp();
    } catch (err) {
      update.status = 'available';
      const why = typeof err === 'string' ? err : err instanceof Error ? err.message : '';
      const msg =
        update.installed === release.version
          ? `Version ${release.version} is in place, but Shared Lists didn’t restart${why ? ` (${why})` : ''}. Press Restart again, or close the app and open it.`
          : why || 'The update didn’t install.';
      update.failed = msg;
      say(msg, true);
    }
  }

  /** The page: the new file opens in a new tab (the link's own doing), and ⓘ About says what to do with it. */
  function download(): void {
    settleHeld(release);
    update.downloading = release.version;
    showSteps();
  }
</script>

{#if desktop && selfUpdate && files.exe && files.sig}
  <button
    class="primary"
    class:in-notice={notice}
    onclick={install}
    disabled={update.status === 'installing'}
    title={ready
      ? 'Keeps the comparison and restarts into the new version'
      : 'Downloads it, checks it’s the real thing, keeps the comparison and restarts the app'}
    data-test="update-install"
  >
    {#if update.status === 'installing'}Updating…{:else if ready}⟳ Restart<span class="long">{` into ${release.version}`}</span>{:else}⬆ Update<span
        class="long">{` to ${release.version}`}</span
      >{/if}
  </button>
{:else if desktop}
  {@const url = files.exe ?? release.page}
  <a
    class="button primary"
    class:in-notice={notice}
    href={url}
    target="_blank"
    rel="noreferrer"
    onclick={(e) => (settleHeld(release), go(e, url))}
    title="Put the downloaded .exe in place of this one"
    data-test="update-download">⬇ Download<span class="long">{` ${release.version}`}</span></a
  >
{:else}
  <a
    class="button primary"
    class:in-notice={notice}
    href={files.html ?? release.page}
    target="_blank"
    rel="noreferrer"
    onclick={download}
    title="Save it in place of this file (same name and folder) and open that: the comparison kept here comes along"
    data-test="update-download">⬇ Download<span class="long">{` ${release.version}`}</span></a
  >
{/if}

<style>
  /* A link that downloads, looking like the page's buttons (app.css's button.primary). */
  .button {
    display: inline-block;
    border: 1px solid var(--accent);
    border-radius: 6px;
    padding: 5px 10px;
    background: var(--accent);
    color: #0b1020;
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
  }
  .button:hover {
    filter: brightness(1.1);
  }
  button,
  .button {
    flex: none;
    white-space: nowrap;
  }
  .in-notice {
    padding: 2px 8px;
  }
</style>
