import { describe, expect, it } from 'vitest';
import { addClassroomGame, addSampleGame, classroomRound, firstTemplates, TEMPLATES } from './samples';
import { isBoard, isBoardGame, isRpg, newGame, type StatField } from './model';
import { firstPicker, pickerAfterClose, pickerPolicy } from './picker';
import { slideHasContent } from './usage';
import { validate } from './validate';
import { goToRound, newSession } from './session';
import { movePlayer, nameShown, rimSpots, spaceKindOf, spaceListNames, startSpace, tokenRadius, walk } from './boardgame';
import { runAction } from './actions';
import { newLive } from './live';
import { statNumber } from './toolset';
import { presetStat } from './rpgpresets';

describe('the sample game', () => {
  it('is a complete game of every mode, with nothing to fix', () => {
    const game = newGame();
    expect(addSampleGame(game)).toBe(0);
    expect(game.rounds.map((r) => r.mode)).toEqual(['slides', 'board', 'rpg', 'boardgame', 'final']);
    expect(game.players).toHaveLength(3);
    expect(game.title).toBe('Sample game');
    expect(validate(game).filter((p) => p.level === 'warn')).toEqual([]);
    // Every round starts.
    const session = newSession(game);
    for (let i = 0; i < game.rounds.length; i++) goToRound(session, game, i);
    expect(session.boardgames && Object.keys(session.boardgames)).toHaveLength(1);
  });

  it('has one 🤝 partner clue, with its card filled in', () => {
    const game = newGame();
    addSampleGame(game);
    const board = game.rounds.find(isBoard)!;
    const partners = board.categories.flatMap((c) => c.clues).filter((c) => c.type === 'partner');
    expect(partners).toHaveLength(1);
    expect(partners[0].partner?.game).toBe('describe');
    expect(partners[0].cards).toHaveLength(1);
    expect(slideHasContent(partners[0].cards![0])).toBe(true);
    // Nothing to fix: only the note that without phone buzzers the host copies the cards to the players.
    expect(
      validate(game)
        .filter((p) => p.level === 'info')
        .map((p) => p.text),
    ).toEqual(['Partner clues: without phone buzzers you copy the cards to the players yourself']);
  });

  it('keeps the players and title already there', () => {
    const game = newGame();
    game.title = 'My show';
    game.players = [{ id: 'a', name: 'Zed', color: '#000000' }];
    addSampleGame(game);
    expect([game.title, game.players.length]).toEqual(['My show', 1]);
  });
});

describe('the sample game’s looks', () => {
  it('its board game’s special spaces show their names and an emoji, and their kind', () => {
    const game = newGame();
    addSampleGame(game);
    const bg = game.rounds.find(isBoardGame)!;
    const specials = bg.spaces.filter((s) => s.onLand?.length);
    expect(specials.map((s) => s.name)).toEqual(['Bonus', 'Go back', 'Nap time', 'Roll again']);
    expect(specials.every(nameShown)).toBe(true);
    expect(specials.every((s) => !!s.mark)).toBe(true);
    expect(specials.map(spaceKindOf)).toEqual(['star', 'back', 'skip', null]);
    // Plain spaces keep their names off the board.
    expect(bg.spaces.filter((s) => !s.onLand?.length && s !== bg.spaces[0]).some(nameShown)).toBe(false);
  });

  it('its players’ colors are far apart in hue (no two blues)', () => {
    const game = newGame();
    addSampleGame(game);
    const hue = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const max = Math.max(r, g, b);
      const d = max - Math.min(r, g, b);
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return (h * 60 + 360) % 360;
    };
    const hs = game.players.map((p) => hue(p.color));
    for (let i = 0; i < hs.length; i++)
      for (let j = i + 1; j < hs.length; j++) {
        const gap = Math.abs(hs[i] - hs[j]);
        expect(Math.min(gap, 360 - gap)).toBeGreaterThan(60);
      }
  });
});

describe('round templates', () => {
  it('each built-in board game, and the sample’s, has Spaces act by themselves on (HOST-UX-SPEC 3.3)', () => {
    const boards = TEMPLATES.filter((t) => t.mode === 'boardgame').map((t) => t.make(newGame()));
    const sample = newGame();
    addSampleGame(sample);
    boards.push(...sample.rounds.filter(isBoardGame));
    expect(boards.length).toBeGreaterThanOrEqual(3);
    for (const r of boards) expect(isBoardGame(r) && r.selfRun, r.name).toBe(true);
  });

  it('each makes a round of its mode (the RPG and board games with nothing to fix: boards start blank)', () => {
    for (const t of TEMPLATES) {
      const game = newGame();
      const r = t.make(game);
      expect(r.mode).toBe(t.mode);
      game.rounds.push(r);
      if (t.mode !== 'board')
        expect(
          validate(game).filter((p) => p.level === 'warn'),
          t.label,
        ).toEqual([]);
      if (isRpg(r)) expect(game.worlds?.find((w) => w.id === r.world)?.maps[0].screens).toHaveLength(t.label === 'Mini quest' ? 3 : 9);
    }
  });

  it('the Mini quest’s Sword, used, beats the boss (as its lair’s note says): without it, nobody can', () => {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    const r = TEMPLATES.find((t) => t.label === 'Mini quest')!.make(game);
    if (!isRpg(r)) throw new Error('not an RPG');
    game.rounds.push(r);
    const power = game.statFields!.find((f) => f.name === 'Power')!;
    const lair = game.worlds![0].maps[0].screens[2];
    const boss = lair.slide.elements.find((e) => e.name === 'Boss')!.role!.stats!.find((x) => x.name === 'Power')!.value as number;
    const session = newSession(game);
    expect(statNumber(game, session, 'a', power)).toBeLessThan(boss);
    // What Use on its owner's card (👥 Players, under their row) does: it acts on them.
    const sword = game.statFields!.find((x) => x.name === 'Sword')!;
    for (const a of sword.onUse!) runAction({ game, session, live: newLive(), selected: [], chosen: ['a'] }, a);
    expect(statNumber(game, session, 'a', power)).toBeGreaterThan(boss);
    expect(lair.hostNotes).toMatch(/Sword\? Use it first .*Use: Power \+4\)/);
  });

  it('the Mini quest keeps a Sword the game already had, and its note only promises what that Sword’s Use does', () => {
    const plain = newGame();
    const own: StatField = { id: 'own', name: 'Sword', type: 'number', start: 0, min: 0, audience: 'sheet', description: 'Just for show.' };
    plain.statFields = [{ ...own }];
    const r = TEMPLATES.find((t) => t.label === 'Mini quest')!.make(plain);
    if (!isRpg(r)) throw new Error('not an RPG');
    expect(plain.statFields.filter((x) => x.name === 'Sword')).toEqual([own]);
    expect(plain.shops![0].stock.some((s) => s.item === 'own')).toBe(true);
    // No Use button on its sheet: no Sword tip in the lair's note.
    expect(plain.worlds![0].maps[0].screens[2].hostNotes).not.toMatch(/Sword/);
    // One that does something: the note says what.
    const healing = newGame();
    presetStat(healing, 'HP');
    const hp = healing.statFields!.find((f) => f.name === 'HP')!;
    healing.statFields!.push({
      id: 'own',
      name: 'Sword',
      type: 'number',
      audience: 'sheet',
      onUse: [{ id: 'u', do: 'stat', field: hp.id, op: 'add', amount: 2, who: 'ask' }],
    });
    TEMPLATES.find((t) => t.label === 'Mini quest')!.make(healing);
    expect(healing.worlds![0].maps[0].screens[2].hostNotes).toMatch(/Use: HP \+2\)/);
  });

  it('the Mini quest’s own Potion heals when used; one the game already had is left as it is', () => {
    const game = newGame();
    game.players = [{ id: 'a', name: 'Ann', color: '#e6194b' }];
    TEMPLATES.find((t) => t.label === 'Mini quest')!.make(game);
    const hp = game.statFields!.find((f) => f.name === 'HP')!;
    const drink = game.statFields!.find((x) => x.name === 'Potion')!;
    expect(drink.description).toBe('Drink it: +3 HP.');
    const session = newSession(game);
    const run = (a: Parameters<typeof runAction>[1]) => runAction({ game, session, live: newLive(), selected: [], chosen: ['a'] }, a);
    run({ id: 'hurt', do: 'stat', field: hp.id, op: 'add', amount: -5, who: 'ask' });
    const before = statNumber(game, session, 'a', hp);
    for (const a of drink.onUse!) run(a);
    expect(statNumber(game, session, 'a', hp)).toBe(before + 3);
    const own = newGame();
    own.statFields = [{ id: 'own', name: 'Potion', type: 'number', audience: 'sheet' }];
    TEMPLATES.find((t) => t.label === 'Mini quest')!.make(own);
    expect(own.statFields.filter((x) => x.name === 'Potion')).toEqual([{ id: 'own', name: 'Potion', type: 'number', audience: 'sheet' }]);
  });

  it('the board templates: every name shown is clear of the other spaces, and a token on a space is over that space only', () => {
    for (const label of ['20-space loop', 'Race to the finish']) {
      const r = TEMPLATES.find((t) => t.label === label)!.make(newGame());
      if (!isBoardGame(r)) throw new Error('not a board game');
      // (A space is 116 px across; its name sits under it, 6 px down, about 40 px tall at 30 px; a lone token is drawn
      // over its top, as BoardSpaces and the stage draw them.)
      const into = (o: { x: number; y: number }, l: number, t: number, rt: number, b: number) =>
        Math.hypot(o.x - Math.max(l, Math.min(o.x, rt)), o.y - Math.max(t, Math.min(o.y, b))) < 58;
      const [tok] = rimSpots(1, tokenRadius(1));
      for (const s of r.spaces) {
        const others = r.spaces.filter((o) => o !== s);
        const w = s.name.length * 18 + 20;
        if (nameShown(s))
          expect(
            others.filter((o) => into(o, s.x - w / 2, s.y + 64, s.x + w / 2, s.y + 104)).map((o) => o.name),
            `${label}: under ${s.name}`,
          ).toEqual([]);
        expect(
          others.filter((o) => Math.hypot(o.x - (s.x + tok.dx), o.y - (s.y + tok.dy)) < 58).map((o) => o.name),
          `${label}: a token on ${s.name}`,
        ).toEqual([]);
      }
    }
  });

  it('the 20-space loop’s lists (📍 Send to…) tell its three “Go back” and two “Bonus” apart', () => {
    const r = TEMPLATES.find((t) => t.label === '20-space loop')!.make(newGame());
    if (!isBoardGame(r)) throw new Error('not a board game');
    const names = spaceListNames(r);
    expect(new Set(names.values()).size).toBe(r.spaces.length);
    expect(names.get(r.spaces[6].id)).toBe('Bonus (after Space 6)');
    // A name of its own stays as it is.
    expect([names.get(r.spaces[0].id), names.get(r.spaces[1].id)]).toEqual(['Start', 'Space 2']);
    // Still the same after that (two after the same space): their place among them.
    r.spaces[16].name = 'Go back';
    r.spaces[10].next = [r.spaces[11].id, r.spaces[16].id];
    const now = spaceListNames(r);
    expect([now.get(r.spaces[11].id), now.get(r.spaces[16].id), now.get(r.spaces[17].id)]).toEqual([
      'Go back (2nd)',
      'Go back (3rd)',
      'Go back (after Go back)',
    ]);
  });

  it('the race names Start and Finish on the board, and Finish (🏆) gives the first one there points: the most points wins the game', () => {
    const r = TEMPLATES.find((t) => t.label === 'Race to the finish')!.make(newGame());
    if (!isBoardGame(r)) throw new Error('not a board game');
    const finish = r.spaces.find((s) => s.name === 'Finish')!;
    expect([nameShown(startSpace(r)!), nameShown(finish), finish.mark, finish.next]).toEqual([true, true, '🏆', []]);
    expect(finish.onLand).toEqual([expect.objectContaining({ do: 'score', amount: 500, who: 'party' })]);
    expect(finish.hostNotes).toMatch(/First one here wins/);
  });

  it('the 20-space loop goes round, and its “back 3” spaces send players back', () => {
    const r = TEMPLATES.find((t) => t.label === '20-space loop')!.make(newGame());
    if (!isBoardGame(r)) throw new Error('not a board game');
    expect(r.spaces).toHaveLength(20);
    const start = startSpace(r)!;
    expect(walk(r, start.id, 20).path.at(-1)).toBe(start.id);
    const back = r.spaces.find((s) => s.onLand?.[0]?.do === 'steps')!;
    const bs = { positions: { a: { space: back.id } }, order: ['a'], turn: 0 };
    movePlayer(r, bs, 'a', -3);
    expect(r.spaces.indexOf(r.spaces.find((s) => s.id === bs.positions.a.space)!)).toBe(r.spaces.indexOf(back) - 3);
  });
});

describe('the templates on the first screen’s cards', () => {
  it('are at most two a card, and every one is in ＋ Add round too', () => {
    for (const mode of ['board', 'final', 'rpg', 'boardgame', 'slides'] as const) {
      expect(firstTemplates(mode).length).toBeLessThanOrEqual(2);
      for (const t of firstTemplates(mode)) expect(TEMPLATES).toContain(t);
    }
    expect(firstTemplates('rpg').map((t) => t.label)).toEqual(['Mini quest', '3 × 3 dungeon']);
    expect(firstTemplates('boardgame').map((t) => t.label)).toEqual(['20-space loop', 'Race to the finish']);
    expect(firstTemplates('final')).toEqual([]);
  });

  it('leave out the classic board, which is the board card itself', () => {
    expect(firstTemplates('board').map((t) => t.label)).toEqual(['Quick board, 4 × 3']);
  });
});

describe('🏫 The Classroom board', () => {
  it('is a 4 × 5 board, every clue written, misses free and picked in seat order', () => {
    const r = classroomRound();
    expect(r.categories).toHaveLength(4);
    for (const cat of r.categories) {
      expect(cat.title.trim()).not.toBe('');
      expect(cat.clues).toHaveLength(5);
      for (const c of cat.clues) expect(slideHasContent(c.questionSlide) && slideHasContent(c.answerSlide)).toBe(true);
    }
    expect(r).toMatchObject({ missesFree: true, picker: 'seat' });
  });

  it('from the first screen: the game’s Misses cost nothing and seat order, Team 1–4, no phones; it plays in seat order and checks clean', () => {
    const game = newGame();
    const at = addClassroomGame(game);
    expect(at).toBe(0);
    expect(game.settings.missesFree).toBe(true);
    expect(game.settings.picker).toBe('seat');
    expect(game.settings.buzzer).toBeFalsy();
    expect(game.players.map((p) => p.name)).toEqual(['Team 1', 'Team 2', 'Team 3', 'Team 4']);
    expect(new Set(game.players.map((p) => p.color)).size).toBe(4);
    const round = game.rounds[0];
    // (The game's rules say seat order and misses cost nothing: the round goes by them.)
    expect(isBoard(round) && round.picker).toBeUndefined();
    expect(isBoard(round) && round.missesFree).toBeUndefined();
    expect(pickerPolicy(game, 0)).toBe('seat');
    expect(validate(game).filter((p) => p.level === 'warn')).toEqual([]);
    const session = newSession(game);
    goToRound(session, game, 0);
    const [t1, t2] = session.players.map((p) => p.id);
    expect(firstPicker(game, session, 0)).toBe(t1);
    expect(pickerAfterClose(game, { ...session, currentPickerId: t1, tilePicker: t1 }, true)).toBe(t2);
  });

  it('from ＋ Add round: only the round, with its own rules; the game’s settings and players stay as they were', () => {
    const game = newGame();
    addSampleGame(game);
    const before = structuredClone({ settings: game.settings, players: game.players });
    const t = TEMPLATES.find((x) => x.label === 'Classroom board')!;
    const round = t.make(game);
    expect(round).toMatchObject({ mode: 'board', missesFree: true, picker: 'seat' });
    expect({ settings: game.settings, players: game.players }).toEqual(before);
    // (Not a card of its own on the first screen's board: that's the whole classroom game.)
    expect(firstTemplates('board')).not.toContain(t);
  });
});
