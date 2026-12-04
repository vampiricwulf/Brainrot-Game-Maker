// ▶ Play's 📺 On stream fold, closed: what's set, on its line ("📺 On stream · “Starting soon” card · Be right back card ·
// captions on"). Pure: streamgist.test.ts.
import type { GameSettings } from '../lib/model';

/** Words the host typed, short enough for the line ("Back in a sec, cha…"). */
const short = (t: string, most = 24) => (t.length > most ? `${t.slice(0, most - 1).trimEnd()}…` : t);

/**
 * Each part of the On stream options as it's set: the two cards (their own words when typed), a countdown running, the
 * captions, the question over the answers, the join code hidden (with phone buzzers on), Reduce motion (or, off, that the stage still moves while the
 * computer asks for less motion: `osMotion`). Only what isn't the default is named beyond the two cards. In one window
 * (`showIt`), the Starting soon card is followed by "📺 Show it": the fold's 📺 Show the Starting soon card.
 */
export function streamGist(
  stream: NonNullable<GameSettings['stream']>,
  o: { countdown?: string; phones?: boolean; rpg?: boolean; reduceMotion?: boolean; osMotion?: boolean; showIt?: boolean } = {},
): string {
  const soon = stream.soonText?.trim();
  const cover = stream.coverText?.trim();
  return [
    soon ? `“${short(soon)}”` : '“Starting soon” card',
    // (One window: the fold has 📺 Show the Starting soon card, its first line.)
    ...(o.showIt ? ['📺 Show it'] : []),
    ...(o.countdown ? [`countdown ${o.countdown}`] : []),
    cover ? `cover “${short(cover)}”` : 'Be right back card',
    ...(stream.clueCaption || (o.rpg && stream.placeCaption) ? ['captions on'] : []),
    ...(stream.questionOnAnswer ? ['question over answers'] : []),
    ...(o.phones && stream.hideJoinCode ? ['join code hidden'] : []),
    ...(o.reduceMotion ? ['reduce motion'] : o.osMotion ? ['full motion, though your computer asks for less'] : []),
  ].join(' · ');
}
