// 🏦 The Bank (docs/TOKEN-BANK-SPEC.md, Part C): every token the players can hold, in one list, as the host panel shows it
// (the 🏦 chip's box on the tools row). Read through liveGame, so a token made up tonight is there. A list, not a supply:
// a give makes tokens, as ＋ does. In one window the panel is on stream: a 🔒 token is "🔒 Token 2" and nothing else (a
// masked row carries its id and its label only, so a screen can't give it away by accident), and a prize viewers may not
// have seen yet isn't listed (prizes.ts prizeNotOut), only counted as there being some. Pure: bank.test.ts.
import { type Id, type Game, type Session, type StatField } from './model';
import { prizeNotOut } from './prizes';
import { chipAtZero, playerFields, statNumber, tokenMax } from './toolset';
import { liveGame, maskedTokenLabel, PANEL_VIEWER, statSeenBy, tokenHeading, type Viewer } from './visibility';

/** A Bank group: One of a kind · Counts · Things · Made up tonight · 🔒 Kept off stream · the prizes not out (🫣 Peek). */
export type BankKind = 'unique' | 'count' | 'thing' | 'madeUp' | 'locked' | 'prizes';

/** Someone holding some of a token: a player in the game, or one taken out of it (`out`: greyed, never changed). */
export interface BankHolder {
  id: Id;
  name: string;
  n: number;
  out?: true;
}

/** One token as the Bank lists it: whole, or masked (its id and "🔒 Token 2", nothing more). */
export type BankRow =
  | { masked: true; id: Id; label: string }
  | {
      masked?: undefined;
      id: Id;
      /** Its heading: its emoji, then its name ("🎟 Tickets", "Mario"). */
      label: string;
      kind: Exclude<BankKind, 'locked' | 'prizes'>;
      /** Its picture (a media id) or its symbol, for the chip's face. */
      icon?: string;
      symbol?: string;
      /** Who holds some, the players in the game first, then those taken out of it. */
      holders: BankHolder[];
      /** How many the players in the game hold in all (not those taken out of it). */
      held: number;
      /** The most anyone holds (none: no max; one of a kind: 1). */
      max?: number;
      /** Viewers don't see it as the show has it (shown here with the host's eyes, or with 🫣 Peek): 🔒 after its name. */
      locked?: true;
    };

export interface BankGroup {
  kind: BankKind;
  heading: string;
  rows: BankRow[];
}

/** What the Bank lists, and whether anything in it is kept off stream (its 🫣 Peek shows then). */
export interface BankList {
  groups: BankGroup[];
  /** Prizes viewers may not have seen are held back: "＋ Prizes not out yet" at its foot (no number). */
  prizesHeld: boolean;
  /** Something here is masked or held back from `viewer` (🫣 Peek would show it). */
  hides: boolean;
  /** How many tokens it lists (Find a token shows past 12). */
  count: number;
}

export const BANK_HEADINGS: Record<BankKind, string> = {
  unique: 'One of a kind',
  count: 'Counts',
  thing: 'Things',
  madeUp: 'Made up tonight',
  locked: '🔒 Kept off stream',
  prizes: 'Prizes not out yet',
};
const ORDER: BankKind[] = ['unique', 'count', 'thing', 'madeUp', 'locked', 'prizes'];

/**
 * The players' tokens as the Bank lists them to `viewer` (the host panel's: panelViewer), in the game's order inside
 * each group. `peek` (🫣 Peek on, one window): every row whole, the 🔒 ones where they stand (they don't jump to their
 * groups) and the prizes not out listed. Empty groups are left out.
 */
export function bankList(game: Game, session: Session, viewer: Viewer, { peek = false }: { peek?: boolean } = {}): BankList {
  const live = liveGame(game, session);
  const tokens = playerFields(live).filter((f) => f.type === 'number');
  const made = new Set((session.madeUp ?? []).map((f) => f.id));
  const by = new Map<BankKind, BankRow[]>();
  const put = (k: BankKind, r: BankRow) => by.set(k, [...(by.get(k) ?? []), r]);
  let prizesHeld = false;
  let hides = false;
  for (const f of tokens) {
    const masked = !statSeenBy(f, viewer);
    if (masked && !peek) {
      hides = true;
      put('locked', { masked: true, id: f.id, label: maskedTokenLabel(live, f, viewer, tokenHeading(f)) });
      continue;
    }
    // (A 🔒 one is never held back as a prize: masked, it names nothing, and listing it always says nothing of whether
    // anyone has it.)
    const notOut = !masked && viewer.kind !== 'host' && prizeNotOut(game, session, f);
    if (notOut) hides = true;
    if (notOut && !peek) {
      prizesHeld = true;
      continue;
    }
    const kind: Exclude<BankKind, 'locked' | 'prizes'> = made.has(f.id) ? 'madeUp' : f.unique ? 'unique' : chipAtZero(f) ? 'count' : 'thing';
    if (masked) hides = true;
    // (Peek on: a 🔒 one is whole, and still where it stood.)
    put(masked ? 'locked' : notOut ? 'prizes' : kind, wholeRow(live, session, f, kind, !statSeenBy(f, PANEL_VIEWER)));
  }
  const groups = ORDER.flatMap((k) => (by.get(k)?.length ? [{ kind: k, heading: BANK_HEADINGS[k], rows: by.get(k)! }] : []));
  return { groups, prizesHeld, hides, count: groups.reduce((n, g) => n + g.rows.length, 0) };
}

/** A token's row with everything on it (the host's eyes, or what viewers see anyway). */
function wholeRow(live: Game, session: Session, f: StatField, kind: Exclude<BankKind, 'locked' | 'prizes'>, locked: boolean): BankRow {
  const holders: BankHolder[] = [
    ...session.players.flatMap((p) => {
      const n = statNumber(live, session, p.id, f);
      return n > 0 ? [{ id: p.id, name: p.name, n }] : [];
    }),
    ...(session.removedPlayers ?? []).flatMap((p) => {
      const n = statNumber(live, session, p.id, f);
      return n > 0 ? [{ id: p.id, name: p.name, n, out: true as const }] : [];
    }),
  ];
  const max = tokenMax(f);
  return {
    id: f.id,
    label: tokenHeading(f),
    kind,
    ...(f.icon ? { icon: f.icon } : {}),
    ...(f.symbol ? { symbol: f.symbol } : {}),
    holders,
    held: holders.reduce((n, h) => n + (h.out ? 0 : h.n), 0),
    ...(max !== undefined ? { max } : {}),
    ...(locked ? { locked: true as const } : {}),
  };
}

/** The small words after a whole row's name: "· Bob", "· not held", "· Bob (out)"; "· 7 held" (nothing when none). */
export function bankAfter(r: BankRow): string {
  if (r.masked) return '';
  if (r.kind === 'unique') {
    const h = r.holders[0];
    return h ? `· ${h.name}${h.out ? ' (out)' : ''}` : '· not held';
  }
  return r.held ? `· ${r.held.toLocaleString()} held` : '';
}

/** Who holds some, in words for a tooltip: "Ann 3, Cy 1" (one of a kind: "Bob"; out: "Bob (out)"). */
export function bankHolders(r: BankRow): string {
  if (r.masked) return '';
  return r.holders.map((h) => `${h.name}${h.out ? ' (out)' : ''}${r.kind === 'unique' ? '' : ` ${h.n.toLocaleString()}`}`).join(', ');
}

/**
 * The rows whose words match what's typed in Find a token (any case, anywhere in the label): a masked one by its "🔒
 * Token 2", never by its real name (it carries none). Nothing typed: all of them.
 */
export function bankFind<T extends { label: string }>(rows: readonly T[], typed: string): T[] {
  const key = typed.trim().toLowerCase();
  return key ? rows.filter((r) => r.label.toLowerCase().includes(key)) : [...rows];
}
