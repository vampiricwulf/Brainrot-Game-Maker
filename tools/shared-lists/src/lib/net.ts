// The two ways out to the sites: the page's own fetch, and in the desktop app a native one no site can refuse.
import type { Net } from './sources';

export function inTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function makeNet(): Promise<Net> {
  let native: Net['native'] = null;
  if (inTauri()) {
    try {
      // Only ever loaded inside the desktop app.
      const http = await import('@tauri-apps/plugin-http');
      native = (url, init) => http.fetch(url, init);
    } catch (err) {
      console.warn('The native fetch is unavailable, using the page’s', err);
    }
  }
  return {
    native,
    page: (url, init) => window.fetch(url, { ...init, credentials: 'omit', referrerPolicy: 'no-referrer' }),
    wait: (ms) => new Promise((done) => setTimeout(done, ms)),
  };
}

/** Opens a title's or a profile's page: in the desktop app, in the computer's browser. */
export async function openUrl(url: string): Promise<void> {
  if (inTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('open_url', { url });
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
