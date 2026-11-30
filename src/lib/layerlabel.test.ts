import { describe, expect, it } from 'vitest';
import { editWords, itemsNamed, kindIcon, layerIcon, layerLabel } from './layerlabel';
import { newAudioEl, newEmbedEl, newGame, newImageEl, newShapeEl, newTextEl, newVideoEl, type ShapeEl } from './model';

describe('itemsNamed', () => {
  const game = newGame();
  it('names one item by its kind and label', () => {
    expect(itemsNamed([newShapeEl('ellipse')], game)).toBe('shape “Ellipse”');
    expect(itemsNamed([newTextEl('Who is this?\nsecond line')], game)).toBe('text box “Who is this?”');
  });
  it('counts several of a kind, and calls a mix items', () => {
    expect(itemsNamed([newShapeEl('rect'), newShapeEl('line')], game)).toBe('2 shapes');
    expect(itemsNamed([newTextEl('A'), newShapeEl('rect'), newShapeEl('line')], game)).toBe('3 items');
  });
});

describe('a freehand line', () => {
  const game = newGame();
  it('is “Freehand line” (closed, “Freehand shape”), never “Drawing”, which a Drawpad picture is', () => {
    const line: ShapeEl = {
      ...newShapeEl('path'),
      points: [
        [0, 0],
        [1, 1],
      ],
    };
    expect(layerLabel(line, game)).toBe('Freehand line');
    expect(layerLabel({ ...line, closed: true }, game)).toBe('Freehand shape');
    expect(itemsNamed([line], game)).toBe('shape “Freehand line”');
    expect(layerLabel({ ...newImageEl('m1', 100, 100), name: 'Drawing' }, game)).toBe('Drawing');
  });
});

describe('a YouTube video set to Sound only', () => {
  it('says so in its layer name', () => {
    const game = newGame();
    const yt = newEmbedEl('https://youtu.be/dQw4w9WgXcQ', 'youtube');
    expect(layerLabel(yt, game)).toBe('YouTube');
    expect(layerLabel({ ...yt, soundOnly: true }, game)).toBe('YouTube (sound only)');
    // On a 🤫 card it isn't used (a phone plays it in YouTube's own player), so it doesn't say so there.
    expect(layerLabel({ ...yt, soundOnly: true }, game, true)).toBe('YouTube');
  });
});

describe('a layer’s icon', () => {
  it('is 🎞️ for a video file, ▶️ for an online video and 🌐 for a file kept as a link', () => {
    expect(layerIcon(newVideoEl('v1'))).toBe('🎞️');
    for (const site of ['youtube', 'drive', 'streamable'] as const) expect(layerIcon(newEmbedEl('https://example.test/x', site))).toBe('▶️');
    for (const file of ['remoteVideo', 'remoteAudio', 'remoteImage'] as const) expect(kindIcon(newEmbedEl('https://example.test/x', file))).toBe('🌐');
  });
});

describe('editWords', () => {
  it('names what opens each kind of item, as the menu and the bar say it', () => {
    expect(editWords(newTextEl('Hi'))).toBe('✎ Edit text');
    expect(editWords(newImageEl('m1', 100, 100))).toBe('✎ Edit image…');
    expect(editWords(newVideoEl('v1'), 'on')).toBe('✎ Edit video…');
    expect(editWords(newAudioEl('a1'), 'busy')).toBe('✎ Edit sound…');
    expect(editWords(newVideoEl('v1'))).toBe('✎ Edit the part it plays');
    expect(editWords(newEmbedEl('https://youtu.be/x', 'youtube'))).toBe('✎ Edit link');
    expect(editWords(newShapeEl('rect'))).toBe('✎ Edit fill');
    expect(editWords(newShapeEl('arrow'))).toBe('✎ Edit color');
    expect(editWords({ ...newShapeEl('path'), points: [] })).toBe('✎ Edit color');
    expect(editWords({ ...newShapeEl('path'), points: [], closed: true })).toBe('✎ Edit fill');
    expect(editWords({ ...newShapeEl('rect'), hotspot: true })).toBeNull();
  });
});

describe('where viewers see the window (quiet)', () => {
  const game = newGame();
  game.media.push(
    { id: 'p', name: 'answer-key.png', mime: 'image/png', size: 1, kind: 'image' },
    { id: 'v', name: 'spoiler.mp4', mime: 'video/mp4', size: 1, kind: 'video' },
    { id: 's', name: 'the-song.mp3', mime: 'audio/mpeg', size: 1, kind: 'audio' },
  );
  const [pic, vid, snd] = [newImageEl('p', 100, 100), newVideoEl('v'), newAudioEl('s')];
  it('names a picture, video or sound by what it is, never by its file', () => {
    expect(layerLabel(pic, game)).toBe('answer-key.png');
    expect([pic, vid, snd].map((el) => layerLabel(el, game, false, true))).toEqual(['Picture', 'Video', 'Sound']);
    expect(itemsNamed([pic], game, false, 'items', true)).toBe('image “Picture”');
    expect(itemsNamed([vid], game)).toBe('video “spoiler.mp4”');
  });
  it('keeps a name the host gave it, and every other kind as it is', () => {
    expect(layerLabel({ ...pic, name: 'Map' }, game, false, true)).toBe('Map');
    expect(layerLabel(newTextEl('Hello'), game, false, true)).toBe('Hello');
    expect(layerLabel(newShapeEl('rect'), game, false, true)).toBe('Rectangle');
  });
});
