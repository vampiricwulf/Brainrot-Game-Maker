import { describe, expect, it } from 'vitest';
import { newGame, type Action, type BoardGameRound, type Game } from '../../lib/model';
import { app } from '../../lib/app.svelte';
import { newBoardGameRound } from '../../lib/boardgame';
import { addLiveSpace, connectSpaces, deleteLiveSpace, disconnectSpaces, keepBoard, linkAt, refuge, reverseLink, toggleBothWays } from '../../lib/boardedit';
import { newWheel } from '../../lib/tools';
import { goToRound, newSession } from '../../lib/session';
import { newStatField, redoAction, stepText, undoAction } from '../../lib/toolset';
import {
  boardEdit,
  editAdd,
  editAllNames,
  editAt,
  editConnect,
  editDelete,
  editDeleteAll,
  editDisconnect,
  editDrag,
  editFocus,
  editKeep,
  editPicked,
  editShowName,
  editSpace,
  editStart,
  editToggle,
  setEditing,
} from './boardedit.svelte';

/** A game with a 12-space loop (Start, Space 2…Space 12) and two players, playing it. */
function setup() {
  const game = newGame();
  game.players = [
    { id: 'a', name: 'Ann', color: '#e6194b' },
    { id: 'b', name: 'Bob', color: '#3cb44b' },
  ];
  const round = newBoardGameRound('Board');
  game.rounds.push(round);
  const session = newSession(game);
  goToRound(session, game, 0);
  const bs = session.boardgames![round.id];
  const id = (name: string) => round.spaces.find((s) => s.name === name)!.id;
  return { game, round, session, bs, id };
}
const names = (round: BoardGameRound, ids: string[]) => ids.map((i) => round.spaces.find((s) => s.id === i)?.name);

describe('editing a board during play: the operations', () => {
  it('adds a space, after the picked one on the path (taking over where it led)', () => {
    const { round, id } = setup();
    const s = addLiveSpace(round, { x: 5000, y: -20 }, round.spaces[4]);
    expect(s.name).toBe('Space 13');
    expect([s.x, s.y]).toEqual([1880, 40]);
    expect(names(round, round.spaces[4].next)).toEqual(['Space 13']);
    expect(names(round, s.next)).toEqual(['Space 6']);
    // On its own: no links.
    expect(addLiveSpace(round, { x: 900, y: 500 }).next).toEqual([]);
    expect(id('Space 14')).toBeTruthy();
  });

  it('a space put after one on a both-ways path keeps the path both ways (no fork back), and deleting it joins the path up', () => {
    const { round, session, bs, id } = setup();
    const [a, b, c] = ['Space 4', 'Space 5', 'Space 6'].map((n) => round.spaces.find((s) => s.name === n)!);
    connectSpaces(round, b.id, a.id);
    connectSpaces(round, c.id, b.id);
    // Space 4 ⇄ Space 5 ⇄ Space 6: a space after Space 5 goes between it and Space 6, both ways.
    const n = addLiveSpace(round, { x: 900, y: 500 }, b);
    expect(names(round, b.next).sort()).toEqual(['Space 13', 'Space 4']);
    expect(names(round, n.next).sort()).toEqual(['Space 5', 'Space 6']);
    expect(names(round, c.next)).toContain('Space 13');
    expect(names(round, c.next)).not.toContain('Space 5');
    // Deleting the new space: Space 5 ⇄ Space 6 again (not two dead ends).
    deleteLiveSpace(session, round, bs, n.id);
    expect(names(round, b.next).sort()).toEqual(['Space 4', 'Space 6']);
    expect(names(round, c.next)).toContain('Space 5');
    expect(id('Space 6')).toBe(c.id);
  });

  it('connects and disconnects spaces, both ways or one, and reverses a link', () => {
    const { round, id } = setup();
    expect(connectSpaces(round, id('Space 3'), id('Space 7'))).toBe(true);
    expect(connectSpaces(round, id('Space 3'), id('Space 7'))).toBe(false);
    expect(connectSpaces(round, id('Space 3'), id('Space 3'))).toBe(false);
    expect(names(round, round.spaces[2].next)).toEqual(['Space 4', 'Space 7']);
    toggleBothWays(round, id('Space 3'), id('Space 7'));
    expect(names(round, round.spaces[6].next)).toEqual(['Space 8', 'Space 3']);
    toggleBothWays(round, id('Space 3'), id('Space 7'));
    expect(names(round, round.spaces[6].next)).toEqual(['Space 8']);
    reverseLink(round, id('Space 3'), id('Space 7'));
    expect(names(round, round.spaces[2].next)).toEqual(['Space 4']);
    expect(names(round, round.spaces[6].next)).toEqual(['Space 8', 'Space 3']);
    expect(disconnectSpaces(round, id('Space 3'), id('Space 7'))).toBe(true);
    expect(names(round, round.spaces[6].next)).toEqual(['Space 8']);
    expect(disconnectSpaces(round, id('Space 3'), id('Space 7'))).toBe(false);
  });

  it('deletes a space: the players on it go to the space before it, and the path closes up', () => {
    const { session, round, bs, id } = setup();
    bs.positions.a = { space: id('Space 5') };
    bs.fork = { playerId: 'b', at: id('Space 5'), stepsLeft: 2 };
    expect(refuge(round, id('Space 5'))?.name).toBe('Space 4');
    const d = deleteLiveSpace(session, round, bs, id('Space 5'))!;
    expect(d.text).toBe('Deleted space “Space 5” (Ann moved to Space 4)');
    expect(d.moved).toEqual([{ playerId: 'a', to: id('Space 4') }]);
    expect(bs.positions.a.space).toBe(id('Space 4'));
    expect(names(round, round.spaces.find((s) => s.name === 'Space 4')!.next)).toEqual(['Space 6']);
    expect(bs.fork).toBeUndefined();
    expect(round.spaces).toHaveLength(11);
  });

  it('deleting a fork: the space before it leads both ways (the loop isn’t cut)', () => {
    const { session, round, bs, id } = setup();
    // ⑂ Space 4 leads to Space 5 and to Space 13, which rejoins at Space 6.
    const fork = addLiveSpace(round, { x: 900, y: 500 });
    fork.next = [id('Space 6')];
    round.spaces[3].next.push(fork.id);
    expect(deleteLiveSpace(session, round, bs, id('Space 4'))!.bridged).toBe(true);
    expect(names(round, round.spaces[2].next)).toEqual(['Space 5', 'Space 13']);
  });

  it('deleting a space moves a removed player’s kept place too, but names only those still playing', () => {
    const { session, round, bs, id } = setup();
    bs.positions.a = { space: id('Space 5') };
    // Cat was taken out in 👥 Players: her place is kept, for if she comes back.
    bs.positions.c = { space: id('Space 5') };
    const d = deleteLiveSpace(session, round, bs, id('Space 5'))!;
    expect(d.text).toBe('Deleted space “Space 5” (Ann moved to Space 4)');
    expect(bs.positions.c.space).toBe(id('Space 4'));
    bs.positions.a = { space: id('Space 6') };
    expect(deleteLiveSpace(session, round, bs, id('Space 4'))!.text).toBe('Deleted space “Space 4”');
    expect(bs.positions.c.space).toBe(id('Space 3'));
  });

  it('deleting Start moves Start; a space nobody leads to sends its players on, or to the nearest', () => {
    const { session, round, bs, id } = setup();
    round.start = id('Start');
    // Everyone starts on Start. Space 12 gone, the loop closes up: Space 11 leads to Start, so they go back to it.
    deleteLiveSpace(session, round, bs, id('Space 12'));
    const d = deleteLiveSpace(session, round, bs, id('Start'))!;
    expect(d.text).toBe('Deleted space “Start” (Ann & Bob moved to Space 11)');
    // (The loop closed up over Start: Space 11 → Space 2.) A path now: nobody leads to Space 2, so someone on it goes on.
    disconnectSpaces(round, id('Space 11'), id('Space 2'));
    bs.positions.b = { space: id('Space 2') };
    expect(deleteLiveSpace(session, round, bs, id('Space 2'))!.text).toBe('Deleted space “Space 2” (Bob moved to Space 3)');
    expect(round.start).toBeUndefined();
    // A space on its own: the nearest.
    const lone = addLiveSpace(round, { x: 1000, y: 330 });
    bs.positions.a = { space: lone.id };
    expect(deleteLiveSpace(session, round, bs, lone.id)!.text).toBe('Deleted space “Space 12” (Ann moved to Space 3)');
  });

  it('a button that sent players to a deleted space points nowhere', () => {
    const { session, round, bs, id } = setup();
    round.spaces[0].onLand = [{ id: 'x', do: 'goto', space: id('Space 9'), who: 'party' }];
    deleteLiveSpace(session, round, bs, id('Space 9'));
    expect(round.spaces[0].onLand[0]).toMatchObject({ do: 'goto', space: undefined });
  });

  it('finds the link under a point (not far from it)', () => {
    const { round, id } = setup();
    // Start (360, 300) → Space 2 (660, 300).
    expect(linkAt(round, { x: 510, y: 310 })).toEqual({ from: id('Start'), to: id('Space 2') });
    expect(linkAt(round, { x: 510, y: 400 })).toBeNull();
  });

  it('💾 Keep for next time copies the board into the other copy of the game, and only then', () => {
    const { game, round, session, bs, id } = setup();
    const saved: Game = JSON.parse(JSON.stringify(game));
    addLiveSpace(round, { x: 900, y: 500 }, round.spaces[0]);
    deleteLiveSpace(session, round, bs, id('Space 7'));
    const savedRound = saved.rounds[0] as BoardGameRound;
    expect(savedRound.spaces).toHaveLength(12);
    expect(keepBoard(game, saved, round.id)).toBe('Kept the board of “Board” in the game');
    expect(savedRound.spaces.map((s) => s.name)).toEqual(round.spaces.map((s) => s.name));
    // A copy: changing the board in play again leaves the kept one as it is.
    round.spaces[0].name = 'Go';
    expect(savedRound.spaces[0].name).toBe('Start');
    saved.rounds = [];
    expect(keepBoard(game, saved, round.id)).toBe('“Board” isn’t in the game in the editor any more');
  });

  it('💾 Keep for next time keeps what the round moves by: dice, linked dice, a wheel only when the editor has it', () => {
    const { game, round } = setup();
    game.dice = [{ id: 'big', name: 'Big Dice', dice: [{ id: 'x', sides: 12, count: 2 }], showTotal: true }];
    game.wheels = [newWheel('Steps wheel', ['1', '2'])];
    const saved: Game = JSON.parse(JSON.stringify(game));
    const savedRound = saved.rounds[0] as BoardGameRound;
    round.mover = { kind: 'dice', dice: '2d6' };
    expect(keepBoard(game, saved, round.id)).toBe('Kept the board of “Board” in the game');
    expect(savedRound.mover).toEqual({ kind: 'dice', dice: '2d6' });
    // Saved dice: the editor's name for them.
    saved.dice[0].name = 'Huge Dice';
    round.mover = { kind: 'dice', dice: 'Big Dice', diceId: 'big' };
    keepBoard(game, saved, round.id);
    expect(savedRound.mover).toEqual({ kind: 'dice', dice: 'Huge Dice', diceId: 'big' });
    // Dice the editor's game hasn't, readable: kept without the link.
    round.mover = { kind: 'dice', dice: 'd8', diceId: 'gone' };
    keepBoard(game, saved, round.id);
    expect(savedRound.mover).toEqual({ kind: 'dice', dice: 'd8' });
    // Unreadable and unlinked there: Move by is left, and the words say so.
    round.mover = { kind: 'dice', dice: 'Lost dice', diceId: 'gone' };
    expect(keepBoard(game, saved, round.id)).toBe('Kept the board of “Board” in the game (Move by not kept: its dice aren’t in the game in the editor)');
    expect(savedRound.mover).toEqual({ kind: 'dice', dice: 'd8' });
    // One space a turn as is; a wheel the editor has, as is; one it hasn't: left, with the words.
    round.mover = { kind: 'step' };
    keepBoard(game, saved, round.id);
    expect(savedRound.mover).toEqual({ kind: 'step' });
    round.mover = { kind: 'wheel', wheel: game.wheels[0].id };
    keepBoard(game, saved, round.id);
    expect(savedRound.mover).toEqual({ kind: 'wheel', wheel: game.wheels[0].id });
    saved.wheels = [];
    round.mover = { kind: 'dice', dice: 'd6' };
    keepBoard(game, saved, round.id);
    round.mover = { kind: 'wheel', wheel: game.wheels[0].id };
    expect(keepBoard(game, saved, round.id)).toBe('Kept the board of “Board” in the game (Move by not kept: its wheel isn’t in the game in the editor)');
    expect(savedRound.mover).toEqual({ kind: 'dice', dice: 'd6' });
  });

  it('💾 Keep for next time brings along a token made in the show that a kept space’s button gives', () => {
    const { game, round, session } = setup();
    const saved: Game = JSON.parse(JSON.stringify(game));
    // (＋ New token… in ✎ Edit board › ⚙ Buttons…: added straight to the game being played.)
    game.statFields = [...(game.statFields ?? []), { ...newStatField('Key'), id: 'key', unique: true }];
    round.spaces[3].onLand = [{ id: 'give', do: 'item', item: 'key', qty: 1, op: 'give' }] as Action[];
    const was = app.game;
    app.game = saved;
    try {
      editKeep(game, session);
      expect(saved.statFields?.map((f) => f.name)).toContain('Key');
      expect((saved.rounds[0] as BoardGameRound).spaces[3].onLand?.[0]).toMatchObject({ item: 'key' });
    } finally {
      app.game = was;
    }
  });
});

describe('✎ Edit this space (the stage’s space menu)', () => {
  it('opens ✎ Edit board with that space picked, nothing else selected or waiting', () => {
    const { id } = setup();
    setEditing(false);
    boardEdit.also = [id('Space 2')];
    boardEdit.adding = true;
    editAt(id('Space 5'));
    expect([boardEdit.on, boardEdit.sel, boardEdit.also, boardEdit.adding]).toEqual([true, id('Space 5'), [], false]);
    setEditing(false);
  });
});

describe('editing a board during play: each edit is a named undo step', () => {
  it('adds, connects, disconnects, renames and deletes, and Undo puts the board (and the players) back', () => {
    const { game, round, session, bs, id } = setup();
    setEditing(true);
    const log = () => session.actionLog?.at(-1)?.text;
    boardEdit.sel = id('Space 5');
    editAdd(game, session, { x: 900, y: 600 });
    expect(log()).toBe('Added space “Space 13” after “Space 5”');
    expect(boardEdit.sel).toBe(id('Space 13'));
    editConnect(game, session, id('Space 13'), id('Space 9'));
    expect(log()).toBe('Connected Space 13 → Space 9');
    editDisconnect(game, session, { from: id('Space 13'), to: id('Space 9') });
    expect(log()).toBe('Disconnected Space 13 → Space 9');
    editSpace(game, session, id('Space 13'), 'Renamed space “Space 13” to “Nap time”', (s) => (s.name = 'Nap time'));
    bs.positions.a = { space: id('Nap time') };
    editDelete(game, session, id('Nap time'));
    expect(log()).toBe('Deleted space “Nap time” (Ann moved to Space 5)');
    expect(round.spaces).toHaveLength(12);
    expect(bs.positions.a.space).toBe(id('Space 5'));

    undoAction(session, game);
    expect(round.spaces.map((s) => s.name)).toContain('Nap time');
    expect(session.boardgames![round.id].positions.a.space).toBe(id('Nap time'));
    undoAction(session, game);
    expect(round.spaces.map((s) => s.name)).toContain('Space 13');
    redoAction(session, game);
    expect(round.spaces.map((s) => s.name)).toContain('Nap time');
    for (let i = 0; i < 4; i++) undoAction(session, game);
    expect(round.spaces).toHaveLength(12);
    expect(names(round, round.spaces[4].next)).toEqual(['Space 6']);
    setEditing(false);
    expect(boardEdit.on).toBe(false);
  });
});

describe('editing a board during play: several spaces at once', () => {
  it('Shift+click adds a space to the selection or leaves it out, the last one picked', () => {
    const { id } = setup();
    setEditing(true);
    boardEdit.sel = id('Space 3');
    editToggle(id('Space 5'));
    editToggle(id('Space 7'));
    expect(editPicked()).toEqual([id('Space 3'), id('Space 5'), id('Space 7')]);
    expect(boardEdit.sel).toBe(id('Space 7'));
    editToggle(id('Space 7'));
    expect(editPicked()).toEqual([id('Space 3'), id('Space 5')]);
    expect(boardEdit.sel).toBe(id('Space 5'));
    setEditing(false);
    expect(editPicked()).toEqual([]);
  });

  it('a right-click on one of several selected picks it (Rename, Connect to… and the panel act on it), the rest kept', () => {
    const { id } = setup();
    setEditing(true);
    boardEdit.sel = id('Space 7');
    editToggle(id('Space 3'));
    expect(boardEdit.sel).toBe(id('Space 3'));
    editFocus(id('Space 7'));
    expect(boardEdit.sel).toBe(id('Space 7'));
    expect(editPicked().sort()).toEqual([id('Space 3'), id('Space 7')].sort());
    // One not selected: just it.
    editFocus(id('Space 9'));
    expect(editPicked()).toEqual([id('Space 9')]);
    setEditing(false);
  });

  it('deletes them as one step that says how many and who moved, and one Undo brings them all back', () => {
    const { game, round, session, bs, id } = setup();
    setEditing(true);
    const log = () => session.actionLog?.at(-1);
    const steps = session.actionLog?.length ?? 0;
    bs.positions.a = { space: id('Space 6') };
    editDeleteAll(game, session, [id('Space 5'), id('Space 6')]);
    expect(session.actionLog!.length).toBe(steps + 1);
    expect(log()?.text).toBe('Deleted 2 spaces (Ann moved to Space 4)');
    expect(round.spaces).toHaveLength(10);
    expect(editPicked()).toEqual([]);
    undoAction(session, game);
    expect(round.spaces).toHaveLength(12);
    expect(session.boardgames![round.id].positions.a.space).toBe(id('Space 6'));
    // A secret space not revealed yet: a single window's step doesn't name where a player went.
    round.spaces.find((s) => s.name === 'Space 4')!.secret = true;
    editDeleteAll(game, session, [id('Space 5'), id('Space 6')], true);
    expect(stepText(log()!, true)).toBe('Deleted 2 spaces (Ann moved to ? (secret))');
    expect(stepText(log()!, false)).toBe('Deleted 2 spaces (Ann moved to Space 4)');
    // A board keeps a space: every one of them selected, nothing goes.
    const all = round.spaces.map((s) => s.id);
    editDeleteAll(game, session, all);
    expect(round.spaces).toHaveLength(all.length);
    setEditing(false);
  });

  it('a drag of several is one step, “Moved 3 spaces”', () => {
    const { game, round, session, id } = setup();
    const end = editDrag(game, session, id('Space 3'), 3);
    for (const n of ['Space 3', 'Space 4', 'Space 5']) round.spaces.find((s) => s.name === n)!.x += 40;
    end();
    expect(session.actionLog?.at(-1)?.text).toBe('Moved 3 spaces');
  });
});

describe('editing a board during play: space names', () => {
  it('shows and hides names as named undo steps', () => {
    const { game, round, session, id } = setup();
    const log = () => session.actionLog?.at(-1)?.text;
    const shown = () => round.spaces.filter((s) => s.showName).map((s) => s.name);
    expect(shown()).toEqual([]);
    editSpace(game, session, id('Space 3'), 'Renamed space “Space 3” to “Bonus”', (s) => (s.name = 'Bonus'));
    editShowName(game, session, id('Bonus'), true);
    expect(log()).toBe('Showed the name of “Bonus”');
    expect(shown()).toEqual(['Bonus']);
    editAllNames(game, session, true);
    expect(log()).toBe('Showed all space names');
    expect(shown()).toHaveLength(12);
    editShowName(game, session, id('Start'), false);
    expect(log()).toBe('Hid the name of “Start”');
    editAllNames(game, session, false);
    expect(log()).toBe('Hid all space names');
    expect(shown()).toEqual([]);
    undoAction(session, game);
    expect(shown()).toHaveLength(11);
    undoAction(session, game);
    undoAction(session, game);
    expect(shown()).toEqual(['Bonus']);
    undoAction(session, game);
    expect(shown()).toEqual([]);
  });
});

describe('editing a board during play: one window', () => {
  it('a step names a secret space not revealed yet, and keeps a quiet text, “? (secret)”, for a single window', () => {
    const { game, round, session, bs, id } = setup();
    const trap = round.spaces.find((s) => s.name === 'Space 5')!;
    trap.name = 'Trap door';
    trap.secret = true;
    /** The newest step: what it says, and what a single window shows (stepText), whichever window took it. */
    const log = () => {
      const a = session.actionLog!.at(-1)!;
      return [a.text, stepText(a, true)];
    };
    boardEdit.sel = trap.id;
    editAdd(game, session, { x: 900, y: 600 });
    expect(log()).toEqual(['Added space “Space 13” after “Trap door”', 'Added space “Space 13” after “? (secret)”']);
    editConnect(game, session, trap.id, id('Space 9'));
    expect(log()).toEqual(['Connected Trap door → Space 9', 'Connected ? (secret) → Space 9']);
    editDisconnect(game, session, { from: trap.id, to: id('Space 9') });
    expect(log()).toEqual(['Disconnected Trap door → Space 9', 'Disconnected ? (secret) → Space 9']);
    editShowName(game, session, trap.id, true);
    expect(log()[1]).toBe('Showed the name of “? (secret)”');
    editStart(game, session, trap.id);
    expect(log()[1]).toBe('Made “? (secret)” Start');
    editDrag(game, session, trap.id)();
    // (Nothing moved: no step.)
    expect(log()[1]).toBe('Made “? (secret)” Start');
    editSpace(
      game,
      session,
      trap.id,
      (h) => `Color of “${h ? '? (secret)' : trap.name}”`,
      (s) => (s.color = '#000000'),
    );
    expect(log()).toEqual(['Color of “Trap door”', 'Color of “? (secret)”']);
    // No secret in it: no quiet text, the same words both ways.
    editConnect(game, session, id('Space 2'), id('Space 9'));
    expect(session.actionLog!.at(-1)!.quiet).toBeUndefined();
    expect(log()).toEqual(['Connected Space 2 → Space 9', 'Connected Space 2 → Space 9']);
    // Revealed: its name both ways.
    session.reveals = { [`space:${round.id}/${trap.id}`]: true };
    editConnect(game, session, trap.id, id('Space 9'));
    expect(log()).toEqual(['Connected Trap door → Space 9', 'Connected Trap door → Space 9']);
    // Deleted with Ann on it, unrevealed again: the quiet text (a single window's toast too) doesn't name it.
    delete session.reveals;
    bs.positions.a = { space: trap.id };
    editDelete(game, session, trap.id, true);
    expect(log()).toEqual(['Deleted space “Trap door” (Ann moved to Space 4)', 'Deleted space “? (secret)” (Ann moved to Space 4)']);
    // Undone and redone, the step keeps both.
    undoAction(session, game);
    expect(session.actionRedo!.at(-1)!.quiet).toBe('Deleted space “? (secret)” (Ann moved to Space 4)');
    redoAction(session, game);
    expect(log()[1]).not.toContain('Trap');
  });
});

describe('✎ Edit board in play and a zone’s buttons (MERGES-3-SPEC §Z.5)', () => {
  it('deleting a space unlinks a zone’s Send to it; Undo links it back, Redo unlinks it again', () => {
    const { game, round, session, id } = setup();
    const target = id('Space 5');
    round.zones.push({ id: 'z', name: 'Shadow Realm', slide: { background: {}, elements: [] }, actions: [{ id: 'e', do: 'goto', space: target, who: 'ask' }] });
    const sendTo = () => round.zones[0].actions![0] as { do: string; space?: string };
    editDelete(game, session, target);
    expect(sendTo().space).toBeUndefined();
    undoAction(session, game);
    expect(sendTo()).toMatchObject({ do: 'goto', space: target });
    redoAction(session, game);
    expect(sendTo()).toMatchObject({ do: 'goto' });
    expect(sendTo().space).toBeUndefined();
    // (A zone with no buttons keeps none.)
    round.zones.push({ id: 'z2', name: 'Void', slide: { background: {}, elements: [] } });
    editDelete(game, session, id('Space 6'));
    undoAction(session, game);
    expect('actions' in round.zones[1]).toBe(false);
  });
});
