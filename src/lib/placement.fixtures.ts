// For tests: the boards Daily Doubles and 🤝 partner clues placed at random are pinned on (session.test.ts,
// ops.test.ts and validate.test.ts), drawn as grids: a row of clues a string, a category a letter across.
import { newRound, setSlideText, type BoardRound, type Clue } from './model';

/** What a tile of each letter is. (A small d, p, w or s: Empty, so it doesn't play.) */
const TILES: Record<string, (cl: Clue) => void> = {
  // A standard tile with a written question and answer.
  '.': () => {},
  // Nothing written on it, or only its question.
  _: (cl) => write(cl, '', ''),
  q: (cl) => write(cl, 'Q', ''),
  // Empty.
  '-': (cl) => (cl.empty = true),
  // ✍ Everyone answers.
  e: (cl) => (cl.everyone = true),
  D: (cl) => (cl.type = 'dailyDouble'),
  d: (cl) => Object.assign(cl, { type: 'dailyDouble', empty: true }),
  P: (cl) => (cl.type = 'partner'),
  p: (cl) => Object.assign(cl, { type: 'partner', empty: true }),
  // 💰 Everyone wagers.
  W: (cl) => (cl.wager = true),
  w: (cl) => Object.assign(cl, { wager: true, empty: true }),
  // 📽️ Just slides (its answer slide kept, unused).
  S: (cl) => (cl.noAnswer = true),
  s: (cl) => Object.assign(cl, { noAnswer: true, empty: true }),
};

function write(cl: Clue, q: string, a: string): void {
  setSlideText(cl.questionSlide, q);
  setSlideText(cl.answerSlide, a);
  if (!q) cl.questionSlide.elements = [];
  if (!a) cl.answerSlide.elements = [];
}

/** A board drawn as a grid. */
export function boardOf(grid: readonly string[], boxes: Pick<BoardRound, 'dailyDoubleCount' | 'partnerCount'> = {}): BoardRound {
  const r = newRound(
    'Board',
    grid[0].length,
    grid.map((_, i) => (i + 1) * 200),
  );
  r.categories.forEach((c, ci) =>
    c.clues.forEach((cl, row) => {
      write(cl, `Q ${ci}.${row}`, `A ${ci}.${row}`);
      TILES[grid[row][ci]](cl);
    }),
  );
  return Object.assign(r, boxes);
}

/** A board drawn back as its grid. */
export function gridOf(r: BoardRound): string[] {
  const letter = (cl: Clue) => {
    if (cl.type === 'dailyDouble') return cl.empty ? 'd' : 'D';
    if (cl.type === 'partner') return cl.empty ? 'p' : 'P';
    if (cl.wager) return cl.empty ? 'w' : 'W';
    if (cl.noAnswer) return cl.empty ? 's' : 'S';
    if (cl.empty) return '-';
    if (cl.everyone) return 'e';
    return cl.answerSlide.elements.length ? '.' : cl.questionSlide.elements.length ? 'q' : '_';
  };
  return r.values.map((_, row) => r.categories.map((c) => letter(c.clues[row])).join(''));
}

/** The boards, and what each one's ⭐ Daily Doubles and 🤝 Partner clues boxes ask for. */
export const BOARDS = {
  'empty tiles': () => boardOf(['.-.-.', '.-...', '--.-.', '.-...'], { dailyDoubleCount: 2, partnerCount: 3 }),
  // (The first category's only tiles that play are ✍, and the third has one.)
  '✍ tiles': () => boardOf(['e-...', '--...', 'e.e..', '-....'], { dailyDoubleCount: 5, partnerCount: 2 }),
  // (Some by hand, two of them on Empty tiles, beside tiles not written yet.)
  'hand-placed': () => boardOf(['D.d_.', '.P._.', '..pqD', '.P.__'], { dailyDoubleCount: 4, partnerCount: 5 }),
  // (The first category's only tiles that play are 💰, the second's all are but one, and the third's one is Empty.)
  'wager tiles': () => boardOf(['WWw.', '-W-.', 'W...'], { dailyDoubleCount: 4, partnerCount: 9 }),
  // (The first category's only tiles that play are 📽️, and the third's one is Empty.)
  'Just slides tiles': () => boardOf(['S.s.', 'SS.-', 'S..S'], { dailyDoubleCount: 4, partnerCount: 9 }),
  'fewer spots than the count': () => boardOf(['__-', '.q-', '_.-'], { partnerCount: 6, dailyDoubleCount: 6 }),
} satisfies Record<string, () => BoardRound>;
export type BoardName = keyof typeof BOARDS;

/** A seeded random (the same numbers every run) that counts how often it's asked. */
export function seededRand(seed: number): { rand: () => number; calls: () => number } {
  let s = seed;
  let n = 0;
  return { rand: () => (n++, (s = (s * 16807) % 2147483647) / 2147483647), calls: () => n };
}

/** What a seeded scatter over each board gives: its grid (rows apart by a space), how many it says it placed, and how often it asked for a random number. */
export function scattered(
  scatter: (r: BoardRound, count: number, rand: () => number, opts: { keepExisting: boolean }) => number,
  box: 'dailyDoubleCount' | 'partnerCount',
) {
  return (name: BoardName, keepExisting: boolean, seed: number): [string, number, number] => {
    const r = BOARDS[name]() as BoardRound;
    const { rand, calls } = seededRand(seed);
    const n = scatter(r, r[box]!, rand, { keepExisting });
    return [gridOf(r).join(' '), n, calls()];
  };
}
