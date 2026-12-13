// What the charts are given to draw, and how they order and colour it.
import type { Tip } from './tip.svelte';
import type { Site } from './types';
import type { ChartId } from './view';

export interface Bar {
  value: string;
  /** Shown instead of the value. */
  label?: string;
  count: number;
  /** Beside the count: an average. */
  note?: string;
  /** When pointed at: the fuller story. */
  tip?: Tip | string;
  /** The mean of its titles' averages (what `note` says). */
  avg?: number | null;
  /** Each account's, in the accounts' order: how many of its titles it has, and its own mean score for them. */
  by?: { count: number; mean: number | null }[];
}

/** An account, as a chart names it. */
export interface Who {
  key: string;
  name: string;
  site: Site;
}

/** A chart's heading among the others, and in the row that switches between them. */
export const CHART_NAMES: Record<ChartId, string> = {
  spread: 'How widely shared',
  pairs: 'Who with whom',
  scores: 'Score distribution',
  scale: 'On their own scales',
  genre: 'Genres',
  theme: 'Themes',
  demo: 'Demographic',
  studio: 'Studios',
  magazine: 'Magazines',
  format: 'Format',
  rating: 'Age rating',
  year: 'Years',
};

/** The colour a chart is drawn in: one of app.css's `--c-…`, so its bars, its chips and its name agree. */
export const hue = (id: ChartId): string => `var(--c-${id})`;

/** The colours accounts are told apart by, where a chart draws one over another. */
const WHO_COLORS = ['#5b8cff', '#f5a524', '#ff7a90', '#2dd4bf', '#b78bff', '#a3e635', '#fb923c', '#38bdf8'];
/** An account's colour, by its place among the accounts (past the eighth they come round again). */
export const whoColor = (place: number): string => WHO_COLORS[place % WHO_COLORS.length];

/** The orders a chart's bars can be in: the most titles first, the best average first, by name, or an account's count. */
export type BarOrder = 'count' | 'avg' | 'name' | number;

const byName = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const name = (b: Bar) => b.label ?? b.value;

/** The bars in an order (a new array). A number is an account's place: the values it has most of first. */
export function sortBars(bars: Bar[], order: BarOrder): Bar[] {
  const rank = (b: Bar): number => (order === 'avg' ? (b.avg ?? -1) : typeof order === 'number' ? (b.by?.[order]?.count ?? 0) : b.count);
  return [...bars].sort((a, b) => (order === 'name' ? 0 : rank(b) - rank(a) || b.count - a.count) || byName.compare(name(a), name(b)));
}

/** A score, and the hue it has. Most scores sit between 6 and 9, so most of the way from red to green is spent there. */
const SCORE_HUES: [number, number][] = [
  [1, 0],
  [5, 12],
  [6, 32],
  [7, 55],
  [8, 95],
  [9, 135],
  [10, 160],
];

/** A score's colour, 1 (red) through 6–7 (amber, yellow) to 10 (green), so a high and a low one tell apart at a glance. */
export function scoreColor(score: number | null | undefined): string {
  if (score === null || score === undefined || !Number.isFinite(score)) return 'inherit';
  const s = Math.min(10, Math.max(1, score));
  const i = Math.max(
    1,
    SCORE_HUES.findIndex(([at]) => at >= s),
  );
  const [[a, from], [b, to]] = [SCORE_HUES[i - 1], SCORE_HUES[i]];
  return `hsl(${Math.round(from + ((s - a) / (b - a)) * (to - from))} 72% 62%)`;
}

/** How alike two accounts score (−1 to 1), as a colour: opposite red, unrelated amber, the same green. */
export const alikeColor = (alike: number): string => `hsl(${Math.round(Math.min(1, Math.max(0, (alike + 0.25) / 1.25)) * 150)} 72% 62%)`;
