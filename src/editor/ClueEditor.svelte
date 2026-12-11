<script lang="ts">
  import { focusRescue } from '../lib/focusrescue';
  import { modal, topModal } from '../lib/modal';
  import { onMount, tick, untrack } from 'svelte';
  import { app, toast } from '../lib/app.svelte';
  import { announce } from '../lib/announce';
  import { take, type ClueSide, type Place, type RoundPart } from '../lib/nav.svelte';
  import { imgFallback, mediaUrls } from '../lib/media.svelte';
  import {
    addClueSlide,
    answerCardDue,
    CARD_COPIED,
    cardFromAnswer,
    deleteClueSlide,
    duplicateClueSlide,
    followDailyDoubles,
    insertClueSlide,
    moveClueSlide,
    neighbourClue,
    noPassFixed,
    setClueType,
    setNoPass,
    stepClue,
    textStyleTargets,
  } from '../lib/ops';
  import { clipboard, copySlide } from '../lib/clipboard.svelte';
  import { isMenuKey, keyMenu, showMenu } from '../lib/menustate.svelte';
  import { slideTabMenu, slideTabTitle } from '../lib/slidetabs';
  import { copyIsTheBrowsers } from '../lib/undokeys';
  import { slideHasContent } from '../lib/usage';
  import {
    cardSlides,
    categoryLabel,
    clueCardName,
    clueCardWords,
    clueValueTyped,
    formatPoints,
    isWagerTile,
    MAX_CARDS,
    PLAYER_WHEEL,
    playsNoAnswer,
    questionSlides,
    roundName,
    type ClueType,
    slideText,
    type BoardRound,
    type CardGoesTo,
    type ClueCard,
    type ExtraSlide,
    type Slide,
    type TextEl,
  } from '../lib/model';
  import {
    addCard,
    deleteCard,
    duplicateCard,
    FINAL_GOES_TO,
    finalGoesToLabel,
    GOES_TO,
    goesToLabel,
    moveCard,
    partnerRules,
    TILE_GOES_TO,
    tileGoesToLabel,
  } from '../lib/partner';
  import { clip } from '../lib/buzzproto';
  import { questionText } from '../lib/buzz';
  import CardBar from './CardBar.svelte';
  import QuestionQuick from './question/QuestionQuick.svelte';
  import QuestionOptions, { PLAYERS_TYPE_TITLE } from './question/QuestionOptions.svelte';
  import { copyQuestion, pasteCopiedQuestion, questionCopied } from './question/questionclip';
  import RecapNote from './RecapNote.svelte';
  import PartnerSettings from './PartnerSettings.svelte';
  import ChoicesEditor from './ChoicesEditor.svelte';
  import PhoneCardPreview from './PhoneCardPreview.svelte';
  import { followClueText, followNewClueText } from '../lib/cluetext';
  import SlideEditor from './slide/SlideEditor.svelte';
  import { NARROW_CARDS } from './SlideTabs.svelte';
  import QuestionMenu from './QuestionMenu.svelte';
  import SlideGroup from './SlideGroup.svelte';
  import MediaPicker from './slide/MediaPicker.svelte';
  import { mediaDrop } from '../lib/mediadrop';
  import { commit as commitHistory, step as record } from '../lib/history.svelte';
  import { QUICK_DICE, STD_DICE, tileDice } from '../lib/tools';
  import ToolPopup, { newTool } from './tools/ToolPopup.svelte';
  import { WHEEL_TEMPLATES, wheelFromTemplate } from '../lib/wheeltemplates';
  import { takeCopiedSlide, uniqueName } from '../lib/roundcopy';
  import RewardDialog from './RewardDialog.svelte';
  import { rewardsOffered, rewardWords } from '../lib/rewards';
  import { HOST_VIEWER } from '../lib/visibility';
  import { toolOnlyClue } from '../lib/session';

  let {
    round,
    pos = $bindable(),
    onclose,
    toolFirst = false,
  }: {
    round: BoardRound;
    pos: { cat: number; row: number };
    onclose: () => void;
    /** Opened from the tile menu's 🎡 Wheel tile… or 🎲 Dice tile…: the keys start in its Which wheel / Which dice box. */
    toolFirst?: boolean;
  } = $props();

  const cat = $derived(round.categories[pos.cat]);
  const clue = $derived(cat?.clues[pos.row]);
  /** 💰 Everyone wagers: it plays as a Final does, so its ✍ tick, its choices and its cards read as a Final's. */
  const wager = $derived(!!clue && isWagerTile(clue));
  // Why No Pass (everyone must play) is always on for this clue, when it is: those are played by everyone in them.
  const mustWhy = $derived(clue ? noPassFixed(clue) : '');
  const sym = $derived(app.game.settings.currencySymbol);
  /** 🎁 What a right answer also gives: the chip beside Value (once the game has a token each player holds), its window. */
  const rewardsOn = $derived(rewardsOffered(app.game));
  let rewarding = $state(false);
  /**
   * What the tile gives as its category's, else its row's (what "blank" means), in words, and whose it is (`fromCat`:
   * its category's, which its chip names: "As the category’s: 🎟 1").
   */
  const inheritedReward = $derived.by(() => {
    const fromCat = !!cat?.onRight?.length;
    return {
      fromCat,
      from: fromCat ? 'the category’s' : 'the row’s',
      words: rewardWords(app.game, fromCat ? cat.onRight : round.rowOnRight?.[pos.row], HOST_VIEWER),
    };
  });
  const ownReward = $derived(clue?.onRight === undefined ? null : rewardWords(app.game, clue.onRight, HOST_VIEWER));

  /** The Type box's kinds: a clue's types, and 💰 Everyone wagers (a Standard tile with Clue.wager). */
  type TileType = ClueType | 'wager';
  const TYPE_WORDS: Record<TileType, string> = {
    standard: 'a standard tile',
    dailyDouble: 'a Daily Double',
    wheel: 'a wheel tile',
    dice: 'a dice tile',
    partner: 'a partner clue',
    wager: 'an Everyone wagers tile',
  };
  /** The tile as the board shows it ("Memes $400"), for the history. */
  const tileName = () => `${categoryLabel(cat)} ${formatPoints(clue.value ?? round.values[pos.row] ?? 0, sym)}`;
  /**
   * The tile's type (one step, with the ⭐ Daily Doubles count it raises). A partner clue made from a tile with an answer
   * gets a copy of it on Card 1, as 🔀 Randomize gives one (the round's 🤫 Card choice), and a toast says so.
   */
  function setType(kind: TileType): void {
    const type = kind === 'wager' ? 'standard' : kind;
    const copy = type === 'partner' && clue.type !== 'partner' && answerCardDue(round, clue);
    record(`Made ${tileName()} ${TYPE_WORDS[kind]}${copy ? ' (card: a copy of the answer)' : ''}`, () => {
      // (A partner clue's starting cards take the theme's clue text, as new clues do: only the new ones, and not a Card 1
      // copied from the answer, which keeps the answer's look.)
      if (type === 'partner')
        followNewClueText(
          app.game,
          () => cardSlides(clue),
          () => setClueType(round, clue, type),
        );
      else setClueType(round, clue, type, { wager: kind === 'wager' });
    });
    if (copy) toast(CARD_COPIED);
  }
  /** ✍ Players type their answers, on a 💰 wager tile (a step with its own name, as a Final's). */
  function setTyped(on: boolean): void {
    record(`Typed answers ${on ? 'on' : 'off'} for ${tileName()}`, () => (on ? (clue.everyone = true) : delete clue.everyone));
  }
  /** The tab open: a question slide, the answer, or one of a partner clue's 🤫 cards. */
  let side = $state<ClueSide>('q');

  // ---------- Question slides ----------
  // A clue can have several question slides (a lead-in, then more information…), shown in order before the answer.
  // Most have one: then it's the "Question slide" tab with a quiet ＋ Add slide beside it.
  /** The question slide open (0: the first), kept while the Answer tab is open. */
  let qi = $state(0);
  const qslides = $derived(clue ? questionSlides(clue) : []);
  /**
   * 📺 On stream › Show the question above the answer is on: the answer slide has the question's words in a band over
   * it on stage (the last question slide's, as the phones get them), so its ▶ Preview does too. None with no words.
   */
  const recap = $derived(app.game.settings.stream?.questionOnAnswer && clue && !playsNoAnswer(clue) ? questionText(qslides.at(-1)) : '');
  const at = $derived(Math.min(qi, Math.max(0, qslides.length - 1)));
  const qslide = $derived(qslides[at]);

  // ---------- 🤫 Cards ----------
  // A tile's cards: slides only the players the host sends them to see (a partner clue hands them out in its Distribute
  // step; any other tile offers them in its panel: 🤫 Just you, 💡 Insider tip). Their tabs come after the question
  // slides (Question 1…n · 🤫 Card 1…k, or their names · Answer), in the order things happen.
  /** The card open (0: Card 1), kept while another tab is open. */
  let ci = $state(0);
  /** 📱 On their phone: the open card as a phone gets it, beside the slide (kept on while moving between cards). */
  let phoneView = $state(false);
  const cards = $derived(clue && !clue.empty ? cardSlides(clue) : []);
  /** Who a card starts with, in words: a partner clue's parts ("the describer"), or on any other tile "the picker"… */
  const goesTo = (to: CardGoesTo, long = true): string =>
    clue.type === 'partner' ? goesToLabel(partnerRules(clue), to, long) : wager ? finalGoesToLabel(to, long) : tileGoesToLabel(clue.type, to, long);
  const cardAt = $derived(Math.min(ci, Math.max(0, cards.length - 1)));
  const card = $derived<ClueCard | undefined>(cards[cardAt]);
  /**
   * The Goes to choices for the open card's tile. (A partner clue's card kept on another tile goes to nobody there, and
   * says so; one made on another tile that goes to the picker keeps that on a partner clue. A 💰 wager tile's are a Final's.)
   */
  const goesList = $derived(
    clue?.type === 'partner' ? (card?.to === 'picker' ? [...GOES_TO, 'picker' as const] : GOES_TO) : wager ? FINAL_GOES_TO : TILE_GOES_TO,
  );
  /** The tab shown: a card's when there's one to show (its type changed, it was deleted: the question). */
  const shown = $derived<ClueSide>(side === 'card' && !card ? 'q' : side);
  /** Short card tab names (🤫 1, 🤫 2…) when there are many tabs; named ones cut shorter from four cards. */
  const shortCards = $derived(qslides.length + cards.length > 6);
  const narrow = $derived(cards.length >= NARROW_CARDS);
  /** The open card's bar (its Card name box: F2 or a double-click on its tab). */
  let bar = $state<ReturnType<typeof CardBar>>();
  const focusName = () => tick().then(() => bar?.focusName());
  /** The clue at one of its cards. */
  const cardPart = (c: ClueCard): RoundPart => ({ kind: 'clue', category: cat.id, clue: clue.id, side: 'card', slide: c.id });
  /** Where the tab open is (where a change made from it shows when undone). */
  const openPart = (): RoundPart => (shown === 'card' && card ? cardPart(card) : shown === 'a' ? slidePart(undefined, 'a') : slidePart(qslide));
  /**
   * A change to the cards as one named step; the card it returns opens (-1: none left, the question opens). Undone, the
   * tab open before shows again; redone, the card it opened.
   */
  function cardStep(label: string, fn: () => number, notify = false): void {
    const undoPlace: Place = { tab: 'round', round: round.id, part: openPart() };
    const place = { tab: 'round' as const, round: round.id, part: openPart() };
    const to = record(
      label,
      () => {
        const i = fn();
        const c = cardSlides(clue)[i];
        // (Filled in once it's made: the history reads the place after.)
        place.part = c ? cardPart(c) : slidePart(questionSlides(clue)[0]);
        return i;
      },
      { place, undoPlace, notify },
    );
    if (to < 0) side = 'q';
    else ((side = 'card'), (ci = to));
  }
  /** ＋ 🤫 Card: a new card at the end, its words box ready to type in. */
  function newCardTab(): void {
    cardStep(`Added card ${cards.length + 1} to ${tileName()}`, () => {
      const c = addCard(clue, wager ? 'playing' : undefined);
      if (c) followClueText(app.game, [c]);
      return cardSlides(clue).length - 1;
    });
    focusQuestion();
  }
  function deleteCardTab(): void {
    cardStep(`Deleted ${clueCardWords(card!, cardAt)} of ${tileName()}`, () => deleteCard(clue, cardAt), true);
    // (The last one: the question's tab opens, and the keys go on from there.)
    if (!cardSlides(clue).length) void focusTab();
  }
  /** ⧉ Duplicate card: a copy right after it, open. */
  function duplicateCardTab(): void {
    if (!card) return;
    if (cards.length >= MAX_CARDS) return void toast(`A clue holds ${MAX_CARDS} cards`);
    cardStep(`Duplicated ${clueCardWords(card, cardAt)} of ${tileName()}`, () => duplicateCard(clue, cardAt));
  }
  /** ◀ ▶ on a card: one place earlier or later among the cards (its number changes with it). */
  function moveCardTab(d: -1 | 1): void {
    if (!card || cardAt + d < 0 || cardAt + d >= cards.length) return;
    cardStep(`Moved ${clueCardWords(card, cardAt)} of ${tileName()} ${d < 0 ? 'earlier' : 'later'}`, () => moveCard(clue, cardAt, d));
  }
  /** Who the open card starts with when the cards are handed out. */
  function setGoesTo(to: CardGoesTo): void {
    const c = card;
    if (!c) return;
    record(`${clueCardWords(c, cardAt, true)} of ${tileName()} goes to ${goesTo(to, false)}`, () => (c.to = to), {
      place: { tab: 'round', round: round.id, part: cardPart(c) },
    });
  }
  /** ⧉ Same as the answer: a copy of the answer slide on the open (empty) card, once. */
  function copyAnswer(): void {
    const c = card;
    if (!c) return;
    record(`Copied the answer onto ${clueCardWords(c, cardAt)} of ${tileName()}`, () => cardFromAnswer(clue, c), {
      place: { tab: 'round', round: round.id, part: cardPart(c) },
    });
  }

  /**
   * What tells the open slide apart, so the slide editor starts afresh on another one (moving, deleting or undoing can
   * put another slide in the same place, and the first one has no id).
   */
  const slideNo = new WeakMap<object, number>();
  let slideCount = 0;
  const slideKey = $derived.by(() => {
    const s = shown === 'card' ? card : shown === 'q' ? qslide : undefined;
    if (!s) return 'a';
    if (!slideNo.has(s)) slideNo.set(s, ++slideCount);
    return `${shown === 'card' ? 'c' : 'q'}${slideNo.get(s)}`;
  });

  /** The clue at its question slide `s` (the first one has no id) or at its answer: where a slide change shows. */
  function slidePart(s: Slide | undefined, sd: 'q' | 'a' = 'q'): RoundPart {
    return { kind: 'clue', category: cat.id, clue: clue.id, side: sd, slide: sd === 'q' ? (s as Partial<ExtraSlide> | undefined)?.id : undefined };
  }
  /**
   * A change to the question slides as one named step; the slide it returns opens. Undone, the slide open before shows
   * again (an undo brings the slides back with their ids); redone, the one it opened.
   */
  function slides(label: string, fn: () => number, notify = false): void {
    const undoPlace: Place = { tab: 'round', round: round.id, part: openPart() };
    const place = { tab: 'round' as const, round: round.id, part: slidePart(qslide) };
    const to = record(
      label,
      () => {
        const i = fn();
        // (Filled in once it's made: the history reads the place after.)
        place.part = slidePart(questionSlides(clue)[i]);
        return i;
      },
      { place, undoPlace, notify },
    );
    side = 'q';
    qi = to;
  }
  /** A new question slide after the one open (on the Answer or a card's tab: after the last one), its text box ready to type in. */
  function addSlide(): void {
    const after = shown === 'q' ? at : qslides.length - 1;
    slides(`Added question slide ${after + 2} to ${tileName()}`, () => addClueSlide(clue, after));
    focusQuestion();
  }
  function duplicateSlide(): void {
    slides(`Duplicated question slide ${at + 1} of ${tileName()}`, () => duplicateClueSlide(clue, at));
    focusQuestion();
  }
  const deleteSlide = () => slides(`Deleted question slide ${at + 1} of ${tileName()}`, () => deleteClueSlide(clue, at), true);
  const moveSlide = (d: -1 | 1) => slides(`Moved question slide ${at + 1} of ${tileName()} ${d < 0 ? 'earlier' : 'later'}`, () => moveClueSlide(clue, at, d));

  // ---------- The open slide's group (after the tabs) and the tabs' menus ----------
  /** The slide the open tab shows. */
  const openSlide = (): Slide => (shown === 'card' && card ? card : shown === 'a' ? clue.answerSlide : qslide);
  /** The open tab, as the History names it. */
  const openName = () => (shown === 'card' && card ? clueCardWords(card, cardAt) : shown === 'a' ? 'the answer slide' : `question slide ${at + 1}`);
  function copyOpen(): void {
    copySlide(app.game, openSlide());
    // (Short: over this window the toast is one line.)
    toast('Slide copied: 📋 Paste slide by the tabs adds it as a new slide, here or in another clue or game');
  }
  /** 📋 Paste slide: a new slide after the question slide open (from the Answer or a card's tab: before the answer), or over the open one. */
  function pasteSlide(over: boolean): void {
    if (!clipboard.slide) return void toast('Copy a slide first (📋 Copy slide, or Ctrl+C on its tab)');
    if (!over) {
      const after = shown === 'q' ? at : qslides.length - 1;
      let said = '';
      slides(`Pasted a slide as question slide ${after + 2} of ${tileName()}`, () => {
        const t = takeCopiedSlide(app.game, !!app.editGame)!;
        said = t.said;
        return insertClueSlide(clue, after, t.pasted);
      });
      if (said) toast(said);
      return void focusQuestion();
    }
    const target = openSlide();
    const here: Place = { tab: 'round', round: round.id, part: openPart() };
    const overCard = !!(shown === 'card' && card);
    let said = '';
    record(
      `Pasted a slide over ${openName()} of ${tileName()}`,
      () => {
        const t = takeCopiedSlide(app.game, !!app.editGame)!;
        const s = t.pasted;
        said = t.said;
        // (Over a card: its covers stay behind, as nothing can take them off a card in play.)
        if (overCard) for (const e of s.elements) delete e.cover;
        target.background = s.background;
        target.elements = s.elements;
      },
      { place: here, undoPlace: here, notify: true },
    );
    if (said) toast(said);
  }
  /** 📋 Copy question: the whole tile, as 📋 Copy clue in its menu (so it pastes as a clue on a tile too). */
  const copyWhole = () => copyQuestion({ home: 'tile', holder: clue, name: tileName() });
  /** 📋 Paste question: its slides, answer, notes, choices and cards; its Type, Value, countdown and the rest stay. */
  function pasteWhole(): void {
    const wasEmpty = clue.empty;
    const here = (part: RoundPart): Place => ({ tab: 'round', round: round.id, part });
    const done = pasteCopiedQuestion({
      home: 'tile',
      holder: clue,
      name: tileName(),
      place: here(slidePart(undefined)),
      undoPlace: here(openPart()),
      // (A tile marked Empty plays again: its board's counts follow, as unticking it does.)
      after: () => followDailyDoubles(round),
    });
    if (done) ((side = 'q'), (qi = 0), (ci = 0));
    // (An Empty tile's 📋 Question ▾ goes with its note, the keys on it: they go to the question that came.)
    if (done && wasEmpty) focusQuestion();
  }
  /** A card's ⧉ Duplicate card, ◀ ▶ and 🗑 Delete card; else the question slide's (none on the Answer). */
  const duplicateOpen = () => (shown === 'card' ? duplicateCardTab() : shown === 'q' ? duplicateSlide() : undefined);
  function moveOpen(d: -1 | 1): void {
    if (shown === 'card') return moveCardTab(d);
    if (shown === 'q' && at + d >= 0 && at + d < qslides.length) moveSlide(d);
  }
  function deleteOpen(): void {
    if (shown === 'card') return deleteCardTab();
    if (shown === 'q' && qslides.length > 1) deleteSlide();
  }
  /** Open tab `i` (0…n-1 the question slides, n…n+k-1 the cards, n+k the answer). */
  function openTab(i: number): void {
    const n = qslides.length;
    if (i >= n + cards.length) side = 'a';
    else if (i >= n) ((side = 'card'), (ci = i - n));
    else ((side = 'q'), (qi = i));
  }
  /** Question slide `i`'s tab name, as its menu heads it. */
  const tabName = (i: number) => (qslides.length > 1 ? `Question ${i + 1}` : 'Question slide');
  /** The open tab's menu (a right-click on a tab opens that tab first). */
  function tabMenu() {
    const c = shown === 'card' ? card : undefined;
    return slideTabMenu(
      {
        tab: shown,
        name: c ? `🤫 ${clueCardName(c, cardAt)}` : shown === 'a' ? 'Answer slide' : tabName(at),
        at: c ? cardAt : at,
        count: c ? cards.length : qslides.length,
        copied: !!clipboard.slide,
        newest: clipboard.slideNewest,
        card: c && { empty: !slideHasContent(c), answer: slideHasContent(clue.answerSlide), phone: phoneView, full: cards.length >= MAX_CARDS },
      },
      {
        duplicate: duplicateOpen,
        copy: copyOpen,
        paste: pasteSlide,
        move: moveOpen,
        remove: deleteOpen,
        add: addSlide,
        rename: () => void focusName(),
        sameAsAnswer: copyAnswer,
        phone: () => (phoneView = !phoneView),
      },
    );
  }
  function rightClick(e: MouseEvent, i: number): void {
    // (The tab it's for opens first: its menu acts there.)
    openTab(i);
    showMenu(e, tabMenu());
  }

  // ---------- The slide tabs' keys ----------
  /** Many question slides: short tab names (Q1, Q2…), so the tabs stay on one line. */
  const SHORT_TABS = 4;
  let tablist = $state<HTMLElement>();
  /** The focus on the open slide's tab (after a key changed the tabs). */
  const focusTab = () => tick().then(() => tablist?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus());
  /**
   * On a tab: ←/→ (Home/End) open the slide beside it (the first, the last), the answer last. On a question slide's
   * tab, Ctrl+D duplicates it (even the only one), and when there are several: Alt+←/→ move it (like Alt+↑/↓ on a
   * list's rows), Delete deletes it. (Not on a card's tab, as not on the answer's.) On a card's tab, F2 goes to its
   * Card name.
   */
  function tabKey(e: KeyboardEvent): void {
    const n = qslides.length;
    const k = cards.length;
    // The tabs in order: 0…n-1 the question slides, n…n+k-1 the cards, n+k the answer.
    const now = shown === 'a' ? n + k : shown === 'card' ? n + cardAt : at;
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    const open = (i: number) => {
      e.preventDefault();
      openTab(i);
      focusTab();
    };
    if (isMenuKey(e)) return void keyMenu(e, tabMenu(), e.target as HTMLElement);
    if (mod && !e.altKey && !e.shiftKey && key === 'c' && !copyIsTheBrowsers(e.currentTarget as Element, window.getSelection())) {
      // The whole slide (not what's selected on it, nor the browser's copy).
      e.preventDefault();
      return copyOpen();
    }
    if (mod && !e.altKey && !e.shiftKey && key === 'v' && shown !== 'card' && clipboard.slide && clipboard.slideNewest) {
      // The copied slide as a new one (items or a picture copied since go on the slide as before, as on a card's tab).
      e.preventDefault();
      pasteSlide(false);
      return void focusTab();
    }
    if (!mod && !e.altKey && !e.shiftKey) {
      if (e.key === 'ArrowLeft') return open(Math.max(0, now - 1));
      if (e.key === 'ArrowRight') return open(Math.min(n + k, now + 1));
      if (e.key === 'Home') return open(0);
      if (e.key === 'End') return open(n + k);
      if (e.key === 'F2' && shown === 'card') {
        e.preventDefault();
        return void focusName();
      }
    }
    if (mod && !e.altKey && !e.shiftKey && key === 'd') {
      // (Never the browser's Bookmark this page, on the Answer tab either.)
      e.preventDefault();
      if (shown === 'q') {
        slides(`Duplicated question slide ${at + 1} of ${tileName()}`, () => duplicateClueSlide(clue, at));
        focusTab();
      } else if (shown === 'card') {
        duplicateCardTab();
        focusTab();
      }
      return;
    }
    if (e.altKey && !mod && !e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && (shown === 'card' ? k > 1 : shown === 'q' && n > 1)) {
      // (Not the next clue, as Alt+arrows are elsewhere in the clue.)
      e.preventDefault();
      moveOpen(e.key === 'ArrowLeft' ? -1 : 1);
      focusTab();
      return;
    }
    if (shown !== 'q' || n < 2) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && !mod && !e.altKey) {
      e.preventDefault();
      deleteSlide();
      focusTab();
    }
  }
  let facePicker = $state(false);
  let questionField = $state<HTMLTextAreaElement>();
  let answerField = $state<HTMLTextAreaElement>();
  let cardField = $state<HTMLTextAreaElement>();
  let emptyBox = $state<HTMLInputElement>();

  /** The wheel or dice open over the clue (one made from the list, or ✎ Edit). */
  let tool = $state<{ kind: 'wheel' | 'dice'; id: string } | null>(null);
  const NEW = 'new';
  /** A ready-made wheel in Which wheel (tpl:<key>): picked, it's added to the game, as from 🎡 › 📋 Ready-made wheel…. */
  const TPL = 'tpl:';

  /** A wheel or dice picked for the tile; ＋ Add… makes one (with the tile using it: one step) and opens it. */
  function pickTool(kind: 'wheel' | 'dice', sel: HTMLSelectElement): void {
    const c = clue;
    if (!c) return;
    const key = kind === 'wheel' ? 'wheelId' : 'diceId';
    const game = app.game;
    const tpl = kind === 'wheel' && sel.value.startsWith(TPL) ? WHEEL_TEMPLATES.find((t) => TPL + t.key === sel.value) : undefined;
    if (tpl) {
      // (Named after it, numbered when the game has one by that name; ✎ Edit wheel changes anything after.)
      const w = wheelFromTemplate(
        tpl,
        game.settings.currencySymbol,
        uniqueName(
          game.wheels.map((x) => x.name),
          tpl.name,
          false,
        ),
      );
      record(
        `Added wheel “${w.name}”`,
        () => {
          game.wheels.push(w);
          c.wheelId = w.id;
        },
        { place: { tab: 'round', round: round.id, part: { kind: 'clue', category: cat.id, clue: c.id } } },
      );
      return;
    }
    if (sel.value !== NEW) return void (c[key] = sel.value || undefined);
    const item = kind === 'wheel' ? newTool('wheel') : newTool('dice');
    record(
      `Added ${kind} “${item.name}”`,
      () => {
        if ('segments' in item) game.wheels.push(item);
        else game.dice.push(item);
        c[key] = item.id;
      },
      // (Undone or redone, it shows on the clue it was made from, not on the Wheels, dice & deals tab.)
      { place: { tab: 'round', round: round.id, part: { kind: 'clue', category: cat.id, clue: c.id } } },
    );
    tool = { kind, id: item.id };
  }

  // Another clue (a Find hit, an undo on another tile): it opens at its first question slide, not the last one's number.
  // (Before the effect below, which can still pick one of its slides.)
  let qiClue = untrack(() => clue?.id);
  $effect(() => {
    const id = clue?.id;
    if (id === qiClue) return;
    qiClue = id;
    qi = 0;
    ci = 0;
  });

  // An undo or redo on this clue shows the side it changed.
  const handled = { seq: 0 };
  $effect(() => {
    const place = take(handled);
    const part = place?.tab === 'round' ? place.part : undefined;
    if (part?.kind !== 'clue' || !part.side || part.clue !== untrack(() => clue?.id)) return;
    side = part.side;
    // (On one of its extra question slides, or one of its cards: that one.)
    if (part.side === 'q') qi = part.slide ? (untrack(() => clue?.extraSlides)?.findIndex((s) => s.id === part.slide) ?? -1) + 1 : 0;
    if (part.side === 'card') ci = Math.max(0, untrack(() => clue?.cards)?.findIndex((s) => s.id === part.slide) ?? 0);
  });

  // Keyboard-first entry: the Question field has focus when the clue opens and after Prev/Next (on an
  // empty tile, the Empty tile box that brings it back).
  // (Opened at its answer or a card, by Find or an undo: the Answer or the card's field.)
  const focusQuestion = () => tick().then(() => ((shown === 'a' ? answerField : shown === 'card' ? cardField : questionField) ?? emptyBox)?.focus());
  let toolBox = $state<HTMLSelectElement>();
  onMount(() => void (toolFirst ? tick().then(() => (toolBox ? toolBox.focus() : focusQuestion())) : focusQuestion()));

  // Prev / Next walk clues column by column (down a category, then on to the next one), past empty tiles.
  const prev = $derived(stepClue(round, pos, -1));
  const next = $derived(stepClue(round, pos, 1));
  function go(to: { cat: number; row: number } | null): void {
    if (!to) return;
    // The clue typed in is a step of its own, and the box the keys are in starts afresh with the next clue's text
    // (the same box shows it: without leaving it, Ctrl+Z would go to the box's own undo, which has nothing).
    commitHistory();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    pos = to;
    side = 'q';
    qi = 0;
    ci = 0;
    focusQuestion();
    // (A screen reader hears only "Question, edit text" again: it's told which tile this is, the last one when keys come fast.)
    announce(tileName(), 'clue-editor-tile');
  }
  /** Ctrl+Enter / Ctrl+Shift+Enter: the next or previous clue; at the end of the board, a note says so. */
  function step(d: 1 | -1): void {
    const to = d > 0 ? next : prev;
    if (!to) return void toast(d > 0 ? 'That’s the last clue: Esc when you’re done' : 'That’s the first clue');
    go(to);
  }

  /** Alt+arrows go like the board: up and down the category, or across to the same row of the next one. */
  const ALT_ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  /**
   * In a field Esc belongs to. A checkbox of the clue's own (Daily Double…) isn't one, but one in the slide editor's
   * Inspector is: there Esc first leaves the field, as in its other fields (SlideEditor's own keys).
   */
  function typing(e: Event): boolean {
    const t = e.target as HTMLElement;
    return !!t?.closest?.('input:not([type="checkbox"]), textarea, select') || !!t?.closest?.('.se input[type="checkbox"]');
  }

  /**
   * Where Alt+arrows have a job of their own, they keep it: a dropdown (Alt+↓ opens it on Windows), and on a Mac, a
   * text box (Option+arrows move the cursor by word or line).
   */
  function ownAltArrows(e: KeyboardEvent): boolean {
    const t = e.target as HTMLElement | null;
    if (t?.closest?.('select')) return true;
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    return mac && !!t?.closest?.('input:not([type="checkbox"]), textarea, [contenteditable="true"]');
  }

  let clueBox = $state<HTMLElement>();
  function onkey(e: KeyboardEvent): void {
    // Esc closes from anywhere but the slide editor's own fields (the quick fields, the Type, Value, Countdown and Tile
    // shows row, and the multiple choices, save as you type).
    const quick = !!(e.target as HTMLElement)?.closest?.('.quick, .opts, .partner-opts, .choice-opts, .cardbar');
    // (A wheel or dice open over the clue has the keys, and so does the tile image picker: a picture picked after
    // moving on would go on the next clue. So does any window over it, such as ✎ Edit video.)
    if (tool || facePicker) return;
    const top = topModal();
    if (top && top !== clueBox) return;
    if (e.key === 'Escape' && (!typing(e) || quick)) onclose();
    else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      step(e.shiftKey ? -1 : 1);
    } else if (e.altKey && !e.ctrlKey && !e.metaKey && ALT_ARROWS[e.key] && !e.defaultPrevented && !ownAltArrows(e)) {
      // Alt+← is the browser's Back button on Windows.
      e.preventDefault();
      go(neighbourClue(round, pos, ...ALT_ARROWS[e.key]));
    }
  }
</script>

<svelte:window onkeydown={onkey} />

{#if clue}
  <div class="modal-backdrop clue-backdrop" role="presentation">
    <div class="modal clue" role="dialog" aria-modal="true" aria-label="Edit clue" use:modal use:focusRescue bind:this={clueBox}>
      <header>
        <div>
          <div class="hint">{roundName(round, app.game.rounds.indexOf(round))} · {cat.title || `Category ${pos.cat + 1}`}</div>
          <h2 class="modal-title value">{formatPoints(clue.value ?? round.values[pos.row] ?? 0, sym)}</h2>
        </div>
        <span class="spacer"></span>
        <span class="hint keys">Ctrl+Enter next clue · Alt+arrows: the clue above, below or beside</span>
        <!-- (◀ ▶, Done and ✕ wrap to the next line together, at the right: ✕ stays in its corner.) -->
        <span class="head-end">
          <button onclick={() => step(-1)} disabled={!prev} title="Shift+Ctrl+Enter">◀ Prev</button>
          <!-- (On the last clue, Next ▶ becomes Done ✓: there's no next one to go to.) -->
          {#if next}
            <button onclick={() => step(1)} title="Ctrl+Enter">Next ▶</button>
            <button class="primary" onclick={onclose}>Done</button>
          {:else}
            <button class="primary" onclick={onclose} title="That’s the last clue: close it (Esc)">Done <span aria-hidden="true">✓</span></button>
          {/if}
          <button class="ghost modal-x" onclick={onclose} aria-label="Close" title="Close (Esc)">✕</button>
        </span>
      </header>

      <div class="opts row">
        <label class="field">
          Type
          <!-- (Making it a Daily Double raises the board's ⭐ Daily Doubles count when it's more than that.) -->
          <select
            class="type"
            class:wager
            value={wager ? 'wager' : clue.type}
            disabled={clue.empty}
            onchange={(e) => setType(e.currentTarget.value as TileType)}
          >
            <option value="standard">Standard</option>
            <option value="dailyDouble">⭐ Daily Double</option>
            <option value="wheel">🎡 Wheel</option>
            <option value="dice">🎲 Dice</option>
            <option value="partner">🤝 Partner clue</option>
            <option value="wager">💰 Everyone wagers</option>
          </select>
        </label>
        {#if clue.type === 'wheel'}
          <label class="field">
            Which wheel
            <select bind:this={toolBox} value={clue.wheelId ?? ''} disabled={clue.empty} onchange={(e) => pickTool('wheel', e.currentTarget)}>
              <option value="">Choose a wheel…</option>
              {#if clue.wheelId && clue.wheelId !== PLAYER_WHEEL && !app.game.wheels.some((w) => w.id === clue.wheelId)}
                <option value={clue.wheelId}>⚠ Deleted wheel — pick another</option>
              {/if}
              <option value={PLAYER_WHEEL}>🎯 Pick a player (built in)</option>
              {#if app.game.wheels.length}
                <optgroup label="This game's wheels">
                  {#each app.game.wheels as w (w.id)}<option value={w.id}>{w.name}</option>{/each}
                </optgroup>
              {/if}
              <!-- (Picked, one is added to the game: as 🎡 Wheels, dice & deals › 📋 Ready-made wheel… does.) -->
              <optgroup label="Ready-made (adds a copy to the game)">
                {#each WHEEL_TEMPLATES as t (t.key)}<option value="{TPL}{t.key}">{t.icon} {t.name}</option>{/each}
              </optgroup>
              <option value={NEW}>＋ Add wheel…</option>
            </select>
          </label>
          {#if clue.wheelId && app.game.wheels.some((w) => w.id === clue.wheelId)}
            <button disabled={clue.empty} onclick={() => (tool = { kind: 'wheel', id: clue.wheelId! })} title="Change this wheel's slices">✎ Edit wheel</button>
          {/if}
        {:else if clue.type === 'dice'}
          <label class="field">
            Which dice
            <select bind:this={toolBox} value={clue.diceId ?? ''} disabled={clue.empty} onchange={(e) => pickTool('dice', e.currentTarget)}>
              <option value="">Choose dice…</option>
              {#if clue.diceId && !tileDice(app.game, clue.diceId)}<option value={clue.diceId}>⚠ Deleted dice — pick another</option>{/if}
              {#if app.game.dice.length}
                <optgroup label="This game's dice">
                  {#each app.game.dice as d (d.id)}<option value={d.id}>{d.name}</option>{/each}
                </optgroup>
              {/if}
              <optgroup label="Standard dice">
                {#each QUICK_DICE as d (d.label)}<option value="{STD_DICE}{d.label}">🎲 {d.label}</option>{/each}
              </optgroup>
              <option value={NEW}>＋ Add dice…</option>
            </select>
          </label>
          {#if clue.diceId && app.game.dice.some((d) => d.id === clue.diceId)}
            <button disabled={clue.empty} onclick={() => (tool = { kind: 'dice', id: clue.diceId! })} title="Change these dice">✎ Edit dice</button>
          {/if}
        {/if}
        <!-- (Under 1300px its words in brackets go, so 🖼️ Tile image keeps the row: its name and tooltip keep them.) -->
        <label class="check" title="⬚ Empty tile (not played): the board shows a blank here"
          ><input
            type="checkbox"
            bind:this={emptyBox}
            aria-label="⬚ Empty tile (not played)"
            bind:checked={() => !!clue.empty, (v) => ((clue.empty = v), !v && followDailyDoubles(round))}
          />
          ⬚ Empty tile<span class="more-words">{' '}(not played)</span></label
        >
        {#if wager}
          <!-- (No answer isn't offered: a wager needs something to be right about. Its ✍ tick is a Final's, in its words.) -->
          <label class="check" title={PLAYERS_TYPE_TITLE}
            ><input
              type="checkbox"
              disabled={clue.empty}
              aria-label="✍ Players type their answers on their phones"
              data-wager-typed
              checked={!!clue.everyone}
              onchange={(e) => setTyped(e.currentTarget.checked)}
            />
            ✍ Players type their answers<span class="more-words">{' '}on their phones</span></label
          >
        {:else}
          <label
            class="check"
            title="No answer: the tile is its question slides alone (covered pictures you uncover as players pick them, say). There's no Reveal: ▦ Done ▶ board follows the last slide."
            ><input
              type="checkbox"
              disabled={clue.empty}
              aria-label="No answer (just its slides)"
              data-no-answer
              bind:checked={() => !!clue.noAnswer, (v) => (v ? (clue.noAnswer = true) : delete clue.noAnswer)}
            />
            No answer<span class="more-words wide-words">{' '}(just its slides)</span></label
          >
          {#if clue.type === 'standard'}<QuestionOptions q={clue} only={['everyone']} disabled={clue.empty} />{/if}
        {/if}
        <!-- No Pass (everyone must play): the author's choice on an ordinary buzz-in tile; a ✍ clue (and its multiple
             choice), a Daily Double, a partner clue and a 💰 wager tile are always played by everyone in them, so it shows
             ticked and fixed. -->
        <label
          class="check"
          title={mustWhy
            ? `🚫 No Pass (everyone must play): always on here, since ${mustWhy}; their phones never offer Pass`
            : "🚫 No Pass (everyone must play): with phone buzzers, players' phones offer no Pass on this clue (by default they can pass on a clue they won't buzz on)"}
          ><input
            type="checkbox"
            disabled={clue.empty || !!mustWhy}
            aria-label="🚫 No Pass (everyone must play)"
            data-must-fixed={mustWhy ? '' : undefined}
            bind:checked={() => !!mustWhy || !!clue.mustPlay, (v) => setNoPass(clue, v)}
          />
          🚫 No Pass<span class="more-words wide-words">{' '}(everyone must play)</span></label
        >
        <label class="field">
          Value
          <!-- Whole points, never below 0 (blank: the row's value). -->
          <input
            type="number"
            min="0"
            step="1"
            disabled={clue.empty}
            placeholder={String(round.values[pos.row])}
            value={clue.value ?? ''}
            oninput={(e) => (clue.value = clueValueTyped(e.currentTarget.value))}
            onchange={(e) => (e.currentTarget.value = clue.value === null ? '' : String(clue.value))}
          />
        </label>
        <!-- (Not on a wheel or dice tile with nothing to ask: it's never judged, so it gives none.) -->
        {#if rewardsOn && !clue.empty && !toolOnlyClue(clue)}
          <!-- 🎁 What a right answer also gives: blank goes by the category's, else the row's (shown greyed, as Value's
               placeholder is; the category's says so, as it wins over the row's). -->
          {@const fromCat = ownReward === null && inheritedReward.fromCat}
          <button
            class="small gives"
            class:inherited={ownReward === null}
            class:from-cat={fromCat}
            data-clue-reward
            onclick={() => (rewarding = true)}
            aria-label="Also gives: {ownReward === null
              ? `as ${inheritedReward.from}${inheritedReward.words ? ` (${inheritedReward.words})` : ''}`
              : ownReward || 'none'}"
            title="{wager
              ? 'What every player judged right also gets (tokens), with the wager they win'
              : 'What a right answer also gives (tokens), with its points or instead of them (Value 0)'}. Blank: its category’s, else its row’s{fromCat
              ? ` (now the category’s: ${inheritedReward.words || 'nothing'})`
              : ''}"
            >🎁 {fromCat
              ? `As the category’s: ${inheritedReward.words || 'nothing'}`
              : ownReward === null
                ? inheritedReward.words || 'Gives…'
                : ownReward || 'None'}</button
          >
        {/if}
        <!-- (A 💰 wager tile's starts with its question, after the wagers, not as it opens.) -->
        <QuestionOptions q={clue} only={['countdown']} disabled={clue.empty} what={wager ? 'question' : 'clue'} />
        <label class="field" title="Show this on the board tile instead of the value">
          Tile shows
          <input
            class="face"
            data-field="tile-face"
            disabled={clue.empty}
            placeholder="the value"
            value={clue.tileFace?.text ?? ''}
            oninput={(e) => (clue.tileFace = { ...clue.tileFace, text: e.currentTarget.value || undefined })}
          />
        </label>
        <div class="pop">
          {#if clue.tileFace?.image}
            <img class="thumb" src={mediaUrls[clue.tileFace.image]} alt="Tile" onerror={imgFallback} draggable="false" />
            <button
              class="ghost tiny"
              onclick={() => (clue.tileFace = { ...clue.tileFace, image: undefined })}
              title="Clear the tile's picture (it stays in 🖼️ Media)">⌫ Clear</button
            >
          {:else}
            <button
              onclick={() => (facePicker = true)}
              use:mediaDrop={{ kind: 'image', disabled: clue.empty, onpick: (id) => (clue.tileFace = { ...clue.tileFace, image: id }) }}
              disabled={clue.empty}
              title="Show an image on the tile (or drop one here)">🖼️ Tile image</button
            >
          {/if}
          {#if facePicker}
            <MediaPicker
              kind="image"
              onpick={(id) => ((clue.tileFace = { ...clue.tileFace, image: id }), (facePicker = false))}
              onclose={() => (facePicker = false)}
            />
          {/if}
        </div>
      </div>

      {#if rewarding && !clue.empty && !toolOnlyClue(clue)}
        <RewardDialog
          title="{tileName()} also gives"
          actions={clue.onRight}
          inherited={inheritedReward}
          onchange={(list) => (list === undefined ? delete clue.onRight : (clue.onRight = list))}
          onclose={() => (rewarding = false)}
        />
      {/if}
      {#if !clue.empty && clue.type === 'partner'}
        <PartnerSettings {clue} value={clue.value ?? round.values[pos.row] ?? 0} tile={tileName} />
      {/if}
      {#if !clue.empty && wager}
        <p class="hint" data-wager-hint>
          Everyone wagers in private, then the question, then each player's answer and wager are shown. The board comes back after it.
        </p>
      {/if}
      {#if !clue.empty && clue.type === 'standard' && clue.everyone}
        <!-- (In a box of its own: with the choices taken off, the keys land on ＋ Multiple choice, not the header's Next ▶.) -->
        <div><ChoicesEditor owner={clue} where={tileName} final={wager} /></div>
      {/if}
      {#if !clue.empty && (clue.type === 'wheel' || clue.type === 'dice')}
        <p class="hint">
          When this tile is picked, the {clue.type} appears full-screen for the host to {clue.type === 'wheel' ? 'spin' : 'roll'}. The question slide below is
          optional; it shows after the {clue.type} is closed.
        </p>
      {/if}
      {#if clue.empty}
        <p class="muted empty-note">⬚ An empty tile isn't played: the board shows a blank here. Untick <b>⬚ Empty tile</b> to use this tile again.</p>
        <!-- (A copied question pasted here brings the tile back too.) -->
        <div class="empty-note menu"><QuestionMenu oncopy={copyWhole} onpaste={pasteWhole} copied={questionCopied()} /></div>
      {:else}
        <!-- Quick text: the main text of each slide, so plain clues never need the canvas. Tab moves along. -->
        <QuestionQuick
          kind="clue"
          {qslide}
          {at}
          count={qslides.length}
          qplaceholder={at ? 'Type what this slide adds…' : 'Type the question…'}
          answer={clue.answerSlide}
          notes={clue}
          {card}
          {cardAt}
          oncopy={copyAnswer}
          dir="auto"
          bind:qField={questionField}
          bind:aField={answerField}
          bind:cardField
        />
        <div class="tabs">
          <!-- The question slides in the order they show, then the answer. -->
          <!-- (One Tab stop, the open slide's: ←/→ go along, see tabKey.) -->
          <div class="tablist" role="tablist" aria-label="Slides" tabindex="-1" bind:this={tablist} onkeydown={tabKey}>
            {#each qslides as s, i (i)}
              {@const on = shown === 'q' && at === i}
              <button
                role="tab"
                class:on
                aria-selected={on}
                tabindex={on ? 0 : -1}
                data-qslide={i + 1}
                aria-label={qslides.length > SHORT_TABS ? `Question ${i + 1}` : undefined}
                onclick={() => ((side = 'q'), (qi = i))}
                oncontextmenu={(e) => rightClick(e, i)}
                title={slideTabTitle(
                  qslides.length > SHORT_TABS ? `Q${i + 1}` : tabName(i),
                  slideText(s),
                  qslides.length > 1
                    ? `Question slide ${i + 1} of ${qslides.length}: viewers see them in this order, then the answer. On the tab: Alt+←/→ move it, Ctrl+D duplicates it, Delete deletes it; right-click: its menu`
                    : 'Right-click: its menu',
                )}>{qslides.length > SHORT_TABS ? `Q${i + 1}` : qslides.length > 1 ? `Question ${i + 1}` : 'Question slide'}</button
              >
            {/each}
            {#each cards as c, i (c.id)}
              {@const on = shown === 'card' && cardAt === i}
              <button
                role="tab"
                class="card-tab"
                class:on
                class:narrow
                aria-selected={on}
                tabindex={on ? 0 : -1}
                data-card={i + 1}
                aria-label={shortCards ? (c.name?.trim() ? `Card ${i + 1}: ${c.name.trim()}` : `Card ${i + 1}`) : undefined}
                onclick={() => ((side = 'card'), (ci = i))}
                ondblclick={() => ((side = 'card'), (ci = i), focusName())}
                oncontextmenu={(e) => rightClick(e, qslides.length + i)}
                title="🤫 {clueCardName(c, i)}: only the players you hand it to see it, never on stream. It starts with {goesTo(
                  c.to,
                  false,
                )}. F2: rename it; right-click: its menu">{shortCards ? `🤫 ${i + 1}` : `🤫 ${clueCardName(c, i)}`}</button
              >
            {/each}
            <button
              role="tab"
              class:on={shown === 'a'}
              aria-selected={shown === 'a'}
              tabindex={shown === 'a' ? 0 : -1}
              onclick={() => (side = 'a')}
              oncontextmenu={(e) => rightClick(e, qslides.length + cards.length)}
              class:long-answer={!(qslides.length > 1 || cards.length)}
              title={slideTabTitle('Answer', slideText(clue.answerSlide), 'Hidden until revealed. Right-click: its menu')}
              >{qslides.length > 1 || cards.length ? 'Answer' : 'Answer slide (hidden until revealed)'}</button
            >
          </div>
          <SlideGroup
            tab={shown}
            at={shown === 'card' ? cardAt : at}
            count={shown === 'card' ? cards.length : qslides.length}
            copied={!!clipboard.slide}
            full={cards.length >= MAX_CARDS}
            addTitle={shown === 'q'
              ? 'Add a question slide after this one: lead in, then show more before the answer'
              : 'Add a question slide before the answer'}
            onadd={addSlide}
            onduplicate={duplicateOpen}
            oncopy={copyOpen}
            onpaste={pasteSlide}
            onmove={moveOpen}
            ondelete={deleteOpen}
            onquestioncopy={copyWhole}
            onquestionpaste={pasteWhole}
            questionCopied={questionCopied()}
          >
            {#snippet cardButton()}
              <button
                class="ghost small add"
                onclick={newCardTab}
                disabled={cards.length >= MAX_CARDS}
                title={cards.length >= MAX_CARDS
                  ? `A clue holds ${MAX_CARDS} cards`
                  : clue.type === 'partner'
                    ? 'Add a 🤫 card: a slide only the players you hand it to see (never on stream)'
                    : 'Add a 🤫 card: a slide only the players you send it to see (never on stream), offered in the host panel when this tile is played (a private question, a tip before a Daily Double’s wager…)'}
                >＋ 🤫 Card</button
              >
            {/snippet}
          </SlideGroup>
        </div>
        {#if shown === 'card' && card}
          <CardBar
            bind:this={bar}
            {card}
            index={cardAt}
            {goesList}
            {goesTo}
            goesTitle="Who this card starts with when you hand the cards out: you can give it to anyone then"
            question={qslides}
            answer={clue.answerSlide}
            bind:phoneView
            ongoes={setGoesTo}
            ondone={focusTab}
          />
        {/if}
        <!-- (📱 On their phone sits beside the slide editor, never over its toolbar or inspector.) -->
        <div class="card-edit">
          {#key `${clue.id}-${slideKey}`}
            <SlideEditor
              slide={shown === 'card' && card ? card : shown === 'q' ? qslide : clue.answerSlide}
              styletargets={(el: TextEl, scope: string) => textStyleTargets(app.game, round, el, scope, cat)}
              stylecategory
              coverable
              quickfield={shown}
              placeholder={shown === 'card'
                ? 'Click to type what they’ll see'
                : shown === 'a'
                  ? 'Click to type the answer'
                  : at
                    ? 'Click to type what this slide adds'
                    : 'Click to type the question'}
              badge={shown === 'card' && card
                ? `🤫 ${clip(clueCardName(card, cardAt), 16).toUpperCase()} · ONLY WHO YOU SEND IT TO SEES IT`
                : shown === 'a'
                  ? 'ANSWER'
                  : undefined}
              fill
              tabbed
              previewabove={shown === 'a' ? recap : ''}
            />
          {/key}
          {#if shown === 'card' && card && phoneView}<PhoneCardPreview game={app.game} {clue} {card} />{/if}
        </div>
        <!-- (Under the answer: on stream, the question shows over it, the slide a little smaller; ▶ Preview shows it so.) -->
        {#if shown === 'a' && recap}<RecapNote />{/if}
      {/if}
    </div>
  </div>
  {#if tool}<ToolPopup kind={tool.kind} id={tool.id} onclose={() => (tool = null)} />{/if}
{/if}

<style>
  .clue-backdrop {
    padding-inline: 12px;
    padding-bottom: 12px;
  }
  /* The whole window's width, as a slides round's slide fills the page: the slide takes what the height allows. */
  .clue {
    width: 100%;
    /* A fixed-height column: the slide editor takes whatever height the fields above leave. */
    height: 100%;
  }
  /* Only the slide editor shrinks; everything else keeps its height (the modal scrolls if it must). */
  .clue > * {
    flex-shrink: 0;
  }
  header {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
  }
  .head-end {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-left: auto;
  }
  .value {
    font-size: 20px;
    font-weight: 800;
    color: var(--value);
  }
  .keys {
    margin-right: 4px;
  }
  .opts {
    align-items: flex-end;
    gap: 12px;
  }
  /* Ticks and buttons line up with the fields (under their labels). */
  .opts :global(.check) {
    min-height: 31px;
  }
  /* (Narrow enough that the Type row, 🖼️ Tile image included, is one line on a 1280 laptop.) */
  .opts :global(input[type='number']) {
    width: 9ch;
  }
  /* (As wide as the other kinds need: the longest, 💰 Everyone wagers, gets its room only once it's picked, where No answer
     is off the row. Any wider, 🖼️ Tile image would drop under the row on that laptop, or at 1400 wide.) */
  .type:not(.wager) {
    max-width: 10.1em;
  }
  /* An empty tile has no type, value, timer or face. */
  .opts :global(:is(input, select):disabled) {
    opacity: 0.45;
  }
  .empty-note {
    margin: 24px 0;
    text-align: center;
  }
  .empty-note.menu {
    margin-top: 0;
  }
  .opts :global(.secs) {
    width: 70px;
  }
  /* 🎁 Gives… (Also gives, in its name): short (its words in full in its name), greyed while it goes by the row's, as Value's placeholder. */
  .gives {
    max-width: 14ch;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* (The category's names it: "As the category’s: 🎟 1".) */
  .gives.from-cat {
    max-width: 26ch;
  }
  .gives.inherited {
    color: var(--muted);
  }
  .face {
    width: 12ch;
  }
  @media (max-width: 1300px) {
    .opts :global(.more-words) {
      display: none;
    }
  }
  /* (No Pass's are the row's last to show: with them a 1400-wide screen's row spills Tile shows onto a row of its own,
     and the slide shrinks under it.) */
  @media (max-width: 1599px) {
    .wide-words {
      display: none;
    }
  }
  .pop {
    position: relative;
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .thumb {
    height: 31px;
    border-radius: 4px;
  }
  /* The slide editor takes the height the fields above leave (and the width 📱 On their phone leaves). */
  .clue > .card-edit {
    display: flex;
    gap: 8px;
    flex: 1 1 0;
    min-height: 300px;
    min-width: 0;
  }
  .card-edit > :global(.se) {
    min-width: 0;
  }
  /* The tabs and the slide's buttons on one line where they fit (short names past four; the tabs scroll if they must);
     where the buttons can't sit whole beside 320px of tabs (a laptop beside the sidebar), they drop under them together,
     never splitting or rising above the tabs. The same rule as a round's slides (SlideTabs). */
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    align-items: flex-end;
    border-bottom: 1px solid var(--border);
  }
  /* (Its whole width decides whether the buttons drop under it; on a line narrower than that, a phone, the answer's tab
     gives way.) */
  .tablist {
    flex: 1000 1 320px;
    max-width: max-content;
    display: flex;
    gap: 4px;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: thin;
  }
  .tablist button {
    flex: none;
  }
  /* "Answer slide (hidden until revealed)" is cut short with … where there isn't room for it (its tooltip says it), so
     both tabs still show. */
  .tablist button.long-answer {
    flex: 0 1 auto;
    min-width: 9ch;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* A long card name is cut on its tab (the tab's tooltip and the card's bar have it whole). */
  .card-tab {
    max-width: 18ch;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .card-tab.narrow {
    max-width: 12ch;
  }
  .tablist button {
    border-radius: 6px 6px 0 0;
  }
  /* ＋ 🤫 Card is one of the slide's buttons (SlideGroup), the same small button (a set line height: the ＋ comes from
     another font). */
  .tabs .add {
    flex: none;
    border-radius: 6px;
    line-height: 1.25;
  }
  @media (max-width: 900px) {
    .clue > .card-edit {
      flex-direction: column;
      flex: none;
    }
    .keys {
      display: none;
    }
  }
</style>
