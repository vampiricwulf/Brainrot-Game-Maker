// Walk every slide in a game (for media usage counts, validation and bulk edits).
import { uploadedFamily } from './fonts';
import { boardActions, placeButtons } from './boardlists';
import {
  boardRounds,
  cardSlides,
  categoryLabel,
  clueCardWords,
  isBoard,
  isBoardGame,
  isFinal,
  playsNoAnswer,
  questionSlides,
  resultLists,
  roundName,
  savedCardName,
  type Action,
  type Clue,
  type EmbedEl,
  type Game,
  type Id,
  type Outcome,
  type Screen,
  type Slide,
  type SlideElement,
} from './model';

/**
 * A Buttons list and its 🎲 Roll dice buttons' results' lists after it (HOST-UX-SPEC 3.4), for a walk that reads every
 * button in it. (A board round's placeButtons have theirs already.)
 */
const withResults = (l: Action[] | undefined): Action[] => [...(l ?? []), ...resultLists(l).flat()];

export interface SlideRef {
  slide: Slide;
  where: string;
}

type Path = (string | number)[];

/**
 * The paths to the places in `game` where `uses(key, value)` holds, as the history writes paths (a list of things with
 * ids by the id): every one, or the first (`first`). Never the library itself; the sounds only with `sounds`.
 */
function pathsWhere(game: Game, uses: (k: string, v: unknown) => boolean, { sounds = false, first = false } = {}): Path[] {
  const out: Path[] = [];
  /** True: the first is found, stop. */
  const walk = (node: unknown, path: Path): boolean => {
    if (Array.isArray(node)) {
      const items = node as { id?: unknown }[];
      const ids = items.every((x) => typeof x?.id === 'string') && new Set(items.map((x) => x.id)).size === items.length;
      for (const [i, x] of items.entries()) if (walk(x, [...path, ids ? (x.id as string) : i])) return true;
    } else if (node && typeof node === 'object')
      for (const [k, v] of Object.entries(node)) {
        if (!path.length && (k === 'media' || (k === 'audio' && !sounds))) continue;
        if (k !== 'id' && uses(k, v)) {
          out.push([...path, k]);
          if (first) return true;
        } else if (typeof v === 'object' && walk(v, [...path, k])) return true;
      }
    return false;
  };
  walk(game, []);
  return out;
}

/**
 * The path to the first place in the game that uses file `id` (a slide's item or background, a tile's face…), as the
 * history writes paths (a list of things with ids by the id), for historylabel's placeAt. Null: none. (Not the sounds:
 * 🔊 Sounds says those.)
 */
export function mediaPath(game: Game, id: string): Path | null {
  return pathsWhere(game, (_k, v) => v === id, { first: true })[0] ?? null;
}

/**
 * The path to the button `id`, in whichever list has it (a space's, a zone's, an object's, a token's Spend, a wheel
 * slice's…), for historylabel's placeAt. Null: none.
 */
export function buttonPath(game: Game, id: string): Path | null {
  const list = pathsWhere(game, (_k, v) => Array.isArray(v) && v.some((a) => a?.id === id && typeof a.do === 'string'), { first: true })[0];
  return list ? [...list, id] : null;
}

/**
 * Every place in the game that uses file `id`, as mediaPath's paths, for 🖼️ Media's "used 3× ▾": slides' items and
 * backgrounds, tiles' and categories' pictures, 🔊 Sounds, the theme, wheels, dice, RPG avatars, icons and music… A
 * font's are the texts in it (slides', pictures' captions, the theme's).
 */
export function mediaPaths(game: Game, id: string): Path[] {
  const font = game.media.find((m) => m.id === id)?.kind === 'font' ? uploadedFamily(id) : null;
  return pathsWhere(game, font ? (_k, v) => typeof v === 'string' && v.includes(font) : (_k, v) => v === id, { sounds: true });
}

/** A tile's answer slide in a place's words: one with no answer step keeps it, shown nowhere, for when its Type changes. */
const answerWords = (clue: Clue): string => (playsNoAnswer(clue) ? '(answer slide, kept)' : '(answer)');

/** `empty`: empty tiles' slides too (kept for when the tile is used again: their files are still in use). */
export function allSlides(game: Game, { empty = false } = {}): SlideRef[] {
  const out: SlideRef[] = [];
  game.rounds.forEach((r, ri) => {
    if (isBoard(r))
      for (const c of r.categories)
        c.clues.forEach((cl, i) => {
          if (cl.empty && !empty) return;
          const where = `${roundName(r, ri)} · ${categoryLabel(c)} #${i + 1}${cl.empty ? ' (empty tile)' : ''}`;
          out.push({ slide: cl.questionSlide, where: `${where} (question)` });
          cl.extraSlides?.forEach((slide, j) => out.push({ slide, where: `${where} (question slide ${j + 2})` }));
          out.push({ slide: cl.answerSlide, where: `${where} ${answerWords(cl)}` });
          // A tile's 🤫 cards. (Without them, 🖼️ Media's Remove unused would delete the cards' pictures.)
          cardSlides(cl).forEach((slide, j) => out.push({ slide, where: `${where} (${clueCardWords(slide, j)})` }));
        });
    else if (isFinal(r)) {
      out.push({ slide: r.questionSlide, where: `${roundName(r, ri)} (question)` });
      r.extraSlides?.forEach((slide, j) => out.push({ slide, where: `${roundName(r, ri)} (question slide ${j + 2})` }));
      out.push({ slide: r.answerSlide, where: `${roundName(r, ri)} (answer)` });
      // Its 🤫 cards. (Without them, 🖼️ Media's Delete unused would delete the cards' pictures.)
      cardSlides(r).forEach((slide, j) => out.push({ slide, where: `${roundName(r, ri)} (${clueCardWords(slide, j)})` }));
    } else if (r.mode === 'slides') questionSlides(r).forEach((slide, j) => out.push({ slide, where: `${roundName(r, ri)} (slide ${j + 1})` }));
  });
  // RPG worlds: every screen, and the slides objects' buttons show (💬 Talk's dialogue, pop-ups, questions).
  for (const w of game.worlds ?? [])
    for (const m of w.maps)
      for (const sc of m.screens) {
        for (const look of [{ name: '', slide: sc.slide }, ...(sc.variants ?? [])]) {
          const where = `${w.name} · ${m.name} · ${sc.name}${look.name ? ` (${look.name})` : ''}`;
          out.push({ slide: look.slide, where });
          for (const el of look.slide.elements) {
            // (A 💬 Talk's slide is its dialogue.)
            const talks = new Set((el.role?.actions ?? []).flatMap((a) => (a.do === 'popup' && a.talk ? [a.slide] : [])));
            for (const s of actionSlides(withResults(el.role?.actions)))
              out.push({ slide: s, where: `${where} · ${el.name || 'object'}${talks.has(s) ? ' (dialogue)' : ''}` });
          }
        }
      }
  game.rounds.forEach((r, ri) => {
    if (!isBoardGame(r)) return;
    const name = roundName(r, ri);
    out.push({ slide: r.slide, where: `${name} (board)` });
    for (const z of r.zones) out.push({ slide: z.slide, where: `${name} · ${z.name}` });
    // (Each space's buttons, then each zone's.)
    for (const p of placeButtons(r)) for (const s of actionSlides(p.actions)) out.push({ slide: s, where: `${name} · ${p.name}` });
  });
  for (const { name, outcome: o } of allOutcomes(game))
    for (const s of actionSlides(withResults(o.actions))) out.push({ slide: s, where: `${name}: ${o.label}` });
  for (const it of game.items ?? []) for (const s of actionSlides(withResults(it.onUse))) out.push({ slide: s, where: `Item: ${it.name}` });
  for (const f of game.statFields ?? []) for (const s of actionSlides(withResults(f.onUse))) out.push({ slide: s, where: `Token: ${f.name}` });
  // 🎭 Deals: each part's card. (Without them, 🖼️ Media's Remove unused would delete the cards' pictures.)
  for (const d of game.deals ?? []) d.parts.forEach((p, i) => out.push({ slide: p.card, where: `Deal: ${d.name} (${p.name.trim() || `part ${i + 1}`})` }));
  // 🤫 Cards. (Without them, 🖼️ Media's Delete unused would delete the cards' pictures.)
  (game.cards ?? []).forEach((c, i) => out.push({ slide: c, where: `Card: ${savedCardName(c, i)}` }));
  if (game.tiebreaker) {
    const qs = questionSlides(game.tiebreaker);
    qs.forEach((slide, i) => out.push({ slide, where: qs.length > 1 ? `Tiebreaker (question ${i + 1})` : 'Tiebreaker (question)' }));
    out.push({ slide: game.tiebreaker.answerSlide, where: 'Tiebreaker (answer)' });
    // Its 🤫 cards. (Without them, 🖼️ Media's Delete unused would delete the cards' pictures.)
    cardSlides(game.tiebreaker).forEach((slide, j) => out.push({ slide, where: `Tiebreaker (${clueCardWords(slide, j)})` }));
  }
  return out;
}

/**
 * A slide item with a cover (🙈 Hidden in play), and where it is: “Round 2 › Debate #3 (question) › Card 2 (blurred)”.
 * `kept`: on the answer slide a tile with no answer step keeps, shown nowhere (the tile's Type may bring it back, so a
 * button aimed at it is kept too: refs.ts actionProblem).
 */
export type CoveredItem = { el: SlideElement; slide: Slide; where: string; kept?: true };

/** What a cover's look adds to its card's name in coveredItems (a numbered card says nothing more). */
const COVER_WORDS: Record<string, string> = { card: '', blur: ' (blurred)', hidden: ' (gone)' };

/**
 * Every slide item with a cover in the game (the slides that can have them: a tile's, the Final's, a slides round's, the
 * tiebreaker's, and an "❓ Ask a question" button's question and answer slides), in order, each named by where it is and
 * its card as viewers see it (its label, else its number on its slide): what a 👁 Show / 🙈 Hide button can aim at.
 */
export function coveredItems(game: Game): CoveredItem[] {
  const out: CoveredItem[] = [];
  const add = (slide: Slide, where: string, kept = false) => {
    const covered = slide.elements.filter((e) => e.cover);
    covered.forEach((el, i) =>
      out.push({
        el,
        slide,
        where: `${where} › Card ${el.cover?.label || i + 1}${COVER_WORDS[el.cover?.look ?? 'card'] ?? ''}`,
        ...(kept ? { kept } : {}),
      }),
    );
  };
  game.rounds.forEach((r, ri) => {
    const name = roundName(r, ri);
    if (isBoard(r))
      for (const c of r.categories)
        c.clues.forEach((cl, i) => {
          if (cl.empty) return;
          const where = `${name} › ${categoryLabel(c)} #${i + 1}`;
          questionSlides(cl).forEach((slide, j) => add(slide, `${where} (question${j ? ` slide ${j + 1}` : ''})`));
          add(cl.answerSlide, `${where} ${answerWords(cl)}`, playsNoAnswer(cl));
        });
    else if (isFinal(r)) {
      questionSlides(r).forEach((slide, j) => add(slide, `${name} › question${j ? ` slide ${j + 1}` : ''}`));
      add(r.answerSlide, `${name} › answer`);
    } else if (r.mode === 'slides') questionSlides(r).forEach((slide, j) => add(slide, `${name} › Slide ${j + 1}`));
  });
  if (game.tiebreaker) {
    questionSlides(game.tiebreaker).forEach((slide, j) => add(slide, `Tiebreaker › question${j ? ` slide ${j + 1}` : ''}`));
    add(game.tiebreaker.answerSlide, 'Tiebreaker › answer');
  }
  // "❓ Ask a question" buttons' question and answer slides (never their 🤫 cards').
  for (const { actions, where } of buttonLists(game))
    for (const a of actions ?? [])
      if (a.do === 'question') {
        const qs = [a.question, ...(a.extraSlides ?? [])];
        qs.forEach((slide, j) => add(slide, `${where} › question${qs.length > 1 ? ` slide ${j + 1}` : ''}`));
        add(a.answer, `${where} › answer`);
      }
  return out;
}

/** What a Buttons list belongs to: a board game round, an RPG world, or none of those (wheels, dice, old items, tokens). */
export type ButtonGroup = { kind: 'round'; id: Id } | { kind: 'world'; id: Id } | { kind: 'tools' };

/** A Buttons list in the game (maybe missing) and where it is: see buttonLists. */
export interface ButtonList {
  actions: Action[] | undefined;
  /** Where it is, as allSlides names its slides: “Race · Space 3”, “World · Map · Cave (Night) · Cat”. */
  where: string;
  group: ButtonGroup;
  /** The same within its group: “Space 3”, “Jail (zone)”, “Map · Cave · Cat” (no look: an object is often on several). */
  name: string;
  /**
   * An RPG object's only: its screen, the look's slide it's on, `name` with that look's name (“Map · Cave (Night) · Cat”),
   * and whether the object has a name of its own (not just “object”).
   */
  on?: { screen: Screen; look: Slide; name: string; hasName: boolean };
}

/**
 * Every Buttons list in the game, named as allSlides names where its slides are: an RPG object's (every look), a board
 * space's or zone's, a wheel slice's or die face's (allOutcomes), an old item's and a token's Spend.
 */
export function buttonLists(game: Game): ButtonList[] {
  const out: ButtonList[] = [];
  for (const w of game.worlds ?? [])
    for (const m of w.maps)
      for (const sc of m.screens)
        for (const look of [{ name: '', slide: sc.slide }, ...(sc.variants ?? [])])
          for (const el of look.slide.elements) {
            const named = (l: string) => `${m.name} · ${sc.name}${l ? ` (${l})` : ''} · ${el.name || 'object'}`;
            const name = named(look.name);
            out.push({
              actions: withResults(el.role?.actions),
              where: `${w.name} · ${name}`,
              group: { kind: 'world', id: w.id },
              name: named(''),
              on: { screen: sc, look: look.slide, name, hasName: !!el.name?.trim() },
            });
          }
  game.rounds.forEach((r, ri) => {
    if (!isBoardGame(r)) return;
    for (const p of placeButtons(r))
      out.push({
        actions: p.actions,
        where: `${roundName(r, ri)} · ${p.name}`,
        group: { kind: 'round', id: r.id },
        name: p.zone ? `${p.name} (zone)`.trim() : p.name,
      });
  });
  const tool = (actions: Action[] | undefined, where: string) => out.push({ actions, where, group: { kind: 'tools' }, name: where });
  for (const { name, outcome: o } of allOutcomes(game)) tool(withResults(o.actions), `${name}: ${o.label}`);
  for (const it of game.items ?? []) tool(withResults(it.onUse), `Item: ${it.name}`);
  for (const f of game.statFields ?? []) tool(withResults(f.onUse), `Token: ${f.name}`);
  return out;
}

export type QuestionAction = Extract<Action, { do: 'question' }>;

/** An "❓ Ask a question" button and where it is, within what it belongs to (ButtonList's `group` and `name`). */
export interface QuestionButton {
  ask: QuestionAction;
  group: ButtonGroup;
  name: string;
}

/** All a question button says: its slides' words, pictures, videos and sounds, choices, notes and 🤫 cards, its Worth and Who answers. */
function questionSays(a: QuestionAction): string {
  const shows = (s: Slide) =>
    s.elements.flatMap((e): unknown[] => {
      if (e.kind === 'text') return e.text.trim() ? [e.text.trim()] : [];
      if (e.kind === 'image') return [[e.kind, e.editedMedia ?? e.media]];
      if (e.kind === 'video' || e.kind === 'audio') return [[e.kind, e.media]];
      return e.kind === 'embed' ? [[e.embedKind, e.url, !!e.soundOnly]] : [];
    });
  return JSON.stringify([
    [a.question, ...(a.extraSlides ?? [])].map(shows),
    shows(a.answer),
    (a.choices ?? []).map((c) => [c.text, !!c.right]),
    a.hostNotes?.trim() ?? '',
    (a.cards ?? []).map((c) => [c.name ?? '', shows(c)]),
    a.value ?? null,
    a.answers ?? null,
  ]);
}

/**
 * Every "❓ Ask a question" button in the game, in buttonLists' order. An RPG screen's looks have copies of its objects
 * (with the same button ids), so a question is left out when an earlier look of that screen has it alike (questionSays)
 * on a button of the same id, or on an object of the same name; another object asking the same is listed, as is one with
 * no name (its button's id alone says whose copy it is). A copy changed on its own look is another question: it stays,
 * and its name says the look when an earlier look has that button, or an object of that name, asking too.
 */
export function questionButtons(game: Game): QuestionButton[] {
  const out: QuestionButton[] = [];
  let screen: Screen | undefined;
  // (This screen's questions, by their button and by their object's name, and the buttons and names asking any, each with the look
  // it was first on.)
  let said = new Map<string, Slide>();
  let names = new Map<string, Slide>();
  /** Whether a look before `look` has `key`. */
  const before = (seen: Map<string, Slide>, key: string, look: Slide): boolean => {
    if (!seen.has(key)) seen.set(key, look);
    return seen.get(key) !== look;
  };
  for (const { actions, group, name, on } of buttonLists(game)) {
    if (on?.screen !== screen) [screen, said, names] = [on?.screen, new Map(), new Map()];
    for (const ask of actions ?? []) {
      if (ask.do !== 'question') continue;
      if (!on) {
        out.push({ ask, group, name });
        continue;
      }
      // (Each is noted even when the question is left out, for the looks after this one.)
      const says = questionSays(ask);
      const sameButton = before(said, JSON.stringify(['button', ask.id, says]), on.look);
      const sameName = on.hasName && before(said, JSON.stringify(['name', name, says]), on.look);
      const nameAgain = before(names, JSON.stringify(['name', name]), on.look);
      const buttonAgain = before(names, JSON.stringify(['button', ask.id]), on.look);
      if (!sameButton && !sameName) out.push({ ask, group, name: nameAgain || buttonAgain ? on.name : name });
    }
  }
  return out;
}

/**
 * Every 🤫 card in the game, what phones get (the lists validate walks): tiles' and Finals' cards, 🤫 Cards, deals'
 * parts' cards, and the cards that tokens' Spend, wheel slices', dice's, RPG objects' and board spaces' buttons send.
 */
export function allCardSlides(game: Game): SlideRef[] {
  const out: SlideRef[] = [];
  const sent = (actions: Action[] | undefined, where: string) => {
    for (const a of actions ?? []) {
      // (One pointing at a 🤫 Card is that card, listed once below as “Card: <name>”.)
      if (a.do === 'card' && !a.saved) out.push({ slide: a.slide, where });
      // (An "❓ Ask a question" button's Question's own cards.)
      if (a.do === 'question') (a.cards ?? []).forEach((slide, j) => out.push({ slide, where: `${where} (question, ${clueCardWords(slide, j)})` }));
    }
  };
  game.rounds.forEach((r, ri) => {
    if (isBoard(r))
      for (const c of r.categories)
        c.clues.forEach((cl, i) => {
          if (cl.empty) return;
          cardSlides(cl).forEach((slide, j) => out.push({ slide, where: `${roundName(r, ri)} · ${categoryLabel(c)} #${i + 1} (${clueCardWords(slide, j)})` }));
        });
    else if (isFinal(r)) cardSlides(r).forEach((slide, j) => out.push({ slide, where: `${roundName(r, ri)} (${clueCardWords(slide, j)})` }));
    else if (isBoardGame(r)) for (const p of placeButtons(r)) sent(p.actions, `${roundName(r, ri)} · ${p.name}`);
  });
  for (const w of game.worlds ?? [])
    for (const m of w.maps)
      for (const sc of m.screens)
        for (const look of [{ name: '', slide: sc.slide }, ...(sc.variants ?? [])])
          for (const el of look.slide.elements)
            sent(withResults(el.role?.actions), `${w.name} · ${m.name} · ${sc.name}${look.name ? ` (${look.name})` : ''} · ${el.name || 'object'}`);
  for (const { name, outcome: o } of allOutcomes(game)) sent(withResults(o.actions), `${name}: ${o.label}`);
  for (const f of game.statFields ?? []) sent(withResults(f.onUse), `Token: ${f.name}`);
  for (const d of game.deals ?? []) d.parts.forEach((p, i) => out.push({ slide: p.card, where: `Deal: ${d.name} (${p.name.trim() || `part ${i + 1}`})` }));
  (game.cards ?? []).forEach((c, i) => out.push({ slide: c, where: `Card: ${savedCardName(c, i)}` }));
  if (game.tiebreaker) cardSlides(game.tiebreaker).forEach((slide, j) => out.push({ slide, where: `Tiebreaker (${clueCardWords(slide, j)})` }));
  return out;
}

/** Slides inside a list of actions (pop-ups, 💬 Talk's dialogue, 🤫 cards and questions). */
function actionSlides(actions: Action[] | undefined): Slide[] {
  const out: Slide[] = [];
  for (const a of actions ?? []) {
    // (A 🤫 card button pointing at a 🤫 Card has an empty placeholder: its files are the card's.)
    if (a.do === 'popup' || (a.do === 'card' && !a.saved)) out.push(a.slide);
    if (a.do === 'question') out.push(a.question, ...(a.extraSlides ?? []), a.answer, ...(a.cards ?? []));
  }
  return out;
}

/** The files a slide shows: its background picture, its pictures (and their edited copies), videos and sounds. */
export function slideMediaIds(slide: Slide): string[] {
  const ids = [slide.background.image];
  for (const el of slide.elements) {
    if (el.kind === 'image') ids.push(el.media, el.editedMedia);
    else if (el.kind === 'video' || el.kind === 'audio') ids.push(el.media);
  }
  return ids.filter((id): id is string => !!id);
}

/**
 * A file deleted from 🖼️ Media that something still uses: its picture still shows in the editor (its bytes stay until
 * the delete can't be undone), but it isn't saved with the game. The same test as the checklist's "deleted file" line.
 */
export const fileDeleted = (game: Pick<Game, 'media'>, id: string | undefined): boolean => !!id && !game.media.some((m) => m.id === id);

/** A picture's (or its edited copy's), video's or sound's file was deleted from 🖼️ Media: see fileDeleted. */
export function itemFileDeleted(game: Pick<Game, 'media'>, el: SlideElement): boolean {
  if (el.kind === 'image') return fileDeleted(game, el.media) || fileDeleted(game, el.editedMedia);
  return (el.kind === 'video' || el.kind === 'audio') && fileDeleted(game, el.media);
}

/** How many times each media id is used anywhere in the game (a 🗜 copy for phones: as often as its file). */
export function mediaUsage(game: Game): Map<string, number> {
  const n = new Map<string, number>();
  const bump = (id?: string) => id && n.set(id, (n.get(id) ?? 0) + 1);
  for (const { slide } of allSlides(game, { empty: true })) for (const id of slideMediaIds(slide)) bump(id);
  for (const r of boardRounds(game)) for (const c of r.categories) for (const cl of c.clues) bump(cl.tileFace?.image);
  const fonts = game.media.filter((m) => m.kind === 'font');
  if (fonts.length) {
    // Text on slides, text drawn onto pictures (kept to edit it again), and the theme's category, value and clue text
    // fonts.
    const els = [...allSlides(game, { empty: true }).flatMap(({ slide }) => slide.elements), ...boardRounds(game).flatMap((r) => r.decor ?? [])];
    const used = els.flatMap((e) => (e.kind === 'text' ? [e.font] : e.kind === 'image' ? (e.edits?.texts ?? []).map((t) => t.font) : []));
    used.push(game.theme?.boardFont ?? '', game.theme?.valueFont ?? '', game.theme?.clueFont ?? '');
    for (const f of fonts) {
      const fam = uploadedFamily(f.id);
      const count = used.filter((u) => u.includes(fam)).length;
      if (count) n.set(f.id, count);
    }
  }
  for (const id of extraMediaRefs(game)) bump(id);
  // A 🗜 copy for phones is used where its file is: never "unused" on its own (🗑 Delete unused takes it with its file).
  for (const m of game.media) {
    const of = m.phoneCopy ? n.get(m.phoneCopy.of) : undefined;
    if (of) n.set(m.id, of);
  }
  return n;
}

/** Media referenced outside slides: game sounds, theme images, category and board images, wheel/dice media. */
export function extraMediaRefs(game: Game): string[] {
  const out = Object.values(game.audio ?? {}).filter((x): x is string => !!x);
  if (game.theme?.boardImage) out.push(game.theme.boardImage);
  if (game.theme?.banner) out.push(game.theme.banner);
  for (const r of boardRounds(game)) {
    for (const c of r.categories) if (c.image) out.push(c.image);
    for (const d of r.decor ?? []) {
      out.push(d.media);
      if (d.editedMedia) out.push(d.editedMedia);
    }
  }
  for (const w of game.wheels ?? []) for (const s of w.segments) if (s.media) out.push(s.media);
  for (const d of game.dice ?? []) {
    for (const die of d.dice) for (const f of die.customFaces ?? []) if (f.media) out.push(f.media);
    for (const t of d.totalOutcomes ?? []) if (t.outcome.media) out.push(t.outcome.media);
  }
  // RPG: avatars, token pictures and worn looks, map and screen music, and sounds that actions play.
  for (const p of game.players) if (p.avatar) out.push(p.avatar);
  for (const it of game.statFields ?? []) {
    if (it.icon) out.push(it.icon);
    if (it.wearable?.image) out.push(it.wearable.image);
    for (const a of withResults(it.onUse)) if (a.do === 'sound' && !a.cue) out.push(a.media);
  }
  for (const w of game.worlds ?? [])
    for (const m of w.maps) {
      if (m.music) out.push(m.music);
      for (const sc of m.screens) {
        if (sc.music) out.push(sc.music);
        for (const look of [sc.slide, ...(sc.variants ?? []).map((v) => v.slide)])
          for (const el of look.elements) for (const a of withResults(el.role?.actions)) if (a.do === 'sound' && !a.cue) out.push(a.media);
      }
    }
  for (const r of game.rounds)
    if (isBoardGame(r)) {
      for (const sp of r.spaces) if (sp.icon) out.push(sp.icon);
      for (const a of boardActions(r)) if (a.do === 'sound' && !a.cue) out.push(a.media);
    }
  for (const { outcome } of allOutcomes(game)) for (const a of withResults(outcome.actions)) if (a.do === 'sound' && !a.cue) out.push(a.media);
  return out;
}

export function allEmbeds(game: Game): { el: EmbedEl; where: string }[] {
  return allSlides(game).flatMap(({ slide, where }) => slide.elements.flatMap((e) => (e.kind === 'embed' ? [{ el: e, where }] : [])));
}

/** How many things the game plays from the internet: the live-link files it uses, and online players. */
export function onlineCount(game: Game): number {
  const used = mediaUsage(game);
  return game.media.filter((m) => m.url && used.has(m.id)).length + allEmbeds(game).length;
}

/** Does a slide show anything besides empty text? */
export function slideHasContent(slide: Slide): boolean {
  return slide.elements.some((e) => e.kind !== 'text' || e.text.trim() !== '');
}

/** Every wheel slice, die face and dice-total outcome in the game. */
export function allOutcomes(game: Game): { name: string; outcome: Outcome }[] {
  const out: { name: string; outcome: Outcome }[] = [];
  for (const w of game.wheels) for (const o of w.segments) out.push({ name: w.name, outcome: o });
  for (const d of game.dice) {
    for (const die of d.dice) for (const f of die.customFaces ?? []) out.push({ name: d.name, outcome: f });
    for (const t of d.totalOutcomes ?? []) out.push({ name: d.name, outcome: t.outcome });
  }
  return out;
}
