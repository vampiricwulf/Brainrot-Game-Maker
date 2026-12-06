import JSZip from 'jszip';
import { describe, expect, it, vi } from 'vitest';
import { buildPack, CUT_OFF, MAX_PACK_READ, readGameFile, storeFiles, TOO_BIG_PACK } from './pack';
import { buildZip } from './zipwrite';
import { getBlob, registerBlob } from './media.svelte';
import { newGame, newRound, type Game, type MediaRef } from './model';

vi.spyOn(console, 'warn').mockImplementation(() => {});

const pic = (id: string): MediaRef => ({ id, name: `${id}.png`, mime: 'image/png', size: 3, kind: 'image' });

async function packFile(game: Game, files: Record<string, string>): Promise<File> {
  const z = new JSZip();
  z.file('game.json', JSON.stringify(game));
  for (const [path, text] of Object.entries(files)) z.file(path, text);
  return new File([await z.generateAsync({ type: 'blob' })], 'Game.brainrot');
}

describe('opening a game file', () => {
  it('holds its files until they are stored, and gives a file that differs from the one here a new id', async () => {
    const g = newGame();
    g.media = [pic('changed'), pic('same'), pic('fresh')];
    const r = newRound('R', 1);
    r.categories[0].image = 'changed';
    g.rounds.push(r);
    // The game in the editor replaced "changed" since this file was saved.
    const mine = new Blob(['newer']);
    registerBlob('changed', mine);
    registerBlob('same', new Blob(['same']));
    const file = await packFile(g, { 'media/changed.png': 'older', 'media/same.png': 'same', 'media/fresh.png': 'fresh' });

    const read = await readGameFile(file);
    // Nothing stored yet: the game open now shows what it showed.
    expect(getBlob('changed')).toBe(mine);
    expect(getBlob('fresh')).toBeUndefined();
    const copy = read.game.media[0].id;
    expect(copy).not.toBe('changed');
    expect([...read.copies]).toEqual([copy]);
    const round = read.game.rounds[0];
    expect('categories' in round && round.categories[0].image).toBe(copy);
    // The same file isn't stored again.
    expect(read.files.map(([id]) => id)).toEqual([copy, 'fresh']);

    await storeFiles(read);
    expect(await getBlob(copy)!.text()).toBe('older');
    expect(await getBlob('fresh')!.text()).toBe('fresh');
    expect(getBlob('changed')).toBe(mine);
  });
});

describe('game packs', () => {
  const game = () => {
    const g = newGame();
    g.title = 'Packed';
    g.rounds.push(newRound('R', 1));
    return g;
  };

  it('writes game.json compact and deflated, and opens it again', async () => {
    const g = game();
    const { blob } = await buildPack(g);
    const zip = await JSZip.loadAsync(await blob.arrayBuffer(), { checkCRC32: true });
    const text = await zip.file('game.json')!.async('string');
    expect(text).toBe(JSON.stringify(g));
    // (Method 8: deflated.)
    expect(new DataView(await blob.arrayBuffer()).getUint16(8, true)).toBe(8);
    const read = await readGameFile(new File([blob], 'Packed.brainrot'));
    expect(read.game.title).toBe('Packed');
    expect(read.game.rounds).toHaveLength(1);
  });

  it('a 🎲 Roll dice button linked to dice renamed since says their name now in game.json, for an older app (MERGES-3-SPEC §4.3)', async () => {
    const g = game();
    const roll = { id: 'b', do: 'dice' as const, dice: 'Fate dice', diceId: 'fate' };
    const typed = { id: 't', do: 'dice' as const, dice: '2d6' };
    const gone = { id: 'g', do: 'dice' as const, dice: 'Gone', diceId: 'gone' };
    g.dice = [
      {
        id: 'fate',
        name: 'Chaos dice',
        showTotal: true,
        dice: [{ id: 'die', sides: 1, count: 1, customFaces: [{ label: '1', actions: [roll, typed, gone] }] }],
      },
    ];
    const before = JSON.stringify(g);
    const { blob } = await buildPack(g);
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const saved = JSON.parse(await zip.file('game.json')!.async('string')) as Game;
    expect(saved.dice[0].dice[0].customFaces![0].actions).toEqual([{ ...roll, dice: 'Chaos dice' }, typed, gone]);
    // (The game itself is left as it is: a change there would be no step.)
    expect(JSON.stringify(g)).toBe(before);
  });

  it('still opens an older pack, its game.json stored and indented', async () => {
    const g = game();
    const { blob } = await buildZip([{ name: 'game.json', data: new Blob([JSON.stringify(g, null, 2)]) }]);
    expect(new DataView(await blob.arrayBuffer()).getUint16(8, true)).toBe(0);
    const read = await readGameFile(new File([blob], 'Old.brainrot'));
    expect(read.game.title).toBe('Packed');
    expect(read.game.rounds).toHaveLength(1);
  });

  /** The pack's bytes with the first `from` in them changed to `to` (as long), like a file damaged on the way. */
  const damage = async (blob: Blob, from: string, to: string) => {
    const b = new Uint8Array(await blob.arrayBuffer());
    const at = new TextDecoder('latin1').decode(b).indexOf(from);
    expect(at).toBeGreaterThan(0);
    b.set(new TextEncoder().encode(to), at);
    return b;
  };

  it('opens a pack with a damaged media file, leaving that file out (so it shows as missing)', async () => {
    const g = game();
    g.media = [pic('ok'), pic('bad')];
    const { blob } = await buildZip([
      { name: 'game.json', data: new Blob([JSON.stringify(g)]) },
      { name: 'media/ok.png', data: new Blob(['fine bytes']) },
      { name: 'media/bad.png', data: new Blob(['good bytes']) },
    ]);
    const read = await readGameFile(new File([await damage(blob, 'good bytes', 'gone bytes')], 'Packed.brainrot'));
    expect(read.game.media.map((m) => m.id)).toEqual(['ok', 'bad']);
    expect(read.files.map(([id]) => id)).toEqual(['ok']);
  });

  it('an older pack with two files of the same name with no extension opens with both', async () => {
    const g = game();
    // (Live Drive links were all named this before names were kept apart, and kept it once stored in the game.)
    g.media = ['m_a', 'm_b'].map((id) => ({ ...pic(id), name: 'Google Drive picture' }));
    const file = await packFile(g, { 'media/m_a.google drive picture': 'a', 'media/m_b.google drive picture': 'b' });
    const read = await readGameFile(file);
    expect(read.game.media[1].name).not.toBe('Google Drive picture');
    expect(read.files.map(([id]) => id)).toEqual(['m_a', 'm_b']);
  });

  it('a hand-made pack listing two files with one id keeps the first, with its own file', async () => {
    const g = game();
    g.media = [pic('m'), { ...pic('m'), name: 'other.jpg', mime: 'image/jpeg' }];
    const read = await readGameFile(await packFile(g, { 'media/m.png': 'first', 'media/m.jpg': 'second' }));
    expect(read.game.media.map((m) => m.name)).toEqual(['m.png']);
    expect(read.files.map(([id]) => id)).toEqual(['m']);
    expect(await read.files[0][1].text()).toBe('first');
  });

  it('a damaged game.json is a damaged file: "incomplete", not a game with junk in it', async () => {
    const g = game();
    const { blob } = await buildZip([{ name: 'game.json', data: new Blob([JSON.stringify(g)]) }]);
    await expect(readGameFile(new File([await damage(blob, '"Packed"', '"Pecked"')], 'Packed.brainrot'))).rejects.toThrow(CUT_OFF);
  });

  it('goes by what a file is, not its name: a game named .brainrot, a pack named .json', async () => {
    const g = game();
    expect((await readGameFile(new File([JSON.stringify(g)], 'Packed.brainrot'))).game.title).toBe('Packed');
    const { blob } = await buildPack(g);
    expect((await readGameFile(new File([blob], 'Packed.json'))).game.title).toBe('Packed');
  });

  it('a pack too big to read says so, not that it is incomplete', async () => {
    const { blob } = await buildPack(game());
    const cut = (await blob.arrayBuffer()).slice(0, 40);
    await expect(readGameFile(new File([cut], 'Packed.brainrot'))).rejects.toThrow(CUT_OFF);
    // (As big as a browser can't read in one piece: it fails to read, whole or not.)
    const big = new File([cut], 'Big.brainrot');
    Object.defineProperty(big, 'size', { value: MAX_PACK_READ });
    await expect(readGameFile(big)).rejects.toThrow(TOO_BIG_PACK);
  });

  it('an empty file says it is empty, not that it is no game', async () => {
    // (A copy or download that failed often leaves a 0-byte file with the game's name.)
    for (const name of ['Packed.brainrot', 'Old.jbr', 'Quiz.html', 'Quiz.json'])
      await expect(readGameFile(new File([], name))).rejects.toThrow(/^This file is empty: /);
  });

  it("this app's page cut off before its game is incomplete; another page has no game", async () => {
    const page = '<!doctype html><html><head><title>Quiz · Brainrot Games Maker</title></head><body><script>var a = 1;';
    await expect(readGameFile(new File([page], 'Quiz.html'))).rejects.toThrow(CUT_OFF);
    // (Named .json: what it is decides.)
    await expect(readGameFile(new File([page], 'Quiz.json'))).rejects.toThrow(CUT_OFF);
    await expect(readGameFile(new File(['<!doctype html><html><body>hi</body></html>'], 'x.html'))).rejects.toThrow(/no game inside/);
  });
});
