// Whole rounds between games: Copy round / Paste round, and Import rounds…. A round takes along what
// it uses from its game (an RPG round its world; any round the wheels, dice, tokens, stats, shops and 🤫 Cards its
// tiles, objects and spaces point at, and the files it all shows), and the game it goes into adds the ones it hasn't got.
// Import rounds… brings 🎭 deals the same way, each with the wheel it draws from (and the files its cards show).
import { clipboard, mediaShownBy, type RoundBundle } from './clipboard.svelte';
import { uniqueMediaName } from './medianame';
import { uploadedFamily } from './fonts';
import type { Json, Op } from './historyops';
import { isRpg, newId, roundName, type DealPreset, type Game, type MediaRef, type Round } from './model';
import { clone, reidRound, retargetShows } from './ops';
import { withCopies } from './phonecopies';

export type { RoundBundle };

const used = <T extends { id: string }>(list: readonly T[] | undefined, json: string): T[] => (list ?? []).filter((x) => json.includes(x.id));

/** The wheels, dice, shops, tokens, stats and 🤫 Cards of `game` that `what` uses, however far, and the files it all shows. */
function usedBy(game: Game, what: unknown) {
  // Until nothing more comes in: shops point at tokens, tokens' Spend buttons at wheels, shops and other tokens, wheels'
  // slices at tokens and other wheels…
  const pick = (json: string) => ({
    wheels: used(game.wheels, json),
    dice: used(game.dice, json),
    shops: used(game.shops, json),
    statFields: used(game.statFields, json),
    cards: used(game.cards, json),
  });
  let found = pick(JSON.stringify(what));
  const size = (f: typeof found) => Object.values(f).reduce((n, l) => n + l.length, 0);
  for (let more = pick(JSON.stringify([what, found])); size(more) > size(found); more = pick(JSON.stringify([what, found]))) found = more;
  const things = clone(found);
  const shown = mediaShownBy([what, ...Object.values(things)], game.media);
  // (With their 🗜 copies for phones.)
  const ids = withCopies(
    game,
    shown.map((m) => m.id),
  );
  return { ...things, media: clone([...shown, ...game.media.filter((m) => m.phoneCopy && ids.includes(m.id))]) };
}

/** A round of `game` with everything it uses, as copies. */
export function bundleRound(game: Game, round: Round): RoundBundle {
  const r = clone(round);
  const worlds = clone(isRpg(r) ? (game.worlds ?? []).filter((w) => w.id === r.world) : []);
  const { wheels, dice, shops, statFields, cards, media } = usedBy(game, [r, worlds]);
  return { round: r, from: game.title, label: roundName(round, game.rounds.indexOf(round)), worlds, wheels, dice, statFields, shops, cards, media };
}

/**
 * What `what` (a screen kept from the show) uses of `from`'s wheels, dice, tokens, stats and shops, and the files it
 * shows, added to `to` where it hasn't got them (a token or shop made during the show). Returns what came along (",
 * with token “Potion” and 1 file"), or ''.
 */
export function bringAlong(from: Game, to: Game, what: unknown): string {
  const found = usedBy(from, what);
  const said: string[] = [];
  for (const [kind, word] of KINDS) {
    if (kind === 'worlds') continue;
    const have = (to[kind] ?? []) as Named[];
    const extra = (found[kind] as Named[]).filter((x) => !have.some((y) => y.id === x.id));
    if (!extra.length) continue;
    (to as Record<Kind, Named[]>)[kind] = [...have, ...extra];
    said.push(...extra.map((x) => (x.name.trim() ? `${kindWord(kind, x, word)} “${x.name}”` : `untitled ${kindWord(kind, x, word)}`)));
  }
  const files = found.media.filter((m) => !to.media.some((x) => x.id === m.id));
  addMedia(to, files);
  // (A 🗜 copy for phones comes with its file: not one to count.)
  const n = files.filter((m) => !m.phoneCopy).length;
  if (n) said.push(`${n} file${n === 1 ? '' : 's'}`);
  return said.length ? `, with ${said.length === 1 ? said[0] : `${said.slice(0, -1).join(', ')} and ${said[said.length - 1]}`}` : '';
}

/** A bundled round's name for messages: as its game showed it. */
export const bundleName = (b: RoundBundle): string => b.label ?? roundName(b.round);

/** Copy round: to the in-app clipboard, with its files kept while it's there. */
export function copyRound(game: Game, round: Round): void {
  const b = bundleRound(game, round);
  clipboard.round = b;
  clipboard.media = [...clipboard.media, ...b.media.filter((m) => !clipboard.media.some((x) => x.id === m.id))];
}

/** The things a round takes along, by kind, with the word a message uses for each. */
const KINDS = [
  ['worlds', 'world'],
  ['wheels', 'wheel'],
  ['dice', 'dice'],
  ['statFields', 'stat'],
  ['shops', 'shop'],
  ['cards', 'card'],
] as const;
type Kind = (typeof KINDS)[number][0];
type Named = { id: string; name: string };
/** The word for one thing of a kind: a number stat is a token ("“Potion” token"). */
const kindWord = (kind: Kind, x: Named, word: string): string => (kind === 'statFields' && (x as Named & { type?: string }).type === 'number' ? 'token' : word);
/** What a round (or a deal) takes along: a RoundBundle's things, without the round. */
type Things = Pick<RoundBundle, Kind | 'media'>;

/** The same content? (Key order aside: an edit can add a field after the others.) */
export function sameContent(a: unknown, b: unknown): boolean {
  const norm = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(norm)
      : v && typeof v === 'object'
        ? Object.fromEntries(
            Object.entries(v)
              .filter(([, x]) => x !== undefined)
              .sort(([x], [y]) => (x < y ? -1 : 1))
              .map(([k, x]) => [k, norm(x)]),
          )
        : v;
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
}

/**
 * Whether bringing a saved game up to date (migrateGame, given its JSON `plain`, giving `game`) changed nothing its undo
 * history would notice: the same content, key order aside. A game saved before tokens, or before one plates model, gets
 * only the stamps that say it has them (tokensVersion, platesVersion), which is no change; one with items or currency
 * ticks, or with stats or round lists the plates model changes, changes in other ways, so its history starts again.
 */
export function migrationKeeps(game: Game, plain: string): boolean {
  if (JSON.stringify(game) === plain) return true;
  const before = JSON.parse(plain) as Record<string, unknown> | null;
  if (before && typeof before === 'object') {
    if (before.tokensVersion === undefined) before.tokensVersion = game.tokensVersion;
    if (before.platesVersion === undefined) before.platesVersion = game.platesVersion;
  }
  return sameContent(sansLinkedDiceName(game), sansLinkedDiceName(before));
}

/**
 * A linked 🎲 Roll dice button's `dice` is only its dice's name kept for an older app, brought up to date on load
 * (linkButtonDice): left out of migrationKeeps's comparison, so dice renamed since the last load keep the undo history.
 * Undo and Redo set values without checking what they were, and ↶ Undo just this / ↷ Redo just this let that name
 * differ (replaysCleanly), so a name brought up to date breaks no step. The label, the row and the roll go by `diceId`.
 * (A button that rolled dice by name gets linked on load, a change its history can't skip; the editor links it as the
 * name comes to match, so a load has none.)
 */
const sansLinkedDiceName = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(sansLinkedDiceName);
  if (!v || typeof v !== 'object') return v;
  const o = v as Record<string, unknown>;
  const linked = o.do === 'dice' && typeof o.diceId === 'string' && !!o.diceId;
  return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, linked && k === 'dice' ? '' : sansLinkedDiceName(x)]));
};

/** Keys a wheel slice's, die face's or dice total's outcome had before When it lands (moved into its list since). */
const OLD_OUTCOME_KEYS = new Set(['scoreAction', 'timerSeconds']);
const holdsOldOutcome = (v: Json | undefined): boolean =>
  Array.isArray(v)
    ? v.some(holdsOldOutcome)
    : !!v && typeof v === 'object' && Object.entries(v).some(([k, x]) => OLD_OUTCOME_KEYS.has(k) || holdsOldOutcome(x));

/**
 * Whether stored undo steps could bring back a wheel's or dice's outcome as it was before When it lands: a score effect
 * (`scoreAction`) or countdown (`timerSeconds`) of its own, which migrateGame has moved into its list since. An Undo or
 * Redo would put one back that the editor has no control for and play ignores, until the next load moves it again.
 * migrationKeeps only sees the draft, so a history whose steps took one off (Affects score unticked on the last slice
 * that had it) would go on. Only under the game's wheels and dice: a clue's and a Final's timerSeconds are their own.
 */
export function stepsBringBackOutcomes(steps: readonly { ops: readonly Op[] }[]): boolean {
  return steps.some((s) =>
    s.ops.some((o) => {
      const top = o.p.length ? o.p[0] : o.t === 'set' ? o.k : undefined;
      if (top !== 'wheels' && top !== 'dice') return false;
      if (o.t === 'set') return (typeof o.k === 'string' && OLD_OUTCOME_KEYS.has(o.k)) || holdsOldOutcome(o.b) || holdsOldOutcome(o.a);
      return o.t !== 'ord' && holdsOldOutcome(o.v);
    }),
  );
}

/** Keys an RPG object's role had before its Leads to, 💬 Talk and 🛒 Shop were buttons (model.ts objectButtons moves them). */
const OLD_ROLE_KEYS = ['dialogue', 'shop', 'to', 'arrive'];
const oldRole = (r: Json | undefined): boolean => !!r && typeof r === 'object' && !Array.isArray(r) && OLD_ROLE_KEYS.some((k) => k in r);
const holdsOldRole = (v: Json | undefined): boolean =>
  Array.isArray(v) ? v.some(holdsOldRole) : !!v && typeof v === 'object' && Object.entries(v).some(([k, x]) => (k === 'role' && oldRole(x)) || holdsOldRole(x));

/**
 * Whether stored undo steps could bring back an RPG object's role as it was before its Leads to, 💬 Talk and 🛒 Shop
 * were buttons: a `to`, `arrive`, `dialogue` or `shop` of its own, which nothing reads now (migrateGame moves them into
 * its buttons, but only in the draft). A history whose steps took one off (a dialogue slide deleted, a character made
 * Scenery or deleted, a doorway's Leads to picked) would put it back with Undo, out of sight, until the next load made it
 * a button the host never saw. Only a role's own keys: a button's `shop` (an Open a shop's) and `to` and `arrive` (a
 * Go to a screen's) are its own.
 */
export function stepsBringBackObjectFields(steps: readonly { ops: readonly Op[] }[]): boolean {
  return steps.some((s) =>
    s.ops.some((o) => {
      const top = o.p.length ? o.p[0] : o.t === 'set' ? o.k : undefined;
      if (top !== 'worlds') return false;
      if (o.t === 'set')
        return (
          (o.p[o.p.length - 1] === 'role' && typeof o.k === 'string' && OLD_ROLE_KEYS.includes(o.k)) ||
          (o.k === 'role' && (oldRole(o.b) || oldRole(o.a))) ||
          holdsOldRole(o.b) ||
          holdsOldRole(o.a)
        );
      return o.t !== 'ord' && holdsOldRole(o.v);
    }),
  );
}

/** A name not in `names`: `base`, else "base (copy)", "base (copy 2)"… (or "base (2)"… with `copy` false). */
export function uniqueName(names: readonly string[], base: string, copy = true): string {
  if (!names.includes(base)) return base;
  for (let n = copy ? 1 : 2; ; n++) {
    const name = copy ? `${base} (copy${n > 1 ? ` ${n}` : ''})` : `${base} (${n})`;
    if (!names.includes(name)) return name;
  }
}

/** New ids given to things that came in as copies, by the id they had: the same copy is used for the next round. */
export type CopyIds = Map<string, string>;
/** The copies made for each copied round (pasting it again uses them). */
const pasted = new Map<string, CopyIds>();

/**
 * Where the bundle has a world, wheel, dice, stat, item or shop with the id of one in `game` but different content (from
 * another copy of the same game), give it a new id, and every reference to it in the bundle too. Returns the bundle so
 * changed, and which things got a new id.
 */
function settleIds<T extends Things>(game: Game, b: T, ids: CopyIds): { b: T; changed: Set<string> } {
  let json = JSON.stringify(b);
  const changed = new Set<string>();
  for (let again = true; again;) {
    again = false;
    const cur = JSON.parse(json) as T;
    for (const [kind] of KINDS)
      for (const x of (cur[kind] ?? []) as Named[]) {
        const mine = (game[kind] as Named[] | undefined)?.find((y) => y.id === x.id);
        if (!mine || sameContent(mine, x)) continue;
        const id = (!changed.has(x.id) && ids.get(x.id)) || newId();
        ids.set(x.id, id);
        changed.delete(x.id);
        changed.add(id);
        // Ids are random (UUIDs): one appears in the JSON only where it is that id.
        json = json.split(JSON.stringify(x.id)).join(JSON.stringify(id));
        again = true;
        break;
      }
  }
  return { b: JSON.parse(json), changed };
}

/** Without its ids (a token's Spend buttons each have one), to tell whether two things are the same otherwise. */
const noIds = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(noIds)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v)
            .filter(([k]) => k !== 'id')
            .map(([k, x]) => [k, noIds(x)]),
        )
      : v;

/** The kinds settleNames matches by name: a round's tokens, stats, shops and 🤫 Cards; a deal's wheel too. */
type NameKind = 'statFields' | 'shops' | 'cards' | 'wheels';
const ROUND_NAMES: readonly NameKind[] = ['statFields', 'shops', 'cards'];

/**
 * Where the bundle brings a token, stat or shop (of `kinds`) this game hasn't got but has one of the same name: a stat
 * of the same type is this game's own (one HP bar, not two, as the templates do; a token only when it's the same thing
 * to hold too: its price, slot, Spend button, one of a kind), and so is a shop or wheel that's the same apart from its
 * ids. Any other comes in under a new id (`copies`: named apart and said to be a copy); a copy made
 * for an earlier round from the same place is used again. Runs before settleIds, so what's this game's own reads as the
 * same there. Returns the bundle so changed, the names of this game's ones it now uses, and the copies' ids.
 */
function settleNames<T extends Things>(
  game: Game,
  bundle: T,
  ids: CopyIds,
  kinds: readonly NameKind[] = ROUND_NAMES,
): { b: T; merged: string[]; copies: Set<string> } {
  type Thing = Named & { type?: string };
  let json = JSON.stringify(bundle);
  const swap = (from: string, to: string) => (json = json.split(JSON.stringify(from)).join(JSON.stringify(to)));
  const key = (name: string) => name.trim().toLowerCase();
  const merged: string[] = [];
  const copies = new Set<string>();
  // This game's own, used in the bundle's place.
  const ours = new Set<string>();
  // (Tokens and stats first: a shop then matches this game's when it uses this game's tokens.)
  for (const kind of kinds) {
    const mine = (game[kind] ?? []) as Thing[];
    for (const x of ((JSON.parse(json) as T)[kind] ?? []) as Thing[]) {
      if (mine.some((y) => y.id === x.id)) continue;
      // A copy made for an earlier round from the same place.
      const before = ids.get(x.id);
      if (before && mine.some((y) => y.id === before)) {
        swap(x.id, before);
        ours.add(before);
        continue;
      }
      // (One with no name, as an untitled 🤫 Card, is matched by its id only: two untitled cards aren’t the same card.)
      const same = key(x.name) ? mine.find((y) => key(y.name) === key(x.name)) : undefined;
      if (!same) continue;
      if (
        kind === 'statFields' ? same.type === x.type && sameContent(held(same), held(x)) : sameContent(noIds({ ...same, name: '' }), noIds({ ...x, name: '' }))
      ) {
        swap(x.id, same.id);
        ours.add(same.id);
        if (!merged.includes(same.name)) merged.push(same.name);
      } else {
        const id = newId();
        ids.set(x.id, id);
        swap(x.id, id);
        copies.add(id);
      }
    }
  }
  const b = JSON.parse(json) as Record<NameKind, Thing[] | undefined>;
  for (const kind of kinds) {
    const mine = (game[kind] ?? []) as Thing[];
    b[kind] = b[kind]?.map((x) => (ours.has(x.id) ? clone(mine.find((y) => y.id === x.id)!) : x));
  }
  return { b: b as unknown as T, merged, copies };
}

/** What makes a token a thing of its own (a Potion that heals isn't one that doesn't): two of a name match only on these. */
const held = (f: Named & Record<string, unknown>) => noIds({ price: f.price, wearable: f.wearable, onUse: f.onUse, spendCost: f.spendCost, unique: f.unique });

/**
 * Add what `bundle` brings to `game` where it hasn't got it, settled first (settleNames, then settleIds): see
 * addBundledRound. Returns the bundle as settled, its references pointing at what the game now has.
 */
function addThings<T extends Things>(game: Game, bundle: T, ids: CopyIds, copied?: string[], merged?: string[], kinds?: readonly NameKind[]): T {
  const named = settleNames(game, bundle, ids, kinds);
  const { b, changed } = settleIds(game, named.b, ids);
  for (const id of named.copies) changed.add(id);
  for (const n of named.merged) if (!merged?.includes(n)) merged?.push(n);
  for (const [kind, word] of KINDS) {
    const list = (game[kind] ?? []) as Named[];
    const extra = clone(((b[kind] ?? []) as Named[]).filter((x) => !list.some((y) => y.id === x.id)));
    if (!extra.length && kind !== 'wheels' && kind !== 'dice') continue;
    for (const x of extra)
      if (changed.has(x.id)) {
        copied?.push(x.name.trim() ? `“${x.name}” ${kindWord(kind, x, word)}` : `untitled ${kindWord(kind, x, word)}`);
        // Two of one name (this game's and the copy) would be hard to tell apart in their list. (An untitled 🤫 Card
        // stays untitled: its list numbers it.)
        if (x.name.trim())
          x.name = uniqueName(
            list.map((y) => y.name),
            x.name,
          );
      }
    (game as Record<Kind, Named[]>)[kind] = [...list, ...extra];
  }
  addMedia(game, b.media);
  return b;
}

/**
 * Put a copy of a bundled round into `game` at `at` (fresh ids, so it never mixes with the original), adding the world,
 * wheels, dice, tokens, stats, shops and files it uses that the game hasn't got. One with the id of one here but other
 * content (from another copy of this game), or the name of one here but other content, comes in as a copy with its own
 * id; `copied` hears what each is ("“Adventure” world"). A token or stat of a name and type this game has (and a shop the
 * same as this game's) is this game's own: `merged` hears its name. `ids` keeps those copies' ids, so more rounds from
 * the same place share them (by default, one set per copied round). Returns the new round.
 */
export function addBundledRound(game: Game, bundle: RoundBundle, at = game.rounds.length, copied?: string[], ids?: CopyIds, merged?: string[]): Round {
  const key = `${bundle.from}\n${bundle.round.id}`;
  if (!ids) pasted.set(key, (ids = pasted.get(key) ?? new Map()));
  // (What the game had before: the wheels, dice, tokens and shops the round brings in are the copy's own.)
  const had = new Set((['wheels', 'dice', 'statFields', 'shops'] as const).flatMap((k) => (game[k] ?? []).map((x) => x.id)));
  const b = addThings(game, bundle, ids, copied, merged);
  const reid = new Map<string, string>();
  const round = reidRound(clone(b.round), reid);
  // Their 👁 Show / 🙈 Hide buttons aimed at the round's slide items or spaces aim at the copy's. (The game's own ones,
  // on a paste into the same game, keep the original's.)
  for (const k of ['wheels', 'dice', 'statFields', 'shops'] as const)
    retargetShows(
      (game[k] ?? []).filter((x) => !had.has(x.id)),
      reid,
    );
  // A round of the same name (pasted twice, or into its own game) is told apart.
  const name = uniqueName(
    game.rounds.map((r, i) => roundName(r, i)),
    roundName(round),
  );
  if (name !== roundName(round)) round.name = name;
  game.rounds.splice(at, 0, round);
  // (As the game holds it: a live game wraps what goes into it.)
  return game.rounds[at];
}

/**
 * The wheel a 🎭 deal of `source` draws from, for Import rounds…: its name, or '' (none, or one the game hasn't got).
 */
export const dealWheelName = (source: Pick<Game, 'wheels'>, deal: Pick<DealPreset, 'wheel'>): string =>
  deal.wheel ? (source.wheels.find((w) => w.id === deal.wheel)?.name ?? '') : '';

/**
 * Import rounds…: a copy of `source`'s 🎭 deal into `game` (fresh ids, a name of its own), with the wheel it draws from,
 * what that wheel uses, and the files its cards show, as a round brings them (addBundledRound; `copied`, `ids` and
 * `merged` as there). Its wheel is this game's own when this game has one of its name that's the same apart from its
 * ids (a ready-made wheel added to both). Null when this game already has the same deal (by name, the same apart from
 * its ids): nothing is added, and nothing goes in `copied`, `merged` or `ids`.
 */
export function addDealFrom(game: Game, source: Game, deal: DealPreset, copied?: string[], ids: CopyIds = new Map(), merged?: string[]): DealPreset | null {
  const d = clone(deal);
  const { wheels, dice, shops, statFields, cards, media } = usedBy(source, d);
  // (As it was, to put back when the deal is one this game has: then nothing comes in, and nothing is said.)
  const was = {
    lists: KINDS.map(([kind]) => [kind, game[kind]] as const),
    media: game.media.length,
    ids: [...ids],
    copied: copied?.length,
    merged: merged?.length,
  };
  const b = addThings(game, { deal: d, worlds: [], wheels, dice, shops, statFields, cards, media }, ids, copied, merged, [...ROUND_NAMES, 'wheels']);
  const key = (name: string) => name.trim().toLowerCase();
  const plain = (x: DealPreset) => noIds({ ...x, name: '' });
  if ((game.deals ?? []).some((x) => key(x.name) === key(b.deal.name) && sameContent(plain(x), plain(b.deal)))) {
    for (const [kind, list] of was.lists) if (game[kind] !== list) (game as Record<Kind, Named[] | undefined>)[kind] = list as Named[] | undefined;
    game.media.splice(was.media);
    ids.clear();
    for (const [k, v] of was.ids) ids.set(k, v);
    copied?.splice(was.copied ?? 0);
    merged?.splice(was.merged ?? 0);
    return null;
  }
  const out = clone(b.deal);
  out.id = newId();
  for (const p of out.parts) {
    p.id = newId();
    for (const e of p.card.elements) e.id = newId();
  }
  out.name = uniqueName(
    (game.deals ?? []).map((x) => x.name),
    out.name,
  );
  game.deals = [...(game.deals ?? []), out];
  // (As the game holds it: a live game wraps what goes into it.)
  return game.deals[game.deals.length - 1];
}

/** What to say about things that came in as copies ("Brought the file’s “Adventure” world as a copy…"), or ''. */
export function copiesMessage(copied: readonly string[], from: string): string {
  if (!copied.length) return '';
  const one = copied.length === 1;
  const list = one ? copied[0] : `${copied.slice(0, -1).join(', ')} and ${copied[copied.length - 1]}`;
  return `Brought ${from}’s ${list} as ${one ? 'a copy' : 'copies'} (this game’s ${one ? 'is' : 'are'} unchanged)`;
}

/** What to say about this game's tokens, stats or shops a round now uses ("Used this game’s “HP” and “Gold”"), or ''. */
export function mergedMessage(merged: readonly string[]): string {
  if (!merged.length) return '';
  const list = merged.map((n) => `“${n}”`);
  return `Used this game’s ${list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`}`;
}

/** The same bytes? */
async function sameBytes(a: Blob, b: Blob): Promise<boolean> {
  if (a.size !== b.size) return false;
  const [x, y] = await Promise.all([a.arrayBuffer(), b.arrayBuffer()]).then((v) => v.map((buf) => new Uint8Array(buf)));
  return x.every((v, i) => v === y[i]);
}

/**
 * Another game's files, read from its file (`held`, by id) and not stored yet, made ready to be stored: one with the id
 * of a file this browser already holds (`existing`: this game's, a recent game's…) but other bytes (from another copy of
 * the same game, changed since) gets a new id, and so does every reference to it in `other`, so storing it never changes
 * what another game shows. Returns the game so changed, the files to store (one already held with the same bytes isn't),
 * and the new ids (the copies).
 */
export async function settleFiles(
  other: Game,
  held: ReadonlyMap<string, Blob>,
  existing: (id: string) => Blob | undefined | Promise<Blob | undefined>,
): Promise<{ game: Game; store: [string, Blob][]; copies: Set<string> }> {
  let json = JSON.stringify(other);
  const store: [string, Blob][] = [];
  const copies = new Set<string>();
  for (const ref of other.media) {
    const blob = held.get(ref.id);
    if (!blob) continue;
    const ours = await existing(ref.id);
    // Not held yet (or lost, which these bytes bring back), or the very same file.
    if (!ours) {
      store.push([ref.id, blob]);
      continue;
    }
    if (await sameBytes(ours, blob)) continue;
    const id = newId();
    json = json.split(JSON.stringify(ref.id)).join(JSON.stringify(id));
    // An uploaded font is also named by its family in the CSS font lists that use it ('jb-…', sans-serif).
    if (ref.kind === 'font') json = json.split(uploadedFamily(ref.id)).join(uploadedFamily(id));
    store.push([id, blob]);
    copies.add(id);
  }
  return { game: JSON.parse(json), store, copies };
}

/** Add files of another game that this one hasn't got (a name already taken here gets another). */
export function addMedia(game: Game, refs: readonly MediaRef[]): void {
  for (const m of refs)
    if (!game.media.some((x) => x.id === m.id))
      game.media.push({
        ...clone(m),
        name: uniqueMediaName(
          game.media.map((x) => x.name),
          m.name,
        ),
      });
}

/** Where a new round goes: at the end, before any Final rounds there (so the Final stays last), unless it's a Final. */
export function placeFor(game: Game, round: Round): number {
  // The game's first slides round is its introduction: it goes first.
  if (round.mode === 'slides' && !game.rounds.some((r) => r.mode === 'slides')) return 0;
  let at = game.rounds.length;
  if (round.mode !== 'final') while (at > 0 && game.rounds[at - 1].mode === 'final') at--;
  return at;
}
