<script lang="ts">
  import Tips from './Tips.svelte';
  import { onMount, tick, untrack } from 'svelte';
  import { dropMenu, isMenuKey, keyMenu, menuItem, menuOf, showMenu, typingIn, type MenuEntry, type MenuItem, type MenuLine } from '../lib/menustate.svelte';
  import { take, type Place } from '../lib/nav.svelte';
  import { rememberClue, takeClue } from '../lib/editorplace';
  import { kindIcon } from '../lib/layerlabel';
  import { app } from '../lib/app.svelte';
  import { announce } from '../lib/announce';
  import { clipboard, holdClue, holdUsedBy } from '../lib/clipboard.svelte';
  import { addCopied } from '../lib/roundcopy';
  import { finalsNamed, goesToIn, mapCards, nobodyWords } from '../lib/questioncopy';
  import { putQuestion } from './question/questionclip';
  import { copyIsTheBrowsers } from '../lib/undokeys';
  import {
    cardSlides,
    categoryLabel,
    clueValue,
    clueValueTyped,
    fitRowOnRight,
    formatPoints,
    isJustSlides,
    isWagerTile,
    newImageEl,
    PARTNER_COUNT_MAX,
    PARTNER_GAMES,
    partnerTilesPlaced,
    playableClues,
    playsNoAnswer,
    roundName,
    slideText,
    takesTyped,
    type Action,
    type BoardRound,
    type Category,
    type Clue,
    type ClueType,
    type PartnerGame,
  } from '../lib/model';
  import { placeNewPicture } from '../lib/editing';
  import { nameStep, step, stepAsync } from '../lib/history.svelte';
  import { slideHasContent } from '../lib/usage';
  import { toolChosen } from '../lib/tools';
  import { choiceFaults, dailyDoublesLine, partnersLine, partnerTilesMost } from '../lib/validate';
  import { cardsToFinish } from '../lib/partner';
  import {
    addCategory,
    categoryHasContent,
    clearClue,
    clone,
    clueClearable,
    clueHasContent,
    CARD_COPIED,
    copyClue,
    deleteRow,
    duplicateCategory,
    insertRow,
    madeUpCategoryName,
    moveCategory,
    moveRow,
    noPassBadge,
    noPassFixed,
    pasteCategory,
    pastedCardDue,
    pastedPartnerCard,
    randomizePartnerTiles,
    removeCategory,
    scaleValues,
    setNoPass,
    setRowCount,
    setValuesHidden,
    followDailyDoubles,
    swapClues,
    type TilePos,
  } from '../lib/ops';
  import { randomizeDailyDoubles, tileReward, toolOnlyClue } from '../lib/session';
  import { followNewClueText, textSlidesOf } from '../lib/cluetext';
  import { toast } from '../lib/app.svelte';
  import { addMediaFile, imgFallback, mediaUrls, slideImageSize } from '../lib/media.svelte';
  import { isGameDrop, wrongFile } from '../lib/mediadrop';
  import ClueEditor from './ClueEditor.svelte';
  import { makeTile, NO_TYPED, tileType, type TileType } from './tiletype';
  import { hideAll, hideHint, setHideValue } from './hidevalue';
  import { hidWords } from '../lib/historylabel';
  import BoardDecorEditor from './BoardDecorEditor.svelte';
  import MediaPicker from './slide/MediaPicker.svelte';
  import ClueImport from './ClueImport.svelte';
  import { isWholeSheet, pasteColumn } from '../lib/clueimport';
  import { oneShot } from '../lib/oneshot';
  import RoundRulesFields from './RoundRulesFields.svelte';
  import RewardDialog from './RewardDialog.svelte';
  import { rewardsOffered, rewardWords } from '../lib/rewards';
  import { HOST_VIEWER } from '../lib/visibility';

  let { round }: { round: BoardRound } = $props();
  /** The clue open in the clue editor, by ids (an undo that puts a category back moves the others along). */
  let open = $state<{ category: string; clue: string } | null>(null);
  /** Where it is now; null once it's gone (undone), which closes the editor. */
  const editing = $derived.by(() => {
    if (!open) return null;
    const cat = round.categories.findIndex((c) => c.id === open!.category);
    const row = cat < 0 ? -1 : round.categories[cat].clues.findIndex((c) => c.id === open!.clue);
    return row < 0 ? null : { cat, row };
  });
  // Open again after a reload, if it was (editorplace.ts); and remembered for the next one.
  onMount(() => {
    const again = takeClue(round.id);
    const cat = again ? round.categories.findIndex((c) => c.id === again.category) : -1;
    const row = cat < 0 ? -1 : round.categories[cat].clues.findIndex((c) => c.id === again!.clue);
    if (row >= 0) openAt(cat, row);
  });
  $effect(() => {
    const at = editing && open ? { category: open.category, clue: open.clue } : null;
    untrack(() => rememberClue(app.game.id, round.id, at));
  });
  /** The clue editor opens with the keys in its Which wheel / Which dice box (the tile menu's 🎡 Wheel tile…). */
  let toolFirst = $state(false);
  function openAt(cat: number, row: number, tool = false): void {
    const c = round.categories[cat];
    open = c?.clues[row] ? { category: c.id, clue: c.clues[row].id } : null;
    toolFirst = tool;
    if (open) cursor = { cat, row };
  }
  /**
   * Done in the clue editor: back to the tile it ended on (taken now: as the editor closes, the focus goes back to the
   * tile it was opened from for a moment, which moves the cursor there).
   */
  function closeClue(): void {
    const at = editing ?? cur;
    open = null;
    void tick().then(() => focusTile(at.cat, at.row, true));
  }
  let decorOpen = $state(false);
  /** 📥 Import clues is open (with a sheet pasted on a category's name to fill the board with, or what it kept). */
  let importing = $state<boolean | string>(false);
  let catPicker = $state<number | null>(null);
  let dropTarget = $state<string | null>(null);
  const sym = $derived(app.game.settings.currencySymbol);
  /** 🎁 The game has a token a question could give: each row value gets its "＋ also gives" chip. */
  const rewardsOn = $derived(rewardsOffered(app.game));
  /** The row whose 🎁 reward is being set (its chip's window), or null. */
  let rewardRow = $state<number | null>(null);
  /** Row `row`'s 🎁 reward set to `list` (none: nothing), the rows' list kept as long as the values. */
  function setRowReward(row: number, list: Action[] | null | undefined): void {
    const all = round.values.map((_, i) => round.rowOnRight?.[i]);
    all[row] = list?.length ? list : undefined;
    round.rowOnRight = all;
    fitRowOnRight(round);
  }
  /** The category (by id, so a move can't change which) whose 🎁 reward is being set (its chip's window), or null. */
  let rewardCat = $state<string | null>(null);
  /** A category's 🎁 reward set to `list` (none: left out, so its tiles go by their rows' again). */
  function setCatReward(cat: Category, list: Action[] | null | undefined): void {
    if (list?.length) cat.onRight = list;
    else delete cat.onRight;
  }
  const name = $derived(roundName(round, app.game.rounds.indexOf(round)));
  /** At most one Daily Double a playable tile (and 10). */
  const ddMax = $derived(Math.min(10, playableClues(round).length));
  /** At most one 🤝 partner clue a playable tile. */
  const ptMax = $derived(Math.min(PARTNER_COUNT_MAX, playableClues(round).length));
  const ptPlaced = $derived(partnerTilesPlaced(round));
  /** No tile can take a 🤝 partner clue yet (none has a written question and answer): 🔀 Randomize has nothing to do. */
  const ptNone = $derived(partnerTilesMost(round) === 0);
  const PT_NONE = 'No tile has a written question and answer yet: write some first';
  const PT_GAMES = Object.keys(PARTNER_GAMES) as PartnerGame[];

  /** 🔀 Randomize partner clues: the ones on the board move, the box's number go on tiles with a written question and answer. */
  function randomizePartners(): void {
    const want = Math.min(ptMax, round.partnerCount ?? 0);
    // (Their starting cards take the theme's clue text, as new clues do; a Card 1 copied from the answer keeps its look.)
    const n = step('Placed partner clues at random', () => followTheme(() => randomizePartnerTiles(round, want)));
    toast(
      !n && want
        ? PT_NONE
        : n < want
          ? `Placed ${n} of ${want} partner clue${want === 1 ? '' : 's'}: only ${n} tile${n === 1 ? ' has' : 's have'} a written question and answer`
          : `Placed ${n} partner clue${n === 1 ? '' : 's'} at random`,
    );
  }
  function setPartnerGame(g: PartnerGame): void {
    step(`Partner clues placed at random in round “${name}” play ${PARTNER_GAMES[g].label}`, () => {
      if (g === 'describe') delete round.partnerGame;
      else round.partnerGame = g;
    });
  }
  function setPartnerCardFrom(v: 'answer' | 'empty'): void {
    step(
      v === 'answer'
        ? `Partner clues placed at random in round “${name}” get the tile’s answer on their card`
        : `Partner clues placed at random in round “${name}” get an empty card`,
      () => {
        if (v === 'answer') delete round.partnerCardFrom;
        else round.partnerCardFrom = v;
      },
    );
  }

  const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');

  /** The files a drop brought (it's ours: the browser doesn't open them). */
  function dropped(e: DragEvent): File[] {
    e.preventDefault();
    dropTarget = null;
    return Array.from(e.dataTransfer?.files ?? []);
  }

  /** Store dropped image files, skipping anything that isn't an image. */
  async function images(files: File[]): Promise<string[]> {
    const ids: string[] = [];
    for (const file of files) {
      try {
        const ref = await addMediaFile(app.game, file);
        if (ref.kind === 'image') ids.push(ref.id);
        else toast(wrongFile(ref.name, 'image'));
      } catch (err) {
        toast((err as Error).message);
      }
    }
    return ids;
  }

  // Several images dropped at once fill the next categories to the right…
  // (The files and where they go: one step.)
  function dropOnCategory(e: DragEvent, ci: number): Promise<void> {
    const files = dropped(e);
    return stepAsync(null, async () => {
      const ids = await images(files);
      ids.forEach((id, i) => {
        const cat = round.categories[ci + i];
        if (cat) cat.image = id;
      });
      const n = Math.min(ids.length, round.categories.length - ci);
      if (n > 1) {
        nameStep(`Set ${n} category images`);
        toast(`Set ${n} category images`);
      }
    });
  }

  /**
   * Image files dropped on a tile: asked first whether they go in the question (the usual meaning, and the default) or
   * on the tile's face, which the board shows instead of the value until it's picked.
   */
  // (The tile itself, not its place: the board can change while it asks.)
  let tileDrop = $state<{ files: File[]; clue: string } | null>(null);
  /** Where that tile is now (null: it's gone, an Undo took its category away, say). */
  const dropAt = $derived.by((): TilePos | null => {
    if (!tileDrop) return null;
    for (const [cat, c] of round.categories.entries()) {
      const row = c.clues.findIndex((cl) => cl.id === tileDrop?.clue);
      if (row >= 0) return { cat, row };
    }
    return null;
  });
  let dropAskEl = $state<HTMLElement>();
  $effect(() => {
    if (tileDrop) void tick().then(() => dropAskEl?.querySelector<HTMLButtonElement>('button.primary')?.focus());
  });
  // The tile it was about went away: nothing to ask about.
  $effect(() => {
    if (tileDrop && !dropAt) untrack(() => (tileDrop = null));
  });

  // …and the next tiles down the column (then on to the next column), skipping empty tiles.
  function dropOnTile(files: File[], ci: number, row: number, where: 'question' | 'face'): Promise<void> {
    return stepAsync(null, async () => {
      const ids = await images(files);
      const rows = round.values.length;
      const clues: Clue[] = [];
      for (let idx = ci * rows + row; idx < round.categories.length * rows && clues.length < ids.length; idx++) {
        const clue = round.categories[Math.floor(idx / rows)].clues[idx % rows];
        if (!clue.empty) clues.push(clue);
      }
      for (const [i, clue] of clues.entries()) {
        if (where === 'face') clue.tileFace = { ...clue.tileFace, image: ids[i] };
        else {
          // On the question slide, clear of its text (as ＋ Image in the clue editor puts it).
          const { w, h } = await slideImageSize(ids[i]);
          const el = newImageEl(ids[i], w, h);
          const els = clue.questionSlide.elements;
          el.zIndex = Math.max(0, ...els.map((e) => e.zIndex)) + 1;
          placeNewPicture(els, el);
          els.push(el);
        }
      }
      const n = clues.length;
      if (where === 'question' && n) {
        const what = n === 1 ? `Put a picture in ${tileName({ cat: ci, row })}` : `Put pictures in ${n} questions`;
        nameStep(what);
        toast(what);
      } else if (n > 1) {
        nameStep(`Set ${n} tile images`);
        toast(`Set ${n} tile images`);
      }
    });
  }

  function dropChosen(where: 'question' | 'face'): void {
    const d = tileDrop;
    const at = dropAt;
    closeDrop();
    if (d && at) void dropOnTile(d.files, at.cat, at.row, where);
  }
  /** The question goes (answered or cancelled): the tile it was about has the focus again, for the board's keys. */
  function closeDrop(): void {
    const at = dropAt;
    tileDrop = null;
    if (at) void tick().then(() => focusTile(at.cat, at.row, true));
  }

  // An undo or redo here: open the clue or the board images it changed, or close them to show the board.
  const handled = { seq: 0 };
  $effect(() => {
    const place = take(handled);
    if (place?.tab !== 'round' || place.round !== round.id) return;
    const part = place.part;
    untrack(() => {
      decorOpen = part?.kind === 'decor';
      if (part?.kind !== 'clue' || part.onBoard) open = null;
      else if (open?.clue !== part.clue) open = { category: part.category, clue: part.clue };
    });
  });

  function over(e: DragEvent, key: string): void {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dropTarget = key;
  }

  // ---------- Tiles ----------

  /** A tile's type, as its name says it to a screen reader (its badge on the board). */
  const TILE_KIND: Record<ClueType, string> = {
    standard: '',
    dailyDouble: ', Daily Double',
    wheel: ', wheel tile',
    dice: ', dice tile',
    partner: ', partner clue',
  };

  /** "Memes $400" */
  function tileName(p: TilePos): string {
    const cat = round.categories[p.cat];
    return `${categoryLabel(cat)} ${formatPoints(clueValue(round, p.row, cat.clues[p.row]), sym)}`;
  }

  /** The tile with this clue, on the board (an undo flashes it there without opening it). */
  const tilePlace = (cat: number, clue: string): Place => ({
    tab: 'round',
    round: round.id,
    part: { kind: 'clue', category: round.categories[cat].id, clue, onBoard: true },
  });
  const rowsPlace = (): Place => ({ tab: 'round', round: round.id, part: { kind: 'values' } });

  /** The tile with the keyboard focus: the board is one tab stop, and the arrows move it. */
  let cursor = $state<TilePos>({ cat: 0, row: 0 });
  const cur = $derived<TilePos>({ cat: Math.min(cursor.cat, round.categories.length - 1), row: Math.min(cursor.row, round.values.length - 1) });
  let gridEl = $state<HTMLDivElement>();

  /** Focus a tile (`always`: even when the focus isn't on the board now). */
  function focusTile(cat: number, row: number, always = false): void {
    if (!always && !gridEl?.contains(document.activeElement)) return;
    cursor = { cat, row };
    gridEl?.querySelector<HTMLElement>(`[data-tile="${cat},${row}"]`)?.focus();
  }

  /** A clue dragged from another tile: the two swap (with `copy`, a copy of it replaces this one, with Undo when that had something on it). */
  function dropClue(from: TilePos, to: TilePos, copy: boolean): void {
    if (from.cat === to.cat && from.row === to.row) return;
    const clue = round.categories[from.cat].clues[from.row];
    const [a, b] = [tileName(from), tileName(to)];
    if (copy) {
      const c = copyClue(clue);
      const notify = clueHasContent(round.categories[to.cat].clues[to.row]);
      // (A partner clue with its card empty gets a copy of its answer there, as one made by hand does.)
      const card = pastedCardDue(round, c);
      step(
        `Copied ${a} to ${b}${card ? ' (card: a copy of the answer)' : ''}`,
        () => {
          pastedPartnerCard(round, c);
          round.categories[to.cat].clues[to.row] = c;
          followDailyDoubles(round);
        },
        { notify, place: tilePlace(to.cat, c.id) },
      );
      if (card) toast(CARD_COPIED);
    } else step(`Swapped ${a} and ${b}`, () => swapClues(round, from, to), { place: tilePlace(to.cat, clue.id) });
    // (The focus goes with it when it was on the board.)
    focusTile(to.cat, to.row);
    cursor = to;
  }

  /** Take out what's written on a tile (its cards' names stay). Done at once: the note at the bottom offers Undo. */
  function clearTile(p: TilePos): void {
    const clue = round.categories[p.cat].clues[p.row];
    if (!clueClearable(clue)) return;
    step(`Cleared ${tileName(p)}`, () => clearClue(clue), { notify: true, place: tilePlace(p.cat, clue.id) });
  }

  /** Copy a whole clue (both slides and its settings) with its files, so it pastes into another round or game. */
  function copyTile(p: TilePos): void {
    holdClue(app.game, round.categories[p.cat].clues[p.row], null, tileName(p));
    toast(`Copied ${tileName(p)}: paste it on any tile (Ctrl+V)`);
  }

  /**
   * Paste the copied clue over a tile, with fresh ids (and the files it shows, when it came from another game). What
   * was on the tile goes at once: the note at the bottom offers Undo. A Final's or the tiebreaker's question (📋 Copy
   * question) comes as a Standard clue at the row's value: its cards for everyone playing go to nobody here, as a toast says.
   */
  function pasteTile(p: TilePos): void {
    if (!clipboard.clue) return void toast('Copy a clue first (right-click a tile, or Ctrl+C)');
    const c = copyClue(clipboard.clue);
    const nobody = clipboard.clueFrom ? nobodyWords(mapCards(cardSlides(c), goesToIn('tile', c))) : '';
    const game = app.game;
    const notify = clueHasContent(round.categories[p.cat].clues[p.row]);
    // (A partner clue with its card empty gets a copy of its answer there, as one made by hand does.)
    const card = pastedCardDue(round, c);
    let said = '';
    step(
      `Pasted a clue on ${tileName(p)}${card ? ' (card: a copy of the answer)' : ''}`,
      () => {
        // (What it uses comes along: this game's own where it has the same one, MERGES-3-SPEC §X.2.)
        const settled = addCopied(game, c, clipboard, { live: !!app.editGame });
        said = settled.said;
        pastedPartnerCard(round, settled.pasted);
        round.categories[p.cat].clues[p.row] = settled.pasted;
        followDailyDoubles(round);
      },
      { notify, place: tilePlace(p.cat, c.id) },
    );
    // (One toast at a time: the cards left with nobody, what came along, then the card's copy.)
    const words = [nobody, said, card ? CARD_COPIED : ''].filter(Boolean).join('. ');
    if (words) toast(words);
  }

  const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  /** The tile Enter in a category's name just went down to (until the next key there). */
  let cameFromName: string | null = null;
  /** "1 on the board · Start places 3 at random (one a category, 4 at most)", by the checklist's rule. */
  const ddHint = $derived(dailyDoublesLine(round));
  const catNameField = (ci: number) => gridEl?.querySelector<HTMLTextAreaElement>(`[data-cat-name="${ci}"]`);

  /**
   * On a tile: arrows move between tiles (↑ from the top row goes to the category's name), Enter or F2 opens the
   * clue, Delete / Backspace clears it (Backspace just after Enter in the name goes back to the name), Ctrl+C / Ctrl+V copy and paste a whole clue.
   * Alt+←/→ moves its category, Alt+↑/↓ its row (the keys go with the tile).
   */
  function tileKey(e: KeyboardEvent, p: TilePos): void {
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    // Just come down from the category's name (Enter): Backspace is a fix to the name, not a clue wiped.
    const fromName = cameFromName === `${p.cat},${p.row}`;
    cameFromName = null;
    if (fromName && k === 'backspace' && !mod && !e.altKey) {
      e.preventDefault();
      const t = catNameField(p.cat);
      if (!t) return;
      t.focus();
      t.setSelectionRange(t.value.length, t.value.length);
      return;
    }
    const v = ARROWS[e.key];
    if (v && e.altKey && !mod && !e.shiftKey) {
      // (Alt+← is the browser's Back on Windows.)
      e.preventDefault();
      if (v[0]) moveCatKeys(p.cat, p.cat + v[0], () => focusTile(p.cat + v[0], p.row, true));
      else shiftRow(p.row, p.row + v[1]);
    } else if (v && !mod && !e.altKey && !e.shiftKey) {
      e.preventDefault();
      if (p.row + v[1] < 0) return catNameField(p.cat)?.focus();
      focusTile(Math.max(0, Math.min(round.categories.length - 1, p.cat + v[0])), Math.max(0, Math.min(round.values.length - 1, p.row + v[1])));
    } else if (k === 'f2') {
      e.preventDefault();
      openAt(p.cat, p.row);
    } else if ((k === 'delete' || k === 'backspace') && !mod && !e.altKey) {
      e.preventDefault();
      clearTile(p);
    } else if (mod && !e.altKey && k === 'c' && !copyIsTheBrowsers(e.currentTarget, window.getSelection())) {
      e.preventDefault();
      copyTile(p);
    } else if (mod && !e.altKey && k === 'v') {
      e.preventDefault();
      pasteTile(p);
    }
  }

  /**
   * Several lines pasted on a category's name (a column copied from a spreadsheet): its clues, top down. One step. A
   * whole sheet (several categories) opens 📥 Import clues with it instead.
   */
  function catNamePaste(e: ClipboardEvent, ci: number): void {
    const box = e.currentTarget as HTMLTextAreaElement;
    const text = e.clipboardData?.getData('text/plain') ?? '';
    if (!/\n./.test(text.trim())) return;
    // A two-line name (Shift+Enter makes one), copied from another category: just pasted as the name, not two clues.
    const lines = text
      .trim()
      .split(/\r?\n/)
      .filter((l) => l.trim());
    if (lines.length <= 2 && !/[\t]/.test(text)) return;
    // A sheet of several categories: 📥 Import clues fills a column for each, instead of all of them in this one.
    if (isWholeSheet(text)) {
      e.preventDefault();
      importing = text;
      return;
    }
    const cat = round.categories[ci];
    const place: Place = { tab: 'round', round: round.id, part: { kind: 'category', category: cat.id } };
    const r = step(
      null,
      () => {
        const r = pasteColumn(round, ci, text);
        // (Named for what it did, not "Renamed category …" or "6 changes": the note at the bottom says it.)
        if (r)
          nameStep(
            `Pasted ${r.placed} clue${r.placed === 1 ? '' : 's'} into “${categoryLabel(cat)}”${r.left ? ` (${r.left} didn’t fit: add rows first)` : ''}`,
          );
        return r;
      },
      { notify: true, place },
    );
    if (!r) return;
    e.preventDefault();
    // The name box changed under the caret (a name line renamed it): as if just focused it has no typing of its own, so
    // Ctrl+Z undoes this step, not the browser's own undo of the last field typed in (see createFieldTracker).
    box.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
  }

  /** The name box just got the focus: a click in it doesn't put the caret in a made-up name, it selects it to type over. */
  let freshName: HTMLTextAreaElement | null = null;
  function catNameFocus(e: FocusEvent): void {
    const t = e.currentTarget as HTMLTextAreaElement;
    if (!madeUpCategoryName(t.value)) return;
    t.select();
    freshName = t;
  }
  function catNameClick(e: MouseEvent): void {
    const t = e.currentTarget as HTMLTextAreaElement;
    if (freshName === t && t.selectionStart === t.selectionEnd && madeUpCategoryName(t.value)) t.select();
    freshName = null;
  }

  /**
   * ↓ at the end of a category's name, or Enter, goes down to its top tile (Shift+Enter starts a second line of the
   * name). Alt+←/→ moves the category, the keys staying in its name (not on a Mac, where Option+arrows move the caret
   * by word).
   */
  function catNameKey(e: KeyboardEvent, ci: number): void {
    const t = e.currentTarget as HTMLTextAreaElement;
    // (Shift+F10 in the name: the category's menu, under it.)
    if (isMenuKey(e)) return void keyMenu(e, catItems(ci));
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !mac) {
      e.preventDefault();
      const to = ci + (e.key === 'ArrowLeft' ? -1 : 1);
      moveCatKeys(ci, to, () => catNameField(to)?.focus());
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && !e.isComposing) {
      e.preventDefault();
      focusTile(ci, 0, true);
      cameFromName = `${ci},0`;
      return;
    }
    if (e.key !== 'ArrowDown' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || t.selectionEnd < t.value.length) return;
    e.preventDefault();
    focusTile(ci, 0, true);
  }

  // Tiles drag onto each other to swap (Ctrl or Alt: copy). Their own drag type, so image files dropped on them still work.
  const CLUE_TYPE = 'text/x-brainrot-clue';
  let tileDrag = $state<TilePos | null>(null);
  let dropCopy = $state(false);

  function tileOver(e: DragEvent, p: TilePos, empty: boolean | undefined): void {
    if (!tileDrag) return void (!empty && over(e, `t${p.cat}-${p.row}`));
    e.preventDefault();
    dropCopy = e.ctrlKey || e.altKey;
    if (e.dataTransfer) e.dataTransfer.dropEffect = dropCopy ? 'copy' : 'move';
    dropTarget = tileDrag.cat === p.cat && tileDrag.row === p.row ? null : `t${p.cat}-${p.row}`;
  }

  function tileDropped(e: DragEvent, p: TilePos, empty: boolean | undefined): void {
    if (tileDrag) {
      e.preventDefault();
      dropClue(tileDrag, p, e.ctrlKey || e.altKey);
      tileDragEnd();
    } else if (isGameDrop(e)) {
      // (A game or theme file goes on to the editor, which opens it.)
      dropTarget = null;
    } else if (!empty && hasFiles(e)) {
      const files = dropped(e);
      const id = round.categories[p.cat]?.clues[p.row]?.id;
      if (files.length && id) tileDrop = { files, clue: id };
    }
  }

  function tileDragEnd(): void {
    tileDrag = null;
    dropTarget = null;
  }

  /** The tile menu's "Make it a…" kinds, in the clue editor's Type order (a wheel or dice opens the clue at its picker). */
  const KINDS: { type: TileType; label: string }[] = [
    { type: 'standard', label: 'Standard' },
    { type: 'dailyDouble', label: '⭐ Daily Double' },
    { type: 'partner', label: '🤝 Partner clue' },
    { type: 'wheel', label: '🎡 Wheel tile…' },
    { type: 'dice', label: '🎲 Dice tile…' },
    { type: 'wager', label: '💰 Everyone wagers' },
    { type: 'slides', label: '📽️ Just slides' },
  ];

  /**
   * Make it a… from the tile's menu: one step (its rules and cards stay on a partner clue made a standard tile again, for
   * when it's made one again). A wheel or dice tile opens the clue at its Which wheel / Which dice box.
   */
  function makeKind(p: TilePos, type: TileType): void {
    const clue = round.categories[p.cat].clues[p.row];
    // (Undone, it shows on the board, where it was made: the clue doesn't open.)
    if (tileType(clue) !== type) makeTile(round, clue, type, tileName(p), { place: tilePlace(p.cat, clue.id) });
    if (type === 'wheel' || type === 'dice') openAt(p.cat, p.row, true);
  }

  /**
   * "Use as the Final's question" in a tile's menu (a line for each Final when there are several): its question copied onto
   * the Final in one step, what's copied left as it is. The board stays up; undoing it goes to the Final's tab. Not on an
   * Empty tile, which has no question, nor a partner clue, whose cards are its game.
   */
  function finalItems(p: TilePos): MenuItem[] {
    const clue = round.categories[p.cat].clues[p.row];
    if (clue.empty || clue.type === 'partner') return [];
    const finals = finalsNamed(app.game.rounds);
    if (!finals.length) return [{ label: 'Use as the Final’s question', disabled: true, hint: 'Add a Final Jeopardy round first', onclick: () => {} }];
    return finals.map(({ round: final, name }) => ({
      label: finals.length > 1 ? `Use as the question of ${name}` : 'Use as the Final’s question',
      hint: 'In place of the one there: its slides, answer, notes, choices and 🤫 cards. The Final keeps its own category, Think time and typed tick',
      onclick: () => {
        const place: Place = { tab: 'round', round: final.id, part: { kind: 'final', side: 'q' } };
        putQuestion({ home: 'final', holder: final, name, place, undoPlace: place }, { clue, from: null, name: tileName(p), here: true });
      },
    }));
  }

  function tileMenu(e: MouseEvent, p: TilePos): void {
    const clue = round.categories[p.cat].clues[p.row];
    const on = (yes: boolean, label: string) => `${yes ? '✓ ' : ''}${label}`;
    const wager = isWagerTile(clue);
    cursor = p;
    showMenu(
      e,
      menuOf({
        heading: tileName(p),
        open: [menuItem.edit(() => openAt(p.cat, p.row), { label: '✎ Edit clue' })],
        kinds: {
          heading: 'Make it a…',
          items: [
            ...KINDS.map((k) => ({ label: on(tileType(clue) === k.type, k.label), disabled: clue.empty, onclick: () => makeKind(p, k.type) })),
            {
              // (Everyone always answers a 💰 wager tile: the tick says whether they type it, as a Final's does.)
              label: on(takesTyped(clue), wager ? '✍ Players type their answers' : '✍ Everyone answers'),
              disabled: clue.empty || clue.type !== 'standard' || isJustSlides(clue),
              hint: wager
                ? 'On their phones, while the question is up'
                : isJustSlides(clue)
                  ? NO_TYPED.hint
                  : clue.type === 'standard'
                    ? 'Every player types an answer on their phone, in secret'
                    : 'For a standard tile',
              onclick: () =>
                step(
                  wager
                    ? `Typed answers ${clue.everyone ? 'off' : 'on'} for ${tileName(p)}`
                    : clue.everyone
                      ? `Took ✍ Everyone answers off ${tileName(p)}`
                      : `Made ${tileName(p)} ✍ Everyone answers`,
                  () => (clue.everyone ? delete clue.everyone : (clue.everyone = true)),
                  { place: tilePlace(p.cat, clue.id) },
                ),
            },
            {
              // (Ticked and greyed where it's always on, with why, as the clue editor shows it.)
              label: on(!!clue.mustPlay || !!noPassFixed(clue), '🚫 No Pass'),
              disabled: clue.empty || !!noPassFixed(clue),
              hint: noPassFixed(clue) ? `Always on: ${noPassFixed(clue)}` : "Everyone must play: players' phones offer no Pass on this clue",
              onclick: () =>
                step(clue.mustPlay ? `Took 🚫 No Pass off ${tileName(p)}` : `Set 🚫 No Pass on ${tileName(p)}`, () => setNoPass(clue, !clue.mustPlay), {
                  place: tilePlace(p.cat, clue.id),
                }),
            },
            {
              label: on(!!clue.empty, '⬚ Empty tile'),
              hint: clue.empty ? '↩ Use this tile again' : 'Not played: the board shows a blank there',
              onclick: () =>
                step(
                  clue.empty ? `Made ${tileName(p)} playable again` : `Left ${tileName(p)} empty`,
                  () => {
                    clue.empty = !clue.empty;
                    followDailyDoubles(round);
                  },
                  { place: tilePlace(p.cat, clue.id) },
                ),
            },
          ],
        },
        ticks: [
          {
            label: on(!!clue.hideValue, '🙈 Value hidden in play'),
            disabled: clue.empty,
            hint: hideHint(clue),
            onclick: () => setHideValue(clue, !clue.hideValue, tileName(p), { place: tilePlace(p.cat, clue.id) }),
          },
        ],
        copy: menuItem.copy(() => copyTile(p), { label: '📋 Copy clue' }),
        paste: [menuItem.paste(() => pasteTile(p), { label: '📋 Paste clue here', disabled: !clipboard.clue }), ...finalItems(p)],
        lines: [rowLine(p.row, true)],
        clear: menuItem.clear(() => clearTile(p), { label: '⌫ Clear clue', disabled: !clueClearable(clue) }),
      }),
    );
  }

  /**
   * 🙈 Hide the values of a whole row or category in play, from its menu: one step that ticks each of its tiles (`of`: what
   * the step calls it; `names`: the line, and the one that stops it).
   */
  function hideValuesItem(where: { row: number } | { cat: number }, of: string, names: [hide: string, stop: string], place: Place): MenuItem {
    const { on, none, hint } = hideAll('row' in where ? round.categories.map((c) => c.clues[where.row]) : round.categories[where.cat].clues);
    return {
      label: on ? names[0] : names[1],
      disabled: none,
      hint,
      onclick: () => step(hidWords(`the values of ${of}`, on), () => setValuesHidden(round, where, on), { place }),
    };
  }

  // ---------- Categories ----------

  /**
   * A category's name box grows with its name (a long one never scrolls out of sight), as typed or undone. It is
   * measured unstretched: the box then fills its header's height, so every header in the row is as tall as the tallest
   * (and they all shrink back once a long name is shortened).
   */
  function autosize(el: HTMLTextAreaElement, _text: string) {
    const fit = () => {
      el.style.flexGrow = '0';
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
      el.style.flexGrow = '';
    };
    fit();
    el.addEventListener('input', fit);
    return { update: fit, destroy: () => el.removeEventListener('input', fit) };
  }

  /** The board's width: the columns fit it, so none runs past a narrow window unseen. */
  let wrapW = $state(0);
  /**
   * Narrower columns for more categories or a narrower window, so they fit across without scrolling sideways (down to
   * 90px a column; below that the board scrolls).
   */
  const colMin = $derived.by(() => {
    const n = round.categories.length;
    return Math.max(90, Math.min(140, Math.floor(((wrapW || 1000) - 6 * (n - 1)) / n)));
  });

  function moveCat(from: number, to: number): void {
    if (to < 0 || to >= round.categories.length || to === from) return;
    step(`Moved category “${categoryLabel(round.categories[from])}” ${to < from ? 'left' : 'right'}`, () => moveCategory(round, from, to));
    announce(`Category “${categoryLabel(round.categories[to])}” moved to column ${to + 1} of ${round.categories.length}`);
  }

  /** Alt+←/→: the category moves, and the keys go back where they were once it's drawn in its new place (`refocus`). */
  function moveCatKeys(from: number, to: number, refocus: () => void): void {
    if (to < 0 || to >= round.categories.length) return;
    moveCat(from, to);
    void tick().then(refocus);
  }

  /** A new category at `at`, its name ready to type. */
  function insertCat(at: number): void {
    step(null, () => followTheme(() => addCategory(round, at)));
    void tick().then(() => {
      const f = catNameField(at);
      f?.focus();
      f?.select();
    });
  }

  // Done at once: the note at the bottom offers Undo.
  function deleteCat(ci: number): void {
    step(`Deleted category “${categoryLabel(round.categories[ci])}”`, () => removeCategory(round, ci), { notify: true });
    // The focus goes on to the ⋯ of the category now in its place (or the last one), not to the page.
    void tick().then(() => {
      const mores = document.querySelectorAll<HTMLButtonElement>('.cat-tools button[aria-label^="More for"]');
      mores[Math.min(ci, mores.length - 1)]?.focus();
    });
  }

  function clearCat(ci: number): void {
    const cat = round.categories[ci];
    const place: Place = { tab: 'round', round: round.id, part: { kind: 'category', category: cat.id } };
    step(`Cleared the clues of “${categoryLabel(cat)}”`, () => cat.clues.forEach(clearClue), { notify: true, place });
  }

  /** Copy a whole category (its name, picture and clues) with its files, so it pastes into another round or game. */
  function copyCat(ci: number): void {
    const cat = round.categories[ci];
    clipboard.category = clone(cat);
    holdUsedBy(app.game, clipboard.category);
    toast(`Copied category “${categoryLabel(cat)}”: paste it over any category (Ctrl+V on its ⋯), or as a new one, from its ⋯ menu`);
  }

  /** What the last category paste brought along said (addCopied), for its toast. */
  let catSaid = '';
  /**
   * The copied category into the one at `ci`: ids, files, wheels and dice of its own (this game's own where it has the
   * same one: MERGES-3-SPEC §X.2). The clues that didn't fit.
   */
  function pasteInto(ci: number, from: Category): number {
    const cat = round.categories[ci];
    const left = pasteCategory(round, ci, from);
    // (Only the clues that fit bring what they use.)
    const settled = addCopied(app.game, $state.snapshot(cat) as Category, clipboard, { live: !!app.editGame });
    catSaid = settled.said;
    Object.assign(cat, settled.pasted);
    for (const c of cat.clues) pastedPartnerCard(round, c);
    followDailyDoubles(round);
    return left;
  }
  /** What a category paste brought along, and the clues that didn't fit (one toast at a time: both in it). */
  const didntFit = (left: number) => {
    const said = [catSaid, left ? `${left} of its clue${left === 1 ? '' : 's'} didn’t fit: add rows first` : ''].filter(Boolean).join('. ');
    catSaid = '';
    if (said) toast(said);
  };

  /**
   * Paste the copied category over this one: its name, picture and clues, with ids of their own (and the files, wheels
   * and dice they use, when it came from another game). The note at the bottom says so and offers Undo (also over an
   * empty column, where it's the one sign the paste happened: it takes the place of the Copied toast).
   */
  function pasteCat(ci: number): void {
    const from = clipboard.category;
    if (!from) return void toast('Copy a category first (its ⋯ menu, or Ctrl+C on its ⋯)');
    const cat = round.categories[ci];
    const place: Place = { tab: 'round', round: round.id, part: { kind: 'category', category: cat.id } };
    didntFit(step(`Pasted category “${categoryLabel(from)}” over “${categoryLabel(cat)}”`, () => pasteInto(ci, from), { notify: true, place }));
  }

  /** 📋 Paste as new category right: a new column right of this one, the copied category in it, in one step. */
  function pasteCatRight(ci: number): void {
    const from = clipboard.category;
    if (!from || round.categories.length >= 10) return;
    const at = ci + 1;
    const left = step(
      `Pasted category “${categoryLabel(from)}” as a new category right of “${categoryLabel(round.categories[ci])}”`,
      () => (addCategory(round, at), pasteInto(at, from)),
      { notify: true },
    );
    didntFit(left);
    // The keys go to its ⋯, so Ctrl+V there or its menu carries on from it.
    void tick().then(() => document.querySelectorAll<HTMLButtonElement>('.cat-tools button[aria-label^="More for"]')[at]?.focus());
  }

  /** Ctrl+C / Ctrl+V on a category's ⋯: copy or paste the whole category. */
  function catToolKey(e: KeyboardEvent, ci: number): void {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
    const k = e.key.toLowerCase();
    if (k === 'c') (e.preventDefault(), copyCat(ci));
    else if (k === 'v') (e.preventDefault(), pasteCat(ci));
  }

  /**
   * A category's menu: its image, a copy, moves and inserts, then clearing and deleting it. `fromButton`: it drops from
   * the ⋯, the one place Ctrl+C / Ctrl+V copy and paste the category, so only there does it show those keys (in the
   * name box they're the browser's text copy and paste).
   */
  function catItems(ci: number, fromButton = false): MenuEntry[] {
    const noKeys = fromButton ? {} : { keys: false as const };
    const cat = round.categories[ci];
    const n = round.categories.length;
    return menuOf({
      heading: categoryLabel(cat),
      verbs: [
        { label: '🖼️ Image…', onclick: () => (catPicker = ci) },
        // (Once the game has a token a question could give, as its header's chip.)
        ...(rewardsOn ? [{ label: '🎁 Also gives…', onclick: () => (rewardCat = cat.id) }] : []),
        hideValuesItem({ cat: ci }, `“${categoryLabel(cat)}”`, ['🙈 Hide its values in play', '👁 Stop hiding its values'], {
          tab: 'round',
          round: round.id,
          part: { kind: 'category', category: cat.id },
        }),
      ],
      duplicate: menuItem.duplicate(
        () => step(`Duplicated category “${categoryLabel(cat)}”`, () => (duplicateCategory(round, ci), followDailyDoubles(round))),
        { disabled: n >= 10, keys: false },
      ),
      copy: menuItem.copy(() => copyCat(ci), { label: '📋 Copy category', ...noKeys }),
      paste: [
        menuItem.paste(() => pasteCat(ci), { label: '📋 Paste category here', disabled: !clipboard.category, ...noKeys }),
        { label: '📋 Paste as new category right', onclick: () => pasteCatRight(ci), disabled: !clipboard.category || n >= 10 },
      ],
      move: [menuItem.left(() => moveCat(ci, ci - 1), { disabled: ci === 0 }), menuItem.right(() => moveCat(ci, ci + 1), { disabled: ci === n - 1 })],
      insert: [
        { label: '＋ Insert category left', onclick: () => insertCat(ci), disabled: n >= 10 },
        { label: '＋ Insert category right', onclick: () => insertCat(ci + 1), disabled: n >= 10 },
      ],
      clear: menuItem.clear(() => clearCat(ci), { label: '⌫ Clear its clues', disabled: !cat.clues.some(clueClearable), keys: false }),
      delete: menuItem.delete('category', () => deleteCat(ci), { disabled: n <= 1, keys: false }),
    });
  }

  /**
   * Right-click on a category, or its ⋯ button (`button`: the menu drops from it). In its name box only when the box
   * isn't being typed in and has nothing selected (a made-up name it selected itself doesn't count): otherwise that's
   * the browser's cut, copy and paste.
   */
  function catMenu(e: MouseEvent, ci: number, button = false): void {
    if (!button && typingIn(e, e.target instanceof HTMLTextAreaElement && madeUpCategoryName(e.target.value))) return;
    (button ? dropMenu : showMenu)(e, catItems(ci, button));
  }

  // Category headers drag to reorder (a line shows where it goes), from anywhere but their fields and buttons, so
  // the name can still be selected with the mouse.
  let grab = $state<string | null>(null);
  let catDrag = $state<string | null>(null);
  let catDrop = $state<{ id: string; after: boolean } | null>(null);

  function catDown(e: PointerEvent, id: string): void {
    grab = (e.target as HTMLElement).closest('textarea, input, select, button, .pop') ? null : id;
  }

  function catOver(e: DragEvent, ci: number): void {
    if (!catDrag) return over(e, `c${ci}`);
    e.preventDefault();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    catDrop = { id: round.categories[ci].id, after: e.clientX > r.left + r.width / 2 };
  }

  function catDropped(e: DragEvent, ci: number): void {
    // (A game or theme file goes on to the editor, which opens it.)
    if (!catDrag && isGameDrop(e)) return void (dropTarget = null);
    if (!catDrag) return void (hasFiles(e) && dropOnCategory(e, ci));
    e.preventDefault();
    const from = round.categories.findIndex((c) => c.id === catDrag);
    const at = round.categories.findIndex((c) => c.id === catDrop?.id);
    if (from >= 0 && at >= 0 && catDrop) {
      const to = at + (catDrop.after ? 1 : 0);
      moveCat(from, to > from ? to - 1 : to);
    }
    catDragEnd();
  }

  function catDragEnd(): void {
    catDrag = null;
    catDrop = null;
    grab = null;
  }

  // ---------- Rows ----------

  /**
   * Make a change, and the clues it made (a category, a row, a partner clue's cards) take the theme's clue text. Only
   * those: a clue already on the board keeps the look it has, one styled by hand included.
   */
  function followTheme<T>(change: () => T): T {
    return followNewClueText(app.game, () => round.categories.flatMap((c) => c.clues.flatMap(textSlidesOf)), change);
  }

  // Rows of clues go in, out and around anywhere; the row values stay by position (the top row is still the cheapest).
  function addRow(at: number): void {
    step(`Inserted a row in round “${name}”`, () => followTheme(() => insertRow(round, at)), { place: rowsPlace() });
  }

  // Done at once: the note at the bottom offers Undo.
  // (From a tile's menu, the keys stay on the board: on the tile now in its place, or the one above.)
  function removeRow(row: number): void {
    const onBoard = !!gridEl?.contains(document.activeElement);
    const ci = cur.cat;
    step(`Deleted row ${row + 1} of round “${name}”`, () => deleteRow(round, row), { notify: true, place: rowsPlace() });
    if (onBoard) void tick().then(() => focusTile(ci, Math.min(row, round.values.length - 1), true));
  }

  // (From a tile's menu, the focus goes with the tile.)
  function shiftRow(from: number, to: number): void {
    const onBoard = !!gridEl?.contains(document.activeElement);
    if (
      step(`Moved row ${from + 1} ${to < from ? 'up' : 'down'} in round “${name}”`, () => moveRow(round, from, to), { place: rowsPlace() }) &&
      cursor.row === from
    ) {
      cursor = { cat: cursor.cat, row: to };
      if (onBoard) void tick().then(() => focusTile(cursor.cat, to, true));
    }
  }

  /** A row's own group in a menu, headed by it (`keys`: from a tile, where Alt+↑/↓ moves it). */
  function rowLine(row: number, keys = false): MenuLine {
    const n = round.values.length;
    const k = keys ? {} : { keys: false as const };
    return {
      heading: `Row ${row + 1} · ${formatPoints(round.values[row], sym)}`,
      move: [
        menuItem.up(() => shiftRow(row, row - 1), { disabled: row === 0, ...k }),
        menuItem.down(() => shiftRow(row, row + 1), { disabled: row === n - 1, ...k }),
      ],
      insert: [
        { label: '＋ Insert above', onclick: () => addRow(row), disabled: n >= 10 },
        { label: '＋ Insert below', onclick: () => addRow(row + 1), disabled: n >= 10 },
      ],
      verbs: [hideValuesItem({ row }, `row ${row + 1}`, ['🙈 Hide this row’s values in play', '👁 Stop hiding this row’s values'], rowsPlace())],
      delete: menuItem.delete(`row ${row + 1}`, () => removeRow(row), { disabled: n <= 1, keys: false }),
    };
  }

  /** A row value box's right-click (not while it's typed in), and Shift+F10 in it. */
  const rowItems = (row: number): MenuEntry[] => menuOf({ lines: [rowLine(row)] });
  function rowMenu(e: MouseEvent, row: number): void {
    if (!typingIn(e)) showMenu(e, rowItems(row));
  }
</script>

<div class="head">
  <label class="field name">Round name<input bind:value={round.name} data-round-name /></label>
  <label class="field">
    Categories
    <input
      type="number"
      min="1"
      max="10"
      value={round.categories.length}
      onchange={(e) => {
        // Emptied (or not a number) and left: nothing changes (it isn't "1").
        if (!e.currentTarget.value.trim() || !Number.isFinite(+e.currentTarget.value)) return void (e.currentTarget.value = String(round.categories.length));
        const n = Math.max(1, Math.min(10, Math.floor(+e.currentTarget.value) || 1));
        // Fewer categories drops the last ones at once: if any had something in it, the note at the bottom offers Undo.
        const gone = round.categories.slice(n).filter(categoryHasContent);
        const lost = gone.length > 0;
        // (Named when it's one: it may have only its name.)
        const removed = gone.length === 1 ? ` (removed “${categoryLabel(gone[0])}”)` : lost ? ` (removed ${gone.length} that weren’t empty)` : '';
        if (n !== round.categories.length)
          step(
            `Changed round “${name}” to ${n} categor${n === 1 ? 'y' : 'ies'}${removed}`,
            () =>
              followTheme(() => {
                while (round.categories.length < n) addCategory(round);
                while (round.categories.length > n) removeCategory(round, round.categories.length - 1);
              }),
            { notify: lost },
          );
        e.currentTarget.value = String(round.categories.length);
      }}
    />
  </label>
  <label class="field" title="How many questions each category has">
    Rows (questions per category)
    <input
      type="number"
      min="1"
      max="10"
      value={round.values.length}
      onchange={(e) => {
        if (!e.currentTarget.value.trim() || !Number.isFinite(+e.currentTarget.value)) return void (e.currentTarget.value = String(round.values.length));
        const n = Math.max(1, Math.min(10, Math.floor(+e.currentTarget.value) || 1));
        // Like fewer categories: the bottom rows go at once, with Undo when they had clues in them.
        const gone = round.categories.reduce((a, c) => a + c.clues.slice(n).filter(clueHasContent).length, 0);
        const lost = gone > 0;
        const label = `Changed round “${name}” to ${n} row${n === 1 ? '' : 's'}${lost ? ` (removed ${gone} written clue${gone === 1 ? '' : 's'})` : ''}`;
        if (n !== round.values.length) step(label, () => followTheme(() => setRowCount(round, n)), { notify: lost });
        e.currentTarget.value = String(round.values.length);
      }}
    />
  </label>
  <!-- (The two round-wide buttons wrap to the next line together, at the right.) -->
  <span class="round-tools">
    <button onclick={() => (importing = true)} title="Paste clues from Google Sheets or Excel, or open a CSV / TSV file">📥 Import clues…</button>
    <button onclick={() => (decorOpen = true)} title="Logos, stickers and GIFs placed anywhere on this round's board">
      🖼️ Board images{round.decor?.length ? ` (${round.decor.length})` : '…'}
    </button>
  </span>
</div>

<div class="values" data-place="values:{round.id}">
  <!-- Labels above, as in the fields over them. -->
  <div class="group" role="group" aria-labelledby="row-values-{round.id}">
    <span class="lbl" id="row-values-{round.id}">Row values</span>
    <div class="inputs">
      {#each round.values as _, i}
        <!-- Left blank, a row keeps its value (a blank isn't $0). -->
        {#snippet valueBox()}
          <input
            type="number"
            value={round.values[i]}
            oninput={(e) => {
              // Whole points, 0 or more (like a clue's own value).
              const v = clueValueTyped(e.currentTarget.value);
              if (v !== null) round.values[i] = v;
            }}
            onchange={(e) => (e.currentTarget.value = String(round.values[i]))}
            aria-label="Row {i + 1} value"
            oncontextmenu={(e) => rowMenu(e, i)}
            onkeydown={(e) => isMenuKey(e) && keyMenu(e, rowItems(i))}
            title="Right-click (or Shift+F10) to insert, move or delete this row"
          />
        {/snippet}
        {#if rewardsOn}
          <!-- 🎁 What a right answer on the row's tiles also gives (a tile's own wins), under its value. -->
          {@const gives = rewardWords(app.game, round.rowOnRight?.[i], HOST_VIEWER)}
          <span class="row-value">
            {@render valueBox()}
            <button
              class="ghost tiny gives"
              class:set={!!gives}
              data-row-reward={i}
              onclick={() => (rewardRow = i)}
              aria-label="Row {i + 1} also gives: {gives || 'nothing'}"
              title={gives ? `A right answer on row ${i + 1} also gives ${gives}` : `Give tokens for a right answer on row ${i + 1}, too`}
              >{gives ? `🎁 ${gives}` : '＋ also gives'}</button
            >
          </span>
        {:else}
          {@render valueBox()}
        {/if}
      {/each}
      <!-- (×2 and ÷2 wrap to the next line together.) -->
      <span class="scale">
        <button onclick={() => step('Doubled the row values', () => scaleValues(round, 2))} title="Double every row value">×2</button>
        <button onclick={() => step('Halved the row values', () => scaleValues(round, 0.5))} title="Halve every row value">÷2</button>
      </span>
    </div>
  </div>
  <!-- Two fixed columns under the row values: a box never moves while its hint grows (it grows downward). -->
  <div class="extras">
    <div class="group" role="group" aria-labelledby="dd-{round.id}">
      <span class="lbl" id="dd-{round.id}">⭐ Daily Doubles</span>
      <div class="inputs">
        <input
          type="number"
          min="0"
          max={ddMax}
          value={round.dailyDoubleCount ?? 1}
          oninput={(e) => {
            // Emptied to type a new number: it keeps the one it had until there is one.
            if (e.currentTarget.value.trim() === '') return;
            round.dailyDoubleCount = Math.max(0, Math.min(ddMax, Math.floor(+e.currentTarget.value) || 0));
          }}
          onchange={(e) => (e.currentTarget.value = String(round.dailyDoubleCount ?? 1))}
          aria-label="How many Daily Doubles"
          class="ddn"
        />
        <button
          onclick={() => {
            const want = Math.min(ddMax, round.dailyDoubleCount ?? 1);
            const n = step('Placed Daily Doubles at random', () => {
              const placed = randomizeDailyDoubles(round, want);
              // The box says how many there are now.
              round.dailyDoubleCount = placed;
              return placed;
            });
            toast(
              n < want
                ? `Placed ${n} of ${want} Daily Doubles: one a category`
                : `Placed ${n} Daily Double${n === 1 ? '' : 's'} (weighted toward the bottom rows)`,
            );
          }}
          disabled={(round.dailyDoubleCount ?? 1) === 0}
          title={(round.dailyDoubleCount ?? 1) === 0
            ? 'Say how many first'
            : 'Scatter Daily Doubles at random, one a category (more often in the bottom rows). The ones on the board move. To make one by hand, right-click a tile → Make it a… ⭐ Daily Double (or pick it as the clue’s Type).'}
          >🔀 Randomize</button
        >
      </div>
      <span class="hint">{ddHint}</span>
    </div>
    <div class="group" role="group" aria-labelledby="pt-{round.id}" data-partner-count>
      <span class="lbl" id="pt-{round.id}">🤝 Partner clues</span>
      <div class="inputs">
        <!-- 0 (left out): none placed at random. One made by hand raises it (followPartners). -->
        <input
          type="number"
          min="0"
          max={ptMax}
          value={round.partnerCount ?? 0}
          oninput={(e) => {
            // Emptied to type a new number: it keeps the one it had until there is one.
            if (e.currentTarget.value.trim() === '') return;
            const n = Math.max(0, Math.min(ptMax, Math.floor(+e.currentTarget.value) || 0));
            if (n) round.partnerCount = n;
            else delete round.partnerCount;
          }}
          onchange={(e) => (e.currentTarget.value = String(round.partnerCount ?? 0))}
          aria-label="How many partner clues"
          title="How many 🤝 partner clues: Start places the ones not on the board yet at random (one you make by hand counts, and the box goes up with it)"
          class="ddn"
        />
        <!-- (Named apart from the Daily Doubles' 🔀 Randomize beside it.) -->
        <button
          onclick={randomizePartners}
          disabled={!round.partnerCount || ptNone}
          aria-label="Randomize partner clues"
          title={round.partnerCount && ptNone
            ? PT_NONE
            : round.partnerCount
              ? 'Scatter partner clues at random, on tiles with a written question and answer (never a Daily Double). The ones on the board move. To make one by hand, right-click a tile → Make it a… 🤝 Partner clue (or pick it as the clue’s Type).'
              : 'Say how many first'}>🔀 Randomize</button
        >
        <!-- (Once any partner clue is on the board: made by hand, the box follows it.) -->
        {#if round.partnerCount || ptPlaced}
          <select
            value={round.partnerGame ?? 'describe'}
            onchange={(e) => setPartnerGame(e.currentTarget.value as PartnerGame)}
            aria-label="The game partner clues placed at random play"
            title="The game a partner clue placed at random plays (a tile that was a partner clue before keeps its own)"
          >
            {#each PT_GAMES as g (g)}<option value={g}>Plays: {PARTNER_GAMES[g].icon} {PARTNER_GAMES[g].label}</option>{/each}
          </select>
          <select
            value={round.partnerCardFrom ?? 'answer'}
            onchange={(e) => setPartnerCardFrom(e.currentTarget.value as 'answer' | 'empty')}
            aria-label="The card a new partner clue gets"
            title="The 🤫 card a new partner clue starts with, placed by 🔀 Randomize or made by hand (a tile with a card of its own keeps it): a copy of the tile's answer, for the describer, or an empty card to fill in. The ones Start game places get a copy of the answer."
          >
            <option value="answer">🤫 Card: ⧉ the tile’s answer</option>
            <option value="empty">🤫 Card: empty, to fill in</option>
          </select>
        {/if}
      </div>
      <span class="hint">{round.partnerCount || ptPlaced ? partnersLine(round) : ''}</span>
    </div>
  </div>
</div>
<div class="rules-row"><RoundRulesFields {round} /></div>

{#if tileDrop && dropAt}
  {@const n = tileDrop.files.length}
  <!-- Where a picture dropped on a tile goes. The focus starts on the question (Enter); Esc cancels. -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="drop-ask row" role="group" aria-label="Where the dropped picture goes" bind:this={dropAskEl} onkeydown={(e) => e.key === 'Escape' && closeDrop()}>
    <span>🖼️ {n === 1 ? 'A picture' : `${n} pictures`} on {tileName(dropAt)}{n > 1 ? ' (and the tiles after it)' : ''}:</span>
    <button class="ghost small" onclick={closeDrop}>Cancel</button>
    <button class="small" onclick={() => dropChosen('face')}>Use as the tile's face (on the board before it's picked)</button>
    <button class="primary small" onclick={() => dropChosen('question')}>Put {n === 1 ? 'it' : 'them'} in the question</button>
  </div>
{/if}

<div class="grid-wrap" bind:clientWidth={wrapW}>
  <!-- (One Tab stop for the tiles: the group's name says how the keys reach the rest.) -->
  <div
    class="grid"
    role="group"
    aria-label="Board: arrow keys move between tiles, Enter edits a clue, Delete clears it, Shift+F10 opens its menu, Alt+arrows move its category or row"
    class:many={round.categories.length >= 8 || colMin < 120}
    bind:this={gridEl}
    style:grid-template-columns="repeat({round.categories.length}, minmax({colMin}px, 1fr))"
  >
    {#each round.categories as cat, ci (cat.id)}
      <div
        class="cat"
        class:drop={dropTarget === `c${ci}`}
        class:drop-before={catDrop?.id === cat.id && !catDrop.after}
        class:drop-after={catDrop?.id === cat.id && catDrop.after}
        class:lifted={catDrag === cat.id}
        data-place="category:{cat.id}"
        draggable={grab === cat.id}
        onpointerdown={(e) => catDown(e, cat.id)}
        oncontextmenu={(e) => catMenu(e, ci)}
        ondragstart={(e) => {
          // (Text dragged out of its name box isn't the category: it drops as text.)
          if (grab !== cat.id) return;
          catDrag = cat.id;
          e.dataTransfer?.setData('text/x-category', cat.id);
          if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
        }}
        ondragover={(e) => catOver(e, ci)}
        ondragleave={() => dropTarget === `c${ci}` && (dropTarget = null)}
        ondrop={(e) => catDropped(e, ci)}
        ondragend={catDragEnd}
        role="group"
        aria-label="Category {ci + 1}"
      >
        {#if cat.image}
          <div class="cat-img">
            {#if mediaUrls[cat.image]}
              <img src={mediaUrls[cat.image]} alt="" style:object-fit={cat.imageFit ?? 'contain'} onerror={imgFallback} draggable="false" />
            {:else}
              <span class="missing small">Missing image</span>
            {/if}
            {#if cat.showTitleOverImage && cat.title}<span class="cap">{cat.title}</span>{/if}
          </div>
        {/if}
        <textarea
          bind:value={cat.title}
          class:sub={!!cat.image}
          rows={cat.image ? 1 : 2}
          placeholder={cat.image ? 'Name (for you; optional on screen)' : 'Type a name, or paste a column of clues'}
          aria-label="Category {ci + 1} name"
          data-cat-name={ci}
          use:autosize={cat.title}
          onkeydown={(e) => catNameKey(e, ci)}
          onfocus={catNameFocus}
          onclick={catNameClick}
          onblur={() => /\s+$/.test(cat.title) && (cat.title = cat.title.trimEnd())}
          onpaste={(e) => catNamePaste(e, ci)}></textarea>
        {#if cat.image}
          <div class="cat-img-opts">
            <select
              value={cat.imageFit ?? 'contain'}
              onchange={(e) => (cat.imageFit = e.currentTarget.value === 'cover' ? 'cover' : undefined)}
              aria-label="How the image fits the header"
              title="Fit: whole image shows. Fill: covers the header, edges may be cropped."
            >
              <option value="contain">Fit</option>
              <option value="cover">Fill</option>
            </select>
            <label class="check" title="Show the category name on top of the image">
              <input type="checkbox" bind:checked={cat.showTitleOverImage} /> Name
            </label>
            <button
              class="ghost small"
              onclick={() => (cat.image = undefined)}
              title="Clear the picture: the name shows instead (the picture stays in 🖼️ Media)"
              aria-label="⌫ Clear {categoryLabel(cat)}'s picture">⌫ Clear</button
            >
          </div>
        {/if}
        <!-- Moving, duplicating and deleting are in its menu (⋯, or a right-click), so the row fits a narrow column. -->
        <div class="cat-tools">
          <span class="grip" aria-hidden="true" title="Drag to move the category · right-click it for more">⋮⋮</span>
          <button
            class="ghost small"
            aria-haspopup="menu"
            onclick={(e) => catMenu(e, ci, true)}
            onkeydown={(e) => catToolKey(e, ci)}
            title="Move, duplicate, copy, delete… (Ctrl+C / Ctrl+V copy and paste the category)"
            aria-label="More for category {ci + 1}{cat.title.trim() ? `: ${cat.title.trim()}` : ''}">⋯</button
          >
          <span class="pop">
            <button
              class="ghost small"
              onclick={() => (catPicker = ci)}
              title="Use an image for this category (or drop one here)"
              aria-label="Image for {categoryLabel(cat)}">🖼️</button
            >
            {#if catPicker === ci}
              <MediaPicker kind="image" onpick={(id) => ((cat.image = id), (catPicker = null))} onclose={() => (catPicker = null)} />
            {/if}
          </span>
        </div>
        {#if rewardsOn}
          <!-- 🎁 What a right answer on its tiles also gives, over their rows' (a tile's own wins), as a row's chip. -->
          <!-- (Set, but its token deleted since: it still goes over the rows', giving nothing, so it says so.) -->
          {@const gives = rewardWords(app.game, cat.onRight, HOST_VIEWER) || (cat.onRight?.length ? 'nothing' : '')}
          {@const who = categoryLabel(cat) || `Category ${ci + 1}`}
          <button
            class="ghost tiny gives cat-gives"
            class:set={!!gives}
            data-cat-reward={ci}
            onclick={() => (rewardCat = cat.id)}
            aria-label="{who} also gives: {gives || 'as each row’s'}"
            title={gives
              ? `A right answer on any tile of ${who} also gives ${gives}, over its row’s (a tile’s own wins)`
              : `Give tokens for a right answer on any tile of ${who}, over its row’s`}>{gives ? `🎁 ${gives}` : '＋ also gives'}</button
          >
        {/if}
      </div>
    {/each}
    {#each round.values as _, row}
      {#each round.categories as cat, ci (cat.id)}
        {@const clue = cat.clues[row]}
        {@const q = slideText(clue.questionSlide).trim()}
        {@const a = slideHasContent(clue.answerSlide)}
        {@const kinds = [...new Set(clue.questionSlide.elements.map((e) => e.kind).filter((k) => k !== 'text'))]}
        {@const face = clue.tileFace?.image && !clue.empty ? mediaUrls[clue.tileFace.image] : undefined}
        {@const p = { cat: ci, row }}
        {@const target = dropTarget === `t${ci}-${row}`}
        {@const value = clue.empty ? `row ${row + 1}` : formatPoints(clueValue(round, row, clue), sym)}
        <!-- A wheel or dice tile's question is optional: what it needs is its wheel or dice (as the checklist says). -->
        {@const tool = clue.type === 'wheel' || clue.type === 'dice'}
        {@const noTool = tool && !clue.empty && !toolChosen(app.game, clue)}
        {@const wager = isWagerTile(clue) && !clue.empty}
        {@const slides = isJustSlides(clue) && !clue.empty}
        <!-- (No answer step: a 📽️ Just slides tile, or an older one of another type, which says so. Never "No answer".) -->
        {@const noStep = playsNoAnswer(clue) && !clue.empty && !toolOnlyClue(clue)}
        {@const noWords = noStep ? 'Nothing on its slide yet' : 'No question yet'}
        <!-- (Its players type their answers: a ✍ tile's, or a 💰 wager tile's, whose one badge is 💰.) -->
        {@const typed = takesTyped(clue) && !clue.empty}
        {@const everyone = typed && !wager}
        {@const choices = typed && !!clue.choices?.length}
        <!-- Its choices' first fault, as the checklist warns of it (not "none marked ✔ Right": the host judges then). -->
        {@const cf = choices ? choiceFaults(clue.choices!) : null}
        {@const choiceFault = cf ? (cf.one ? 'Only one choice' : cf.empty ? 'Empty choice' : cf.same ? 'Two choices the same' : '') : ''}
        <!-- A partner clue's 🤫 cards still to fill in (none on a ready-made game's, or an empty one). -->
        {@const cardTodo = clue.empty ? null : cardsToFinish(clue)}
        {@const faceText = clue.empty ? '' : (clue.tileFace?.text ?? '')}
        <!-- 🎁 What a right answer also gives (its own, or its row's), as the stage's badge; a tile worth no points with
             no face of its own shows it as its face, as the stage does. -->
        {@const gives = clue.empty ? '' : rewardWords(app.game, tileReward(round, cat, row, clue), HOST_VIEWER)}
        {@const prizeFace = !!gives && clueValue(round, row, clue) === 0 && !faceText && !face}
        <!-- (What its badges say, for a screen reader.) -->
        {@const kind = clue.empty
          ? ''
          : `${clue.value !== null ? ' (custom)' : ''}${clue.hideValue ? ', value hidden in play' : ''}${gives ? `, also gives ${gives}` : ''}${TILE_KIND[clue.type] ?? ''}${wager ? ', everyone wagers' : ''}${slides ? ', just slides' : ''}${everyone ? ', everyone answers' : ''}${choices ? ', multiple choice' : ''}${noPassBadge(clue) ? ', no Pass' : ''}${clue.extraSlides?.length ? `, ${clue.extraSlides.length + 1} ${noStep ? 'slides' : 'question slides'}` : ''}${faceText ? `, tile shows “${faceText}”` : ''}`}
        {@const what = clue.empty
          ? 'empty tile, not played'
          : tool
            ? `${q || kinds.join(', ') || 'no question'}${noStep ? ', no answer step' : ''}${noTool ? `, no ${clue.type} chosen` : ''}`
            : `${q || kinds.join(', ') || noWords.toLowerCase()}${noStep ? (slides ? '' : ', no answer step') : a ? '' : ', no answer'}${cardTodo === 'none' ? ', no card' : cardTodo ? `, card ${cardTodo} empty` : ''}${choiceFault ? `, ${choiceFault.toLowerCase()}` : ''}`}
        <button
          class="tile"
          aria-label="{categoryLabel(cat) || `Category ${ci + 1}`}, {value}{kind}: {what}"
          class:empty={clue.empty}
          class:drop={target}
          class:lifted={tileDrag?.cat === ci && tileDrag.row === row}
          data-place="clue:{clue.id}"
          data-tile="{ci},{row}"
          tabindex={cur.cat === ci && cur.row === row ? 0 : -1}
          draggable="true"
          use:oneShot
          onclick={() => openAt(ci, row)}
          onfocus={() => (cursor = p)}
          onkeydown={(e) => tileKey(e, p)}
          oncontextmenu={(e) => tileMenu(e, p)}
          ondragstart={(e) => {
            tileDrag = p;
            e.dataTransfer?.setData(CLUE_TYPE, clue.id);
            if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copyMove';
          }}
          ondragover={(e) => tileOver(e, p, clue.empty)}
          ondragleave={() => target && (dropTarget = null)}
          ondrop={(e) => tileDropped(e, p, clue.empty)}
          ondragend={tileDragEnd}
        >
          {#if target && tileDrag}<span class="swap">{dropCopy ? '⧉ Copy here' : '⇄ Swap'}</span>{/if}
          <span class="val">
            <!-- (In the value's line, so the value and its badges go beside it or under it, never under the picture.) -->
            {#if face}<img class="face" src={face} alt="" title="Tile image (shown instead of the value)" onerror={imgFallback} draggable="false" />{/if}
            {clue.empty ? 'EMPTY' : prizeFace ? `🎁 ${gives}` : formatPoints(clueValue(round, row, clue), sym)}
            {#if clue.value !== null && !clue.empty && !prizeFace}<span class="badge" title="Custom value">✎</span>{/if}
            {#if clue.hideValue && !clue.empty}<span class="badge" data-value-hidden title="Value hidden in play until you show it">🙈</span>{/if}
            {#if gives && !prizeFace}<span class="dd" title="A right answer also gives {gives}" data-tile-gives>🎁</span>{/if}
            {#if clue.type === 'dailyDouble' && !clue.empty}<span class="dd" title="Daily Double">⭐ DD</span>{/if}
            {#if clue.type === 'wheel' && !clue.empty}<span class="dd" title="Wheel tile">🎡</span>{/if}
            {#if clue.type === 'dice' && !clue.empty}<span class="dd" title="Dice tile">🎲</span>{/if}
            {#if clue.type === 'partner' && !clue.empty}<span class="dd" title="Partner clue: played by the picker and a partner, nobody buzzes">🤝</span>{/if}
            {#if wager}<span class="dd" title="Everyone wagers">💰</span>{/if}
            {#if slides}<span class="dd" title="Just slides: its slides alone, no answer to reveal">📽️</span>{/if}
            {#if everyone}<span class="dd" title={choices ? 'Everyone answers · multiple choice' : 'Everyone answers, in secret on their phones'}>✍</span>{/if}
            {#if noPassBadge(clue)}<span class="dd" title="🚫 No Pass: everyone must play (players' phones offer no Pass on this clue)">🚫</span>{/if}
            {#if clue.extraSlides?.length && !clue.empty}
              {@const n = clue.extraSlides.length + 1}
              <span class="dd" title={noStep ? `${n} slides, shown in order` : `${n} question slides, shown in order before the answer`}>▤ {n}</span>
            {/if}
          </span>
          {#if faceText}<span
              class="badge face-text"
              title={clue.hideValue
                ? 'The board shows this on the tile until you show its value in play'
                : 'The board shows this on the tile instead of the value'}>“{faceText}”</span
            >{/if}
          {#if !clue.empty}
            <span class="q" class:missing={!tool && !q && !kinds.length}>{q || (kinds.length || tool ? '' : noWords)}</span>
            {#if kinds.length}
              <span class="kinds">{[...new Set(clue.questionSlide.elements.filter((e) => e.kind !== 'text').map(kindIcon))].join(' ')}</span>
            {/if}
            {#if noStep && !slides}<span class="badge">No answer step</span>{/if}
            {#if !a && !tool && !noStep}<span class="missing small">No answer</span>{/if}
            {#if cardTodo}<span class="missing small">{cardTodo === 'none' ? 'No card' : `Card ${cardTodo} empty`}</span>{/if}
            {#if choiceFault}<span class="missing small">{choiceFault}</span>{/if}
            {#if noTool}<span class="missing small">No {clue.type} chosen</span>{/if}
          {/if}
        </button>
      {/each}
    {/each}
  </div>
</div>

{#if editing}
  <ClueEditor {round} {toolFirst} bind:pos={() => editing!, (p) => openAt(p.cat, p.row)} onclose={closeClue} />
{/if}
{#if rewardRow !== null && rewardRow < round.values.length}
  {@const row = rewardRow}
  <RewardDialog
    title="Row {row + 1} · {formatPoints(round.values[row], sym)} also gives"
    actions={round.rowOnRight?.[row]}
    onchange={(list) => setRowReward(row, list)}
    onclose={() => (rewardRow = null)}
  />
{/if}
{#if rewardCat !== null}
  {@const rcat = round.categories.find((c) => c.id === rewardCat)}
  {#if rcat}
    <RewardDialog
      title="{categoryLabel(rcat) || `Category ${round.categories.indexOf(rcat) + 1}`} also gives"
      actions={rcat.onRight}
      note="Every tile of the category gives it, instead of its row’s (a tile’s own wins)."
      onchange={(list) => setCatReward(rcat, list)}
      onclose={() => (rewardCat = null)}
    />
  {/if}
{/if}

{#if decorOpen}
  <BoardDecorEditor {round} onclose={() => (decorOpen = false)} />
{/if}
{#if importing}
  <ClueImport {round} pasted={typeof importing === 'string' ? importing : undefined} onclose={() => (importing = false)} />
{/if}
<div class="tip">
  <Tips id="board" hint="Click a tile (or press Enter) to write its clue. Right-click (or Shift+F10) a tile, a category or a row value for more.">
    <ul>
      <li
        >Keys: arrows move between tiles (↑ from the top row: the category name), Enter or F2 edits, Delete clears, Ctrl+C / Ctrl+V copy and paste a clue,
        Shift+F10 opens a tile's menu. Alt+←/→ moves a category (on its name or a tile), Alt+↑/↓ a tile's row.</li
      >
      <li>Drag a tile onto another to swap them (hold Ctrl to copy), and a category to move it.</li>
      <li>Drop image files onto a category for its picture, or onto a tile to put them in its question (or on its face).</li>
      <li>Paste a column of clues from a spreadsheet on a category's name to fill it (a whole sheet opens 📥 Import clues).</li>
    </ul>
  </Tips>
</div>

<style>
  .rules-row {
    margin: 0 0 8px;
  }
  .head {
    display: flex;
    gap: 12px;
    align-items: end;
    flex-wrap: wrap;
    margin-bottom: 12px;
  }
  .name input {
    width: 260px;
  }
  .head input[type='number'] {
    width: 90px;
  }
  .values {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 16px;
  }
  .values .extras {
    display: grid;
    /* Two columns on a laptop, one on a phone: set by the page's width, never by what's typed. */
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
    gap: 12px 24px;
    align-items: start;
  }
  .values .extras .inputs {
    /* (Partner clues' selects, taller than a box, would nudge it down a pixel.) */
    align-items: flex-start;
  }
  .values .hint {
    display: block;
    min-height: 2lh;
  }
  /* Each block's label, boxes and line share rows with the block beside it: Partner clues' selects wrapping under its
     boxes (a laptop) keep both blocks' "… on the board" lines level. */
  .values .group {
    display: grid;
    grid-row: span 3;
    grid-template-rows: subgrid;
    row-gap: 4px;
  }
  .values .lbl {
    color: var(--muted);
    font-size: 12px;
  }
  .values .inputs {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
  }
  .values input {
    width: 80px;
  }
  /* 🎁 A row value with its "＋ also gives" chip under it. */
  .row-value {
    display: inline-flex;
    flex-direction: column;
    align-items: stretch;
    gap: 2px;
  }
  .row-value .gives {
    max-width: 80px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--muted);
  }
  .row-value .gives.set {
    color: inherit;
  }
  /* A category's, under its tools: the column's width at most (its words in full in its name). */
  .cat-gives {
    align-self: center;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--muted);
  }
  .cat-gives.set {
    color: inherit;
  }
  .drop-ask {
    margin-bottom: 8px;
    padding: 6px 10px;
    border: 1px dashed var(--accent);
    border-radius: 8px;
  }
  .grid-wrap {
    overflow-x: auto;
    padding-bottom: 8px;
  }
  .grid {
    display: grid;
    gap: 6px;
    min-width: min-content;
  }
  .cat {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .cat textarea {
    resize: none;
    background: var(--tile);
    color: #fff;
    font-weight: 700;
    text-align: center;
    text-transform: uppercase;
    border-color: transparent;
    /* Names break between words (a long word is hyphenated, and cut anywhere only when even that doesn't fit). */
    word-break: normal;
    overflow-wrap: break-word;
    hyphens: auto;
  }
  /* Narrow columns (ten, or a narrow window): smaller names, so a word like GEOGRAPHY still fits on a line. */
  /* A name box fills its header, so the headers in a row are one height when one name wraps longer, as on stream. */
  .cat > textarea:not(.sub) {
    flex: 1 1 auto;
  }
  .grid.many .cat textarea:not(.sub) {
    font-size: 12px;
    padding-inline: 2px;
  }
  .scale {
    display: inline-flex;
    gap: inherit;
    white-space: nowrap;
  }
  .round-tools {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: inherit;
    margin-left: auto;
  }
  .cat-tools {
    display: flex;
    justify-content: center;
    gap: 2px;
    /* Line the tool rows up across categories with and without images. */
    margin-top: auto;
  }
  .cat textarea.sub {
    background: var(--panel-2);
    color: var(--text);
    font-size: 12px;
    font-weight: 600;
    border-color: var(--border);
  }
  .cat,
  .tile {
    border-radius: 6px;
  }
  .cat.drop,
  .tile.drop {
    outline: 2px dashed var(--accent);
    outline-offset: 2px;
  }
  .cat {
    position: relative;
  }
  .cat.drop-before::before,
  .cat.drop-after::after {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    background: var(--accent);
  }
  .cat.drop-before::before {
    left: -4px;
  }
  .cat.drop-after::after {
    right: -4px;
  }
  .cat.lifted,
  .tile.lifted {
    opacity: 0.5;
  }
  .grip {
    cursor: grab;
    color: var(--muted);
    font-size: 12px;
    padding: 0 2px;
    align-self: center;
  }
  .swap {
    position: absolute;
    inset: auto 6px 6px auto;
    padding: 1px 6px;
    border-radius: 4px;
    background: var(--accent-fill);
    color: #fff;
    font-size: 12px;
    font-weight: 700;
    pointer-events: none;
  }
  .cat-img {
    position: relative;
    height: 74px;
    background: var(--tile);
    border-radius: 4px;
    overflow: hidden;
    display: grid;
    place-items: center;
  }
  .cat-img img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .cap {
    position: absolute;
    left: 4px;
    right: 4px;
    bottom: 2px;
    text-align: center;
    font-size: 12px;
    font-weight: 800;
    text-transform: uppercase;
    color: #fff;
    text-shadow:
      1px 1px 0 #000,
      -1px -1px 0 #000;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .cat-img-opts {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
  }
  .cat-img-opts select {
    padding: 2px;
    font-size: 12px;
  }
  .cat-img-opts .check {
    gap: 3px;
  }
  .pop {
    position: relative;
  }
  .tile {
    position: relative;
  }
  /* Floated in the value's line (the value and its badges flow beside it, or under it on a narrow tile). */
  .tile .face {
    float: right;
    margin: 0 0 2px 4px;
    width: 44px;
    height: 30px;
    object-fit: contain;
    border-radius: 3px;
    background: rgba(0, 0, 0, 0.3);
  }
  .tip {
    margin: 6px 0 0;
  }
  .tile {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    min-height: 92px;
    padding: 8px;
    background: #0a1060;
    border: 1px solid #1d2690;
    text-align: left;
    white-space: normal;
  }
  .tile.empty {
    background: var(--panel);
    border-style: dashed;
  }
  .val {
    color: var(--value);
    font-weight: 800;
    font-size: 16px;
  }
  .ddn {
    width: 60px !important;
  }
  .dd {
    font-size: 12px;
    background: #7a00ff;
    color: #fff;
    border-radius: 4px;
    padding: 0 4px;
    margin-left: 4px;
    /* (A badge that doesn't fit beside the value goes under it whole, not split across two lines.) */
    white-space: nowrap;
  }
  .badge {
    font-size: 12px;
    color: var(--muted);
  }
  .face-text {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .q {
    font-size: 12px;
    color: #cfd3ff;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .kinds {
    font-size: 13px;
  }
  .missing {
    color: var(--warn);
  }
</style>
