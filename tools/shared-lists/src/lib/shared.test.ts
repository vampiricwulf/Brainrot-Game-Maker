// What Shared Lists imports from outside its folder must build with only its own packages, as its Windows job installs
// nothing else: every such file is in the top folder's src/shared/, imports nothing, and has a tsconfig there that extends
// nothing (a build reads a file's nearest tsconfig.json; src/lib's extends a package of the main app's).
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));
const app = resolve(here, '../..');
const shared = resolve(app, '../../src/shared');

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(join(dir, e.name)) : /\.(ts|svelte)$/.test(e.name) ? [join(dir, e.name)] : [],
  );
}

describe('code from outside Shared Lists', () => {
  const outside = sources(join(app, 'src')).flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/\bfrom\s+['"](\.[^'"]+)['"]/g)]
      .map((m) => resolve(dirname(file), m[1]))
      .filter((target) => relative(app, target).startsWith('..'))
      .map((target) => ({ file: relative(app, file), target })),
  );

  it('is imported, and only from the top folder’s src/shared/', () => {
    expect(outside.length).toBeGreaterThan(0);
    for (const { file, target } of outside) expect(relative(shared, target).startsWith('..'), `${file} imports ${target}`).toBe(false);
  });

  it('imports nothing itself, so no package of the main app is needed', () => {
    for (const name of readdirSync(shared).filter((n) => n.endsWith('.ts') && !n.endsWith('.test.ts')))
      expect(readFileSync(join(shared, name), 'utf8'), name).not.toMatch(/^\s*import\s/m);
  });

  it('has a tsconfig of its own that extends nothing', () => {
    const config = readFileSync(join(shared, 'tsconfig.json'), 'utf8');
    expect(config).not.toMatch(/"extends"/);
  });
});
