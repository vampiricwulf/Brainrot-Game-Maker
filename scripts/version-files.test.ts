import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FILES } from './version-files.mjs';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const lines = (text: string) => text.replace(/\r\n/g, '\n').split('\n');

describe('the files that carry the version', () => {
  it("are the app's five and Shared Lists' five", () => {
    const own = ['package.json', 'package-lock.json', 'src-tauri/tauri.conf.json', 'src-tauri/Cargo.toml', 'src-tauri/Cargo.lock'];
    expect(Object.keys(FILES)).toEqual([...own, ...own.map((f) => `tools/shared-lists/${f}`)]);
  });

  // With either checkout's line ends: Linux's (CI), and Windows'.
  for (const [ends, as] of [
    ['\n', 'LF'],
    ['\r\n', 'CRLF'],
  ])
    it.each(Object.entries(FILES))(`%s takes a new version and nothing else in it changes (${as})`, (path, file) => {
      const before = lines(read(path)).join(ends);
      expect(file.get(before)).toMatch(/^\d+\.\d+\.\d+$/);
      const after = file.set(before, '98.76.54');
      expect(file.get(after)).toBe('98.76.54');
      const was = lines(before);
      const now = lines(after);
      expect(now).toHaveLength(was.length);
      const changed = now.filter((line, i) => line !== was[i]);
      // (npm's lock file says it twice: at the top, and for the package itself.)
      expect(changed).toHaveLength(path.endsWith('package-lock.json') ? 2 : 1);
      for (const line of changed) expect(line).toMatch(/^\s*"?version"?\s*[:=] "98\.76\.54",?$/);
    });

  it("a Cargo.lock's other packages keep their versions, one whose name holds the app's included", () => {
    const entry = (name: string, version: string) => `[[package]]\nname = "${name}"\nversion = "${version}"\n`;
    const lock = [entry('not-shared-lists', '0.1.0'), entry('shared-lists', '1.0.0'), entry('shared-lists-more', '1.0.0')].join('\n');
    const set = FILES['tools/shared-lists/src-tauri/Cargo.lock'].set(lock, '2.3.4');
    expect(set).toBe(lock.replace(entry('shared-lists', '1.0.0'), entry('shared-lists', '2.3.4')));
  });
});
