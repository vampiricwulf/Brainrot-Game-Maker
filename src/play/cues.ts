// Playing the game's sound cues: the host starts a cue through the live state (live.sound), and the window that plays
// the game's sound finds its file here, a built-in one (made once per window) or an audio file of the game.
import { mediaUrls } from '../lib/media.svelte';
import { isLong, playSound, type Live, type SoundCue, type SoundRole } from '../lib/live';
import { registerMedia, unregisterMedia, updateMedia, type MediaHandle, type MediaRole, type MediaState } from '../lib/mediactl.svelte';
import type { Game } from '../lib/model';
import { BUILTIN, cueMedia, cueVolume, cueWav, hasBuiltin, type CueKey } from '../lib/sounds';

const builtinUrls = new Map<CueKey, string>();

/** Where a sound's file is: a built-in sound (`builtin:right`) or one of the game's audio files. */
export function soundUrl(media: string | undefined): string | undefined {
  if (!media) return undefined;
  if (!media.startsWith(BUILTIN)) return mediaUrls[media];
  const key = media.slice(BUILTIN.length) as CueKey;
  if (!hasBuiltin(key)) return undefined;
  let url = builtinUrls.get(key);
  // Named after the cue (…#right), which the browser ignores: it tells them apart in the dev tools and the tests.
  if (!url) builtinUrls.set(key, (url = `${URL.createObjectURL(new Blob([cueWav(key)], { type: 'audio/wav' }))}#${key}`));
  return url;
}

/** A game's audio file is loaded here (a cue whose file isn't plays its built-in sound). */
export const loaded = (id: string): boolean => !!mediaUrls[id];

/** What a cue plays in this window: as cueMedia, with a file that isn't loaded counted as missing. */
export const cueHere = (game: Game, key: CueKey): string | undefined => cueMedia(game, key, loaded);

/**
 * Play a cue on stream (short cues overlap; `cut` stops what's playing first), at its volume. A cue switched off in
 * 🔊 Sounds does nothing. `role`: what its row in Playing now is called, should it be long (SoundCue.role).
 */
export function playCue(live: Live, game: Game, key: CueKey, cut = false, role?: SoundRole): void {
  const media = cueHere(game, key);
  // The audience window plays it: should it not have the file loaded, it plays the built-in sound, as here.
  if (media) playSound(live, media, cut, cueVolume(game, key), hasBuiltin(key) ? BUILTIN + key : undefined, role);
  else if (cut) live.sound = null;
}

/** What a long cue's row in Playing now is called (never its file's name, nor what set it off). */
export const CUE_ROW: Record<SoundRole, string> = { intro: '🎵 Intro music', think: '🎵 Think music', sound: '🔊 Sound' };

/** The cue is playing a file of the game's here: not a built-in sound, nor the built-in one it fell back to (`failed`). */
export const ownFile = (c: SoundCue, failed: boolean): boolean => !failed && !c.media.startsWith(BUILTIN) && !!soundUrl(c.media);

export interface CueRowOpts {
  cue: SoundCue;
  /** The window's role (only the window that plays the game's sound has cues). */
  role: MediaRole;
  /** It plays a file of the game's (ownFile): a built-in sound never gets a row. */
  file: boolean;
  /** ■: the cue ends (it leaves the list, as if it had ended). */
  done: (nonce: string) => void;
}

/**
 * Svelte action on a cue's <audio>: a long one gets a row in the host panel's Playing now (spec MERGES-2 §P.4), the
 * round intro's and the Final's think music at once, any other once its length is known (live.ts isLong). Its row has
 * ⏸/▶, volume and ■ (it ends); it goes when the cue does (ended, cut off, stopped) or falls back to a built-in sound.
 */
export function cueRow(node: HTMLAudioElement, opts: CueRowOpts) {
  let o = opts;
  let on = false;
  const id = `cue:${o.cue.nonce}`;
  const state = (): MediaState => ({
    label: CUE_ROW[o.cue.role ?? 'sound'],
    kind: 'cue',
    paused: node.paused,
    time: 0,
    duration: Number.isFinite(node.duration) ? node.duration : 0,
    volume: node.volume,
    muted: false,
    loop: false,
  });
  const handle: MediaHandle = {
    play: () => void node.play().catch(() => {}),
    pause: () => node.pause(),
    setVolume: (v) => (node.volume = Math.max(0, Math.min(1, v))),
    stop: () => o.done(o.cue.nonce),
    // (A cue's row has no seek, mute or loop.)
    seek: () => {},
    setMuted: () => {},
    setLoop: () => {},
  };
  const check = (): void => {
    const role = o.cue.role;
    const long = role === 'intro' || role === 'think' || (node.readyState >= 1 && isLong(o.cue, node.duration));
    const want = o.file && o.role !== 'mirror' && long;
    if (want && !on) {
      on = true;
      registerMedia(id, o.role, handle, state());
    } else if (!want && on) {
      on = false;
      unregisterMedia(id);
    }
  };
  // (Only what its row shows: playing or not, and how loud. Never the time: it has no seek bar.)
  const report = (): void => void (on && updateMedia(id, { paused: node.paused, volume: node.volume }));
  const events = ['play', 'pause', 'volumechange'] as const;
  node.addEventListener('loadedmetadata', check);
  for (const e of events) node.addEventListener(e, report);
  check();
  return {
    update(next: CueRowOpts) {
      o = next;
      check();
    },
    destroy() {
      node.removeEventListener('loadedmetadata', check);
      for (const e of events) node.removeEventListener(e, report);
      if (on) unregisterMedia(id);
      on = false;
    },
  };
}
