<!--
  Looping background music for RPG screens. A new track cross-fades in over the old one; the same track keeps
  playing without restarting when the party moves between screens that share it. Under the cover (K) it waits, and
  goes on after. It has a row in the host panel's Playing now (MERGES-2 §P.4), whose ⏸, volume and ■ the host sets in
  Live.music (`state`): it follows them here, a ■ silenced track until another one plays.
-->
<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import { playAndReport } from '../../lib/audioout.svelte';
  import { coverUp } from '../../lib/hold';
  import { MUSIC_VOLUME, type LiveMusic } from '../../lib/live';
  import { registerMedia, unregisterMedia, updateMedia, type MediaHandle, type MediaRole, type MediaState } from '../../lib/mediactl.svelte';

  let {
    src,
    media,
    from = 'map',
    music,
    role,
  }: {
    src: string | undefined;
    /** The track's media id (rpg.ts musicAt): what Live.music.off names. */
    media?: string;
    /** Whose track it is: the screen's own or its map's (its row's name). */
    from?: 'screen' | 'map';
    /** The host's say (Live.music): paused, how loud, the track silenced. */
    music?: LiveMusic;
    role: MediaRole;
  } = $props();
  const FADE_MS = 900;
  /** Its row in Playing now (one at a time: the track playing now). */
  const ROW = 'music';
  const players: HTMLAudioElement[] = [];
  let current: HTMLAudioElement | null = null;
  const covered = coverUp();
  /** The track the cover paused (or one that came in under it): it plays once the cover goes. */
  let held = false;
  const volume = $derived(music?.volume ?? MUSIC_VOLUME);
  const paused = $derived(!!music?.paused);
  /** ■: this track stays silent (no element plays) until another one does. */
  const url = $derived(media && music?.off === media ? undefined : src);
  /** Each element's fade in progress: a newer one (or the host's volume) stops an older one. */
  const fades = new WeakMap<HTMLAudioElement, number>();

  function fade(el: HTMLAudioElement, to: number, done?: () => void): void {
    const from = el.volume;
    const start = performance.now();
    const tok = (fades.get(el) ?? 0) + 1;
    fades.set(el, tok);
    const step = () => {
      if (fades.get(el) !== tok) return;
      const t = Math.min(1, (performance.now() - start) / FADE_MS);
      el.volume = Math.max(0, Math.min(1, from + (to - from) * t));
      if (t < 1) requestAnimationFrame(step);
      else done?.();
    };
    requestAnimationFrame(step);
  }

  /** It may play now: not under the cover, and not paused by the host. */
  const mayPlay = (): boolean => !covered() && !paused;
  function start(el: HTMLAudioElement): void {
    el.volume = 0;
    // Reported like any game sound: a block brings back "Click to enable sound" and tells the host.
    void playAndReport(el);
    fade(el, volume);
  }

  // ---------- Its row in Playing now ----------
  // (Reported only: the host's row writes Live.music, never a command to this element.)
  const handle: MediaHandle = {
    play: () => {},
    pause: () => {},
    seek: () => {},
    setVolume: () => {},
    setMuted: () => {},
    setLoop: () => {},
  };
  const label = $derived(from === 'screen' ? '🎵 Screen music' : '🎵 Map music');
  let listed = false;
  function report(): void {
    if (!current) {
      if (listed) unregisterMedia(ROW);
      listed = false;
      return;
    }
    const st: MediaState = { label, kind: 'music', paused: current.paused, time: 0, duration: 0, volume: current.volume, muted: false, loop: true };
    if (listed) updateMedia(ROW, st);
    else registerMedia(ROW, role, handle, st);
    listed = true;
  }
  /** What the element did (it played, paused, its volume moved): the row says so, only for the track playing now. */
  const onChange = (e: Event) => e.target === current && report();
  $effect(() => {
    void label;
    untrack(report);
  });

  $effect(() => {
    const u = url;
    if (current && current.dataset.src === (u ?? '')) return;
    const old = current;
    if (old)
      fade(old, 0, () => {
        old.pause();
        for (const e of ['play', 'pause'] as const) old.removeEventListener(e, onChange);
        players.splice(players.indexOf(old), 1);
      });
    current = null;
    if (!u) return void untrack(report);
    const el = new Audio();
    el.loop = true;
    el.volume = 0;
    el.src = u;
    el.dataset.src = u;
    for (const e of ['play', 'pause'] as const) el.addEventListener(e, onChange);
    players.push(el);
    current = el;
    untrack(report);
    held = untrack(covered);
    if (held || untrack(() => paused)) return;
    start(el);
  });

  $effect(() => {
    const c = covered();
    untrack(() => {
      if (c && current && !current.paused) {
        held = true;
        current.pause();
      } else if (!c && held) {
        held = false;
        // (A track the host paused stays paused after ▶ Back on.)
        if (current && !paused) start(current);
      }
    });
  });

  // The host's ⏸ / ▶ in Playing now (▶ under the cover waits for it).
  let pausedWas = untrack(() => paused);
  $effect(() => {
    const p = paused;
    untrack(() => {
      if (p === pausedWas) return;
      pausedWas = p;
      if (!current) return;
      if (p && !current.paused) current.pause();
      else if (!p && current.paused) {
        // (▶ under the cover: it starts on ▶ Back on.)
        if (covered()) held = true;
        else if (!held) start(current);
      }
    });
  });

  // The host's volume: at once (a slider), any fade in on its way stopped.
  let volumeWas = untrack(() => volume);
  $effect(() => {
    const v = volume;
    untrack(() => {
      if (v === volumeWas) return;
      volumeWas = v;
      if (!current || current.paused) return;
      fades.set(current, (fades.get(current) ?? 0) + 1);
      current.volume = v;
      report();
    });
  });

  // A track the browser blocked starts on the click (or key) that lets the window play sound: the same track goes on
  // across screens that share it, so nothing else would start it. (Not one the host paused: in one window every click
  // on the host panel is one.)
  onMount(() => {
    const retry = () => {
      if (current?.paused && !current.error && mayPlay() && !held) void playAndReport(current);
    };
    window.addEventListener('pointerup', retry);
    window.addEventListener('keydown', retry);
    return () => {
      window.removeEventListener('pointerup', retry);
      window.removeEventListener('keydown', retry);
    };
  });

  onDestroy(() => {
    for (const p of players) p.pause();
    if (listed) unregisterMedia(ROW);
    listed = false;
  });
</script>
