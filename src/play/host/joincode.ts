// The 📱 chip's pop-up (PhoneChip): whether it may print the buzzer room's join code.

import type { GameSettings } from '../../lib/model';

/**
 * In one window (no audience window) the host panel is on stream, and so is the 📱 pop-up in it: with the join code
 * hidden from the stream (the pre-game tick "Show the phone buzzers' join code in a corner…" off), it says "••••" in
 * place of the code. 📋 Copy link still copies the link (off stream). With an audience window the panel is the host's
 * own, and the code shows.
 */
export function joinCodeMasked(settings: Pick<GameSettings, 'stream'>, audienceOpen: boolean): boolean {
  return !audienceOpen && !!settings.stream?.hideJoinCode;
}

/** What the pop-up shows in place of a masked code. */
export const MASKED_CODE = '••••';
