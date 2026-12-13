// A GitHub release, as the update checks read it: this app's (update.svelte.ts) and Shared Lists'
// (tools/shared-lists/src/lib/update.ts), which imports this file by a relative path.
// No imports at all, ever: inside Shared Lists' build a bare import (svelte, a package) would resolve from this folder's
// node_modules, not its own, and a relative one would pull more of this app into it. Plain TypeScript, like semver.ts.

export interface Release {
  version: string;
  /** The release's page (its notes). */
  page: string;
  notes: string;
  /** Download links of its files, by name. */
  files: Record<string, string>;
}

/** The release GitHub's answer describes (null when it isn't one, or is a draft or a prerelease). */
export function releaseFrom(json: unknown, fallbackPage: string): Release | null {
  const r = json as { tag_name?: unknown; html_url?: unknown; body?: unknown; assets?: unknown; draft?: unknown; prerelease?: unknown };
  if (!r || typeof r.tag_name !== 'string' || r.draft || r.prerelease) return null;
  const files: Record<string, string> = {};
  if (Array.isArray(r.assets))
    for (const a of r.assets as { name?: unknown; browser_download_url?: unknown }[])
      if (typeof a?.name === 'string' && typeof a.browser_download_url === 'string') files[a.name] = a.browser_download_url;
  return {
    version: r.tag_name.replace(/^v/, ''),
    page: typeof r.html_url === 'string' ? r.html_url : fallbackPage,
    notes: typeof r.body === 'string' ? r.body : '',
    files,
  };
}

/** A kept release, in GitHub's shape again (so it's checked the same way as a fresh answer). */
export function toApi(r: Release): unknown {
  return {
    tag_name: typeof r?.version === 'string' ? r.version : undefined,
    html_url: r?.page,
    body: r?.notes,
    assets: Object.entries(r?.files ?? {}).map(([name, url]) => ({ name, browser_download_url: url })),
  };
}
