// The number pad in an RPG round: with NumLock off its keys move the party (8 up, 3 down and right…, 5 regroups); with
// NumLock on they're digits, picking players as the row's digits do. Read by the key's place (`code`) and the NumLock
// state the browser reports (Chromium reports it; a keyboard with no NumLock reports it off). Pure: numpad.test.ts.
import type { Dir8 } from '../lib/model';

const PAD: Record<string, Dir8> = { Numpad8: 'n', Numpad9: 'ne', Numpad6: 'e', Numpad3: 'se', Numpad2: 's', Numpad1: 'sw', Numpad4: 'w', Numpad7: 'nw' };

/** What a number-pad key does to the party: a way to move, 'regroup' (5), or nothing (NumLock on, or not the pad). */
export function padMove(e: Pick<KeyboardEvent, 'code' | 'getModifierState'>): Dir8 | 'regroup' | undefined {
  if (!(e.code in PAD) && e.code !== 'Numpad5') return undefined;
  if (e.getModifierState('NumLock')) return undefined;
  return e.code === 'Numpad5' ? 'regroup' : PAD[e.code];
}
