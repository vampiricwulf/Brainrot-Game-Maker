// A media slot (an item's icon, a player's picture, a sound, an open picker…) that takes a file dropped on it: it
// shows the dashed outline while a file is over it, stores the file with the game and uses it there, as one undo step.
// A file of the wrong kind is refused with a toast (it isn't added to the game).
import { editedGame, toast } from './app.svelte';
import { isGameFile, pickFile } from './fileio';
import { stepAsync } from './history.svelte';
import { ACCEPT, addMediaFile, canPlay, mediaKind, mimeFor } from './media.svelte';
import type { MediaKind } from './model';
import { checkAdded } from './shrink/checks.svelte';
import { isThemeFile } from './themefile';

export interface MediaDrop {
  /** What the slot takes. */
  kind: MediaKind | readonly MediaKind[];
  /** Use the stored file (awaited, so the file and its use are one step). */
  onpick: (id: string, kind: MediaKind) => unknown;
  disabled?: boolean;
  /**
   * Viewers see this window (one window, on stream): no toast names a file (a file name is often an answer), neither the
   * one dropped nor one of the game's with the same bytes.
   */
  quiet?: boolean;
}

const WORD: Record<MediaKind, string> = { image: 'picture', video: 'video', audio: 'sound', font: 'font' };

/** "a picture file", "a picture or video file", "a picture, video or sound file". */
export function kindWords(kinds: readonly MediaKind[]): string {
  const w = kinds.map((k) => WORD[k]);
  return `a ${w.length > 1 ? `${w.slice(0, -1).join(', ')} or ${w[w.length - 1]}` : (w[0] ?? 'media')} file`;
}

const kindsOf = (k: MediaDrop['kind']): readonly MediaKind[] => (typeof k === 'string' ? [k] : k);

/** What a file is, by its type or its name (null: nothing the game can use). */
export function fileKind(file: { name: string; type: string }): MediaKind | null {
  return mediaKind(file.name, mimeFor(file.name, file.type));
}

/**
 * A file of the wrong kind, said the way ＋ Add files… says it, wherever a file is refused: "“notes.txt” isn’t a
 * picture or video file."
 */
export const wrongFile = (name: string, kinds: MediaDrop['kind']): string => `“${name}” isn’t ${kindWords(kindsOf(kinds))}.`;

/** Why `file` can't go in a slot for `kinds`, for a toast (null: it can). */
export function refusal(file: { name: string; type: string }, kinds: MediaDrop['kind']): string | null {
  const k = fileKind(file);
  return k && kindsOf(kinds).includes(k) ? null : wrongFile(file.name, kinds);
}

/** The first of `files` that fits (else the first one, whose refusal says why). */
export const fittingFile = (files: readonly File[], kinds: MediaDrop['kind']): File | undefined => files.find((f) => !refusal(f, kinds)) ?? files[0];

export const hasFiles = (e: DragEvent): boolean => !!e.dataTransfer?.types.includes('Files');

/** A game or theme file (.brainrot, an exported .html, a .zip, a .brainrot-theme…): not media, the editor opens it. */
export const notMedia = (f: { name: string }): boolean => isGameFile(f.name) || isThemeFile(f.name);
/** A drop that brings a game or theme file: left alone (not prevented), so it goes on to the editor, which opens it. */
export const isGameDrop = (e: DragEvent): boolean => Array.from(e.dataTransfer?.files ?? []).some(notMedia);

/** Store `file` and hand it to the slot, as one undo step. False when it can't go there (a toast says why). */
export async function useFile(file: File, opts: MediaDrop): Promise<boolean> {
  const why = refusal(file, opts.kind);
  // (On stream: the toast names no file.)
  const nameless = `That file isn’t ${kindWords(kindsOf(opts.kind))}`;
  if (why) {
    toast(opts.quiet ? `${nameless}.` : why);
    return false;
  }
  try {
    await stepAsync(null, async () => {
      const ref = await addMediaFile(editedGame(), file, file.name, {}, { quiet: opts.quiet });
      if (!opts.quiet) checkAdded(ref);
      else if ((ref.kind === 'video' || ref.kind === 'audio') && !canPlay(ref.mime))
        toast('⚠ This browser may not play that file. Try converting it to MP4 (H.264) or MP3.');
      await opts.onpick(ref.id, ref.kind);
    });
    return true;
  } catch (e) {
    toast(opts.quiet ? `${nameless} that can be used here` : (e as Error).message);
    return false;
  }
}

/**
 * On stream (one window): a file from this computer, in the computer's own window (never the picker, which lists the
 * game's files by name), used as one dropped there is, its toasts naming no file.
 */
export async function pickOwnFile(opts: MediaDrop): Promise<boolean> {
  const file = await pickFile(
    kindsOf(opts.kind)
      .map((k) => ACCEPT[k])
      .join(','),
  );
  return file ? useFile(file, { ...opts, quiet: true }) : false;
}

/** use:mediaDrop={{ kind, onpick }} on a slot. */
export function mediaDrop(node: HTMLElement, opts: MediaDrop) {
  let o = opts;
  const off = () => node.classList.remove('media-drop');
  const over = (e: DragEvent) => {
    if (o.disabled || !hasFiles(e)) return;
    e.preventDefault();
    // Not a drop on whatever holds the slot (a player's row, the Media page…).
    e.stopPropagation();
    node.classList.add('media-drop');
  };
  const leave = (e: DragEvent) => !node.contains(e.relatedTarget as Node | null) && off();
  const drop = (e: DragEvent) => {
    off();
    if (o.disabled || !hasFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    const file = fittingFile(Array.from(e.dataTransfer?.files ?? []), o.kind);
    if (file) void useFile(file, o);
  };
  node.addEventListener('dragover', over);
  node.addEventListener('dragleave', leave);
  node.addEventListener('drop', drop);
  return {
    update(n: MediaDrop) {
      o = n;
    },
    destroy() {
      node.removeEventListener('dragover', over);
      node.removeEventListener('dragleave', leave);
      node.removeEventListener('drop', drop);
    },
  };
}
