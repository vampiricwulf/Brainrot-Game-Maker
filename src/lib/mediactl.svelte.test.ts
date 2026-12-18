// The host's controls for a slide's media: which copy they reach when the audience window opens or closes mid-clue. And
// where a clue's media was, when its slide comes back: not for the editor's preview, nor one that hadn't started yet.
import { afterEach, describe, expect, it } from 'vitest';
import {
  applyLocal,
  forgetStageMedia,
  handover,
  keepsPlace,
  keyTarget,
  listed,
  localMedia,
  mediaScope,
  previewMediaScope,
  registerMedia,
  setMediaRole,
  sounding,
  stopAll,
  unregisterMedia,
  updateMedia,
  type MediaCmd,
  type MediaHandle,
  type MediaState,
} from './mediactl.svelte';

/** A stand-in element: its handle records what it was told (its volume and loop apart). */
function fake(): MediaHandle & { muted: boolean; volume?: number; loop?: boolean; calls: string[] } {
  const f = {
    muted: false,
    volume: undefined as number | undefined,
    loop: undefined as boolean | undefined,
    calls: [] as string[],
    play: () => f.calls.push('play'),
    pause: () => f.calls.push('pause'),
    seek: (t: number) => f.calls.push(`seek ${t}`),
    setVolume: (v: number) => (f.volume = v),
    setMuted: (m: boolean) => {
      f.muted = m;
      f.calls.push(m ? 'mute' : 'unmute');
    },
    setLoop: (l: boolean) => (f.loop = l),
  };
  return f;
}
const state = (s: Partial<MediaState> = {}): MediaState => ({
  label: 'Sound',
  kind: 'audio',
  paused: false,
  time: 0,
  duration: 0,
  volume: 1,
  muted: false,
  loop: false,
  ...s,
});

afterEach(() => {
  for (const id of Object.keys(localMedia)) unregisterMedia(id);
  mediaScope('');
  forgetStageMedia();
});

/** A clue's sound coming up (its length known once it loads): what its handle was told. */
function comesUp(id: string, s: Partial<MediaState> = {}): string[] {
  const h = fake();
  registerMedia(id, 'single', h, state(s));
  updateMedia(id, { duration: 8 });
  return h.calls;
}

describe('a media element changing role', () => {
  it('goes silent and ignores unmuting once the audience window opens (its copy has the sound)', () => {
    const h = fake();
    registerMedia('a', 'single', h, state());
    setMediaRole('a', 'mirror');
    expect(localMedia.a.role).toBe('mirror');
    expect(h.muted).toBe(true);
    applyLocal({ el: 'a', op: 'muted', value: false });
    expect(h.muted).toBe(true);
  });

  it('is the host’s to mute again once the audience window closes', () => {
    const h = fake();
    registerMedia('a', 'mirror', h, state({ muted: true }));
    applyLocal({ el: 'a', op: 'muted', value: false });
    expect(h.calls).not.toContain('unmute');
    setMediaRole('a', 'single');
    expect(localMedia.a.role).toBe('single');
    applyLocal({ el: 'a', op: 'muted', value: false });
    expect(h.calls).toContain('unmute');
  });

  it('notes where the host’s own copy was as the audience window opens (its copy goes on from there), and forgets it as it closes', () => {
    const h = fake();
    registerMedia('a', 'single', h, state());
    updateMedia('a', { duration: 8, time: 3, muted: true, volume: 0.3, loop: true });
    setMediaRole('a', 'mirror');
    expect(handover.get('a')).toMatchObject({ time: 3, paused: false, muted: true, volume: 0.3, loop: true });
    setMediaRole('a', 'single');
    expect(handover.has('a')).toBe(false);
    // Not one still waiting to play by itself (it does there, after its entrance), nor one not loaded yet.
    registerMedia('b', 'single', fake(), state({ duration: 8, waiting: true }));
    registerMedia('c', 'single', fake(), state());
    setMediaRole('b', 'mirror');
    setMediaRole('c', 'mirror');
    expect([...handover.keys()]).toEqual([]);
  });

  it('does nothing for media that isn’t there, or keeps its role', () => {
    const h = fake();
    setMediaRole('none', 'mirror');
    expect(localMedia.none).toBeUndefined();
    registerMedia('a', 'single', h, state());
    setMediaRole('a', 'single');
    expect(h.calls).toEqual([]);
  });
});

describe('the editor’s ▶ Preview after a game left mid-clue', () => {
  it('plays from the start and keeps nothing, and the game’s clip is still where it was for Resume', () => {
    mediaScope('clue:0.0.0');
    comesUp('a');
    updateMedia('a', { time: 2.5, paused: true });
    unregisterMedia('a');
    // ▶ Preview of that clue, or any other slide: from the start.
    const end = previewMediaScope();
    expect(comesUp('a')).toEqual([]);
    updateMedia('a', { time: 5 });
    // ■ Stop: its own media goes after the scope is back.
    end();
    unregisterMedia('a');
    // Resume: the game's clip paused where the host left it, not where the preview was.
    mediaScope('clue:0.0.0');
    expect(comesUp('a').filter((c) => !c.endsWith('mute'))).toEqual(['seek 2.5', 'pause']);
  });

  it('two at once (the theme import dialog’s preview over 🎨 Theme’s): the game’s clip is still where it was, whichever stops first', () => {
    for (const outerFirst of [false, true]) {
      mediaScope('clue:0.0.0');
      comesUp('a');
      updateMedia('a', { time: 2.5, paused: true });
      unregisterMedia('a');
      const outer = previewMediaScope();
      const inner = previewMediaScope();
      expect(comesUp('a')).toEqual([]);
      unregisterMedia('a');
      if (outerFirst) {
        outer();
        inner();
      } else {
        inner();
        outer();
      }
      mediaScope('clue:0.0.0');
      expect(comesUp('a').filter((c) => !c.endsWith('mute'))).toEqual(['seek 2.5', 'pause']);
      unregisterMedia('a');
      mediaScope('');
    }
  });
});

describe('a clue’s clip when its slide comes back (R, R)', () => {
  it('is at the volume and looping as the host left it, as well as where it was', () => {
    mediaScope('clue:0.0.0');
    comesUp('a');
    updateMedia('a', { time: 2, paused: true, volume: 0.2, loop: true });
    unregisterMedia('a');
    const h = fake();
    registerMedia('a', 'single', h, state());
    expect([h.volume, h.loop, localMedia.a.volume, localMedia.a.loop]).toEqual([0.2, true, 0.2, true]);
  });
});

describe('a clip that plays by itself, still waiting for its entrance', () => {
  it('starts afresh when its slide comes back (it isn’t kept as paused at 0:00)', () => {
    mediaScope('clue:0.0.0');
    comesUp('a', { paused: true, waiting: true });
    unregisterMedia('a');
    expect(comesUp('a', { paused: true, waiting: true })).toEqual([]);
    // Once it has started (or the host paused it), it comes back where it was.
    updateMedia('a', { waiting: false, time: 1, paused: true });
    unregisterMedia('a');
    expect(comesUp('a').filter((c) => !c.endsWith('mute'))).toEqual(['seek 1', 'pause']);
  });
});

describe('a stage video when its screen comes back', () => {
  const stageVideo = { kind: 'video', stage: true, paused: true } as const;
  /** Played to 3 s and its screen gone (or Undo took it off). */
  function playedAndGone(id: string): void {
    comesUp(id, stageVideo);
    updateMedia(id, { paused: false, time: 3 });
    unregisterMedia(id);
  }
  const unmuted = (calls: string[]) => calls.filter((c) => !c.endsWith('mute'));

  it('is back where it was, paused, on the board (scope ""), and across another screen', () => {
    playedAndGone('s');
    expect(unmuted(comesUp('s', stageVideo))).toEqual(['seek 3', 'pause']);
    // A clue opened and closed meanwhile: still kept.
    playedAndGone('t');
    mediaScope('clue:0.0.0');
    mediaScope('');
    expect(unmuted(comesUp('t', stageVideo))).toEqual(['seek 3', 'pause']);
  });

  it('plays at once when the host plays it right after it is put back: nothing pauses it again', () => {
    playedAndGone('s');
    const h = fake();
    registerMedia('s', 'single', h, state(stageVideo));
    updateMedia('s', { duration: 8 });
    applyLocal({ el: 's', op: 'play' });
    expect(h.calls.at(-1)).toBe('play');
    h.calls.length = 0;
    updateMedia('s', { paused: false });
    expect(h.calls).not.toContain('pause');
  });

  it('keeps nothing of a slide’s clip on the board, one still waiting, or after forgetStageMedia', () => {
    comesUp('c', { kind: 'video', paused: true });
    updateMedia('c', { paused: false, time: 3 });
    unregisterMedia('c');
    expect(comesUp('c', { kind: 'video' })).toEqual([]);
    comesUp('w', { ...stageVideo, waiting: true });
    unregisterMedia('w');
    expect(comesUp('w', stageVideo)).toEqual([]);
    playedAndGone('f');
    forgetStageMedia();
    expect(comesUp('f', stageVideo)).toEqual([]);
  });
});

describe('the row the host’s keys reach (Space, ← →, M, Y)', () => {
  it('the first that isn’t a silent loop (a GIF), when there’s other media; never a file missing from this computer', () => {
    const rows = (...s: Partial<MediaState>[]): [string, MediaState][] => s.map((x, i) => [`e${i}`, state(x)]);
    expect(keyTarget(rows({ silent: true }, {}, {}))?.[0]).toBe('e1');
    expect(keyTarget(rows({ missing: true, failed: true }, { silent: true }))?.[0]).toBe('e1');
    expect(keyTarget(rows({ missing: true, failed: true }, {}))?.[0]).toBe('e1');
    expect(keyTarget(rows({ missing: true, failed: true }))).toBeUndefined();
    // (A link that failed is still reached: Y opens it.)
    expect(keyTarget(rows({ failed: true, openUrl: 'https://example.com/a.mp4' }, {}))?.[0]).toBe('e0');
  });

  it('never a game sound’s or the RPG music’s row (Playing now), alone or beside a silent loop', () => {
    const rows = (...s: Partial<MediaState>[]): [string, MediaState][] => s.map((x, i) => [`e${i}`, state(x)]);
    expect(keyTarget(rows({ kind: 'cue' }))).toBeUndefined();
    expect(keyTarget(rows({ kind: 'music' }))).toBeUndefined();
    expect(keyTarget(rows({ kind: 'cue' }, { kind: 'music' }, { silent: true }))?.[0]).toBe('e2');
    expect(keyTarget(rows({ kind: 'cue' }, { kind: 'video' }))?.[0]).toBe('e1');
  });

  it('the slide’s own media before a stage video, unless the stage video is picked', () => {
    const rows = (...s: Partial<MediaState>[]): [string, MediaState][] => s.map((x, i) => [`e${i}`, state(x)]);
    // (A 📌 pinned stage video registers first: the slide's video after it still has the keys.)
    expect(keyTarget(rows({ kind: 'video', stage: true }, { kind: 'video' }))?.[0]).toBe('e1');
    // Only a stage video: it.
    expect(keyTarget(rows({ kind: 'video', stage: true }))?.[0]).toBe('e0');
    // Picked: that row, even with a slide's video up.
    expect(keyTarget(rows({ kind: 'video', stage: true }, { kind: 'video' }), 'e0')?.[0]).toBe('e0');
    // A picked id with no row (a picture picked): the usual one.
    expect(keyTarget(rows({ kind: 'video', stage: true }, { kind: 'video' }), 'nope')?.[0]).toBe('e1');
    // A slide's silent loop and a stage video with sound: the stage video.
    expect(keyTarget(rows({ kind: 'video', silent: true }, { kind: 'video', stage: true }))?.[0]).toBe('e1');
  });
});

describe('Playing now’s rows of game sounds (a long cue, the RPG music)', () => {
  it('are never kept where they were, nor put back in a window opened again', () => {
    mediaScope('clue:0.0.0');
    const h = fake();
    registerMedia('cue:n1', 'single', h, state({ kind: 'cue', duration: 30, time: 12 }));
    unregisterMedia('cue:n1');
    registerMedia('cue:n1', 'single', h, state({ kind: 'cue', duration: 30 }));
    updateMedia('cue:n1', { duration: 30 });
    expect(h.calls).toEqual([]);
    // (As the audience window opens: no handover for them.)
    registerMedia('music', 'single', fake(), state({ kind: 'music', duration: 60, time: 5 }));
    setMediaRole('music', 'mirror');
    expect(handover.has('music')).toBe(false);
    expect([keepsPlace(state({ kind: 'cue', duration: 30 })), keepsPlace(state({ kind: 'music', duration: 30 }))]).toEqual([false, false]);
    // (A clip with a length still is; one not loaded, a site's own player, or one waiting for its entrance isn't.)
    expect(keepsPlace(state({ kind: 'video', duration: 30 }))).toBe(true);
    expect([
      keepsPlace(state({ duration: 0 })),
      keepsPlace(state({ kind: 'external', duration: 30 })),
      keepsPlace(state({ duration: 30, waiting: true })),
    ]).toEqual([false, false, false]);
  });
});

describe('🔇 Stop sounds (Shift+M): everything listed in Playing now', () => {
  const rows = (...s: Partial<MediaState>[]): [string, MediaState][] => s.map((x, i) => [`e${i}`, state(x)]);

  it('lists every row but a silent loop (a GIF: stopping it would freeze it), a missing file and a failed one', () => {
    const all = rows(
      { kind: 'video' },
      { silent: true },
      { missing: true, failed: true },
      { failed: true },
      { kind: 'cue' },
      { kind: 'music' },
      { kind: 'external' },
    );
    expect(listed(all).map(([id]) => id)).toEqual(['e0', 'e4', 'e5', 'e6']);
  });

  it('shows while a listed row plays (a site’s own player while it shows), or one waits under ⬛', () => {
    expect(sounding(rows({ paused: true }, { silent: true }))).toBe(false);
    expect(sounding(rows({ paused: true }, { kind: 'cue' }))).toBe(true);
    expect(sounding(rows({ paused: true, kind: 'music' }))).toBe(false);
    expect(sounding(rows({ kind: 'external', paused: true, shown: true }))).toBe(true);
    expect(sounding(rows({ kind: 'external', paused: true, shown: false }))).toBe(false);
    // (A playing GIF, or a failed clip, never.)
    expect(sounding(rows({ silent: true }, { failed: true }))).toBe(false);
    expect(sounding(rows({ paused: true, kind: 'cue' }), () => true)).toBe(true);
  });

  it('pauses a slide’s media, takes a site’s own player off, ends a game sound and silences the RPG music', () => {
    const sent: MediaCmd[] = [];
    let silenced = 0;
    const all = rows(
      { kind: 'video' },
      { kind: 'audio', paused: true },
      { kind: 'youtube' },
      { kind: 'external' },
      { kind: 'external', shown: false },
      { kind: 'cue' },
      { kind: 'music' },
      { kind: 'video', silent: true },
      { kind: 'audio', missing: true, failed: true },
    );
    stopAll(
      all,
      (c) => sent.push(c),
      () => silenced++,
    );
    expect(sent).toEqual([
      { el: 'e0', op: 'pause' },
      { el: 'e1', op: 'pause' },
      { el: 'e2', op: 'pause' },
      { el: 'e3', op: 'stop' },
      { el: 'e5', op: 'stop' },
    ]);
    expect(silenced).toBe(1);
  });
});
