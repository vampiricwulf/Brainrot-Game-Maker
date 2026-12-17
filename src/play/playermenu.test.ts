import { describe, expect, it } from 'vitest';
import { newGame, newRound, type Game, type Session } from '../lib/model';
import { newBoardGameRound } from '../lib/boardgame';
import { newRpgRound, splitParty } from '../lib/rpg';
import { goToRound, newSession } from '../lib/session';
import type { MenuEntry } from '../lib/menustate.svelte';
import { prefs } from '../lib/prefs.svelte';
import { addStat, newStatField, setStat, statNumber, stepText } from '../lib/toolset';
import { liveGame, makeUpToken } from '../lib/tokens';
import { newWheel } from '../lib/tools';
import { app } from '../lib/app.svelte';
import { newLive } from '../lib/live';
import { toReveals, wagerShow } from '../lib/wagertile.fixtures';
import { hostKeys } from './hostkeys';
import { partnerUpVerbs, playerMenu, revealVerbs, rosterMenu, verdictVerbs, type PlayerMenuHost, type SeatPhone } from './playermenu';

/** A game of three players on the round `make` makes, being played, and what the menu asked the host's screen to do. */
function playing(make: (game: Game) => Game['rounds'][number], selected: string[] = []) {
  const game = newGame();
  game.players = ['Ann', 'Bob', 'Cat'].map((name, i) => ({ id: 'abc'[i], name, color: '#e6194b' }));
  game.rounds = [make(game)];
  const session: Session = newSession(game);
  goToRound(session, game, 0);
  const asked: string[] = [];
  const host: PlayerMenuHost = {
    game,
    session,
    selected,
    toggle: (id) => asked.push(`toggle ${id}`),
    setScore: (id) => asked.push(`score ${id}`),
    sendTo: (players, label) => asked.push(`send ${players.join()} as ${label}`),
    openCard: (id) => asked.push(`card ${id}`),
  };
  return { game, session, host, asked };
}
const labels = (items: MenuEntry[]) =>
  items.map((i) =>
    'label' in i ? i.label : 'heading' in i ? i.heading : 'row' in i ? (i.items.length ? `${i.row}: ${i.items.map((x) => x.label).join(' · ')}` : i.row) : '—',
  );
const click = (items: MenuEntry[], label: string | RegExp) => {
  const i = items
    .flatMap((x): { label?: string; onclick?: () => void }[] => ('row' in x ? x.items : 'label' in x ? [x] : []))
    .find((x) => x.label !== undefined && (typeof label === 'string' ? x.label === label : label.test(x.label)));
  if (!i?.onclick) throw new Error(`no ${label}`);
  i.onclick();
};

describe('a player’s right-click menu', () => {
  it('on a Jeopardy board: select, make the picker, set the score', () => {
    const { host, session, asked } = playing(() => newRound('Jeopardy!'));
    const items = playerMenu(host, 'b');
    expect(labels(items)).toEqual(['Bob', 'Select', '★ Make the picker', '✎ Set the score…', '—', '👥 Their row in Players']);
    click(items, '★ Make the picker');
    click(items, '✎ Set the score…');
    expect(session.currentPickerId).toBe('b');
    expect(asked).toEqual(['score b']);
    expect(labels(playerMenu(host, 'b'))).toContain('☆ Clear the picker');
  });

  it('＋ Give a token… in every game, a plain one with no tokens included (HOST-UX-SPEC 2.6)', () => {
    const { host, game, session, asked } = playing(() => newRound('Jeopardy!'));
    const giving: PlayerMenuHost = { ...host, giveToken: (id) => asked.push(`give ${id}`) };
    const items = playerMenu(giving, 'b');
    expect(labels(items)).toEqual(['Bob', 'Select', '★ Make the picker', '✎ Set the score…', '—', '＋ Give a token…', '👥 Their row in Players']);
    expect(items.find((i) => 'label' in i && i.label === '＋ Give a token…')).toMatchObject({ hint: 'Make a token and give it to Bob' });
    click(items, '＋ Give a token…');
    expect(asked).toEqual(['give b']);
    // A token made tonight: the Bank's list, any token or a new one.
    makeUpToken(session, 'Mushroom');
    expect(playerMenu(giving, 'b').find((i) => 'label' in i && i.label === '＋ Give a token…')).toMatchObject({ hint: 'Any token of the game, or a new one' });
    // A stat alone isn't a token.
    session.madeUp = undefined;
    game.statFields = [{ ...newStatField('Class', 'text'), id: 'cls' }];
    expect(playerMenu(giving, 'b').find((i) => 'label' in i && i.label === '＋ Give a token…')).toMatchObject({ hint: 'Make a token and give it to Bob' });
  });

  it('the picker’s menu passes the pick on: ★ Next seat picks (Shift+P), under ☆ Clear the picker', () => {
    const { host, session, asked } = playing(() => newRound('Jeopardy!'));
    const withNext: PlayerMenuHost = { ...host, nextPicker: () => asked.push('next') };
    session.currentPickerId = 'c';
    const items = playerMenu(withNext, 'c');
    expect(labels(items)).toEqual(['Cat', 'Select', '☆ Clear the picker', '★ Next seat picks (Ann)', '✎ Set the score…', '—', '👥 Their row in Players']);
    expect(items.find((i) => 'label' in i && i.label === '★ Next seat picks (Ann)')).toMatchObject({ keys: 'Shift+P' });
    click(items, '★ Next seat picks (Ann)');
    expect(asked).toEqual(['next']);
    // (Not on anyone else's menu.)
    expect(labels(playerMenu(withNext, 'a'))).not.toContain('★ Next seat picks (Bob)');
  });

  it('shows the keys that do the same: their number to select them, P then it for the picker', () => {
    const { host } = playing(() => newRound('Jeopardy!'));
    const keys = (items: MenuEntry[]) => items.map((i) => ('label' in i ? (i.keys ?? '') : ''));
    expect(keys(playerMenu(host, 'c'))).toEqual(['', '3', 'P, 3', '', '', 'I']);
  });

  it('in an RPG round: their avatar, their party, sending them, their card; several selected move together', () => {
    const { host, session, asked } = playing((game) => newRpgRound(game), ['a', 'b']);
    const st = Object.values(session.worlds!)[0];
    splitParty(st, ['c']);
    expect(labels(playerMenu(host, 'c'))).toEqual([
      'Cat',
      'Select',
      '✎ Set the score…',
      '—',
      '📺 Show their sheet',
      '💫 Knocked out',
      '🫥 Hide their avatar',
      '—',
      '✂ Split off (own party)',
      '📍 Send Cat to…',
      '👥 Join Party 1',
      '👥 Their sheet',
    ]);
    // Cat's party is just her: splitting off does nothing more.
    expect(playerMenu(host, 'c').find((i) => 'label' in i && i.label.startsWith('✂'))).toMatchObject({ disabled: true });
    const ann = playerMenu(host, 'a');
    expect(labels(ann).slice(8)).toEqual(['✂ Split off the 2 selected', '📍 Send the 2 selected to…', '👥 Join Party 2 (the 2 selected)', '👥 Their sheet']);
    click(ann, /^📍 Send/);
    click(ann, '👥 Their sheet');
    expect(asked).toEqual(['send a,b as the 2 selected', 'card a']);
    click(ann, /^👥/);
    expect(st.parties.map((p) => p.members)).toEqual([['c', 'a', 'b']]);
    click(playerMenu(host, 'a'), '🫥 Hide their avatar');
    expect(Object.values(session.worlds!)[0].positions.a.hidden).toBe(true);
    expect(labels(playerMenu(host, 'a'))).toContain('🫥 Show their avatar');
  });

  it('in a board game: their sheet, their turn, sending them away, then their card', () => {
    const round = newBoardGameRound('Board');
    // (A zone with buttons of its own (MERGES-3-SPEC §Z): the menu's Send to is the same.)
    round.zones.push({ id: 'shadow', name: 'Shadow Realm', slide: { background: {}, elements: [] }, actions: [{ id: 'esc', do: 'dice', dice: 'd6' }] });
    const { host, session } = playing(() => round);
    const items = playerMenu(host, 'c');
    expect(labels(items)).toEqual([
      'Cat',
      'Select',
      '✎ Set the score…',
      '—',
      '📺 Show their sheet',
      '🎲 Make it their turn',
      '🌀 Send to Shadow Realm',
      '📍 Send to Start',
      '👥 Their sheet',
    ]);
    // (Its key is P then their number, as ★ Make the picker's on a board; none on the turn's own player, greyed.)
    const turnLine = (m: MenuEntry[]) => m.find((i) => 'label' in i && i.label === '🎲 Make it their turn') as { keys?: string; disabled?: boolean };
    expect(turnLine(items)).toMatchObject({ keys: 'P, 3' });
    click(items, '🎲 Make it their turn');
    click(items, '🌀 Send to Shadow Realm');
    const bs = session.boardgames![round.id];
    expect(bs.order[bs.turn]).toBe('c');
    expect(bs.positions.c).toEqual({ zone: 'shadow' });
    expect(turnLine(playerMenu(host, 'c'))).toMatchObject({ disabled: true, keys: undefined });
    // (A board game never writes the picker.)
    expect(session.currentPickerId).toBeUndefined();
  });
});

describe('a player’s menu in every round (💠 tokens)', () => {
  /** A Jeopardy board in a game with tokens: Ann holds a Wand that spins a wheel and a Map that moves her. */
  function stocked(oneWindow = false) {
    const p = playing(() => newRound('Jeopardy!'));
    const { game, session, host } = p;
    game.statFields = [
      { ...newStatField('Tickets'), id: 'tix', symbol: '🎟', start: 2 },
      { ...newStatField('Doom'), id: 'doom', audience: 'hidden', start: 7 },
      { ...newStatField('Lives'), id: 'lives', start: 3 },
      { ...newStatField('Stars'), id: 'stars', start: 0 },
      { ...newStatField('Pot'), id: 'pot', owner: 'game' },
      { ...newStatField('Class', 'text'), id: 'cls' },
    ];
    game.wheels = [newWheel('Prizes')];
    // (Tokens held like a thing, which a spend does something with: on the menu while held.)
    const thing = (id: string, name: string, onUse: NonNullable<Game['statFields']>[number]['onUse'], more = {}) => ({
      ...newStatField(name),
      id,
      min: 0,
      audience: 'sheet' as const,
      spendCost: 1,
      onUse,
      ...more,
    });
    game.statFields.push(
      thing('wand', 'Wand', [{ id: 'u1', do: 'wheel', wheel: game.wheels[0].id }]),
      thing('map', 'Map', [{ id: 'u2', do: 'move', to: { map: 'm', screen: 's' } }]),
      thing('ring', 'Cursed ring', [{ id: 'u3', do: 'note', text: 'Boo' }], { audience: 'hidden' }),
      thing('key', 'Key', [{ id: 'u4', do: 'note', text: 'Click' }]),
    );
    for (const id of ['wand', 'map', 'ring'])
      setStat(
        session,
        'a',
        game.statFields.find((f) => f.id === id)!,
        1,
      );
    host.oneWindow = oneWindow;
    return p;
  }

  it('a plain game’s menu: no sheet, no counters; ✎ Rename… and the line into their row (I)', () => {
    const { host, asked } = playing(() => newRound('Jeopardy!'));
    const h = { ...host, rename: (id: string) => asked.push(`rename ${id}`) };
    const items = playerMenu(h, 'a');
    expect(labels(items)).toEqual(['Ann', 'Select', '★ Make the picker', '✎ Set the score…', '✎ Rename…', '—', '👥 Their row in Players']);
    expect(items.find((i) => 'label' in i && i.label === '👥 Their row in Players')).toMatchObject({ keys: 'I' });
    click(items, '✎ Rename…');
    click(items, '👥 Their row in Players');
    expect(asked).toEqual(['rename a', 'card a']);
  });

  it('their sheet, one line a token they hold (a count at 0 too), “🧪 Potion ×2” with its ▶ Spend when spending it does something, ＋ Give a token…, and their card (HOST-UX-SPEC 4.4)', () => {
    const { host, asked } = stocked();
    host.askToken = (a) => asked.push(`${a.what} ${a.player} ${a.field}`);
    host.giveToken = (id) => asked.push(`give ${id}`);
    const items = playerMenu(host, 'a');
    expect(labels(items)).toEqual([
      'Ann',
      'Select',
      '★ Make the picker',
      '✎ Set the score…',
      '—',
      '📺 Show their sheet',
      '🎟 Tickets ×2',
      'Doom ×7',
      'Lives ×3',
      'Stars ×0',
      'Wand ×1: ▶ Spend',
      'Map ×1: ▶ Spend',
      'Cursed ring ×1: ▶ Spend',
      '＋ Give a token…',
      '👥 Their sheet',
    ]);
    // (About ten lines with three tokens: who they are, their sheet, a line a token, ＋ Give a token…, their card.)
    expect(items.filter((i) => !('sep' in i)).length).toBe(14);
    // (Never a game's token: the Pot is on its plate, the tools row's 🏦 chip and 👥 Players' 🏦 The game.)
    expect(labels(items).join(' ')).not.toContain('Pot');
    // The keys that do the same: I opens 👥 Players; Shift+I puts the selected (else the first) player's sheet up.
    const keyOf = (l: string, list = items) => {
      const i = list.find((x) => 'label' in x && x.label === l);
      return i && 'label' in i ? i.keys : undefined;
    };
    expect([keyOf('👥 Their sheet'), keyOf('📺 Show their sheet')]).toEqual(['I', 'Shift+I']);
    expect(keyOf('📺 Show their sheet', playerMenu(host, 'b'))).toBeUndefined();
    // (Each line's tooltip says what its menu has; ▶ Spend's says whose it spends.)
    const wand = items.find((i) => 'row' in i && i.row === 'Wand ×1');
    expect(wand).toMatchObject({ rowHint: 'Its menu: − 1, ＋ 1, Give to…, ⬇ Drop' });
    expect(wand && 'row' in wand ? wand.items[0].hint : '').toBe('Spend one of Ann’s Wand');
    // (✎ Set… is in the line's menu, asked in the strip.)
    const lives = items.find((i) => 'row' in i && i.row === 'Lives ×3');
    click(lives && 'row' in lives && lives.onrow ? lives.onrow() : [], '✎ Set…');
    expect(asked).toEqual(['set a lives']);
  });

  it('a line says how many, how many are worn, and a one of a kind by its name alone', () => {
    const { host, game, session } = stocked();
    host.askToken = () => {};
    const crown = {
      ...newStatField('Crown'),
      id: 'crown',
      symbol: '👑',
      min: 0,
      unique: true as const,
      wearable: { slot: 'head' as const },
      audience: 'sheet' as const,
    };
    const helm = { ...newStatField('Helm'), id: 'helm', min: 0, wearable: { slot: 'head' as const }, audience: 'sheet' as const };
    game.statFields!.push(crown, helm);
    setStat(session, 'a', crown, 1);
    setStat(session, 'a', helm, 2);
    expect(labels(playerMenu(host, 'a')).filter((l) => /Crown|Helm/.test(l))).toEqual(['👑 Crown', 'Helm ×2']);
    session.worn = { a: { crown: 1, helm: 1 } };
    expect(labels(playerMenu(host, 'a')).filter((l) => /Crown|Helm/.test(l))).toEqual(['👑 Crown (worn)', 'Helm ×2 (1 worn)']);
  });

  it('a token’s line opens its token menu in the menu’s place: − 1, ＋ 1, ✎ Set…, ▶ Spend, Give to…, 👁, the same lines as its chip’s', () => {
    const { host, game, session, asked } = stocked();
    host.askToken = (a) => asked.push(`${a.what} ${a.player} ${a.field}${'to' in a ? ` to ${a.to}` : ''}`);
    const wand = playerMenu(host, 'a').find((i) => 'row' in i && i.row === 'Wand ×1');
    const more = wand && 'row' in wand ? wand.onrow : undefined;
    expect(more).toBeTypeOf('function');
    const menu = more!();
    // (Its menu's heading says whose it is too.)
    expect(labels(menu)).toEqual(['Wand · Ann', '− 1', '＋ 1', '✎ Set…', '—', '▶ Spend 1', '—', 'Give to Bob', 'Give to Cat', '—', '👁 Show on the plates']);
    // (▶ Spend never asks: the wheel is up at once, one less Wand.)
    app.live = newLive();
    click(menu, '▶ Spend 1');
    expect(app.live.overlay?.kind).toBe('wheel');
    expect(
      statNumber(
        game,
        session,
        'a',
        game.statFields!.find((f) => f.id === 'wand')!,
      ),
    ).toBe(0);
    expect(asked).toEqual([]);
    // (Left out without a way to ask in the strip: the line keeps − 1 · ＋ 1, and its words are only words.)
    delete host.askToken;
    const bare = playerMenu(host, 'a').find((i) => 'row' in i && i.row === 'Map ×1');
    expect(bare && 'row' in bare ? [bare.onrow, bare.items.map((x) => x.label)] : null).toEqual([undefined, ['▶ Spend', '− 1', '＋ 1']]);
  });

  it('a token’s ▶ Spend on the first menu spends it there (HOST-UX-SPEC 3.4), and is greyed with none left', () => {
    const { host, game, session } = stocked();
    app.live = newLive();
    const wandLine = () => playerMenu(host, 'a').find((i) => 'row' in i && i.row.startsWith('Wand'));
    const wand = wandLine();
    const spend = wand && 'row' in wand ? wand.items.find((x) => x.label === '▶ Spend') : undefined;
    (spend as { onclick: () => void }).onclick();
    expect(app.live.overlay?.kind).toBe('wheel');
    expect(
      statNumber(
        game,
        session,
        'a',
        game.statFields!.find((f) => f.id === 'wand')!,
      ),
    ).toBe(0);
    // (A thing held no more has no line.)
    expect(wandLine()).toBeUndefined();
  });

  it('a token made up during the show has a line only while they hold some (not a 0 line for everyone)', () => {
    const { host, session, game } = stocked();
    const banana = makeUpToken(session, 'Banana');
    const has = (id: string) => labels(playerMenu(host, id)).some((l) => l.startsWith('Banana'));
    expect([has('a'), has('b')]).toEqual([false, false]);
    addStat(liveGame(game, session), session, 'a', banana, 1);
    expect([has('a'), has('b')]).toEqual([true, false]);
  });

  it('🛒 Shop for them, in a game with shops: the shop on the stage with them buying', () => {
    const { host, game } = stocked();
    const wand = [{ item: 'wand', price: 1, qty: null }];
    game.shops = [{ id: 'mk', name: 'Market', stock: wand }];
    app.live = newLive();
    click(playerMenu(host, 'b'), '🛒 Shop for Bob');
    expect(app.live.overlay).toMatchObject({ kind: 'shop', shopId: 'mk', buyer: 'b' });
    game.shops.push({ id: 'tv', name: 'Tavern', stock: wand });
    // (One with nothing in stock isn't offered: it would open empty on stream.)
    game.shops.push({ id: 'em', name: 'Empty', stock: [] });
    expect(labels(playerMenu(host, 'b')).filter((l) => l.startsWith('🛒'))).toEqual(['🛒 Shop for Bob: Market', '🛒 Shop for Bob: Tavern']);
  });

  it('one window: no 🔒 token’s line, a 🔒 one spent as “🔒 Token 2”, and a value only on a line viewers may see', () => {
    const { host, game, session, asked } = stocked(true);
    const said = labels(playerMenu(host, 'a'));
    expect(said.join(' ')).not.toMatch(/Doom/);
    // (The lines viewers may see say how many, as the plates do (HOST-UX-SPEC 4.4); no 🔒 one has a line.)
    expect(said.filter((l) => l.includes('×')).map((l) => l.split(':')[0])).toEqual(['🎟 Tickets ×2', 'Lives ×3', 'Stars ×0', 'Wand ×1', 'Map ×1']);
    // (Neither what kind it is (▶ Use, or what one costs) nor whether they hold any: listed held or not. Every 🔒 one,
    // whatever it does (Doom does nothing when spent); Ann's Wand and Map have theirs in the menus their names open.)
    expect(said.filter((l) => l.startsWith('▶'))).toEqual(['▶ Spend or use 🔒 Token 1', '▶ Spend or use 🔒 Token 2']);
    expect(labels(playerMenu(host, 'b')).filter((l) => l.startsWith('▶'))).toEqual(['▶ Spend or use 🔒 Token 1', '▶ Spend or use 🔒 Token 2']);
    // (The rest say what a press does, never a value.)
    expect(
      said
        .filter((l) => !l.includes('×'))
        .map((l) => l.replace(/− 1|＋ 1|Spend 1|Token \d/g, ''))
        .join(' '),
    ).not.toMatch(/Cursed|\d/);
    // (Clicked, it spends at once, never asking (Ctrl+Z is the way back): one less, as one step in masked words.)
    const doom = game.statFields!.find((f) => f.id === 'doom')!;
    app.live = newLive();
    const steps = session.actionLog?.length ?? 0;
    click(playerMenu(host, 'a'), '▶ Spend or use 🔒 Token 1');
    expect(asked).toEqual([]);
    expect(statNumber(game, session, 'a', doom)).toBe(6);
    expect(session.actionLog?.length ?? 0).toBe(steps + 1);
    expect(stepText(session.actionLog!.at(-1)!, true)).toBe('Ann spends or uses a token');
  });

  it('one window: three 🔒 ▶ lines at most (the rest are on their card)', () => {
    const { host, game } = stocked(true);
    // (Three 🔒 ones that do something, listed before the Wand and the Map Ann holds.)
    const hush = (id: string) => ({ ...newStatField(id), id, audience: 'hidden' as const, onUse: [{ id: `n${id}`, do: 'note' as const, text: 'x' }] });
    game.statFields!.unshift(hush('h1'), hush('h2'), hush('h3'));
    const said = labels(playerMenu(host, 'a')).filter((l) => l.startsWith('▶'));
    expect(said).toEqual(['▶ Spend or use 🔒 Token 1', '▶ Spend or use 🔒 Token 2', '▶ Spend or use 🔒 Token 3']);
  });

  it('one window: a 🔒 token’s ▶ line is there whether they hold one or not (none: said in masked words)', () => {
    const { host, game, session, asked } = stocked(true);
    const ring = game.statFields!.find((f) => f.id === 'ring')!;
    setStat(session, 'b', ring, 0);
    expect(labels(playerMenu(host, 'b'))).toContain('▶ Spend or use 🔒 Token 2');
    app.live = newLive();
    click(playerMenu(host, 'b'), '▶ Spend or use 🔒 Token 2');
    expect(asked).toEqual([]);
    expect(statNumber(game, session, 'b', ring)).toBe(0);
  });

  it('a token’s ＋ is one step; spending a wheel works on the board, a world action says it needs an RPG round', () => {
    const { host, game, session } = stocked();
    host.askToken = () => {};
    /** ▶ Spend from the menu a token's name opens. */
    const spend = (name: string) => {
      const row = playerMenu(host, 'a').find((i) => 'row' in i && i.row.startsWith(`${name} ×`));
      click(row && 'row' in row && row.onrow ? row.onrow() : [], /^▶ Spend/);
    };
    app.live = newLive();
    const tix = playerMenu(host, 'a').find((i) => 'row' in i && i.row === '🎟 Tickets ×2');
    click(tix && 'row' in tix && tix.onrow ? tix.onrow() : [], '＋ 1');
    expect(statNumber(game, session, 'a', game.statFields![0])).toBe(3);
    expect(session.actionLog?.at(-1)?.text).toBe('Ann: Tickets +1');
    const held = (id: string) =>
      statNumber(
        game,
        session,
        'a',
        game.statFields!.find((f) => f.id === id)!,
      );
    spend('Wand');
    expect(app.live.overlay?.kind).toBe('wheel');
    expect([held('wand'), held('map'), held('ring')]).toEqual([0, 1, 1]);
    spend('Map');
    expect([held('wand'), held('map'), held('ring')]).toEqual([0, 1, 1]);
    expect(app.toast).toMatch(/only work in RPG rounds/);
  });
});

describe('a player’s menu starts with this moment’s verbs', () => {
  /** A clue's ✔ / ✘ as the host panel gives them: Ann answering (selected), Bob too, Cat's not hers to judge. */
  const verdicts = (asked: string[]) => (id: string) =>
    verdictVerbs(id === 'c' ? 'Cat' : id === 'a' ? 'Ann' : 'Bob', {
      kind: 'clue',
      gets: id === 'c' ? null : '+$400',
      loses: id === 'c' ? null : '−$400',
      why: id === 'c' ? 'Only Bob plays this Daily Double' : undefined,
      marked: id === 'b' ? true : undefined,
      enter: id === 'a',
      right: () => asked.push(`right ${id}`),
      wrong: () => asked.push(`wrong ${id}`),
    });

  it('the verbs first, a line, then Select · ★ Make the picker · ✎ Set the score… at the same depth for everyone', () => {
    const { host, asked } = playing(() => newRound('Jeopardy!'));
    const h = { ...host, verbs: verdicts(asked) };
    expect(labels(playerMenu(h, 'a'))).toEqual([
      'Ann',
      '✔ Right +$400',
      '✘ Wrong −$400',
      '—',
      'Select',
      '★ Make the picker',
      '✎ Set the score…',
      '—',
      '👥 Their row in Players',
    ]);
    // (The keys: Enter and Shift+Enter for the one selected; their number to select them.)
    expect(
      playerMenu(h, 'a')
        .slice(1, 3)
        .map((i) => ('keys' in i ? i.keys : '')),
    ).toEqual(['⏎', '⇧⏎']);
    // Bob's ✔ is greyed (he has it); Cat's pair is greyed, without points, saying why.
    const bob = playerMenu(h, 'b');
    expect([bob[1], bob[2]].map((i) => ('disabled' in i ? !!i.disabled : null))).toEqual([true, false]);
    const cat = playerMenu(h, 'c');
    expect(labels(cat).slice(1, 3)).toEqual(['✔ Right', '✘ Wrong']);
    expect(cat[1]).toMatchObject({ disabled: true, hint: 'Only Bob plays this Daily Double' });
    for (const id of ['a', 'b', 'c']) expect(labels(playerMenu(h, id)).indexOf('Select')).toBe(4);
    click(playerMenu(h, 'a'), '✔ Right +$400');
    click(playerMenu(h, 'b'), '✘ Wrong −$400');
    expect(asked).toEqual(['right a', 'wrong b']);
  });

  it('a partner clue’s pair reads ✔ Got it / ✘ Missed with their share; a steal’s ✔ Stole it', () => {
    const v = (kind: 'partner' | 'steal') => labels(verdictVerbs('Ann', { kind, gets: '+$200', loses: '$0', right: () => {}, wrong: () => {} }));
    expect(v('partner')).toEqual(['✔ Got it +$200', '✘ Missed $0']);
    expect(v('steal')).toEqual(['✔ Stole it +$200', '✘ Wrong $0']);
  });

  it('Misses cost nothing: marked wrong, the ✘ says how to take points anyway (− Deduct takes none)', () => {
    const verbs = verdictVerbs('Ann', { kind: 'clue', gets: '+$200', loses: '$0', marked: false, free: true, right: () => {}, wrong: () => {} });
    expect(verbs.map((v) => ('label' in v ? [v.label, v.hint] : []))).toEqual([
      ['✔ Right +$200', 'Changes Ann’s ✘ to ✔ (the ✘ taken back)'],
      ['✘ Wrong $0', 'Ann is marked wrong on this clue (✎ Set the score… takes points)'],
    ]);
  });

  it('↩ Take back their pass: after the verbs while anyone has passed, greyed for one who hasn’t or when the room can’t', () => {
    const { host, asked } = playing(() => newRound('Jeopardy!'));
    const passed = ['a'];
    let why: string | undefined;
    let anyone = true;
    const h = {
      ...host,
      verbs: verdicts(asked),
      pass: (id: string) => (anyone ? { passed: passed.includes(id), why, takeBack: () => asked.push(`unpass ${id}`) } : null),
    };
    expect(labels(playerMenu(h, 'a')).slice(0, 6)).toEqual(['Ann', '✔ Right +$400', '✘ Wrong −$400', '↩ Take back Ann’s pass', '—', 'Select']);
    expect(playerMenu(h, 'a')[3]).toMatchObject({ disabled: false, hint: 'They can buzz again on this clue (and pass again)' });
    click(playerMenu(h, 'a'), '↩ Take back Ann’s pass');
    expect(asked).toEqual(['unpass a']);
    expect(playerMenu(h, 'b')[3]).toMatchObject({ label: '↩ Take back Bob’s pass', disabled: true, hint: 'Bob hasn’t passed on this clue' });
    why = 'The buzzer room isn’t reachable right now';
    expect(playerMenu(h, 'a')[3]).toMatchObject({ disabled: true, hint: why });
    // Nobody passed: no line.
    anyone = false;
    expect(labels(playerMenu(h, 'a'))).not.toContain('↩ Take back Ann’s pass');
    // No verbs: the line and one separator still come before Select.
    anyone = true;
    why = undefined;
    const bare = { ...host, pass: h.pass };
    expect(labels(playerMenu(bare, 'a')).slice(0, 4)).toEqual(['Ann', '↩ Take back Ann’s pass', '—', 'Select']);
  });

  it('teams: the line names the team', () => {
    const { host, session } = playing(() => newRound('Jeopardy!'));
    session.players[0].name = 'Red';
    const h = { ...host, pass: () => ({ passed: true, takeBack: () => {} }) };
    expect(labels(playerMenu(h, 'a'))).toContain('↩ Take back Red’s pass');
  });

  it('their phone’s seat while the room is up, then ⛔ Kick and 🗑 Remove player, red and last (both ask)', () => {
    const { host, asked } = playing(() => newRound('Jeopardy!'));
    const seat = (on: boolean, letBack = false): SeatPhone => ({
      on,
      canFree: true,
      letBack,
      free: () => asked.push('free'),
      letIn: () => asked.push('let back'),
      kick: () => asked.push('kick'),
    });
    const h = { ...host, verbs: verdicts(asked), phone: (id: string) => seat(id === 'a', id === 'b'), remove: (id: string) => asked.push(`delete ${id}`) };
    const ann = playerMenu(h, 'a');
    expect(labels(ann)).toEqual([
      'Ann',
      '✔ Right +$400',
      '✘ Wrong −$400',
      '—',
      'Select',
      '★ Make the picker',
      '✎ Set the score…',
      '—',
      '👥 Their row in Players',
      '—',
      '📱 Free seat (new phone)',
      '↩ Let back',
      '—',
      '⛔ Kick from phone (2 min)…',
      '🗑 Remove player…',
    ]);
    expect(ann.slice(-2)).toMatchObject([{ danger: true }, { danger: true }]);
    // No phone on Bob's seat (kicked a moment ago): Free seat and Kick greyed, ↩ Let back offered. Same places.
    const bob = playerMenu(h, 'b');
    expect(labels(bob)).toEqual(labels(ann).map((l, i) => (i === 0 ? 'Bob' : l)));
    expect(bob.filter((i) => 'disabled' in i && i.disabled).map((i) => ('label' in i ? i.label : ''))).toEqual([
      '✔ Right +$400',
      '📱 Free seat (new phone)',
      '⛔ Kick from phone (2 min)…',
    ]);
    for (const l of ['📱 Free seat (new phone)', '⛔ Kick from phone (2 min)…', '🗑 Remove player…']) click(ann, l);
    click(bob, '↩ Let back');
    expect(asked).toEqual(['free', 'kick', 'delete a', 'let back']);
    // The room out of reach: all three greyed, saying so.
    const down = playerMenu({ ...h, phone: (id: string) => ({ ...seat(id === 'a'), down: true }) }, 'a').filter((i) => 'label' in i && /📱|↩|⛔/.test(i.label));
    expect(down.every((i) => 'disabled' in i && i.disabled && i.hint === 'The buzzer room isn’t reachable right now')).toBe(true);
    // No room: no phone group, the delete still last.
    expect(labels(playerMenu({ ...h, phone: () => null }, 'a')).slice(-3)).toEqual(['👥 Their row in Players', '—', '🗑 Remove player…']);
  });

  it('🗑 Remove player… says team with phone buzzer teams, and the last one left can’t be removed', () => {
    const { game, session, host, asked } = playing(() => newRound('Jeopardy!'));
    const h = { ...host, remove: (id: string) => asked.push(`remove ${id}`) };
    const item = () => playerMenu(h, 'a').at(-1)!;
    expect(item()).toMatchObject({
      label: '🗑 Remove player…',
      disabled: false,
      hint: 'Their points leave the standings (it asks first; 👥 Players can restore them)',
    });
    game.settings.buzzer = true;
    game.settings.buzzTeams = true;
    const was = prefs.buzzerServer;
    prefs.buzzerServer = 'https://buzz.example.workers.dev';
    expect(item()).toMatchObject({ label: '🗑 Remove team…', hint: 'Its points leave the standings (it asks first; 👥 Teams can restore it)' });
    prefs.buzzerServer = was;
    // (Teams only with phone buzzers on.)
    game.settings.buzzer = false;
    expect(item()).toMatchObject({ label: '🗑 Remove player…' });
    session.players = session.players.slice(0, 1);
    expect(item()).toMatchObject({ label: '🗑 Remove player…', disabled: true, hint: 'The game needs at least one player: add another first' });
  });

  it('PARTNER UP!: who picked it, then the partner, by their number; what can’t be greyed with why', () => {
    const { session, host } = playing(() => newRound('Jeopardy!'));
    const done: string[] = [];
    const act = { picked: (id: string) => done.push(`picked ${id}`), partner: (id: string) => done.push(`partner ${id}`), spinning: false };
    expect(partnerUpVerbs(session, 'a', act)).toEqual([]);
    session.phase = 'clue';
    session.partner = { clue: 'x', stage: 'pick' } as NonNullable<Session['partner']>;
    const before = partnerUpVerbs(session, 'b', act);
    expect(labels(before)).toEqual(['★ Bob picked it', '🤝 Make Bob the partner']);
    expect(before).toMatchObject([{ keys: '2' }, { disabled: true, hint: 'Who picked it comes first' }]);
    session.partner.pickerId = 'a';
    // (The picker's own line is the Solo one, as the stage's menu words it; greyed until they can be on the wheel.)
    expect(partnerUpVerbs(session, 'a', act)).toMatchObject([{ disabled: true }, { label: '🤝 Ann plays it alone (Solo)', disabled: true }]);
    const bob = partnerUpVerbs(session, 'b', act);
    expect(bob).toMatchObject([{ disabled: false }, { disabled: false, keys: '2' }]);
    click(bob, '🤝 Make Bob the partner');
    expect(done).toEqual(['partner b']);
    expect(partnerUpVerbs(session, 'c', { ...act, spinning: true })[1]).toMatchObject({ disabled: true, hint: 'Still spinning: wait for it to land' });
    // In the menu, the same two for everyone, then the line.
    const h = { ...host, verbs: (id: string) => partnerUpVerbs(session, id, act) };
    for (const id of ['a', 'b', 'c']) expect(labels(playerMenu(h, id)).indexOf('—')).toBe(3);
  });

  it('PARTNER UP! with sides: the second item says what their chip would do, never “the partner”', () => {
    const { session } = playing(() => newRound('Jeopardy!'));
    const done: string[] = [];
    const act = { picked: () => {}, partner: (id: string) => done.push(`partner ${id}`), spinning: false };
    session.phase = 'clue';
    session.partner = { clue: 'x', stage: 'pick', sides: 'pick', pickerId: 'a', partnerId: 'b', partnerSide: ['c'] } as NonNullable<Session['partner']>;
    const second = (id: string, a = act) => partnerUpVerbs(session, id, a)[1];
    // Partners picked: one on the other side (its lead or not) is left out by the press; live for both.
    expect(second('b')).toMatchObject({ label: '🤝 Leave Bob out', disabled: false, keys: '2' });
    expect(second('c')).toMatchObject({ label: '🤝 Leave Cat out', disabled: false, keys: '3' });
    click(partnerUpVerbs(session, 'c', act), '🤝 Leave Cat out');
    expect(done).toEqual(['partner c']);
    session.partner.partnerSide = [];
    expect(second('c')).toMatchObject({ label: '🤝 Cat → the other side', disabled: false });
    // The picker never moves; nothing while the wheel turns.
    expect(second('a')).toMatchObject({ disabled: true, hint: 'Ann picked it: they’re on their own side' });
    expect(second('c', { ...act, spinning: true })).toMatchObject({ disabled: true, hint: 'Still spinning: wait for it to land' });
    // Teams: the other side → the picker's → out.
    session.partner.sides = 'teams';
    expect(second('b')).toMatchObject({ label: '🤝 Bob → Ann’s side' });
    session.partner.pickerSide = ['c'];
    expect(second('c')).toMatchObject({ label: '🤝 Leave Cat out' });
    // Nobody marked yet: who picked it comes first.
    delete session.partner.pickerId;
    expect(second('c')).toMatchObject({ disabled: true, hint: 'Who picked it comes first' });
  });

  it('the Final’s reveals: Spotlight, Show wager, ✔ Right ⏎ / C, ✘ Wrong ⇧⏎ / X; greyed for one who sits it out', () => {
    const { game, session } = playing(() => newRound('Jeopardy!'));
    const act = { spotlight: () => {}, showAnswer: () => {}, showWager: () => {}, judge: () => {} };
    session.phase = 'final';
    session.finalStep = 'reveal';
    session.final = { players: ['a', 'b'], order: ['a', 'b'], wagers: {}, shown: {}, current: 'a' } as unknown as NonNullable<Session['final']>;
    const ann = revealVerbs(game, session, 'a', act);
    expect(labels(ann)).toEqual(['🔦 Spotlight', 'Show wager', '✔ Right', '✘ Wrong']);
    // (Ann is spotlit already: her number does nothing more, so 🔦 Spotlight shows no key; Bob's shows his.)
    expect(ann.map((i) => ('keys' in i ? (i.keys ?? '') : ''))).toEqual(['', '', '⏎ / C', '⇧⏎ / X']);
    expect(revealVerbs(game, session, 'b', act)[0]).toMatchObject({ label: '🔦 Spotlight', keys: '2' });
    // Each key tag says a key the keys list gives that job (Enter and C right, Shift+Enter and X wrong).
    const final = Object.fromEntries(hostKeys(false).find((g) => g.title === 'Final')!.keys);
    for (const [tag, right] of [
      ['⏎ / C', true],
      ['⇧⏎ / X', false],
    ] as const) {
      const keys = tag.replace('⇧⏎', 'Shift+Enter').replace('⏎', 'Enter').split(' / ');
      const row = (k: string) => Object.entries(final).find(([ks]) => ks.split(' / ').includes(k));
      for (const k of keys) {
        const [ks, words] = row(k)!;
        expect(words, k).toContain('the spotlit player is right / wrong');
        expect(ks.split(' / ').indexOf(k), k).toBe(right ? 0 : 1);
      }
    }
    const cat = revealVerbs(game, session, 'c', act);
    expect(labels(cat)).toEqual(labels(ann));
    expect(cat.every((i) => 'disabled' in i && i.disabled)).toBe(true);
    expect(cat[0]).toMatchObject({ hint: 'Cat sits out this Final' });
    // (A 💰 Everyone wagers tile's reveals say the tile.)
    const wager = wagerShow();
    toReveals(wager.session, wager.game);
    wager.session.final!.order = ['a', 'b'];
    expect(revealVerbs(wager.game, wager.session, 'c', act)[0]).toMatchObject({ hint: 'Cat sits out this tile' });
  });
});

describe('a ▶ Play row’s menu (before the game)', () => {
  const asked: string[] = [];
  const acts = {
    rename: () => asked.push('rename'),
    color: () => asked.push('color'),
    picture: () => asked.push('picture'),
    startScore: () => asked.push('score'),
    move: (d: -1 | 1) => asked.push(`move ${d}`),
    remove: () => asked.push('remove'),
  };
  const keys = (items: MenuEntry[]) => items.map((i) => ('label' in i ? (i.keys ?? '') : ''));

  it('colors, picture, start score, renames (F2), moves (Alt+↑/↓), then deletes, last and red: the editors’ one order', () => {
    const items = rosterMenu('Bob', 1, 3, 'player', acts);
    expect(labels(items)).toEqual([
      'Bob',
      '🎨 Color…',
      '🖼️ Picture…',
      '± Start score…',
      '—',
      '✎ Rename',
      '—',
      '▲ Move up',
      '▼ Move down',
      '—',
      '🗑 Delete player',
    ]);
    expect(keys(items)).toEqual(['', '', '', '', '', 'F2', '', 'Alt+↑', 'Alt+↓', '', '']);
    expect(items.at(-1)).toMatchObject({ danger: true });
    for (const l of ['🎨 Color…', '🖼️ Picture…', '± Start score…', '✎ Rename', '▲ Move up', '▼ Move down', '🗑 Delete player']) click(items, l);
    expect(asked).toEqual(['color', 'picture', 'score', 'rename', 'move -1', 'move 1', 'remove']);
  });

  it('greys the way it can’t move at an end, and leaves out what this list has none of', () => {
    const top = rosterMenu('Ann', 0, 2, 'team', { ...acts, picture: undefined, startScore: undefined });
    expect(labels(top)).toEqual(['Ann', '🎨 Color…', '—', '✎ Rename', '—', '▲ Move up', '▼ Move down', '—', '🗑 Delete team']);
    expect(top.find((i) => 'label' in i && i.label === '▲ Move up')).toMatchObject({ disabled: true });
    expect(top.find((i) => 'label' in i && i.label === '▼ Move down')).toMatchObject({ disabled: false });
    expect(rosterMenu('Cat', 1, 2, 'player', acts).find((i) => 'label' in i && i.label === '▼ Move down')).toMatchObject({ disabled: true });
  });

  it('in the game: no ± Start score…, its phone after the moves (⛔ Kick asks), then 🗑 Remove player… (it asks)', () => {
    asked.length = 0;
    const phone = (on: boolean, letBack = false) => ({
      down: false,
      on,
      canFree: true,
      letBack,
      free: () => asked.push('free'),
      letIn: () => asked.push('let back'),
      kick: () => asked.push('kick'),
    });
    const mid = { ...acts, startScore: undefined, picture: undefined, removeLabel: 'remove' as const };
    const items = rosterMenu('Bob', 1, 3, 'player', { ...mid, phone: phone(true) });
    expect(labels(items)).toEqual([
      'Bob',
      '🎨 Color…',
      '—',
      '✎ Rename',
      '—',
      '▲ Move up',
      '▼ Move down',
      '—',
      '📱 Free seat (new phone)',
      '↩ Let back',
      '⛔ Kick from phone (2 min)…',
      '—',
      '🗑 Remove player…',
    ]);
    expect(items.at(-1)).toMatchObject({ danger: true, disabled: false });
    expect(items.find((i) => 'label' in i && i.label === '↩ Let back')).toMatchObject({ disabled: true });
    for (const l of ['📱 Free seat (new phone)', '⛔ Kick from phone (2 min)…', '🗑 Remove player…']) click(items, l);
    click(rosterMenu('Bob', 1, 3, 'player', { ...mid, phone: phone(false, true) }), '↩ Let back');
    expect(asked).toEqual(['free', 'kick', 'remove', 'let back']);
    // A team: ⛔ Kick all (2 min)… alone, greyed with nobody on it; 🗑 Remove team…; the last one left can't go.
    const team = rosterMenu('Red', 0, 1, 'team', { ...mid, phone: { ...phone(false), kickAll: () => asked.push('all') } });
    expect(labels(team).slice(-3)).toEqual(['⛔ Kick all (2 min)…', '—', '🗑 Remove team…']);
    expect(team.at(-3)).toMatchObject({ disabled: true, hint: 'Nobody is on it' });
    expect(team.at(-1)).toMatchObject({ disabled: true, hint: 'The game needs at least one team: add another first' });
    // Before the game, no room: as it was.
    expect(labels(rosterMenu('Bob', 1, 3, 'player', acts)).at(-1)).toBe('🗑 Delete player');
  });
});
