// The play history (the 📜 Log's one list): score changes, steps (RPG and board-game moves, tokens, tiles marked
// played, the picker, Players and Final changes) and rolls in one list, newest first, and the order Undo goes through
// them. Pure functions over the session, like session.ts.
import { describeStep, findClueRef, inSteps, stepOf } from './session';
import { redoOrder, stepText, type Undone } from './toolset';
import type { Game, ScoreEvent, Session } from './model';

/** done: counts now · redo: undone, Redo brings it back · off: turned off with ✕ Don't count (only ↩ Count again brings it back). */
export type TimelineState = 'done' | 'redo' | 'off';

type Row = { id: string; ts: number; text: string; round?: number } & (
  | { kind: 'score'; events: ScoreEvent[]; state: TimelineState; clueId?: string }
  /** `score`: points the step spent or earned inside it (a purchase, a sale: its Undo takes them back with it). */
  | { kind: 'action'; state: 'done' | 'redo'; score?: ScoreEvent[] }
  | { kind: 'roll'; source: 'wheel' | 'dice' | 'rolloff' }
);

/**
 * A row, and `steps`: how many Undos its "Undo to here" takes (every Undo newer than it), or for an undone row how
 * many Redos its "Redo to here" takes.
 */
export type TimelineRow = Row & { steps: number };

/** One Undo's worth: a score step (by stepOf) or an action-log step (by id). */
export interface UndoStep {
  log: 'score' | 'action';
  id: string;
  ts: number;
}

/**
 * The newest score change Undo can take back: a present player's, not undone (removed players' changes stay), and not
 * part of a step (its own Undo takes those).
 */
function lastScore(session: Session): ScoreEvent | undefined {
  const here = new Set(session.players.map((p) => p.id));
  const folded = inSteps(session);
  for (let i = session.scoreLog.length - 1; i >= 0; i--) {
    const e = session.scoreLog[i];
    if (!e.undone && here.has(e.playerId) && !folded.has(e.id)) return e;
  }
  return undefined;
}

/** What the next Undo takes back: the newest of a score change and a step (the step when they're as old). */
export function nextUndo(session: Session): UndoStep | null {
  const a = session.actionLog?.at(-1);
  const s = lastScore(session);
  if (a && (!s || a.ts >= s.ts)) return { log: 'action', id: a.id, ts: a.ts };
  return s ? { log: 'score', id: stepOf(s), ts: s.ts } : null;
}

/** Every Undo there is, in the order pressing Ctrl+Z again and again would take them (newest first). */
export function undoOrder(session: Session): UndoStep[] {
  const here = new Set(session.players.map((p) => p.id));
  const folded = inSteps(session);
  const scores: UndoStep[] = [];
  const seen = new Set<string>();
  for (let i = session.scoreLog.length - 1; i >= 0; i--) {
    const e = session.scoreLog[i];
    const id = stepOf(e);
    if (e.undone || !here.has(e.playerId) || folded.has(e.id) || seen.has(id)) continue;
    seen.add(id);
    scores.push({ log: 'score', id, ts: e.ts });
  }
  const actions = [...(session.actionLog ?? [])].reverse().map((a): UndoStep => ({ log: 'action', id: a.id, ts: a.ts }));
  const out: UndoStep[] = [];
  while (actions.length || scores.length) out.push((actions[0] && (!scores[0] || actions[0].ts >= scores[0].ts) ? actions : scores).shift()!);
  return out;
}

/**
 * A Final judgment says which it was ("$0 (Ann) · Final Jeopardy! ✔"). (A miss that cost nothing
 * says ✘ already: "✘ cost nothing (Ann, was −$200)".)
 */
const judged = (e: ScoreEvent) => (e.right === undefined || e.stake ? '' : e.right ? ' ✔' : ' ✘');

/** The round a score change was given in (older saves: its clue's round, or its Final's). */
function roundOf(game: Game, e: ScoreEvent): number | undefined {
  if (e.round !== undefined) return e.round;
  if (!e.clueId) return undefined;
  if (e.clueId.startsWith('final:')) {
    const i = game.rounds.findIndex((r) => r.id === e.clueId!.slice(6));
    return i >= 0 ? i : undefined;
  }
  return findClueRef(game, e.clueId)?.round;
}

/**
 * Every score step, step and roll, newest first, with the steps that were undone (and can be redone) on top: Undo
 * always takes the newest, so they are the newest there are. `sym` is the game's points symbol. `hide`: a single
 * window, where the steps say their quiet text (a secret board-game space not revealed yet as “? (secret)”). `undone`:
 * play's Undos, newest last (see redoFrom): the undone steps are listed in the order ↷ Redo brings them back, the next
 * one at the bottom, just over "● Now".
 */
export function timelineRows(session: Session, game: Game, sym: string, hide = false, undone: readonly Undone[] = []): TimelineRow[] {
  const folded = inSteps(session);
  const redoIds = new Set(session.redoStack);
  const byStep = new Map<string, ScoreEvent[]>();
  for (const e of session.scoreLog) {
    if (folded.has(e.id)) continue;
    const list = byStep.get(stepOf(e)) ?? [];
    list.push(e);
    byStep.set(stepOf(e), list);
  }
  const rows: Row[] = [];
  for (const [id, events] of byStep) {
    const state: TimelineState = events.some((e) => !e.undone) ? 'done' : events.some((e) => redoIds.has(e.id)) ? 'redo' : 'off';
    const ts = Math.max(...events.map((e) => e.ts));
    rows.push({
      kind: 'score',
      id,
      ts,
      text: describeStep(session, events, sym, hide, game) + judged(events[0]),
      events,
      state,
      clueId: events[0].clueId,
      round: roundOf(game, events[0]),
    });
  }
  const points = (a: { score?: ScoreEvent[] }) => (a.score?.length ? { score: a.score } : {});
  for (const a of session.actionLog ?? [])
    rows.push({ kind: 'action', id: a.id, ts: a.ts, text: stepText(a, hide), round: a.round, state: 'done', ...points(a) });
  for (const a of session.actionRedo ?? [])
    rows.push({ kind: 'action', id: a.id, ts: a.ts, text: stepText(a, hide), round: a.round, state: 'redo', ...points(a) });
  for (const r of session.rollLog ?? []) rows.push({ kind: 'roll', id: r.id, ts: r.ts, text: `${r.name}: ${r.result}`, source: r.source });
  // (One Redo can't reach (none should be): on top, by time.)
  const redoAt = new Map(redoOrder(session, undone).map((u, i) => [`${u.log}:${u.id}`, i]));
  const pos = (r: Row) => redoAt.get(`${r.kind}:${r.id}`) ?? Infinity;
  const redo = rows.filter((r) => r.kind !== 'roll' && r.state === 'redo').sort((a, b) => pos(b) - pos(a) || b.ts - a.ts);
  const rest = rows.filter((r) => !redo.includes(r)).sort((a, b) => b.ts - a.ts);
  // Undo to here: every Undo newer than the row (a roll, or a change turned off with ✕ Don't count, marks a moment).
  const order = undoOrder(session);
  const at = new Map(order.map((u, i) => [u.id, i]));
  const back = (r: Row) => at.get(r.id) ?? order.filter((u) => u.ts > r.ts).length;
  return [...redo.map((r, i): TimelineRow => ({ ...r, steps: redo.length - i })), ...rest.map((r): TimelineRow => ({ ...r, steps: back(r) }))];
}

/**
 * The 📜 Log's "Only scores" tick: the score rows, and the steps with points inside them (a purchase, a sale), in the
 * same order with the same `steps` (↶ Undo to here still counts every step). Rolls and steps without points go.
 */
export const scoreRows = (rows: readonly TimelineRow[]): TimelineRow[] => rows.filter((r) => r.kind === 'score' || (r.kind === 'action' && !!r.score?.length));

/**
 * Why ↷ Redo just this can't bring back the undone score step `step` on its own (null: it can), named as the list
 * names the steps (`hide`: their quiet text, in one window). Refused when it's the next Redo anyway, or when it
 * depends on a step ↷ Redo brings back before it: an Undo that took its player out of the game, a mark on the same
 * clue (a switched verdict, the buzzers, the steal and the countdown follow the marks in order), a 🏅 ranking of the
 * same thing (one counts at a time), the same player's
 * Final verdict, or, for an award that made its player the picker or a Final verdict, a step that set the picker or the
 * Final (or another award that made its player the picker: each moves it on from whoever the one before left).
 */
export function redoStepBlocker(session: Session, step: string, undone: readonly Undone[], sym: string, hide = false): string | null {
  const waitingIds = new Set(session.redoStack);
  const waiting = (id: string) => session.scoreLog.filter((e) => stepOf(e) === id && waitingIds.has(e.id));
  const events = waiting(step);
  if (!events.length) return 'It isn’t waiting for Redo';
  const order = redoOrder(session, undone);
  const at = order.findIndex((u) => u.log === 'score' && u.id === step);
  if (at === 0) return 'It’s next: ↷ Redo brings it back';
  const before = at < 0 ? order : order.slice(0, at);
  const actions = new Map((session.actionRedo ?? []).map((a) => [a.id, a]));
  const keys = (u: UndoStep) => Object.keys(JSON.parse(actions.get(u.id)?.after ?? '{}'));
  const name = (u: UndoStep) => (u.log === 'action' ? stepText(actions.get(u.id) ?? { text: '?' }, hide) : describeStep(session, waiting(u.id), sym, hide));
  const on = (u: UndoStep) => `It depends on “${name(u)}”, undone before it: use ↷ Redo to here`;
  // (Newest first: the step nearest to it.)
  const find = (test: (u: UndoStep) => boolean) => [...before].reverse().find(test);
  const here = new Set(session.players.map((p) => p.id));
  if (events.some((e) => !here.has(e.playerId))) {
    const u = find((u) => u.log === 'action' && keys(u).includes('players'));
    return u ? on(u) : 'Its player isn’t in the game';
  }
  const ids = new Set(events.map((e) => e.id));
  const clash = find(
    (u) =>
      u.log === 'score' &&
      waiting(u.id).some(
        (x) =>
          // (🏅 Another ranking of the same thing: only one counts, so they come back in order.)
          events.some((e) => !!e.rank && e.rank.key === x.rank?.key) ||
          events.some((e) => e.switched?.includes(x.id)) ||
          x.switched?.some((id) => ids.has(id)) ||
          events.some((e) => !!e.clueId && e.clueId === x.clueId && (!e.clueId.startsWith('final:') || e.playerId === x.playerId)),
      ),
  );
  if (clash) return on(clash);
  if (events.some((e) => e.picker || e.clueId?.startsWith('final:'))) {
    const u = find((u) => u.log === 'action' && keys(u).some((k) => k === 'currentPickerId' || k.startsWith('final:') || k.startsWith('step:')));
    if (u) return on(u);
  }
  // (Each award moves the picker on from whoever the one before it left.)
  if (events.some((e) => e.picker)) {
    const u = find((u) => u.log === 'score' && waiting(u.id).some((x) => x.picker));
    if (u) return on(u);
  }
  return null;
}

/** The row is still undone, so "Redo to here" goes on. */
export function stillUndone(session: Session, row: TimelineRow): boolean {
  if (row.kind === 'action') return !!session.actionRedo?.some((a) => a.id === row.id);
  if (row.kind !== 'score') return false;
  const ids = new Set(row.events.map((e) => e.id));
  return session.redoStack.some((id) => ids.has(id));
}
