// How long ago something was, in a few words.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const some = (n: number, unit: string): string => `${n} ${unit}${n === 1 ? '' : 's'} ago`;

/** "just now", "5 minutes ago", "3 hours ago", "yesterday", "6 days ago", "3 weeks ago", "5 months ago", "2 years ago". */
export function ago(then: number, now = Date.now()): string {
  const gone = now - then;
  // (A clock that was set back, too.)
  if (gone < MINUTE) return 'just now';
  if (gone < HOUR) return some(Math.floor(gone / MINUTE), 'minute');
  if (gone < DAY) return some(Math.floor(gone / HOUR), 'hour');
  const days = Math.floor(gone / DAY);
  if (days === 1) return 'yesterday';
  if (days < 14) return some(days, 'day');
  if (days < 60) return some(Math.floor(days / 7), 'week');
  if (days < 365) return some(Math.floor(days / 30.44), 'month');
  return some(Math.max(1, Math.floor(days / 365.25)), 'year');
}

/** Read long enough ago that the lists have likely changed since. */
export const stale = (then: number, now = Date.now()): boolean => now - then >= DAY;
