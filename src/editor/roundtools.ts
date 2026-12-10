// The editor's ways to add whole rounds besides a blank one: a template, the sample game, a copied round, or the
// rounds of another .brainrot game. Each is one undoable step; they return where the new round is, to show it.
import { toast } from '../lib/app.svelte';
import { tell } from '../lib/ask.svelte';
import { clipboard } from '../lib/clipboard.svelte';
import { clueSlides, followClueText } from '../lib/cluetext';
import { OTHER_GAME_FILES, pickFile } from '../lib/fileio';
import { nameStep, step } from '../lib/history.svelte';
import { ROUND_MODES } from '../lib/modes';
import { linkMoverDice, roundName, type Game } from '../lib/model';
import { readGameFile, storeFiles } from '../lib/pack';
import { addBundledRound, bundleName, copiesMessage, copyRound, mergedMessage, placeFor, uniqueName } from '../lib/roundcopy';
import { addClassroomGame, addSampleGame, TEMPLATES, type Template } from '../lib/samples';
import { CLASSROOM_STEP, SAMPLE_STEP } from '../lib/savestate';
import { validate } from '../lib/validate';
import type { MenuEntry } from '../lib/menustate.svelte';

/** A game's first slides round is its introduction, so it goes first: said, as it isn't where new rounds usually go. */
function saidIfFirst(game: Game, at: number): void {
  if (at === 0 && game.rounds.length > 1 && game.rounds[0].mode === 'slides')
    toast(`Added “${roundName(game.rounds[0], 0)}” at the start of the game: drag its tab to move it`);
}

/** A template round's step name: the template's label is added only when it says something the round's name doesn't
 * ("Added round “Jeopardy!” (Classic board, 6 × 5)", but "Added round “Mini quest”", and its copy "Mini quest (2)"). */
export function templateStep(name: string, label: string): string {
  return `Added round “${name}”${name.startsWith(label) ? '' : ` (${label})`}`;
}

/** A round from a template: its step is named after the round it makes ("Added round “Jeopardy!”"), not the template. */
export function addTemplate(game: Game, t: Template): number {
  const at = step(null, () => {
    const round = t.make(game);
    // (A board game's Move by “d6” is linked to saved dice of that name, as a load would link it: linkMoverDice.)
    linkMoverDice({ dice: game.dice, rounds: [round] });
    // Its clues take the theme's clue text, as a blank round's do.
    followClueText(game, clueSlides({ ...game, rounds: [round], tiebreaker: undefined }));
    // A second "Jeopardy!" is "Jeopardy! (2)".
    if (round.name)
      round.name = uniqueName(
        game.rounds.map((r, i) => roundName(r, i)),
        round.name,
        false,
      );
    const at = placeFor(game, round);
    game.rounds.splice(at, 0, round);
    nameStep(templateStep(roundName(round, at), t.label));
    return at;
  });
  saidIfFirst(game, at);
  return at;
}

export function addSample(game: Game): number {
  const at = step(SAMPLE_STEP, () => {
    const at = addSampleGame(game);
    // (Its board game's Move by: as a template's.)
    linkMoverDice({ dice: game.dice, rounds: game.rounds.slice(at) });
    // Its clues take the theme's clue text (only the new rounds': a clue already here keeps the look it has).
    followClueText(game, clueSlides({ ...game, rounds: game.rounds.slice(at), tiebreaker: undefined }));
    // Added to a game with rounds: a second "Jeopardy!" is "Jeopardy! (2)", as for a template.
    const names = game.rounds.slice(0, at).map((r, i) => roundName(r, i));
    for (const r of game.rounds.slice(at)) names.push((r.name = uniqueName(names, r.name, false)));
    return at;
  });
  toast('Added a sample game: press ▶ Play to try it, or change anything');
  return at;
}

/**
 * 🏫 Classroom board, from the first screen: a game of its own (the board in seat order, misses cost nothing, Team 1–4,
 * no phones), as one step. Returns where its round is.
 */
export function addClassroom(game: Game): number {
  const at = step(CLASSROOM_STEP, () => {
    const at = addClassroomGame(game);
    followClueText(game, clueSlides({ ...game, rounds: game.rounds.slice(at), tiebreaker: undefined }));
    return at;
  });
  toast('Added the Classroom board: rename the teams on ▶ Play, then start');
  return at;
}

/** Copy round (from a round tab's menu). */
export function copyRoundOf(game: Game, i: number): void {
  copyRound(game, game.rounds[i]);
  toast(`Copied “${roundName(game.rounds[i], i)}”: paste it from ＋ Add round or Ctrl+V on a round’s tab, here or in another game`);
}

/** Paste round: after round `after`, or where a new round goes. Returns its place, or null with nothing copied. */
export function pasteRound(game: Game, after?: number): number | null {
  const b = clipboard.round;
  if (!b) return null;
  const copied: string[] = [];
  const merged: string[] = [];
  const at = step(null, () => {
    const at = after === undefined ? placeFor(game, b.round) : after + 1;
    const r = addBundledRound(game, b, at, copied, undefined, merged);
    const i = game.rounds.indexOf(r);
    // Named after the round it adds ("Jeopardy! (copy)"), so two pastes are told apart.
    nameStep(`Pasted round “${roundName(r, i)}”`);
    return i;
  });
  const said = [mergedMessage(merged), copiesMessage(copied, 'the copied round')].filter(Boolean).join('. ');
  if (said) toast(said);
  else saidIfFirst(game, at);
  return at;
}

/** The files of a game opened by pickOtherGame that came in as copies (another version of one of this game's). */
const fileCopies = new WeakMap<Game, Set<string>>();
/** Names of the files among `ids` that came in from `source` as copies. */
export function copiedFiles(source: Game, refs: readonly { id: string; name: string }[]): string[] {
  const c = fileCopies.get(source);
  return c ? refs.filter((m) => c.has(m.id)).map((m) => `“${m.name}” file`) : [];
}

/**
 * Ask for another game (a .brainrot or .json, the web page it was exported as, or a backup the desktop app kept) and
 * open it to take things from. Its files are stored, except where this browser already has the same file; one with the
 * id of a file here but other bytes (another copy of this game, changed since) comes in under a new id (see
 * copiedFiles). Null when cancelled or it can't be read.
 */
export async function pickOtherGame(): Promise<Game | null> {
  const file = await pickFile(OTHER_GAME_FILES);
  if (!file) return null;
  try {
    const read = await readGameFile(file);
    validate(read.game);
    await storeFiles(read);
    const g = read.game;
    fileCopies.set(g, read.copies);
    return g;
  } catch (e) {
    void tell(`“${file.name}” couldn’t be read: ${(e as Error).message}`);
    return null;
  }
}

/**
 * The ＋ Add round menu: the blank modes, a round from elsewhere (imported or pasted), then the templates (one line each).
 * A game's first slides round goes first (its introduction): with a round open (`open`, its index), a line under 📽️
 * Slides offers it after that one instead (`addAfter`), so it isn't only to be dragged there.
 */
export function addRoundItems(
  game: Game,
  add: (mode: keyof typeof ROUND_MODES) => void,
  shown: (at: number) => void,
  importRounds: () => void,
  sample?: () => void,
  open?: number,
  addAfter?: (mode: keyof typeof ROUND_MODES, i: number) => void,
): MenuEntry[] {
  const b = clipboard.round;
  // (Its introduction comes only in an empty game: see addSampleGame.)
  const sampleHint = game.rounds.length
    ? 'A filled-in board, adventure, board game and Final, added at the end: to see how they play'
    : 'An introduction, a board, an adventure, a board game and a Final, all filled in: to see how they play';
  const intro = !game.rounds.some((r) => r.mode === 'slides');
  // (Not after a Final: new rounds stay before the Finals at the end.)
  const after = open !== undefined && addAfter && intro && game.rounds[open] && game.rounds[open].mode !== 'final' ? open : undefined;
  return [
    ...Object.entries(ROUND_MODES).flatMap(([mode, m]): MenuEntry[] => {
      const line = { label: `${m.icon} ${m.label}`, hint: m.hint, onclick: () => add(mode as keyof typeof ROUND_MODES) };
      if (mode !== 'slides' || !intro || !game.rounds.length) return [line];
      // (The first slides round is the introduction: said, with the way to have it here instead.)
      return [
        { ...line, label: `${m.icon} ${m.label} (an introduction, at the start)` },
        ...(after !== undefined
          ? [
              {
                label: `${m.icon} ${m.label} after “${roundName(game.rounds[after], after)}”`,
                hint: m.hint,
                onclick: () => addAfter!(mode as keyof typeof ROUND_MODES, after),
              },
            ]
          : []),
      ];
    }),
    { sep: true },
    // (Up here, under the kinds, so a short window shows them: they bring in what the author already has.)
    {
      label: '📥 Import rounds…',
      hint: 'From another game’s .brainrot file (or its play-only web page), with their worlds, wheels, tokens and files; its 🎭 deals too, with their wheels',
      onclick: importRounds,
    },
    {
      label: b ? `📋 Paste round “${bundleName(b)}”` : '📋 Paste round',
      hint: b ? undefined : 'Copy a round first (right-click its tab)',
      disabled: !b,
      onclick: () => {
        const at = pasteRound(game);
        if (at !== null) shown(at);
      },
    },
    { sep: true },
    { heading: 'Start from a template' },
    // (One line each, what it is in its tooltip, so the whole menu fits under the button at 720 high.)
    ...TEMPLATES.map((t) => ({ label: `${ROUND_MODES[t.mode].icon} ${t.label}`, hint: t.hint, onclick: () => shown(addTemplate(game, t)) })),
    ...(sample ? [{ label: '✨ The sample game', hint: sampleHint, onclick: sample }] : []),
  ];
}
