import { describe, expect, it } from 'vitest';
import { clearOf, joinSpot } from './joinspot';
import { newImageEl, newTextEl, textSlide, type Slide } from './model';

/** A slide with text boxes at these places. */
function slide(...boxes: [number, number, number, number][]): Slide {
  const s = textSlide();
  s.elements = boxes.map(([x, y, w, h]) => Object.assign(newTextEl('Words'), { x, y, w, h }));
  return s;
}

describe('joinSpot (the join code on a slide)', () => {
  it('goes bottom right when nothing is there, else the next free corner', () => {
    expect(joinSpot(slide([200, 300, 1520, 400]))).toEqual({ corner: 'br', small: false });
    expect(joinSpot(slide([1200, 800, 700, 260]))).toEqual({ corner: 'tr', small: false });
    expect(joinSpot(slide([1200, 800, 700, 260], [1200, 0, 700, 300]))).toEqual({ corner: 'tl', small: false });
  });

  it('shrinks to just the code where only that fits, and stays off when every corner has something', () => {
    // Text over all but the bottom, leaving 140px free at the bottom: not enough for the full badge.
    expect(joinSpot(slide([100, 0, 1720, 940]))).toEqual({ corner: 'br', small: true });
    expect(joinSpot(slide([0, 0, 1000, 1050], [1000, 0, 920, 1050]))).toBeNull();
  });

  it('a backdrop filling the stage, hidden text, and empty text boxes don’t count', () => {
    const s = slide();
    s.elements.push(Object.assign(newImageEl('bg'), { x: 0, y: 0, w: 1920, h: 1080 }));
    s.elements.push(Object.assign(newTextEl('secret'), { x: 1400, y: 900, w: 500, h: 180, secret: true }));
    s.elements.push(Object.assign(newTextEl('  '), { x: 1400, y: 900, w: 500, h: 180 }));
    expect(joinSpot(s)).toEqual({ corner: 'br', small: false });
  });

  it('keeps a wider corner for a wider badge (a wide board font)', () => {
    // Words just left of the usual 440 px corner: free for the usual badge, not for one 688 px wide.
    const s = slide([1220, 930, 200, 100]);
    expect(joinSpot(s)).toEqual({ corner: 'br', small: false });
    expect(joinSpot(s, [], 1, {}, 1080, { w: 688, h: 140 })).toEqual({ corner: 'tr', small: false });
  });

  it('keeps clear of the caption and the countdown band', () => {
    expect(joinSpot(slide(), [{ x: 1400, y: 950, w: 500, h: 100 }])).toEqual({ corner: 'tr', small: false });
    expect(joinSpot(slide([1500, 900, 400, 160]), [{ x: 0, y: 0, w: 1920, h: 150 }])).toEqual({ corner: 'bl', small: false });
  });

  it('a text box takes the room of its words, when measured, not of its whole frame', () => {
    // A new text box's frame is nearly the whole slide: one short line in its middle leaves every corner free.
    const s = slide([120, 90, 1680, 900]);
    expect(joinSpot(s)).toBeNull();
    expect(joinSpot(s, [], 1, { [s.elements[0].id]: { y: 380, h: 140 } })).toEqual({ corner: 'br', small: false });
    // Words filling nearly all of it: only the small badge fits, under them.
    expect(joinSpot(s, [], 1, { [s.elements[0].id]: { y: 30, h: 830 } })).toEqual({ corner: 'br', small: true });
    // A box with a fill shows its whole frame.
    Object.assign(s.elements[0], { background: { color: '#000', padding: 20, radius: 0 } });
    expect(joinSpot(s, [], 1, { [s.elements[0].id]: { y: 380, h: 140 } })).toBeNull();
  });

  it('a slide drawn smaller toward its origin (slideFit), and a multiple choice strip along the foot', () => {
    // Words across the top and across the foot: no corner free at full size.
    const s = slide([0, 0, 1920, 200], [0, 880, 1920, 200]);
    expect(joinSpot(s)).toBeNull();
    // Smaller toward the bottom (under a countdown): the top corners come free; toward the top (over a strip), the bottom.
    expect(joinSpot(s, [], 0.7)).toEqual({ corner: 'tr', small: false });
    expect(joinSpot(s, [], 0.7, {}, 0)).toEqual({ corner: 'br', small: false });
    // The strip itself takes the bottom corners.
    expect(joinSpot(s, [{ x: 0, y: 920, w: 1920, h: 160 }], 0.7, {}, 0)).toBeNull();
  });

  it('a turned item takes the room of its turned box', () => {
    // 1000×100 bar turned 90°: 100 wide, 1000 tall, centred on (1810, 540): reaches the right corners.
    const s = slide([1310, 490, 1000, 100]);
    s.elements[0].rotation = 90;
    expect(joinSpot(s)?.corner).toBe('tl');
  });
});

describe('clearOf (the countdown over a slide, which then stays full size)', () => {
  const corner = { x: 1670, y: 0, w: 250, h: 190 };
  it('a slide whose words are in the middle leaves the countdown’s corner free; a title running into it doesn’t', () => {
    const s = slide([120, 90, 1680, 900]);
    // The usual text box (its frame nearly the whole slide), its words measured in its middle.
    expect(clearOf(s, corner, { [s.elements[0].id]: { y: 400, h: 100 } })).toBe(true);
    // Its words at the top, across the whole width.
    expect(clearOf(s, corner, { [s.elements[0].id]: { y: 0, h: 120 } })).toBe(false);
    // Not measured yet: counted as clear (once measured, a slide that reaches it moves down).
    expect(clearOf(s, corner)).toBe(true);
  });

  it('a picture or shape counts by its box; a full-stage backdrop and hidden items don’t count', () => {
    const s = slide();
    s.elements.push(Object.assign(newImageEl('bg'), { x: 0, y: 0, w: 1920, h: 1080 }));
    s.elements.push(Object.assign(newTextEl('secret'), { x: 1600, y: 20, w: 300, h: 100, secret: true }));
    expect(clearOf(s, corner)).toBe(true);
    s.elements.push(Object.assign(newImageEl('logo'), { x: 1700, y: 40, w: 160, h: 120 }));
    expect(clearOf(s, corner)).toBe(false);
    // A text box with a fill counts by its frame.
    const filled = slide([1500, 100, 300, 200]);
    filled.elements[0] = Object.assign(filled.elements[0], { background: '#000' });
    expect(clearOf(filled, corner)).toBe(false);
  });

  it('counts the slide as drawn smaller over a strip of choices (toward the top middle)', () => {
    // Just under the corner at full size; drawn at 0.8 toward the top it moves up into it.
    const s = slide();
    s.elements.push(Object.assign(newImageEl('pic'), { x: 1800, y: 200, w: 100, h: 100 }));
    expect(clearOf(s, corner)).toBe(true);
    expect(clearOf(s, corner, {}, 0.8, 0)).toBe(false);
  });

  it('a covered item hidden outright (gone) is no obstacle until it’s shown; under a card or a blur it is one', () => {
    const pic = Object.assign(newImageEl('pic'), { x: 1400, y: 860, w: 480, h: 200 });
    const s = textSlide();
    s.elements = [{ ...pic, cover: { look: 'hidden' as const } }];
    expect(joinSpot(s)).toEqual({ corner: 'br', small: false });
    expect(joinSpot(s, [], 1, {}, 1080, undefined, { [`item:${pic.id}`]: true })).toEqual({ corner: 'tr', small: false });
    s.elements = [{ ...pic, cover: { look: 'card' as const } }];
    expect(joinSpot(s)).toEqual({ corner: 'tr', small: false });
    s.elements = [{ ...pic, cover: { look: 'blur' as const } }];
    expect(joinSpot(s)).toEqual({ corner: 'tr', small: false });
  });
});
