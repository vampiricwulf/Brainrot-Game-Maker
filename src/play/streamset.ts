// 📺 On stream's settings (the stream cards' words, the captions, the join-code corner): one change, in the game played
// and in the editor's copy of it, before the game (▶ Play's 📺 On stream) and during it (⚖ Rules' foot) alike.
import { app } from '../lib/app.svelte';
import { step } from '../lib/history.svelte';
import type { Game, GameSettings } from '../lib/model';

export type StreamSettings = NonNullable<GameSettings['stream']>;
/** Changes one of 📺 On stream's settings, named for the 🕘 History. */
export type SetStream = <K extends keyof StreamSettings>(key: K, value: StreamSettings[K], label: string) => void;

/** A stream card's words or a caption, in `game` and in the editor's copy of this game (kept, undoable there). */
export function setStreamIn<K extends keyof StreamSettings>(game: Game, key: K, value: StreamSettings[K], label: string): void {
  const apply = (g: Game) => (g.settings.stream = { ...g.settings.stream, [key]: value });
  apply(game);
  if (app.game.id === game.id) step(label, () => apply(app.game), { during: 'play' });
}

/** A stream card's words changed, as the 🕘 History says it ("Be right back card text “Snack break”"). */
export const cardLabel = (card: string, text: string): string =>
  text.trim() ? `${card} card text “${text.trim().slice(0, 40)}”` : `${card} card text back to the default`;
