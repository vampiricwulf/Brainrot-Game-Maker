// The update check's state (update.svelte.ts), with GitHub faked: nothing here reaches the network. The rest of it is
// checked in the page by tests/e2e/update.mjs.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkForUpdate, update } from './update.svelte';

// Versions above this copy's (CI stamps the real one before the tests run).
const MAJOR = Number(__APP_VERSION__.split('.')[0]) + 1;

afterEach(() => vi.unstubAllGlobals());

describe('the check from ℹ About', () => {
  it('while a version put in place waits for its restart, keeps offering that one (⟳ Restart stays)', async () => {
    const newest = { tag_name: `v${MAJOR}.0.2`, html_url: 'https://github.com/vampiricwulf/Brainrot-Game-Maker/releases/tag/x', body: '', assets: [] };
    const net = vi.fn(async () => ({ ok: true, status: 200, json: async () => newest }) as unknown as Response);
    vi.stubGlobal('fetch', net);
    update.latest = { version: `${MAJOR}.0.1`, page: '', notes: '', files: {} };
    update.status = 'available';
    update.installed = `${MAJOR}.0.1`;
    await checkForUpdate(true);
    expect(net).toHaveBeenCalledTimes(1);
    expect(update.status).toBe('available');
    expect(update.latest?.version).toBe(`${MAJOR}.0.1`);
    // Nothing in place: the newer one is offered.
    update.installed = '';
    await checkForUpdate(true);
    expect(update.latest?.version).toBe(`${MAJOR}.0.2`);
  });
});
