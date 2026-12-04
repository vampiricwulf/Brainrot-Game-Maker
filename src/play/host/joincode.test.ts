import { describe, expect, it } from 'vitest';
import { joinCodeMasked } from './joincode';

describe('the 📱 pop-up’s join code', () => {
  it('in one window with the code hidden from the stream: masked', () => {
    expect(joinCodeMasked({ stream: { hideJoinCode: true } }, false)).toBe(true);
  });

  it('shown with the code on stream, or with an audience window (the panel is off stream)', () => {
    expect(joinCodeMasked({}, false)).toBe(false);
    expect(joinCodeMasked({ stream: {} }, false)).toBe(false);
    expect(joinCodeMasked({ stream: { hideJoinCode: true } }, true)).toBe(false);
    expect(joinCodeMasked({}, true)).toBe(false);
  });
});
