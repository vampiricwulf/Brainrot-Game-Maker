// 🖨 Answer key: a printable sheet of the game's clues and answers for the host (rounds, categories, values, the Final,
// the questions that buttons ask, the tiebreaker). In one window the host panel never shows an answer before it's
// revealed (it's on stream), so the host keeps this sheet instead: opened in a window of its own or saved as a file (to
// print, or open on a phone). It is never drawn in the host panel or on the stage.
import {
  cardSlides,
  categoryLabel,
  clueCardWords,
  clueValue,
  finalName,
  formatPoints,
  isBoard,
  isBoardGame,
  isFinal,
  isRpg,
  isJustSlides,
  isWagerTile,
  PARTNER_GAMES,
  playsNoAnswer,
  questionSlides,
  roundName,
  takesTyped,
  type Choice,
  type Clue,
  type Game,
  type Id,
  type Slide,
  type SlideElement,
  type TextEl,
} from './model';
import { letter, usableChoices } from './choices';
import { questionButtons, type QuestionButton } from './usage';
import { dailyDoublesShort } from './validate';
import { layerLabel } from './layerlabel';
import { prizeProblem, prizeQty } from './prizes';
import { coverLabel } from './stageitems';
import { HOST_VIEWER, tokenWords } from './visibility';
import { valueWords } from './session';

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Everything a slide says, for the host's eyes only: every text box top to bottom (hidden, covered and late ones
 * too), then what else is on it ("🖼️ picture", "🎞️ video", "🔊 sound") when it has more than words.
 */
export function slideWords(s: Slide | undefined): string {
  if (!s) return '';
  const texts = s.elements.filter((e): e is TextEl => e.kind === 'text' && !!e.text.trim());
  texts.sort((a, b) => a.y - b.y || a.x - b.x);
  const words = texts.map((t) => t.text.trim().replace(/\n\s*\n+/g, '\n'));
  const kinds = new Set(
    s.elements.map((e) =>
      e.kind !== 'embed' ? e.kind : e.embedKind === 'remoteImage' ? 'image' : e.embedKind === 'remoteAudio' || e.soundOnly ? 'audio' : 'video',
    ),
  );
  const more = [kinds.has('image') && '🖼️ picture', kinds.has('video') && '🎞️ video', kinds.has('audio') && '🔊 sound'].filter(Boolean);
  return [...words, ...(more.length ? [`(${more.join(', ')})`] : [])].join('\n');
}

const cell = (s: string): string => (s ? esc(s).replace(/\n/g, '<br>') : '<span class="none">—</span>');

function choicesText(list: Choice[] | undefined): string {
  return usableChoices(list)
    .map((c, i) => `${letter(i)}. ${c.text}${c.right ? ' ✔' : ''}`)
    .join('\n');
}

/** What an item's 💠 Prize is, in full (the sheet is off stream): "gives Mario", "gives 2 🎟 Tickets"; '' for none. */
function givesWords(el: SlideElement, game: Game): string {
  if (!el.gives) return '';
  const why = prizeProblem(game, el.gives);
  if (why) return game.statFields?.some((f) => f.id === el.gives!.token) ? `gives nothing (${why})` : 'gives a token that no longer exists';
  const f = game.statFields!.find((x) => x.id === el.gives!.token)!;
  return `gives ${tokenWords(f, prizeQty(el, f), HOST_VIEWER)}`;
}

/**
 * What a slide's covered items hold, a line each by what viewers see of them ("Card 3: gives Mario", "Card 4: cat.png",
 * "Card 5 (blurred): …"), and the prizes in plain sight ("In plain sight: luigi.png gives Luigi"). `gives`: the slide's
 * pictures' 💠 Prizes count (a tile's question or answer, not a 💰 Everyone wagers one's; a Final's).
 */
function cardLines(s: Slide, game: Game, gives: boolean): string[] {
  return s.elements.flatMap((el) => {
    const prize = gives ? givesWords(el, game) : '';
    if (!el.cover) return prize && !el.secret ? [`In plain sight: ${layerLabel(el, game)} ${prize}`] : [];
    const name = el.cover.label ? `“${el.cover.label}”` : coverLabel(el, s.elements);
    const look = { card: '', blur: ' (blurred)', hidden: ' (gone)' }[el.cover.look];
    return [`Card ${name}${look}: ${prize || layerLabel(el, game)}`];
  });
}

/** Where `s` has 💠 Prizes, what its covered items and prizes hold (cardLines), each line after `where` ("Slide 2: …"). */
const prizeLines = (s: Slide, game: Game, where: string): string[] =>
  s.elements.some((el) => el.gives) ? cardLines(s, game, true).map((l) => `${where}: ${l}`) : [];

/**
 * A clue's question (all its question slides, each with what its cards hold: cardLines), with its multiple choices under
 * it. `gives`: its pictures may be 💠 Prizes (a tile's, not a 💰 Everyone wagers one; a Final's).
 */
function question(c: Pick<Clue, 'questionSlide' | 'extraSlides'> & { choices?: Choice[] }, game: Game, gives = false): string {
  const q = questionSlides(c)
    .map((s) => [slideWords(s), ...cardLines(s, game, gives)].filter(Boolean).join('\n'))
    .filter(Boolean)
    .join('\n— next slide —\n');
  const ch = choicesText(c.choices);
  return [q, ch].filter(Boolean).join('\n');
}

/** An answer slide's words, with what its 💠 Prizes give when it has some (`gives`: as question's). */
function answer(s: Slide, game: Game, gives: boolean): string {
  return [slideWords(s), ...(gives && s.elements.some((el) => el.gives) ? cardLines(s, game, true) : [])].filter(Boolean).join('\n');
}

/** What kind of tile it is, when it's more than a plain one. */
function clueTags(c: Clue): string[] {
  const tags: string[] = [];
  if (c.type === 'dailyDouble') tags.push('Daily Double');
  if (c.type === 'partner') tags.push(`🤝 Partner clue${c.partner ? ` (${PARTNER_GAMES[c.partner.game]?.label ?? 'custom'})` : ''}`);
  if (c.type === 'wheel') tags.push('🎡 Wheel');
  if (c.type === 'dice') tags.push('🎲 Dice');
  // (A 💰 wager tile's ✍ tick says only whether phones type: everyone always answers.)
  if (isWagerTile(c)) tags.push(`💰 Everyone wagers${takesTyped(c) ? ' · typed answers' : ''}`);
  else if (takesTyped(c)) tags.push('✍ Everyone answers');
  if (isJustSlides(c)) tags.push('📽️ Just slides');
  // (A tile of another type ticked No answer before that was a Type.)
  else if (playsNoAnswer(c)) tags.push('No answer step');
  // (The Value cell keeps the value: this sheet is the host's.)
  if (c.hideValue) {
    const words = valueWords(c);
    tags.push(`🙈 Value hidden in play${words === '?' ? '' : ` (tile shows “${words}”)`}`);
  }
  return tags;
}

/** A question's 🤫 cards: "Card 1: …" each. */
function cardsText(c: Pick<Clue, 'cards'>): string {
  return cardSlides(c)
    .map((card, i) => `🤫 ${clueCardWords(card, i, true)}: ${slideWords(card) || '(empty)'}`)
    .join('\n');
}

/** A question's Notes: its host notes, then its 🤫 cards. */
const notesText = (c: Pick<Clue, 'cards' | 'hostNotes'>): string => [c.hostNotes?.trim() ?? '', cardsText(c)].filter(Boolean).join('\n');

/**
 * The questions that "❓ Ask a question" buttons ask, a row each, by where the button is. By their own names, a secret
 * space's and a hidden object's too: the sheet is off stream.
 */
function askedTable(list: QuestionButton[], game: Game): string {
  const rows = list.map(({ ask, name }) => {
    const tags = [ask.value ? `worth ${ask.value}` : '', ask.answers === 'trigger' ? 'whoever set it off answers' : 'everyone answers'].filter(Boolean);
    return (
      `<tr><td>${cell(name.trim())}<div class="tags">${esc(tags.join(' · '))}</div></td>` +
      `<td>${cell(question({ questionSlide: ask.question, extraSlides: ask.extraSlides, choices: ask.choices }, game))}</td>` +
      `<td class="ans">${cell(slideWords(ask.answer))}</td><td>${cell(notesText(ask))}</td></tr>`
    );
  });
  return `<table><thead><tr><th>Where</th><th>Question</th><th>Answer</th><th>Notes</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

/**
 * The answer key as a whole HTML page (its own styles, a 🖨 Print button). `used`: the tiles already played (marked
 * "played"), when it's opened mid-game. `beforeStart`: opened before the game starts, when Start may still put Daily
 * Doubles on a board short of them (the sheet says so). Every word from the game is escaped.
 */
export function answerKeyHtml(game: Game, { used = {}, beforeStart = false }: { used?: Record<Id, true>; beforeStart?: boolean } = {}): string {
  const sym = game.settings.currencySymbol ?? '$';
  const parts: string[] = [];
  // (By the rule ✅ Before you start goes by: none for a board with no tile left for one.)
  const ddShort = game.rounds.some((r) => isBoard(r) && !!dailyDoublesShort(r));
  if (beforeStart && ddShort)
    parts.push('<p class="muted">Start game puts the Daily Doubles not placed yet on tiles at random: open the key again during the game to see them.</p>');
  const asked = questionButtons(game);
  const askedIn = (kind: 'round' | 'world', id: Id) => asked.filter(({ group }) => group.kind === kind && group.id === id);
  game.rounds.forEach((r, ri) => {
    const name = esc(roundName(r, ri));
    if (isBoard(r)) {
      parts.push(`<h2>${name}</h2>`);
      for (const cat of r.categories) {
        const rows = cat.clues
          .map((c, row) => {
            if (c.empty) return '';
            const tags = clueTags(c);
            if (used[c.id]) tags.push('played');
            // (Its multiple choices only while its players type their answers: else they're kept, and nobody sees them.)
            const played = takesTyped(c) ? c : { ...c, choices: undefined };
            return (
              `<tr${used[c.id] ? ' class="used"' : ''}><td class="val">${esc(formatPoints(clueValue(r, row, c), sym))}` +
              `${tags.length ? `<div class="tags">${esc(tags.join(' · '))}</div>` : ''}</td>` +
              `<td>${cell(question(played, game, !isWagerTile(c)))}</td><td class="ans">${cell(playsNoAnswer(c) ? '' : answer(c.answerSlide, game, !isWagerTile(c)))}</td><td>${cell(notesText(c))}</td></tr>`
            );
          })
          .join('');
        parts.push(
          `<h3>${esc(categoryLabel(cat))}</h3><table><thead><tr><th>Value</th><th>Question</th><th>Answer</th><th>Notes</th></tr></thead><tbody>${rows}</tbody></table>`,
        );
      }
    } else if (isFinal(r)) {
      parts.push(
        `<h2>${esc(finalName(r))}</h2>` +
          `<table class="one"><tbody><tr><th>Category</th><td>${cell(r.category.trim())}</td></tr>` +
          `<tr><th>Question</th><td>${cell(question(r, game, true))}</td></tr>` +
          `<tr><th>Answer</th><td class="ans">${cell(answer(r.answerSlide, game, true))}</td></tr>` +
          `<tr><th>Notes</th><td>${cell(notesText(r))}</td></tr></tbody></table>`,
      );
    } else if (isBoardGame(r)) {
      const list = askedIn('round', r.id);
      // (Its zones' screens' 💠 Prizes, a line each.)
      const zones = r.zones.flatMap((z) => prizeLines(z.slide, game, `${z.name.trim() || 'Zone'}’s screen`));
      parts.push(
        `<h2>${name}</h2>${list.length ? askedTable(list, game) : zones.length ? '' : '<p class="muted">Board game round: no questions to list.</p>'}` +
          (zones.length ? `<p>${cell(zones.join('\n'))}</p>` : ''),
      );
    } else if (isRpg(r)) {
      // (Its world's questions: several rounds can play one world, so they're listed once, after the rounds.)
      const world = game.worlds?.find((w) => w.id === r.world);
      const says = world && askedIn('world', world.id).length ? `its questions are under World: ${esc(world.name)}, below.` : 'no questions to list.';
      parts.push(`<h2>${name}</h2><p class="muted">RPG round: ${says}</p>`);
    } else {
      // (Its slides' 💠 Prizes, a line each.)
      const lines = questionSlides(r).flatMap((s, i) => prizeLines(s, game, `Slide ${i + 1}`));
      parts.push(`<h2>${name}</h2>${lines.length ? `<p>${cell(lines.join('\n'))}</p>` : '<p class="muted">Slides: no clues to list.</p>'}`);
    }
  });
  for (const w of game.worlds ?? []) {
    const list = askedIn('world', w.id);
    if (list.length) parts.push(`<h2>World: ${esc(w.name)}</h2>${askedTable(list, game)}`);
  }
  const tools = asked.filter(({ group }) => group.kind === 'tools');
  if (tools.length) parts.push(`<h2>Wheels, dice and tokens</h2>${askedTable(tools, game)}`);
  const t = game.tiebreaker;
  if (t)
    parts.push(
      `<h2>Tiebreaker</h2><table class="one"><tbody><tr><th>Question</th><td>${cell(question(t, game))}</td></tr>` +
        `<tr><th>Answer</th><td class="ans">${cell(slideWords(t.answerSlide))}</td></tr>` +
        `<tr><th>Notes</th><td>${cell(notesText(t))}</td></tr></tbody></table>`,
    );
  const title = esc(game.title.trim() || 'Untitled Game');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Answer key</title>
<style>
  :root { color-scheme: light; }
  body { font: 15px/1.4 system-ui, sans-serif; color: #111; background: #fff; margin: 16px; }
  header { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: baseline; }
  h1 { font-size: 22px; margin: 0; }
  h2 { font-size: 19px; margin: 24px 0 6px; border-bottom: 2px solid #111; }
  h3 { font-size: 16px; margin: 14px 0 4px; }
  .warn { color: #8a1c00; font-weight: 600; }
  .muted, .none { color: #666; }
  table { border-collapse: collapse; width: 100%; break-inside: auto; }
  tr { break-inside: avoid; }
  th, td { border: 1px solid #bbb; padding: 4px 6px; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
  th { background: #eee; }
  table.one th { width: 7em; }
  .val { white-space: nowrap; font-weight: 600; }
  .tags { font-weight: 400; font-size: 12px; color: #444; white-space: normal; }
  .ans { font-weight: 600; }
  tr.used td { color: #777; }
  @media print { button { display: none; } body { margin: 0; } }
</style></head>
<body>
<header><h1>${title} · Answer key</h1><button type="button" onclick="print()">🖨 Print</button>
<span class="warn">Keep this off stream: it has every answer.</span></header>
${parts.join('\n')}
</body></html>
`;
}
