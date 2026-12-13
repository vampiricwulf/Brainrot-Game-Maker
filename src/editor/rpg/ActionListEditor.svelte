<!--
  Edit a list of actions (an object's buttons, what spending a token does). Each becomes a button the host presses in
  play. They reorder by their ⋮⋮ grip (or ▲▼, Alt+↑/↓), and a whole set copies to another object, token, space or slice.
-->
<script lang="ts">
  import { tick } from 'svelte';
  /**
   * The Who box's "Host picks who" (`who: 'ask'`), in words that say what it does (HOST-UX-SPEC 4.3, whoFor): the
   * selected players, else whose turn it is, else the card asks.
   */
  const ASK_WHO = 'Whoever is selected (else whose turn it is, else it asks)';
  import { app, editedGame, toast } from '../../lib/app.svelte';
  import { goTo } from '../../lib/nav.svelte';
  import { cardSummary } from '../../lib/partner';
  import { clipboard, holdUsedBy } from '../../lib/clipboard.svelte';
  import { addCopied } from '../../lib/roundcopy';
  import { DragOrder, rowKeys } from '../../lib/dragorder.svelte';
  import { step } from '../../lib/history.svelte';
  import { keepNum, shown } from '../tools/numbox';
  import {
    BOARD_KINDS,
    BOARD_MOVES,
    boardKindFits,
    buttonDice,
    copyActions,
    isTalk,
    moveTo,
    newShowTarget,
    pasteFor,
    retargetShow,
    setButtonDice,
    setShowTarget,
    showTarget,
    showTargetHere,
    winTargetFits,
    aimPastedMove,
    aimPastedRefs,
    rewardFits,
    type BoardPlace,
    type ShowHere,
  } from '../../lib/listedit';
  import { coveredItems } from '../../lib/usage';
  import { allWorldsAsOne, classLabel, findIn, screenVisited } from '../../lib/rpg';
  import { objectHidden } from '../../lib/hidden';
  import { clone } from '../../lib/ops';
  import { dropMenu, menuItem, menuOf, showMenu, type MenuEntry } from '../../lib/menustate.svelte';
  import RowTools from '../RowTools.svelte';
  import { isTextField } from '../../lib/undokeys';
  import { announce } from '../../lib/announce';
  import {
    cardPlaceholder,
    newId,
    PLAYER_WHEEL,
    savedCardName,
    setSlideText,
    slideText,
    textSlide,
    type Action,
    type ActionKind,
    type BoardGameRound,
    type CardWho,
    type RollResult,
    type ScoreAction,
    type SlideElement,
    type World,
  } from '../../lib/model';
  import { mediaUrls } from '../../lib/media.svelte';
  import { CUES, type CueKey } from '../../lib/sounds';
  import { playerTokens, statFields } from '../../lib/toolset';
  import { HOST_VIEWER, maskedTokenLabel, tokenHeading, type Viewer } from '../../lib/visibility';
  import { itemCard, typedSteps } from '../../lib/actions';
  import { layerLabel } from '../../lib/layerlabel';
  import MediaPicker from '../slide/MediaPicker.svelte';
  import { mediaDrop, pickOwnFile } from '../../lib/mediadrop';
  import { newQuestionButton } from './questionbutton';
  import ScreenPicker from './ScreenPicker.svelte';
  import ShopSelect from './ShopSelect.svelte';
  import TokenSelect from '../TokenSelect.svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import SlideModal from './SlideModal.svelte';
  import QuestionDialog from '../question/QuestionDialog.svelte';
  import Peek from '../../play/host/Peek.svelte';
  import ActionListEditor from './ActionListEditor.svelte';

  let {
    actions = $bindable(),
    world,
    objects = [],
    board,
    addLabel = '＋ Add button',
    askLabel = ASK_WHO,
    passing = false,
    zone = false,
    reward = false,
    viewer = HOST_VIEWER,
    outcome,
    inPlay = false,
    spaceNames,
    object = false,
    spend = false,
    owner,
    inResult = false,
  }: {
    actions: Action[] | undefined;
    /** For "Go to" (moves need a world). */
    world?: World;
    /** Objects on the same screen, for Reveal / Hide. */
    objects?: SlideElement[];
    /** Board games: for "Send to a space / zone". */
    board?: BoardGameRound;
    /** The add button's words, when two lists are side by side (a space's "when passed" and "when landed on"). */
    addLabel?: string;
    /** What "ask" means here: a token's Spend buttons go to whoever spent it, the host isn't asked. */
    askLabel?: string;
    /** Board games: a space's "when passed" buttons (whoever passes it, not whoever landed there). */
    passing?: boolean;
    /** Board games: an off-board zone's buttons (whoever's in it, not whoever landed there). */
    zone?: boolean;
    /**
     * 🎁 A question's reward (what a right answer also gives): only tokens each player holds their own of, given to
     * whoever got it right (no Who, no take or set).
     */
    reward?: boolean;
    /**
     * Who reads it: the host in the editor; in play (a board space's ⚙ Buttons…) in one window, viewers too, so a 🔒
     * token's name is "🔒 Token 2" in its picker (its value stays the token's id).
     */
    viewer?: Viewer;
    /**
     * A wheel slice's or die face's When it lands list: its 💯 Change the score's card shows when it lands (a new one
     * starts as a card; in any other list a new one starts plain, and its card waits under what ran it once pressed).
     * "+ dice total × N" is a die face's. In a game with
     * a board-game round, ＋ Add button offers ↔ Move ±N spaces, ⏭ Skip next turn and 🔁 Roll again (for whoever the spin
     * was for, else whose turn it is), never 📍 Send to.
     */
    outcome?: 'wheel' | 'dice';
    /** In play (a board space's ⚙ Buttons…): a 👁 Show / 🙈 Hide offers no slide item there (one aimed at already keeps it). */
    inPlay?: boolean;
    /** The board's spaces as the panel names them (✎ Edit board › ⚙ Buttons… in one window: a secret one is “? (secret)”). */
    spaceNames?: Map<string, string>;
    /** An RPG object's buttons: ＋ Add button offers 💬 Talk, which stays one when pasted here (elsewhere it's a plain 🪧 Show a slide). */
    object?: boolean;
    /**
     * A token's "Spending one does…" list: in a game with a board-game round, ＋ Add button offers ↔ Move ±N spaces,
     * ⏭ Skip next turn and 🔁 Roll again (for whoever spent it), as a space's list does; never 📍 Send to.
     */
    spend?: boolean;
    /** The RPG object's name: a shop made in a 🛒 Open a shop row is called after it (“Old Man’s shop”). */
    owner?: string;
    /** A roll's result's own list (HOST-UX-SPEC 3.4): its 🎲 Roll dice offers no ＋ Result… (one level only). */
    inResult?: boolean;
  } = $props();

  /** Which totals a result row is for, as its choice box says. */
  type ResultMode = 'more' | 'exactly' | 'less' | 'to';
  const resultMode = (r: RollResult): ResultMode =>
    r.min !== undefined && r.max !== undefined ? (r.min === r.max ? 'exactly' : 'to') : r.max !== undefined ? 'less' : 'more';
  /** The row's first number typed: what it means is its choice's. */
  function setResultFrom(r: RollResult, m: ResultMode, v: number): void {
    const n = Math.round(v) || 0;
    if (m === 'less') r.max = n;
    else if (m === 'exactly') [r.min, r.max] = [n, n];
    else if (m === 'to') [r.min, r.max] = [n, Math.max(n, r.max ?? n)];
    else r.min = n;
  }
  /** Its choice changed: the number it had stays its first. */
  function setResultMode(r: RollResult, m: ResultMode): void {
    const n = (resultMode(r) === 'less' ? r.max : r.min) ?? r.max ?? 1;
    if (m === 'more') [r.min, r.max] = [n, undefined];
    else if (m === 'less') [r.min, r.max] = [undefined, n];
    else if (m === 'exactly') [r.min, r.max] = [n, n];
    else [r.min, r.max] = [n, Math.max(n + 1, r.max ?? n + 1)];
    if (r.min === undefined) delete r.min;
    if (r.max === undefined) delete r.max;
  }
  /** ＋ Result…: a row after the last, from the total after its end (“1 or more” for the first). */
  function addResult(a: Extract<Action, { do: 'dice' }>): void {
    const prev = a.results?.at(-1);
    const from = prev ? (prev.max ?? prev.min ?? 0) + 1 : 1;
    a.results = [...(a.results ?? []), { id: newId(), min: from, actions: [] }];
  }
  /** The first map with a screen: where a new "Go to a screen" button points (the main map may have none). */
  const firstMap = $derived(world?.maps.find((m) => m.screens.length));

  const game = $derived(editedGame());
  // (A reward goes to a player: the tokens each player holds their own of only.)
  const numbers = $derived(reward ? playerTokens(game) : statFields(game).filter((f) => f.type === 'number'));
  // (What a button needs is a player's token: the game's and opponents' are one count for everyone, so everyone would hold it.)
  const needTokens = $derived(playerTokens(game));
  /** The slide being edited, or a question's ✎ Question… dialog (`thenAnswer`: it opens peeking, its row's 🫣 Peek on). */
  let editing = $state<{ action: Action; which: 'slide' | 'question'; thenAnswer?: boolean } | null>(null);
  /**
   * The host panel in one window (viewers see it): a ❓ question's answer and a 🤫 card's words are "••••" in their
   * fields (still typable), a question's ✎ Question… keeps its answer, notes and right choice "••••" (the Answer tab
   * shut) unless its row's 🫣 Peek was on when it was pressed or its own 🫣 Peek is, and a card's Edit card… stays shut
   * (it would draw the card in full, and its 📱 On their phone). A question's 🫣 Peek shows its answer.
   */
  const masked = $derived(viewer.kind === 'panel');
  /** The buttons whose ▸ Needs a token is open with no token picked yet (one that has one shows it open). */
  const needOpen = new SvelteSet<string>();
  /** The ❓ question whose answer 🫣 Peek shows (one at a time): off once its row loses the keys, or the box closes. */
  let peekAt = $state<string | null>(null);
  /** On a board space (or a zone), the player its buttons are for (or the ones picked on its card). */
  const spacePlayer = $derived(passing ? 'Whoever passes it' : zone ? 'Whoever’s in it' : 'Whoever landed there');
  /**
   * Who a 🤫 card goes to, in this list's words (a token's is whoever spent it, a space's whoever landed there or passes
   * it): the same words its button says in play (actions.ts describeAction).
   */
  const cardWho = $derived<[CardWho, string][]>([
    ['trigger', board ? spacePlayer : askLabel === ASK_WHO ? 'Whoever set it off' : askLabel],
    ['party', board ? 'Whoever’s turn it is' : 'The party here'],
    ['ask', 'A player you pick then'],
    ['others', 'Everyone else'],
  ]);
  let pickingSound = $state<string | null>(null);

  const KINDS: [ActionKind, string][] = [
    ['stat', '💠 Give or take tokens'],
    ['score', '💯 Change the score'],
    ['wheel', '🎡 Spin a wheel'],
    ['dice', '🎲 Roll dice'],
    ['popup', '🪧 Show a slide'],
    ['card', '🤫 Send a card'],
    ['question', '❓ Ask a question'],
    ['sound', '🔊 Play a sound'],
    ['move', '🚪 Go to a screen'],
    ['goto', '📍 Send to a space / zone'],
    ['steps', '↔ Move ±N spaces'],
    ['skip', '⏭ Skip next turn'],
    ['again', '🔁 Roll again'],
    ['reveal', '👁 Show to viewers'],
    ['hide', '🙈 Hide from viewers'],
    ['shop', '🛒 Open a shop'],
    ['timer', '⏱️ Start a countdown'],
    ['note', '📝 Host note'],
  ];
  /** (A button of a game saved before tokens gave or took an item: loading made it a token's, so none is left to show.) */
  const LABEL = { ...Object.fromEntries(KINDS), item: '💠 Give or take tokens' } as Record<ActionKind, string>;
  /** A row's name: its kind's, a 💬 Talk's its own. */
  const nameOf = (a: Action): string => (isTalk(a) ? '💬 Talk' : LABEL[a.do]);
  /**
   * The game's slide items with a cover, by where they are (“Round 2 › Debate #3 (question) › Card 2”). The editor offers
   * them; in play a button aimed at one keeps it (and says which), but none is offered.
   */
  const covered = $derived(coveredItems(game));
  /**
   * Those a button aimed at `t` can have: not one on the answer slide a tile with no answer step keeps, shown nowhere, but
   * for the one it's aimed at already.
   */
  const coveredFor = (t: string | null) => covered.filter((x) => !x.kept || `i:${x.el.id}` === t);
  const itemsFor = (t: string | null) => coveredFor(t).map((x) => x.el.id);
  /**
   * Which board-game buttons this list holds (listedit.ts boardKindFits): a space's all four; a token's Spend, a slice's
   * and a face's the three moves; any other none.
   */
  const boardPlace = $derived<BoardPlace>(board ? 'space' : spend || outcome ? 'moves' : 'none');
  /** A board move in a list that isn't a space's (a token's Spend, a slice's): its Who reads as the runner has it there. */
  const offBoardMove = (a: Action): boolean => !board && BOARD_MOVES.includes(a.do);
  /**
   * The map screens a 👁 Show / 🙈 Hide can aim at (their place on the viewers' map): this list's world's, else every
   * world's (a board space's, a token's), named as the editor names them (a world's map before it when there are more).
   */
  const mapScreens = $derived.by(() => {
    const w = world ?? allWorldsAsOne(game);
    return (w?.maps ?? []).flatMap((m) =>
      m.screens.map((sc) => ({ value: `c:${m.id}/${sc.id}`, name: (w?.maps.length ?? 0) > 1 ? `${m.name} · ${sc.name}` : sc.name })),
    );
  });
  /**
   * What a 👁 Show / 🙈 Hide can aim at here: this screen's objects, this board's spaces (and, a Show's, the next hidden
   * thing), the map screens, and 🏆 How to win (a space's or zone's list; a token's, a slice's or a face's once the game
   * has a board-game round: MERGES-3-SPEC §W.5).
   */
  const showHere = $derived<ShowHere>({
    objects: objects.map((o) => o.id),
    spaces: board?.spaces.map((sp) => sp.id) ?? [],
    items: covered.map((x) => x.el.id),
    screens: mapScreens.map((x) => x.value.slice(2)),
    win: winTargetFits(boardPlace, game),
  });
  /**
   * What a new Show / Hide aims at here (null: nothing). Masked (one window, in play), never a map screen, as the Screens
   * group is hidden there; How to win is said by name, so it stays.
   */
  const newTarget = (k: 'reveal' | 'hide'): string | null => newShowTarget(k, { ...showHere, items: itemsFor(null), ...(masked ? { screens: [] } : {}) });
  /**
   * Whether a kind can be added (or pasted) here: a Hide needs something to aim at (a map screen too, unless the list is
   * masked, which hides the Screens group), a Show always has the next hidden thing. A board move is offered (`adding`)
   * only in a game with a board-game round; a paste keeps it by the list alone (boardKindFits).
   */
  const kindHere = (k: ActionKind, adding = true): boolean =>
    BOARD_KINDS.includes(k)
      ? boardKindFits(k, boardPlace, game, adding)
      : k === 'move'
        ? !board
        : k === 'reveal' || k === 'hide'
          ? newTarget(k) !== null
          : true;

  /** What ＋ Add button adds: a kind, or (an RPG object's) a 💬 Talk. */
  type AddKind = ActionKind | 'talk';
  function make(kind: AddKind): Action | null {
    const id = newId();
    switch (kind) {
      case 'stat':
        // Tokens only (a stat isn't counted). Give 1 (a reward: to whoever got it right).
        return reward
          ? { id, do: 'stat', field: numbers[0]?.id ?? '', op: 'add', amount: 1 }
          : { id, do: 'stat', field: numbers[0]?.id ?? '', op: 'add', amount: 1, who: 'ask' };
      case 'item':
        return null;
      case 'score':
        // (A slice's or face's starts as a card the host confirms, the safe default, as the old Affects score was.)
        return outcome ? { id, do: 'score', amount: 100, card: true } : { id, do: 'score', amount: 100, who: 'ask' };
      case 'wheel':
        return { id, do: 'wheel', wheel: game.wheels[0]?.id ?? PLAYER_WHEEL };
      case 'dice': {
        // (Linked to saved dice named "d20", if there are some, as typing it would: a load then has nothing to link.)
        const a: Extract<Action, { do: 'dice' }> = { id, do: 'dice', dice: '' };
        setButtonDice(game, a, 'd20');
        return a;
      }
      case 'popup':
        return { id, do: 'popup', slide: textSlide('') };
      case 'talk':
        return object ? { id, do: 'popup', slide: textSlide(''), talk: true } : null;
      case 'card':
        return { id, do: 'card', slide: textSlide(''), to: 'trigger' };
      case 'question':
        return newQuestionButton(game, id);
      case 'sound':
        return { id, do: 'sound', media: '' };
      case 'move': {
        const m = firstMap;
        return m?.screens[0] ? { id, do: 'move', to: { map: m.id, screen: m.screens[0].id }, who: 'party' } : null;
      }
      case 'reveal':
      case 'hide': {
        const a: Action = { id, do: kind };
        setShowTarget(a, newTarget(kind) ?? '');
        return a;
      }
      case 'shop':
        return { id, do: 'shop', shop: game.shops?.[0]?.id ?? '' };
      case 'timer':
        return { id, do: 'timer', seconds: 30 };
      case 'note':
        return { id, do: 'note', text: '' };
      case 'goto':
        return board ? { id, do: 'goto', space: board.spaces[0]?.id, who: 'ask' } : null;
      // (A space's: whoever landed or whose turn it is; a slice's or a face's: whoever the spin was for, else whose turn it
      // is; a token's: whoever spent it.)
      case 'steps':
        return boardPlace !== 'none' ? { id, do: 'steps', steps: -3, who: spend ? 'ask' : 'party' } : null;
      case 'skip':
        return boardPlace !== 'none' ? { id, do: 'skip', turns: 1, who: spend ? 'ask' : 'party' } : null;
      case 'again':
        return boardPlace !== 'none' ? { id, do: 'again', who: spend ? 'ask' : 'party' } : null;
    }
  }

  /** What a token button does, as its first select says it: give or take (add, by its sign), or set to. */
  type Verb = 'give' | 'take' | 'set';
  type StatAction = Extract<Action, { do: 'stat' }>;
  const verbOf = (a: StatAction): Verb => (a.op === 'set' ? 'set' : a.amount < 0 ? 'take' : 'give');
  /** Another verb keeps the number in the box (Take 3 is add −3; Set to keeps it as it is, 0 too). */
  function setVerb(a: StatAction, v: Verb): void {
    const n = Math.abs(a.amount);
    if (v === 'set') {
      a.op = 'set';
      a.amount = n;
    } else {
      a.op = 'add';
      a.amount = (v === 'take' ? -1 : 1) * (n || 1);
    }
  }
  /** The number typed: Set to as it is; Give and Take never 0, with the button's sign. */
  function setAmount(a: StatAction, n: number): void {
    if (a.op === 'set') a.amount = n;
    else if (n !== 0) a.amount = (verbOf(a) === 'take' ? -1 : 1) * Math.abs(n);
  }

  type ScoreRow = Extract<Action, { do: 'score' }>;
  /** What a 💯 Change the score can do, as its kind select says it (in every list: MERGES-3-SPEC §S.2). */
  const SCORE_KINDS: [ScoreAction['kind'], string][] = [
    ['addPoints', '+/− points'],
    ['addRollTimes', '+ dice total × N'],
    ['multiplyScore', 'Multiply score'],
    ['setScore', 'Set score (0 = bankrupt)'],
    ['steal', 'Steal points from someone'],
    ['swapScores', 'Swap scores with someone'],
  ];
  /** Each kind's start when switched to (as the old Affects score's). */
  const SCORE_DEFAULTS: Record<Exclude<ScoreAction['kind'], 'addPoints'>, NonNullable<ScoreRow['effect']>> = {
    addRollTimes: { kind: 'addRollTimes', multiplier: 100 },
    multiplyScore: { kind: 'multiplyScore', factor: 2 },
    setScore: { kind: 'setScore', amount: 0 },
    steal: { kind: 'steal', amount: 300 },
    swapScores: { kind: 'swapScores' },
  };
  /** The kinds a row offers: "+ dice total × N" on a die face's (and on a row already saved with it, with its warning). */
  const scoreKinds = (a: ScoreRow) => SCORE_KINDS.filter(([k]) => k !== 'addRollTimes' || outcome === 'dice' || a.effect?.kind === 'addRollTimes');
  /**
   * Another kind: plain points start at +500 and keep the card tick; anything else is always a card, for whoever the
   * spin was for, or (off a slice or a face) whoever set it off (no Who), its points 0 (an older app reads a harmless
   * "+$0").
   */
  function setScoreKind(a: ScoreRow, kind: ScoreAction['kind']): void {
    if (kind === 'addPoints') {
      delete a.effect;
      a.amount = 500;
    } else {
      a.effect = { ...SCORE_DEFAULTS[kind] };
      a.amount = 0;
      a.card = true;
      delete a.who;
    }
  }
  /** Host confirms as a card, on or off (plain points only): a card is for whoever it was for, so it has no Who. */
  function setCard(a: ScoreRow, on: boolean): void {
    if (on) {
      a.card = true;
      delete a.who;
    } else {
      delete a.card;
      a.who = 'ask';
    }
  }

  let listEl = $state<HTMLElement>();

  /** A new button: the focus goes to its first setting (the stat, the points, the note…; a 🤫 card's words). */
  function add(kind: AddKind): void {
    const a = make(kind);
    if (!a) return;
    actions = [...(actions ?? []), a];
    // (A Score off a slice or a face: its points, though its kind menu comes first. MERGES-3-SPEC §S.2.)
    const first =
      a.do === 'card' ? '[aria-label="Card words"]' : a.do === 'score' && !outcome ? '[aria-label="Points"]' : ':is(input, select, textarea, button)';
    void tick().then(() => listEl?.querySelector<HTMLElement>(`[data-action="${a.id}"] .fields ${first}`)?.focus());
  }

  type CardRow = Extract<Action, { do: 'card' }>;
  /**
   * A 🤫 Send a card button's card: one of the 🤫 Cards (`id`), by reference (no copy of it in the button: its slide is an
   * empty placeholder), or its own (''), a new empty one. Pointing it at a card the first time sets its Lasts to "as the
   * card says"; its own card has no "until the round ends" to say (that's how it lasts anyway).
   */
  function pointCard(a: CardRow, id: string): void {
    const cards = game.cards ?? [];
    const i = cards.findIndex((c) => c.id === id);
    if ((id && i < 0) || id === (a.saved ?? '')) return;
    const change = () => {
      if (id) {
        if (!a.saved) delete a.until;
        a.saved = id;
        a.slide = cardPlaceholder();
      } else {
        delete a.saved;
        a.slide = textSlide('');
        if (a.until === 'round') delete a.until;
      }
    };
    // (Live in play, the game being edited isn't the editor's: no step of its history.)
    if (app.editGame) change();
    else step(id ? `Pointed a button at card “${savedCardName(cards[i], i)}”` : 'Gave a button its own card', change);
  }

  // Deleting is done at once: the note at the bottom offers Undo.
  function remove(a: Action): void {
    step(
      `Deleted button “${nameOf(a)}”`,
      () => {
        actions = (actions ?? []).filter((x) => x.id !== a.id);
        if (!actions.length) actions = undefined;
      },
      { notify: true },
    );
  }

  /** A copy right under it (its own pop-up slides). */
  function duplicate(a: Action): void {
    const list = [...(actions ?? [])];
    const [copy] = copyActions([a]);
    list.splice(list.findIndex((x) => x.id === a.id) + 1, 0, copy);
    step(`Duplicated button “${nameOf(a)}”`, () => (actions = list));
  }

  /** A button's menu: its ⋯, a right-click on it (not in its text fields, which keep the browser's own), Shift+F10 in it. */
  function rowItems(a: Action, i: number): MenuEntry[] {
    const n = actions?.length ?? 0;
    const k = clipboard.actions.length;
    return menuOf({
      heading: nameOf(a),
      duplicate: menuItem.duplicate(() => duplicate(a)),
      move: [menuItem.up(() => move(i, i - 1), { disabled: i === 0 }), menuItem.down(() => move(i, i + 1), { disabled: i === n - 1 })],
      // (The whole set, to paste on another object, token, space or slice.)
      extras: [
        { label: '📋 Copy buttons', onclick: copyAll },
        { label: k ? `📋 Paste ${k} button${k === 1 ? '' : 's'}` : '📋 Paste buttons', onclick: paste, disabled: !k },
      ],
      delete: menuItem.delete('button', () => remove(a), { keys: false }),
    });
  }
  function rowMenu(e: MouseEvent, a: Action, i: number): void {
    if (!isTextField(e.target)) showMenu(e, rowItems(a, i));
  }

  /** The whole set to the in-app clipboard, with the files it plays or shows (so it pastes into another game too). */
  function copyAll(): void {
    const list = actions ?? [];
    if (!list.length) return;
    clipboard.actions = clone(list);
    holdUsedBy(game, clipboard.actions);
    toast(`Copied ${list.length} button${list.length === 1 ? '' : 's'}: paste ${list.length === 1 ? 'it' : 'them'} on any object, token, space or slice`);
  }

  /** The copied set, after these ones (the ones that can't work here are left out). */
  function paste(): void {
    // (The same kinds ＋ Add button offers here; a board move also in a game with no board-game round yet.)
    // (A Show / Hide aimed at something here fits as it is.)
    // (🎁 A reward gives only a token each player holds: one of the game's or an opponent's is left out.)
    const fits = (a: Action) =>
      reward
        ? rewardFits(a, game, clipboard.statFields)
        : a.do === 'move'
          ? !board && !!firstMap
          : kindHere(a.do, false) || ((a.do === 'reveal' || a.do === 'hide') && showTargetHere(showTarget(a), a.do, showHere));
    // (A Score keeps its kind and its card in every list; only "+ dice total × N" off a die face is left out.)
    const copies = pasteFor(copyActions(clipboard.actions.filter(fits)), outcome, object);
    const left = clipboard.actions.length - copies.length;
    if (!copies.length) return void toast('Those buttons can’t work here');
    for (const a of copies) {
      // (🎁 A reward: at least 1, to whoever is judged right.)
      if (reward && a.do === 'stat') {
        a.amount = Math.max(1, Math.round(Number(a.amount)) || 1);
        delete a.who;
      }
      // Spaces and objects of somewhere else: pick them again here.
      if (a.do === 'goto' && !board?.spaces.some((s) => s.id === a.space) && !board?.zones.some((z) => z.id === a.zone)) a.space = a.zone = undefined;
      if (a.do === 'reveal' || a.do === 'hide') retargetShow(a, { ...showHere, items: itemsFor(showTarget(a)) });
      if (a.do === 'move') aimPastedMove(a, world);
    }
    let said = '';
    step(`Pasted ${copies.length} button${copies.length === 1 ? '' : 's'}`, () => {
      // The tokens, shops, wheels and 🤫 Cards they use come along: this game's own where it has the same one (by id,
      // or by name and content), else what was copied (MERGES-3-SPEC §X.2). Any still not here is picked again here.
      const settled = addCopied(game, copies, clipboard, { live: !!app.editGame });
      const tokens = reward ? playerTokens(game) : statFields(game).filter((f) => f.type === 'number');
      // (A 🎲 Roll dice button whose dice were deleted keeps its link, so it's still flagged: "Those dice no longer exist".)
      for (const a of settled.pasted) aimPastedRefs(a, game, tokens);
      said = settled.said;
      actions = [...(actions ?? []), ...settled.pasted];
    });
    // (One toast at a time: what came along first, then what was left out.)
    const out = left ? `${left} of them can’t work here, so ${left === 1 ? 'it was' : 'they were'} left out` : '';
    if (said || out) toast([said, out].filter(Boolean).join('. '));
  }

  /** The kinds of button, under ＋ Add button (a second click, Esc or a click elsewhere closes it). */
  function openMenu(e: MouseEvent): void {
    // (🎁 A reward has one kind, giving tokens: ＋ Tokens adds it at once.)
    if (reward) return add('stat');
    dropMenu(
      e,
      // Board spaces send players to a space (there are no screens); 🙈 Hide needs an object or a space here to aim at.
      // (An RPG object's list has 💬 Talk too, after 🪧 Show a slide.)
      KINDS.filter(([k]) => kindHere(k))
        .flatMap(([k, l]): [AddKind, string][] =>
          k === 'popup' && object
            ? [
                [k, l],
                ['talk', '💬 Talk'],
              ]
            : [[k, l]],
        )
        .map(([k, l]) => ({
          label: l,
          onclick: () => add(k),
          disabled: k === 'move' && !firstMap,
          hint: k === 'move' && !firstMap ? (world ? 'Add a screen to a map first' : 'Add an RPG round (a world of screens) first') : undefined,
        })),
    );
  }

  /** Move the button at `i` to `j` (its menu's ▲▼, Alt+↑/↓ or a drag: one step). */
  function move(i: number, j: number): void {
    const list = [...(actions ?? [])];
    const a = list[i];
    if (!a || !moveTo(list, i, j)) return;
    step(`Moved button “${nameOf(a)}” ${j < i ? 'up' : 'down'}`, () => (actions = list));
    announce(`Button “${nameOf(a)}” moved to ${j + 1} of ${list.length}`);
  }

  const rows = new DragOrder();
</script>

<!--
  An action without a who is for `fallback` (the party, for a move): showing it doesn't fill that in. On a board space,
  "ask" is the player the button is for: the host isn't asked. `move`: a board move off a space, where "party" is whoever
  the spin was for, else whose turn it is (a slice's, a face's); on a token's Spend "ask" and "party" are both whoever
  spent it (the runner's `chosen`), so "party" shows only on a row that has it.
-->
{#snippet who(a: { who?: string }, fallback = 'ask', move = false)}
  <select bind:value={() => a.who ?? fallback, (v) => (a.who = v)} aria-label="Who">
    <option value="ask">{board ? spacePlayer : askLabel}</option>
    {#if !(move && spend) || (a.who ?? fallback) === 'party'}
      <option value="party">{board ? 'Whoever’s turn it is' : move ? (spend ? askLabel : 'Who it was for, else whose turn it is') : 'The party here'}</option>
    {/if}
    <option value="selected">Selected players</option>
    <option value="picker" title="On a board, the ★ picker; in a board game, whose turn it is">Whoever’s up (★ picker, 🎲 turn)</option>
    <option value="all">Everyone</option>
  </select>
{/snippet}

<div class="actions" role="list" aria-label="Buttons" bind:this={listEl}>
  {#each actions ?? [] as a, i (a.id)}
    {@const line = rows.lineAt(a.id)}
    <div
      class="act drag-row"
      data-action={a.id}
      class:drop-before={line === 'before'}
      class:drop-after={line === 'after'}
      class:dragging={rows.dragging === a.id}
      role="listitem"
      onfocusout={(e) => {
        // (🫣 Peek on its answer goes off once the keys leave this row.)
        if (peekAt === a.id && !e.currentTarget.contains(e.relatedTarget as Node | null)) peekAt = null;
      }}
      ondragover={(e) => rows.over(e, a.id)}
      ondrop={(e) => {
        const m = rows.drop(
          e,
          (actions ?? []).map((x) => x.id),
        );
        if (m) move(m.from, m.to);
      }}
      oncontextmenu={(e) => rowMenu(e, a, i)}
      use:rowKeys={{ move: (d) => move(i, i + d), duplicate: () => duplicate(a), menu: () => rowItems(a, i) }}
    >
      <div class="head">
        <span
          class="drag-grip"
          draggable="true"
          ondragstart={(e) => {
            e.stopPropagation();
            rows.start(e, a.id, (e.currentTarget as HTMLElement).closest('.act'));
          }}
          ondragend={() => rows.end()}
          aria-hidden="true"
          title="Drag to reorder (or Alt+↑/↓)">⋮⋮</span
        >
        <b class="small">{nameOf(a)}</b>
        <span class="spacer"></span>
        <RowTools menu={() => rowItems(a, i)} name={nameOf(a)} remove={() => remove(a)} deleteLabel="Delete button {i + 1}: {nameOf(a)}" size="tiny" />
      </div>
      <div class="fields">
        {#if a.do === 'stat'}
          <!-- [Give | Take | Set to] [3] [🎟 Tickets] [to whoever]: saved as add +3, add −3 or set 3 (actions.ts). -->
          {#if !reward}
            <select value={verbOf(a)} onchange={(e) => setVerb(a, e.currentTarget.value as Verb)} aria-label="Give, take or set">
              <option value="give">Give</option>
              <option value="take">Take</option>
              <option value="set">Set to</option>
            </select>
          {/if}
          <!-- (Emptied, a number box keeps its number: "HP = null" would set HP to 0. Give and Take never 0.) -->
          <input
            type="number"
            min={a.op === 'set' ? undefined : 1}
            bind:value={() => (a.op === 'set' ? a.amount : Math.abs(a.amount)), (v) => keepNum(v, (n) => setAmount(a, n))}
            onchange={(e) => shown(e, a.op === 'set' ? a.amount : Math.abs(a.amount))}
            aria-label="Amount"
            class="n"
          />
          <!-- (＋ New token… last: made in place and picked. Not in one window, where the box would be typed on stream.) -->
          <TokenSelect
            value={a.field}
            tokens={numbers}
            onpick={(id) => (a.field = id)}
            labelOf={(f) => maskedTokenLabel(game, f, viewer, tokenHeading(f))}
            canMake={!masked}
            edit={!masked && !app.editGame}
          >
            {#snippet head()}
              {#if !numbers.some((f) => f.id === a.field)}
                <option value={a.field}>{a.field && !game.statFields?.some((f) => f.id === a.field) ? '⚠ Deleted token — pick another' : '— choose —'}</option>
              {/if}
            {/snippet}
          </TokenSelect>
          {#if !reward}{@render who(a)}{/if}
        {:else if a.do === 'score'}
          <!-- [kind ▾] [number] [☐ Host confirms as a card] [Who ▾], in every list (MERGES-3-SPEC §S.2): a card is for
               whoever it was for (changed on the card). On a slice or a face it shows when it lands; anywhere else the
               button puts it up, under what ran it. -->
          {@const e = a.effect}
          <select
            value={e?.kind ?? 'addPoints'}
            onchange={(ev) => setScoreKind(a, ev.currentTarget.value as ScoreAction['kind'])}
            aria-label="What it does to the score"
          >
            {#each scoreKinds(a) as [k, l] (k)}<option value={k}>{l}</option>{/each}
          </select>
          {#if !e}
            <input
              type="number"
              bind:value={() => a.amount, (v) => keepNum(v, (n) => (a.amount = n))}
              onchange={(ev) => shown(ev, a.amount)}
              aria-label="Points"
              class="n"
            />
          {:else if e.kind === 'setScore'}
            <input
              type="number"
              bind:value={() => e.amount, (v) => keepNum(v, (n) => (e.amount = n))}
              onchange={(ev) => shown(ev, e.amount)}
              aria-label="Points"
              class="n"
            />
          {:else if e.kind === 'addRollTimes'}
            <span class="small">×</span>
            <input
              type="number"
              bind:value={() => e.multiplier, (v) => keepNum(v, (n) => (e.multiplier = n))}
              onchange={(ev) => shown(ev, e.multiplier)}
              aria-label="Times the roll"
              class="n"
            />
          {:else if e.kind === 'multiplyScore'}
            <span class="small">×</span>
            <input
              type="number"
              step="0.5"
              bind:value={() => e.factor, (v) => keepNum(v, (n) => (e.factor = n))}
              onchange={(ev) => shown(ev, e.factor)}
              aria-label="Times the score"
              class="n"
            />
          {:else if e.kind === 'steal'}
            <input
              type="number"
              min="0"
              value={e.amount === 'all' ? '' : e.amount}
              disabled={e.amount === 'all'}
              oninput={(ev) => keepNum(ev.currentTarget.valueAsNumber, (n) => (e.amount = Math.abs(n)))}
              onchange={(ev) => e.amount !== 'all' && shown(ev, e.amount)}
              aria-label="Points to steal"
              class="n"
            />
            <label class="small"
              ><input type="checkbox" checked={e.amount === 'all'} onchange={(ev) => (e.amount = ev.currentTarget.checked ? 'all' : 300)} /> all</label
            >
          {/if}
          <label
            class="small"
            title={e ? 'Steal, swap, multiply, set and dice total always use the card: it shows who and the change before it’s given' : undefined}
            ><input type="checkbox" checked={!!e || !!a.card} disabled={!!e} onchange={(ev) => setCard(a, ev.currentTarget.checked)} /> Host confirms as a card</label
          >
          {#if e || a.card}
            {#if outcome}
              <span class="small muted">For whoever the {outcome === 'dice' ? 'roll' : 'spin'} was for (change it on the card)</span>
              <span class="small muted" data-score-hint>The card shows when it lands.</span>
            {:else}
              <span class="small muted">For whoever set it off: change it on the card</span>
              <span class="small muted" data-score-hint>Press the button, then confirm on the card.</span>
            {/if}
          {:else}
            {@render who(a)}
          {/if}
          {#if e?.kind === 'addRollTimes' && outcome === 'wheel'}
            <span class="warn small" role="status">A wheel has no dice roll: this never gives points. Pick another effect.</span>
          {:else if e?.kind === 'addRollTimes' && !outcome}
            <span class="warn small" role="status">Only a die face can do that: there’s no roll to count here. Pick another effect.</span>
          {/if}
        {:else if a.do === 'wheel'}
          {#each [a.wheel, ...(a.also ?? [])] as id, wi (wi)}
            {#if wi > 0}<span class="small muted">+</span>{/if}
            <select
              value={id}
              aria-label={wi ? `Wheel ${wi + 1}` : 'Wheel'}
              onchange={(e) => {
                const v = e.currentTarget.value;
                if (wi === 0) a.wheel = v;
                else if (a.also) a.also[wi - 1] = v;
              }}
            >
              {#if id !== PLAYER_WHEEL && !game.wheels.some((w) => w.id === id)}<option value={id}>⚠ Deleted wheel — pick another</option>{/if}
              <option value={PLAYER_WHEEL}>🎯 Pick a player</option>
              {#each game.wheels as w (w.id)}<option value={w.id}>{w.name}</option>{/each}
            </select>
            {#if wi > 0}<button
                class="ghost tiny danger"
                onclick={() => (a.also = a.also?.filter((_, j) => j !== wi - 1))}
                aria-label="Remove wheel {wi + 1}"
                title="Remove this wheel from the button (Undo brings it back)">🗑</button
              >{/if}
          {/each}
          <button class="small" onclick={() => (a.also = [...(a.also ?? []), game.wheels[0]?.id ?? PLAYER_WHEEL])} title="Spin several wheels at once"
            >＋ Add wheel</button
          >
        {:else if a.do === 'dice'}
          <!-- Standard dice typed in, or saved dice's name: linked by id, so renaming them keeps the button (and the box
               shows their name now). -->
          <input
            value={buttonDice(game, a)?.name ?? a.dice}
            oninput={(e) => setButtonDice(game, a, e.currentTarget.value)}
            aria-label="Dice"
            placeholder="d20, 2d6…"
            list="dice-presets"
            title="Standard dice (d20, 2d6…), or the name of dice saved in 🎡 Wheels, dice & deals"
          />
          <datalist id="dice-presets"
            >{#each game.dice as d (d.id)}<option value={d.name}></option>{/each}</datalist
          >
          {#if a.diceId && !buttonDice(game, a)}<span class="warn small" role="status">⚠ These dice were deleted: pick others</span>{/if}
          {#if !inResult && !buttonDice(game, a)}
            <!-- Its results (HOST-UX-SPEC 3.4), for dice as typed: [5] [or more ▾] [words] ✕, then the row's own buttons
                 (one level down: no results there). Read top to bottom; the first that fits wins. -->
            <div class="results" data-roll-results>
              {#each a.results ?? [] as r, ri (r.id)}
                {@const m = resultMode(r)}
                <div class="result" data-result={ri}>
                  <div class="fields">
                    <input
                      type="number"
                      class="n"
                      value={m === 'less' ? r.max : r.min}
                      onchange={(e) => setResultFrom(r, m, +e.currentTarget.value)}
                      aria-label="Result {ri + 1}: total"
                    />
                    <select value={m} onchange={(e) => setResultMode(r, e.currentTarget.value as ResultMode)} aria-label="Result {ri + 1}: which totals">
                      <option value="more">or more</option>
                      <option value="exactly">exactly</option>
                      <option value="less">or less</option>
                      <option value="to">to</option>
                    </select>
                    {#if m === 'to'}
                      <input
                        type="number"
                        class="n"
                        value={r.max}
                        onchange={(e) => (r.max = Math.max(r.min ?? -Infinity, Math.round(+e.currentTarget.value) || 0))}
                        aria-label="Result {ri + 1}: up to"
                      />
                    {/if}
                    <input
                      value={r.label ?? ''}
                      oninput={(e) => {
                        const v = e.currentTarget.value;
                        if (v.trim()) r.label = v;
                        else delete r.label;
                      }}
                      placeholder="words (optional)"
                      aria-label="Result {ri + 1}: words"
                    />
                    <button
                      class="ghost tiny danger"
                      title="Remove this result"
                      aria-label="Remove result {ri + 1}"
                      onclick={() => {
                        a.results = a.results?.filter((x) => x.id !== r.id);
                        if (!a.results?.length) delete a.results;
                      }}>✕</button
                    >
                  </div>
                  <ActionListEditor
                    bind:actions={r.actions}
                    {world}
                    {objects}
                    {board}
                    {askLabel}
                    {passing}
                    {zone}
                    {viewer}
                    {inPlay}
                    {spaceNames}
                    object={false}
                    {spend}
                    {owner}
                    inResult
                  />
                </div>
              {/each}
              <button class="small" data-add-result onclick={() => addResult(a)} title="What a total does: the first row that fits it wins">＋ Result…</button>
            </div>
          {/if}
        {:else if a.do === 'popup'}
          <input
            value={slideText(a.slide)}
            oninput={(e) => setSlideText(a.slide, e.currentTarget.value)}
            placeholder="Text on the slide"
            aria-label="Slide text"
          />
          <button class="small" onclick={() => (editing = { action: a, which: 'slide' })}>Edit slide…</button>
        {:else if a.do === 'card'}
          <!-- (Only offered when it runs: the host checks who gets it and presses 📤 Send. Mid-show in one window, ⚙ Buttons…
            is on stream: its words are masked and Edit card… stays shut, and the 🤫 Cards are named, never counted.)
            [Which card ▾] first: its own card (the words box, Edit card…) or one of the 🤫 Cards, by reference (its summary
            and ✎ Open in 🤫 Cards). Its own card's Edit card… has 📱 On their phone, as the 🤫 Cards do. -->
          {@const cards = game.cards ?? []}
          {@const ci = a.saved ? cards.findIndex((c) => c.id === a.saved) : -1}
          <select
            value={a.saved ?? ''}
            onchange={(e) => {
              pointCard(a, e.currentTarget.value);
              e.currentTarget.value = a.saved ?? '';
            }}
            aria-label="Which card"
            title={cards.length || a.saved
              ? 'Its own card, or one of the 🤫 Cards: written once, it’s marked · out when sent, with ↻ Send again after you change it'
              : 'Its own card: make cards in the 🤫 Cards tab to hand one of them out instead'}
          >
            <option value="">Its own card</option>
            {#if a.saved && ci < 0}<option value={a.saved}>⚠ Deleted card — pick another</option>{/if}
            {#each cards as c, i (c.id)}<option value={c.id}>Hand out: {savedCardName(c, i)}</option>{/each}
          </select>
          {#if a.saved}
            {#if ci >= 0 && !masked}<span class="small muted" data-card-summary>{cardSummary(game, cards[ci]) || 'Nothing on it yet'}</span>{/if}
            {#if ci >= 0 && app.screen === 'editor' && !app.editGame}
              <button
                class="small"
                onclick={() => void goTo({ tab: 'cards', card: a.saved })}
                title="Edit the card itself (every button handing it out changes too)">✎ Open in 🤫 Cards</button
              >
            {/if}
          {:else}
            <input
              value={slideText(a.slide)}
              oninput={(e) => setSlideText(a.slide, e.currentTarget.value)}
              placeholder="What’s on the card (only who gets it sees it)"
              aria-label="Card words"
              title={masked ? 'Viewers see this window, so the card stays hidden here: you can still type it' : undefined}
              style:-webkit-text-security={masked ? 'disc' : undefined}
            />
            <button
              class="small"
              disabled={masked}
              onclick={() => {
                if (!masked) editing = { action: a, which: 'slide' };
              }}
              title={masked
                ? 'Viewers see this window: edit the card’s pictures in the editor or with an audience window'
                : 'Pictures, videos, sounds, links: on their phones under the words'}>Edit card…</button
            >
          {/if}
          <select bind:value={() => a.to ?? 'trigger', (v) => (a.to = v)} aria-label="Who gets it" title="Who it starts with: you can change it before 📤 Send">
            {#each cardWho as [v, label] (v)}<option value={v}>{label}</option>{/each}
          </select>
          {#if a.saved}
            <!-- (Left at "as the card says", the 🤫 Card's own Lasts when the button runs: MERGES-2-SPEC §K.2.) -->
            <select
              bind:value={() => a.until ?? '', (v) => (v === 'host' || v === 'round' ? (a.until = v) : delete a.until)}
              aria-label="How long it lasts"
              title="You can still change it before 📤 Send"
            >
              <option value="">as the card says ({cards[ci]?.until === 'host' ? 'until you take it back' : 'until the round ends'})</option>
              <option value="round">until the round ends</option>
              <option value="host">until you take it back</option>
            </select>
          {:else}
            <select bind:value={() => a.until ?? 'round', (v) => (a.until = v === 'host' ? 'host' : undefined)} aria-label="How long it lasts">
              <option value="round">until the round ends</option>
              <option value="host">until you take it back</option>
            </select>
          {/if}
        {:else if a.do === 'question'}
          <input value={slideText(a.question)} oninput={(e) => setSlideText(a.question, e.currentTarget.value)} placeholder="Question" aria-label="Question" />
          <input
            value={slideText(a.answer)}
            oninput={(e) => setSlideText(a.answer, e.currentTarget.value)}
            placeholder="Answer"
            aria-label="Answer"
            title={masked && peekAt !== a.id ? 'Viewers see this window, so the answer stays hidden here: you can still type it (🫣 Peek shows it)' : undefined}
            style:-webkit-text-security={masked && peekAt !== a.id ? 'disc' : undefined}
          />
          {#if masked}
            <Peek
              mode="toggle"
              bind:on={() => peekAt === a.id, (v) => (peekAt = v ? a.id : null)}
              title={peekAt === a.id ? 'Hide the answer again' : 'Shows the answer here, while this row has the keys (viewers see it too)'}
            />
          {/if}
          <label class="small"
            >Worth<input
              type="number"
              bind:value={() => a.value, (v) => keepNum(v, (n) => (a.value = n))}
              onchange={(e) => shown(e, a.value)}
              class="n"
            /></label
          >
          <label class="small" title="Whose phone gets the answer box with ✍ Everyone answers (anyone can still be marked ✔ / ✘)"
            >Who answers<select value={a.answers ?? 'all'} onchange={(e) => (e.currentTarget.value === 'trigger' ? (a.answers = 'trigger') : delete a.answers)}>
              <option value="all">Everyone</option>
              <option value="trigger">Whoever set it off</option>
            </select></label
          >
          <!-- Every part of it (its slides, notes, countdown, ✍ and choices) in one dialog. (Whether it opens peeking is
               read now: the dialog taking the keys turns the row's Peek off.) -->
          <button
            class="small"
            title="Its slides, host notes, countdown and who answers"
            onclick={() => (editing = { action: a, which: 'question', thenAnswer: !masked || peekAt === a.id })}>✎ Question…</button
          >
        {:else if a.do === 'sound'}
          <!-- A file of the game's, or one of 🔊 Sounds' cues (its file there, else the built-in sound, at its volume). -->
          <select
            aria-label="Sound"
            title="A sound file, or one of the game's sounds as 🔊 Sounds has it"
            value={a.cue ?? ''}
            onchange={(e) => {
              const v = e.currentTarget.value as CueKey | '';
              if (v) {
                a.cue = v;
                a.media = '';
              } else delete a.cue;
            }}
          >
            <option value="">A sound file</option>
            <optgroup label="The game’s sounds (🔊 Sounds)">
              {#each CUES as [key, name] (key)}<option value={key}>{name}</option>{/each}
            </optgroup>
          </select>
          {#if !a.cue}
            <!-- (Masked: its file is never named, and a file comes from this computer, never the picker, which lists the game's
                 sounds by name.) -->
            <div class="pop">
              <button
                class="small"
                onclick={() => (masked ? void pickOwnFile({ kind: 'audio', onpick: (id) => (a.media = id) }) : (pickingSound = a.id))}
                use:mediaDrop={{ kind: 'audio', onpick: (id) => (a.media = id), quiet: masked }}
                title={masked ? 'A sound file from this computer (viewers see this window, so the game’s files aren’t listed)' : undefined}
              >
                {a.media ? `🔊 ${masked ? 'A sound file' : (game.media.find((m) => m.id === a.media)?.name ?? 'sound')}` : 'Choose sound…'}
              </button>
              {#if pickingSound === a.id && !masked}
                <MediaPicker kind="audio" onpick={(id) => ((a.media = id), (pickingSound = null))} onclose={() => (pickingSound = null)} />
              {/if}
            </div>
            {#if a.media && !mediaUrls[a.media]}<span class="warn small">missing</span>{/if}
          {/if}
        {:else if a.do === 'move'}
          {#if world}
            <!-- (Another screen has other objects to arrive at: picking one clears it.) -->
            {@const there = findIn(world, a.to)}
            <!-- (Masked: a screen nobody has stood on, and a map viewers aren't shown, unnamed, as the panel says them.) -->
            <ScreenPicker {world} value={a.to} onchange={(r) => r && ((a.to = r), (a.arrive = undefined))} hide={masked} />
            {#if there}
              <!-- (Masked: an object hidden now, or any on a screen nobody has stood on, by its class and place in the list.) -->
              {@const unseen = masked && !screenVisited(app.session?.worlds?.[world.id], there.screen)}
              <select bind:value={a.arrive} aria-label="Arrive at" title="Where on that screen the party arrives">
                <option value={undefined}>The screen’s arrival point (or the middle)</option>
                {#if a.arrive && !there.screen.slide.elements.some((e) => e.id === a.arrive)}<option value={a.arrive}>⚠ Deleted object — pick another</option
                  >{/if}
                {#each there.screen.slide.elements.filter((e) => e.name || e.role) as o, i (o.id)}<option value={o.id}
                    >{unseen || (masked && objectHidden(app.session?.reveals, world.id, o))
                      ? `${classLabel(o.role?.class) || 'Object'} ${i + 1}`
                      : o.name || classLabel(o.role?.class)}</option
                  >{/each}
              </select>
            {/if}
          {/if}
          {@render who(a, 'party')}
        {:else if a.do === 'reveal' || a.do === 'hide'}
          {@const t = showTarget(a)}
          {@const here = showTargetHere(t, a.do, showHere)}
          {@const offered = coveredFor(t)}
          <select value={t} onchange={(e) => setShowTarget(a, e.currentTarget.value)} aria-label="What it shows or hides" data-show-target>
            {#if !here}<option value={t}
                >{t.startsWith('s:')
                  ? '⚠ Deleted space — pick another'
                  : t.startsWith('i:')
                    ? '⚠ Deleted item — pick another'
                    : t.startsWith('c:')
                      ? '⚠ Deleted screen — pick another'
                      : t === 'w'
                        ? '⚠ 🏆 How to win (board-game rounds only) — pick another'
                        : t
                          ? '⚠ Deleted object — pick another'
                          : '— choose —'}</option
              >{/if}
            {#if a.do === 'reveal'}<option value="next">The next hidden thing on stage</option>{/if}
            <!-- (The board game's How to win: the round being played's, when it runs.) -->
            {#if showHere.win}<option value="w">🏆 How to win</option>{/if}
            {#if objects.length}
              <optgroup label="Objects on this screen">
                <!-- (Masked: an unnamed picture, video or sound by what it is, never its file.) -->
                {#each objects as o (o.id)}<option value="o:{o.id}">{layerLabel(o, game, false, masked)}</option>{/each}
              </optgroup>
            {/if}
            {#if board?.spaces.length}
              <optgroup label="Spaces on this board">
                {#each board.spaces as sp (sp.id)}<option value="s:{sp.id}">{spaceNames?.get(sp.id) ?? sp.name}</option>{/each}
              </optgroup>
            {/if}
            {#if offered.length && !inPlay}
              <optgroup label="Hidden slide items">
                {#each offered as x (x.el.id)}<option value="i:{x.el.id}">{x.where}</option>{/each}
              </optgroup>
            {:else if here && t.startsWith('i:')}
              <!-- (Masked, in play in one window: only its card, as its button says it, never where it is: a secret space, a 🔒 token.) -->
              <option value={t}>{masked ? itemCard(game, t.slice(2)) : covered.find((x) => `i:${x.el.id}` === t)?.where}</option>
            {/if}
            <!-- (Masked, in play in one window: no screen is named, as one nobody has found yet would be on stream.) -->
            {#if mapScreens.length && !masked}
              <optgroup label="Screens (the viewers’ map)">
                {#each mapScreens as sc (sc.value)}<option value={sc.value}>{sc.name}</option>{/each}
              </optgroup>
            {:else if here && t.startsWith('c:')}
              <option value={t}>A map screen</option>
            {/if}
          </select>
        {:else if a.do === 'shop'}
          <span class="shop"><ShopSelect bind:value={() => a.shop || undefined, (v) => (a.shop = v ?? '')} name={owner ? `${owner}’s shop` : undefined} /></span
          >
        {:else if a.do === 'timer'}
          <input
            type="number"
            min="1"
            bind:value={() => a.seconds, (v) => keepNum(v, (n) => n >= 1 && (a.seconds = Math.round(n)))}
            onchange={(e) => shown(e, a.seconds)}
            aria-label="Seconds"
            class="n"
          />
          <span class="small muted">seconds</span>
        {:else if a.do === 'goto'}
          {@const to = a.zone ? `z:${a.zone}` : `s:${a.space ?? ''}`}
          <select
            value={to}
            onchange={(e) => {
              const [k, v] = [e.currentTarget.value.slice(0, 1), e.currentTarget.value.slice(2)];
              a.space = k === 's' ? v : undefined;
              a.zone = k === 'z' ? v : undefined;
            }}
            aria-label="Send to"
          >
            {#if !(a.zone ? board?.zones.some((z) => z.id === a.zone) : board?.spaces.some((sp) => sp.id === a.space))}
              <option value={to}>{a.zone ? '⚠ Deleted zone — pick another' : a.space ? '⚠ Deleted space — pick another' : '— choose —'}</option>
            {/if}
            {#each board?.spaces ?? [] as sp (sp.id)}<option value="s:{sp.id}">{spaceNames?.get(sp.id) ?? sp.name}</option>{/each}
            {#each board?.zones ?? [] as z (z.id)}<option value="z:{z.id}">🌀 {z.name}</option>{/each}
          </select>
          {@render who(a)}
        {:else if a.do === 'steps'}
          <select
            value={a.steps < 0 ? 'back' : 'on'}
            onchange={(e) => (a.steps = (e.currentTarget.value === 'back' ? -1 : 1) * Math.abs(a.steps || 1))}
            aria-label="Which way"
          >
            <option value="on">Forward</option>
            <option value="back">Back</option>
          </select>
          <input
            type="number"
            min="1"
            value={Math.abs(a.steps)}
            onchange={(e) => {
              // (A negative number turns it round; the box always shows what's kept.)
              a.steps = typedSteps(a.steps, +e.currentTarget.value);
              e.currentTarget.value = String(Math.abs(a.steps));
            }}
            aria-label="Spaces"
            class="n"
          />
          <span class="small muted">spaces</span>
          {@render who(a, 'party', offBoardMove(a))}
        {:else if a.do === 'skip'}
          <span class="small muted">Miss</span>
          <input
            type="number"
            min="1"
            value={a.turns ?? 1}
            onchange={(e) => {
              a.turns = Math.max(1, Math.abs(Math.round(+e.currentTarget.value)) || 1);
              e.currentTarget.value = String(a.turns);
            }}
            aria-label="Turns"
            class="n"
          />
          <span class="small muted">{(a.turns ?? 1) === 1 ? 'turn' : 'turns'}</span>
          {@render who(a, 'party', offBoardMove(a))}
        {:else if a.do === 'again'}
          <span class="small muted">Next turn comes back to them</span>
          {@render who(a, 'party', offBoardMove(a))}
        {:else if a.do === 'note'}
          <input bind:value={a.text} placeholder="A reminder for you (off stream, except in a single window)" aria-label="Note" />
        {/if}
      </div>
      <!-- ▸ Needs a token (docs/HOST-UX-SPEC.md 4.5): in a show it runs for a player who holds it, and Uses it up takes it
           in the same step. (Not on a 🎁 reward, given by judging, with no press to stop.) -->
      {#if !reward}
        {@const need = a.needs}
        <div class="fields needs" data-needs>
          {#if need || needOpen.has(a.id)}
            <button
              class="ghost tiny"
              aria-expanded="true"
              title={need ? 'It needs no token any more' : 'Put it away'}
              onclick={() => {
                delete a.needs;
                needOpen.delete(a.id);
              }}>▾ Needs a token</button
            >
            <span class="small">Needs</span>
            <TokenSelect
              value={need?.token ?? ''}
              tokens={needTokens}
              label="Token it needs"
              onpick={(id) => (a.needs = { ...(a.needs ?? {}), token: id })}
              labelOf={(f) => maskedTokenLabel(game, f, viewer, tokenHeading(f))}
              canMake={!masked}
            >
              {#snippet head()}
                {#if !needTokens.some((f) => f.id === need?.token)}
                  <option value={need?.token ?? ''}
                    >{need?.token && !game.statFields?.some((f) => f.id === need.token) ? '⚠ Deleted token — pick another' : '— choose —'}</option
                  >
                {/if}
              {/snippet}
            </TokenSelect>
            <span class="small muted">×</span>
            <input
              type="number"
              min="1"
              class="n"
              disabled={!need}
              value={need?.qty ?? 1}
              onchange={(e) => {
                const n = Math.max(1, Math.round(+e.currentTarget.value) || 1);
                e.currentTarget.value = String(n);
                if (!a.needs) return;
                if (n > 1) a.needs.qty = n;
                else delete a.needs.qty;
              }}
              aria-label="How many it needs"
            />
            <label class="small" title="The same step takes it (or them) from whoever uses it"
              ><input
                type="checkbox"
                disabled={!need}
                checked={!!need?.uses}
                onchange={(e) => {
                  if (!a.needs) return;
                  if (e.currentTarget.checked) a.needs.uses = true;
                  else delete a.needs.uses;
                }}
              /> Uses it up</label
            >
          {:else}
            <button
              class="ghost tiny"
              aria-expanded="false"
              title="It runs only for a player who holds a token you pick (a 🗝 key for a door)"
              onclick={() => needOpen.add(a.id)}>▸ Needs a token</button
            >
          {/if}
        </div>
      {/if}
    </div>
  {/each}
  <div class="row">
    <button class="small" onclick={openMenu} aria-haspopup={reward ? undefined : 'menu'} data-add-action>{addLabel}</button>
    <span class="spacer"></span>
    {#if actions?.length}
      <button class="ghost small" onclick={copyAll} title="Copy these buttons, to paste them on another object, token, space or slice (in any game)"
        >📋 Copy buttons</button
      >
    {/if}
    {#if clipboard.actions.length}
      <button class="ghost small" onclick={paste} title="Add the copied buttons here"
        >📋 Paste {clipboard.actions.length} button{clipboard.actions.length === 1 ? '' : 's'}</button
      >
    {/if}
  </div>
</div>

{#if editing}
  {@const e = editing}
  {#if e.action.do === 'popup' || (e.action.do === 'card' && !masked)}
    <SlideModal
      slide={e.action.slide}
      title={e.action.do === 'card' ? '🤫 Card (on the phones of whoever gets it)' : 'Pop-up slide'}
      phone={e.action.do === 'card' ? game : undefined}
      quiet={masked}
      onclose={() => (editing = null)}
    />
  {:else if e.action.do === 'question'}
    <QuestionDialog a={e.action} {masked} peeked={masked && !!e.thenAnswer} onclose={() => (editing = null)} />
  {/if}
{/if}

<style>
  .actions {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .act {
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 6px;
  }
  .head,
  .fields {
    display: flex;
    gap: 4px;
    align-items: center;
    flex-wrap: wrap;
  }
  .fields {
    margin-top: 4px;
  }
  .needs {
    margin-top: 2px;
  }
  /* A roll's results: a row each, its own buttons under it, indented. */
  .results {
    flex: 1 1 100%;
    display: flex;
    flex-direction: column;
    gap: 4px;
    align-items: flex-start;
  }
  .result {
    align-self: stretch;
    border-left: 3px solid var(--border);
    padding-left: 8px;
  }
  /* Its hint line under the list of shops. */
  .shop {
    flex: 1 1 100%;
  }
  .fields input:not(.n, [type='checkbox']) {
    flex: 1;
    min-width: 120px;
  }
  .n {
    width: 70px;
  }
  .pop {
    position: relative;
  }
</style>
