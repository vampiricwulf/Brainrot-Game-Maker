<!--
  The audience window (#audience): a clean, control-free view for OBS window capture. With `scores`, the scores-only
  window (#audience-scores): just the score plates and the countdown, for a lower third (no sound plays there).
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { registerBlob, registerLinks } from '../lib/media.svelte';
  import type { Game, Session } from '../lib/model';
  import { newLive, type Live } from '../lib/live';
  import { newSession } from '../lib/session';
  import { CHANNEL_NAME, SCORES_PARAM, applyGamePatch, audienceTitle, syncTarget, type AudienceMsg, type ChannelMsg, type HostMsg } from '../lib/sync.svelte';
  import { inTauri, toggleFullscreen } from '../lib/platform';
  import { applyLocal, forgetStageMedia, localMedia, onLocalMediaChange } from '../lib/mediactl.svelte';
  import { onSoundReport, playChime, setAudioOut, watchSinks } from '../lib/audioout.svelte';
  import { registerGameFonts } from '../lib/fonts';
  import Stage from '../lib/Stage.svelte';
  import AudienceView from '../play/AudienceView.svelte';
  import WindowControls from './WindowControls.svelte';
  import ScoresView from '../play/ScoresView.svelte';
  import { STAGE_KEYS } from '../lib/theme';
  import { holdWakeLock } from '../lib/wakelock';
  import { hoverReveal } from '../lib/hoverreveal';

  let { scores = false }: { scores?: boolean } = $props();

  let game = $state<Game | null>(null);
  let session = $state<Session | null>(null);
  let live = $state<Live>(newLive());
  let status = $state<'waiting' | 'connected' | 'no-host' | 'host-left'>('waiting');
  /**
   * The window's chrome shows (src/lib/hoverreveal.ts): only while the mouse is over it and moved in the last moments,
   * as it's on stream. One timer for all of it: the cursor, the "Host window closed" notice and, in the desktop app,
   * the ✕ and the strip to drag the window by (WindowControls), so they come and go together.
   */
  let shown = $state(false);
  onMount(() => {
    const reveal = hoverReveal((v) => (shown = v));
    const onmove = (e: MouseEvent) => reveal.move(e.screenX, e.screenY);
    const onleave = () => reveal.leave();
    window.addEventListener('mousemove', onmove);
    document.documentElement.addEventListener('mouseleave', onleave);
    return () => {
      window.removeEventListener('mousemove', onmove);
      document.documentElement.removeEventListener('mouseleave', onleave);
      reveal.dispose();
    };
  });
  // Browsers only allow sound autoplay after the user has clicked this window once. The desktop app
  // starts its windows with autoplay allowed (WebView2's --autoplay-policy=no-user-gesture-required).
  // Remembered for this window (its session storage), so the host isn't asked again for a window already clicked; a
  // sound it blocks after all asks again (blockedSince).
  const ACTIVATED_KEY = 'brainrot.audience.activated';
  function remembered(): boolean {
    try {
      return sessionStorage.getItem(ACTIVATED_KEY) === '1';
    } catch {
      return false;
    }
  }
  function remember(): void {
    try {
      sessionStorage.setItem(ACTIVATED_KEY, '1');
    } catch {
      /* asked again after a reload */
    }
  }
  let activated = $state(inTauri() || !!navigator.userActivation?.hasBeenActive || remembered());
  /** A game sound was blocked since this window last told the host it may play sound. */
  let blockedSince = $state(false);

  // Talk to the host through window.opener when there is one; otherwise (e.g. a window the desktop app
  // created itself) through a BroadcastChannel. Only one link is used so nothing is handled twice.
  let channel: BroadcastChannel | null = null;
  function send(msg: AudienceMsg): void {
    if (window.opener) window.opener.postMessage(msg, syncTarget());
    else channel?.postMessage({ from: 'audience', msg } satisfies ChannelMsg);
  }
  /** The scores window says its host page's key (from its address): a reloaded host page takes back only that one. */
  const hello = (): AudienceMsg =>
    scores ? { type: 'hello', scores: true, key: new URLSearchParams(location.search).get(SCORES_PARAM) ?? undefined } : { type: 'hello' };

  onMount(() => {
    const viaOpener = !!window.opener;
    // The scores window only talks to the host that opened it (on the channel, the host would take it for the audience window).
    if (!viaOpener && scores) {
      status = 'no-host';
      return;
    }
    if (!viaOpener) {
      try {
        channel = new BroadcastChannel(CHANNEL_NAME);
      } catch {
        channel = null;
      }
      if (!channel) {
        status = 'no-host';
        return;
      }
    }
    let rejoin: ReturnType<typeof setInterval> | undefined;
    // Out of the "Starting soon" card into a game (a new show, or one resumed): the stage videos' places from before are
    // forgotten, as the host's Play forgets its own. (Not as the card comes up: the items keep their places as they go.)
    const leavingPregame = (next: Live) => live.pregame && !next.pregame && forgetStageMedia();
    const handle = (m: HostMsg) => {
      switch (m?.type) {
        case 'game':
          game = m.game;
          // Files that play from their link never arrive as blobs.
          registerLinks(m.game);
          registerGameFonts(m.game);
          document.title = scores ? audienceTitle(m.game).replace(/Audience$/, 'Scores') : audienceTitle(m.game);
          status = 'connected';
          clearInterval(rejoin);
          break;
        case 'game-patch':
          // (Set in place, so only what shows the parts that changed is drawn again. A window with no game yet gets the
          // whole game after its hello.)
          if (!game) break;
          applyGamePatch(game, m.ops);
          if (m.ops.some(([path]) => path[0] === 'media' || path[0] === 'title')) {
            registerLinks(game);
            registerGameFonts(game);
            document.title = scores ? audienceTitle(game).replace(/Audience$/, 'Scores') : audienceTitle(game);
          }
          status = 'connected';
          clearInterval(rejoin);
          break;
        case 'session':
          session = m.session;
          break;
        case 'live':
          leavingPregame(m.live);
          live = m.live;
          break;
        case 'state':
          // (Both before the window draws again: one picture.)
          leavingPregame(m.live);
          session = m.session;
          live = m.live;
          break;
        case 'media':
          for (const it of m.items) registerBlob(it.id, it.blob);
          if (game) registerGameFonts(game);
          break;
        case 'media-cmd':
          applyLocal(m.cmd);
          break;
        case 'test-sound':
          playChime(m.nonce);
          break;
        case 'audio-out':
          setAudioOut(m, false);
          break;
        case 'bye':
          status = 'host-left';
          // The host page is going (a reload starts it with no stage video's place kept): this window's are forgotten
          // too, so the two copies of one coming back agree.
          forgetStageMedia();
          // The host page may be reloading: the scores window says it's here until the page answers, and so does an
          // audience window the page didn't open itself (the desktop app's), which a reloaded page only finds by its hello.
          if ((scores && viaOpener) || (!scores && !viaOpener)) {
            clearInterval(rejoin);
            rejoin = setInterval(() => send(hello()), 1500);
          }
          break;
        case 'ping':
          // A host page that reloaded found this window again: hello, and whether sound may play here. (The stage videos'
          // places are forgotten here as the host forgets its own at a hello: the two copies agree when one comes back.)
          forgetStageMedia();
          send({ type: 'hello' });
          send({ type: 'audience-event', event: { kind: 'activation', active: activated && !blockedSince } });
          // And the media showing here (hello clears the host's list; a paused video or a site's player doesn't report
          // itself again on its own).
          for (const [id, state] of Object.entries(localMedia)) send({ type: 'audience-event', event: { kind: 'media', id, state: $state.snapshot(state) } });
          break;
        case 'close':
          // (A window the page didn't open can't close itself: it says the host left instead.)
          window.close();
          status = 'host-left';
          break;
      }
    };
    const onmsg = (e: MessageEvent<HostMsg>) => {
      if (e.source === window.opener) handle(e.data);
    };
    // A close on the channel is for the audience window of the page that sent it: another page opened from disk (the
    // builder, an exported game) closing its own leaves this one up. (The desktop app's own window has another address
    // than its page, and is closed by the app anyway.)
    const forMe = (d: ChannelMsg & { from: 'host' }) => d.msg?.type !== 'close' || !d.page || d.page === location.href.split('#')[0] || inTauri();
    const onchannel = (e: MessageEvent<ChannelMsg>) => {
      if (e.data?.from === 'host' && forMe(e.data)) handle(e.data.msg);
    };
    if (viaOpener) window.addEventListener('message', onmsg);
    else channel!.addEventListener('message', onchannel);
    // Linked to its opener, it still hears the host close it on the channel: a reloaded host page no longer has a
    // handle on this window (Exit closes it all the same).
    let closer: BroadcastChannel | null = null;
    if (viaOpener && !scores) {
      try {
        closer = new BroadcastChannel(CHANNEL_NAME);
        closer.onmessage = (e: MessageEvent<ChannelMsg>) => e.data?.from === 'host' && e.data.msg?.type === 'close' && forMe(e.data) && handle(e.data.msg);
      } catch {
        closer = null;
      }
    }
    // No host answered on the channel: this window wasn't opened by a host.
    const noHost = setTimeout(() => status === 'waiting' && (status = 'no-host'), 4000);
    const onunload = () => send({ type: 'bye' });
    window.addEventListener('beforeunload', onunload);
    const offMedia = onLocalMediaChange((id, state) =>
      send({ type: 'audience-event', event: { kind: 'media', id, state: state ? $state.snapshot(state) : null } }),
    );
    // Sounds played or blocked here, and a missing output device: the host shows them.
    const offSound = onSoundReport((event) => {
      // A sound that played means this window may play sound (a browser can allow that before any click).
      if (event.kind === 'sound' && event.ok) {
        activated = true;
        blockedSince = false;
        remember();
      } else if (event.kind === 'sound' && event.reason === 'blocked') blockedSince = true;
      send({ type: 'audience-event', event });
    });
    const offSinks = watchSinks();
    send(hello());
    send({ type: 'audience-event', event: { kind: 'activation', active: activated } });
    return () => {
      window.removeEventListener('message', onmsg);
      window.removeEventListener('beforeunload', onunload);
      channel?.close();
      closer?.close();
      clearTimeout(noHost);
      clearInterval(rejoin);
      offMedia();
      offSound();
      offSinks();
    };
  });

  // Keys that don't count as a click (browsers ignore Esc and modifier keys).
  const NO_GESTURE = ['Escape', 'Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock'];

  /** The browser counted this click or key press, so this window may now play sound. */
  function allowsSound(e: Event): boolean {
    const ua = navigator.userActivation;
    if (ua) return ua.hasBeenActive;
    // Older browsers can't be asked: every other key counts.
    return !(e instanceof KeyboardEvent && NO_GESTURE.includes(e.key));
  }

  function activate(e: Event): void {
    if (!allowsSound(e)) return;
    // Already said so, unless a sound was blocked since (the host then asks for a click again).
    if (activated && !blockedSince) return;
    activated = true;
    blockedSince = false;
    remember();
    send({ type: 'audience-event', event: { kind: 'activation', active: true } });
  }

  /**
   * Every other key goes to the host, so the shortcuts (N, R, Ctrl+Z…) keep working after the host clicked this window.
   * Nothing shows here, and the browser's own keys stay out of the way (Alt+← going back, Space scrolling).
   */
  function forwardKey(e: KeyboardEvent): void {
    if (NO_GESTURE.includes(e.key) && e.key !== 'Escape') return;
    // (A held key's repeats say so: a held Enter mustn't run through a partner clue's steps from here either.)
    // (NumLock too: with it on, the number pad's digits pick players there as here.)
    const { key, code, shiftKey, ctrlKey, altKey, metaKey, repeat } = e;
    send({ type: 'key', key: { key, code, shiftKey, ctrlKey, altKey, metaKey, repeat, modifierNumLock: e.getModifierState('NumLock') } });
    if (!ctrlKey && !metaKey && !/^F\d+$/.test(key)) e.preventDefault();
  }

  /** The host page went away: what this window says (with the mouse over it, or before a game came). */
  const hostLeft = $derived(
    status !== 'host-left'
      ? ''
      : scores
        ? 'Host window closed. This window reconnects when the host page is open again.'
        : 'Host window closed. Reopen the audience window from the host to reconnect.',
  );

  const keyColor = $derived(game?.theme?.stageBg ? STAGE_KEYS[game.theme.stageBg] : undefined);

  // While it shows a game (the "Starting soon" card on), the screen stays awake (asked again when the window shows).
  const showing = $derived(!!game);
  $effect(() => (showing ? holdWakeLock() : undefined));

  /** A file dropped on this window is ignored: the browser would open it in place of the stream. */
  function ignoreFiles(e: DragEvent): void {
    if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
  }
</script>

<!-- A right-click (the host clicking to allow sound) never opens the browser's menu over the stream either. -->
<svelte:window
  ondragover={ignoreFiles}
  ondrop={ignoreFiles}
  oncontextmenu={(e) => e.preventDefault()}
  onkeydown={(e) => {
    // A key press (not Shift, Ctrl, Alt or Esc) counts as the click that allows sound, too.
    activate(e);
    if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey) return toggleFullscreen();
    forwardKey(e);
  }}
/>

<!-- A touch only counts once the finger lifts, hence pointerup too. -->
<!-- (The cursor too: it goes once the mouse is still, so it never shows on stream.) -->
<div
  class="aud"
  class:idle={!shown}
  style:background={keyColor}
  style:--letterbox={keyColor}
  ondblclick={toggleFullscreen}
  onpointerdown={activate}
  onpointerup={activate}
  role="presentation"
>
  {#if game && scores}
    <ScoresView {game} {session} {live} />
  {:else if game && (session || live.pregame)}
    <!-- The key under every screen too: what one doesn't paint while it fades or zooms in stays keyed (not black). -->
    <Stage background={keyColor}>
      <!-- Before Start the host sends no session yet: AudienceView shows its "Starting soon" card. -->
      <AudienceView {game} session={session ?? newSession(game)} {live} role="audience" />
    </Stage>
  {:else}
    <div class="msg">
      {#if status === 'no-host'}
        <div>
          <h1>{scores ? 'Scores window' : 'Audience window'}</h1>
          <p>Open this from the host's <b>{scores ? '▭ Scores window' : '📺 Audience'}</b> button in Play mode.</p>
          <p>In OBS, capture this window with <b>Window Capture</b> (a Browser source can't reach the host).</p>
        </div>
      {:else}
        <p>Waiting for the host…</p>
      {/if}
    </div>
  {/if}
  <!-- Browsers block sound until the window is clicked once: a small chip in the corner says so until then (the host
       sees it in the window and the OBS preview, without the stage dimmed); the click takes it away, and the host is
       told (✓ in ✅ Before you start). Top left: the join code is in the bottom right as players join. -->
  {#if (!activated || blockedSince) && !scores && status === 'connected'}
    <div class="activate" role="status" title="Browsers keep this window quiet until it's clicked once">🔊 Click to enable sound</div>
  {/if}
  <!-- The same: viewers keep the last picture, not a red bar (nothing's on stream before the game came, though). In the
       desktop app, with the mouse moving, it's in the strip to drag the window by, beside ✕. -->
  {#if hostLeft && (shown || !game) && !(inTauri() && shown)}
    <div class="banner">{hostLeft}</div>
  {/if}
  <!-- The desktop app's window has no frame: its ✕ and a strip to drag it by show while the mouse moves over it. -->
  {#if inTauri()}
    <WindowControls what={scores ? 'the scores window' : 'the audience window'} {shown} note={hostLeft} />
  {/if}
</div>

<style>
  .aud {
    position: fixed;
    inset: 0;
    background: #000;
  }
  /* (Over the tiles and plates too: their own cursors would show.) */
  .aud.idle,
  .aud.idle :global(*) {
    cursor: none !important;
  }
  .msg {
    display: grid;
    place-items: center;
    height: 100%;
    color: #aaa;
    text-align: center;
  }
  .activate {
    position: fixed;
    left: 10px;
    top: 10px;
    padding: 4px 10px;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.7);
    border: 1px solid rgba(245, 165, 36, 0.9);
    color: #fff;
    font-size: 13px;
    cursor: pointer;
  }
  .banner {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    padding: 6px;
    background: rgba(229, 72, 77, 0.9);
    color: #fff;
    text-align: center;
    font-size: 13px;
  }
</style>
