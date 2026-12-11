// An $effect.pre at the top of a component runs at once, as the component is made: a const or let it reads must be above
// it. Below it, the component throws as it mounts ("Cannot access … before initialization"), which neither the type check
// nor the build says.
import { parse } from 'svelte/compiler';
import { describe, expect, it } from 'vitest';

const sources = import.meta.glob<string>('/src/**/*.svelte', { query: '?raw', import: 'default', eager: true });

interface Node {
  type: string;
  start: number;
  [key: string]: unknown;
}
const isNode = (v: unknown): v is Node => !!v && typeof v === 'object' && typeof (v as Node).type === 'string';

/** The names read in `node` (a member's or an object key's own name isn't one). */
function names(node: Node, found = new Set<string>()): Set<string> {
  if (node.type === 'Identifier') found.add(node.name as string);
  for (const [key, v] of Object.entries(node)) {
    if (!node.computed && ((node.type === 'MemberExpression' && key === 'property') || (node.type === 'Property' && key === 'key'))) continue;
    for (const child of Array.isArray(v) ? v : [v]) if (isNode(child)) names(child, found);
  }
  return found;
}

/** The consts and lets a top-level $effect.pre of component `source` reads before they are declared. */
function readTooSoon(source: string): string[] {
  const body = (parse(source, { modern: true }).instance?.content.body ?? []) as unknown as Node[];
  const declared = new Map<string, number>();
  for (const s of body)
    if (s.type === 'VariableDeclaration') for (const d of s.declarations as Node[]) for (const n of names(d.id as Node)) declared.set(n, s.start);
  return body
    .filter((s) => s.type === 'ExpressionStatement' && source.slice(s.start).startsWith('$effect.pre('))
    .flatMap((s) => [...names(s)].filter((n) => (declared.get(n) ?? -1) > s.start));
}

describe('$effect.pre at the top of a component', () => {
  it('reads nothing declared below it', () => {
    expect(readTooSoon('<script>$effect.pre(() => { use(late, o.other); }); const late = $derived(1), other = 2;</script>')).toEqual(['late']);
    expect(readTooSoon('<script>const early = $derived(1); $effect.pre(() => { use(early); });</script>')).toEqual([]);
    const bad = Object.entries(sources).flatMap(([file, source]) => readTooSoon(source).map((n) => `${file}: ${n}`));
    expect(bad).toEqual([]);
  });
});
