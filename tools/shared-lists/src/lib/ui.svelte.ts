// The view (the filters, the order, the tab), shared by the filter bar, the charts and the table: a chart's bar and
// the table's heading change the same thing.
import { defaultView, type ChartId, type FacetId, type ViewState } from './view';

export const ui = $state<{ view: ViewState; open: string }>({
  view: defaultView(),
  /** The title the table is to open on (its row's key), asked for from elsewhere; '' once it has. */
  open: '',
});

/** Goes to a title's row in the table, opened. */
export function showInTable(key: string): void {
  ui.open = key;
  ui.view.tab = 'titles';
}

/** Picks a value of a facet, or lets it go. */
export function togglePick(id: FacetId, value: string): void {
  const now = ui.view.pick[id] ?? [];
  const next = now.includes(value) ? now.filter((v) => v !== value) : [...now, value];
  if (next.length) ui.view.pick[id] = next;
  else delete ui.view.pick[id];
}

/** Either → must have it → must not → either. */
export function cycleNeed(key: string): void {
  const now = ui.view.need[key];
  if (!now) ui.view.need[key] = 'yes';
  else if (now === 'yes') ui.view.need[key] = 'no';
  else delete ui.view.need[key];
}

/** Shows what exactly these accounts all have (again: lets them go). */
export function needOnly(keys: string[]): void {
  const now = Object.keys(ui.view.need);
  const same = now.length === keys.length && keys.every((k) => ui.view.need[k] === 'yes');
  ui.view.need = same ? {} : Object.fromEntries(keys.map((k) => [k, 'yes' as const]));
  // "On every list" with two accounts picked would still ask for all the others.
  if (!same && (ui.view.min === 0 || ui.view.min > keys.length)) ui.view.min = Math.max(1, keys.length);
}

export function sortBy(column: string): void {
  if (ui.view.sortBy === column) {
    ui.view.sortDir = ui.view.sortDir === 1 ? -1 : 1;
  } else {
    ui.view.sortBy = column;
    ui.view.sortDir = column === 'title' || column === 'format' ? 1 : -1;
  }
}

/** How many filters are on, beyond how it starts. */
export function filtersOn(): number {
  const v = ui.view;
  return (
    Object.values(v.pick).reduce((n, values) => n + (values?.length ?? 0), 0) + Object.keys(v.need).length + (v.search.trim() ? 1 : 0) + (v.minAvg ? 1 : 0)
  );
}

/** Back to how the filters start, keeping the tab, the chart in focus (and the titles beside it), the names' language and the order. */
export function clearFilters(): void {
  const { tab, focus, side, lang, sortBy: by, sortDir } = ui.view;
  ui.view = { ...defaultView(), tab, focus, side, lang, sortBy: by, sortDir };
}

/** Shows one chart alone, as large as the window (again, or with '': all of them). */
export function focusChart(id: ChartId | ''): void {
  ui.view.focus = ui.view.focus === id ? '' : id;
}
