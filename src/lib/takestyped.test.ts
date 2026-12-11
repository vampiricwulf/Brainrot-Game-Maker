// Whether players type their answers on a tile (takesTyped): its ✍ tick is kept where it has no effect, so nothing that
// plays or checks a game reads the tick itself.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLUE_TYPES, newClue, takesTyped, type Clue } from './model';

describe('a tile whose players type their answers (takesTyped)', () => {
  const tile = (more: Partial<Clue>) => takesTyped({ ...newClue(), everyone: true, ...more });

  it('a ✍ Standard tile, or a 💰 wager one ticked; never a 📽️ Just slides one, nor another type, whose tick sleeps', () => {
    expect(tile({})).toBe(true);
    expect(tile({ everyone: undefined })).toBe(false);
    expect(tile({ noAnswer: true })).toBe(false);
    // (A wager tile always has its answer: a mark left from before it was one counts for nothing.)
    expect([tile({ wager: true }), tile({ wager: true, noAnswer: true }), tile({ wager: true, everyone: undefined })]).toEqual([true, true, false]);
    for (const type of CLUE_TYPES.filter((t) => t !== 'standard')) expect([type, tile({ type }), tile({ type, noAnswer: true })]).toEqual([type, false, false]);
  });

  it('no part of play reads a tile’s Clue.everyone itself', () => {
    const root = new URL('../play/', import.meta.url);
    const readers = readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.(ts|svelte)$/.test(f) && !f.endsWith('.test.ts'))
      .filter((f) => /\b(clue|cl)\??\.everyone\b/.test(readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8')));
    expect(readers).toEqual([]);
  });
});
