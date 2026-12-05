// What a mid-show change in ⚖ Rules, 📺 On stream or a buzzer setting is called as a 📜 Log step (Ctrl+Z on the game
// screen takes it back). Pure: unit-tested in settingwords.test.ts.
import type { GameSettings } from '../lib/model';
import type { BuzzSettingKey } from './BuzzerOptions.svelte';

const onOff = (v: unknown): string => (v ? 'on' : 'off');

/** A ⚖ Rules change: "⚖ Allow negative scores: on". */
export const ruleStep = (what: string, value: string): string => `⚖ ${what}: ${value}`;

/** A ⚖ Rules tick: "⚖ Allow negative scores: on". */
export const ruleTick = (what: string, on: boolean): string => ruleStep(what, onOff(on));

/** A 📺 On stream change, named as its own words name it ("📺 Be right back card text “Snack break”"). */
export const streamStep = (label: string): string => `📺 ${label}`;

/** A buzzer setting changed, with what it is now: "📱 New players from their phone: on". */
export function buzzStep<K extends BuzzSettingKey>(key: K, value: GameSettings[K]): string {
  switch (key) {
    case 'buzzArm':
      return `📱 Open the buzzers: ${value === 'host' ? 'when I press U' : 'when the clue opens'}`;
    case 'phoneJoin':
      return `📱 New players from their phone: ${onOff(value)}`;
    case 'phoneColorsOff':
      // (Set: players don't pick their color.)
      return `📱 Players pick their color on their phone: ${onOff(!value)}`;
    case 'earlyBuzzLock':
      return `📱 Early buzz wait: ${typeof value === 'number' ? value : 1} s`;
    case 'buzzTeams':
      return `📱 Teams: ${onOff(value)}`;
    default:
      return `📱 Buzzer mode: ${onOff(value)}`;
  }
}
