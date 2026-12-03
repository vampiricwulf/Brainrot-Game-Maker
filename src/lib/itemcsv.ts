// 💠 Tokens & stats › 📥 Import CSV… and ⬇ Export CSV: a table of tokens (name, symbol, start, min, max, price, worn
// slot, description), saved by a spreadsheet with commas, semicolons (Excel where the decimal mark is a comma) or tabs.
// A table of items saved before tokens (name, price, stackable, wearable, description) still reads: each row is a
// token held like a thing, as loading that game made its items.
import { parseTable, parseValue, tableSeparator } from './clueimport';
import type { Game, StatField, Wearable } from './model';
import { newStatField, playerTokens, statFields } from './toolset';

/** The columns ⬇ Export CSV writes, in order. */
export const TOKEN_COLUMNS = ['name', 'symbol', 'start', 'min', 'max', 'price', 'wearable', 'description'] as const;
/** The columns a table of items had (before tokens): `stackable` is read and left alone (every token stacks). */
export const ITEM_COLUMNS = ['name', 'price', 'stackable', 'wearable', 'description'] as const;

/** One row of a token table: only what the file says (a blank cell, or a column it hasn't got, says nothing). */
export interface TokenCsvRow {
  name: string;
  symbol?: string;
  start?: number;
  min?: number;
  max?: number;
  price?: number;
  slot?: Wearable['slot'];
  description?: string;
}

/** A table of items' row as it was read before tokens (readItemsCsv). */
export interface ItemCsvRow {
  name: string;
  /** Not in the file, or blank. */
  price?: number;
  /** Not in the file. */
  stackable?: boolean;
  slot?: Wearable['slot'];
  description?: string;
}

const SLOTS: readonly string[] = ['head', 'hand', 'body', 'badge'] satisfies Wearable['slot'][];
const NUMBERS = ['start', 'min', 'max', 'price'] as const;

/** A cell's number: as ⬇ Export CSV writes it ("1.125" is 1.125, not 1125), or as people type a price ("$12", "2,5"). */
const readNumber = (cell: string): number | null => (/^-?\d+(\.\d+)?$/.test(cell) ? Number(cell) : parseValue(cell));

/** A CSV's rows and how to read its cells by column name (none: a column of names with no header). */
function table(text: string, columns: readonly string[]) {
  text = text.replace(/^﻿/, '');
  // (The separator is the header's: a tab inside a description doesn't make a comma file a tab one.)
  const rows = parseTable(text, tableSeparator(text.split(/\r?\n/).find((l) => l.trim()) ?? ''));
  const head = rows[0]?.map((h) => h.trim().toLowerCase()) ?? [];
  const col = (name: string) => head.indexOf(name);
  // A header row is any first row naming a column the file can have (not only "name").
  const start = columns.some((k) => col(k) >= 0) ? 1 : 0;
  const n = col('name') >= 0 ? col('name') : 0;
  const cell = (r: string[], name: string): string | undefined => (col(name) >= 0 ? r[col(name)]?.trim() : undefined);
  return { rows: rows.slice(start), col, cell, name: (r: string[]) => r[n]?.trim() ?? '' };
}

/**
 * The tokens in a CSV's text (a table of tokens, or of items from before tokens), whether it was a table of items (it
 * has a `stackable` column: each row is then a token held like a thing), and the number cells that aren't a number
 * ("8 gold"), as they are in the file.
 */
export function readTokensCsv(text: string): { tokens: TokenCsvRow[]; items: boolean; badNumbers: string[] } {
  const t = table(text, [...TOKEN_COLUMNS, ...ITEM_COLUMNS]);
  const tokens: TokenCsvRow[] = [];
  const badNumbers: string[] = [];
  for (const r of t.rows) {
    const name = t.name(r);
    if (!name) continue;
    const row: TokenCsvRow = { name };
    const symbol = t.cell(r, 'symbol');
    if (symbol) row.symbol = symbol;
    for (const k of NUMBERS) {
      const c = t.cell(r, k);
      if (!c) continue;
      const v = readNumber(c);
      if (v === null) badNumbers.push(c);
      else row[k] = v;
    }
    const slot = t.cell(r, 'wearable')?.toLowerCase();
    if (slot && SLOTS.includes(slot)) row.slot = slot as Wearable['slot'];
    const description = t.cell(r, 'description');
    if (description) row.description = description;
    tokens.push(row);
  }
  return { tokens, items: t.col('stackable') >= 0, badNumbers };
}

/** A table of items as it was read before tokens (name, price, stackable, wearable, description), and its bad prices. */
export function readItemsCsv(text: string): { items: ItemCsvRow[]; badPrices: string[] } {
  const t = table(text, ITEM_COLUMNS);
  const items: ItemCsvRow[] = [];
  const badPrices: string[] = [];
  for (const r of t.rows) {
    const name = t.name(r);
    if (!name) continue;
    const it: ItemCsvRow = { name };
    const price = t.cell(r, 'price');
    if (price) {
      const v = readNumber(price);
      if (v === null) badPrices.push(price);
      else it.price = v;
    }
    if (t.col('stackable') >= 0) it.stackable = !/^(no|false|0)$/i.test(t.cell(r, 'stackable') ?? '');
    const slot = t.cell(r, 'wearable')?.toLowerCase();
    if (slot && SLOTS.includes(slot)) it.slot = slot as Wearable['slot'];
    const description = t.cell(r, 'description');
    if (description) it.description = description;
    items.push(it);
  }
  return { items, badPrices };
}

/** A cell as a CSV writes it: quoted when it holds a comma, a quote or a line break. */
const csvCell = (v: unknown): string => {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * ⬇ Export CSV: the tokens each player holds their own of (a game's or an opponent's isn't a row: a table can't say
 * whose it is), one row each, with a header (TOKEN_COLUMNS). Reads back with readTokensCsv.
 */
export function tokensCsv(game: Game): string {
  const rows = [
    [...TOKEN_COLUMNS],
    ...playerTokens(game).map((f) => [
      f.name,
      f.symbol ?? '',
      typeof f.start === 'number' ? f.start : '',
      f.min ?? '',
      f.max ?? '',
      f.price ?? '',
      f.wearable?.slot ?? '',
      f.description ?? '',
    ]),
  ];
  return rows.map((r) => r.map(csvCell).join(',')).join('\n');
}

/**
 * 📥 Import CSV…: each row into `game`'s tokens (run inside the import's step). A token of the same name (any case) takes
 * what the row says (a game's or an opponent's token only its symbol, start, min, max and description: it's never priced
 * or worn); a worn slot keeps the token's worn look, only the slot is the file's. Any other row is a new token each
 * player holds, seen on the player sheet; held like a thing (only listed while held, ▶ Spend 1; worn gear ▶ Use) when the
 * table was of items, or the row has a price or a slot. Returns how many were added and how many changed.
 */
export function importTokens(game: Game, rows: readonly TokenCsvRow[], items = false): { added: number; updated: number } {
  let added = 0;
  let updated = 0;
  for (const row of rows) {
    const key = row.name.trim().toLowerCase();
    let f = statFields(game).find((x) => x.type === 'number' && x.name.trim().toLowerCase() === key);
    if (f) updated++;
    else {
      const thing = items || row.price !== undefined || !!row.slot;
      // (A table of items from before tokens: on the plates too, as those items showed, and as loading that game makes them.)
      const plated = items && game.settings.plates !== 'none';
      f = {
        ...newStatField(row.name.trim()),
        min: 0,
        audience: 'sheet',
        ...(thing ? { spendCost: row.slot ? 0 : 1 } : {}),
        ...(plated ? { onPlates: true as const } : {}),
      };
      game.statFields = [...statFields(game), f];
      f = game.statFields[game.statFields.length - 1];
      added++;
    }
    setFromRow(f, row);
  }
  return { added, updated };
}

/** What a row says, onto token `f` (only what a game's or an opponent's token may have, for one). */
function setFromRow(f: StatField, row: TokenCsvRow): void {
  if (row.symbol) f.symbol = row.symbol;
  // (One of a kind players hold starts with nobody: it has no Start, as loading one drops it.)
  if (row.start !== undefined && !(f.unique && !f.owner)) f.start = row.start;
  if (row.min !== undefined) f.min = row.min;
  if (row.max !== undefined) f.max = row.max;
  if (row.description) f.description = row.description;
  if (f.owner) return;
  if (row.price !== undefined) f.price = row.price;
  if (row.slot) {
    // (Newly worn gear is kept when it's used, as worn gear is.)
    if (!f.wearable) f.spendCost = 0;
    f.wearable = { ...f.wearable, slot: row.slot };
  }
}
