// Find (Ctrl+F in the editor): every place in the game whose words match — clues (their multiple choices too), Final
// rounds (and a tile's or a Final's 🤫 cards, by their words or names), RPG screens and what's on them, board-game
// spaces and zones, items, stats, shops, wheels, dice, deals, 🤫 cards, media files — with the place to go to
// (nav.svelte.ts's goTo, as the History tab's Go there).
import {
  categoryLabel,
  clueCardName,
  formatPoints,
  playsNoAnswer,
  questionSlides,
  roundName,
  savedCardName,
  takesTyped,
  type Action,
  type Game,
  type Slide,
} from './model';
import type { ClueSide, Place } from './historylabel';
import { spaceActions } from './boardlists';
import { libraryMedia } from './phonecopies';
import { ROUND_MODES } from './modes';

export interface Hit {
  icon: string;
  /** What matched (shortened around the words). */
  text: string;
  /** Where it is: "Round 1 › Memes › $400". */
  where: string;
  place: Place;
  /** What gets the focus there (a CSS selector), when it's a field of its own rather than what flashes. */
  focus?: string;
}

/** Every bit of text on a slide (text boxes, item and object names). */
function slideWords(s: Slide | undefined): string[] {
  return (s?.elements ?? []).flatMap((e) => [e.kind === 'text' ? e.text : '', e.name ?? '']).filter(Boolean);
}

/** What buttons say: a slide shown, a 🤫 card, a question asked (its slides, notes, choices and cards), a host note. */
function buttonWords(acts: Action[] | undefined): string[] {
  return (acts ?? []).flatMap((a) =>
    // (A 🤫 card button pointing at a 🤫 Card: its words are found under that card.)
    a.do === 'popup' || (a.do === 'card' && !a.saved)
      ? slideWords(a.slide)
      : a.do === 'question'
        ? [
            ...slideWords(a.question),
            ...(a.extraSlides ?? []).flatMap(slideWords),
            ...slideWords(a.answer),
            ...(a.hostNotes ? [a.hostNotes] : []),
            ...(a.choices ?? []).map((c) => c.text),
            ...(a.cards ?? []).flatMap(slideWords),
          ]
        : a.do === 'note'
          ? [a.text]
          : [],
  );
}

/** The text around the first match, at most `max` characters. */
export function snippet(text: string, q: string, max = 90): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const at = Math.max(0, flat.toLowerCase().indexOf(q.toLowerCase()));
  const from = Math.max(0, Math.min(at - 30, flat.length - max));
  return (from > 0 ? '…' : '') + flat.slice(from, from + max).trim() + (from + max < flat.length ? '…' : '');
}

/** Matches for `query` (ignoring case; every word must be in the same bit of text), at most `limit`. */
export function findAll(game: Game, query: string, limit = 200): Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits: Hit[] = [];
  const sym = game.settings.currencySymbol;
  const match = (text: string | undefined) => !!text && words.every((w) => text.toLowerCase().includes(w));
  /** The first text of `texts` that matches, as a hit. */
  const look = (icon: string, texts: (string | undefined)[], where: string, place: Place, focus?: string) => {
    const t = texts.find(match);
    if (t && hits.length < limit) hits.push({ icon, text: snippet(t, words[0]), where, place, ...(focus ? { focus } : {}) });
  };
  /** The field that has the text: the first one of `fields` (selectors, with the texts) that matches. */
  const field = (pairs: [string | undefined, string][]) => pairs.find(([t]) => match(t))?.[1];

  game.rounds.forEach((r, i) => {
    const rn = roundName(r, i);
    const notes = r.mode === 'rpg' || r.mode === 'boardgame' || r.mode === 'final' || r.mode === 'slides' ? r.hostNotes : undefined;
    look(
      '🏷',
      [r.name, notes],
      rn,
      { tab: 'round', round: r.id },
      field([
        [r.name, 'main [data-round-name]'],
        [notes, 'main [data-field="round-notes"]'],
      ]),
    );
    if (r.mode === 'board') {
      for (const cat of r.categories) {
        const cn = categoryLabel(cat);
        look(
          '🟦',
          [cat.title],
          `${rn} › Category`,
          { tab: 'round', round: r.id, part: { kind: 'category', category: cat.id } },
          `[data-place="category:${cat.id}"] textarea`,
        );
        cat.clues.forEach((clue, row) => {
          // An empty tile has nothing to show (its editor has no text boxes).
          if (clue.empty) return;
          const where = `${rn} › ${cn} › ${formatPoints(clue.value ?? r.values[row] ?? 0, sym)}`;
          const at = (side?: ClueSide, slide?: string): Place => ({
            tab: 'round',
            round: r.id,
            part: { kind: 'clue', category: cat.id, clue: clue.id, side, ...(slide ? { slide } : {}) },
          });
          // (A tile with no answer step asks nothing: its slides are "Slide", as its editor's tabs name them.)
          const slidesOnly = playsNoAnswer(clue);
          const slide = slidesOnly ? 'Slide' : 'Question';
          look('❓', slideWords(clue.questionSlide), `${where} › ${slide}${clue.extraSlides?.length ? ' 1' : ''}`, at('q'), '[data-field="q"]');
          clue.extraSlides?.forEach((sl, j) => look('❓', slideWords(sl), `${where} › ${slide} ${j + 2}`, at('q', sl.id), '[data-field="q"]'));
          // The tile's 🤫 cards (in the order the clue editor's tabs have them, before the answer), by their words or
          // names.
          clue.cards?.forEach((card, j) =>
            look(
              '🤫',
              [card.name, ...slideWords(card)],
              `${where} › ${clueCardName(card, j)}`,
              at('card', card.id),
              field([[card.name, '[data-field="card-name"]']]) ?? '[data-field="card"]',
            ),
          );
          // (Its kept answer slide has no tab to go to.)
          if (!slidesOnly) look('💬', slideWords(clue.answerSlide), `${where} › Answer`, at('a'), '[data-field="a"]');
          // Its multiple choices, the box of the one that matches (while players type their answers: they're kept, unused,
          // without it).
          const choices = takesTyped(clue) ? (clue.choices ?? []) : [];
          look(
            '✍',
            choices.map((c) => c.text),
            `${where} › Choices`,
            at(),
            field(choices.map((c, j) => [c.text, `[data-field="choice-${j}"]`])),
          );
          look(
            '📝',
            [clue.hostNotes, clue.tileFace?.text],
            `${where} › Notes / tile`,
            at(),
            field([
              [clue.hostNotes, '[data-field="notes"]'],
              [clue.tileFace?.text, '[data-field="tile-face"]'],
            ]),
          );
        });
      }
    } else if (r.mode === 'final') {
      look('🏆', [r.category], `${rn} › Category`, { tab: 'round', round: r.id, part: { kind: 'final', side: 'q' } }, 'main [data-field="final-category"]');
      look(
        '❓',
        slideWords(r.questionSlide),
        `${rn} › Question${r.extraSlides?.length ? ' 1' : ''}`,
        { tab: 'round', round: r.id, part: { kind: 'final', side: 'q' } },
        'main [data-field="q"]',
      );
      r.extraSlides?.forEach((sl, j) =>
        look(
          '❓',
          slideWords(sl),
          `${rn} › Question ${j + 2}`,
          { tab: 'round', round: r.id, part: { kind: 'final', side: 'q', slide: sl.id } },
          'main [data-field="q"]',
        ),
      );
      // Its 🤫 cards (after the question slides, as its editor's tabs have them), by their words or names.
      r.cards?.forEach((card, j) =>
        look(
          '🤫',
          [card.name, ...slideWords(card)],
          `${rn} › ${clueCardName(card, j)}`,
          { tab: 'round', round: r.id, part: { kind: 'final', side: 'card', slide: card.id } },
          field([[card.name, 'main [data-field="card-name"]']]) ?? 'main [data-field="card"]',
        ),
      );
      look('💬', slideWords(r.answerSlide), `${rn} › Answer`, { tab: 'round', round: r.id, part: { kind: 'final', side: 'a' } }, 'main [data-field="a"]');
      // Its multiple choices (while players type their answers on their phones: kept, unused, without it).
      const choices = r.phoneAnswersOff ? [] : (r.choices ?? []);
      look(
        '✍',
        choices.map((c) => c.text),
        `${rn} › Choices`,
        { tab: 'round', round: r.id },
        field(choices.map((c, j) => [c.text, `main [data-field="choice-${j}"]`])),
      );
    } else if (r.mode === 'slides') {
      const n = questionSlides(r).length;
      questionSlides(r).forEach((sl, j) =>
        look(
          ROUND_MODES.slides.icon,
          slideWords(sl),
          `${rn} › Slide${n > 1 ? ` ${j + 1}` : ''}`,
          { tab: 'round', round: r.id, part: { kind: 'slides', ...(j ? { slide: r.extraSlides![j - 1].id } : {}) } },
          'main [data-field="q"]',
        ),
      );
    } else if (r.mode === 'boardgame') {
      for (const s of r.spaces) {
        const place: Place = { tab: 'round', round: r.id, part: { kind: 'space', space: s.id } };
        // (Found by something else than its name: where says which space it is.)
        const where = match(s.name) ? `${rn} › Space` : `${rn} › Space “${s.name}”`;
        look(
          '⬤',
          [s.name, s.hostNotes],
          where,
          place,
          field([
            [s.name, 'main input[aria-label="Space name"]'],
            [s.hostNotes, 'main [data-field="space-notes"]'],
          ]),
        );
        // What its buttons say.
        for (const a of spaceActions(s)) look('🔘', buttonWords([a]), `${rn} › Space “${s.name}” › Buttons`, place);
      }
      for (const z of r.zones) {
        const place: Place = { tab: 'round', round: r.id, part: { kind: 'zone', zone: z.id } };
        // (Its name and notes are in its panel beside the board, in the Spaces view: the box with the words takes the focus.)
        look(
          '🌀',
          [z.name, z.hostNotes, ...slideWords(z.slide)],
          match(z.name) ? `${rn} › Zone` : `${rn} › Zone “${z.name}”`,
          place,
          field([
            [z.name, 'main input[aria-label="Zone name"]'],
            [z.hostNotes, 'main [data-field="zone-notes"]'],
          ]),
        );
        // What its buttons say.
        for (const a of z.actions ?? []) look('🔘', buttonWords([a]), `${rn} › Zone “${z.name}” › Buttons`, place);
      }
      look('🏆', [r.winNotes], `${rn} › How to win`, { tab: 'round', round: r.id }, 'main [data-field="win-notes"]');
    }
  });

  for (const w of game.worlds ?? [])
    for (const m of w.maps)
      for (const s of m.screens) {
        const place = { tab: 'world', world: w.id, map: m.id, screen: s.id } as const;
        const where = `${w.name} › ${m.name}`;
        // (Found by its notes: where says which screen it is.)
        look('🗺️', [s.name, s.hostNotes], match(s.name) ? `${where} › Screen` : `${where} › Screen “${s.name}”`, place);
        // What's on it, in each of its looks (and what its characters say): the screen editor opens on that look, with
        // the thing that has the words selected (as History's Go there).
        for (const v of [{ id: undefined as string | undefined, name: '', slide: s.slide }, ...(s.variants ?? [])]) {
          const els = v.slide.elements;
          // (What they say is in their buttons: a 💬 Talk is one.)
          const said = els.flatMap((e) => buttonWords(e.role?.actions));
          // (The same one the text shown comes from: a text or a name first, then its buttons.)
          const el =
            els.find((e) => match(e.kind === 'text' ? e.text : undefined) || match(e.name)) ?? els.find((e) => buttonWords(e.role?.actions).some(match));
          look('🧩', [...slideWords(v.slide), ...said], `${where} › ${s.name}${v.name ? ` (${v.name})` : ''}`, {
            ...place,
            inSlide: true,
            ...(v.id ? { look: v.id } : {}),
            ...(el ? { element: el.id } : {}),
          });
        }
      }

  // (A token's words and its Spend button's too.)
  for (const f of game.statFields ?? [])
    look(
      f.type === 'number' ? '💠' : '📊',
      [f.name, f.description, f.hostNotes, ...buttonWords(f.onUse)],
      `Tokens & stats › ${f.type === 'number' ? 'Token' : 'Stat'}`,
      { tab: 'stats', stat: f.id },
    );
  for (const sh of game.shops ?? []) look('🛒', [sh.name], 'Tokens & stats › Shop', { tab: 'stats', shop: sh.id });
  for (const w of game.wheels)
    look('🎡', [w.name, ...w.segments.flatMap((s) => [s.label, s.details, ...buttonWords(s.actions)])], 'Wheels, dice & deals › Wheel', {
      tab: 'tools',
      wheel: w.id,
    });
  for (const d of game.dice)
    look(
      '🎲',
      [
        d.name,
        ...d.dice.flatMap((x) => (x.customFaces ?? []).flatMap((f) => [f.label, f.details, ...buttonWords(f.actions)])),
        ...(d.totalOutcomes ?? []).flatMap((t) => [t.outcome.label, ...buttonWords(t.outcome.actions)]),
      ],
      'Wheels, dice & deals › Dice',
      { tab: 'tools', dice: d.id },
    );
  for (const d of game.deals ?? [])
    look('🎭', [d.name, ...d.parts.flatMap((p) => [p.name, ...slideWords(p.card)])], 'Wheels, dice & deals › Deal', { tab: 'tools', deal: d.id });
  // 🤫 Cards: found by its name, the name box gets the focus; else its words box.
  (game.cards ?? []).forEach((c, i) =>
    look(
      '🤫',
      [c.name, ...slideWords(c)],
      `Cards › ${savedCardName(c, i)}`,
      { tab: 'cards', card: c.id },
      field([[c.name, 'main [data-field="card-name"]']]) ?? 'main [data-field="card"]',
    ),
  );
  for (const m of libraryMedia(game)) look('🖼️', [m.name], 'Media', { tab: 'media', media: m.id });
  const tb = game.tiebreaker;
  if (tb) {
    look(
      '❓',
      slideWords(tb.questionSlide),
      `Tiebreaker › Question${tb.extraSlides?.length ? ' 1' : ''}`,
      { tab: 'tiebreaker', side: 'q' },
      'main [data-field="q"]',
    );
    tb.extraSlides?.forEach((sl, j) =>
      look('❓', slideWords(sl), `Tiebreaker › Question ${j + 2}`, { tab: 'tiebreaker', side: 'q', slide: sl.id }, 'main [data-field="q"]'),
    );
    look('💬', slideWords(tb.answerSlide), 'Tiebreaker › Answer', { tab: 'tiebreaker', side: 'a' }, 'main [data-field="a"]');
    look('📝', [tb.hostNotes], 'Tiebreaker › Notes', { tab: 'tiebreaker' }, 'main [data-field="notes"]');
    // Its 🤫 cards, by their words or names.
    tb.cards?.forEach((card, j) =>
      look(
        '🤫',
        [card.name, ...slideWords(card)],
        `Tiebreaker › ${clueCardName(card, j)}`,
        { tab: 'tiebreaker', card: card.id },
        field([[card.name, 'main [data-field="card-name"]']]) ?? 'main [data-field="card"]',
      ),
    );
  }
  return hits;
}
