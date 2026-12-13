// The update check, with GitHub faked: nothing here reaches the network (askGitHub has no fetch of its own).
import { describe, expect, it, vi } from 'vitest';
import { API, askGitHub, ASSETS, changesIn, found, KEYS, lastHeard, networkError, offerKey, offers, PER_PAGE, pick, type Store } from './update';

const CURRENT = '1.8.0';
const at = (v: string) => `https://github.com/vampiricwulf/Brainrot-Game-Maker/releases/download/v${v}`;

/** A release as GitHub's list gives it, with its notes and the files every release has (Brainrot's first). */
function release(version: string, notes: string, more: Record<string, unknown> = {}) {
  return {
    tag_name: `v${version}`,
    html_url: `https://github.com/vampiricwulf/Brainrot-Game-Maker/releases/tag/v${version}`,
    body: `${notes}\n\n**Downloads**\n- \`shared-lists-portable.exe\`: Windows desktop app.\n- Shared Lists: not a change, a download.`,
    assets: [
      'brainrot-game-maker.html',
      'brainrot-game-maker-portable.exe',
      'brainrot-game-maker-portable.exe.sig',
      'shared-lists.html',
      'shared-lists-portable.exe',
      'shared-lists-portable.exe.sig',
    ].map((name) => ({ name, browser_download_url: `${at(version)}/${name}` })),
    ...more,
  };
}
const BRAINROT_ONLY = '### Fixed\n- Final: N shows the answer (abc1234)';
const ours = (text: string) => `### Added\n- A Brainrot change (1234567)\n\n### Fixed\n- Shared Lists: ${text} (abcdef0)`;

function memory(): Store & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
}

function answering(status: number, body: unknown, asked: { url?: string; init?: RequestInit } = {}): typeof fetch {
  return (async (url: string, init?: RequestInit) => {
    asked.url = url;
    asked.init = init;
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
}

describe('Shared Lists’ lines in a release’s notes', () => {
  it('takes a line under its section, without its commit hashes', () => {
    expect(changesIn('### Fixed\n- Shared Lists: X (abc1234)')).toEqual([{ section: 'Fixed', text: 'X' }]);
  });

  it('takes the hashes away even with a full stop after them', () => {
    expect(changesIn('### Fixed\n- Shared Lists: X (abc1234).')).toEqual([{ section: 'Fixed', text: 'X.' }]);
  });

  it('takes away several hashes, and keeps a bracket that isn’t hashes', () => {
    expect(changesIn('### Added\n- Shared Lists: A (569eefca, 7217631f, 39113098)')[0].text).toBe('A');
    expect(changesIn('### Added\n- Shared Lists: B (abc1234; def5678).')[0].text).toBe('B.');
    expect(changesIn('### Added\n- Shared Lists: C (Windows, no install).')[0].text).toBe('C (Windows, no install).');
  });

  it('takes the label in bold', () => {
    expect(changesIn('### Changed\n- **Shared Lists:** X')).toEqual([{ section: 'Changed', text: 'X' }]);
  });

  it('joins a line that continues it, and takes away backticks and bold', () => {
    expect(changesIn('### Fixed\n- Shared Lists: the `Open…` button\n  is **back** (abc1234).\n- Another (1234567)')).toEqual([
      { section: 'Fixed', text: 'the Open… button is back.' },
    ]);
  });

  it('leaves Brainrot’s lines, and everything after Downloads', () => {
    const notes = release('1.9.0', BRAINROT_ONLY).body;
    expect(changesIn(notes)).toEqual([]);
    expect(changesIn(release('1.9.0', ours('X')).body)).toEqual([{ section: 'Fixed', text: 'X' }]);
  });
});

describe('which release is offered', () => {
  it('offers nothing when the releases since this copy changed Brainrot only', () => {
    const f = found([release('1.9.0', BRAINROT_ONLY), release('1.8.0', ours('old'))], CURRENT);
    expect(f.latest?.version).toBe('1.9.0');
    expect(f.changes).toEqual([]);
    expect(f.complete).toBe(true);
    expect(offers(f, CURRENT)).toBe(false);
  });

  it('offers the newest when a release in between changed Shared Lists, with that release’s line', () => {
    const f = found([release('1.9.0', BRAINROT_ONLY), release('1.8.5', ours('A fix')), release('1.8.0', '')], CURRENT);
    expect(offers(f, CURRENT)).toBe(true);
    expect(f.latest?.version).toBe('1.9.0');
    expect(f.changes).toEqual([{ version: '1.8.5', section: 'Fixed', text: 'A fix' }]);
  });

  it('offers the newest when the list can’t reach back to this copy', () => {
    const full = Array.from({ length: PER_PAGE }, (_, i) => release(`2.0.${i}`, BRAINROT_ONLY));
    expect(found(full, CURRENT).complete).toBe(false);
    expect(offers(found(full, CURRENT), CURRENT)).toBe(true);
    const short = full.slice(1);
    expect(found(short, CURRENT).complete).toBe(true);
    expect(offers(found(short, CURRENT), CURRENT)).toBe(false);
  });

  it('never takes a draft or a prerelease as the newest', () => {
    const f = found(
      [release('3.0.0', ours('draft'), { draft: true }), release('2.5.0', ours('pre'), { prerelease: true }), release('1.9.0', ours('real'))],
      CURRENT,
    );
    expect(f.latest?.version).toBe('1.9.0');
    expect(f.changes.map((c) => c.text)).toEqual(['real']);
  });

  it('doesn’t trust the order: an older release listed first doesn’t win', () => {
    const f = found([release('1.8.5', ours('older')), release('1.9.0', ours('newer')), release('1.8.0', '')], CURRENT);
    expect(f.latest?.version).toBe('1.9.0');
    expect(f.changes.map((c) => c.version)).toEqual(['1.9.0', '1.8.5']);
  });

  it('offers nothing to the newest copy, nor when nothing is released', () => {
    expect(offers(found([release('1.8.0', ours('this one'))], CURRENT), CURRENT)).toBe(false);
    const none = found([], CURRENT);
    expect(none).toEqual({ latest: null, changes: [], complete: true });
    expect(offers(none, CURRENT)).toBe(false);
  });

  it('throws when the answer isn’t a list', () => {
    expect(() => found({ message: 'x' }, CURRENT)).toThrow("GitHub's answer couldn't be read: try again in a while");
  });
});

describe('Not now, across pushes', () => {
  it('goes by the newest release that changed Shared Lists, not the newest release', () => {
    const base = [release('1.8.0', '')];
    const first = found([release('1.9.0', ours('A')), ...base], CURRENT);
    expect(offerKey(first)).toBe('1.9.0');
    // A push that changes Brainrot only: still offered, by the same key (so a Not now on 1.9.0 still holds).
    const second = found([release('1.9.1', BRAINROT_ONLY), release('1.9.0', ours('A')), ...base], CURRENT);
    expect(second.latest?.version).toBe('1.9.1');
    expect(offers(second, CURRENT)).toBe(true);
    expect(offerKey(second)).toBe('1.9.0');
    // One that changes Shared Lists again: a new key, so the notice is back.
    const third = found([release('1.9.2', ours('B')), release('1.9.1', BRAINROT_ONLY), release('1.9.0', ours('A')), ...base], CURRENT);
    expect(offerKey(third)).toBe('1.9.2');
  });

  it('goes by the newest release when the list holds no line and can’t reach back', () => {
    const full = Array.from({ length: PER_PAGE }, (_, i) => release(`2.0.${i}`, BRAINROT_ONLY));
    expect(offerKey(found(full, CURRENT))).toBe('2.0.14');
    expect(offerKey(null)).toBe('');
  });
});

describe('asking GitHub (faked)', () => {
  it('asks for the recent releases, unkept, and keeps what they say under its own key', async () => {
    const asked: { url?: string; init?: RequestInit } = {};
    const store = memory();
    const f = await askGitHub(answering(200, [release('1.9.0', ours('A')), release('1.8.0', '')], asked), store, CURRENT, 1234);
    expect(asked.url).toBe(API);
    expect(API).toContain('per_page=15');
    expect(asked.init?.cache).toBe('no-store');
    expect(offers(f, CURRENT)).toBe(true);
    expect([...store.map.keys()]).toEqual([KEYS.cache]);
    expect([...store.map.keys()].some((k) => k.startsWith('jb.'))).toBe(false);
    expect(lastHeard(store)).toEqual({ at: 1234, found: f });
  });

  it('has no fetch of its own', async () => {
    // Node's own fetch is stubbed, so that even with a default given to it this never reaches GitHub (and fails the same
    // way online or offline: the stub's failure isn't a TypeError).
    const net = vi.fn(() => Promise.reject(new Error('network')));
    vi.stubGlobal('fetch', net);
    try {
      expect(askGitHub.length).toBe(4);
      await expect(askGitHub(undefined as unknown as typeof fetch, memory(), CURRENT, 0)).rejects.toThrow(TypeError);
      expect(net).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('words what goes wrong', async () => {
    expect(await askGitHub(answering(200, []), memory(), CURRENT, 0)).toEqual({ latest: null, changes: [], complete: true });
    await expect(askGitHub(answering(404, {}), memory(), CURRENT, 0)).rejects.toThrow('GitHub answered 404');
    await expect(askGitHub(answering(403, {}), memory(), CURRENT, 0)).rejects.toThrow('GitHub is busy: try again in a while');
    await expect(askGitHub(answering(429, {}), memory(), CURRENT, 0)).rejects.toThrow('GitHub is busy: try again in a while');
    await expect(askGitHub(answering(500, {}), memory(), CURRENT, 0)).rejects.toThrow('GitHub answered 500');
    await expect(askGitHub(answering(200, '{nope'), memory(), CURRENT, 0)).rejects.toThrow("GitHub's answer couldn't be read: try again in a while");
  });

  it('says a failure to reach it plainly', () => {
    expect(networkError(new TypeError('Failed to fetch'))).toBe("Couldn't reach GitHub (offline?)");
    expect(networkError(new Error('GitHub answered 500'))).toBe('GitHub answered 500');
    expect(networkError('?')).toBe("Couldn't reach GitHub (offline?)");
  });
});

describe('what was heard last time', () => {
  it('reads nothing from junk, and drops a change that isn’t one', () => {
    const store = memory();
    expect(lastHeard(store)).toBeNull();
    store.setItem(KEYS.cache, '{nope');
    expect(lastHeard(store)).toBeNull();
    store.setItem(KEYS.cache, JSON.stringify({ latest: null, changes: [], complete: true }));
    expect(lastHeard(store)).toBeNull();
    store.setItem(KEYS.cache, JSON.stringify({ at: 5, latest: null, changes: 'x', complete: true }));
    expect(lastHeard(store)).toBeNull();
    store.setItem(
      KEYS.cache,
      JSON.stringify({
        at: 5,
        latest: { version: 3 },
        changes: [{ version: '1.9.0', section: 'Fixed', text: 'A' }, { version: '1.9.0' }, null],
        complete: false,
      }),
    );
    expect(lastHeard(store)).toEqual({ at: 5, found: { latest: null, changes: [{ version: '1.9.0', section: 'Fixed', text: 'A' }], complete: false } });
  });
});

describe('the files', () => {
  it('takes Shared Lists’ own, never Brainrot’s', () => {
    const f = found([release('1.9.0', ours('A'))], CURRENT);
    expect(pick(f.latest!)).toEqual({ html: `${at('1.9.0')}/${ASSETS.html}`, exe: `${at('1.9.0')}/${ASSETS.exe}`, sig: `${at('1.9.0')}/${ASSETS.sig}` });
    const unsigned = found([release('1.9.0', ours('A'), { assets: [{ name: ASSETS.exe, browser_download_url: `${at('1.9.0')}/${ASSETS.exe}` }] })], CURRENT);
    expect(pick(unsigned.latest!).sig).toBeUndefined();
  });
});
