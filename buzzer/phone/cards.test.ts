import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CardMedia, PhoneCard } from '../../src/lib/buzzproto';
import {
  arrivedLine,
  bigWords,
  brokenLine,
  cardBuild,
  cardHead,
  cardSame,
  cardsLine,
  comingLine,
  filesIn,
  FRAME_ORIGINS,
  isGif,
  lateLine,
  mediaName,
  missingLine,
  pctOf,
  playerSrc,
  readCardFile,
  retryAfter,
  roleLine,
  shownKind,
  waitLine,
} from './cards';

const DRIVE = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const FILE = 'a'.repeat(64);

describe('the phone’s players for a card’s embeds', () => {
  it('frames YouTube’s no-cookie player, started by the tap that makes it, from the card’s times or the link’s', () => {
    expect(playerSrc({ kind: 'embed', site: 'youtube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' })).toEqual({
      src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0&autoplay=1',
      title: 'YouTube video',
    });
    expect(playerSrc({ kind: 'embed', site: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ?t=90' })?.src).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0&autoplay=1&start=90',
    );
    expect(playerSrc({ kind: 'embed', site: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ?t=90', start: 12, end: 20 })?.src).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0&autoplay=1&start=12&end=20',
    );
  });

  it('frames Drive’s and Streamable’s players as the app does on a slide', () => {
    expect(playerSrc({ kind: 'embed', site: 'drive', url: `https://drive.google.com/file/d/${DRIVE}/view?usp=sharing` })).toEqual({
      src: `https://drive.google.com/file/d/${DRIVE}/preview`,
      title: 'Google Drive video',
    });
    expect(playerSrc({ kind: 'embed', site: 'streamable', url: 'https://streamable.com/abc12' })).toEqual({
      src: 'https://streamable.com/e/abc12?autoplay=1',
      title: 'Streamable video',
    });
  });

  it('frames nothing else: other links, a site that doesn’t match, http, a user name in the link', () => {
    expect(playerSrc({ kind: 'embed', site: 'youtube', url: 'https://example.com/watch?v=dQw4w9WgXcQ' })).toBeNull();
    expect(playerSrc({ kind: 'embed', site: 'youtube', url: `https://drive.google.com/file/d/${DRIVE}/view` })).toBeNull();
    expect(playerSrc({ kind: 'embed', site: 'drive', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' })).toBeNull();
    expect(playerSrc({ kind: 'embed', site: 'youtube', url: 'http://www.youtube.com/watch?v=dQw4w9WgXcQ' })).toBeNull();
    expect(playerSrc({ kind: 'embed', site: 'streamable', url: 'https://me:pw@streamable.com/abc12' })).toBeNull();
    expect(playerSrc({ kind: 'embed', site: 'youtube', url: 'javascript:alert(1)' })).toBeNull();
  });

  it('every frame it makes is on the page’s content policy, which limits only pictures, media and frames', () => {
    const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
    const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] ?? '';
    const rules = Object.fromEntries(
      policy
        .split(';')
        .map((r) => r.trim().split(/\s+/))
        .map(([k, ...v]) => [k, v]),
    );
    expect(Object.keys(rules).sort()).toEqual(['frame-src', 'img-src', 'media-src']);
    expect(rules['frame-src'].sort()).toEqual([...FRAME_ORIGINS].sort());
    // (data: for the page's own icon; blob: for card files.)
    expect(rules['img-src']).toEqual(expect.arrayContaining(['https:', 'blob:', 'data:']));
    expect(rules['media-src']).toEqual(expect.arrayContaining(['https:', 'blob:']));
    expect(rules['media-src']).not.toContain('data:');
    for (const m of [
      { kind: 'embed', site: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ' },
      { kind: 'embed', site: 'drive', url: `https://drive.google.com/open?id=${DRIVE}` },
      { kind: 'embed', site: 'streamable', url: 'https://streamable.com/xyz9' },
    ] as const)
      expect(FRAME_ORIGINS.some((o) => playerSrc(m)!.src.startsWith(`${o}/`))).toBe(true);
  });
});

describe('a card’s lines', () => {
  it('says who can see it, and its part', () => {
    expect(cardHead({})).toBe('🤫 Only you can see this');
    expect(cardHead({ team: true })).toBe('🤫 Only your team can see this');
    // Sent to others too: never who, only that it isn't theirs alone.
    expect(cardHead({ shared: true })).toBe('🤫 Only you and the others the host chose can see this');
    expect(cardHead({ team: true, shared: true })).toBe('🤫 Only your team and the others the host chose can see this');
    expect(roleLine('Describer')).toBe('You’re the Describer');
  });

  it('draws a card again only when its words or cover change, and knows it back under a new id', () => {
    const c: PhoneCard = {
      id: 'pc:c1:1:1',
      open: true,
      role: 'Describer',
      hint: 'Describe it to Ann',
      title: 'SHREK',
      text: 'An ogre',
      shared: true,
      media: [{ kind: 'image', url: 'https://a.test/x.png' }],
    };
    // Who can see it, its part, its hint, its pictures, the answer going up: changed in place (a player isn't reset).
    for (const d of [{ shared: false }, { team: true }, { role: 'Guesser' }, { hint: 'Describe it to Annie' }, { media: [] }, { open: false }])
      expect(cardBuild({ ...c, ...d })).toBe(cardBuild(c));
    for (const d of [{ title: 'FIONA' }, { text: 'A princess' }, { tap: false }]) expect(cardBuild({ ...c, ...d })).not.toBe(cardBuild(c));
    // ↻ Send again: a new id, the same card (the answer going up doesn't change it either).
    expect(cardSame({ ...c, id: 'pc:c1:1:2' })).toBe(cardSame(c));
    expect(cardSame({ ...c, open: false })).toBe(cardSame(c));
    // Anything it shows that's different (a picture swapped too): a card of its own.
    for (const d of [
      { shared: false },
      { role: 'Guesser' },
      { hint: 'Describe it to Annie' },
      { title: 'FIONA' },
      { media: [{ kind: 'image', url: 'https://a.test/y.png' }] },
    ] as Partial<PhoneCard>[])
      expect(cardSame({ ...c, ...d })).not.toBe(cardSame(c));
  });

  it('shows up to three short words huge', () => {
    expect(bigWords('Shrek')).toBe(true);
    expect(bigWords('  The Lion King ')).toBe(true);
    expect(bigWords('Four words in here')).toBe(false);
    expect(bigWords('Supercalifragilisticexpialidocious and more')).toBe(false);
    expect(bigWords('Two\nlines')).toBe(false);
    expect(bigWords(' ')).toBe(false);
  });

  it('names each item for a screen reader, and says what’s coming, what won’t and what didn’t load', () => {
    expect(mediaName({ kind: 'image', url: 'https://a.test/x.png' })).toBe('Picture');
    expect(mediaName({ kind: 'image', url: 'https://a.test/x.png', name: 'The ogre' })).toBe('The ogre');
    expect(mediaName({ kind: 'audio', pending: true })).toBe('Sound');
    expect(comingLine('image')).toBe('🖼️ Picture coming…');
    expect(comingLine('video')).toBe('🎞️ Video coming…');
    expect(missingLine('image')).toBe('🖼️ The host will show you this picture');
    expect(missingLine('audio')).toBe('🔊 The host will show you this sound');
    expect(brokenLine('embed')).toBe('▶️ This video didn’t load. Ask the host to show you.');
    expect(arrivedLine('image')).toBe('Your picture is here');
  });

  it('a big file on its way says how much has come; a small one, or one that didn’t say its length, doesn’t', () => {
    const MB = 1024 * 1024;
    expect(waitLine('video', 40 * MB * 0.4, 40 * MB)).toBe('🎞️ Video coming… 40%');
    expect(waitLine('audio', 5 * MB, 5 * MB)).toBe('🔊 Sound coming… 100%');
    expect(waitLine('image', 0, 4 * MB + 1)).toBe('🖼️ Picture coming… 0%');
    // (Whole percents, never more than there is.)
    expect(pctOf(10 * MB - 1, 10 * MB)).toBe(99);
    expect(pctOf(11 * MB, 10 * MB)).toBe(100);
    expect(waitLine('video', 1 * MB, 4 * MB)).toBe('🎞️ Video coming…');
    expect(waitLine('video', 30 * MB, 0)).toBe('🎞️ Video coming…');
    expect(waitLine('video')).toBe('🎞️ Video coming…');
  });

  it('tells a GIF by its type, or a link’s name', () => {
    expect(isGif({ kind: 'image', file: FILE, mime: 'image/gif' })).toBe(true);
    expect(isGif({ kind: 'image', file: FILE, mime: 'image/webp' })).toBe(false);
    expect(isGif({ kind: 'image', url: 'https://media.tenor.com/x/dance.GIF?raw=1' })).toBe(true);
    expect(isGif({ kind: 'image', url: 'https://a.test/x.png#a.gif' })).toBe(false);
    expect(isGif({ kind: 'video', url: 'https://a.test/x.gif' })).toBe(false);
    expect(isGif({ kind: 'image', pending: true })).toBe(false);
  });

  it('takes a GIF sent as a video (the host’s smaller copy) for the picture it shows as', () => {
    const copy: CardMedia = { kind: 'video', file: FILE, mime: 'video/webm', gif: true };
    expect(isGif(copy)).toBe(true);
    expect(shownKind(copy)).toBe('image');
    expect(mediaName(copy)).toBe('Picture');
    expect(mediaName({ ...copy, name: 'The dance' })).toBe('The dance');
    expect(shownKind({ kind: 'video', file: FILE, mime: 'video/webm' })).toBe('video');
  });

  it('counts the cards for a screen reader, and the ones this phone joined too late for', () => {
    expect(cardsLine([])).toBe('');
    expect(cardsLine([{}])).toBe('A card only you can see');
    expect(cardsLine([{ team: true }, { team: true }])).toBe('2 cards only your team can see');
    // In a team game a card can go to one person on the team (a captain's, the describer's): that's “you”, as its
    // heading says, and so is a mix of the two.
    expect(cardsLine([{ team: false }])).toBe('A card only you can see');
    expect(cardsLine([{ team: true }, {}])).toBe('2 cards only you can see');
    expect(cardsLine([{ shared: true }])).toBe('A card the host sent to you and others');
    expect(cardsLine([{ team: true, shared: true }, { team: true }])).toBe('2 cards the host sent to your team and others');
    expect(lateLine(0, false)).toBe('');
    expect(lateLine(1, false)).toBe('A card went to you before this phone joined. Ask the host to send it again.');
    expect(lateLine(3, false)).toBe('3 cards went to you before this phone joined. Ask the host to send them again.');
    expect(lateLine(2, true)).toBe('2 cards went to your team before this phone joined. Ask the host to send them again.');
  });
});

describe('card files on the phone', () => {
  it('keeps the files its cards use, each once', () => {
    const card = (id: string, media: CardMedia[]): PhoneCard => ({ id, open: true, media });
    const other = 'b'.repeat(64);
    expect([
      ...filesIn([
        card('1', [
          { kind: 'image', file: FILE, mime: 'image/png' },
          { kind: 'image', pending: true },
          { kind: 'video', url: 'https://a.test/v.mp4' },
        ]),
        card('2', [
          { kind: 'image', file: FILE, mime: 'image/png' },
          { kind: 'audio', file: other, mime: 'audio/mpeg' },
        ]),
        { id: '3', open: true },
        // (Not a file id: never fetched.)
        card('4', [{ kind: 'image', file: '../../x', mime: 'image/png' }]),
      ]),
    ]).toEqual([FILE, other]);
    expect(filesIn([]).size).toBe(0);
  });

  it('tries a download again after a moment’s 404, too many requests, a server error or no network, a few times only', () => {
    expect(retryAfter(404, 1)).toBe(1500);
    expect(retryAfter(404, 2)).toBeNull();
    expect(retryAfter(429, 1)).toBe(1500);
    expect(retryAfter(503, 2)).toBe(4000);
    expect(retryAfter(null, 3)).toBe(10_000);
    expect(retryAfter(null, 4)).toBeNull();
    expect(retryAfter(401, 1)).toBeNull();
    expect(retryAfter(415, 1)).toBeNull();
    // (A body that broke off partway counts as no network.)
    expect(retryAfter(null, 1)).toBe(1500);
  });

  it('reads a file to its end, and throws when its body breaks off or ends short of its Content-Length', async () => {
    const bytes = (n: number) => new Uint8Array(n).fill(7);
    const stream = (chunks: Uint8Array[], fail = false) =>
      new ReadableStream<Uint8Array>({
        start(c) {
          for (const x of chunks) c.enqueue(x);
          if (fail) c.error(new Error('cut'));
          else c.close();
        },
      });
    const seen: [number, number][] = [];
    const res = new Response(stream([bytes(3), bytes(4)]), { headers: { 'Content-Type': 'image/png', 'Content-Length': '7' } });
    const whole = await readCardFile(res, (got, total) => seen.push([got, total]));
    expect(whole.size).toBe(7);
    expect(whole.type).toBe('image/png');
    expect(seen).toEqual([
      [3, 7],
      [7, 7],
    ]);
    await expect(readCardFile(new Response(stream([bytes(3)], true), { headers: { 'Content-Length': '7' } }))).rejects.toThrow();
    await expect(readCardFile(new Response(stream([bytes(3)]), { headers: { 'Content-Length': '7' } }))).rejects.toThrow();
    // No length to check (or a compressed body's, which isn't the file's): what came is the file.
    expect((await readCardFile(new Response(stream([bytes(3)])))).size).toBe(3);
    expect((await readCardFile(new Response(stream([bytes(3)]), { headers: { 'Content-Length': '7', 'Content-Encoding': 'gzip' } }))).size).toBe(3);
  });
});
