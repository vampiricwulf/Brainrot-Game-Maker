import { describe, expect, it } from 'vitest';
import { diff } from './historyops';
import { buttonPlace, describe as describeStep, filePlaces, itemPlace, placeAt, placeWhere, short } from './historylabel';
import {
  gameRules,
  newAudioEl,
  newEmbedEl,
  newImageEl,
  newSavedCard,
  newShapeEl,
  newTextEl,
  newVideoEl,
  textSlide,
  type Action,
  type AudioEl,
  type BoardGameRound,
  type BoardRound,
  type Clue,
  type EmbedEl,
  type FinalRound,
  type Game,
  type ImageEl,
  type ShapeEl,
  type SlideElement,
  type TextEl,
  type VideoEl,
} from './model';
import { jeopardyGame } from './testgame';
import { addSampleGame } from './samples';
import { newRpgRound, newScreen, newVariant } from './rpg';
import { setClueType } from './ops';
import { newDice, newWheel } from './tools';
import { setButtonDice } from './listedit';
import { DEAL_TEMPLATES, dealFromTemplate } from './deals';
import { newBoardGameRound } from './boardgame';
import { newStatField } from './toolset';

function sample(): Game {
  const g = jeopardyGame();
  g.title = 'Brainrot Night';
  g.rounds.push(newRpgRound(g));
  const screens = g.worlds![0].maps[0].screens;
  screens.push(newScreen(1, 0, 'Town'), newScreen(2, 0, 'Cave'));
  screens[1].slide.elements.push(newTextEl('Welcome'));
  const npc = newImageEl('m1');
  npc.name = 'Old Man';
  npc.role = { class: 'npc', actions: [{ id: 'talk', do: 'popup', slide: { background: {}, elements: [newTextEl('Hello traveller')] }, talk: true }] };
  screens[1].slide.elements.push(npc);
  g.wheels.push(newWheel('Punishments'));
  g.media.push({ id: 'm1', name: 'a.png', mime: 'image/png', size: 10, kind: 'image' });
  (g.rounds[1] as FinalRound).hostNotes = 'Read it slowly';
  return g;
}

/** Describe the step that `edit` makes to a copy of the sample game. */
function step(edit: (g: Game) => void, explicit?: string) {
  const before = sample();
  const after = structuredClone(before);
  edit(after);
  return { ...describeStep(diff(before, after), before, after, explicit), before, after };
}

const board = (g: Game) => g.rounds[0] as BoardRound;
/** An object's 💬 Talk button. */
const talkOf = (el: SlideElement) => el.role!.actions!.find((a) => a.do === 'popup')! as Extract<Action, { do: 'popup' }>;
const final = (g: Game) => g.rounds[1] as FinalRound;
const screens = (g: Game) => g.worlds![0].maps[0].screens;

describe('step labels', () => {
  it('names renames, with where they happened', () => {
    expect(step((g) => (g.title = 'Brainrot Night 2'))).toMatchObject({
      label: 'Renamed the game “Brainrot Night 2”',
      where: 'Game title',
      place: { tab: 'title' },
    });
    const r = step((g) => (g.rounds[0].name = 'Round of memes'));
    expect(r).toMatchObject({ label: 'Renamed round “Round of memes”', icon: '🟦', where: '' });
    expect(r.place).toEqual({ tab: 'round', round: r.after.rounds[0].id });
    // Where it happened doesn't say the name again.
    const c = step((g) => (board(g).categories[1].title = 'Memes'));
    expect(c).toMatchObject({ label: 'Renamed category “Memes”', where: 'Jeopardy!' });
    expect(c.place).toEqual({ tab: 'round', round: c.after.rounds[0].id, part: { kind: 'category', category: board(c.after).categories[1].id } });
  });

  it('calls the main text of a clue its question or answer', () => {
    const q = step((g) => ((board(g).categories[0].clues[1].questionSlide.elements[0] as TextEl).text = 'Who is Pepe?'));
    const cat = board(q.after).categories[0];
    expect(q).toMatchObject({ label: 'Edited question “Who is Pepe?”', icon: '🅣', where: 'Jeopardy! › Category 1 › $400 › Question' });
    expect(q.place).toEqual({
      tab: 'round',
      round: q.after.rounds[0].id,
      part: { kind: 'clue', category: cat.id, clue: cat.clues[1].id, side: 'q', element: cat.clues[1].questionSlide.elements[0].id },
    });
    expect(step((g) => ((board(g).categories[0].clues[0].answerSlide.elements[0] as TextEl).text = 'Pepe')).label).toBe('Edited answer “Pepe”');
    expect(step((g) => ((final(g).questionSlide.elements[0] as TextEl).text = 'Final?')).label).toBe('Edited question “Final?”');
    // Typing a question also makes its tile playable: still the question's edit.
    const typed = step((g) => {
      const clue = board(g).categories[0].clues[2];
      (clue.questionSlide.elements[0] as TextEl).text = 'Who?';
      clue.empty = false;
    });
    expect(typed.label).toBe('Edited question “Who?”');
    // A second text box is just text.
    const second = step((g) => board(g).categories[0].clues[0].questionSlide.elements.push(newTextEl('Hint')));
    expect(second.label).toBe('Added text box “Hint”');
  });

  it('calls the slides of a tile with no answer step slides, and their words text', () => {
    /** A change to $400 of Category 1, with two slides and these fields before it. */
    const on = (more: Partial<Clue>, fn: (c: Clue) => void) => {
      const before = sample();
      const at = (g: Game) => board(g).categories[0].clues[1];
      Object.assign(at(before), { extraSlides: [{ id: 'x1', ...textSlide('More') }] }, more);
      const after = structuredClone(before);
      fn(at(after));
      return describeStep(diff(before, after), before, after);
    };
    const first = (c: Clue) => ((c.questionSlide.elements[0] as TextEl).text = 'Pick a box');
    // (An older tile of another type ticked No answer as a 📽️ Just slides one.)
    for (const type of ['standard', 'dailyDouble'] as const) {
      const one = on({ type, noAnswer: true }, first);
      expect(one).toMatchObject({ label: 'Edited text “Pick a box”', where: 'Jeopardy! › Category 1 › $400 › Slide 1' });
      expect(one.place).toMatchObject({ part: { kind: 'clue', side: 'q' } });
      expect(on({ type, noAnswer: true }, (c) => ((c.extraSlides![0].elements[0] as TextEl).text = 'Thanks'))).toMatchObject({
        label: 'Edited text “Thanks”',
        where: 'Jeopardy! › Category 1 › $400 › Slide 2',
      });
    }
    expect(on({ noAnswer: true, extraSlides: undefined }, first).where).toBe('Jeopardy! › Category 1 › $400 › Slide');
    // A 💰 wager tile asks a question, as a Standard one does.
    for (const more of [{}, { wager: true, noAnswer: true }] as Partial<Clue>[])
      expect(on(more, first)).toMatchObject({ label: 'Edited question “Pick a box”', where: 'Jeopardy! › Category 1 › $400 › Question 1' });
  });

  it('cuts long text to 40 characters', () => {
    const long = 'This is the question text for a clue, fairly long, maybe two lines';
    expect(step((g) => ((board(g).categories[0].clues[0].questionSlide.elements[0] as TextEl).text = long)).label).toBe(
      'Edited question “This is the question text for a clue, f…”',
    );
    expect(short(long)).toHaveLength(40);
    expect(short('Line one\nline two')).toBe('Line one');
  });

  it('names what was added, deleted and moved, and where each shows either way', () => {
    const add = step((g) => board(g).categories.push({ ...board(g).categories[0], id: 'new-cat', title: 'Brand new' }));
    expect(add.label).toBe('Added category “Brand new”');
    expect(add.undoPlace).toEqual({ tab: 'round', round: add.after.rounds[0].id });
    const del = step((g) => board(g).categories.splice(2, 1));
    expect(del).toMatchObject({ label: 'Deleted category “Category 3”', where: 'Jeopardy!' });
    expect(del.place).toEqual({ tab: 'round', round: del.after.rounds[0].id });
    expect(del.undoPlace).toMatchObject({ part: { kind: 'category', category: board(del.before).categories[2].id } });
    expect(step((g) => g.rounds.push(g.rounds.shift()!)).label).toBe('Moved round “Jeopardy!” later');
    expect(step((g) => g.rounds.unshift(g.rounds.pop()!)).label).toBe('Moved round “Adventure” earlier');
    expect(step((g) => board(g).categories.reverse()).label).toBe('Reordered categories');
    expect(step((g) => board(g).categories.splice(0, 2)).label).toBe('Deleted 2 categories');
  });

  it('names tile changes', () => {
    const cat = board(sample()).categories[0].title;
    expect(step((g) => (board(g).categories[0].clues[0].type = 'dailyDouble')).label).toBe(`Made ${cat} $200 a Daily Double`);
    expect(step((g) => (board(g).categories[0].clues[0].type = 'wheel')).label).toBe(`Made ${cat} $200 a wheel tile`);
    expect(step((g) => (board(g).categories[0].clues[0].empty = true)).label).toBe(`Left ${cat} $200 empty`);
    // ✍ Everyone answers ticked, and unticked (the clue editor takes the field away).
    const everyone = step((g) => (board(g).categories[0].clues[0].everyone = true));
    expect(everyone.label).toBe(`Made ${cat} $200 ✍ Everyone answers`);
    expect(describeStep(diff(everyone.after, everyone.before), everyone.after, everyone.before).label).toBe(`Took ✍ Everyone answers off ${cat} $200`);
    // 💰 Everyone wagers, and a Standard tile again (it's one all the same, so its Type doesn't change).
    const wager = step((g) => setClueType(g.rounds[0] as BoardRound, board(g).categories[0].clues[0], 'standard', { wager: true }));
    expect(wager.label).toBe(`Made ${cat} $200 💰 Everyone wagers`);
    expect(describeStep(diff(wager.after, wager.before), wager.after, wager.before).label).toBe(`Took 💰 Everyone wagers off ${cat} $200`);
    // 🙈 Hidden in play on its value, by the value it has.
    const hid = step((g) => (board(g).categories[0].clues[0].hideValue = true));
    expect(hid.label).toBe(`Hid the value of ${cat} $200 in play`);
    expect(describeStep(diff(hid.after, hid.before), hid.after, hid.before).label).toBe(`Stopped hiding the value of ${cat} $200`);
    const must = step((g) => (board(g).categories[0].clues[0].mustPlay = true));
    expect(must.label).toBe(`Set 🚫 No Pass on ${cat} $200`);
    expect(describeStep(diff(must.after, must.before), must.after, must.before).label).toBe(`Took 🚫 No Pass off ${cat} $200`);
    // A multiple choice typed in: which one, by its letter, and where.
    const typed = sample();
    board(typed).categories[0].clues[1].choices = [
      { id: 'ca', text: 'Paris' },
      { id: 'cb', text: 'Oslo' },
    ];
    const next = structuredClone(typed);
    board(next).categories[0].clues[1].choices![1].text = 'Stockholm';
    const edit = describeStep(diff(typed, next), typed, next);
    expect(edit).toMatchObject({ label: `Edited choice B of ${cat} $400`, where: `Jeopardy! › ${cat} › $400 › Choices` });
    expect(edit.place).toMatchObject({ part: { kind: 'clue', clue: board(next).categories[0].clues[1].id } });
    // A Final's, the same way.
    final(typed).choices = [
      { id: 'fa', text: 'Paris' },
      { id: 'fb', text: 'Oslo' },
    ];
    const fnext = structuredClone(typed);
    final(fnext).choices![1].text = 'Bern';
    const fedit = describeStep(diff(typed, fnext), typed, fnext);
    expect(fedit).toMatchObject({
      label: 'Edited choice B of Final Jeopardy!',
      where: 'Final Jeopardy! › Choices',
      place: { tab: 'round', round: final(fnext).id },
    });
    // A value changed: the tile as it was, and what it is now.
    const valued = step((g) => (board(g).categories[0].clues[1].value = 750));
    expect(valued.label).toBe(`Changed ${cat} $400 to $750`);
    expect(describeStep(diff(valued.after, valued.before), valued.after, valued.before).label).toBe(`Changed ${cat} $750 to the row's $400`);
    // A category's picture taken off.
    const pic = sample();
    board(pic).categories[1].image = 'm1';
    const off = structuredClone(pic);
    delete board(off).categories[1].image;
    expect(describeStep(diff(pic, off), pic, off).label).toBe(`Removed the image of category “${board(pic).categories[1].title}”`);
    expect(step((g) => (board(g).values[2] = 700)).label).toBe('Changed the row values');
  });

  it('names screens moved on the map, swapped, deleted and edited', () => {
    const moved = step((g) => (screens(g)[1].col = 3));
    // Where it is starts with the round that plays the world (its name is on the page); a world two rounds play is
    // named itself.
    expect(moved).toMatchObject({ label: 'Moved screen “Town” to D1', icon: '🗺️', where: 'Adventure › Overworld' });
    const shared = sample();
    shared.rounds.push(newRpgRound(shared, 'Adventure 2'));
    const movedShared = structuredClone(shared);
    screens(movedShared)[1].col = 3;
    expect(describeStep(diff(shared, movedShared), shared, movedShared)).toMatchObject({ label: 'Moved screen “Town” to D1', where: 'World 1 › Overworld' });
    expect(step((g) => (g.worlds![0].name = 'Island')).label).toBe('Renamed world “Island”');
    const swapped = step((g) => {
      const [a, b] = [screens(g)[1], screens(g)[2]];
      [a.col, b.col] = [b.col, a.col];
    });
    expect(swapped.label).toBe('Swapped screens “Town” and “Cave”');
    const del = step((g) => screens(g).splice(2, 1));
    const [w, m] = [del.before.worlds![0], del.before.worlds![0].maps[0]];
    expect(del.label).toBe('Deleted screen “Cave”');
    expect(del.place).toEqual({ tab: 'world', world: w.id, map: m.id });
    expect(del.undoPlace).toEqual({ tab: 'world', world: w.id, map: m.id, screen: m.screens[2].id });
    const text = step((g) => ((screens(g)[1].slide.elements[0] as TextEl).text = 'Welcome to town'));
    const town = screens(text.before)[1];
    expect(text.label).toBe('Edited text “Welcome to town”');
    expect(text.place).toMatchObject({ screen: town.id, inSlide: true, element: town.slide.elements[0].id });
  });

  it("keeps an object's dialogue on the object", () => {
    const r = step((g) => ((talkOf(screens(g)[1].slide.elements[1]).slide.elements[0] as TextEl).text = 'Hello there'));
    const npc = r.before.worlds![0].maps[0].screens[1].slide.elements[1];
    expect(r.label).toBe('Edited text “Hello there”');
    expect(r.where).toBe('Adventure › Overworld › Town › Old Man › dialogue');
    expect(r.place).toMatchObject({ inSlide: true, element: npc.id });
  });

  it("names a slide's background and a text box's effects as the editor does", () => {
    const q = (g: Game) => board(g).categories[0].clues[1].questionSlide;
    const text = (g: Game) => q(g).elements[0] as TextEl;
    expect(step((g) => (q(g).background.color = '#333333')).label).toBe('Slide background color #333333');
    expect(step((g) => (q(g).background.image = 'm1')).label).toBe('Slide background picture');
    const coloured = (g: Game) => (q(g).background = { color: '#111111' });
    const before = sample();
    coloured(before);
    const after = structuredClone(before);
    q(after).background = {};
    expect(describeStep(diff(before, after), before, after).label).toBe('Removed the slide background color');
    expect(step((g) => (text(g).stroke = { color: '#000000', width: 6 })).label).toMatch(/^Added an outline to text box/);
    expect(step((g) => (text(g).shadow = undefined)).label).toMatch(/^Removed the drop shadow from text box/);
    expect(step((g) => (text(g).size = 80)).label).toMatch(/^Changed text size of text box/);
    const outlined = sample();
    text(outlined).stroke = { color: '#000000', width: 6 };
    const wider = structuredClone(outlined);
    text(wider).stroke!.width = 20;
    expect(describeStep(diff(outlined, wider), outlined, wider).label).toMatch(/^Changed outline width of text box/);
  });

  it("names slide items' settings as the Inspector does", () => {
    const q = (g: Game) => board(g).categories[0].clues[1].questionSlide;
    const base = sample();
    q(base).elements.push(newShapeEl('line'), newShapeEl('rect'), newVideoEl('v1'), newAudioEl('a1'), {
      ...newShapeEl('path'),
      points: [
        [0, 0],
        [1, 1],
      ],
    });
    base.media.push(
      { id: 'v1', name: 'clip.webm', mime: 'video/webm', size: 10, kind: 'video' },
      { id: 'a1', name: 'beep.wav', mime: 'audio/wav', size: 10, kind: 'audio' },
    );
    const label = (edit: (els: SlideElement[]) => void) => {
      const after = structuredClone(base);
      edit(q(after).elements);
      return describeStep(diff(base, after), base, after).label;
    };
    expect(label((e) => ((e[3] as VideoEl).endAt = 4))).toBe('Changed where video “clip.webm” plays to');
    expect(label((e) => ((e[3] as VideoEl).startAt = 1))).toBe('Changed where video “clip.webm” plays from');
    expect(label((e) => ((e[4] as AudioEl).muted = true))).toBe('Changed start muted of sound “beep.wav”');
    expect(label((e) => ((e[4] as AudioEl).visible = true))).toBe('Changed speaker icon of sound “beep.wav”');
    expect(label((e) => ((e[2] as ShapeEl).strokeWidth = 8))).toBe('Changed thickness of shape “Rectangle”');
    expect(label((e) => ((e[2] as ShapeEl).stroke = '#ff0000'))).toBe('Changed border of shape “Rectangle”');
    expect(label((e) => ((e[1] as ShapeEl).stroke = '#ff0000'))).toBe('Changed color of shape “Line”');
    expect(label((e) => ((e[2] as ShapeEl).radius = 20))).toBe('Changed corners of shape “Rectangle”');
    expect(label((e) => ((e[2] as ShapeEl).shape = 'ellipse'))).toBe('Changed type of shape “Ellipse”');
    // A freehand line (✏️ Freehand line) is called so, not a “drawing” (a 🖌 Drawpad picture is “Drawing”).
    expect(label((e) => ((e[5] as ShapeEl).stroke = '#ff0000'))).toBe('Changed color of shape “Freehand line”');
    expect(label((e) => ((e[5] as ShapeEl).strokeWidth = 9))).toBe('Changed thickness of shape “Freehand line”');
    expect(label((e) => ((e[0] as TextEl).uppercase = false))).toMatch(/^Changed all caps of text box/);
    // A YouTube video's Sound only (hide the video), and its Players see.
    q(base).elements.push(newEmbedEl('https://youtu.be/dQw4w9WgXcQ', 'youtube'));
    expect(label((e) => ((e[6] as EmbedEl).soundOnly = true))).toBe('Turned Sound only on for link “YouTube”');
    q(base).elements[6] = { ...(q(base).elements[6] as EmbedEl), soundOnly: true };
    expect(label((e) => delete (e[6] as EmbedEl).soundOnly)).toBe('Turned Sound only off for link “YouTube”');
    expect(label((e) => ((e[6] as EmbedEl).soundShows = 'time'))).toBe('Changed what players see of link “YouTube (sound only)”');
    // Its icon: a video file is 🎞️, an online video in its site's player ▶️, a file kept as a link 🌐.
    const icon = (edit: (els: SlideElement[]) => void) => {
      const after = structuredClone(base);
      edit(q(after).elements);
      return describeStep(diff(base, after), base, after).icon;
    };
    expect(icon((e) => ((e[3] as VideoEl).endAt = 4))).toBe('🎞️');
    expect(icon((e) => ((e[6] as EmbedEl).soundShows = 'speaker'))).toBe('▶️');
    q(base).elements.push(newEmbedEl('https://files.example/a/clip.mp4', 'remoteVideo'));
    expect(icon((e) => ((e[7] as EmbedEl).x += 5))).toBe('🌐');
  });

  it('names moves, resizes and restacks of slide items', () => {
    const el = (g: Game) => screens(g)[1].slide.elements;
    expect(step((g) => ((el(g)[1].x += 10), (el(g)[1].y += 5))).label).toBe('Moved object “Old Man”');
    expect(step((g) => ((el(g)[1].w = 300), (el(g)[1].x = 0))).label).toBe('Resized object “Old Man”');
    // In the words of the editor they're in: objects on an RPG screen (and its looks), pictures on a board game's
    // backdrop, items on a slide.
    expect(step((g) => ((el(g)[0].x += 10), (el(g)[1].x += 10))).label).toBe('Moved 2 objects');
    expect(step((g) => ((el(g)[0].zIndex = 2), (el(g)[1].zIndex = 1))).label).toBe('Restacked objects');
    expect(step((g) => (el(g)[0].rotation = 15)).label).toBe('Rotated text box “Welcome”');
    expect(step((g) => (screens(g)[1].slide.background.color = '#123456')).label).toBe('Screen background color #123456');
    const look = sample();
    screens(look)[1].variants = [newVariant(undefined, screens(look)[1], 'Night')];
    const night = (g: Game) => screens(g)[1].variants![0].slide;
    night(look).elements.push(newTextEl('A'), newTextEl('B'));
    const lookMoved = structuredClone(look);
    night(lookMoved)
      .elements.slice(-2)
      .forEach((e) => (e.w += 20));
    expect(describeStep(diff(look, lookMoved), look, lookMoved).label).toBe('Resized 2 objects');
    const q = (g: Game) => board(g).categories[0].clues[1].questionSlide;
    const two = sample();
    q(two).elements.push(newTextEl('Second'));
    const twoMoved = structuredClone(two);
    q(twoMoved).elements.forEach((e) => (e.x += 10));
    expect(describeStep(diff(two, twoMoved), two, twoMoved).label).toBe('Moved 2 items');
    const race = sample();
    race.rounds.push(newBoardGameRound('Race'));
    const backdrop = (g: Game) => (g.rounds.at(-1) as BoardGameRound).slide;
    backdrop(race).elements.push(newTextEl('A'), newTextEl('B'));
    const raceMoved = structuredClone(race);
    backdrop(raceMoved).elements.forEach((e) => (e.rotation = 10));
    expect(describeStep(diff(race, raceMoved), race, raceMoved).label).toBe('Rotated 2 pictures');
    const raceBg = structuredClone(race);
    backdrop(raceBg).background.color = '#00ff00';
    expect(describeStep(diff(race, raceBg), race, raceBg).label).toBe('Board background color #00ff00');
  });

  it('names rules, sounds, the theme, files, wheels and the tiebreaker', () => {
    expect(step((g) => (g.settings.allowNegativeScores = false))).toMatchObject({
      label: 'Rule: Negative scores off',
      where: 'Play › Rules',
      icon: '⚖',
      place: { tab: 'play', part: 'rules' },
    });
    // When the buzzers open is in ⚖ Rules › Countdown (no longer on the 📱 card): Go there opens the rules.
    expect(step((g) => (g.settings.buzzArm = 'host'))).toMatchObject({ where: 'Play › Rules', icon: '⚖', place: { tab: 'play', part: 'rules' } });
    // The ▶ Play screen's other parts: Go there opens it there.
    expect(step((g) => (g.settings.earlyBuzzLock = 500))).toMatchObject({ where: 'Play › Phone buzzers', icon: '📱', place: { tab: 'play', part: 'buzzers' } });
    expect(step((g) => (g.settings.stream = { soonText: 'Soon!' }))).toMatchObject({
      where: 'Play › On stream',
      icon: '📺',
      place: { tab: 'play', part: 'stream' },
    });
    expect(step((g) => (g.settings.currencySymbol = 'pts')).label).toBe('Rule: Points symbol = pts');
    // A tick kept only while it's on (left out when off) reads on and off.
    expect(step((g) => (g.settings.missesFree = true))).toMatchObject({ label: 'Rule: Misses cost nothing on', where: 'Play › Rules' });
    const free = sample();
    free.settings.missesFree = true;
    const costly = structuredClone(free);
    delete costly.settings.missesFree;
    expect(describeStep(diff(free, costly), free, costly).label).toBe('Rule: Misses cost nothing off');
    expect(step((g) => (g.settings.finalClassic = true)).label).toBe('Rule: Classic Final (players at 0 or less sit out) on');
    const taken = sample();
    delete taken.settings.passFinal;
    const final = structuredClone(taken);
    final.settings.passFinal = true;
    expect(describeStep(diff(taken, final), taken, final).label).toBe('Rule: A pass is final on');
    expect(describeStep(diff(final, taken), final, taken).label).toBe('Rule: A pass is final off');
    // ⚖ Who picks next: left out, whoever scores.
    expect(step((g) => (g.settings.picker = 'seat'))).toMatchObject({ label: 'Rule: Who picks next: in seat order', where: 'Play › Rules' });
    const seated = sample();
    seated.settings.picker = 'stay';
    const scored = structuredClone(seated);
    delete scored.settings.picker;
    expect(describeStep(diff(seated, scored), seated, scored).label).toBe('Rule: Who picks next: whoever scores picks next');
    expect(step((g) => (g.settings.roundIntro.titleCard = false)).label).toBe('Rule: Round title card off');
    // The wager floor: left out (back at the default), it reads as the default amount, not off.
    expect(step((g) => (g.settings.wagerFloor = 500))).toMatchObject({ label: 'Rule: Wagers go up to at least = 500', where: 'Play › Rules' });
    const floored = sample();
    floored.settings.wagerFloor = 500;
    const unfloored = structuredClone(floored);
    delete unfloored.settings.wagerFloor;
    expect(describeStep(diff(floored, unfloored), floored, unfloored).label).toBe('Rule: Wagers go up to at least = 2000');
    // A choice in the words on the control.
    expect(step((g) => (g.settings.roundIntro.categoryReveal = 'off')).label).toBe('Reveal categories: all at once');
    expect(step((g) => (g.settings.roundIntro.categoryReveal = 'auto')).label).toBe('Reveal categories: one at a time automatically');
    expect(step((g) => (g.audio.dailyDouble = 'm1')).label).toBe('Changed the Daily Double sound');
    expect(step((g) => (g.audio.wheelTick = '')).label).toBe('Turned off the wheel tick sound');
    expect(step((g) => (g.soundsOff = { wheelTick: true })).label).toBe('Turned off the wheel tick sound');
    expect(step((g) => (g.soundsOff = { right: true }), undefined)).toMatchObject({ where: 'Sounds' });
    const offs = (g: Game) => (g.soundsOff = { right: true, wrong: true });
    const both = step(offs).after;
    const on = structuredClone(both);
    delete on.soundsOff!.wrong;
    expect(describeStep(diff(both, on), both, on).label).toBe('Turned on the wrong sound');
    const own = sample();
    own.audio.dailyDouble = 'm1';
    const back = structuredClone(own);
    delete back.audio.dailyDouble;
    expect(describeStep(diff(own, back), own, back).label).toBe('Built-in Daily Double sound');
    expect(step((g) => (g.soundVolume = { buzz: 0.5 }))).toMatchObject({ label: 'Volume of the buzz in sound: 50%', where: 'Sounds' });
    const loud = step((g) => (g.soundVolume = { buzz: 0.5, right: 0.3 })).after;
    const louder = structuredClone(loud);
    louder.soundVolume!.right = 0.8;
    expect(describeStep(diff(loud, louder), loud, louder).label).toBe('Volume of the right sound: 80%');
    expect(step((g) => (g.settings.buzzer = true))).toMatchObject({ label: 'Rule: Buzzer mode on', where: 'Play › Phone buzzers' });
    expect(step((g) => (g.theme = { ...g.theme, preset: 'neon', tile: '#000' })).label).toBe('Theme preset: Brainrot Neon');
    expect(step((g) => (g.theme.tile = '#123456')).label).toBe('Theme: tile color #123456');
    expect(step((g) => ((g.theme.tile = '#123456'), (g.theme.boardText = '#abcdef'))).label).toBe('Theme: tile color, category name color');
    // The new value, in words.
    expect(step((g) => (g.theme.stageBg = 'green')).label).toBe('Theme: stage background chroma green');
    // Fonts as the font lists name them (not a CSS list, nor an uploaded file's id).
    expect(step((g) => (g.theme.boardFont = "'Bebas Neue', Impact, sans-serif")).label).toBe('Theme: category font Bebas Neue');
    const withFont = sample();
    withFont.media.push({ id: '6decd06d-aaaa', name: 'Pixel Party.woff2', mime: 'font/woff2', size: 10, kind: 'font' });
    const pixel = structuredClone(withFont);
    pixel.theme.valueFont = "'jb-6decd06d', sans-serif";
    expect(describeStep(diff(withFont, pixel), withFont, pixel).label).toBe('Theme: value font Pixel Party (uploaded)');
    expect(step((g) => (g.theme.scoreBar = 'top')).label).toBe('Theme: score bar top');
    // The clue text's look, set or taken off on its own (an object: named, its value isn't spelled out).
    expect(step((g) => (g.theme.clueLook = { size: 72 })).label).toBe('Theme: clue text look');
    expect(step((g) => ((g.theme.clueLook = { size: 72 }), (g.theme.clueFont = 'Georgia, serif'))).label).toBe('Theme: clue text look, clue text font');
    const file = step((g) => g.media.push({ id: 'm2', name: 'clip.mp4', mime: 'video/mp4', size: 1, kind: 'video' }));
    expect(file).toMatchObject({ label: 'Added file “clip.mp4”', icon: '🎞️', place: { tab: 'media', media: 'm2' } });
    expect(step((g) => g.media.pop()).label).toBe('Removed file “a.png”');
    const slice = step((g) => g.wheels[0].segments.push({ ...g.wheels[0].segments[0], id: 's-new', label: 'Sing a song' }));
    expect(slice).toMatchObject({ label: 'Added slice “Sing a song”', where: 'Wheels, dice & deals › Punishments', icon: '🎡' });
    expect(step((g) => (g.wheels[0].segments[0].label = 'Dance')).label).toBe('Renamed slice “Dance”');
    // A 🎭 deal's part renamed is the part's change, not the deal's.
    const dealt = sample();
    dealt.deals = [dealFromTemplate(DEAL_TEMPLATES[0], 'Secret roles')];
    const renamed = structuredClone(dealt);
    renamed.deals![0].parts[0].name = 'Doctor';
    expect(describeStep(diff(dealt, renamed), dealt, renamed)).toMatchObject({
      label: 'Renamed part “Doctor”',
      place: { tab: 'tools', deal: dealt.deals[0].id },
    });
    // What's done in a part's Edit card… is its card's (a picture added or deleted is not the part added or deleted).
    const pictured = structuredClone(dealt);
    pictured.deals![0].parts[0].card.elements.push(newImageEl('m1'));
    const where = `Wheels, dice & deals › Secret roles › ${dealt.deals[0].parts[0].name}’s card`;
    expect(describeStep(diff(dealt, pictured), dealt, pictured)).toMatchObject({
      label: 'Added image “a.png”',
      where,
      place: { tab: 'tools', deal: dealt.deals[0].id },
    });
    expect(describeStep(diff(pictured, dealt), pictured, dealt)).toMatchObject({ label: 'Deleted image “a.png”', where });
    const colored = structuredClone(dealt);
    colored.deals![0].parts[0].card.background.color = '#ff0000';
    expect(describeStep(diff(dealt, colored), dealt, colored)).toMatchObject({ label: 'Slide background color #ff0000', where });
    // A slice's (an object's, an item's, a space's) buttons are called buttons, as the editor calls them.
    expect(step((g) => (g.wheels[0].segments[0].actions = [{ id: 'b1', do: 'note', text: 'Hi' }])).label).toBe('Added button “📝 Hi”');
    // (Named as the editor shows it.)
    expect(step((g) => (g.wheels[0].segments[0].actions = [{ id: 'b1', do: 'steps', steps: -3 }])).label).toBe('Added button “Back 3 spaces”');
    const two = (g: Game) =>
      (g.wheels[0].segments[0].actions = [
        { id: 'b1', do: 'note', text: 'Hi' },
        { id: 'b2', do: 'score', amount: 5 },
      ]);
    expect(step((g) => two(g)).label).toBe('Added 2 buttons');
    const tb = { questionSlide: { background: {}, elements: [] }, answerSlide: { background: {}, elements: [] } };
    expect(step((g) => (g.tiebreaker = tb))).toMatchObject({ label: 'Tiebreaker on', icon: '❓', place: { tab: 'tiebreaker' } });
  });

  it('names cleared text, other fields, and changes to several things', () => {
    expect(step((g) => (board(g).categories[0].clues[0].hostNotes = 'Say it slowly')).label).toBe('Edited host notes “Say it slowly”');
    expect(step((g) => (final(g).category = 'Memes')).label).toBe('Edited category “Memes”');
    expect(step((g) => (final(g).hostNotes = '')).label).toBe('Cleared the host notes');
    // A clue's countdown and tile face name the tile, as other clue steps do, and where it is keeps its value.
    expect(step((g) => (board(g).categories[0].clues[0].timerSeconds = 20))).toMatchObject({
      label: 'Changed the countdown of Category 1 $200 to 20 s',
      where: 'Jeopardy! › Category 1 › $200',
    });
    const timed = sample();
    board(timed).categories[0].clues[0].timerSeconds = 20;
    const untimed = structuredClone(timed);
    delete board(untimed).categories[0].clues[0].timerSeconds;
    expect(describeStep(diff(timed, untimed), timed, untimed).label).toBe('Took the countdown off Category 1 $200');
    expect(step((g) => (board(g).categories[0].clues[0].tileFace = { text: '???' }))).toMatchObject({
      label: 'Changed the tile face of Category 1 $200',
      where: 'Jeopardy! › Category 1 › $200',
    });
    board(timed).categories[0].clues[0].tileFace = { text: '???' };
    const retyped = structuredClone(timed);
    board(retyped).categories[0].clues[0].tileFace!.text = '!!!';
    expect(describeStep(diff(timed, retyped), timed, retyped).label).toBe('Changed the tile face of Category 1 $200');
    expect(step((g) => ((g.title = 'X'), (g.rounds[0].name = 'Y'))).label).toBe('2 changes');
  });

  it('names the first of a kind added as an add (the game had no list of them yet)', () => {
    const stat = step((g) => (g.statFields = [newStatField('HP')]));
    const id = stat.after.statFields![0].id;
    expect(stat).toMatchObject({ label: 'Added token “HP”', where: 'Tokens & stats', place: { tab: 'stats', stat: id }, undoPlace: { tab: 'stats' } });
    const text = step((g) => (g.statFields = [newStatField('Class', 'text')]));
    expect(text).toMatchObject({ label: 'Added stat “Class”', where: 'Tokens & stats', icon: '📊' });
    const tokens = step((g) => (g.statFields = ['Potion', 'Hat', 'Key'].map((name) => ({ ...newStatField(name), id: name }))));
    expect(tokens).toMatchObject({ label: 'Added 3 tokens', where: 'Tokens & stats', icon: '💠', place: { tab: 'stats' } });
    const look = step((g) => (screens(g)[1].variants = [newVariant(undefined, screens(g)[1], 'Night')]));
    expect(look.label).toBe('Added look “Night”');
    expect(look.place).toMatchObject({ screen: screens(look.after)[1].id, look: screens(look.after)[1].variants![0].id });
    expect(step((g) => (screens(g)[1].slide.elements[1].role!.actions = undefined)).label).toBe('Deleted button “💬 Talk”');
  });

  it("says where an RPG round's party starts in its own words (not a board game's Start)", () => {
    const rpg = (g: Game) => g.rounds.find((r) => r.mode === 'rpg') as Extract<Game['rounds'][number], { mode: 'rpg' }>;
    const label = step((g) => (rpg(g).start = { map: g.worlds![0].maps[0].id, screen: screens(g)[1].id })).label;
    expect(label).toMatch(/^Changed where the party starts in /);
    expect(label).not.toContain('Start”');
  });

  it('names a 💠 Prize change by the item that gives, never by its saved field', () => {
    const on = (g: Game) => board(g).categories[0].clues[1].questionSlide.elements;
    const base = sample();
    base.media.push({ id: 'i1', name: 'mario.png', mime: 'image/png', size: 10, kind: 'image' });
    on(base).push({ ...newImageEl('i1'), gives: { token: 'mario' } }, newTextEl('Tickets!'));
    const n = on(base).length;
    const label = (edit: (els: SlideElement[]) => void) => {
      const after = structuredClone(base);
      edit(on(after));
      return describeStep(diff(base, after), base, after).label;
    };
    expect(label((e) => (e[n - 1].gives = { token: 'tix' }))).toBe('Changed what text box “Tickets!” gives');
    const pic = 'Changed what image “mario.png” gives';
    expect(label((e) => (e[n - 2].gives!.token = 'peach'))).toBe(pic);
    expect(label((e) => (e[n - 2].gives!.qty = 3))).toBe(pic);
    expect(label((e) => (e[n - 2].gives = { token: 'tix', qty: 2 }))).toBe(pic);
    expect(label((e) => delete e[n - 2].gives)).toBe(pic);
  });

  it("names an object's class", () => {
    const el = (g: Game) => screens(g)[1].slide.elements;
    expect(step((g) => (el(g)[0].role = { class: 'doorway' })).label).toBe('Made “Welcome” a doorway');
    expect(step((g) => (el(g)[0].role = { class: 'item' })).label).toBe('Made “Welcome” a pile of tokens');
    expect(step((g) => (el(g)[1].role!.class = 'interactable')).label).toBe('Made “Old Man” an interactable');
    expect(step((g) => (el(g)[1].role = undefined)).label).toBe('Made “Old Man” scenery');
    // (Where a doorway leads is its 🚪 Go to a screen's: MERGES-3-SPEC §D.)
    const before = sample();
    el(before)[1].role!.actions = [{ id: 'go', do: 'move', to: { map: 'm', screen: 's' }, who: 'party' }];
    const after = structuredClone(before);
    const go = el(after)[1].role!.actions![0] as Extract<Action, { do: 'move' }>;
    go.to = { map: 'm', screen: 't' };
    expect(describeStep(diff(before, after), before, after).label).toBe('Changed screen of button “Go to a screen”');
    const arrived = structuredClone(before);
    (el(arrived)[1].role!.actions![0] as Extract<Action, { do: 'move' }>).arrive = 'x';
    expect(describeStep(diff(before, arrived), before, arrived).label).toBe('Changed arrival point of button “Go to a screen”');
  });

  it('shows a step that changed several separate things where they all are', () => {
    const dds = step((g) => {
      board(g).categories[0].clues[3].type = 'dailyDouble';
      board(g).categories[4].clues[2].type = 'dailyDouble';
    }, 'Placed Daily Doubles at random');
    expect(dds).toMatchObject({ where: 'Jeopardy!', place: { tab: 'round', round: dds.after.rounds[0].id } });
    const one = step((g) => {
      board(g).categories[1].clues[3].type = 'dailyDouble';
      board(g).categories[1].clues[4].type = 'dailyDouble';
    });
    expect(one.place).toEqual({ tab: 'round', round: one.after.rounds[0].id, part: { kind: 'category', category: board(one.after).categories[1].id } });
    // The sample game adds rounds and players: it shows at its rounds, not at Play › Players.
    const sampled = step((g) => {
      g.players = [];
      addSampleGame(g);
    }, 'Added the sample game');
    expect(sampled.where).not.toContain('Players');
    expect(sampled.place).toMatchObject({ tab: 'round' });
    const players = step((g) => (g.players = [1, 2].map((n) => ({ id: `p${n}`, name: `Player ${n}`, color: '#fff' }))), 'Saved the players from the show');
    expect(players).toMatchObject({ where: 'Play › Players', place: { tab: 'play', part: 'players' } });
    // Items on one slide are shown themselves (and selected together).
    const items = step((g) => ((screens(g)[1].slide.elements[0].x += 10), (screens(g)[1].slide.elements[1].x += 10)));
    expect(items.place).toMatchObject({ element: screens(items.after)[1].slide.elements[0].id });
  });

  it('shows a file added with the picture using it where the picture is', () => {
    const file = { id: 'm2', name: 'pepe-edited.png', mime: 'image/png', size: 1, kind: 'image' as const };
    const edited = step((g) => {
      g.media.push(file);
      (screens(g)[1].slide.elements[1] as ImageEl).editedMedia = 'm2';
    }, 'Edited image');
    const npc = screens(edited.after)[1].slide.elements[1];
    expect(edited).toMatchObject({ where: 'Adventure › Overworld › Town › Old Man', undoPlace: { element: npc.id } });
    const put = step((g) => {
      g.media.push(file);
      board(g).categories[0].clues[0].questionSlide.elements.push({ ...newImageEl('m2'), id: 'img' });
    });
    expect(put).toMatchObject({ label: 'Added image “pepe-edited.png”', place: { part: { kind: 'clue', element: 'img' } } });
    const two = step((g) => {
      g.media.push(file, { ...file, id: 'm3', name: 'b.png' });
      board(g).categories[0].clues[0].questionSlide.elements.push({ ...newImageEl('m2'), id: 'a' }, { ...newImageEl('m3'), id: 'b' });
    });
    expect(two).toMatchObject({ label: 'Added 2 images', where: 'Jeopardy! › Category 1 › $200 › Question' });
  });

  it('shows a screen pasted with the stats, items and wheels it uses where the screen is', () => {
    const pasted = step((g) => {
      g.statFields = [newStatField('Gold')];
      g.items = [{ id: 'potion', name: 'Potion', stackable: true }];
      g.wheels.push(newWheel('Loot'));
      screens(g).push(newScreen(3, 0, 'Forest'));
    }, 'Pasted screen “Forest”');
    const forest = screens(pasted.after)[3];
    expect(pasted).toMatchObject({ where: 'Adventure › Overworld', place: { tab: 'world', screen: forest.id }, undoPlace: { tab: 'world' } });
    // (A game with stats already: the new one is an insert into them.)
    const before = structuredClone(pasted.after);
    screens(before).pop();
    const after = structuredClone(before);
    after.statFields!.push(newStatField('HP'));
    screens(after).push(forest);
    expect(describeStep(diff(before, after), before, after, 'Pasted screen “Forest”')).toMatchObject({ place: { tab: 'world', screen: forest.id } });
    // On its own, a stat added still shows on Tokens & stats; so does a token deleted with the buttons that gave it.
    expect(
      describeStep(
        diff(before, after).filter((o) => o.p[0] === 'statFields'),
        before,
        after,
      ).place,
    ).toMatchObject({ tab: 'stats' });
    const giving = structuredClone(before);
    giving.statFields!.push({ ...newStatField('Potion'), id: 'potion' });
    giving.wheels[0].segments[0].actions = [{ id: 'b1', do: 'stat', field: 'potion', op: 'add', amount: 1 }];
    const gone = structuredClone(giving);
    gone.statFields!.pop();
    gone.wheels[0].segments[0].actions![0] = { id: 'b1', do: 'stat', field: '', op: 'add', amount: 1 };
    expect(describeStep(diff(giving, gone), giving, gone)).toMatchObject({ label: 'Deleted token “Potion”', place: { tab: 'stats' } });
  });

  it('a 🎲 Roll dice button’s row is named by its saved dice’s name now (MERGES-3-SPEC §L)', () => {
    const fate = (g: Game) => g.dice.push({ ...newDice('Fate dice'), id: 'fate' });
    const roll = (g: Game) => g.wheels[0].segments[0].actions![0] as Extract<Action, { do: 'dice' }>;
    const linked = (g: Game) => {
      fate(g);
      g.wheels[0].segments[0].actions = [{ id: 'b1', do: 'dice', dice: 'd20' }];
    };
    const before = sample();
    linked(before);
    const typed = structuredClone(before);
    setButtonDice(typed, roll(typed), 'fate dice');
    expect(roll(typed)).toEqual({ id: 'b1', do: 'dice', dice: 'Fate dice', diceId: 'fate' });
    expect(describeStep(diff(before, typed), before, typed).label).toBe('Changed dice of button “Roll Fate dice”');
    const renamed = structuredClone(typed);
    renamed.dice[0].name = 'Chaos dice';
    expect(describeStep(diff(typed, renamed), typed, renamed).label).toBe('Renamed dice “Chaos dice”');
    const gone = structuredClone(renamed);
    gone.wheels[0].segments[0].actions = [];
    expect(describeStep(diff(renamed, gone), renamed, gone).label).toBe('Deleted button “Roll Chaos dice”');
    // (Typed again as standard dice: the link goes.)
    const plain = structuredClone(renamed);
    setButtonDice(plain, roll(plain), '2d6');
    expect(roll(plain)).toEqual({ id: 'b1', do: 'dice', dice: '2d6' });
    expect(describeStep(diff(renamed, plain), renamed, plain).label).toBe('Changed dice of button “Roll 2d6”');
  });

  it('shows buttons pasted on a wheel slice or a token, with the tokens they bring, where they were pasted', () => {
    const before = sample();
    before.statFields = [{ ...newStatField('Sword'), id: 'sword' }];
    const wheel = before.wheels[before.wheels.length - 1];
    const give = { id: 'b1', do: 'stat', field: 'potion', op: 'add', amount: 1 } as const;
    const slice = structuredClone(before);
    slice.statFields!.push({ ...newStatField('Potion'), id: 'potion' });
    slice.wheels[slice.wheels.length - 1].segments[0].actions = [{ ...give }];
    expect(describeStep(diff(before, slice), before, slice, 'Pasted 1 button')).toMatchObject({
      place: { tab: 'tools', wheel: wheel.id },
      undoPlace: { tab: 'tools', wheel: wheel.id },
    });
    const onToken = structuredClone(before);
    onToken.statFields!.push({ ...newStatField('Potion'), id: 'potion' });
    onToken.statFields![0].onUse = [{ ...give }];
    expect(describeStep(diff(before, onToken), before, onToken, 'Pasted 1 button')).toMatchObject({ place: { tab: 'stats', stat: 'sword' } });
  });

  it('says switches turned on and off in words, not field names', () => {
    const el = (g: Game) => screens(g)[1].slide.elements;
    const door = (g: Game) => {
      el(g)[0].name = 'Doorway';
      el(g)[0].role = { class: 'doorway' };
    };
    const lock = (on: boolean) => {
      const before = sample();
      door(before);
      const after = structuredClone(before);
      el(after)[0].role!.locked = on;
      return describeStep(diff(before, after), before, after).label;
    };
    expect(lock(true)).toBe('Locked “Doorway”');
    expect(lock(false)).toBe('Unlocked “Doorway”');
    expect(step((g) => (el(g)[1].secret = true)).label).toBe('Hid “Old Man” in play');
    expect(step((g) => (el(g)[1].role!.statsShown = true)).label).toBe('Showed the stats of “Old Man” to viewers');
    const withBoard = () => {
      const g = sample();
      g.rounds.push(newBoardGameRound('Race'));
      return g;
    };
    const before = withBoard();
    const after = structuredClone(before);
    (after.rounds.at(-1) as BoardGameRound).winPublic = true;
    expect(describeStep(diff(before, after), before, after).label).toBe('Showed how to win on the board of “Race”');
    const space = structuredClone(before);
    (space.rounds.at(-1) as BoardGameRound).spaces[2].secret = true;
    expect(describeStep(diff(before, space), before, space).label).toBe('Hid “Space 3” in play');
    const named = structuredClone(before);
    (named.rounds.at(-1) as BoardGameRound).spaces[2].showName = true;
    expect(describeStep(diff(before, named), before, named).label).toBe('Showed the name of “Space 3”');
    expect(describeStep(diff(named, before), named, before).label).toBe('Hid the name of “Space 3”');
    // A board game's Start and links, as ✎ Edit board in play names them.
    const race = (g: typeof before) => g.rounds.at(-1) as BoardGameRound;
    const started = structuredClone(before);
    race(started).start = race(started).spaces[4].id;
    expect(describeStep(diff(before, started), before, started).label).toBe('Made “Space 5” Start');
    const forked = structuredClone(before);
    race(forked).spaces[2].next.push(race(forked).spaces[6].id);
    expect(describeStep(diff(before, forked), before, forked).label).toBe('Connected Space 3 → Space 7');
    expect(describeStep(diff(forked, before), forked, before).label).toBe('Disconnected Space 3 → Space 7');
    expect(step((g) => (board(g).dailyDoubleCount = 2)).label).toBe('Set round “Jeopardy!” to 2 Daily Doubles');
    expect(step((g) => (board(g).partnerCount = 3)).label).toBe('Set round “Jeopardy!” to 3 partner clues');
    // A Final's settings, as its editor names them.
    // (Who at 0 or less plays it is in ⚖ This round's rules, which names its own steps; a change it didn't name:)
    const sits = structuredClone(sample());
    final(sits).nonPositive = 'sit';
    const plays = structuredClone(sits);
    final(plays).nonPositive = 'play';
    expect(describeStep(diff(sits, plays), sits, plays).label).toBe('Changed who at 0 or less plays of round “Final Jeopardy!”');
    expect(step((g) => (final(g).timerSeconds = 45)).label).toBe('Set the think time of round “Final Jeopardy!” to 45 s');
    const counted = structuredClone(sample());
    board(counted).partnerCount = 3;
    const uncounted = structuredClone(counted);
    delete board(uncounted).partnerCount;
    expect(describeStep(diff(counted, uncounted), counted, uncounted).label).toBe('Set round “Jeopardy!” to no partner clues placed at random');
    expect(step((g) => (screens(g)[1].exits = { n: { kind: 'blocked' } })).label).toBe('Changed ways out of screen “Town”');
  });

  it('lets an editor name the step, keeping the places from the ops', () => {
    const r = step((g) => screens(g).splice(2, 1), 'Deleted screen “Cave” (and its exits)');
    expect(r.label).toBe('Deleted screen “Cave” (and its exits)');
    expect(r.undoPlace).toMatchObject({ screen: screens(r.before)[2].id });
  });
});

describe('placeAt', () => {
  it('goes as far as the game has the path', () => {
    const g = sample();
    const at = placeAt(g, ['rounds', g.rounds[0].id, 'categories', 'nope', 'clues']);
    expect(at).toMatchObject({ noun: 'round', crumbs: ['Jeopardy!'], place: { tab: 'round', round: g.rounds[0].id } });
    expect(placeAt(g, ['players'])).toMatchObject({ place: { tab: 'play', part: 'players' }, crumbs: ['Play', 'Players'] });
    expect(placeAt(g, ['audio', 'buzz'])).toMatchObject({ place: { tab: 'sounds' }, crumbs: ['Sounds'] });
  });

  it('names a tab an editor shows its step on as placeAt does (none for a round)', () => {
    const g = sample();
    for (const path of [
      ['title'],
      ['audio'],
      ['theme'],
      ['wheels'],
      ['cards'],
      ['statFields'],
      ['media'],
      ['tiebreaker'],
      ['players'],
      ['settings', 'stream'],
    ]) {
      const at = placeAt(g, path);
      expect(placeWhere(at.place!)).toBe(at.crumbs.join(' › '));
    }
    expect(placeWhere({ tab: 'theme' })).toBe('Theme');
    expect(placeWhere({ tab: 'round', round: g.rounds[0].id })).toBeNull();
  });
});

describe('🖼️ Media’s “used 3× ▾”', () => {
  it('names each place a file is used in the History’s words, once each, with where it goes', () => {
    const g = sample();
    const b = board(g);
    const [cat, clue] = [b.categories[0], b.categories[0].clues[0]];
    // (Named after its file: the file isn't named again. Named itself: it is.)
    const pic = newImageEl('m1');
    const logo = newImageEl('m1');
    logo.name = 'Logo';
    clue.questionSlide.elements.push(pic, newImageEl('m1'));
    clue.answerSlide.elements.push(logo);
    clue.answerSlide.background.image = 'm1';
    cat.image = 'm1';
    b.categories[1].clues[0].tileFace = { image: 'm1' };
    g.theme.boardImage = 'm1';
    g.audio = { roundIntro: 'm1' };
    const list = filePlaces(g, 'm1');
    const where = list.map((u) => u.where);
    const tile = 'Jeopardy! › Category 1 › $200';
    expect(where).toEqual(
      expect.arrayContaining([
        `${tile} › Question`,
        `${tile} › Answer › Logo`,
        `${tile} › Answer › background`,
        'Jeopardy! › Category 1 › category picture',
        'Jeopardy! › Category 2 › $200 › tile picture',
        'Theme › background picture',
        'Sounds › Round intro',
        'Adventure › Overworld › Town › Old Man',
      ]),
    );
    // Two items in one place are one line; the tile's face says so.
    expect(where.filter((w) => w === `${tile} › Question`)).toHaveLength(1);
    expect(where.some((w) => w.endsWith('› tile picture'))).toBe(true);
    // Each goes to its place: the item on its slide, the sound's row, the theme's picture.
    expect(list.find((u) => u.where === `${tile} › Question`)?.place).toEqual({
      tab: 'round',
      round: b.id,
      part: { kind: 'clue', category: cat.id, clue: clue.id, side: 'q', element: pic.id },
    });
    expect(list.find((u) => u.where === 'Sounds › Round intro')?.place).toEqual({ tab: 'sounds', cue: 'roundIntro' });
    expect(list.find((u) => u.where === 'Theme › background picture')?.place).toEqual({ tab: 'theme', field: 'boardImage' });
    // (Not the library's own entry.)
    expect(where.some((w) => w.startsWith('Media'))).toBe(false);
  });

  it('on a die face’s or a total’s button: on one of its slides as a wheel slice’s is; “a button” for its own file, “a face” for the face’s', () => {
    const pictures = (id: string): Action[] => {
      const cover = newImageEl('m1');
      cover.name = 'Cover';
      const slide = (...elements: SlideElement[]) => ({ background: {}, elements });
      return [
        { id: `${id}_q`, do: 'question', question: slide(cover), answer: slide(newImageEl('m1')) },
        { id: `${id}_p`, do: 'popup', slide: slide(newImageEl('m1')) },
      ];
    };
    const sound = (id: string): Action => ({ id, do: 'sound', media: 'm1' });
    const g = sample();
    g.rounds = [];
    g.worlds = [];
    const [dares, sums] = [newDice('Dares', 1), newDice('Sums', 2)];
    dares.dice[0].customFaces = [{ label: 'Sip' }, { label: 'Quiz', media: 'm1', actions: [...pictures('face'), sound('face_s')] }];
    sums.totalOutcomes = [{ id: 't1', min: 2, max: 4, outcome: { label: 'Quiz', media: 'm1', actions: [...pictures('total'), sound('total_s')] } }];
    g.dice = [dares, sums];
    const wheel = newWheel('Wheely');
    wheel.segments[0].actions = pictures('slice');
    g.wheels = [wheel];
    const under = (name: string) =>
      filePlaces(g, 'm1')
        .filter((u) => u.where.includes(name))
        .map((u) => u.where.replace(`Wheels, dice & deals › ${name} › `, ''));
    const slides = ['question › Cover', 'question', 'pop-up'];
    expect(under('Wheely')).toEqual(slides);
    expect(under('Dares')).toEqual(['a face', ...slides, 'a button']);
    expect(under('Sums')).toEqual(['a total', ...slides, 'a button']);
  });
});

describe('🤝 partner clues in the history', () => {
  /** The sample game with its first tile a partner clue (Describe it, one card). */
  function partnerStep(edit: (g: Game) => void) {
    return step((g) => {
      const clue = board(g).categories[0].clues[0];
      clue.type = 'partner';
      clue.partner = gameRules('describe');
      clue.cards = [{ id: 'card-1', background: {}, elements: [newTextEl('')], to: 'giver' }];
      edit(g);
    });
  }
  const withCard = (edit: (g: Game) => void) => {
    const before = sample();
    const clue = board(before).categories[0].clues[0];
    clue.type = 'partner';
    clue.partner = gameRules('describe');
    clue.cards = [
      { id: 'card-1', background: {}, elements: [newTextEl('')], to: 'giver' },
      { id: 'card-2', background: {}, elements: [newTextEl('')], to: 'guesser' },
    ];
    const after = structuredClone(before);
    edit(after);
    return { ...describeStep(diff(before, after), before, after), before, after };
  };
  const cardOf = (g: Game, n: number) => board(g).categories[0].clues[0].cards![n];

  it('names a tile made a partner clue', () => {
    const cat = board(sample()).categories[0].title;
    expect(partnerStep(() => {}).label).toBe(`Made ${cat} $200 a partner clue`);
  });

  it('calls a card’s words its card’s, with where they are and its tab to go to', () => {
    const r = withCard((g) => ((cardOf(g, 1).elements[0] as TextEl).text = 'Shrek'));
    const cat = board(r.after).categories[0];
    expect(r).toMatchObject({ label: 'Edited card 2 “Shrek”', where: `Jeopardy! › ${cat.title} › $200 › Card 2` });
    expect(r.place).toEqual({
      tab: 'round',
      round: r.after.rounds[0].id,
      part: { kind: 'clue', category: cat.id, clue: cat.clues[0].id, side: 'card', slide: 'card-2', element: cardOf(r.after, 1).elements[0].id },
    });
    // A card's background is a slide's.
    expect(withCard((g) => (cardOf(g, 0).background.color = '#ff0000')).label).toBe('Slide background color #ff0000');
    // Where a card's item is (a restyle starts there).
    const g = r.after;
    expect(itemPlace(g, cardOf(g, 0).elements[0].id)).toMatchObject({ part: { side: 'card', slide: 'card-1' } });
  });

  it('a card named: its name typed is a rename, and where its words are says its name (they’re still card 2’s)', () => {
    const cat = board(sample()).categories[0];
    // (Where it is doesn't say again what the label names: the tile.)
    const renamed = withCard((g) => (cardOf(g, 1).name = 'Clue tip'));
    expect(renamed).toMatchObject({ label: 'Renamed card “Clue tip”', where: `Jeopardy! › ${cat.title} › $200` });
    expect(renamed.place).toMatchObject({ part: { side: 'card', slide: 'card-2' } });
    const named = renamed.after;
    const typed = structuredClone(named);
    (cardOf(typed, 1).elements[0] as TextEl).text = 'Shrek';
    expect(describeStep(diff(named, typed), named, typed)).toMatchObject({
      label: 'Edited card 2 “Shrek”',
      where: `Jeopardy! › ${cat.title} › $200 › Clue tip`,
    });
    // Its name cleared: "Card 2" again.
    const unnamed = structuredClone(typed);
    delete cardOf(unnamed, 1).name;
    expect(describeStep(diff(typed, unnamed), typed, unnamed)).toMatchObject({ label: 'Renamed card', where: `Jeopardy! › ${cat.title} › $200 › Card 2` });
  });

  it('names the points typed in a partner clue’s boxes, and its part words', () => {
    const cat = board(sample()).categories[0].title;
    // (Typing a share makes the Points Custom too: still one change, to the points.)
    const pts = withCard((g) => {
      const p = board(g).categories[0].clues[0].partner!;
      p.missed.guesser = -75;
      p.points = 'custom';
    });
    expect(pts.label).toBe(`Changed the points of ${cat} $200`);
    expect(withCard((g) => (board(g).categories[0].clues[0].partner!.words = { giver: 'Spy' })).label).toBe(`Changed the part words of ${cat} $200`);
    expect(withCard((g) => (board(g).categories[0].clues[0].partner!.giver = 'picker')).label).toBe(`Changed the partner rules of ${cat} $200`);
  });
});

describe('a Final’s 🤫 cards in the history', () => {
  /** A step on the sample game whose Final has two cards (the first “Leader hint”, the second unnamed). */
  const withFinalCards = (edit: (g: Game) => void) => {
    const before = sample();
    final(before).cards = [
      { id: 'fc-1', name: 'Leader hint', background: {}, elements: [newTextEl('')], to: 'playing' },
      { id: 'fc-2', background: {}, elements: [newTextEl('')], to: 'nobody' },
    ];
    const after = structuredClone(before);
    edit(after);
    return { ...describeStep(diff(before, after), before, after), before, after };
  };
  const cardOf = (g: Game, n: number) => final(g).cards![n];

  it('calls a card’s words its card’s (by its place), where they are by its name, and its tab to go to', () => {
    const r = withFinalCards((g) => ((cardOf(g, 0).elements[0] as TextEl).text = 'Hi'));
    expect(r).toMatchObject({ label: 'Edited card 1 “Hi”', where: 'Final Jeopardy! › Leader hint' });
    expect(r.place).toEqual({
      tab: 'round',
      round: final(r.after).id,
      part: { kind: 'final', side: 'card', slide: 'fc-1', element: cardOf(r.after, 0).elements[0].id },
    });
    expect(withFinalCards((g) => ((cardOf(g, 1).elements[0] as TextEl).text = 'Psst')).where).toBe('Final Jeopardy! › Card 2');
    // A card's background is a slide's.
    expect(withFinalCards((g) => (cardOf(g, 1).background.color = '#ff0000')).label).toBe('Slide background color #ff0000');
  });

  it('a name typed is a rename, going to its card', () => {
    const r = withFinalCards((g) => (cardOf(g, 1).name = 'Side bet'));
    expect(r.label).toBe('Renamed card “Side bet”');
    expect(r.place).toMatchObject({ part: { kind: 'final', side: 'card', slide: 'fc-2' } });
  });

  it('finds where a card’s item is (a restyle starts there)', () => {
    const { after } = withFinalCards((g) => (cardOf(g, 1).name = 'Side bet'));
    expect(itemPlace(after, cardOf(after, 1).elements[0].id)).toEqual({
      tab: 'round',
      round: final(after).id,
      part: { kind: 'final', side: 'card', slide: 'fc-2', element: cardOf(after, 1).elements[0].id },
    });
  });
});

describe('the editor’s 🤫 Cards in the history', () => {
  /** A step on the sample game with two 🤫 Cards (the first “Tip A”, the second left blank). */
  const withCards = (edit: (g: Game) => void) => {
    const before = sample();
    before.cards = [
      { id: 'sc1', name: 'Tip A', background: {}, elements: [newTextEl('')] },
      { id: 'sc2', name: '', background: {}, elements: [newTextEl('')] },
    ];
    const after = structuredClone(before);
    edit(after);
    return { ...describeStep(diff(before, after), before, after), before, after };
  };

  it('names a card renamed and its words typed, on its tab', () => {
    const named = withCards((g) => (g.cards![0].name = 'Tip B'));
    // (Where it happened doesn't say the name again.)
    expect(named).toMatchObject({ label: 'Renamed card “Tip B”', icon: '🤫', where: 'Cards', place: { tab: 'cards', card: 'sc1' } });
    const words = withCards((g) => ((g.cards![0].elements[0] as TextEl).text = 'Bring a spoon'));
    // (Its icon is the text box's, as a question's is.)
    expect(words).toMatchObject({ label: 'Edited card “Bring a spoon”', icon: '🅣', where: 'Cards › Tip A' });
    expect(words.place).toEqual({ tab: 'cards', card: 'sc1', element: words.after.cards![0].elements[0].id });
    // One left blank is named by its place in the list.
    expect(withCards((g) => ((g.cards![1].elements[0] as TextEl).text = 'Hi')).where).toBe('Cards › Untitled card 2');
  });

  it('names a picture added to one and its background, going to the card', () => {
    const pic = withCards((g) => g.cards![0].elements.push(newImageEl('m1')));
    expect(pic).toMatchObject({ label: 'Added image “a.png”', where: 'Cards › Tip A' });
    expect(pic.place).toEqual({ tab: 'cards', card: 'sc1', element: pic.after.cards![0].elements[1].id });
    expect(pic.undoPlace).toEqual({ tab: 'cards', card: 'sc1' });
    expect(withCards((g) => (g.cards![0].background.color = '#ff0000'))).toMatchObject({ label: 'Slide background color #ff0000', where: 'Cards › Tip A' });
  });

  it('names a card added (the game’s first too) or deleted, by its name or its place', () => {
    const first = step((g) => (g.cards = [{ ...newSavedCard('Private card 1'), id: 'sc9' }]));
    expect(first).toMatchObject({ label: 'Added card “Private card 1”', icon: '🤫', place: { tab: 'cards', card: 'sc9' }, undoPlace: { tab: 'cards' } });
    const gone = withCards((g) => g.cards!.splice(1, 1));
    expect(gone).toMatchObject({ label: 'Deleted card “Untitled card 2”', place: { tab: 'cards' }, undoPlace: { tab: 'cards', card: 'sc2' } });
    expect(withCards((g) => g.cards!.reverse()).label).toBe('Moved card “Tip A”');
    expect(placeWhere({ tab: 'cards', card: 'sc1' })).toBe('Cards');
  });
});

describe('Forge Phase 1: the Tokens & stats rows’ steps', () => {
  /** A step on a game with token HP and stat Class. */
  function statStep(edit: (g: Game) => void) {
    const before = sample();
    before.statFields = [
      { ...newStatField('HP'), id: 'hp' },
      { ...newStatField('Class', 'text'), id: 'cls' },
    ];
    const after = structuredClone(before);
    edit(after);
    return describeStep(diff(before, after), before, after);
  }

  it('says what each tick and choice did, on the token or the stat', () => {
    expect(statStep((g) => (g.statFields![0].onPlates = true))).toMatchObject({
      label: 'Put token “HP” on the plates',
      icon: '💠',
      place: { tab: 'stats', stat: 'hp' },
    });
    expect(statStep((g) => (g.statFields![0].neverDown = true)).label).toBe('Token “HP” never goes down from play');
    expect(statStep((g) => (g.statFields![0].unique = true)).label).toBe('Made token “HP” one of a kind');
    expect(statStep((g) => (g.statFields![0].owner = 'game')).label).toBe('Changed whose it is of token “HP”');
    expect(statStep((g) => (g.statFields![0].audience = 'holder')).label).toBe('Changed who sees it of token “HP”');
    expect(statStep((g) => (g.statFields![0].spendCost = 0)).label).toBe('Changed cost to spend one of token “HP”');
    expect(statStep((g) => (g.statFields![1].audience = 'hidden'))).toMatchObject({ label: 'Changed who sees it of stat “Class”', icon: '📊' });
  });

  it('“The plates show” is a Tokens & stats step, not a rule (a round’s own is one of its rules)', () => {
    const before = sample();
    before.settings.plates = 'none';
    const after = structuredClone(before);
    delete after.settings.plates;
    expect(describeStep(diff(before, after), before, after)).toMatchObject({
      label: 'The plates show: the tokens on them',
      where: 'Tokens & stats',
      place: { tab: 'stats' },
    });
    expect(statStep((g) => (g.settings.plates = 'none')).label).toBe('The plates show: nothing but the score');
  });
});

describe('Forge Phase 1: ⚖ Game rules’ placement points', () => {
  it('says the table, or the default once it’s cleared, whatever changed in it', () => {
    expect(step((g) => (g.settings.placement = [5, 3, 2, 1, 0]))).toMatchObject({
      label: 'Rule: Placement points = 5, 3, 2, 1, 0',
      where: 'Play › Rules',
      place: { tab: 'play', part: 'rules' },
    });
    const set = sample();
    set.settings.placement = [5, 3, 2, 1, 0];
    const changed = structuredClone(set);
    changed.settings.placement = [10, 3, 2, 1, 0, 0];
    expect(describeStep(diff(set, changed), set, changed).label).toBe('Rule: Placement points = 10, 3, 2, 1, 0, 0');
    const cleared = structuredClone(set);
    delete cleared.settings.placement;
    expect(describeStep(diff(set, cleared), set, cleared).label).toBe('Rule: Placement points = 1 for last, +1 each place up');
  });
});

describe('Forge Phase 1: a slide thing’s secret is not an item’s', () => {
  it('a shape (an “item” on a slide) made secret reads as hidden in play, not “host only”', () => {
    const before = sample();
    const shape = newShapeEl('rect');
    board(before).categories[0].clues[0].questionSlide.elements.push(shape);
    const after = structuredClone(before);
    board(after).categories[0].clues[0].questionSlide.elements.at(-1)!.secret = true;
    const label = describeStep(diff(before, after), before, after).label;
    expect(label).toMatch(/^Hid .* in play$/);
    expect(label).not.toContain('host only');
  });
});

describe('a question button’s ✎ Question… dialog', () => {
  it('names a change to its more slides, its cards and its choices as the question’s', () => {
    const before = sample();
    const npc = screens(before)[1].slide.elements[1];
    npc.role!.actions = [
      {
        id: 'q1',
        do: 'question',
        question: textSlide('Riddle?'),
        answer: textSlide('Egg'),
        extraSlides: [{ id: 'x1', ...textSlide('More') }],
        cards: [{ id: 'k1', to: 'picker', name: 'Hint', ...textSlide('Shh') }],
        choices: [
          { id: 'c1', text: 'Egg' },
          { id: 'c2', text: 'Ham' },
        ],
      },
    ];
    const edit = (f: (q: Extract<Action, { do: 'question' }>) => void) => {
      const after = structuredClone(before);
      f(screens(after)[1].slide.elements[1].role!.actions![0] as Extract<Action, { do: 'question' }>);
      return describeStep(diff(before, after), before, after);
    };
    expect(edit((q) => ((q.extraSlides![0].elements[0] as TextEl).text = 'Even more')).where).toContain('question › Question 2');
    expect(edit((q) => ((q.cards![0].elements[0] as TextEl).text = 'Shhh')).where).toContain('question › Hint');
    expect(edit((q) => (q.choices![1].text = 'Bacon')).label).toContain('choice B');
    expect(edit((q) => (q.hostNotes = 'Be kind')).where).toContain('question');
    // Where it leads: the object's screen, with the tab of the window the change is on (none for what no tab has).
    const ask = (f: (q: Extract<Action, { do: 'question' }>) => void) => edit(f).place?.ask;
    expect(edit((q) => ((q.answer.elements[0] as TextEl).text = 'An egg')).place).toMatchObject({ tab: 'world', ask: { action: 'q1', side: 'a' } });
    expect(ask((q) => ((q.question.elements[0] as TextEl).text = 'What am I?'))).toEqual({ action: 'q1', side: 'q', slide: undefined });
    expect(ask((q) => ((q.extraSlides![0].elements[0] as TextEl).text = 'Even more'))).toEqual({ action: 'q1', side: 'q', slide: 'x1' });
    expect(ask((q) => (q.cards![0].name = 'Clue'))).toEqual({ action: 'q1', side: 'card', slide: 'k1' });
    expect(ask((q) => (q.hostNotes = 'Be kind'))).toBeUndefined();
  });

  it('a step made in it stays on the page the button is on: its space, its object’s screen, its token, its wheel', () => {
    const g = sample();
    const q = (id: string): Action => ({ id, do: 'question', question: textSlide('?'), answer: textSlide('!') });
    const race = newBoardGameRound('Race');
    Object.assign(race.spaces[0], { id: 's1', onLand: [q('onSpace')] });
    g.rounds.push(race);
    screens(g)[1].slide.elements[1].role!.actions = [q('onObject')];
    g.statFields = [{ ...newStatField('Potion'), id: 'potion', onUse: [q('onToken')] }];
    g.wheels[0].segments[0].actions = [q('onSlice')];
    expect(buttonPlace(g, 'onSpace')).toMatchObject({ tab: 'round', round: race.id, part: { kind: 'space', space: 's1' } });
    expect(buttonPlace(g, 'onObject')).toMatchObject({ tab: 'world', screen: screens(g)[1].id });
    expect(buttonPlace(g, 'onToken')).toMatchObject({ tab: 'stats' });
    expect(buttonPlace(g, 'onSlice')).toMatchObject({ tab: 'tools' });
    expect(buttonPlace(g, 'gone')).toBeNull();
    // (An undo of one leads where its words say: the page's.)
    const place = { ...buttonPlace(g, 'onSpace')!, ask: { action: 'onSpace', side: 'a' as const } };
    expect(placeWhere(place)).toBe(placeWhere(buttonPlace(g, 'onSpace')!));
  });

  it('on a die face or a total of the dice: the dice, with the tab of the window a change is on', () => {
    const before = sample();
    const q = (id: string): Extract<Action, { do: 'question' }> => ({
      id,
      do: 'question',
      question: textSlide('?'),
      answer: textSlide('!'),
      extraSlides: [{ id: `${id}_x`, ...textSlide('More') }],
    });
    const dice = newDice('Dares', 2);
    dice.dice[0].customFaces = [{ label: 'Sip' }, { label: 'Quiz', actions: [q('onFace')] }];
    dice.totalOutcomes = [{ id: 't1', min: 2, max: 4, outcome: { label: 'Quiz', actions: [q('onTotal')] } }];
    before.dice = [dice];
    const at = { tab: 'tools', dice: dice.id };
    expect(buttonPlace(before, 'onFace')).toEqual(at);
    expect(buttonPlace(before, 'onTotal')).toEqual(at);
    const face = (g: Game) => g.dice[0].dice[0].customFaces![1].actions![0] as ReturnType<typeof q>;
    const total = (g: Game) => g.dice[0].totalOutcomes![0].outcome.actions![0] as ReturnType<typeof q>;
    for (const [button, id] of [
      [face, 'onFace'],
      [total, 'onTotal'],
    ] as const) {
      const place = (f: (b: ReturnType<typeof q>) => void) => {
        const after = structuredClone(before);
        f(button(after));
        return describeStep(diff(before, after), before, after).undoPlace;
      };
      expect(place((b) => ((b.answer.elements[0] as TextEl).text = 'An egg'))).toEqual({ ...at, ask: { action: id, side: 'a', slide: undefined } });
      expect(place((b) => ((b.extraSlides![0].elements[0] as TextEl).text = 'Even more'))).toEqual({ ...at, ask: { action: id, side: 'q', slide: `${id}_x` } });
    }
    // (The face's own words, or a path that's gone: the dice alone.)
    const renamed = structuredClone(before);
    renamed.dice[0].dice[0].customFaces![1].label = 'Riddle';
    expect(describeStep(diff(before, renamed), before, renamed).place).toEqual(at);
    expect(placeAt(before, ['dice', dice.id, 'dice', 'gone', 'customFaces', 9, 'actions', 'onFace']).place).toEqual(at);
  });
});

describe('a board game zone’s buttons in the history (MERGES-3-SPEC §Z.5)', () => {
  it('names a zone’s button as a space’s is named, and its Undo goes to the zone', () => {
    const before = sample();
    const race = newBoardGameRound('Race');
    race.zones.push({ id: 'z1', name: 'Shadow Realm', slide: { background: {}, elements: [] } });
    before.rounds.push(race);
    const zone = (g: Game) => (g.rounds.at(-1) as BoardGameRound).zones[0];
    const added = structuredClone(before);
    zone(added).actions = [{ id: 'b1', do: 'note', text: 'Roll a 6 to escape' }];
    const r = describeStep(diff(before, added), before, added);
    expect(r.label).toBe('Added button “📝 Roll a 6 to escape”');
    expect(r.undoPlace).toMatchObject({ tab: 'round', round: race.id, part: { kind: 'zone', zone: 'z1' } });
    // (Its words changed: the button, named.)
    const typed = structuredClone(added);
    (zone(typed).actions![0] as Extract<Action, { do: 'note' }>).text = 'Roll a 5 or 6';
    expect(describeStep(diff(added, typed), added, typed).undoPlace).toMatchObject({ part: { kind: 'zone', zone: 'z1' } });
  });

  it('a step on the zone list itself (added, moved, deleted) shows the list, its row flashing: not the zone’s panel', () => {
    const before = sample();
    const race = newBoardGameRound('Race');
    const zoneOf = (id: string, name: string) => ({ id, name, slide: { background: {}, elements: [] } });
    race.zones.push(zoneOf('z1', 'Shadow Realm'), zoneOf('z2', 'Jail'));
    before.rounds.push(race);
    const zones = (g: Game) => (g.rounds.at(-1) as BoardGameRound).zones;
    const inList = (r: ReturnType<typeof describeStep>) =>
      [r.place, r.undoPlace].map((p) => (p?.tab === 'round' && p.part?.kind === 'zone' ? !!p.part.inList : 'not the zone'));
    const moved = structuredClone(before);
    zones(moved).reverse();
    expect(describeStep(diff(before, moved), before, moved).undoPlace).toMatchObject({ part: { kind: 'zone', inList: true } });
    expect(inList(describeStep(diff(before, moved), before, moved))).toEqual([true, true]);
    const added = structuredClone(before);
    zones(added).push(zoneOf('z3', 'Moon'));
    expect(describeStep(diff(before, added), before, added).place).toMatchObject({ part: { kind: 'zone', zone: 'z3', inList: true } });
    const deleted = structuredClone(before);
    zones(deleted).splice(0, 1);
    expect(describeStep(diff(before, deleted), before, deleted).undoPlace).toMatchObject({ part: { kind: 'zone', zone: 'z1', inList: true } });
    // (A change inside a zone, its name or its buttons, opens its panel.)
    const renamed = structuredClone(before);
    zones(renamed)[0].name = 'Shadow Zone';
    expect(inList(describeStep(diff(before, renamed), before, renamed))).toEqual([false, false]);
    const button = structuredClone(before);
    zones(button)[0].actions = [{ id: 'b1', do: 'note', text: 'Roll a 6' }];
    expect(inList(describeStep(diff(before, button), before, button))).toEqual([false, false]);
  });
});
