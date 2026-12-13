<!-- Freeform 16:9 slide editor (spec §5.3): toolbar, canvas with handles, and an inspector. -->
<script module lang="ts">
  import { freeOffset, freeSpot, isMediaLink, officeTextPaste, placeNewPicture, placeSpeaker } from '../../lib/editing';
  import { topModal } from '../../lib/modal';

  // The Final tab shows two slide editors at once. Only the one the user last clicked or focused
  // handles keyboard shortcuts, copy and paste (and becoming active clears the other's selection),
  // so a shortcut never reaches a slide that's out of sight. None does while an image editor or the
  // drawpad is open (their keys are their own).
  // A slide opened in a dialog from an editor's inspector (an RPG character's dialogue) is an editor inside it.
  interface Instance {
    clear(): void;
    parent?: Instance;
  }
  const EDITOR = Symbol('slide editor');
  const instances = new Set<Instance>();
  let active: Instance | null = null;
  let imageEditors = 0;
  // An editor went away. The next one to mount takes over: it's the same editor remounted by a
  // Question/Answer tab switch (tabs sit outside the editor, so clicking one doesn't activate it).
  let vacated = false;
  /**
   * Where a new text box goes (added or pasted): low on the slide, under where a question's words usually are (the
   * question stays where it is); one after it steps across (freeSpot).
   */
  const NEW_TEXT_AT = { x: 460, y: 700, w: 1000, h: 300 };
</script>

<script lang="ts">
  import Tips from '../Tips.svelte';
  import { pathShape } from '../../lib/draw';
  import { anchored } from '../../lib/anchored';
  import { fitSlideWidth } from '../../lib/slidefit';
  import { getContext, onDestroy, onMount, setContext, tick, untrack, type Snippet } from 'svelte';
  import { app, toast, editedGame } from '../../lib/app.svelte';
  import type { FitResult } from '../../lib/autofit';
  import { clipboard, copyElements, copyFromMenu, copySlide as copyWholeSlide, pastingGone, pastingOurs } from '../../lib/clipboard.svelte';
  import { addCopied, takeCopiedSlide } from '../../lib/roundcopy';
  import { announce } from '../../lib/announce';
  import { copyIsTheBrowsers } from '../../lib/undokeys';
  import { dropdown } from '../../lib/menustate.svelte';
  import { ACCEPT, addMediaFile, canPlay, mediaUrls, slideImageSize, type LinkAdded } from '../../lib/media.svelte';
  import { pickFile } from '../../lib/fileio';
  import { previewMediaScope } from '../../lib/mediactl.svelte';
  import { isGameDrop } from '../../lib/mediadrop';
  import { checkAdded } from '../../lib/shrink/checks.svelte';
  import { openMediaDialog } from '../../lib/shrink/dialog.svelte';
  import { editOffer } from '../../lib/shrink/apply';
  import { isLinkProblem, isMediaHost, parseMediaLink, youtubeStart } from '../../lib/links';
  import { registerGameFonts, uploadedFamily } from '../../lib/fonts';
  import { clone, restyle } from '../../lib/ops';
  import { followClueLook, keepCardTitles, makeClueText } from '../../lib/cluetext';
  import { loadMyThemes } from '../../lib/mytheme';
  import { themeOrigin } from '../../lib/themesource';
  import { align as alignTo, centreOn, clampOnto, elementsAt, keepOnStage, restack, type Pt, type Restack } from '../../lib/layers';
  import {
    newAudioEl,
    newEmbedEl,
    newId,
    newImageEl,
    newShapeEl,
    newTextEl,
    newVideoEl,
    repairScreenCover,
    SLIDE_H,
    SLIDE_W,
    type EmbedKind,
    type ImageEl,
    type MediaKind,
    type MediaRef,
    type ShapeType,
    type Slide,
    type SlideElement,
    type TextEl,
  } from '../../lib/model';
  import Stage from '../../lib/Stage.svelte';
  import StageRibbon from './StageRibbon.svelte';
  import QuestionBand from '../../play/QuestionBand.svelte';
  import { QUESTION_BAND, slideFit } from '../../play/stagefit';
  import ColorBox from '../../lib/ColorBox.svelte';
  import SlideView from '../../lib/slide/SlideView.svelte';
  import EditLayer from './EditLayer.svelte';
  import GoneLayer from './GoneLayer.svelte';
  import { fileDeleted, itemFileDeleted } from '../../lib/usage';
  import DrawLayer from './DrawLayer.svelte';
  import DrawPad from './DrawPad.svelte';
  import Inspector from './Inspector.svelte';
  import MediaPicker from './MediaPicker.svelte';
  import LinkField from '../LinkField.svelte';
  import ImageEditor from './ImageEditor.svelte';
  import LayersPanel from './LayersPanel.svelte';
  import LayerMenu from './LayerMenu.svelte';
  import ItemBar from './ItemBar.svelte';
  import { itemsNamed, layerLabel, lockedNote, type Align, type LayerAction, type MenuExtra } from '../../lib/layerlabel';
  import { asStageItem } from '../../lib/stageitems';
  import { themeStyle } from '../../lib/theme';
  import { itemsFor, placeElement, take } from '../../lib/nav.svelte';
  import { gameUndo, slideHistory } from '../../lib/slideundo.svelte';
  import { itemPlace } from '../../lib/historylabel';
  import { canGive, prizeBadge } from '../prizetoken';
  import { aThing, countOf, Page, setSlideNouns, SLIDE_NOUNS, type SlideNouns } from './nouns';

  let {
    slide,
    styletargets,
    stylecategory = false,
    styleslides = false,
    stylescope,
    quickfield,
    placeholder,
    badge,
    fill = false,
    fitheight = false,
    objectsection,
    tools,
    menuextras,
    hotspots = false,
    fallbackBg = 'var(--tile)',
    tabbed = false,
    sidetop,
    nouns = SLIDE_NOUNS,
    overlay,
    coverable = false,
    gives = false,
    rewardhint = false,
    quiet = false,
    stageitems = false,
    previewabove = '',
  }: {
    slide: Slide;
    /** The main text elements "Use this style elsewhere" restyles for a scope (the host knows the round). */
    styletargets?: (el: TextEl, scope: string) => TextEl[];
    /** Offer "this category" in "Use this style elsewhere" (a clue's slides, not the Final's). */
    stylecategory?: boolean;
    /** A slides round's: "Use this style elsewhere" offers its other slides, not questions and answers. */
    styleslides?: boolean;
    /** The slides "Use this style elsewhere" starts on (a Final's questions + answers: it mostly has one question slide). */
    stylescope?: string;
    /**
     * The host's quick box (its data-field) that holds this slide's main text: Ctrl+V of a picture or copied items there
     * puts them here (in the other side's box, it says to open that slide).
     */
    quickfield?: 'q' | 'a' | 'card';
    /** Shown in the slide's main text box while it's empty. */
    placeholder?: string;
    /** A ribbon in the canvas corner, e.g. "ANSWER". */
    badge?: string;
    /** Fill the parent's height and fit the canvas to both width and height (the clue editor). */
    fill?: boolean;
    /**
     * No taller than the window has room for below what's above it on the page (a slides round's, a Final's, the
     * tiebreaker's), so the whole slide shows without scrolling. A page can set `--fit-floor`, a width it never goes
     * under (the Final's: its size at the readable width, where its settings above leave a laptop little room).
     */
    fitheight?: boolean;
    /** Extra inspector settings for the selected item (RPG screens: class, secret, host notes). */
    objectsection?: Snippet<[SlideElement]>;
    /** Extra toolbar buttons (RPG screens: spawn point, items; a tile's question slides: 💠 Tokens ▾). `add` puts an element on the slide; the selected item, if one. */
    tools?: Snippet<[(el: SlideElement) => void, SlideElement | undefined]>;
    /** ⬚ Hotspot in Shape ▾ (RPG screens, where a hotspot's class makes it a doorway, a shop…; it does nothing elsewhere). */
    hotspots?: boolean;
    /** The selected item's own extras in its right-click menu (an RPG object's 🤫 Secret and ＋ Add button…). */
    menuextras?: (el: SlideElement) => MenuExtra[];
    /** What shows with no background set: the theme's tile color, or the color a board game or RPG screen has on stage. */
    fallbackBg?: string;
    /** It has slide tabs (a clue's, a Final's, the tiebreaker's, a slides round's), with their 📋 Paste slide. */
    tabbed?: boolean;
    /**
     * Above the inspector, in its column (a 🤫 card's 📱 On their phone when there's no room for it beside the slide
     * editor): the slide keeps its size and the selected item's bar stays in sight.
     */
    sidetop?: Snippet;
    /**
     * What it calls the things on it and the page: an RPG screen's objects on a screen (its 💠 Tokens ▾ adds a pile of
     * tokens), a board's pictures on the board; a slide's items otherwise.
     */
    nouns?: SlideNouns;
    /**
     * Drawn over the slide while it's edited (not in a preview), under the selection's frames: a guide that clicks and
     * drags go through (a board game's spaces and links over its backdrop). Never on stream: it's the editor's only.
     */
    overlay?: Snippet;
    /**
     * Its items can be covered in play (Inspector's 🙈 Hidden in play): a clue's slides, a Final's, a slides round's, the
     * tiebreaker's. Never a 🤫 card's. 'screen': an RPG screen's, whose objects keep the look their own panel sets
     * (ObjectPanel's 🙈 Hidden in play, never the Inspector's, and never 🏅 ranked).
     */
    coverable?: boolean | 'screen';
    /**
     * Its pictures and text boxes can be 💠 Prizes (Inspector's 💠 Prize), each with a badge that says what it gives: a
     * tile's question slides and answer (not a 💰 Everyone wagers tile's), a Slides round's slides, a Final's question and
     * answer, a board game zone's screen.
     */
    gives?: boolean;
    /** A tile's slide: a 💠 Prize's settings point to 🎁 in the tile's head (Inspector's `rewardhint`). */
    rewardhint?: boolean;
    /**
     * On stream (the stage's items edited in play, in one window): nothing here names a file. A picture, video, sound
     * or font is taken from this computer, in the computer's own window, not from the game's files (the picker lists
     * them by name); what's added is named by what it is, so Layers never shows its file's name; a toast doesn't either.
     * Not on an RPG screen (`coverable` 'screen'), where a name makes an object: what's added stays unnamed scenery there,
     * and Layers reads it as what it is all the same (layerLabel's `quiet`).
     */
    quiet?: boolean;
    /**
     * The stage's own items, edited in play (⚙ Advanced edit): what's pasted becomes one of them (asStageItem), with an
     * audience window too. Once that closes, this window is the one on stream, its Layers with it.
     */
    stageitems?: boolean;
    /**
     * Words ▶ Preview draws in a band across the top, the slide smaller under it, as the stage does (a clue's answer
     * with 📺 the question above it). Nothing while it's edited.
     */
    previewabove?: string;
  } = $props();
  setSlideNouns(() => nouns);
  /** ▶ Preview with the question above the answer: the slide's size and place under the band. */
  const aboveFit = $derived(previewabove ? slideFit(QUESTION_BAND, 0) : null);
  let editingImage = $state<string | null>(null);
  const imageEl = $derived(slide.elements.find((e) => e.id === editingImage && e.kind === 'image') as ImageEl | undefined);

  /** An RPG screen's own buttons fill the toolbar's row: they wrap inside it, and Background ▾ leads the group at the right. */
  const crowded = $derived(!!tools && hotspots);
  const game = $derived(editedGame());
  /** The slide's background follows the theme when it has none of its own (not a board game's or RPG screen's). */
  const themedBg = $derived(fallbackBg === 'var(--tile)');
  const plainBg = $derived(themedBg ? game.theme.tile : fallbackBg);
  let selected = $state<string[]>([]);
  let picker = $state<MediaKind | null>(null);
  let replacing = $state<string | null>(null);
  /** The Inspector button (🔁 Use another picture…, font ＋) its picker drops from. */
  let pickerFrom = $state<HTMLElement>();
  let shapeMenu = $state(false);
  /** The Background ▾ box: the slide's color, picture and reset. `bgAt`: opened from the slide's menu, at the pointer. */
  let bgMenu = $state(false);
  let bgAt = $state<{ x: number; y: number } | null>(null);
  let bgAnchor = $state<HTMLElement>();
  /** ✏️ Draw is on: the next drag on the canvas draws a line. */
  let drawing = $state(false);
  /** The drawpad is open: a whole drawing, inserted as one picture. */
  let drawpad = $state(false);

  async function insertDrawing(png: Blob, box: { x: number; y: number; w: number; h: number }): Promise<void> {
    drawpad = false;
    try {
      // The picture's file and the picture on the slide: one step.
      await undoApi.stepAsync('Added drawing', async () => {
        const ref = await addMediaFile(game, png, 'drawing.png');
        const el = newImageEl(ref.id, box.w, box.h);
        Object.assign(el, { x: box.x, y: box.y, name: 'Drawing' });
        add(el);
      });
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    }
  }
  /** The 🌐 Link box: the link it started with (pasted or dropped) and where the item goes. */
  let linkBox = $state<{ initial: string; at?: { x: number; y: number }; key: number } | null>(null);
  let linkKey = 0;
  let previewKey = $state(0);
  let previewing = $state(false);
  let previewMuted = $state(false);
  let textArea = $state<HTMLTextAreaElement>();
  let canvasEl = $state<HTMLDivElement>();
  let root = $state<HTMLDivElement>();
  /** With `fitheight`: the slide's widest, for its whole height to show with the page at its top. */
  let fitW = $state<number | null>(null);
  $effect(() => {
    if (!fitheight || !root || !canvasEl) return;
    const canvas = canvasEl;
    const page = root.parentElement;
    let scroller = page;
    while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    const measure = () => {
      const bottom = scroller ? scroller.getBoundingClientRect().bottom : innerHeight;
      // (Where the slide's box starts with the page scrolled to its top.)
      const w = fitSlideWidth(canvas.getBoundingClientRect().top + (scroller?.scrollTop ?? 0), bottom);
      if (w !== fitW) fitW = w;
    };
    measure();
    // (What's above it changes height as it's typed in, or as the window does. A box of its own around it, as the
    // Final's beside 📱 On their phone, keeps its size then: the page around that box doesn't.)
    const watch = new ResizeObserver(measure);
    for (const el of [page, page?.parentElement, scroller]) if (el) watch.observe(el);
    return () => watch.disconnect();
  });
  /** Fitted font size of each text element, as drawn on the canvas. */
  let fits = $state<Record<string, FitResult>>({});
  // Layers: items hidden while editing (editor-only, never saved or undone), the item under the
  // mouse, and the right-click menu.
  let hidden = $state<string[]>([]);
  let hovered = $state<string | null>(null);
  /** `from`: a Layers row's name, opened from it (the keys go back there after). */
  let menu = $state<{ x: number; y: number; at: Pt; stack: SlideElement[]; from?: HTMLElement } | null>(null);
  /** A 🤫 card's editor (saved cards, partner clue cards, deal part cards): Sound only isn't used there. */
  const onCard = $derived(quickfield === 'card');
  const editView = $derived(hidden.length ? { ...slide, elements: slide.elements.filter((e) => !hidden.includes(e.id)) } : slide);

  const single = $derived(selected.length === 1 ? slide.elements.find((e) => e.id === selected[0]) : undefined);
  // Items an undo took away are no longer selected (or hidden).
  $effect(() => {
    const ids = new Set(slide.elements.map((e) => e.id));
    untrack(() => {
      if (selected.some((id) => !ids.has(id))) selected = selected.filter((id) => ids.has(id));
      if (hidden.some((id) => !ids.has(id))) hidden = hidden.filter((id) => ids.has(id));
    });
  });
  // An undo or redo that changed an item on this slide selects it (and the others it changed with it).
  const handled = { seq: 0 };
  $effect(() => {
    const place = take(handled);
    const id = place && placeElement(place);
    untrack(() => {
      if (!id || previewing || !slide.elements.some((e) => e.id === id)) return;
      selected = itemsFor(id, slide.elements);
      activate();
    });
  });
  const topZ = () => Math.max(0, ...slide.elements.map((e) => e.zIndex)) + 1;

  // ---------- Which editor takes the keyboard ----------
  const me: Instance = { clear: () => (selected = []), parent: getContext<Instance | undefined>(EDITOR) };
  setContext(EDITOR, me);
  const opener = (i: Instance) => {
    for (let p = me.parent; p; p = p.parent) if (p === i) return true;
    return false;
  };
  function activate(): void {
    if (active === me) return;
    // A slide opened from this one is in charge while its dialog is open (clicks in the dialog reach both).
    if ([...instances].some((i) => i.parent === me)) return;
    active = me;
    // The editor it was opened from keeps its selection: the dialog belongs to what's selected there.
    for (const i of instances) if (i !== me && !opener(i)) i.clear();
  }
  /**
   * A dialog from outside this editor is open over it (⚙ Settings, ℹ About, the clue's 🖼️ Tile image picker): the keys
   * are its. Inside a dialog (the clue editor, a screen edited live), only one open in that dialog counts: an object's
   * card beside it isn't over it.
   */
  function covered(): boolean {
    if (!root) return false;
    const within = root.parentElement?.closest('[role="dialog"]') ?? document;
    return [...within.querySelectorAll('[role="dialog"]')].some((d) => !d.contains(root!) && !root!.contains(d));
  }
  function inCharge(): boolean {
    // (A window over the clue editor or this slide's own, such as ✎ Edit video, has the keys, even with the focus lost.)
    const top = topModal();
    if (top && root && !top.contains(root)) return false;
    return imageEditors === 0 && !covered() && (active === me || (!active && instances.size === 1));
  }
  onMount(() => {
    instances.add(me);
    if (!active || vacated || me.parent) activate();
    vacated = false;
    registerGameFonts(game);
    return () => {
      instances.delete(me);
      if (active === me) active = null;
      vacated = true;
    };
  });
  $effect(() => {
    if (!imageEl) return;
    imageEditors++;
    return () => imageEditors--;
  });
  $effect(() => {
    if (!drawpad) return;
    imageEditors++;
    return () => imageEditors--;
  });

  // ---------- Undo ----------
  // The game's undo history (a discrete action is a step of its own, a drag is one step, and Ctrl+Z / Ctrl+Y are the
  // editor's); while a screen is edited live during play, a history of the slide's own (slideundo.svelte.ts).
  const undoApi = untrack(() => (app.editGame ? slideHistory(slide) : gameUndo));
  /**
   * ↶ ↷ of its own: in a window over the editor (the clue editor, a screen's window), which covers the header's, and
   * for a slide's own history during play. Elsewhere the header's are the ones.
   */
  let ownUndo = $state(untrack(() => !!app.editGame));
  onMount(() => {
    if (root?.closest('[aria-modal="true"]')) ownUndo = true;
  });
  /** Record a discrete edit as its own undo step (`label`: its name in the History, else named from what changed). */
  const edit = (fn: () => void, label: string | null = null) => undoApi.step(label, fn);
  /** The drag going on (one step until it ends). */
  let endDrag: (() => void) | null = null;
  onDestroy(() => endDrag?.());

  // A short note on the canvas, optionally with an Undo button ("Deleted text box · Undo"). It goes
  // away after a few seconds or as soon as something changes again, so its Undo always means that step.
  let notice = $state<{ text: string; undo?: () => void; at: unknown } | null>(null);
  let noticeTimer: ReturnType<typeof setTimeout> | undefined;
  function tell(text: string, undoFn?: () => void): void {
    notice = { text, undo: undoFn, at: undoApi.top };
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => (notice = null), 6000);
  }

  const NAMES: Record<SlideElement['kind'], string> = { text: 'text box', image: 'image', video: 'video', audio: 'sound', shape: 'shape', embed: 'link' };
  const describe = (els: SlideElement[]) => (els.length === 1 ? NAMES[els[0].kind] : countOf(els.length, nouns));
  /** The items as the History names a step done to them: shape “Ellipse”, 3 shapes, 3 items. */
  const named = (els: SlideElement[]) => itemsNamed(els, game, onCard, nouns.things, quiet);
  /** A name is what makes an item an object here (an RPG screen's): `quiet` never gives one of its own. */
  const nameMakesObject = $derived(coverable === 'screen');

  // ---------- 💠 Make this a token… (a slide whose items can be prizes: its 💠 Prize section's New token box) ----------
  /** The picture or text box the Inspector's New token box is open for. */
  let tokenFor = $state<string | null>(null);
  /** The line on a picture's or a text box's menu where its items can be 💠 Prizes: it opens its 💠 Prize section's box. */
  function prizeExtras(el: SlideElement): MenuExtra[] {
    if (!gives || !canGive(el)) return [];
    return [{ label: '💠 Make this a token…', title: 'A new token with this as its look', onclick: () => void tick().then(() => (tokenFor = el.id)) }];
  }

  // ---------- Adding elements ----------
  /**
   * `also`: more changes in the same undo step (moving the question's text out of a new picture's way). `keys`: the
   * keyboard goes on from the slide even when a button has it (a file picked from 🖼️ Picture, 🎞️ Video, 🔊 Sound or 🌐 Link,
   * whose button takes the focus back as its picker closes, or a file dropped or pasted), so Delete, the arrows and
   * Enter work on the new item.
   */
  function add(el: SlideElement, at?: { x: number; y: number }, also?: () => void, keys = false): void {
    edit(() => {
      el.zIndex = topZ();
      if (at) {
        // Centred on the pointer, but never partly off the slide (dropped near an edge).
        el.x = Math.round(at.x - el.w / 2);
        el.y = Math.round(at.y - el.h / 2);
        clampOnto(el, SLIDE_W, SLIDE_H);
      }
      also?.();
      slide.elements.push(el);
      selected = [el.id];
    });
    // Added from a menu (which has closed) or a button that's gone: the keyboard carries on from the canvas, not the page.
    void tick().then(() => {
      const a = document.activeElement;
      if (!a || a === document.body || (keys && !a.closest('input, textarea, select, [contenteditable]'))) canvasEl?.focus({ preventScroll: true });
    });
  }

  /** 🅣 Text, or ＋ Text here from the right-click menu (`at`: where it goes). */
  function addText(at?: Pt): void {
    let t: TextEl;
    if (!slide.elements.some((e) => e.kind === 'text') && !at) {
      // No main text any more (it was deleted): bring it back full-slide and shrink-to-fit.
      t = newTextEl('');
      // A clue's main text comes back in the theme's clue text, its whole look (the hosts with styletargets are the
      // clue-type slides), and follows it from then on.
      if (styletargets) followClueLook(game.theme, t);
    } else {
      t = newTextEl('New text', { ...NEW_TEXT_AT });
      t.size = 90;
      Object.assign(t, freeSpot(t, slide.elements));
    }
    add(t, at);
    focusText(true);
  }

  /**
   * Double-click or Enter on one item opens its editor: a text box its Text field, a picture ✎ Edit image, a video or
   * sound ✎ Edit video / sound (its Plays from box when its file can't be edited here), a link its Link box, a shape its
   * Fill (a line its Color). The panel's box is marked data-opens.
   */
  function openEditor(el: SlideElement): void {
    if (el.kind === 'text') return focusText(false);
    // (A picture whose file was deleted in 🖼️ Media has nothing to edit: its panel says so, with 🔁 Use another picture….)
    if (el.kind === 'image' && !itemFileDeleted(game, el)) return void (editingImage = el.id);
    if ((el.kind === 'video' || el.kind === 'audio') && editOffer(game.media.find((m) => m.id === el.media)) === 'on')
      return openMediaDialog({ mode: 'edit', id: el.media, item: el });
    selected = [el.id];
    const box = el.kind === 'image' ? '[data-replace]' : '[data-opens]';
    void tick().then(() => root?.querySelector<HTMLElement>(`.insp ${box}`)?.focus());
  }

  /** The Layers row being renamed (F2 on an item that isn't a text box, as in the Layers list). */
  let renaming = $state<string | null>(null);
  function renameInLayers(el: SlideElement): void {
    const box = root?.querySelector<HTMLDetailsElement>('details.layers-box');
    if (box) box.open = true;
    renaming = el.id;
  }

  /** Put the cursor in the Inspector's text field (after the canvas selection has rendered it). */
  function focusText(selectAll: boolean): void {
    tick().then(() => {
      if (!textArea) return;
      textArea.focus();
      if (selectAll) textArea.select();
      else textArea.setSelectionRange(textArea.value.length, textArea.value.length);
    });
  }

  /** Put a file on the slide. `gif`: a GIF turned into a video (GIPHY, Imgur .gifv), so it loops silently. */
  async function addMedia(kind: MediaKind, id: string, at?: { x: number; y: number }, gif = false): Promise<void> {
    if (kind === 'image') {
      const { w, h } = await slideImageSize(id);
      const el = newImageEl(id, w, h);
      if (quiet && !nameMakesObject) el.name = 'Picture';
      // Not dropped somewhere: clear of the text (a question alone moves into a band under the picture, the same step).
      add(el, at, at ? undefined : () => placeNewPicture(slide.elements, el), true);
    } else if (kind === 'video') {
      const v = newVideoEl(id);
      if (quiet && !nameMakesObject) v.name = 'Video';
      if (gif) Object.assign(v, { loop: true, muted: true });
      // Clear of the text, as a picture is.
      add(v, at, at ? undefined : () => placeNewPicture(slide.elements, v), true);
    } else if (kind === 'audio') {
      const a = newAudioEl(id);
      if (quiet && !nameMakesObject) a.name = 'Sound';
      // Beside the speakers already there, clear of the text where there's room (never on top of the last one).
      add(a, at, at ? undefined : () => placeSpeaker(slide.elements, a), true);
    } else if (kind === 'font') {
      await registerGameFonts(game);
      if (single?.kind === 'text') single.font = `'${uploadedFamily(id)}', sans-serif`;
      toast(single?.kind === 'text' ? 'Font added and used for this text box' : 'Font added: pick it from the Font list');
    }
  }

  async function picked(id: string): Promise<void> {
    // What the file is, not which button picked it (an .mp4 uploaded through 🖼️ Picture is a video).
    const own = game.media.find((m) => m.id === id)?.kind;
    const kind = own && own !== 'font' && picker !== 'font' ? own : picker!;
    picker = null;
    if (replacing) {
      const el = slide.elements.find((e) => e.id === replacing);
      replacing = null;
      if (el && (el.kind === 'image' || el.kind === 'video' || el.kind === 'audio') && kind !== el.kind)
        return void toast(
          `That file is ${KIND_WORD[kind] ?? 'another kind of file'}: this ${nouns.thing} takes ${KIND_WORD[el.kind]} (add it as its own ${nouns.thing} instead)`,
          4000,
        );
      if (el && (el.kind === 'image' || el.kind === 'video' || el.kind === 'audio'))
        edit(() => {
          el.media = id;
          // (On stream: one with no name of its own would show its new file's in Layers.)
          if (quiet && !nameMakesObject) el.name ??= el.kind === 'image' ? 'Picture' : el.kind === 'video' ? 'Video' : 'Sound';
          if (el.kind === 'image') {
            el.editedMedia = undefined;
            el.edits = undefined;
            el.uneditedSize = undefined;
          }
        });
      return;
    }
    await addMedia(kind, id);
  }

  const KIND_WORD: Partial<Record<MediaKind, string>> = { image: 'a picture', video: 'a video', audio: 'a sound' };

  /**
   * Ask for a file: a picture, video or sound to add, or to put in place of item `rep`'s; a font. From the game's files
   * and this computer's (the picker, dropping from `from`), or on stream (`quiet`) from this computer only.
   */
  function pick(kind: MediaKind, rep: string | null = null, from?: HTMLElement): void {
    if (quiet) return void pickOwn(kind, rep);
    replacing = rep;
    picker = kind;
    pickerFrom = from;
  }

  // On stream from now on (the audience window closed): an open picker goes, as it lists the game's files by name.
  $effect(() => {
    if (!quiet) return;
    untrack(() => {
      picker = null;
      replacing = null;
    });
  });

  /** On stream: a file from this computer, in the computer's own window, then as one picked in the picker is. */
  async function pickOwn(kind: MediaKind, rep: string | null): Promise<void> {
    const file = await pickFile(ACCEPT[kind]);
    if (!file) return;
    try {
      // The file and the item it makes: one step.
      await undoApi.stepAsync(null, async () => {
        const ref = await addMediaFile(game, file, file.name, {}, { quiet: true });
        if ((ref.kind === 'font') !== (kind === 'font')) throw new Error('another kind of file');
        if ((ref.kind === 'video' || ref.kind === 'audio') && !canPlay(ref.mime))
          toast('⚠ This browser may not play that file. Try converting it to MP4 (H.264) or MP3.');
        // (Never shown: `picked` reads which button asked, and takes them back at once.)
        replacing = rep;
        picker = kind;
        await picked(ref.id);
      });
    } catch {
      // (The toast is on stream: it doesn't name the file.)
      toast(`That file isn’t ${kind === 'font' ? 'a font' : (KIND_WORD[kind] ?? 'one')} that can be used here`, 4000);
    }
  }

  /** A finished freehand stroke (slide coordinates) becomes a 'path' shape sized to fit it. */
  function addDrawing(pts: [number, number][], closed: boolean): void {
    drawing = false;
    const el = pathShape(pts, closed);
    // The editor's lines are white (play-time drawings take the host's color).
    if (!closed) el.stroke = '#ffffff';
    add(el);
  }

  function addHotspot(): void {
    shapeMenu = false;
    const el = newShapeEl('rect');
    Object.assign(el, { hotspot: true, fill: 'transparent', strokeWidth: 0, name: 'Hotspot' });
    add(el);
  }

  function addShape(shape: ShapeType): void {
    shapeMenu = false;
    add(newShapeEl(shape));
  }

  // ---------- Links (🌐 Link, or a link pasted or dropped on the slide) ----------
  function openLink(initial = '', at?: { x: number; y: number }): void {
    linkBox = { initial, at, key: ++linkKey };
  }

  /** A site's own player (YouTube, Streamable, Google Drive's player) as a slide item. */
  function addEmbed(url: string, kind: EmbedKind, at?: { x: number; y: number }): void {
    const el = newEmbedEl(url, kind);
    if (kind === 'youtube') el.startAt = youtubeStart(url);
    // Clear of the text, as a picture is (a sound's speaker stays in its corner).
    add(el, at, at || kind === 'remoteAudio' ? undefined : () => placeNewPicture(slide.elements, el), true);
  }

  /** The link box turned a link into a file (downloaded, or a live link): put it on the slide. */
  async function linked(ref: MediaRef, added: LinkAdded | null): Promise<void> {
    const at = linkBox?.at;
    linkBox = null;
    await addMedia(ref.kind, ref.id, at, !!added?.link.gif);
  }

  /** A YouTube or Streamable link goes straight on; any other link opens the link box (download, progress, Cancel). */
  function addLinkEl(url: string, at?: { x: number; y: number }): void {
    const link = parseMediaLink(url);
    if (link && !isLinkProblem(link) && link.embed) addEmbed(link.source, link.embed, at);
    else openLink(url, at);
  }

  /** Pasted or dropped text: a media link becomes media; other text fills the empty main text box or a new one. */
  function addTextContent(text: string, at?: { x: number; y: number }): void {
    if (isMediaLink(text, isMediaHost)) return addLinkEl(text.trim(), at);
    const main = slide.elements.find((e): e is TextEl => e.kind === 'text');
    if (main && !main.text.trim()) {
      edit(() => (main.text = text));
      selected = [main.id];
      return;
    }
    const t = newTextEl(text, { ...NEW_TEXT_AT });
    t.size = 90;
    Object.assign(t, freeSpot(t, slide.elements));
    add(t, at);
  }

  // The files and the items they make: one step.
  function dropFiles(files: FileList, at: { x: number; y: number }): Promise<void> {
    return undoApi.stepAsync(null, async () => {
      for (const file of Array.from(files)) {
        try {
          const ref = await addMediaFile(game, file, file.name, {}, { quiet });
          if (!quiet) checkAdded(ref);
          await addMedia(ref.kind, ref.id, at);
        } catch (e) {
          // (On stream the toast doesn't name the file.)
          toast(quiet ? 'That file isn’t a picture, video or sound that can be used here' : (e as Error).message);
        }
      }
    });
  }

  function ondrop(e: DragEvent): void {
    // (A game or theme file goes on to the editor, which opens it.)
    if (isGameDrop(e)) return;
    e.preventDefault();
    const dt = e.dataTransfer;
    if (!dt || !canvasEl || previewing) return;
    activate();
    const stageEl = canvasEl.querySelector('.stage') as HTMLElement;
    const r = stageEl.getBoundingClientRect();
    const at = { x: ((e.clientX - r.left) / r.width) * SLIDE_W, y: ((e.clientY - r.top) / r.height) * SLIDE_H };
    if (dt.files.length) return void dropFiles(dt.files, at);
    // A link or an image dragged from another browser tab, or some selected text.
    const uri = dt
      .getData('text/uri-list')
      .split(/\r?\n/)
      .find((l) => l.trim() && !l.startsWith('#'));
    const text = (uri ?? dt.getData('text/plain')).trim();
    if (text) addTextContent(text, at);
  }

  // ---------- Selection actions ----------
  /** The selected items that can change, and how many selected ones are locked (left alone). */
  function selection(): { free: SlideElement[]; locked: number; held: SlideElement[] } {
    const all = slide.elements.filter((e) => selected.includes(e.id));
    const free = all.filter((e) => !e.locked);
    return { free, locked: all.length - free.length, held: all.filter((e) => e.locked) };
  }

  /** Delete the selected items, keeping locked ones. `verb` names it in the notice ("Cut image · Undo"). */
  function remove(verb = 'Deleted'): void {
    const { free: gone, locked } = selection();
    if (!gone.length) {
      if (locked) tell(lockedNote(locked, nouns.thing));
      return;
    }
    const ids = new Set(gone.map((e) => e.id));
    undoApi.step(`${verb} ${named(gone)}`, () => {
      slide.elements = slide.elements.filter((e) => !ids.has(e.id));
      selected = selected.filter((id) => !ids.has(id));
    });
    tell(`${verb} ${describe(gone)}${locked ? ` · ${lockedNote(locked, nouns.thing)}` : ''}`, undoApi.undo);
  }

  function duplicate(): void {
    const from = slide.elements.filter((e) => selected.includes(e.id));
    if (!from.length) return;
    undoApi.step(`Duplicated ${named(from)}`, () => {
      // On top of the rest, stacked among themselves as the originals are (a caption stays over its picture).
      const copies = [...from].sort((a, b) => a.zIndex - b.zIndex).map((e) => ({ ...clone(e), id: newId(), x: e.x + 30, y: e.y + 30 }));
      const z = topZ();
      for (const [i, c] of copies.entries()) {
        c.zIndex = z + i;
        // A copy of a locked item comes unlocked: on top of everything, a locked one couldn't be clicked or moved.
        delete c.locked;
        // (A copy of an item at the bottom-right edge stays partly on the slide.)
        keepOnStage(c, SLIDE_W, SLIDE_H);
      }
      slide.elements.push(...copies);
      selected = copies.map((c) => c.id);
    });
  }

  /** Restack the selection (Inspector, right-click menu, Ctrl+] / Ctrl+[) as one undo step. */
  const RESTACKED: Record<Restack, [string, string]> = {
    front: ['Brought', 'to the front'],
    forward: ['Brought', 'forward'],
    backward: ['Sent', 'backward'],
    back: ['Sent', 'to the back'],
  };
  function restackSelected(dir: Restack): void {
    const els = slide.elements.filter((e) => selected.includes(e.id));
    if (!els.length) return;
    const [verb, where] = RESTACKED[dir];
    undoApi.step(`${verb} ${named(els)} ${where}`, () => restack(slide.elements, selected, dir));
  }

  function order(dir: 'front' | 'back' | 'up' | 'down'): void {
    restackSelected(dir === 'up' ? 'forward' : dir === 'down' ? 'backward' : dir);
  }

  /**
   * A choice made in the right-click menu puts the keys back on the canvas before the menu goes, and before the choice
   * runs (one that opens something, Text here or Background…, then takes them): in the clue editor they'd land on the
   * nearest button, 🅣 Text, so Delete did nothing and Enter added a text box.
   */
  function menuKeysHome(): void {
    if (!document.activeElement?.closest('[role="menu"]')) return;
    const from = menu?.from;
    if (from?.isConnected) from.focus({ preventScroll: true });
    else canvasEl?.focus({ preventScroll: true });
  }

  /** A right-click menu choice (`at`: where on the slide the menu was opened; `client`: and in the window). */
  function menuAction(a: LayerAction, at?: Pt, client?: { x: number; y: number }): void {
    if (a.startsWith('align-')) align(a.slice(6) as Align);
    else if (a === 'front' || a === 'forward' || a === 'backward' || a === 'back') restackSelected(a);
    else if (a === 'duplicate') duplicate();
    else if (a === 'lock' || a === 'unlock') {
      const els = slide.elements.filter((e) => selected.includes(e.id) && !e.locked === (a === 'lock'));
      if (els.length)
        edit(
          () => {
            for (const e of els) e.locked = a === 'lock' || undefined;
          },
          `${a === 'lock' ? 'Locked' : 'Unlocked'} ${named(els)}`,
        );
    } else if (a === 'hide') {
      // Editor-only (not part of the slide), so it's never an undo step.
      hidden = [...hidden, ...selected];
      selected = [];
    } else if (a === 'delete') remove();
    else if (a === 'copy') copyFromMenu((data) => toast(`Copied ${copied(data)}`));
    else if (a === 'cut') cut(null);
    else if (a === 'paste') pasteItems(at);
    else if (a === 'copy-slide') copySlide();
    else if (a === 'paste-over') pasteSlide();
    else if (a === 'select-all') selectAll();
    else if (a === 'add-text') addText(at);
    else if (a === 'background') {
      // The toolbar's Background box, at the pointer, the keys in it.
      bgAt = client ?? null;
      bgMenu = true;
      void tick().then(() => root?.querySelector<HTMLElement>('.bg-menu input, .bg-menu button:not(:disabled)')?.focus());
    } else if (a === 'rename' && single) renameInLayers(single);
    else if (a === 'replace' && (single?.kind === 'image' || single?.kind === 'video' || single?.kind === 'audio')) {
      // As the panel's 🔁 Use another picture… (video…, sound…) does (its picker drops from there).
      pick(single.kind, single.id, root?.querySelector<HTMLElement>('.insp [data-replace]') ?? undefined);
    } else if (a === 'edit-image' && single?.kind === 'image') editingImage = single.id;
    else if (a === 'edit-media' && (single?.kind === 'video' || single?.kind === 'audio')) openMediaDialog({ mode: 'edit', id: single.media, item: single });
    else if (a === 'edit' && single) openEditor(single);
  }

  /** Ctrl+A: every item that isn't locked or hidden. */
  function selectAll(): void {
    selected = slide.elements.filter((x) => !x.locked && !hidden.includes(x.id)).map((x) => x.id);
  }

  /**
   * Tab on the canvas: the next item down the stack (Shift: up). Past the last one, Tab goes on to the next control as
   * anywhere else (false: the key isn't taken); Shift+Tab before the first leaves nothing selected, then goes back too.
   */
  function cycle(dir: 1 | -1): boolean {
    const list = slide.elements.filter((e) => !hidden.includes(e.id)).sort((a, b) => b.zIndex - a.zIndex);
    if (!list.length) return false;
    const i = selected.length ? list.findIndex((e) => e.id === selected[selected.length - 1]) : -1;
    const j = i < 0 && dir < 0 ? -1 : i + dir;
    if (j >= list.length || (j < 0 && !selected.length)) return false;
    selected = j < 0 ? [] : [list[j].id];
    // Screen readers hear which item it is: "Rectangle, 2 of 5, locked".
    if (j < 0) announce('Nothing selected');
    else announce(`${layerLabel(list[j], game, onCard, quiet)}, ${j + 1} of ${list.length}${list[j].locked ? ', locked' : ''}`);
    return true;
  }

  /**
   * Shift+F10 or the menu key on the canvas: the right-click menu for the selection (at its middle), or for the slide
   * when nothing is selected.
   */
  function keyMenu(): void {
    const stageEl = canvasEl?.querySelector('.stage');
    if (!stageEl) return;
    const r = stageEl.getBoundingClientRect();
    const last = slide.elements.find((e) => e.id === selected[selected.length - 1]);
    const at = last ? { x: last.x + last.w / 2, y: last.y + last.h / 2 } : { x: SLIDE_W / 2, y: SLIDE_H / 2 };
    const stack = last
      ? elementsAt(
          slide.elements.filter((e) => !hidden.includes(e.id)),
          at,
        )
      : [];
    menu = { x: r.left + (at.x / SLIDE_W) * r.width, y: r.top + (at.y / SLIDE_H) * r.height, at, stack };
  }

  /** ⋯ in the side panel's bar: the selection's menu (none selected: the slide's), the keys back on the ⋯ after. */
  function menuFrom(from: HTMLElement): void {
    const r = from.getBoundingClientRect();
    const last = slide.elements.find((e) => e.id === selected[selected.length - 1]);
    const at = last ? { x: last.x + last.w / 2, y: last.y + last.h / 2 } : { x: SLIDE_W / 2, y: SLIDE_H / 2 };
    menu = { x: r.left, y: r.bottom + 2, at, stack: [], from };
  }

  /** How the History names Align (# is the items): several line up with each other, one goes to the slide's edge or middle. */
  const ALIGNED: Record<Align, [several: string, one: string]> = $derived({
    left: ['Lined up the left edges of #', `Moved # to the ${nouns.page}'s left edge`],
    hcenter: ['Lined up the middles of # across', `Centered # across the ${nouns.page}`],
    right: ['Lined up the right edges of #', `Moved # to the ${nouns.page}'s right edge`],
    top: ['Lined up the top edges of #', `Moved # to the ${nouns.page}'s top edge`],
    vcenter: ['Lined up the middles of # down', `Centered # down the ${nouns.page}`],
    bottom: ['Lined up the bottom edges of #', `Moved # to the ${nouns.page}'s bottom edge`],
    hdistribute: ['Spaced # evenly across', 'Spaced # evenly across'],
    vdistribute: ['Spaced # evenly down', 'Spaced # evenly down'],
  });
  function align(how: Align): void {
    const { free, held } = selection();
    const spacing = how === 'hdistribute' || how === 'vdistribute';
    // Locked items don't move, but the others line up with them (spacing evenly is only for the ones that move).
    const fixed = spacing ? [] : held;
    if (free.length)
      undoApi.step(ALIGNED[how][free.length + fixed.length > 1 ? 0 : 1].replace('#', named(free)), () => alignTo(free, how, SLIDE_W, SLIDE_H, fixed));
    // Said when locked items were left out of spacing, or when nothing could move at all (as a nudge says it).
    if (held.length && (spacing || !free.length)) tell(lockedNote(held.length, nouns.thing));
  }

  // Restyling many slides is one step, so it's done at once and offers Undo (the words stay the same). Everything in the
  // whole game makes the style the game's clue text in 🎨 Theme too, in the same step: one Undo puts both back.
  function applyStyle(el: TextEl, scope: string): void {
    const targets = styletargets?.(el, scope) ?? [];
    const whole = scope === 'game-qa';
    // (Everything in the whole game with no other slide yet still makes it the game's clue text: new ones come in it.)
    if (!targets.length && !whole)
      return void tell(styleslides && scope === 'round-q' ? 'This round has no other slides yet.' : 'There are no other slides in that group yet.');
    const slides = `${targets.length} slide${targets.length === 1 ? '' : 's'}`;
    const top = undoApi.top;
    // It shows on this slide (the ones it changed may be anywhere).
    undoApi.step(
      targets.length ? `Restyled the main text on ${slides}` : "Made this text the game's clue text",
      () => {
        // (Every 🤫 card keeps its title on the phones: a card the new size would re-title keeps its own size.)
        if (whole)
          keepCardTitles(game, () => {
            restyle(el, targets);
            makeClueText(game, el);
          });
        else restyle(el, targets);
      },
      { place: itemPlace(game, el.id) ?? undefined },
    );
    // (A preset keeps the game's clue text, so only a saved theme counts as edited by it.)
    const edited = whole && !!themeOrigin(game.theme, loadMyThemes(), game.media)?.edited;
    const now = `It is the game's clue text now (🎨 Theme)${edited ? ', and the theme counts as edited' : ''}`;
    tell(!whole ? `Style applied to ${slides}` : targets.length ? `Style applied to ${slides}. ${now}` : now, undoApi.top !== top ? undoApi.undo : undefined);
  }

  /**
   * 📋 Copy slide (the slide's menu): 📋 Paste over this slide on another one puts it there, and (where there are
   * slide tabs) their 📋 Paste slide puts it in as a new slide.
   */
  function copySlide(): void {
    copyWholeSlide(game, slide);
    toast(
      tabbed
        ? 'Slide copied: 📋 Paste over this slide (right-click an empty spot) or 📋 Paste slide by the slide tabs'
        : `${Page(nouns)} copied: on another one, right-click an empty spot › 📋 Paste over this ${nouns.page}`,
    );
  }

  // Replace everything on this slide with the copied one. It's one undo step, so the canvas offers Undo
  // instead of asking first (a browser dialog would show on stream mid-show).
  function pasteSlide(): void {
    if (!clipboard.slide) return;
    // (Its files, wheels and dice from another game come in the same step: one Ctrl+Z takes them out too.)
    let said = '';
    undoApi.step(`Pasted a ${nouns.page}`, () => {
      const t = takeCopiedSlide(game, !!app.editGame)!;
      const s = t.pasted;
      said = t.said;
      // (Its covers stay behind where nothing can take them off, as for pasted items.)
      if (!coverable || onCard) for (const e of s.elements) delete e.cover;
      if (coverable === 'screen') for (const e of s.elements) repairScreenCover(e);
      if (stageitems) s.elements.forEach(asStageItem);
      slide.background = s.background;
      slide.elements = s.elements;
      selected = [];
    });
    tell(`Pasted the copied ${nouns.page}`, undoApi.undo);
    if (said) toast(said);
  }

  /**
   * Delete / Backspace remove the selected items only from the canvas, the page itself or a Layers row: on the
   * Inspector's buttons and checkboxes they're nothing (it was easy to lose an item there).
   */
  function deletesItems(): boolean {
    const a = document.activeElement;
    return !a || a === document.body || !!canvasEl?.contains(a) || !!a.closest('.layers-box [data-layer]');
  }

  function typing(e: Event): boolean {
    return !!(e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable]');
  }
  /**
   * The host's quick Question / Answer / Text boxes (outside the editor), which hold its slides' main text: 'this' for
   * the one of the slide shown here, 'other' for the one of the slide that isn't (a clue's Answer while its Question is open).
   */
  function quickBox(e: Event): { box: 'this' | 'other'; field: string } | null {
    const box = (e.target as HTMLElement)?.closest?.<HTMLElement>('[data-field="q"], [data-field="a"], [data-field="card"]');
    if (!quickfield || !box || root?.contains(box)) return null;
    const field = box.dataset.field ?? '';
    return { box: field === quickfield ? 'this' : 'other', field };
  }
  /** Focus is on a button or link, where Enter and Space belong to that control. */
  function onControl(e: Event): boolean {
    return !!(e.target as HTMLElement)?.closest?.('button, a[href], summary');
  }

  /** Ends the preview's media scope: a game left mid-clue gets back where its media was. */
  let endPreview: (() => void) | null = null;
  onDestroy(() => endPreview?.());
  /** ▶ Preview's cell: ▶ Preview, or ↻ Replay and ■ Stop while previewing. */
  let previewCell = $state<HTMLElement>();
  function togglePreview(): void {
    // The keys in the cell stay in it: on ■ Stop once it starts, back on ▶ Preview once it stops (the button pressed
    // is hidden then).
    if (previewCell?.contains(document.activeElement))
      void tick().then(() => previewCell?.querySelector<HTMLElement>(previewing ? '[data-stop-preview]' : '[data-preview]')?.focus());
    previewing = !previewing;
    endPreview?.();
    endPreview = null;
    if (previewing) {
      // Its media from the start: not where a game left mid-clue had it (nor, for ↻ Replay, where the preview was).
      endPreview = previewMediaScope();
      selected = [];
      shapeMenu = false;
      drawing = false;
      picker = null;
      linkBox = null;
      previewKey++;
    }
  }

  /** Ctrl+arrow resizing: each picture's shape when the keys started on it (forgotten when the selection changes). */
  const keyRatio = new Map<string, number>();
  $effect(() => {
    void selected;
    keyRatio.clear();
  });
  /** Pictures and videos keep their shape when resized (as dragging a corner does). */
  const keepsShape = (el: SlideElement): boolean => el.kind === 'image' || el.kind === 'video' || (el.kind === 'embed' && el.embedKind !== 'remoteAudio');

  function onkey(e: KeyboardEvent): void {
    // The Shape menu keys itself (Esc closes just the menu).
    if (!inCharge() || menu || shapeMenu) return;
    // Esc first closes whatever is open over the slide (the link box, a file picker) or stops drawing, and
    // goes no further (in the clue editor, it would close the whole clue).
    if (e.key === 'Escape' && (linkBox || drawing || picker || bgMenu)) {
      e.stopImmediatePropagation();
      bgMenu = false;
      linkBox = null;
      drawing = false;
      picker = null;
      replacing = null;
      return;
    }
    // (A box one of its tools has open, 💠 Tokens ▾'s New token, closes itself before anything is deselected.)
    if (e.key === 'Escape' && root?.querySelector('[data-takes-esc]')) return;
    // Esc in the slide's own fields (a text box's text…) leaves the field, the item still selected: the next Esc
    // deselects, and the one after that closes the clue. (After the field's own Esc, which may cancel a rename.)
    if (e.key === 'Escape' && typing(e) && !picker && root?.contains(e.target as Node)) {
      const field = e.target as HTMLElement;
      setTimeout(() => !e.defaultPrevented && document.activeElement === field && field.blur());
      return;
    }
    // Bold / italic / underline in the text box's own Text field too (where typing on the slide puts the cursor): a
    // textarea has none of its own.
    const bk = e.key.toLowerCase();
    if (
      (e.ctrlKey || e.metaKey) &&
      !e.shiftKey &&
      !e.altKey &&
      (bk === 'b' || bk === 'i' || bk === 'u') &&
      !picker &&
      textArea &&
      e.target === textArea &&
      single?.kind === 'text'
    ) {
      e.preventDefault();
      const t = single;
      edit(() => {
        if (bk === 'b') t.weight = t.weight >= 700 ? 400 : 700;
        else {
          const key = bk === 'i' ? 'italic' : 'underline';
          t[key] = !t[key];
        }
      });
      // The typing in the field is a step of its own now, under this one: Ctrl+Z goes through the history (this, then
      // the typing), not the field's own undo first, which would come back as a step on top. (The editor's Ctrl+Z
      // follows the field from its focusin, see createFieldTracker: as if just focused, it has no typing of its own.)
      textArea.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      return;
    }
    if (typing(e) || picker) return;
    // Not a key meant for something else in focus (a round's tab, the clue's Next button…): it's theirs alone. Except
    // Esc with items selected, from anywhere in the same dialog (the clue editor): it deselects first (the next Esc
    // closes it).
    const at = document.activeElement;
    const box = root?.closest('[role="dialog"]');
    const sameBox = !!box && !!at && (at === document.body || at.closest('[role="dialog"]') === box);
    if (e.key === 'Escape' && selected.length && !previewing && sameBox) {
      e.stopImmediatePropagation();
      selected = [];
      return;
    }
    if (at && at !== document.body && !root?.contains(at)) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (previewing) {
      // Preview is look-only: Esc goes back to editing, nothing else edits the (hidden) selection.
      if (k === 'escape') {
        e.stopImmediatePropagation();
        togglePreview();
      }
      return;
    }
    const texts = slide.elements.filter((x): x is TextEl => x.kind === 'text' && selected.includes(x.id));
    // Only with the focus on the canvas (a Tab stop of its own): elsewhere, and past the last item, Tab moves on.
    const onCanvas = !!canvasEl?.contains(document.activeElement);
    if (k === 'tab' && !mod && !e.altKey && onCanvas && slide.elements.length) {
      if (cycle(e.shiftKey ? -1 : 1)) e.preventDefault();
    } else if (onCanvas && (k === 'contextmenu' || (k === 'f10' && e.shiftKey && !mod && !e.altKey))) {
      e.preventDefault();
      keyMenu();
    } else if (mod && (e.code === 'BracketRight' || e.code === 'BracketLeft') && selected.length) {
      e.preventDefault();
      const up = e.code === 'BracketRight';
      restackSelected(e.shiftKey ? (up ? 'front' : 'back') : up ? 'forward' : 'backward');
    } else if (undoApi.keys && mod && (k === 'z' || k === 'y')) {
      // (Only a screen edited live has keys of its own: in the editor, Ctrl+Z / Ctrl+Y go through the game's history.)
      e.preventDefault();
      if (k === 'y' || e.shiftKey) undoApi.redo();
      else undoApi.undo();
    } else if (mod && k === 'd' && selected.length) {
      e.preventDefault();
      duplicate();
    } else if (mod && k === 'a') {
      e.preventDefault();
      selectAll();
    } else if (mod && !e.shiftKey && !e.altKey && (k === 'b' || k === 'i' || k === 'u') && texts.length) {
      // Bold / italic / underline for the selected text boxes (all on unless all already are).
      e.preventDefault();
      edit(() => {
        if (k === 'b') {
          const on = !texts.every((t) => t.weight >= 700);
          for (const t of texts) t.weight = on ? 700 : 400;
        } else {
          const key = k === 'i' ? 'italic' : 'underline';
          const on = !texts.every((t) => t[key]);
          for (const t of texts) t[key] = on;
        }
      });
    } else if (single?.kind === 'text' && !mod && !e.altKey && !onControl(e) && (e.key.length === 1 || k === 'enter' || k === 'f2')) {
      // Type to edit: the keystroke goes into the text box's text field (Enter/F2 just open it).
      e.preventDefault();
      if (e.key.length === 1) single.text += e.key;
      focusText(false);
    } else if (single && k === 'enter' && !mod && !e.altKey && !e.shiftKey && !onControl(e)) {
      // Enter on any other item opens its editor, as a double-click does.
      e.preventDefault();
      openEditor(single);
    } else if (single && k === 'f2' && !mod && !e.altKey && !e.shiftKey && !onControl(e)) {
      // F2 renames it, in the Layers list.
      e.preventDefault();
      renameInLayers(single);
    } else if ((k === 'delete' || k === 'backspace') && selected.length && deletesItems()) {
      e.preventDefault();
      remove();
    } else if (k === 'escape' && selected.length) {
      e.stopImmediatePropagation();
      selected = [];
    } else if (mod && k.startsWith('arrow') && selected.length && !e.altKey && !(e.target as HTMLElement)?.closest?.('[role="list"]')) {
      // Resize from the keyboard: Ctrl+→/← widen/narrow, Ctrl+↓/↑ taller/shorter (Shift: 10 pixels). Pictures and videos
      // keep their shape (→ and ↓ grow them, ← and ↑ shrink them), as dragging a corner does.
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const { free, locked } = selection();
      if (!free.length) tell(lockedNote(locked, nouns.thing));
      for (const el of free) {
        const grow = k === 'arrowright' || k === 'arrowdown' ? step : -step;
        if (keepsShape(el)) {
          // The shape it had at the first press (worked out again each time, the rounding would drift it).
          const ratio = keyRatio.get(el.id) ?? el.w / el.h;
          keyRatio.set(el.id, ratio);
          const w = Math.max(20, el.w + grow, Math.ceil(20 * ratio));
          el.h = Math.max(20, Math.round(w / ratio));
          el.w = w;
        } else if (k === 'arrowright' || k === 'arrowleft') el.w = Math.max(20, el.w + grow);
        else el.h = Math.max(20, el.h + grow);
        keepOnStage(el, SLIDE_W, SLIDE_H);
      }
    } else if (k.startsWith('arrow') && selected.length && !e.altKey && !(e.target as HTMLElement)?.closest?.('[role="list"]')) {
      // Nudge (arrows in the Layers list move through the list instead). Locked items stay put; the
      // notice shows only when nothing can move, as a nudge is recorded after a pause, which hides it.
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const { free, locked } = selection();
      if (!free.length) tell(lockedNote(locked, nouns.thing));
      for (const el of free) {
        if (k === 'arrowleft') el.x -= step;
        if (k === 'arrowright') el.x += step;
        if (k === 'arrowup') el.y -= step;
        if (k === 'arrowdown') el.y += step;
        // Never all the way off the slide (where it could only be found in the Layers list).
        keepOnStage(el, SLIDE_W, SLIDE_H);
      }
    }
  }

  // ---------- Clipboard (shared with the board images: clipboard.svelte.ts) ----------
  /** Copy the selection (or `from`) to the clipboard: "3 items". */
  function copied(data: DataTransfer | null, from = slide.elements.filter((x) => selected.includes(x.id))): string {
    return countOf(copyElements(game, from, data), nouns);
  }

  function oncopy(e: ClipboardEvent): void {
    // (Not text selected with the mouse, in the dialog's header or a note: that's what Ctrl+C copies.)
    if (!inCharge() || typing(e) || previewing || !selected.length || copyIsTheBrowsers(document.activeElement, window.getSelection())) return;
    e.preventDefault();
    toast(`Copied ${copied(e.clipboardData)}`);
  }

  /** Copy, then delete. Locked items stay where they are, so they aren't copied either (a paste would duplicate them). */
  function cut(data: DataTransfer | null): void {
    const { free, locked } = selection();
    if (!free.length) return void tell(lockedNote(locked, nouns.thing));
    if (data) copied(data, free);
    else copyFromMenu((d) => copied(d, free));
    remove('Cut');
  }

  function oncut(e: ClipboardEvent): void {
    if (!inCharge() || typing(e) || previewing || !selected.length || copyIsTheBrowsers(document.activeElement, window.getSelection())) return;
    e.preventDefault();
    cut(e.clipboardData);
  }

  /** Paste the copied items (`at`: centred on that point, from the right-click menu). */
  function pasteItems(at?: Pt): void {
    if (!clipboard.elements.length) return;
    const copies = clipboard.elements.map((x) => ({ ...clone(x), id: newId() }));
    // (Copied from the board images: their board-only settings stay behind.)
    for (const c of copies) for (const key of ['behind', 'clickThrough'] as const) delete (c as Record<string, unknown>)[key];
    // (A cover stays behind where nothing can take it off: a card, an RPG screen, a slice's slide. It would stay a card all game.)
    if (!coverable || onCard) for (const c of copies) delete c.cover;
    if (coverable === 'screen') for (const c of copies) repairScreenCover(c);
    if (stageitems) copies.forEach(asStageItem);
    if (at) centreOn(copies, at, SLIDE_W, SLIDE_H);
    else {
      // Copies that would land exactly on an existing item (pasting onto the same slide) shift down-right.
      const k = freeOffset(copies, slide.elements);
      for (const c of copies) {
        c.x += k * 30;
        c.y += k * 30;
      }
    }
    // On top, stacked among themselves as they were copied (a caption stays over its picture).
    const z = topZ();
    copies.sort((a, b) => a.zIndex - b.zIndex).forEach((c, i) => (c.zIndex = z + i));
    // (Their files, wheels and dice from another game come in the same step: one Ctrl+Z takes them out too. They're
    // named by those files, not in this game yet.)
    let said = '';
    undoApi.step(`Pasted ${itemsNamed(copies, { ...game, media: [...game.media, ...clipboard.media] }, onCard, nouns.things, quiet)}`, () => {
      // (This game's own token, shop or 🤫 Card where it has the same one: MERGES-3-SPEC §X.2.)
      const settled = addCopied(game, copies, clipboard, { live: !!app.editGame });
      said = settled.said;
      slide.elements.push(...settled.pasted);
      selected = copies.map((c) => c.id);
    });
    if (said) toast(said);
  }

  function onpaste(e: ClipboardEvent): void {
    if (!inCharge() || previewing) return;
    const data = e.clipboardData;
    const files = data?.files;
    const text = data?.getData('text/plain') ?? '';
    // (Word, PowerPoint and Excel put a picture of the text alongside it: the text is what was meant.)
    const pictures = !!files?.length && !officeTextPaste(data?.getData('text/html') ?? '', text, files.length);
    if (typing(e)) {
      // In the quick Question / Answer box of the slide shown (where the keys are when a clue opens), words go in as
      // words (even with a picture of them alongside, as LibreOffice and Keynote put there); a picture alone, or copied
      // items with no words ("1 slide item"), go on the slide. In the other side's box they'd land on a slide that isn't
      // shown, so it says where to paste them. Other fields keep their paste.
      const quick = quickBox(e);
      if (!quick) return;
      const picture = pictures && !text.trim();
      const items = pastingOurs(data ?? null) && /^\d+ slide items?$/.test(clipboard.text);
      if (quick.box === 'other' && (picture || items)) {
        e.preventDefault();
        const slide = quick.field === 'card' ? 'card’s tab' : quick.field === 'a' ? 'Answer slide' : 'Question slide';
        return void toast(`Open the ${slide} to paste ${picture ? 'a picture' : 'the items'} on it`);
      }
      if (picture) {
        e.preventDefault();
        return void dropFiles(files!, { x: SLIDE_W / 2, y: SLIDE_H / 2 });
      }
      if (items) {
        e.preventDefault();
        pasteItems();
      } else if (pastingGone(data ?? null)) {
        e.preventDefault();
        toast(`Those ${nouns.things} were copied in another tab or before the page reloaded: copy them again here`);
      }
      return;
    }
    if (pictures) {
      e.preventDefault();
      dropFiles(files!, { x: SLIDE_W / 2, y: SLIDE_H / 2 });
      return;
    }
    if (pastingOurs(data ?? null)) {
      e.preventDefault();
      pasteItems();
    } else if (pastingGone(data ?? null)) {
      // Copied in another tab or before a reload: the items themselves aren't here (only "2 slide items").
      e.preventDefault();
      toast(`Those ${nouns.things} were copied in another tab or before the page reloaded: copy them again here`);
    } else if (text.trim()) {
      e.preventDefault();
      addTextContent(text.trim());
    }
  }
</script>

<svelte:window onkeydowncapture={(e) => !editingImage && onkey(e)} {oncopy} {oncut} {onpaste} />

{#if imageEl}
  <ImageEditor el={imageEl} onclose={() => (editingImage = null)} {quiet} />
{/if}
{#if menu}
  {@const at = menu.at}
  {@const client = { x: menu.x, y: menu.y }}
  <LayerMenu
    x={menu.x}
    y={menu.y}
    stack={menu.stack}
    selected={slide.elements.filter((e) => selected.includes(e.id))}
    {game}
    {quiet}
    bind:hovered
    canPaste={clipboard.elements.length > 0}
    canReplace
    slideExtras={{ canPasteSlide: !!clipboard.slide, only: editView.elements.length === 1 ? editView.elements[0] : undefined }}
    extras={single ? [...prizeExtras(single), ...(menuextras ? menuextras(single) : [])] : []}
    onpick={(id) => (selected = [id])}
    onaction={(a) => {
      menuKeysHome();
      menuAction(a, at, client);
    }}
    onclose={() => {
      menuKeysHome();
      menu = null;
      // The keys stay with the slide (on its canvas) once the menu is done, not wherever they were before it, nor on
      // the page: Esc then deselects, rather than closing the clue around it. (After a click outside the menu, once
      // that click has put them where it does.)
      setTimeout(() => {
        if (!root?.contains(document.activeElement) && !document.querySelector('[role="menu"]')) canvasEl?.focus({ preventScroll: true });
      });
    }}
  />
{/if}
{#if bgMenu && bgAt}
  <!-- (Where the slide's menu was opened: the Background box drops from here.) -->
  <span class="bg-at" style:left="{bgAt.x}px" style:top="{bgAt.y}px" bind:this={bgAnchor}></span>
{/if}

{#snippet bgBox()}
  <div class="pop">
    <!-- (Its swatch shows the background as it is: the picture's thumbnail when it has one.) -->
    <button
      onclick={() => ((bgAt = null), (bgMenu = !bgMenu))}
      aria-expanded={bgMenu}
      disabled={previewing}
      title="The {nouns.page}'s background: a color or a picture"
    >
      <span
        class="swatch"
        aria-hidden="true"
        style:background-color={slide.background.color ?? plainBg}
        style:background-image={slide.background.image && mediaUrls[slide.background.image] ? `url("${mediaUrls[slide.background.image]}")` : undefined}
      ></span> Background ▾
    </button>
    {#if bgMenu}
      <div class="backdrop" onclick={() => (bgMenu = false)} role="presentation"></div>
      <!-- (Not a menu that takes Tab: the color box in it is a field.) -->
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <div
        class="menu bg-menu"
        use:anchored={{ anchor: bgAt ? bgAnchor : undefined }}
        role="group"
        aria-label="Background"
        onkeydown={(e) => {
          if (e.key !== 'Escape') return;
          e.stopPropagation();
          bgMenu = false;
        }}
      >
        <!-- (Every button is always there, greyed when there's nothing to do, so the box keeps its size while the
                 color changes: a button coming in closed the color picker mid-typing.) -->
        <div class="bg-row">
          <label class="check">
            <ColorBox
              aria-label="{Page(nouns)} background color"
              value={slide.background.color ?? plainBg}
              oninput={(e) => (slide.background.color = e.currentTarget.value)}
            />
            Color
          </label>
          <button
            class="small"
            onclick={() => edit(() => delete slide.background.color)}
            disabled={!slide.background.color}
            title={themedBg ? "Back to the theme's color (it follows the theme when that changes)" : 'Back to the default color'}
            >↺ {themedBg ? 'Theme color' : 'Default color'}</button
          >
        </div>
        <!-- (On stream there's no picture to pick here: the picker lists the game's files by name.) -->
        {#if !quiet}
          <div class="bg-row">
            {#if slide.background.image}
              <img class="bg-thumb" src={mediaUrls[slide.background.image]} alt="The {nouns.page}’s background" draggable="false" />
              {#if fileDeleted(game, slide.background.image)}<span class="bg-gone" title="Not saved with the game (Undo in 🕘 History, or Change…)"
                  >⚠ Its file was deleted</span
                >{/if}
              <button
                class="small"
                onclick={() => ((bgMenu = false), (picker = 'image'), (replacing = 'bg'))}
                title="Another picture behind everything on the {nouns.page}">Change…</button
              >
              <button
                class="small"
                onclick={() => edit(() => delete slide.background.image)}
                title="Take the picture off (the color stays; the file stays in 🖼️ Media)">⌫ Clear picture</button
              >
            {:else}
              <button onclick={() => ((bgMenu = false), (picker = 'image'), (replacing = 'bg'))} title="A picture behind everything on the {nouns.page}"
                >🖼️ Add a picture…</button
              >
            {/if}
          </div>
        {/if}
        <hr />
        <button
          onclick={() => ((bgMenu = false), edit(() => (slide.background = {}), `Reset the ${nouns.page} background`))}
          disabled={!slide.background.image && !slide.background.color}
          title={themedBg ? "Back to the theme's background" : 'Back to the default background'}>↺ Reset background</button
        >
      </div>
    {/if}
    {#if picker === 'image' && replacing === 'bg'}
      <MediaPicker
        kind="image"
        onpick={(id) => {
          edit(() => (slide.background.image = id));
          picker = null;
          replacing = null;
        }}
        onclose={() => ((picker = null), (replacing = null))}
      />
    {/if}
  </div>
{/snippet}

<div
  class="se"
  class:fill
  class:fit={fitW !== null}
  style:--fit-w={fitW === null ? undefined : `${fitW}px`}
  bind:this={root}
  onpointerdowncapture={activate}
  onfocusin={activate}
>
  <div class="toolbar" class:more={!!tools && !crowded}>
    <!-- Preview is look-only: everything that edits the slide is off until it stops. -->
    <fieldset class="tools" class:wraps={crowded} disabled={previewing}>
      <button onclick={() => addText()} title="Add a text box">🅣 Text</button>
      <div class="pop">
        <button
          onclick={() => (quiet ? pick('image') : (picker = 'image'))}
          title={quiet ? 'Add a picture from this computer' : 'Add a picture: upload one, link to one online, or reuse one from this game'}>🖼️ Picture</button
        >
        {#if picker === 'image' && !replacing}<MediaPicker kind="image" onpick={picked} onclose={() => (picker = null)} />{/if}
      </div>
      <div class="pop">
        <button
          onclick={() => (quiet ? pick('video') : (picker = 'video'))}
          title={quiet ? 'Add a video from this computer' : 'Add a video: upload one, link to one online, or reuse one from this game'}>🎞️ Video</button
        >
        {#if picker === 'video' && !replacing}<MediaPicker kind="video" onpick={picked} onclose={() => (picker = null)} />{/if}
      </div>
      <div class="pop">
        <button
          onclick={() => (quiet ? pick('audio') : (picker = 'audio'))}
          title={quiet ? 'Add a sound from this computer' : 'Add a sound: upload one, link to one online, or reuse one from this game'}>🔊 Sound</button
        >
        {#if picker === 'audio' && !replacing}<MediaPicker kind="audio" onpick={picked} onclose={() => (picker = null)} />{/if}
      </div>
      <div class="pop">
        <!-- While drawing, this is the way out (the slide says how to draw). Both labels share its width, so
             the toolbar doesn't wrap differently and shrink the slide. -->
        <button
          class="swap"
          class:primary={drawing}
          onclick={() => (drawing ? (drawing = false) : (shapeMenu = !shapeMenu))}
          aria-expanded={drawing ? undefined : shapeMenu}
          title={drawing ? 'Stop drawing (Esc)' : undefined}
        >
          <span class:hide={drawing}>◼ Shape ▾</span>
          <span class:hide={!drawing}>■ Stop</span>
        </button>
        {#if shapeMenu}
          <div class="backdrop" onclick={() => (shapeMenu = false)} role="presentation"></div>
          <!-- In sections: the shapes, the two ways to draw, and on an RPG screen the hotspot. -->
          <div class="menu shape-menu" use:anchored use:dropdown={() => (shapeMenu = false)}>
            <div class="head">Shapes</div>
            <button onclick={() => addShape('rect')}>▭ Rectangle</button>
            <button onclick={() => addShape('ellipse')}>◯ Ellipse</button>
            <button onclick={() => addShape('line')}>― Line</button>
            <button onclick={() => addShape('arrow')}>➝ Arrow</button>
            <div class="head">Draw</div>
            <button
              onclick={() => ((shapeMenu = false), (drawing = true))}
              title="Drag on the {nouns.page} to draw one line; hold Shift when letting go to close the shape">✏️ Freehand line…</button
            >
            <!-- Nothing stays selected behind the drawpad. -->
            <button
              onclick={() => ((shapeMenu = false), (selected = []), (drawpad = true))}
              title="Draw a whole picture (as many strokes as it takes) over the {nouns.page}, then insert it">🖌 Drawpad…</button
            >
            {#if hotspots}
              <div class="head">On this screen</div>
              <button onclick={addHotspot} title="An invisible area (viewers never see it): give it a class to make part of a picture a doorway, shop…"
                >⬚ Hotspot</button
              >
            {/if}
          </div>
        {/if}
      </div>
      <div class="pop">
        <button
          onclick={() => (linkBox ? (linkBox = null) : openLink())}
          aria-expanded={!!linkBox}
          title="YouTube, Google Drive, or a link to a picture, video or sound online"
        >
          🌐 Link
        </button>
        {#if linkBox}
          <!-- Stays open while you click around the slide (a download keeps going); ✕ or Esc closes it. -->
          <div
            class="linkbox"
            use:anchored
            role="dialog"
            aria-label="Add from a link"
            tabindex="-1"
            onkeydown={(e) => {
              // Esc closes just this box (not the clue editor around it).
              if (e.key !== 'Escape') return;
              e.stopPropagation();
              linkBox = null;
            }}
          >
            <div class="row">
              <b class="small">🌐 Add from a link</b>
              <span class="spacer"></span>
              <button class="ghost small" onclick={() => (linkBox = null)} aria-label="Close">✕</button>
            </div>
            {#key linkBox.key}
              <LinkField
                initial={linkBox.initial}
                hint="YouTube, Google Drive, or a direct file link, e.g. https://files.catbox.moe/abc123.mp4"
                onmedia={linked}
                onembed={(url, kind) => {
                  const at = linkBox?.at;
                  linkBox = null;
                  addEmbed(url, kind, at);
                }}
              />
            {/key}
          </div>
        {/if}
      </div>
      {#if tools}{@render tools((el: SlideElement) => add(el), single)}{/if}
      {#if !crowded}
        <span class="sep"></span>
        {@render bgBox()}
      {/if}
    </fieldset>
    <!-- One group that keeps to the right and wraps as a whole, so 🔈 ↶ ↷ never end up alone on a line.
         Starting a preview doesn't change its width (which could wrap it and shrink the slide): ▶ Preview and,
         while previewing, ↻ Replay with ■ Stop are two layers of one cell, as wide as the wider of them, one shown at a
         time (the other hidden and inert, out of the Tab order). (The whole slide's 📋 Copy and Paste are by the slide
         tabs, and in the slide's right-click menu.) -->
    <div class="right">
      <!-- (On an RPG screen, whose own objects fill the row, Background ▾ leads this group: the add buttons wrap instead.) -->
      {#if crowded}{@render bgBox()}{/if}
      <div class="pv" bind:this={previewCell}>
        <div class="layer" class:hide={previewing} inert={previewing}>
          <button class="small" data-preview onclick={togglePreview} title="Play entrance animations and media">▶ Preview</button>
        </div>
        <div class="layer" class:hide={!previewing} inert={!previewing}>
          <button class="ghost small" onclick={() => previewKey++} title="Play the animations again">↻ Replay</button>
          <button class="small primary" data-stop-preview onclick={togglePreview} title="Back to editing (Esc)">■ Stop</button>
        </div>
      </div>
      <button
        class="ghost small"
        onclick={() => ((previewMuted = !previewMuted), previewing && previewKey++)}
        aria-pressed={previewMuted}
        aria-label={previewMuted ? 'Preview sound is off' : 'Preview sound is on'}
        title={previewMuted ? 'Preview plays muted (click for sound)' : 'Preview plays sound (click to mute)'}>{previewMuted ? '🔇' : '🔈'}</button
      >
      {#if ownUndo}
        <button class="ghost small" onclick={undoApi.undo} disabled={previewing || !undoApi.canUndo} aria-label="Undo (Ctrl+Z)" title={undoApi.undoTitle}
          >↶</button
        >
        <button class="ghost small" onclick={undoApi.redo} disabled={previewing || !undoApi.canRedo} aria-label="Redo (Ctrl+Y)" title={undoApi.redoTitle}
          >↷</button
        >
      {/if}
    </div>
  </div>

  <div class="body">
    <div class="cell">
      <!-- The padding is a pasteboard, so handles on items at the slide's edges stay visible and grabbable.
           A click on it stops a preview (from the keyboard: Esc, or ■ Stop in the toolbar). -->
      <!-- A Tab stop (a click on an item puts the focus here too): Tab and Shift+Tab then go through the items. -->
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
      <div
        class="canvas"
        class:previewing
        style={themeStyle(game.theme)}
        bind:this={canvasEl}
        tabindex="0"
        data-keys-home
        ondragover={(e) => e.preventDefault()}
        {ondrop}
        onpointerdown={(e) => e.target === canvasEl && (selected = [])}
        oncontextmenu={(e) => e.target === canvasEl && e.preventDefault()}
        onclick={() => previewing && togglePreview()}
        role="region"
        aria-label="{Page(
          nouns,
        )} canvas. Tab and Shift+Tab pick the {nouns.things} on it, Shift+F10 opens the menu for the selection. Drop files or links here."
      >
        <Stage>
          {#if previewing}
            {#key previewKey}
              <!-- 'single' is the audible role Play uses in a single window; 'mirror' is muted. With the question above
                   it, the slide is drawn smaller under the band, as on stage. -->
              {#if aboveFit}
                <div class="under-band" style:scale={aboveFit.scale} style:transform-origin="50% {aboveFit.originY}px">
                  <SlideView {slide} mode="play" role={previewMuted ? 'mirror' : 'single'} {fallbackBg} card={onCard} />
                </div>
                <QuestionBand text={previewabove} />
              {:else}
                <SlideView {slide} mode="play" role={previewMuted ? 'mirror' : 'single'} {fallbackBg} card={onCard} />
              {/if}
            {/key}
          {:else}
            <SlideView
              slide={editView}
              mode="edit"
              {placeholder}
              {fallbackBg}
              card={onCard}
              onfit={(id, r) => (fits[id] = r)}
              givesLabel={gives ? (el) => prizeBadge(game, el) : undefined}
            />
            <!-- (Under the edit layer: the selection's frames and handles go over the badge.) -->
            <!-- (Files deleted in 🖼️ Media that this slide still uses: marked ⚠ here, in the editor only.) -->
            <GoneLayer slide={editView} {game} />
            {#if badge && !drawing}<StageRibbon text={badge} dim={selected.length > 0} />{/if}
            {#if overlay}<div class="guide" inert aria-hidden="true">{@render overlay()}</div>{/if}
            <EditLayer
              {slide}
              bind:selected
              {hidden}
              bind:hovered
              pb={14}
              onmenu={(m) => (menu = m)}
              onstart={() => {
                endDrag?.();
                endDrag = undoApi.begin();
              }}
              onchange={() => {
                endDrag?.();
                endDrag = null;
              }}
              ondblclick={openEditor}
            />
            {#if drawing}<DrawLayer ondone={addDrawing} oncancel={() => (drawing = false)} />{/if}
          {/if}
        </Stage>
        {#if previewing}
          <!-- A click on the slide stops the preview. A YouTube embed keeps its own clicks (they stay
               inside its frame), so it can still be started or paused here. -->
          <div class="ribbon preview">PREVIEW · click to stop</div>
        {:else if drawing}
          <div class="ribbon drawing">✏️ DRAWING · drag to draw a line · hold Shift as you let go to close it · Esc to stop</div>
        {/if}
        {#if notice && notice.at === undoApi.top && !undoApi.pending && !previewing}
          <div class="notice" role="status">
            <span>{notice.text}</span>
            {#if notice.undo}
              <button
                class="small"
                onclick={(e) => {
                  e.stopPropagation();
                  const fn = notice?.undo;
                  notice = null;
                  fn?.();
                }}>↶ Undo</button
              >
            {/if}
          </div>
        {/if}
      </div>
    </div>

    {#if sidetop}
      <div class="sidecol">
        {@render sidetop()}
        {@render inspector()}
      </div>
    {:else}
      {@render inspector()}
    {/if}
  </div>
</div>

{#snippet inspector()}
  <aside class="side">
    <!-- The selected item's buttons, pinned at the top whatever's below (there, greyed, with nothing selected). -->
    {#if !previewing}
      <ItemBar
        items={slide.elements.filter((e) => selected.includes(e.id))}
        all={slide.elements}
        {game}
        card={onCard}
        {quiet}
        onedit={openEditor}
        onduplicate={duplicate}
        onlock={(on) => menuAction(on ? 'lock' : 'unlock')}
        ondelete={() => remove()}
        onmenu={menuFrom}
      />
    {/if}
    <!-- Whenever the slide has anything: the keyboard way to every item (and a lone locked one, which clicks go through). -->
    {#if !previewing && slide.elements.length}
      <details class="layers-box" open>
        <summary>Layers <span class="muted">({slide.elements.length}, top first)</span></summary>
        <LayersPanel
          elements={slide.elements}
          {game}
          card={onCard}
          {quiet}
          bind:selected
          bind:hidden
          bind:hovered
          bind:renaming
          onedit={edit}
          onmenu={(m) => {
            const el = slide.elements.find((e) => e.id === selected[selected.length - 1]);
            menu = { x: m.x, y: m.y, at: el ? { x: el.x + el.w / 2, y: el.y + el.h / 2 } : { x: SLIDE_W / 2, y: SLIDE_H / 2 }, stack: [], from: m.from };
          }}
        />
      </details>
    {/if}
    {#if previewing}
      <p class="muted">Previewing the {nouns.page} as players will see it. Press <b>Esc</b>, click the {nouns.page} or <b>■ Stop</b> to edit again.</p>
    {:else if single}
      <Inspector
        el={single}
        {game}
        coverable={coverable === true && !onCard}
        {gives}
        {rewardhint}
        card={onCard}
        onTile={themedBg && !slide.background.color && !slide.background.gradient && !slide.background.image}
        fit={fits[single.id]}
        bind:textArea
        onorder={order}
        onreplace={(from) => {
          if (single && (single.kind === 'image' || single.kind === 'video' || single.kind === 'audio')) {
            pick(single.kind, single.id, from);
          }
        }}
        onapplystyle={styletargets ? applyStyle : undefined}
        {stylecategory}
        {styleslides}
        {stylescope}
        onuploadfont={(from) => {
          pick('font', null, from);
        }}
        {objectsection}
        aligns={lineUp}
        bind:naming={tokenFor}
        {quiet}
      />
      {#if picker && replacing === single.id}
        <MediaPicker kind={picker} anchor={pickerFrom} onpick={picked} onclose={() => ((picker = null), (replacing = null))} />
      {/if}
    {:else if selected.length > 1}
      <!-- The same controls, in the same places, as the Inspector's Position for one item (⧉, 🔒 and 🗑 are in the bar
         at the top). -->
      <section class="multi">
        {@render lineUp()}
        <div class="row">
          <button class="small" onclick={() => order('front')} aria-label="Bring to front" title="Bring them to the front (Ctrl+Shift+])">⤒ To front</button>
          <button class="small" onclick={() => order('up')} aria-label="Bring forward" title="Bring forward (Ctrl+])">↑</button>
          <button class="small" onclick={() => order('down')} aria-label="Send backward" title="Send backward (Ctrl+[)">↓</button>
          <button class="small" onclick={() => order('back')} aria-label="Send to back" title="Send them to the back (Ctrl+Shift+[)">⤓ To back</button>
        </div>
      </section>
    {:else}
      <Tips id="slide" hint="Click {aThing(nouns)} to edit it, or double-click it (text goes straight to its text field).">
        <ul>
          <li
            >Drag to move (press Shift while dragging to keep to one axis), pull the handles to resize (or Ctrl+arrows; arrows alone nudge), and use the round
            handle to rotate.</li
          >
          <li>Drop or paste pictures, videos, sounds and links. Ctrl+C / Ctrl+X / Ctrl+V copy {nouns.things} between {nouns.page}s.</li>
          <li>Shift-click or drag a box on an empty spot (or beside a text box's words; Alt+drag always draws one) to select several.</li>
          <li>
            Something hidden under a bigger {nouns.thing}? <b>Right-click</b> to pick from everything under the pointer, <b>Alt+click</b> again and again to
            walk down the stack, <b>Tab</b> to step through {nouns.things}, or use the <b>Layers</b> list. Lock a background so clicks go through it.
          </li>
        </ul>
      </Tips>
    {/if}
    {#if picker === 'font'}
      <MediaPicker kind="font" anchor={pickerFrom} onpick={(id) => ((picker = null), addMedia('font', id))} onclose={() => (picker = null)} />
    {/if}
  </aside>
{/snippet}

<!-- One item goes to the slide's edges (in the Inspector's Position, under X and Y); several line up with each other
     (and can be spaced evenly). -->
{#snippet lineUp()}
  <div class="aligns">
    {#if selected.length > 1}
      <span class="muted small">Line up the selected {nouns.things}…</span>
      <div class="agrid">
        <button class="small" onclick={() => align('left')} aria-label="Line up their left edges">Left</button>
        <button class="small" onclick={() => align('hcenter')} aria-label="Line up their middles across">Center</button>
        <button class="small" onclick={() => align('right')} aria-label="Line up their right edges">Right</button>
        <button class="small" onclick={() => align('top')} aria-label="Line up their top edges">Top</button>
        <button class="small" onclick={() => align('vcenter')} aria-label="Line up their middles down">Middle</button>
        <button class="small" onclick={() => align('bottom')} aria-label="Line up their bottom edges">Bottom</button>
      </div>
      {#if selected.filter((id) => !slide.elements.find((e) => e.id === id)?.locked).length > 2}
        <div class="agrid two">
          <button class="small" onclick={() => align('hdistribute')} title="The outermost two stay; the gaps between them all become equal"
            >↔ Space evenly</button
          >
          <button class="small" onclick={() => align('vdistribute')} title="The outermost two stay; the gaps between them all become equal"
            >↕ Space evenly</button
          >
        </div>
      {/if}
    {:else}
      <span class="muted small">Move to the {nouns.page}'s…</span>
      <div class="agrid">
        <button class="small" onclick={() => align('left')} aria-label="Move to the {nouns.page}'s left edge">Left</button>
        <button class="small" onclick={() => align('hcenter')} aria-label="Center across the {nouns.page}">Center</button>
        <button class="small" onclick={() => align('right')} aria-label="Move to the {nouns.page}'s right edge">Right</button>
        <button class="small" onclick={() => align('top')} aria-label="Move to the {nouns.page}'s top edge">Top</button>
        <button class="small" onclick={() => align('vcenter')} aria-label="Center down the {nouns.page}">Middle</button>
        <button class="small" onclick={() => align('bottom')} aria-label="Move to the {nouns.page}'s bottom edge">Bottom</button>
      </div>
    {/if}
  </div>
{/snippet}

{#if drawpad}
  <DrawPad oninsert={insertDrawing} oncancel={() => (drawpad = false)}>
    {#snippet backdrop()}<Stage><SlideView {slide} mode="edit" {fallbackBg} card={onCard} /></Stage>{/snippet}
  </DrawPad>
{/if}

<style>
  /* A host's guide over the slide (a board's spaces): seen over every item (under the ribbon, 999, and the edit
     layer, 1000), never in the way. */
  .under-band {
    position: absolute;
    inset: 0;
    isolation: isolate;
  }
  .guide {
    position: absolute;
    inset: 0;
    z-index: 998;
    pointer-events: none;
  }
  .se {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
    /* What stacks inside (items, their frames, the drawing layer, its notes and menus) stays inside: none of it goes
       over the app's notes, toasts or windows. */
    isolation: isolate;
  }
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    align-items: center;
  }
  /* One size all along the toolbar (a round's own tools too): small, so the slide keeps the room. */
  .toolbar :global(button:not(:is(.menu, .linkbox) button)) {
    padding: 2px 8px;
    font-size: 12px;
  }
  /* (With one button more, beside the inspector in a window just wide enough for it: slimmer buttons keep the row one line,
     as a second one would come off the slide's height.) */
  @media (min-width: 901px) and (max-width: 1000px) {
    .toolbar.more :global(button:not(:is(.menu, .linkbox, [data-token-name]) button)) {
      padding-inline: 4px;
    }
  }
  .pop {
    position: relative;
  }
  /* The Shape ▾ and Background ▾ menus and the 🌐 Link box: placed by anchored.ts (fixed to the window, over
     everything, scrolling inside on a short window). */
  .menu {
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 2px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 6px;
  }
  .menu button {
    text-align: left;
  }
  /* A click anywhere else closes the Shape menu. */
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 49;
  }
  .right {
    display: flex;
    gap: 6px;
    align-items: center;
    margin-left: auto;
  }
  .hide {
    visibility: hidden;
  }
  .swap {
    display: inline-grid;
    justify-items: center;
  }
  .swap > span {
    grid-area: 1 / 1;
  }
  .pv {
    display: inline-grid;
  }
  .pv > .layer {
    grid-area: 1 / 1;
    display: flex;
    gap: 6px;
    align-items: center;
    justify-content: flex-end;
  }
  .linkbox {
    width: 360px;
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 6px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 10px;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
  }
  .sep {
    width: 8px;
  }
  .swatch {
    display: inline-block;
    width: 12px;
    height: 12px;
    margin-right: 4px;
    vertical-align: -1px;
    border-radius: 3px;
    border: 1px solid var(--control-border);
    background-size: cover;
    background-position: center;
  }
  .bg-menu {
    min-width: 200px;
    gap: 4px;
  }
  .bg-at {
    position: fixed;
    width: 1px;
    height: 1px;
    pointer-events: none;
  }
  .bg-menu .check {
    padding: 2px 4px;
  }
  .bg-row {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .bg-gone {
    font-size: 12px;
    color: var(--warn);
  }
  .bg-thumb {
    width: 48px;
    height: 27px;
    object-fit: cover;
    border-radius: 4px;
    border: 1px solid var(--control-border);
  }
  .bg-menu hr {
    width: 100%;
    border: none;
    border-top: 1px solid var(--border);
    margin: 2px 0;
  }
  /* The Shape ▾ menu's section headings. */
  .shape-menu .head {
    padding: 4px 6px 0;
    font-size: 12px;
    font-weight: 700;
    opacity: 0.7;
  }
  .body {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    gap: 12px;
    min-height: 0;
  }
  .cell {
    min-width: 0;
    min-height: 0;
  }
  .canvas {
    /* Pasteboard around the slide. The canvas box itself is 16:9 (content-box sizing). */
    --pb: 14px;
    box-sizing: content-box;
    width: calc(100% - 2 * var(--pb));
    padding: var(--pb);
    aspect-ratio: 16 / 9;
    position: relative;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 6px;
    overflow: hidden;
  }
  /* Let selection frames and handles spill from the slide onto the pasteboard (the slide's own
     content is still clipped by SlideView). */
  .canvas > :global(.frame),
  .canvas > :global(.frame > .stage) {
    overflow: visible;
  }
  .tools {
    display: contents;
  }
  /* An RPG screen's: its buttons wrap inside it, so the group at the right (Background ▾, ▶ Preview) keeps the first line. */
  .tools.wraps {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    align-items: center;
    flex: 1 1 320px;
    min-inline-size: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  .tools.wraps ~ .right {
    align-self: flex-start;
  }
  .canvas.previewing {
    cursor: pointer;
  }
  .canvas:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  .side {
    position: relative;
    overflow-y: auto;
    max-height: 70vh;
    padding-right: 4px;
  }
  /* With something above the inspector (sidetop): the inspector takes the height left and scrolls on its own. */
  .sidecol {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    min-height: 0;
  }
  .sidecol > .side {
    flex: 1 1 auto;
    min-height: 0;
  }
  .side p {
    margin: 0 0 8px;
  }
  .aligns {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .agrid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4px;
  }
  /* Several items: laid out as the Inspector's sections are. */
  .multi {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .agrid.two {
    grid-template-columns: 1fr 1fr;
  }
  .layers-box {
    margin-bottom: 12px;
  }
  .layers-box summary {
    cursor: pointer;
    margin-bottom: 6px;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--muted);
  }
  .layers-box :global(.layers) {
    max-height: 190px;
    overflow-y: auto;
  }
  .ribbon {
    position: absolute;
    top: calc(var(--pb) + 8px);
    left: calc(var(--pb) + 8px);
    padding: 2px 10px;
    border-radius: 4px;
    background: var(--warn);
    color: #000;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.1em;
    pointer-events: none;
  }
  .ribbon.preview,
  .ribbon.drawing {
    background: var(--accent-fill);
    color: #fff;
  }
  .notice {
    position: absolute;
    left: 50%;
    bottom: calc(var(--pb) + 10px);
    translate: -50% 0;
    /* The same pill as the editor's "Deleted … · Undo" note (app.css .note-pill). */
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 4px 6px 4px 16px;
    border-radius: 20px;
    background: var(--panel-2);
    border: 1px solid var(--control-border);
    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.45);
    font-size: 13px;
    white-space: nowrap;
    z-index: 2000;
  }

  /* In the clue editor: take the remaining height and fit the slide to width AND height, so it never
     spills over the fields around it on a laptop screen. */
  .se.fill {
    flex: 1 1 0;
    min-height: 300px;
    container-type: size;
  }
  .fill .body {
    flex: 1 1 0;
    grid-template-rows: minmax(0, 1fr);
    /* The slide's column is no wider than the slide gets at this height (100cqh is the whole editor: about
       40px of it is the toolbar, and 30px the pasteboard around the slide), so the inspector takes the
       rest instead of leaving a gap beside the slide. */
    grid-template-columns: minmax(0, calc((100cqh - 70px) * 16 / 9 + 30px)) minmax(300px, 1fr);
  }
  .fill .cell {
    container-type: size;
  }
  .fill .canvas {
    width: min(calc(100cqw - 2 * var(--pb) - 2px), calc((100cqh - 2 * var(--pb) - 2px) * 16 / 9));
  }
  .fill .side {
    max-height: none;
  }
  /* A slides round's: no taller than the window has room for (the inspector takes the width it leaves). */
  .fit .canvas {
    width: min(calc(100% - 2 * var(--pb)), max(var(--fit-w), var(--fit-floor, 0px)));
  }
  @media (min-width: 901px) {
    .fit .body {
      grid-template-columns: minmax(0, calc(max(var(--fit-w), var(--fit-floor, 0px)) + 30px)) minmax(300px, 1fr);
    }
  }
  @media (max-width: 900px) {
    .body {
      grid-template-columns: 1fr;
    }
    .side {
      max-height: none;
    }
    .se.fill,
    .fill .body {
      flex: none;
    }
    .fill .body {
      grid-template-rows: none;
      grid-template-columns: 1fr;
    }
    .se.fill,
    .fill .cell {
      container-type: normal;
    }
    .fill .canvas {
      width: calc(100% - 2 * var(--pb));
    }
  }
</style>
