<!--
  A tile's window: its Type, Value and the rest over its Question (QuestionBody: the slides, the answer, the notes and its
  🤫 cards, for who its type says). It walks from tile to tile (Prev / Next, Alt+arrows), the window staying as it is.
-->
<script lang="ts">
  import { focusRescue } from '../lib/focusrescue';
  import { modal, topModal } from '../lib/modal';
  import { onMount, tick, untrack } from 'svelte';
  import { app, toast } from '../lib/app.svelte';
  import { announce } from '../lib/announce';
  import { take, type ClueSide, type Place, type Side } from '../lib/nav.svelte';
  import { imgFallback, mediaUrls } from '../lib/media.svelte';
  import { followDailyDoubles, neighbourClue, noPassFixed, setNoPass, stepClue, textStyleTargets } from '../lib/ops';
  import {
    categoryLabel,
    clueValueTyped,
    formatPoints,
    isJustSlides,
    isWagerTile,
    MAX_CARDS,
    PLAYER_WHEEL,
    playsNoAnswer,
    questionSlides,
    roundName,
    type BoardRound,
    type CardGoesTo,
    type ClueCard,
    type ExtraSlide,
  } from '../lib/model';
  import { FINAL_GOES_TO, finalGoesToLabel, GOES_TO, goesToLabel, partnerRules, TILE_GOES_TO, tileGoesToLabel } from '../lib/partner';
  import QuestionBody from './question/QuestionBody.svelte';
  import QuestionOptions, { PLAYERS_TYPE_TITLE } from './question/QuestionOptions.svelte';
  import { copyQuestion, pasteCopiedQuestion, questionCopied } from './question/questionclip';
  import PartnerSettings from './PartnerSettings.svelte';
  import ChoicesEditor from './ChoicesEditor.svelte';
  import QuestionMenu from './QuestionMenu.svelte';
  import MediaPicker from './slide/MediaPicker.svelte';
  import { mediaDrop } from '../lib/mediadrop';
  import { commit as commitHistory, step as record } from '../lib/history.svelte';
  import { QUICK_DICE, STD_DICE, tileDice } from '../lib/tools';
  import ToolPopup, { newTool } from './tools/ToolPopup.svelte';
  import { WHEEL_TEMPLATES, wheelFromTemplate } from '../lib/wheeltemplates';
  import { uniqueName } from '../lib/roundcopy';
  import RewardDialog from './RewardDialog.svelte';
  import { rewardsOffered, rewardWords } from '../lib/rewards';
  import { HOST_VIEWER } from '../lib/visibility';
  import { toolOnlyClue } from '../lib/session';
  import { slideHasContent } from '../lib/usage';
  import { makeTile, olderStepless, tileType, type TileType } from './tiletype';
  import { facePlaceholder, faceTitle, hideTitle, setHideValue } from './hidevalue';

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
  /** 📽️ Just slides: its Type. */
  const justSlides = $derived(!!clue && isJustSlides(clue));
  /** No answer step (📽️ Just slides, or an older tile of another type ticked No answer): no Answer tab or box. */
  const slidesOnly = $derived(!!clue && playsNoAnswer(clue));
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

  /** The tile as the board shows it ("Memes $400"), for the history. */
  const tileName = () => `${categoryLabel(cat)} ${formatPoints(clue.value ?? round.values[pos.row] ?? 0, sym)}`;
  /** What an older tile with no answer step is, in its line. */
  const OLDER: Partial<Record<TileType, string>> = {
    dailyDouble: '⭐ Daily Double',
    partner: '🤝 partner clue',
    wheel: '🎡 wheel tile',
    dice: '🎲 dice tile',
  };
  /** …and its way out: the Answer tab comes back. (One-way: no other Type goes without one now.) */
  const giveAnswerStep = () => record(`Gave ${tileName()} an answer step`, () => delete clue.noAnswer);
  /** ✍ Players type their answers, on a 💰 wager tile (a step with its own name, as a Final's). */
  function setTyped(on: boolean): void {
    record(`Typed answers ${on ? 'on' : 'off'} for ${tileName()}`, () => (on ? (clue.everyone = true) : delete clue.everyone));
  }

  // ---------- Its Question ----------
  // The tabs (Question 1…n · 🤫 Card 1…k, or their names · Answer), their steps and the slide are QuestionBody's; which
  // one is open is held here, as the window walks on to other tiles and an ⬚ Empty one has no body.
  // A tile's cards: slides only the players the host sends them to see (a partner clue hands them out in its Distribute
  // step; any other tile offers them in its panel: 🤫 Just you, 💡 Insider tip).
  let body = $state<ReturnType<typeof QuestionBody>>();
  let side = $state<Side>('q');
  let qi = $state(0);
  let onCard = $state(false);
  let ci = $state(0);
  let phoneView = $state(false);
  /** Open its first question slide. */
  const toQuestion = () => ((onCard = false), (side = 'q'), (qi = 0), (ci = 0));
  // With no Answer tab, what would open it (an undo of an edit there, a Find hit, the Type changed on it) opens the first slide.
  $effect(() => {
    if (slidesOnly && side === 'a') ((side = 'q'), (qi = 0));
  });
  /** Who a card starts with, in words: a partner clue's parts ("the describer"), or on any other tile "the picker"… */
  const goesTo = (to: CardGoesTo, long = true): string =>
    clue.type === 'partner' ? goesToLabel(partnerRules(clue), to, long) : wager ? finalGoesToLabel(to, long) : tileGoesToLabel(clue.type, to, long);
  /**
   * The Goes to choices for the open card's tile. (A partner clue's card kept on another tile goes to nobody there, and
   * says so; one made on another tile that goes to the picker keeps that on a partner clue. A 💰 wager tile's are a Final's.)
   */
  const goesList = (card: ClueCard): CardGoesTo[] =>
    clue.type === 'partner' ? (card.to === 'picker' ? [...GOES_TO, 'picker'] : GOES_TO) : wager ? FINAL_GOES_TO : TILE_GOES_TO;
  /** The clue at a question slide (the first one has no id), at its answer or at one of its cards: where a change there shows. */
  const place = (sd: ClueSide, slide?: string): Place => ({
    tab: 'round',
    round: round.id,
    part: { kind: 'clue', category: cat.id, clue: clue.id, side: sd, slide },
  });
  /** An ⬚ Empty tile at the tab it opens on once it's played again. (With a body, the body says which is open.) */
  function emptyPlace(): Place {
    if (side === 'a' && !onCard) return place('a');
    const slides = questionSlides(clue);
    return place('q', ((slides[qi] ?? slides.at(-1)) as Partial<ExtraSlide>).id);
  }
  /** 📋 Copy question: the whole tile, as 📋 Copy clue in its menu (so it pastes as a clue on a tile too). */
  const copyWhole = () => copyQuestion({ home: 'tile', holder: clue, name: tileName() });
  /** 📋 Paste question: its slides, answer, notes, choices and cards; its Type, Value, countdown and the rest stay. */
  function pasteWhole(undoPlace: Place): void {
    const wasEmpty = clue.empty;
    const done = pasteCopiedQuestion({
      home: 'tile',
      holder: clue,
      name: tileName(),
      place: place('q'),
      undoPlace,
      // (A tile marked Empty plays again: its board's counts follow, as unticking it does.)
      after: () => followDailyDoubles(round),
    });
    if (done) toQuestion();
    // (An Empty tile's 📋 Question ▾ goes with its note, the keys on it: they go to the question that came.)
    if (done && wasEmpty) focusQuestion();
  }

  let facePicker = $state(false);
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

  // An undo or redo on this clue shows the side it changed. (Here, not in the body, as it can open another tile first.)
  const handled = { seq: 0 };
  $effect(() => {
    const place = take(handled);
    const part = place?.tab === 'round' ? place.part : undefined;
    if (part?.kind !== 'clue' || !part.side || part.clue !== untrack(() => clue?.id)) return;
    onCard = part.side === 'card';
    if (part.side !== 'card') side = part.side;
    // (On one of its extra question slides, or one of its cards: that one.)
    if (part.side === 'q') qi = part.slide ? (untrack(() => clue?.extraSlides)?.findIndex((s) => s.id === part.slide) ?? -1) + 1 : 0;
    if (part.side === 'card') ci = Math.max(0, untrack(() => clue?.cards)?.findIndex((s) => s.id === part.slide) ?? 0);
  });

  // Keyboard-first entry: the Question field has focus when the clue opens and after Prev/Next (on an
  // empty tile, the Empty tile box that brings it back).
  // (Opened at its answer or a card, by Find or an undo: the Answer or the card's field.)
  const focusQuestion = () => tick().then(() => (body ? body.focusOpen() : emptyBox?.focus()));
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
    toQuestion();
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
            value={tileType(clue)}
            disabled={clue.empty}
            onchange={(e) => makeTile(round, clue, e.currentTarget.value as TileType, tileName())}
          >
            <option value="standard">Standard</option>
            <option value="dailyDouble">⭐ Daily Double</option>
            <option value="wheel">🎡 Wheel</option>
            <option value="dice">🎲 Dice</option>
            <option value="partner">🤝 Partner clue</option>
            <option value="wager">💰 Everyone wagers</option>
            <option value="slides">📽️ Just slides</option>
          </select>
        </label>
        {#if clue.type === 'wheel'}
          <label class="field">
            Which wheel
            <select class="tool-pick" bind:this={toolBox} value={clue.wheelId ?? ''} disabled={clue.empty} onchange={(e) => pickTool('wheel', e.currentTarget)}>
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
            <select class="tool-pick" bind:this={toolBox} value={clue.diceId ?? ''} disabled={clue.empty} onchange={(e) => pickTool('dice', e.currentTarget)}>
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
        <!-- (Under 1600px, or with more in the row, its words in brackets go, so 🖼️ Tile image keeps the row: its name and tooltip keep them.) -->
        <label class="check" title="⬚ Empty tile (not played): the board shows a blank here"
          ><input
            type="checkbox"
            bind:this={emptyBox}
            aria-label="⬚ Empty tile (not played)"
            bind:checked={() => !!clue.empty, (v) => ((clue.empty = v), !v && followDailyDoubles(round))}
          />
          ⬚ Empty tile<span class="mid-words">{' '}(not played)</span></label
        >
        {#if wager}
          <!-- (Its ✍ tick is a Final's, in its words.) -->
          <label class="check" title={PLAYERS_TYPE_TITLE}
            ><input
              type="checkbox"
              disabled={clue.empty}
              aria-label="✍ Players type their answers on their phones"
              data-wager-typed
              checked={!!clue.everyone}
              onchange={(e) => setTyped(e.currentTarget.checked)}
            />
            ✍ Players type their answers<span class="more-words typed-words">{' '}on their phones</span></label
          >
        {:else if clue.type === 'standard'}
          <QuestionOptions q={clue} only={['everyone']} disabled={clue.empty} />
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
        <label class="field" title={justSlides ? 'Points a ✔ Right gives here. At 0, ▦ Done never asks about a picked player’s points.' : undefined}>
          Value
          <!-- Whole points, never below 0 (blank: the row's value). -->
          <input
            class="worth"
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
        <!-- (On the Value box's line: under it, it would take a line of the slide's height.) -->
        <label class="check hide-value" title={hideTitle(clue)}
          ><input
            type="checkbox"
            disabled={clue.empty}
            aria-label="🙈 Hidden in play"
            data-hide-value
            checked={!!clue.hideValue}
            onchange={(e) => setHideValue(clue, e.currentTarget.checked, tileName())}
          />
          🙈 Hidden<span class="more-words">{' '}in play</span></label
        >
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
              : ''}{wager ? '' : '. A picture you hand out yourself in play is a 💠 Prize, in that picture’s settings.'}"
            >🎁 {fromCat
              ? `As the category’s: ${inheritedReward.words || 'nothing'}`
              : ownReward === null
                ? inheritedReward.words || 'Gives…'
                : ownReward || 'None'}</button
          >
        {/if}
        <!-- (A 💰 wager tile's starts with its question, after the wagers, not as it opens.) -->
        <QuestionOptions q={clue} only={['countdown']} disabled={clue.empty} what={wager ? 'question' : 'clue'} />
        <label class="field" title={faceTitle(clue)}>
          <span
            >Tile shows{#if clue.hideValue}<span class="mid-words">{' '}(until you show the value)</span>{/if}</span
          >
          <input
            class="face"
            data-field="tile-face"
            disabled={clue.empty}
            placeholder={facePlaceholder(clue)}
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
      {#if !clue.empty && justSlides}
        <!-- (Then what its phones do: never the buzzers' rule on a ✍ tile, which nobody buzzes on, nor in a game without them.) -->
        <p class="hint" data-slides-hint>
          📽️ Just slides: no answer slide. After the last slide, Next (N) goes back to the board.
          {#if clue.everyone}✍ Phones get a box to type in as soon as the tile opens. It never locks: there is no answer to reveal.
          {:else if app.game.settings.buzzer}Phone buzzers stay off until you press U.{/if}
          {#if slideHasContent(clue.answerSlide)}Its answer slide is kept: pick another Type to get it back.{/if}
        </p>
      {:else if !clue.empty && olderStepless(clue)}
        <p class="hint" data-older-hint>
          This {OLDER[clue.type]} was ticked No answer in an earlier version: it has no answer step, and Next after its last slide goes back to the board.
          <button class="small" data-answer-step onclick={giveAnswerStep} title="The Answer tab comes back, with what was on it"
            >＋ Give it an answer step</button
          >
        </p>
      {/if}
      {#if clue.empty}
        <p class="muted empty-note">⬚ An empty tile isn't played: the board shows a blank here. Untick <b>⬚ Empty tile</b> to use this tile again.</p>
        <!-- (A copied question pasted here brings the tile back too.) -->
        <div class="empty-note menu"><QuestionMenu oncopy={copyWhole} onpaste={() => pasteWhole(emptyPlace())} copied={questionCopied()} /></div>
      {:else}
        <QuestionBody
          bind:this={body}
          holder={clue}
          {clue}
          name={tileName()}
          {place}
          quick={{ kind: 'clue', qplaceholder: 'Type the question…', more: 'Type what this slide adds…', notes: clue, dir: 'auto' }}
          click={{ q: 'the question', a: 'the answer', more: 'what this slide adds' }}
          goes={{
            list: goesList,
            label: goesTo,
            title: 'Who this card starts with when you hand the cards out: you can give it to anyone then',
            // (A 💰 wager tile's start with everyone playing, as a Final's; any other tile's as its type says.)
            start: wager ? 'playing' : undefined,
            who: 'the players you hand it to',
          }}
          full={`A clue holds ${MAX_CARDS} cards`}
          addtitle={clue.type === 'partner'
            ? 'Add a 🤫 card: a slide only the players you hand it to see (never on stream)'
            : 'Add a 🤫 card: a slide only the players you send it to see (never on stream), offered in the host panel when this tile is played (a private question, a tip before a Daily Double’s wager…)'}
          fulltitle={`A clue holds ${MAX_CARDS} cards`}
          styletargets={(el, scope) => textStyleTargets(app.game, round, el, scope, cat)}
          stylecategory
          plain={slidesOnly}
          gives={!wager}
          layout="tile"
          whole={{ copy: copyWhole, paste: pasteWhole }}
          bind:side
          bind:qi
          bind:onCard
          bind:ci
          bind:phoneView
        />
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
  /* Only the slide editor (QuestionBody's) shrinks; everything else keeps its height (the modal scrolls if it must). */
  .clue > * {
    flex-shrink: 0;
  }
  /* (The window's own gap is the room around the tabs.) */
  .clue > :global(.tabs) {
    margin: 0;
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
  /* (As wide as the other kinds need: the longest, 💰 Everyone wagers, gets its room only once it's picked, so the row
     never breaks sooner for it.) */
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
  /* (Empty's, and Tile shows' on a tile whose value is hidden: their tooltips say the same. With 🎁, a wheel or dice or a
     💰 wager tile's long words in the row too, there's no room for them at any width.) */
  .opts:has(.gives, .tool-pick, .type.wager) .mid-words {
    display: none;
  }
  @media (max-width: 1599px) {
    .opts {
      column-gap: 9px;
    }
    .opts :global(.more-words),
    .mid-words {
      display: none;
    }
    .tool-pick {
      max-width: 130px;
    }
  }
  /* (What makes room for the Value's tick on a 1280 laptop and narrower: the boxes, down to what they hold. Value goes
     without its up and down buttons, which took as much.) */
  @media (max-width: 1300px) {
    .opts {
      column-gap: 8px;
    }
    .opts input.worth {
      width: 7ch;
      appearance: textfield;
    }
    .worth::-webkit-inner-spin-button {
      appearance: none;
    }
    .face {
      width: 11ch;
      padding-inline: 5px;
    }
  }
  /* (✍'s and No Pass's are the row's last to show: with them a laptop's row spills Tile shows onto a row of its own, and
     the slide shrinks under it.) */
  @media (max-width: 1899px) {
    .opts :global(:is(.wide-words, .typed-words)) {
      display: none;
    }
  }
  /* (A narrow window's second line is the ticks', which are shorter than the boxes: the boxes keep to the first, with the
     Value's own tick beside it.) */
  @media (max-width: 1100px) {
    .opts :global(.check:not(.hide-value)) {
      order: 1;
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
  @media (max-width: 900px) {
    .keys {
      display: none;
    }
  }
</style>
