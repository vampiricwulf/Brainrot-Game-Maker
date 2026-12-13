import { describe, expect, it } from 'vitest';
import { releaseFrom, toApi } from './release';

const FALLBACK = 'https://github.com/example/project/releases/latest';
const answer = {
  tag_name: 'v1.2.3',
  html_url: 'https://github.com/example/project/releases/tag/v1.2.3',
  body: '### Fixed\n- A fix (abc1234)',
  assets: [
    { name: 'app.html', browser_download_url: 'https://github.com/example/project/releases/download/v1.2.3/app.html' },
    { name: 'app.exe', browser_download_url: 'https://github.com/example/project/releases/download/v1.2.3/app.exe' },
    { name: 'no-link' },
    null,
  ],
};

describe('a release from GitHub', () => {
  it('maps the tag (with or without a v), the page, the notes and every file', () => {
    expect(releaseFrom(answer, FALLBACK)).toEqual({
      version: '1.2.3',
      page: answer.html_url,
      notes: answer.body,
      files: {
        'app.html': 'https://github.com/example/project/releases/download/v1.2.3/app.html',
        'app.exe': 'https://github.com/example/project/releases/download/v1.2.3/app.exe',
      },
    });
    expect(releaseFrom({ ...answer, tag_name: '1.2.3' }, FALLBACK)?.version).toBe('1.2.3');
  });

  it('refuses a draft, a prerelease, a missing tag and what isn’t an object', () => {
    expect(releaseFrom({ ...answer, draft: true }, FALLBACK)).toBeNull();
    expect(releaseFrom({ ...answer, prerelease: true }, FALLBACK)).toBeNull();
    expect(releaseFrom({ ...answer, tag_name: undefined }, FALLBACK)).toBeNull();
    expect(releaseFrom(null, FALLBACK)).toBeNull();
    expect(releaseFrom('v1.2.3', FALLBACK)).toBeNull();
  });

  it('falls back on the page it is given, and on no notes and no files', () => {
    expect(releaseFrom({ tag_name: 'v2.0.0' }, FALLBACK)).toEqual({ version: '2.0.0', page: FALLBACK, notes: '', files: {} });
  });

  it('reads back the same release from what was kept of it', () => {
    const r = releaseFrom(answer, FALLBACK)!;
    expect(releaseFrom(toApi(r), FALLBACK)).toEqual(r);
    expect(releaseFrom(toApi(JSON.parse('{"version": 3}')), FALLBACK)).toBeNull();
  });
});
