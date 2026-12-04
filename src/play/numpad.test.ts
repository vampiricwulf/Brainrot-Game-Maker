import { describe, expect, it } from 'vitest';
import { padMove } from './numpad';

const key = (code: string, numLock: boolean) => ({ code, getModifierState: (m: string) => m === 'NumLock' && numLock });

describe('the number pad in an RPG round', () => {
  it('with NumLock off moves the party (5 regroups)', () => {
    expect(['Numpad8', 'Numpad9', 'Numpad6', 'Numpad3', 'Numpad2', 'Numpad1', 'Numpad4', 'Numpad7'].map((c) => padMove(key(c, false)))).toEqual([
      'n',
      'ne',
      'e',
      'se',
      's',
      'sw',
      'w',
      'nw',
    ]);
    expect(padMove(key('Numpad5', false))).toBe('regroup');
  });

  it('with NumLock on does nothing to the party: its digits pick players, as everywhere', () => {
    for (const c of ['Numpad2', 'Numpad5', 'Numpad8']) expect(padMove(key(c, true))).toBeUndefined();
  });

  it('other keys are none of its business', () => {
    for (const c of ['Digit2', 'ArrowUp', 'NumpadEnter', 'NumpadAdd']) expect(padMove(key(c, false))).toBeUndefined();
  });
});
