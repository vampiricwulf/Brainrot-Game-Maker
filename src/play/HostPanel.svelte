<!--
  Host-only controls (scoring, reveal, navigation). Never part of the audience view. One layout in every state, top to
  bottom: what's going on (with the 📱 and ⏱️ chips on the right), the players, the action row (what this moment needs)
  with the one main button in the NEXT cell at its right (its key on it), the tools and round navigation, a confirmation
  strip when something asks, and the fixed bar (↶ Undo … 🚪 Exit), the same in every state and round. The main button
  (the blue one) is the show's next step, from Play (goon.ts); with something left, it opens the check before going
  on, drawn over the panel's buttons here (GoOnCheck).
-->
<script lang="ts">
  import { announce, announceChanges } from '../lib/announce';
  import { scrollMore } from '../lib/scrollmore';
  import { textOn } from '../lib/colors';
  import { pickerPolicy, pickerSays } from '../lib/picker';
  import { hostSlots, offerMenu, panelGuard, type HostAsk, type NextAction, type PlayerVerb, type PlayerVerbs } from './host/slots.svelte';
  import { verdictVerbs } from './playermenu';
  import type { StageItem } from './host/stagemenu';
  import { VERBS } from './host/verbs';
  import { leaveResultsAsk } from './host/nextgame';
  import { askedNotes, clueNotes, finalNotes, notesShowNow, tiebreakerNotes } from './host/hostnotes';
  import { justShown } from './host/guard';
  import { focusMain } from './host/focus';
  import GoOnCheck from './host/GoOnCheck.svelte';
  import { flowSteps, mayAsk, rankPending, type GoPanel } from './host/goon';
  import { CHECK, FLOW } from './host/verbs';
  import { phoneAwaySince } from './host/phoneaway.svelte';
  import { endLine, tiebreakLine } from './host/endlines';
  import { movedNew } from './whatmoved.svelte';
  import { clickWord, keyNote, touchScreen } from '../lib/touch.svelte';
  import { formatStat, headlineField, statValue } from '../lib/toolset';
  import { panelViewer } from '../lib/visibility';
  import {
    categoryLabel,
    clueCardWords,
    clueValue,
    finalName,
    formatPoints,
    isBoard,
    isBoardGame,
    isJustSlides,
    playsNoAnswer,
    typedPoints,
    wholePoints,
    type AskedQuestion,
    type Game,
    type Session,
  } from '../lib/model';
  import {
    answerShowing,
    awardOpen,
    clueMarks,
    clueNameHere,
    clueScored,
    currentClueInfo,
    currentFinal,
    finalClock,
    findClueRef,
    ownPlayers,
    partnerSteal,
    rewardText,
    roundComplete,
    score,
    setScore,
    slidePosition,
    stealersLeft,
    tiebreakHolds,
    tiedForFirst,
    toolOnlyClue,
    answerless,
    usedTiles,
    askedUp,
    askTag,
    tbTag,
    wagerTile,
    valueWords,
    wagerTitle,
  } from '../lib/session';
  import { awardJob, pressIds } from './flow';
  import MediaControls from './MediaControls.svelte';
  import CoverRow from './host/CoverRow.svelte';
  import GiveRow from './host/GiveRow.svelte';
  import { peeks } from './host/peeks.svelte';
  import Peek from './host/Peek.svelte';
  import { localMedia } from '../lib/mediactl.svelte';
  import SoundWarnings from './host/SoundWarnings.svelte';
  import TimerControls from './host/TimerControls.svelte';
  import DDControls from './host/DDControls.svelte';
  import PartnerControls from './host/PartnerControls.svelte';
  import TileCards from './host/TileCards.svelte';
  import CardOffers from './host/CardOffers.svelte';
  import {
    cardRecipients,
    cardSends,
    cardSlides,
    partnerPickStep,
    partnerRules,
    HIDDEN_WORTH,
    noLoss,
    partnerShares,
    partnerVerdict,
    sentTo,
    signed,
    sideIds,
    sidesOn,
    rivalsOn,
    sidesText,
    toName,
  } from '../lib/partner';
  import FinalControls from './host/FinalControls.svelte';
  import EndControls from './host/EndControls.svelte';
  import ToolsControls from './host/ToolsControls.svelte';
  import RoundNav from './host/RoundNav.svelte';
  import AnswersHost from './host/AnswersHost.svelte';
  import InlineAsk from './host/InlineAsk.svelte';
  import { setTypedScore } from './host/scoreset';
  import RpgHost from './rpg/RpgHost.svelte';
  import type { RpgAsk, TokenAskReq } from './rpg/hostops';
  import BoardHost from './boardgame/BoardHost.svelte';
  import OwedList from './boardgame/OwedList.svelte';
  import { boardEdit } from './boardgame/boardedit.svelte';
  import { isMover } from './boardgame/bgops';
  import { raceLine, raceWonNow } from '../lib/boardgame';
  import { app, hint, toast } from '../lib/app.svelte';
  import { dropMenu } from '../lib/menustate.svelte';
  import { buzzerOn, remote, roomHasCards, roomMembers } from '../lib/remote.svelte';
  import { answerRoundId, buzzAnswerUp, buzzedAgain, buzzWaitsForU, teamsOn, tiebreakerRoundId, tiebreakOut } from '../lib/buzz';
  import { usableChoices } from '../lib/choices';
  import { choicesLineOnStream, questionsOnAir } from '../lib/onair';
  import { clockFits as fitsClock } from './host/clock';
  import { scoresWindow } from '../lib/sync.svelte';
  import { tileToolUp, timerRemaining, toolOverlay } from '../lib/live';
  import { hiddenLeft, hiddenRow, valueHidden } from '../lib/hidden';
  import { clip } from '../lib/buzzproto';
  import { amountHidden, worthHidden } from './host/worth';
  import { showValue, valueAway, valueTitle, valueTurn } from './host/stageops';
  import { roundSlideOnStage } from '../lib/stageitems';
  import { onMount, tick, untrack, type Snippet } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';

  let {
    game,
    session,
    missFree = false,
    selected = $bindable(),
    amount = $bindable(),
    amountOwn = $bindable(false),
    adjust = $bindable(false),
    rpgObject = $bindable(null),
    rpgSelObjects = $bindable([]),
    rpgAgain = null,
    onrpgclear,
    rpgMap = $bindable(false),
    rpgAsk = $bindable(null),
    rpgMapSend = $bindable(null),
    bgSpace = $bindable(null),
    editingScore = $bindable(null),
    wagerLimitsOff = $bindable(false),
    wagerPhones = [],
    wagerNote = '',
    finalTyped = false,
    answersNote = '',
    onshowanswer = () => {},
    onfinalshown = () => {},
    timerSeconds = $bindable(null),
    ontimerstart = () => {},
    bgSteps = $bindable(null),
    undoText = null,
    redoText = null,
    dual,
    side = false,
    pickerPending = false,
    finishArmed = false,
    tools,
    onaward,
    onright,
    onwrong,
    onreveal,
    onslide,
    onback,
    oncancelclue,
    askcancel = null,
    onasktoken,
    onreopen,
    onanswerkey,
    onundo,
    onredo,
    onnextround,
    unranked = [],
    onprevround,
    ongotoround,
    onbackfromfinal,
    everyone = false,
    askTyped = null,
    onaskjudge = () => {},
    onaskjudgeall,
    tbTyped = false,
    ontbjudge = () => {},
    ontbjudgeall,
    choicesNote = '',
    answerPhones = [],
    onanswerjudge = () => {},
    onanswerjudgeall = () => {},
    onanswerwall = () => {},
    onbackfromend,
    onrematch,
    sample,
    onskipintro,
    onpartnerspin = () => {},
    onpartnerclock = () => {},
    onpartnertakeback = () => {},
    onpartnermemberspin = () => {},
    onpartnerjudge = () => {},
    oncardtakeback = () => {},
    onfinalstep,
    ontiebreaker,
    ontiebreakerdone,
    ontiebreakwin,
    oncowinners,
    onjudge,
    onrolloff,
    onwhofirst,
    onpickermenu,
    onlog,
    logOpen = false,
    onplayers,
    playersCards = false,
    onrules,
    rulesTip = '',
    oncovermenu,
    onhide,
    onexit,
    onaudience,
    onscores,
    onsound,
    onkeys,
    oncloseoverlay,
    ontoolaway,
    onopenbuzzers,
    tieNames = '',
    onrolltie,
    phonesDown = '',
    phonesPaused = false,
    passNames = '',
    passedIds = [],
    allPassed = false,
    buzzExtra,
    rankRow,
    inQueue = [],
    phoneChip,
    boxMenu = $bindable(null),
    playerVerbs = $bindable(null),
    asking = $bindable(false),
    markSince = 0,
    goon = null,
    clicknote = null,
    onclipped,
  }: {
    game: Game;
    session: Session;
    selected: string[];
    amount: number | null;
    /** The Amount is a number of its own, not the open tile's value: the host typed it, or it's a question pop-up's worth. */
    amountOwn?: boolean;
    /**
     * The Amount row opened by hand (± Points…): on the board, and in one window in an RPG or board-game round, a
     * player's number key too (Play's keys).
     */
    adjust?: boolean;
    /** RPG rounds: the object whose card is open (clicked on the stage). */
    rpgObject?: string | null;
    /** RPG rounds: the objects selected on the stage (they drag with the selected players). */
    rpgSelObjects?: string[];
    /** RPG rounds: ↩ Select them again, while a selection just cleared or replaced can come back (5 s). */
    rpgAgain?: (() => void) | null;
    /** RPG rounds: the selection line's Clear selection (players and objects; ↩ Select them again brings them back). */
    onrpgclear?: () => void;
    /** RPG rounds: the full map (jump anywhere) is open. */
    rpgMap?: boolean;
    /** RPG rounds: a name or text being asked for (text right-clicked onto the stage too). */
    rpgAsk?: RpgAsk | null;
    /** RPG rounds: the full map was opened to send these players somewhere (from their menu). */
    rpgMapSend?: { players: string[]; label: string } | null;
    /** Board-game rounds: the space whose card is open (clicked on the stage). */
    bgSpace?: string | null;
    /** The player whose score is being set (clicked here, or ✎ Set the score… in their menu). */
    editingScore?: string | null;
    /**
     * Misses cost nothing, a question up (Play's missCounts): − Deduct and ✘ mark them wrong and take nothing, so they say
     * $0 (✎ Set the score… still takes points).
     */
    missFree?: boolean;
    /** Wagers: "Ignore the limit" is ticked (unticked by default: a wager is held to its max). */
    wagerLimitsOff?: boolean;
    /** Players (teams) with a phone in the buzzer room that can send their wager from it. */
    wagerPhones?: string[];
    /** Why phones can't send wagers ('' when they can, or there are none): an older buzzer server. */
    wagerNote?: string;
    /** The Final: players type their answer on their phone. */
    finalTyped?: boolean;
    /** Why phones can't send the Final's answers ('' when they can): an older buzzer server. */
    answersNote?: string;
    /** Put a player's typed Final answer on screen. */
    onshowanswer?: (playerId: string) => void;
    /** The Final's reveals: a player's wager went up, or the spotlight moved to them (Enter waits a moment to judge them). */
    onfinalshown?: (playerId: string) => void;
    /** Seconds typed in the timer box (T uses them too). */
    timerSeconds?: number | null;
    /** The status line's ⏱️ Start (or ▶) started the countdown: a partner clue handing out its cards goes on with it, as with T. */
    ontimerstart?: () => void;
    /** Board-game rounds: the steps to move (Enter moves them too). */
    bgSteps?: number | null;
    /** What ↶ Undo would take back next (null: nothing), and ↷ Redo bring back. */
    undoText?: string | null;
    redoText?: string | null;
    dual: boolean;
    /** The panel is a column beside the stage (see Play's `side`): RPG and board-game rounds on a wide window, with an audience window; a phone on its side, one window, all game. */
    side?: boolean;
    /** P was pressed and the next number key picks the picker. */
    pickerPending?: boolean;
    /** Everyone in the final reveal is judged; the next N finishes the game. */
    finishArmed?: boolean;
    /** The tool buttons (dice, wheel…), on the tools row. */
    tools?: Snippet;
    onaward: (sign: 1 | -1) => void;
    /** One-click correct answer for one player (awards the clue value or Daily Double wager). */
    onright: (playerId: string) => void;
    onwrong: (playerId: string) => void;
    onreveal: () => void;
    /** A clue with several question slides: the next one (1) or the one before (-1). */
    onslide: (d: 1 | -1) => void;
    /** Done with the clue: back to the board, tile used. */
    onback: () => void;
    /** Back to the board without using up the tile. */
    oncancelclue: () => void;
    /** What ↩ Put back (keep tile) asks first when a card went (Play asks it): in the strip. */
    askcancel?: HostAsk | null;
    /**
     * Put a used tile back on the board. `last`: the status line's quick ↶ Reopen, which opens the clue closed last again
     * as it was (while no other tile opened since).
     */
    onreopen: (clueId: string, last?: boolean) => void;
    /**
     * 🖨 Answer key (Play's answerKey): the sheet in a window of its own, or saved as a file (`save`). One window: the
     * status line's "check your 🖨 answer key" link while a clue's answer is hidden.
     */
    onanswerkey?: (save?: boolean) => void;
    /** A token question for the strip (Play's askToken): 💠 Give's, for a one-of-a-kind token someone else holds. */
    onasktoken?: (a: TokenAskReq) => void;
    onundo: () => void;
    onredo: () => void;
    onnextround: () => void;
    onprevround: () => void;
    /**
     * 🏅 Ranked covers shown with no placements given (the check's): an RPG round's status line notes them while they're
     * pending, and leaving a round says so. By their headings as viewers see them (never what's under them).
     */
    unranked?: { id: string; label: string }[];
    /** Jump to any round (the round picker). */
    ongotoround: (index: number) => void;
    onbackfromfinal: () => void;
    /** A ✍ clue: everyone answers on their phone (AnswersHost). */
    everyone?: boolean;
    /** A ✍ question pop-up up whose players type their answer on their phones: its answers go under its box. */
    askTyped?: AskedQuestion | null;
    /** ✔ / ✘ on one of its typed answers, and ✔ Judge all of its multiple choice (none: no Judge all). */
    onaskjudge?: (playerId: string, sign: 1 | -1) => void;
    onaskjudgeall?: () => void;
    /** The ✍ tiebreaker: the tied players type their answer on their phones (their answers go under Who won?). */
    tbTyped?: boolean;
    /** ✔ (crowns them, as their 🏆) / ✘ (a 0 mark) on one of its typed answers, and its ✔ Judge all (none: no Judge all). */
    ontbjudge?: (playerId: string, sign: 1 | -1) => void;
    ontbjudgeall?: () => void;
    /** The players with a phone connected now. */
    answerPhones?: string[];
    /** A ✍ clue's (or a typed Final's) multiple choices that the buzzer server can't show on phones (an older one): why they type. */
    choicesNote?: string;
    /** ✔ / ✘ on one player's phone answer. */
    onanswerjudge?: (playerId: string, sign: 1 | -1) => void;
    /** ✔ Judge all on a multiple-choice ✍ clue (once its answers are locked). */
    onanswerjudgeall?: () => void;
    /** 📺 Show their answers on a ✍ clue, after the reveal (names: with who wrote each); null takes them off the stage. */
    onanswerwall?: (names: boolean | null) => void;
    onbackfromend: () => void;
    onrematch: () => void;
    /** A sample player nobody renamed (＋ Add 3 sample players): never offered to keep at the end. */
    sample?: (id: string, name: string) => boolean;
    onskipintro: () => void;
    /** A 🤝 partner clue: 🎡 Spin for a partner, 📤 Send and start or ⏱️ Start the countdown (Show question ▶ is the blue button's). */
    onpartnerspin?: () => void;
    onpartnerclock?: () => void;
    /** ↩ Take back a 🤫 card from every phone it was sent to. */
    onpartnertakeback?: (card: string) => void;
    /** 🎡 Spin for the describer: the member wheel (teams, the picker's own team playing it). */
    onpartnermemberspin?: () => void;
    /** ✔ Got it (true) or ✘ Missed (false) on a partner clue: both of the two in one step. */
    onpartnerjudge?: (got: boolean, winner?: string) => void;
    /** ↩ Take back a card sent with 🤫 Send a card… or from a tile's or the Final's panel. */
    oncardtakeback?: (id: string) => void;
    onfinalstep: () => void;
    /** Play the tiebreaker clue (from the end screen's tie). */
    ontiebreaker: () => void;
    ontiebreakerdone: () => void;
    /** 🏆 This tied player won the tiebreaker clue (no points: as ＋ Award with 0; another 🏆 changes it). */
    ontiebreakwin: (id: string) => void;
    /** The tied leaders were declared co-winners (the winner fanfare). */
    oncowinners?: () => void;
    /** The Final reveals: a player marked right or wrong (with its sound). */
    onjudge: (playerId: string, right: boolean) => void;
    onrolloff?: (ids: string[]) => void;
    /** 🏁 Roll-off: who picks (the board's "Who picks first?"): everyone rolls for who picks first. */
    onwhofirst?: () => void;
    /** The board's ★ picker chip, clicked: its menu (★ a player, ★ Next seat picks, 🏁 Roll-off: who picks, the rule). */
    onpickermenu?: (e: MouseEvent) => void;
    /** Open or close the 📜 Log (with `all`: open it, the whole list, "Only scores" unticked). */
    onlog: (open?: { all: true }) => void;
    /** The 📜 Log is open (its button shows it pressed). */
    logOpen?: boolean;
    onplayers: () => void;
    /** 👥 Players shows each player's tokens and stats too (a game with some: its title says so). */
    playersCards?: boolean;
    /** ⚖ Rules, mid-game (a window: this round's, then every round's). */
    onrules: () => void;
    /** What the round being played sets apart from ⚖ Game rules, for the ⚖ button's tooltip ("This round: misses cost nothing"). */
    rulesTip?: string;
    /** ⬛ Be right back's right-click: its menu (✎ The card’s words…). */
    oncovermenu?: (e: MouseEvent) => void;
    onhide: () => void;
    /** Leave the game: `keep`, it stays saved to resume later; else it's discarded. */
    onexit: (keep: boolean) => void;
    /** Open the audience window, or close it (the panel has asked first). */
    onaudience: () => void;
    /** Open or close the scores-only window (a lower third for OBS). */
    onscores: () => void;
    /** Open 🔊 Sound (Test sound, output device, how to stream it). */
    onsound: () => void;
    /** ❔ Help: the keys window, on the game's keys. */
    onkeys?: () => void;
    oncloseoverlay: () => void;
    /** A slice's ↔ Move puts the tool away: a score card left is asked about first, then `then` (ToolsControls `onaway`). */
    ontoolaway?: (then: () => void, label: string) => void;
    /** Buzzer mode: open the buzzers (U), or for everyone (`all`, 0). */
    onopenbuzzers?: (all?: boolean) => void;
    /** Buzzer mode: phones tied for the fastest buzz (their names), left to the host. */
    tieNames?: string;
    /** 🏁 Roll-off: who answers: the tied players roll for who answers. */
    onrolltie?: () => void;
    /** Buzzer mode with no buzzer room to reach: why phones can't buzz (said instead of "Buzzers open"). */
    phonesDown?: string;
    /** Phone buzzers under ⬛ Be right back: the phones are paused (no buzzing, answers or wagers) till it comes off. */
    phonesPaused?: boolean;
    /** Phone buzzers: who passed on the open clue from their phone ("Ann, Bob"; teams "Red team (Zoe)"). */
    passNames?: string;
    /** Phone buzzers: the players who passed on the open clue (their chips fade, with a "passed" tag). */
    passedIds?: string[];
    /** Phone buzzers: everyone still able to buzz passed (goon.ts everyonePassed): the answer comes next. */
    allPassed?: boolean;
    /** Buzzer mode: what phones add to the buzzer row (later buzzes, the phones' status). */
    buzzExtra?: Snippet;
    /**
     * 🏅 Rank, open (Play's RankRow): it takes the Amount row's place (or the folded one's: ± Points…), at its height,
     * so the stage keeps its size.
     */
    rankRow?: Snippet;
    /** The players in the buzz order buzzExtra lists (those who missed struck out there, so not named again here). */
    inQueue?: string[];
    /** Phone buzzers: the "📱 3/4" chip (its list of phones). */
    phoneChip?: Snippet;
    /** What the boxes open here add to the stage's menu (read back by the play screen: see stagemenu.ts). */
    boxMenu?: (() => StageItem[]) | null;
    /** What the boxes open here add to a player's menu, first in it (read back by the play screen: see playermenu.ts). */
    playerVerbs?: PlayerVerbs | null;
    /**
     * The strip asks something now (read back by the play screen: in one window the strip makes the tools row inert, so
     * what's open there from outside it, a plate's "+N" list, closes first).
     */
    asking?: boolean;
    /** When the open clue opened (Play's: 0 after a reload): its players' marks count from then (a reopened tile starts afresh). */
    markSince?: number;
    /** The blue button's step and the check before going on (Play's: see goon.ts). */
    goon?: GoPanel | null;
    /**
     * What a click on the stage says (what to do, or what it did, with ↶ Undo): the status line shows it a few seconds,
     * over where it says where you are (Play's: see stageclick.ts).
     */
    clicknote?: { text: string; undo?: () => void; undoSay?: { label: string; title: string } } | null;
    /** The note didn't fit the status line (cut off with …): Play says it in full at the foot. */
    onclipped?: (text: string) => void;
  } = $props();

  /**
   * The status line, and how much of it a click's note covers: its start, up to the spacer before its chips; and on its
   * first line only, where the line wraps (a phone, a narrow window), so ⏱️ Start and the seconds box on the next line
   * stay in sight and clickable. Measured again as the line's layout changes while the note is up.
   */
  let statusEl = $state<HTMLElement>();
  let noteW = $state(0);
  let noteH = $state(0);
  function measureNote(line: HTMLElement): void {
    // (The line's items in order; a wrapped line starts where an item lies left of the one before it.)
    const items = [...line.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !c.matches('.clicknote') && c.getClientRects().length > 0);
    let n = 1;
    while (n < items.length && items[n].offsetLeft > items[n - 1].offsetLeft) n++;
    const first = items.slice(0, n);
    const sp = first.find((c) => c.matches('.spacer'));
    const wraps = n < items.length;
    noteW = sp ? Math.max(0, sp.offsetLeft + sp.offsetWidth) : wraps ? line.clientWidth : 0;
    noteH = wraps ? Math.max(0, ...first.map((c) => c.offsetTop + c.offsetHeight)) : 0;
  }
  $effect(() => {
    const line = statusEl;
    if (!clicknote || !line) return;
    measureNote(line);
    const ro = new ResizeObserver(() => measureNote(line));
    ro.observe(line);
    return () => ro.disconnect();
  });
  /** The note's words, measured once it's laid out at its width: cut off, they're said in full too (what to do next,
   *  such as "or untick them to sit out", is often at their end). Once per note. */
  let noteEl = $state<HTMLElement>();
  let clippedSaid: object | null = null;
  $effect(() => {
    const note = clicknote;
    const el = noteEl;
    if (!note || !el || !noteW || clippedSaid === note) return;
    // (After the frame: the note's width, set from noteW just now, is laid out by then.)
    const f = requestAnimationFrame(() => {
      if (clicknote !== note || clippedSaid === note || el.scrollWidth <= el.clientWidth + 1) return;
      clippedSaid = note;
      onclipped?.(note.text);
    });
    return () => cancelAnimationFrame(f);
  });

  const info = $derived(currentClueInfo(session, game));
  const sym = $derived(game.settings.currencySymbol);
  /**
   * The round's headline token (⚖ This round's rules › Big number on the plates): beside each score, as the plates
   * show it big. (Only one viewers see: headlineField never gives a host-only one.)
   */
  const head = $derived(headlineField(game, session));
  const round = $derived(game.rounds[session.currentRound]);
  /** A board game's own dice or movement wheel is up: its box goes under the turn box (BoardHost), not on top. */
  const moverUp = $derived(session.phase === 'boardgame' && isBoardGame(round) && !!session.boardgames?.[round.id] && isMover(round, app.live.overlay));
  const finalRound = $derived(currentFinal(session, game));
  const done = $derived(session.phase === 'board' && !session.intro && roundComplete(session, game));
  const ddWager = $derived(session.phase === 'clue' && session.dd?.stage === 'splash');
  /** The open clue is played by its own players (a Daily Double, a partner clue): nobody buzzes. */
  const own = $derived(ownPlayers(session));
  /** Before such a clue's question shows: a Daily Double's wager, a partner clue's PARTNER UP!. */
  const setup = $derived(!!own?.setup);
  /** A 🤝 partner clue that's open (its own part of the panel is up). */
  const partner = $derived(session.phase === 'clue' && info?.clue.type === 'partner' ? session.partner : null);
  /** Its miss let the others steal it: they answer it as any clue (the two locked out). */
  const steal = $derived(partner ? partnerSteal(session) : null);
  const scoring = $derived(awardOpen(session));
  // (Off in a copy with no buzzer server, see buzzerOn.)
  // (The tiebreaker too: the tied players buzz in, the others locked out.)
  const buzzing = $derived(buzzerOn(game.settings) && ((session.phase === 'clue' && !own && !everyone) || (session.phase === 'tiebreaker' && !tbTyped)));
  /** Who can't buzz on this question at all (the tiebreaker's untied players): left out of Missed and Everyone missed. */
  const notInIds = $derived(tiebreakOut(session));
  /**
   * Moments whose rows scroll in the panel's one height (single window, under the stage) in their own way: the results,
   * a roll-off and the tiebreaker clue (the players' chips kept whole first: .keepchips), a board-game round's turns, and
   * a wheel or dice tile (its tool kept whole at the top of the action part, which scrolls; the chips are kept whole
   * before it: .tilebox).
   */
  const held = $derived(
    !side &&
      (session.phase === 'end' ||
        session.phase === 'tiebreaker' ||
        session.phase === 'boardgame' ||
        (session.phase === 'clue' && (info?.clue.type === 'wheel' || info?.clue.type === 'dice'))),
  );
  /**
   * A clue whose tile has a box of its own up in the action part (its 🤫 cards, or a wheel or dice tile's tool), single
   * window: the players' chips are kept whole first, as in a partner clue (.tilebox, on a window 680px tall or more), so
   * every chip's ✔ / ✘ stays in sight and the box scrolls instead.
   */
  const tilebox = $derived(
    !side && session.phase === 'clue' && !!info && !partner && (info.clue.type === 'wheel' || info.clue.type === 'dice' || cardSlides(info.clue).length > 0),
  );
  /** Phone buzzer teams: each player is a team (the 👥 button says so, as the list it opens does). */
  const teams = $derived(buzzerOn(game.settings) && teamsOn(game.settings));
  /**
   * Teams, a partner clue: the people on its picker's team whose phones get the cards (more than one: that team playing
   * it spins for who describes first, as the main button says). A room that takes cards, as PartnerControls has it.
   */
  const describers = $derived(
    partner?.pickerId && teams && !!remote.code && remote.status !== 'off' && remote.status !== 'error' && roomHasCards()
      ? roomMembers(partner.pickerId).length
      : 0,
  );
  /**
   * A wheel or dice tile with nothing to ask: what it is and what's next, as W or D does it (spin it, roll it), then
   * that it's done. (Never the wheel's name or where it landed: those are on the stage.)
   */
  const toolTileSay = $derived.by((): string => {
    const dice = info?.clue.type === 'dice';
    const what = dice ? '🎲 Dice tile' : '🎡 Wheel tile';
    const o = info && tileToolUp(app.live, info.clue) ? toolOverlay(app.live) : null;
    if (!o) return what;
    const fresh = o.kind === 'wheel' ? !o.spin : o.kind === 'dice' && !o.roll;
    return fresh ? `${what} · ${dice ? `roll it${keyNote('D')}` : `spin it${keyNote('W')}`}` : `${what} · ${dice ? 'rolled' : 'spun'}`;
  });
  /** A title card's or the round intro's how-to on the status line: a click (or N), or a tap on a touch screen. */
  const goOnSay = $derived(touchScreen.on ? 'tap the screen to go on' : 'click the screen (or N) to go on');
  /**
   * A board game's how-to on the status line: its keys, or on a touch screen (no keys) its buttons: the turn box's
   * 🎲 Roll / 🎡 Spin to move, then ▶ Move, and ◀ Previous turn beside Next turn ▶.
   */
  const boardHow = $derived.by((): string => {
    const step = round?.mode === 'boardgame' && round.mover.kind === 'step';
    if (!touchScreen.on)
      return `${step ? 'Pick the way (→ buttons, the space, or Enter when there’s one)' : 'D rolls or spins, then ▶ Move (Enter)'} · Shift+N turn back · click a piece to select them, drag it to send them`;
    const roll = round?.mode === 'boardgame' && round.mover.kind === 'wheel' ? VERBS.boardSpin.label : VERBS.boardRoll.label;
    return `${step ? 'Pick the way (→ buttons, or tap the space)' : `${roll}, then ▶ Move`} · ${VERBS.prevTurn.label} to go back · tap a piece to select them, drag it to send them`;
  });
  /**
   * A board game's race won (its one end space reached): “🏁 Ann reached Finish” on the status line, and ▶ to the next
   * round goes without asking (RoundNav). In one window a secret finish not revealed yet is “? (secret)”.
   */
  const raceSay = $derived.by(() => {
    const won = raceWonNow(game, session);
    return won && isBoardGame(round) ? raceLine(session, round, won, !dual) : '';
  });
  /** A slides round's how-to on the status line: N and Shift+N, or on a touch screen the buttons beside the stage. */
  const slidesHow = $derived.by((): string => {
    const more = !!slidePos && slidePos.at < slidePos.of;
    if (touchScreen.on)
      return `${more ? `${VERBS.nextSlide.label} (or a tap on the stage) shows the next slide` : 'The last slide: the blue button goes on (or two taps on the stage)'} · ${VERBS.prevSlide.label} the one before`;
    return `${more ? 'N (or a click on the stage) shows the next slide' : 'The last slide: N goes on (or two clicks on the stage)'} · Shift+N the one before`;
  });
  /** The status line's link to the 🖨 Answer key (one window, a clue's answer or a tile's cards hidden): see keyLink. */
  const KEY_LINK = '🖨 answer key';
  /** What the status line says of the open clue: where it is. */
  const clueSay = $derived.by((): string => {
    if (toolOnly) return toolTileSay;
    if (session.revealed) return 'Answer is showing';
    if (ddWager) return 'Daily Double: who picked it, and their wager';
    if (partner?.stage === 'pick') return pickLine;
    const sent = sentNote ? ` · ${sentNote}` : '';
    // (A tile with no answer step: nothing is called hidden but what its slide covers, which in one window is on the
    // answer key and never here. Its slide's place is the line's own "Slide 2 of 5", before these words.)
    const stepless = !!info && playsNoAnswer(info.clue);
    const slideOnly = (): string => {
      const covered = !dual && !toolFirst && hiddenLeft(session, hiddenRow(roundSlideOnStage(session, game), [])).length;
      return `${info && isJustSlides(info.clue) ? '📽️ Just slides' : 'No answer step'}${covered ? ` · what’s hidden: ${KEY_LINK}` : ''}${sent}`;
    };
    if (stepless && !partner) return slideOnly();
    if (steal && !steal.by) {
      const left = stealersLeft(session.players, steal, marks).length;
      if (stepless) return left ? '🔔 A steal: the others can answer' : 'Nobody stole it';
      return left ? 'Answer hidden · 🔔 a steal: the others can answer' : 'Answer hidden · nobody stole it: reveal the answer';
    }
    if (partnerJudged) return stepless ? 'Judged' : 'Answer hidden · judged';
    if (allPassed) return stepless ? 'Everyone passed' : 'Answer hidden · everyone passed';
    // (T started the clock with phone cards still to send: Enter sends them.)
    if (partner?.stage === 'distribute' && partnerUnsent && clockRuns)
      return `Countdown running: Enter sends the ${partnerUnsent === 1 ? 'card' : `${partnerUnsent} cards`}`;
    if (partner?.stage === 'distribute') return `${stepless ? 'Hand out the cards' : 'Answer hidden · hand out the cards'}${sent}`;
    if (stepless) return slideOnly();
    // (One window: the host doesn't see it either, unlike with the audience window's preview. Said where nothing else is.)
    return `Answer hidden${dual ? '' : ` (one window: check your ${KEY_LINK})`}${sent}`;
  });
  /**
   * One window, a clue's answer hidden (or a card on a tile with no answer step): the status line's "🖨 answer key" is a
   * link to the sheet (in a window of its own), with 📄 Save beside it. Its words are in the line's words (`clueSay`, its
   * tooltip and what's read out): the link is drawn in their place.
   */
  const keyLink = $derived(!!onanswerkey && !dual && clueSay.includes(KEY_LINK));
  /** PARTNER UP!'s status line: what it waits on, in the main button's order (partnerPickStep), so the two agree. */
  const pickLine = $derived.by(() => {
    if (partner?.stage !== 'pick') return '';
    const step = partnerPickStep(session, partner, describers);
    if (step === 'describer') return 'Partner clue: spin for the describer';
    if (step === 'show') return 'Partner clue: show the question when you’re ready';
    if (step === 'picker') return `Partner clue: ${teams ? 'which team' : 'who'} picked it? (1–${Math.min(9, session.players.length) || 9})`;
    return step === 'nobody' ? 'Partner clue: nobody to partner with (Solo, or Esc)' : 'Partner clue: spin for a partner';
  });
  const buzz = $derived(app.live.buzz);
  // (Who missed and isn't struck out in the buzz order: named once in the row.)
  const lockedNames = $derived(
    (buzz?.lockedOut ?? [])
      .filter((id) => !inQueue.includes(id) && !notInIds.includes(id))
      .map((id) => session.players.find((p) => p.id === id)?.name)
      .filter(Boolean)
      .join(', '),
  );
  // At the end the chips stay (scores can still be fixed) but there's nothing to award.
  const showPlayers = $derived((scoring || session.phase === 'end') && session.phase !== 'rpg' && session.phase !== 'boardgame');
  // (A clue's own time from an older game can be anything typed: only whole seconds of at least 1 count.)
  // (A question pop-up's or the tiebreaker's own, when one is up.)
  const clueSecs = $derived(Math.round((askedUp(session)?.q ?? (session.phase === 'tiebreaker' ? game.tiebreaker : info?.clue))?.timerSeconds ?? 0));
  const timerDefault = $derived(
    session.phase === 'final' && !askedUp(session)
      ? // (A 💰 wager tile with no countdown of its own: the host's own ⏱️ Start still starts one, as on any tile.)
        (finalClock(session, game) ?? (game.settings.defaultTimerSeconds || 30))
      : (clueSecs >= 1 ? clueSecs : 0) || game.settings.defaultTimerSeconds || 30,
  );
  // (Where a countdown fits: host/clock.ts.)
  const clockFits = $derived(fitsClock(session, !!app.live.timer));
  /** The countdown is running. */
  const clockRuns = $derived(!!app.live.timer && app.live.timer.startedAt !== null && !app.live.timer.expired);
  /**
   * What a partner clue's ⏱️ Start the countdown counts down from: a paused countdown's time left, else the seconds typed in
   * the ⏱️ box (as T takes them), else the clue's or the game's.
   */
  const clockSecs = $derived.by(() => {
    const t = app.live.timer;
    if (t && !t.expired && t.startedAt === null) return Math.max(1, Math.ceil(timerRemaining(t)));
    return timerSeconds != null && timerSeconds >= 1 ? Math.min(3600, Math.round(timerSeconds)) : timerDefault;
  });
  /** A partner clue's cards still to send to phones (not sent, someone to go to), when the room takes cards. */
  const partnerUnsent = $derived.by(() => {
    if (!partner || !info || !buzzerOn(game.settings) || !remote.code || remote.status === 'off' || remote.status === 'error' || !roomHasCards()) return 0;
    return cardSlides(info.clue).filter((c) => !cardSends(session, partner, c.id).length && cardRecipients(session, partner, c).length > 0).length;
  });
  const used = $derived(session.phase === 'board' ? usedTiles(session, game) : []);
  /**
   * ↶ Reopen (the status line's button, `last`, or a tile picked from ↩ Put back on the board… ▾): back on the board, and the keys
   * go to that tile, as after ▦ Done ▶ board, so the arrows and Enter go on from it (not the panel's first button). (The
   * status line's opens the clue closed last again as it was, when it can: no tile to go to then.)
   */
  function reopenPicked(id: string, last = false): void {
    onreopen(id, last);
    void tick().then(() => document.querySelector<HTMLElement>(`.play .stage-box .tile[data-clue="${id}"]`)?.focus({ preventScroll: true }));
  }
  // Only in the round it's from: reopening a tile of another round would change a board nobody is looking at.
  const lastClosedRef = $derived.by(() => {
    const ref = session.lastClosed && session.used[session.lastClosed] ? findClueRef(game, session.lastClosed) : null;
    return ref?.round === session.currentRound ? ref : null;
  });
  /**
   * The board's tile the keys are on (the host's own stage), still to play in this round: the status line names it
   * ("Enter opens Memes $200"), as one window shows no ring on it until the host moves the keys. Not a secret: the
   * stage shows the tile.
   */
  let keyTile = $state<string | null>(null);
  $effect(() => {
    // A press on the status line's own buttons (↶ Reopen …) keeps its words until the click: the mouse-down takes the
    // keys off the tile, and the line getting shorter then would move the button from under the pointer.
    let pressing = false;
    const read = () => {
      if (pressing) return;
      const a = document.activeElement;
      keyTile = a instanceof HTMLElement && a.matches('.play .stage-box .tile[data-clue]') ? (a.dataset.clue ?? null) : null;
    };
    // (Focus leaving for nothing: read once it's gone.)
    const left = () => queueMicrotask(read);
    const down = (e: PointerEvent) => (pressing = e.target instanceof Element && !!e.target.closest('.play .panel .status'));
    const up = () => {
      if (!pressing) return;
      // (After the click, which comes once the button is let go.)
      setTimeout(() => ((pressing = false), read()));
    };
    read();
    document.addEventListener('focusin', read);
    document.addEventListener('focusout', left);
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', up, true);
    return () => {
      document.removeEventListener('focusin', read);
      document.removeEventListener('focusout', left);
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('pointerup', up, true);
      document.removeEventListener('pointercancel', up, true);
    };
  });
  const keyTileName = $derived.by(() => {
    // (Players picked: Enter on a tile goes to the Amount box instead, see Play's onkeydown.)
    if (!keyTile || session.used[keyTile] || session.phase !== 'board' || selected.length) return '';
    const ref = findClueRef(game, keyTile);
    return ref?.round === session.currentRound ? clueNameHere(game, session, ref, dual) : '';
  });
  /** A wheel/dice tile with nothing to ask: no answer to reveal (closing the tool goes back to the board). */
  const toolOnly = $derived(session.phase === 'clue' && !!info && toolOnlyClue(info.clue));
  /** No answer to reveal (a tool-only tile, or one ticked No answer): no 👁 Reveal answer or 🙈 Hide answer buttons. */
  const noReveal = $derived(session.phase === 'clue' && !!info && answerless(info.clue));
  /** What comes next once nobody is left to answer, in the buzzers' row: the answer, or the board where there's none. */
  const afterBuzz = $derived(noReveal ? VERBS.done.label : 'reveal the answer');
  /** A wheel or dice tile's tool, in words. */
  const toolName = $derived(info?.clue.type === 'dice' ? 'dice' : 'wheel');
  /**
   * A wheel or dice tile's own wheel or dice still up (spun or not): its question comes once it's closed, so 👁 Reveal
   * answer waits until then (R asks first, then shows it anyway).
   */
  const toolFirst = $derived(session.phase === 'clue' && !!info && !session.revealed && tileToolUp(app.live, info.clue));
  /**
   * A situation's box is open (a 🤝 partner clue's, a Daily Double's wager, a tile's own 🎡 / 🎲, the Final's): the tools
   * row steps back (the ghost look, at full contrast), so the box is what the eye finds. Nothing moves, every tool works.
   */
  const quietTools = $derived(!!partner || ddWager || toolFirst || session.phase === 'final');
  /** The Final's reveals in one window, under the stage. */
  const revealsHere = $derived(!dual && !side && session.phase === 'final' && session.finalStep === 'reveal' && !session.intro);
  /** The media rows under the status line, in one window (this window's own copies: see MediaControls). */
  const mediaRows = $derived(dual ? 0 : Object.values(localMedia).filter((m) => m.role !== 'mirror').length);
  let panelEl = $state<HTMLElement>();
  /** In the Final's reveals, the reveal rows didn't all fit with the tools row out (they scrolled). */
  let revealCrowded = $state(false);
  $effect(() => {
    if (!revealsHere || !panelEl) return void (revealCrowded = false);
    const panel = panelEl;
    void session.final?.order.length;
    // Measured with the tools row out, once its rows are in, before the frame is drawn; again when the window changes
    // size or the how-to over the rows opens or folds (never on what the fold itself changes: that would go back and forth).
    const measure = (): void => {
      revealCrowded = false;
      void tick().then(() => {
        const box = panel.querySelector('.fj')?.closest<HTMLElement>('.mode-host');
        if (box && revealsHere) revealCrowded = box.scrollHeight > box.clientHeight + 1;
      });
    };
    measure();
    const toggled = (e: Event) => (e.target as Element | null)?.closest?.('.fj') && measure();
    window.addEventListener('resize', measure);
    panel.addEventListener('toggle', toggled, true);
    return () => {
      window.removeEventListener('resize', measure);
      panel.removeEventListener('toggle', toggled, true);
    };
  });
  /**
   * The Final's reveals in one window, its rows not all in sight with the tools row out (three or four players on a
   * laptop): the tools row folds behind ⋯ Tools in the status line (nothing there is for this moment), so the reveal list
   * has its height. A window with room for all folds nothing. What's on in it (📊 pressed, a deal, cards out, a warning)
   * keeps it out (see .foldtools), and so does a question in the strip, which lies over it. (Not 🔇 Stop sounds: it's
   * there whenever something viewers hear plays, a clip on the slide too; Shift+M and Playing now's ■ still stop it.)
   */
  const revealFold = $derived(revealsHere && revealCrowded);
  /** With the slide's media rows in, the panel ran over: the fixed bar went out of sight. */
  let mediaCrowded = $state(false);
  const mayFoldForMedia = $derived(!dual && !side && !revealsHere && !toolFirst);
  /**
   * The panel's size, while the rows may fold: a window grown or shrunk with the clue up (fullscreen left, the browser
   * snapped to half the screen) measures them again. (Its height follows the window's, never what's in it: folding
   * doesn't change it.)
   */
  let panelSize = $state('');
  $effect(() => {
    if (!panelEl || !mayFoldForMedia || mediaRows < 2) return;
    const el = panelEl;
    const seen = new ResizeObserver(() => (panelSize = `${el.clientWidth}x${el.clientHeight}`));
    seen.observe(el);
    return () => seen.disconnect();
  });
  $effect(() => {
    const n = mediaRows;
    const may = mayFoldForMedia;
    void panelSize;
    mediaCrowded = false;
    if (!may || n < 2) return;
    // (Measured with the tools row out, once the rows are in, before the frame is drawn.)
    void tick().then(() => {
      if (panelEl && mediaRows === n) mediaCrowded = panelEl.scrollHeight > panelEl.clientHeight + 1;
    });
  });
  /**
   * A slide with two or more clips (a row each), in one window, whose rows would push the fixed bar out of sight (three
   * of them under a 1280×720 window): the tools row folds behind ⋯ Tools the same way, and the stage keeps its size.
   * Not while a tile's own 🎡 / 🎲 is up. A window with room for all folds nothing.
   */
  const mediaFold = $derived(mayFoldForMedia && mediaRows >= 2 && mediaCrowded);
  /**
   * A status-line span cut short to a sliver (its words cut, under 3 characters of them left, on a phone): marked
   * `data-tiny`, so it's hidden with the "·" before it rather than showing a stray letter. Hidden, it keeps its place
   * and is measured again as the line's room changes, or its words do (`text`), and shows again once it has room.
   */
  function tinyCut(node: HTMLElement, text?: string) {
    const check = () => {
      const threeCh = 3 * 0.6 * parseFloat(getComputedStyle(node).fontSize);
      node.toggleAttribute('data-tiny', node.scrollWidth > node.clientWidth + 1 && node.clientWidth < threeCh);
    };
    const ro = new ResizeObserver(check);
    ro.observe(node);
    check();
    void text;
    return { update: check, destroy: () => ro.disconnect() };
  }
  /** A short phone held upright (700px tall or less: an iPhone SE, or a bigger phone with its browser's bars showing). */
  const smallPhone = new MediaQuery('(orientation: portrait) and (max-width: 600px) and (max-height: 700px)');
  /**
   * One window on a short phone held upright, or on a phone on its side (the panel a column beside the stage: see Play's
   * `side`): the tools row (with the round's ◀ / ▶) folds behind ⋯ Tools at every moment, so the moment's own controls
   * (a slide's ◀ Slide, a roll's box, Skip intro, a board game's 🎲 Roll, the RPG's pad) have its room. What's on in it
   * keeps it out, as in the Final's reveals.
   */
  const phoneFold = $derived(!dual && (side || smallPhone.current));
  /**
   * A 🤝 partner clue in one window under the stage, its box and the flow row (↩ Put back, ± Points…, ▦ Done ▶
   * board) not all in sight with the tools row out (a laptop's 1280×720): the tools row folds behind ⋯ Tools, as in
   * the Final's reveals, so they're whole. Measured with the tools row out as each step comes (and on a resize), never
   * on what the fold itself changes.
   */
  const partnerHere = $derived(!dual && !side && !!partner);
  let partnerCrowded = $state(false);
  $effect(() => {
    if (!partnerHere || !panelEl) return void (partnerCrowded = false);
    const panel = panelEl;
    void JSON.stringify(session.partner);
    void session.revealed;
    void app.live.overlay?.kind;
    void app.live.timer?.expired;
    const measure = (): void => {
      partnerCrowded = false;
      void tick().then(() => {
        const box = panel.querySelector<HTMLElement>('[data-host-action]');
        if (box && partnerHere) partnerCrowded = box.scrollHeight > box.clientHeight + 1;
      });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  });
  const partnerToolsFold = $derived(partnerHere && partnerCrowded);
  /** ⋯ Tools pressed: the row is out again, for these reveals (or this slide's clips, or this moment on a short phone). */
  let toolsOut = $state(false);
  $effect(() => {
    // (Not while the reveals measure their room: ⋯ Tools pressed stays pressed.)
    if (!revealsHere && !mediaFold && !phoneFold) toolsOut = false;
  });
  /** The tool on the stage (a roll, a spin…), if one is up: its box opens in the action part. */
  const overlayKind = $derived(app.live.overlay?.kind ?? null);
  // On a short phone, the row folds again when the moment changes (a new round, a tile opened or closed, a roll's or a
  // spin's box opened from it): it was out for what the host did then, and the box needs its room.
  $effect(() => {
    void session.phase;
    void session.currentRound;
    void session.currentClue;
    void overlayKind;
    if (untrack(() => phoneFold)) toolsOut = false;
  });
  /** A clue (or the tiebreaker) with several question slides: which one is on screen ("Slide 2 of 3"); null for one slide. */
  const slidePos = $derived(setup ? null : slidePosition(session, game));
  /** The tiebreaker clue's winner, picked (while they're still tied for first: an older roll-off's doesn't count). */
  const tbWinner = $derived(
    session.phase === 'tiebreaker' &&
      session.tiebreakClue &&
      tiebreakHolds(
        session,
        tiedForFirst(session).map((p) => p.id),
      )
      ? session.players.find((p) => p.id === session.rollOffWinner)
      : undefined,
  );
  /** The tiebreaker clue's "Who won?" row: the players tied for first (none once points given there settled it). */
  const tbTied = $derived(session.phase === 'tiebreaker' ? tiedForFirst(session) : []);
  /** ↩ Put back (keep tile)'s words in their three widths: its sign, then " Put back", then " (keep tile)". */
  const putBackWords = (() => {
    const l = VERBS.putBack.label;
    const i = l.indexOf(' ');
    const j = l.indexOf(' (');
    return [l.slice(0, i), l.slice(i, j > i ? j : l.length), j > i ? l.slice(j) : ''];
  })();
  const openBuzzers = () => onopenbuzzers?.();
  const finalStepText = $derived({
    // Single window: viewers see this window, the wager boxes too (a wager typed there shows as dots).
    wagers: dual
      ? 'Category on screen · taking wagers (only you see them)'
      : 'Category on screen · taking wagers (typed ones show as dots: viewers see this window)',
    question: 'Question on screen',
    answer: 'Answer on screen',
    reveal: teams ? 'Team reveals' : 'Player reveals',
  });
  /**
   * Points were given for the open clue (what its own wheel or dice gave too), so "Put back (keep tile)" would let it be
   * scored twice. (Before its question shows they're an earlier play's, unless it's a partner clue sent back to PARTNER
   * UP! after it was scored.)
   */
  const cancelBlocked = $derived.by(() => (!setup || (!!partner && Object.keys(marks).length > 0)) && !!info && clueScored(session, info.clue.id));
  /** A question pop-up up now (Session.asked): judged as a clue is, at its worth, wherever it's up. */
  const popQ = $derived(askedUp(session));
  /** One window's Choices line on the status line (onair.ts choicesLineOnStream): a pop-up's or the tiebreaker's. */
  const choicesSay = $derived(dual ? '' : choicesLineOnStream(questionsOnAir(game, session, null).top, popQ ? (popQ.quiet ?? popQ.from) : undefined));
  const quickValue = $derived(popQ ? (popQ.value ?? 0) : session.dd?.stage === 'question' ? (session.dd.wager ?? 0) : (info?.value ?? 0));
  /**
   * One window: a Daily Double wager its player sent from their phone stays hidden in this panel (viewers see it) until
   * Show wager, as it was in the wager box. Typing an amount over it makes it the host's, and shows it.
   */
  const ddHidden = $derived(!dual && session.dd?.stage === 'question' && session.dd.draftFrom === 'phone' && !session.dd.shown);
  /**
   * One window: the open tile's value is hidden in play, so nothing here says it: what's given at it (a chip's ✔ / ✘) says
   * "+?" and "−?", as what goes by the Amount box does while its number is the tile's (worth.ts).
   */
  const worthMasked = $derived(worthHidden(game, session, dual));
  const amountMasked = $derived(amountHidden(game, session, dual, amount, amountOwn));
  /**
   * The Amount box typed in: a number of the host's own. Emptied while the tile's value is hidden it's the tile's again,
   * not nothing: the box looks the same either way (empty, "?"), and the host can't type back a value they can't see.
   */
  function typeAmount(v: number | null): void {
    const n = wholePoints(v === null ? null : Math.abs(v));
    const back = n === null && worthMasked;
    amount = back ? (info?.value ?? null) : n;
    amountOwn = !back && n !== null;
  }
  /** 👁 Show value / 🙈 Hide value by the open tile's value: only while it's hidden in play and no points show it (stageops.ts). */
  const valueNow = $derived.by(() => {
    const ref = session.phase === 'clue' ? session.currentClue : null;
    const turn = ref && valueTurn(game, session, ref);
    return ref && turn && 'shown' in turn ? { ref, shown: turn.shown } : null;
  });
  /** 0 is an amount too: a Daily Double wagered at 0 or a clue worth 0 (a 0 result), the tiebreaker's winner (no points). */
  const zeroOk = $derived(
    (amount === 0 && ((session.phase === 'clue' && (own ? !own.setup : info?.value === 0 && !toolOnly)) || session.phase === 'tiebreaker')) ||
      // (A question pop-up worth nothing: a 0 mark, its 🎁 the prize.)
      (!!popQ && !popQ.value && !amount),
  );
  /** Who the green and red buttons act on: the picked players, or a Daily Double's player with nobody picked (as Enter). */
  const pressed = $derived(pressIds(session, selected));
  /** Their job: ✔ Right / ✘ Wrong (one player at the clue's value: a verdict) or ＋ Give / − Take (on top). */
  const job = $derived(awardJob(session, game, pressed, amount));
  const canAward = $derived(!!pressed.length && (!!amount || zeroOk));
  /** Why the green and red buttons are off (their tooltip). */
  /** How many number keys pick a player (1–N). */
  const pickN = $derived(Math.min(9, session.players.length) || 9);
  /** Who the Amount row's points are for: in a clue, who answered; elsewhere (an RPG or board-game round, the
   * tiebreaker's extra points) there's no question to answer, so who gets them. */
  const pickWho = $derived(session.phase === 'clue' ? 'answered' : 'gets them');
  /** (On a touch screen: the chips to tap, no number keys.) */
  const awardWhyNot = $derived(
    selected.length ? 'Type an amount first' : touchScreen.on ? `Tap who ${pickWho} first` : `Pick who ${pickWho} first (1–${pickN})`,
  );
  /** The one player they act on, if one (the green and red buttons name them). */
  const pickedName = $derived(pressed.length === 1 ? (session.players.find((x) => x.id === pressed[0])?.name ?? '') : '');
  /**
   * The green and red buttons say their job, who and how much, alike: "✔ Right Ann +$400" / "✘ Wrong Ann −$400" when
   * they judge, "＋ Give Bob +$300" / "− Take Bob −$300" (several: "＋ Give (3) +$200") when they add on top. On the
   * button the name is apart from `head` and `tail`, so a crowded row cuts it short (…), never the amount; `other` is the
   * job's other word, held in the same cell but unseen, so the button keeps its width when the job flips; `text` is the
   * whole label.
   */
  const scoreLabel = (verdictWord: string, addWord: string, sign: string) => {
    const add = pressed.length > 1 ? `${addWord} (${pressed.length})` : addWord;
    const [head, other] = job === 'verdict' ? [verdictWord, add] : [add, verdictWord];
    // (Hidden, a tile worth 0 says "+?" too: no tail would give it away.)
    const tail = !pressed.length || ddHidden ? '' : amountMasked ? `${sign}?` : amount ? `${sign}${formatPoints(Math.abs(amount), sym)}` : '';
    return { head, other, tail, text: [head, pickedName, tail].filter(Boolean).join(' ') };
  };
  /**
   * 🎁 What the open clue also gives `id` for a right answer now, in this panel's words (in one window it's on stream: a
   * 🔒 token is "a token"), as the show has the tokens. '' once they got it on this opening, for a partner clue's
   * describer, or for none (as session.ts rewardFor: what a ✔ would give them, a token at its max left out; a 🔒 one is
   * "a token" for every player, so the label never tells who's at its max: rewardText).
   */
  const rewardNow = (id: string): string => {
    // (A question pop-up up: its own, since it came up.)
    if (popQ) return rewardText(session, game, askTag(popQ), id, popQ.at, panelViewer(!dual));
    const c = session.phase === 'clue' && info && !own?.setup && session.currentClue ? info : null;
    if (!c || toolOnly) return '';
    return rewardText(session, game, c.clue.id, id, partner?.at ?? markSince, panelViewer(!dual));
  };
  /** The green one with the reward it gives too ("✔ Right Ann +$1,000 · 🎟 1"): only for one player. */
  const awardLabel = $derived.by(() => {
    const l = scoreLabel('✔ Right', '＋ Give', '+');
    const r = pressed.length === 1 ? rewardNow(pressed[0]) : '';
    if (!r) return l;
    const tail = l.tail ? `${l.tail} · ${r}` : ` ${r}`;
    return { ...l, tail, text: [l.head, pickedName, l.tail ? `${l.tail} · ${r}` : r].filter(Boolean).join(' ') };
  });
  const deductLabel = $derived.by(() => {
    // (Misses cost nothing, a question up: it marks them wrong and takes nothing, "✘ Wrong Ann $0", in either job.)
    const l = missFree ? scoreLabel('✘ Wrong', '✘ Wrong', '−') : scoreLabel('✘ Wrong', '− Take', '−');
    if (!missFree || !l.tail) return l;
    const tail = formatPoints(0, sym);
    return { ...l, tail, text: [l.head, pickedName, tail].filter(Boolean).join(' ') };
  });
  /** The green one's tooltip: its key and what it does. */
  const awardTitle = $derived(
    job === 'verdict'
      ? `Enter: ${pickedName} is right on this ${popQ ? 'question' : 'clue'}; the other one switches it`
      : 'Enter: adds on top (to judge, the clue’s value and one player)',
  );
  /** The red one's: under Misses cost nothing, what it does now, and how to take points anyway. */
  const deductTitle = $derived(
    missFree
      ? `Shift+Enter · Misses cost nothing: marks them wrong, ${formatPoints(0, sym)} (✎ Set the score… in their menu takes points)`
      : job === 'verdict'
        ? `Shift+Enter: ${pickedName} is wrong on this ${popQ ? 'question' : 'clue'}; the other one switches it`
        : 'Shift+Enter: takes it away',
  );
  /** What a quick ✔ gives one player (not a partner clue's two): the clue's value. */
  const quickGets = $derived(ddHidden ? '+ the wager' : worthMasked ? '+?' : `+${formatPoints(quickValue, sym)}`);
  /** What a quick ✘ takes from one player: their partner share, $0 when misses cost nothing, else the clue's value. */
  const missLoses = (id: string): string =>
    quickShare(id, false) ?? (missFree ? formatPoints(0, sym) : ddHidden ? '− the wager' : worthMasked ? '−?' : `−${formatPoints(quickValue, sym)}`);

  // The NEXT cell and the confirmation strip, filled by the parts in here too (see slots).
  const slots = hostSlots();
  /**
   * One window: what the boxes open say viewers can read of them (the status line's ⚠ Viewers see this chip), and a 🫣
   * Peek on anywhere (peeks.svelte.ts).
   */
  /** A waiting 📝 notes' 🫣 Peek held (the status line's; off as it goes, when the notes show or the moment moves on). */
  let notesHeld = $state(false);
  const viewersSee = $derived(dual ? [] : [...slots.viewersSee(), ...(peeks.open > 0 ? ['🫣 Peeking: viewers see what it uncovers.'] : [])]);
  /**
   * The main button stays one button while its job changes: the second click of a double-click on "Show question ▶"
   * must not land on the 👁 Reveal answer it just became, and put the answer on stream. (The panel's one click guard: a
   * box's own buttons go through it too.)
   */
  const guard = panelGuard();
  function clickNext(e: MouseEvent, n: NextAction): void {
    if (guard.press(`main:${n.label}`, e.detail, { step: true, x: e.clientX, y: e.clientY }) !== 'go') return;
    // (The blue button's step, through the check: Shift+click goes on without asking.)
    if (goon) goon.main(e.shiftKey ? 'shift' : 'main');
    else n.run();
  }

  /** The ⬛ Be right back card's words: the host's own (📺 On stream), else "Be right back". */
  const coverWords = $derived(game.settings.stream?.coverText?.trim() || 'Be right back');
  /** Exit was pressed: it asks in the strip (a browser dialog would show on stream). */
  let askExit = $state(false);
  /**
   * In one window as Exit was pressed: the question's words go by this, not by `dual` as it changes. The audience window
   * closing while it asks would otherwise ask it afresh, its answers moved and taking no clicks for a moment (InlineAsk's
   * `ready`): a press on Keep & leave just then did nothing.
   */
  let exitOneWindow = $state(false);
  /** 📺 Audience was pressed with the window open: it asks too (it's usually the stream capture). */
  let askCloseAudience = $state(false);
  $effect(() => {
    if (!dual) askCloseAudience = false;
  });
  /** What the strip asks: leaving, closing the audience window, or what a part asked (Next round, Rematch…). */
  const ask = $derived.by((): HostAsk | null => {
    if (askExit && app.test)
      // ▶ Test this round: nothing is kept, so nothing to ask but whether to stop.
      return {
        text: 'Stop testing? Nothing from this test is kept.',
        ok: '◀ Back to editor',
        cancel: 'Stay',
        onok: () => onexit(false),
        oncancel: () => (askExit = false),
      };
    // (The results stay viewable from the editor, as ▶ Next game… leaves them: nothing is lost, so not in red.)
    if (askExit && session.phase === 'end')
      return {
        text: leaveResultsAsk(app.playerOnly),
        ok: 'Leave',
        cancel: 'Stay',
        onok: () => onexit(true),
        oncancel: () => (askExit = false),
      };
    // Asked once here: kept, the game waits to be resumed (from ▶ Play, or the line over the editor); discarded, it's gone.
    // In one window, kept, viewers see the game's cover card (not the editor, with every clue still to play): it says so.
    if (askExit)
      return {
        text: `Leave this game: keep it to resume later?${exitOneWindow ? ` Kept, viewers see your “${coverWords}” card until you resume or go to the editor.` : ''}`,
        ok: 'Keep & leave',
        alt: 'Discard & leave',
        altDanger: true,
        cancel: 'Stay',
        onok: () => onexit(true),
        onalt: () => onexit(false),
        oncancel: () => (askExit = false),
      };
    if (askCloseAudience)
      return {
        text: 'Close the audience window? Your stream capture goes black.',
        ok: 'Close it',
        cancel: 'Keep it',
        danger: true,
        onok: () => ((askCloseAudience = false), onaudience()),
        oncancel: () => (askCloseAudience = false),
      };
    return askcancel ?? slots.ask;
  });
  $effect(() => {
    asking = !!ask;
  });
  // ↩ Put back (keep tile)'s question and a part's (a partner card's) share the strip: the newer one shows, the older one
  // is put away (answered no), so a press never seems to do nothing behind an old question.
  $effect(() => {
    if (askcancel) untrack(() => slots.ask?.oncancel());
  });
  $effect(() => {
    if (slots.ask) untrack(() => askcancel?.oncancel());
  });
  // The check opening answers the strip's question as its cancel (Stay, Keep playing): the two never show together.
  $effect(() => {
    if (goon?.check) untrack(() => ask?.oncancel());
  });

  // The fixed bar ignores the second click of a double-click for a moment after the screen changes (the game starting,
  // a new round or phase): a double-click on Start game ▶ or Done ▶ board never lands on 📺 Audience or 🚪 Exit under
  // it. (A single click, or the keyboard, always goes through.)
  let shownAt = Date.now();
  onMount(() => (shownAt = Date.now()));
  $effect(() => {
    void session.phase;
    void session.currentRound;
    shownAt = Date.now();
  });
  function barGuard(e: MouseEvent): void {
    if (!justShown(shownAt, Date.now(), e.detail, true)) return;
    e.stopPropagation();
    e.preventDefault();
  }

  // (On the board, the Amount row stays folded, ± Points…, until a player is selected or it's opened: adjust.)
  let amountBox = $state<HTMLInputElement>();
  /** The keys are in the Amount box: number keys type points there, so the chips' keys go (see .key.gone). */
  let amountKeys = $state(false);
  /**
   * The board's tile the keys came to the Amount box from (2, then Enter on it): its Enter or Esc gives them back there,
   * so the arrows and Enter go on with the board. Opened with ± Points…, they go to the board's tile (the one Tab
   * reaches), never the page itself. (Elsewhere they're let go, for the shortcuts.)
   */
  let amountFrom: HTMLElement | null = null;
  function amountDone(box: HTMLInputElement): void {
    const to =
      session.phase === 'board'
        ? amountFrom?.isConnected
          ? amountFrom
          : document.querySelector<HTMLElement>('.play .stage-box .tile[data-clue][tabindex="0"]')
        : null;
    amountFrom = null;
    if (to) to.focus({ preventScroll: true });
    else box.blur();
  }
  /**
   * One window, an RPG or board-game round: the Amount row stays folded (± Points…, in the tools row) until it's
   * opened, by it or a player's number key, or points wait in it (a space's or an object's question put them there),
   * or the keys are in its box (emptied to type other points, it stays till they leave).
   * Picking players there moves and splits the party (or picks who moves), so a pick doesn't open it, and the pad and
   * the minimap keep the room.
   */
  const roundFold = $derived(!dual && (session.phase === 'rpg' || session.phase === 'boardgame'));
  /** ✕ Close: the Amount row folded back (there, its points let go too: they'd hold it open). */
  function foldAmount(): void {
    adjust = false;
    if (roundFold) amount = null;
  }
  // (Folded again as the moment changes: a clue opened, another round.)
  $effect(() => {
    void session.phase;
    void session.currentRound;
    untrack(() => (adjust = false));
  });
  /**
   * The tiebreaker clue: its 🏆 row settles the tie, so the Amount row folds behind ± Points… (opened, it
   * stays open for this tiebreaker).
   */
  let tbPoints = $state(false);
  $effect(() => {
    if (session.phase !== 'tiebreaker') tbPoints = false;
  });

  function toggle(id: string): void {
    selected = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
  }

  function commitScore(id: string, value: string): void {
    // Not a number: the box stays open, saying why (not closed as if the score was set).
    if (setTypedScore(session, id, value, sym)) editingScore = null;
  }

  /** The open clue (round.cat.row), null for none. */
  function clueKey(): string | null {
    const c = session.phase === 'clue' ? session.currentClue : null;
    return c ? `${c.round}.${c.cat}.${c.row}` : null;
  }
  // A clue just opened, or a Daily Double's question showed: the focus goes to the main button (not lost on the tile
  // that went away; and not left in the wager box, where the Enter that showed it would go on to reveal the answer).
  // A partner clue's each step too (who picked it chosen: 🎡 Spin for a partner is on now; its question showing, the
  // clock starting).
  $effect(() => {
    void session.partner?.stage;
    void session.partner?.pickerId;
    if (!clueKey() || ddWager) return;
    queueMicrotask(focusMain);
  });
  // How each player was marked on the open clue (✔ / ✘, or Award / Deduct): on their chip, and the same quick button
  // again isn't taken twice. Only since the clue opened (Play's markSince). (A partner clue knows when it opened, a
  // reload too.)
  // (A question pop-up's: its own, since it came up. The tiebreaker's: this play's, its winner ✔.)
  const marks = $derived(
    popQ
      ? clueMarks(session, askTag(popQ), popQ.at)
      : session.phase === 'tiebreaker'
        ? tbMarks()
        : session.phase === 'clue' && info
          ? clueMarks(session, info.clue.id, partner?.at ?? markSince)
          : {},
  );
  /** The tiebreaker's marks this play (`tb:<tbAt>`: ✘ Wrong's 0 marks, points given there), with its winner's ✔. */
  function tbMarks(): Record<string, { right: boolean; delta: number }> {
    const m = clueMarks(session, tbTag(session), session.tbAt ?? 0);
    const w = tbWinner?.id;
    return w ? { ...m, [w]: { right: true, delta: m[w]?.delta ?? 0 } } : m;
  }
  /** A tied player's chip in the tiebreaker: their mark and ✘ (a wrong answer, no points; their 🏆 is in Who won?). */
  const tbChip = (id: string): boolean => tbTied.length >= 2 && tbTied.some((p) => p.id === id);
  /** The open partner clue is judged: each of the two has a mark on it (an Undo takes that away again). */
  const partnerJudged = $derived(!!partner && partnerVerdict(partner, marks).judged);
  /**
   * A 🤝 partner clue's question (not a steal): ✔ Got it / ✘ Missed give the points, so the Amount row folds behind
   * ± Points…. It opens by itself once a player is picked (1–9) or points were given by hand on this clue (someone
   * but the two marked, or one of the two before the verdict), and stays open for the clue.
   */
  const partnerFold = $derived(!!partner && partner.stage !== 'pick' && !steal);
  const handGiven = $derived.by(() => {
    if (!partnerFold || !partner) return false;
    // (The players of it: the two, or with sides everyone on either.)
    const two = sidesOn(partner) ? [...sideIds(partner).picker, ...sideIds(partner).partner] : [partner.pickerId, partner.partnerId];
    const ids = Object.keys(marks);
    return ids.some((id) => !two.includes(id)) || (!partnerJudged && ids.length > 0);
  });
  /** This play of the partner clue (a tile played again is another). */
  const partnerPlay = $derived(partner ? `${partner.clue}:${partner.at ?? 0}` : null);
  /** The play of a partner clue whose Amount row was opened. */
  let otherFor = $state<string | null>(null);
  const otherPoints = $derived(!!partnerPlay && otherFor === partnerPlay);
  $effect(() => {
    if (partnerFold && (selected.length || handGiven)) untrack(() => (otherFor = partnerPlay));
  });
  /**
   * The Amount row is open: on the board or in a slides round once a player is picked (or ± Points…), so a rules or
   * break slide stays clean; in one window in an RPG or board-game round once opened or with points waiting (roundFold),
   * in a partner clue as above.
   */
  const showAward = $derived(
    scoring &&
      (session.phase === 'board' || session.phase === 'slides'
        ? !!selected.length || adjust
        : roundFold
          ? adjust || amount != null || amountKeys
          : partnerFold
            ? otherPoints || !!selected.length || handGiven
            : session.phase === 'tiebreaker'
              ? tbPoints
              : true),
  );
  /** The folded Amount row's button: ± Points… everywhere (its tooltip says what for: amountTip). */
  const amountFold = '± Points…';
  /** ± Points…'s tooltip: what the points are for here (a partner clue, the tiebreaker, else by hand). */
  const amountTip = $derived(
    partnerFold
      ? 'Points apart from the pair’s (or press a player’s number): ✔ Got it / ✘ Missed give the pair theirs'
      : session.phase === 'tiebreaker'
        ? 'Points as well as the win (🏆 picks the winner)'
        : "Give or take points by hand (or press a player's number)",
  );
  // (A box taken away with the keys in it says no blur.)
  $effect(() => {
    if (!showAward) amountKeys = false;
  });
  /**
   * What went to phones, for the status row: "🤫 card 1 sent to Bob" (card “Clue tip” for a named one), "🤫 2 cards
   * sent" (who, never what).
   */
  const sentNote = $derived.by(() => {
    if (!partner || !info) return '';
    const out = cardSlides(info.clue).flatMap((c, i) => (cardSends(session, partner, c.id).length ? [{ c, n: i + 1 }] : []));
    if (out.length !== 1) return out.length ? `🤫 ${out.length} cards sent` : '';
    const who = sentTo(session, partner, out[0].c.id).map((t) => toName(session, t));
    return `🤫 ${clueCardWords(out[0].c, out[0].n - 1)} sent to ${who.join(', ')}`;
  });
  /** What a partner clue's shares are of: the Amount box (the tile's value, unless the host changed it). */
  const partnerValue = $derived(typeof amount === 'number' && Number.isFinite(amount) ? Math.abs(amount) : (info?.value ?? 0));
  /**
   * A quick ✔ (`got`) or ✘ on a partner clue's player: their part's share, signed ("+$400", "−$200", "$0"); null for
   * anyone else (and on any other clue).
   */
  function quickShare(id: string, got: boolean): string | null {
    if (!partner || !info || popQ) return null;
    // (Misses cost nothing: a missed share takes nothing.)
    const rules = noLoss(partnerRules(info.clue), !got && missFree);
    // (Each for themselves: a ✔ on one of the others is them getting it, the others' share in full.)
    const p = partnerShares(amountMasked ? HIDDEN_WORTH : partnerValue, rules, partner, got, {}, rivalsOn(partner) ? [id] : []).find(
      (x) => x.id === id,
    )?.points;
    return p === undefined ? null : signed(p, sym, amountMasked);
  }
  /** ⏱️'s ✕ where no clock fits (it goes with the countdown): the focus goes on to the main button, as after ✔ / ✘. */
  function clockHidden(): void {
    const a = document.activeElement;
    if (!a || a === document.body) focusMain();
  }
  /** ✔ / ✘ pressed: that button is off now, so the focus goes on to the main button (not lost to the page). */
  function judged(): void {
    void tick().then(() => {
      const a = document.activeElement;
      if (!a || a === document.body || (a as HTMLButtonElement).disabled) focusMain();
    });
  }

  /**
   * The quick ✔/✘ buttons: clue phase only (not on a wheel/dice tile with nothing to judge), and during a Daily Double
   * only for the player who picked it.
   */
  const quickFor = (id: string) =>
    game.settings.deductOnWrong &&
    session.phase === 'clue' &&
    // (A question pop-up over the clue: judged from its menu and Enter, not the clue's buttons.)
    !popQ &&
    !!info &&
    !toolOnly &&
    (session.dd?.stage !== 'question' || session.dd.playerId === id) &&
    // A partner clue's question: only its two (each with their share); in a steal, everyone else (the tile's value).
    (!partner || (partner.stage !== 'pick' && (steal ? !steal.out.includes(id) : quickShare(id, true) !== null)));
  /** On the board and through a clue the chips keep one width (the mark's place, and ✔ / ✘'s, kept where unused). */
  const chipSlots = $derived(session.phase === 'board' || (session.phase === 'clue' && !!info));
  /** The round's largest clue value (0 outside a board round). */
  const topValue = $derived(isBoard(round) ? Math.max(0, ...round.categories.flatMap((c) => c.clues.map((cl, row) => clueValue(round, row, cl)))) : 0);
  /**
   * On the board and in a clue each chip keeps the room its mark and its score can take there, so a ✔ / ✘ never widens
   * it (and the row never wraps anew, shrinking the stage). The mark's: the widest a clue of this round gives
   * ("✘ −$1,000"), in ch (its ✘ and minus are wider than a digit in some fonts: the room a padding would take is
   * theirs). The score's: as wide as it
   * gets the round's largest value away from the score before this clue's marks (so a mark never changes it), with a
   * minus. (A Daily Double's wager can be more: that one may grow.)
   */
  const markCh = $derived(Math.max(7, `✘ −${formatPoints(topValue, sym)}`.length));
  const scoreRoom = (n: number) => (chipSlots && topValue ? `max(70px, ${`−${formatPoints(Math.abs(n) + topValue, sym)}`.length}ch + 16px)` : undefined);
  /** The score button's width, and its edit box's: elsewhere (the Final, Game over…) as wide as the score shown (one
   *  more ch for a minus typed), so clicking it to fix it doesn't widen the chip either. */
  const scoreBox = (p: string) =>
    scoreRoom(score(session, p) - (marks[p]?.delta ?? 0)) ?? `max(70px, ${formatPoints(score(session, p), sym).length + 1}ch + 16px)`;

  /**
   * A chip folded in two (too wide for the panel: a 320px phone, a long name), and the chips' box under the stage held
   * as tall as it: its ✔ / ✘ in sight without scrolling the box, not cut off at the box's usual one row (48px). 0 while
   * no chip folds. (Where it folds is set for the round, so this doesn't change as marks come and go.)
   */
  let playersEl = $state<HTMLElement>();
  let foldedH = $state(0);
  $effect(() => {
    const box = playersEl;
    void session.players.length;
    if (!box) return;
    const measureChips = () => {
      const tallest = Math.max(0, ...[...box.children].map((c) => (c as HTMLElement).offsetHeight));
      // (A chip on one line is 38–44px tall. The box's own 2px padding, above and below: room for a selected chip's ring.)
      foldedH = tallest > 56 ? tallest + 4 : 0;
    };
    measureChips();
    const ro = new ResizeObserver(measureChips);
    for (const c of box.children) ro.observe(c);
    return () => ro.disconnect();
  });

  // ---------- The NEXT cell: one main button ----------
  /**
   * Buzzer mode: the buzzers are closed, nobody answering or picked. (Not while a wheel or dice tile's own tool is up:
   * they're put away until its question shows.)
   */
  const buzzClosed = $derived(buzzing && buzz?.phase === 'closed' && !selected.length);
  /**
   * A tile with no answer step before the host opens its buzzers (U): a pick, by a number or a click, is only a pick, and
   * there's nothing to reset. The row says so, whoever is picked.
   */
  const waitsForU = $derived(buzzing && session.phase === 'clue' && !session.revealed && buzzWaitsForU(info?.clue, buzz));
  /**
   * Someone got the open clue right (the buzzers closed on it, or a ✔ / ＋ Award on it, after a reload too): the answer
   * comes next (🔔 Open the buzzers in the buzzers' row opens them again for the rest).
   */
  const gotIt = $derived(
    (session.phase === 'clue' && (!!buzz?.done || Object.values(marks).some((m) => m.right))) || (session.phase === 'tiebreaker' && !!buzz?.doneBy),
  );
  /** Buzzer mode: every player has missed this clue (only ↺ Reset lets them buzz again): the answer comes next. */
  const allMissed = $derived(buzzing && session.players.length > 0 && session.players.every((p) => buzz?.lockedOut.includes(p.id)));
  /** The answer is on screen: the buzzers stay closed (🙈 Hide answer lets them open again). */
  const answerUp = $derived(buzzAnswerUp(session));
  /**
   * The blue button's step (goon.ts), as the main button: its words and key, its tooltip (what it puts on screen, its
   * keys, how to go on without asking, and what's left first). A click goes through the check.
   */
  const blue = $derived.by((): NextAction | null => {
    const st = goon?.step;
    if (!st) return null;
    const keys = st.key ? `N${st.enterIsNext ? ' or Enter' : ''}` : 'Click it (N says so)';
    const title = st.busy ?? [st.verb.title, keys, mayAsk(st) ? CHECK.shiftClick : '', goon?.first ? `first: ${goon.first}` : ''].filter(Boolean).join(' · ');
    // (◀ Previous turn beside Next turn ▶: another flow step, quiet, never asking.)
    const also = st.also?.map((a): NextAction => ({
      label: a.verb.label,
      ...(a.verb.key ? { key: a.verb.key } : {}),
      ...(a.verb.title ? { title: a.verb.title } : {}),
      run: a.run,
    }));
    return {
      label: st.verb.label,
      ...(st.key ? { key: st.key } : {}),
      title,
      disabled: !!st.busy,
      ...(st.flow ? { flow: st.flow } : {}),
      ...(also?.length ? { also } : {}),
      run: () => goon?.main('main'),
    };
  });
  const next = $derived(blue);
  /**
   * Next: <round> ▶ (leaving a round): the round's name alone, cut short (…) as on RoundNav's ▶ so a long one never
   * widens the cell; the full name is in its tooltip. Else null.
   */
  const nextTo = (label: string): string | null => /^Next: (.+) ▶$/.exec(label)?.[1] ?? null;
  /**
   * The blue button's room while a clue's flow row has its places (and the tiebreaker's): as wide as the widest step it
   * takes there (goon.flowSteps), so as it goes from one to the next the row beside it keeps its places and its words
   * (nothing moves under the pointer).
   */
  const mainRoom = $derived.by((): string[] => {
    const tb = session.phase === 'tiebreaker';
    if (!tb && !(session.phase === 'clue' && info && !setup && !ddWager)) return [];
    return flowSteps(tb, !!slidePos);
  });

  /**
   * An RPG or board-game round under the stage: the main button's cell keeps one width from the round's title card to its
   * play, the widest it takes there (Start the round ▶; a board game's ◀ Previous turn, Skip the turn and 🎲 Roll ▶), and with no blue
   * button too (an RPG round's walking), so the round's box beside it keeps one width and its buttons never jump.
   */
  const cellRoom = $derived.by((): { label: string; key: string }[][] => {
    if (side || (session.phase !== 'rpg' && session.phase !== 'boardgame')) return [];
    const start = [{ label: FLOW.startRound.label, key: 'N' }];
    if (session.phase === 'rpg') return [start];
    return [
      start,
      [
        { label: VERBS.prevTurn.label, key: VERBS.prevTurn.key },
        { label: FLOW.nextTurn.label, key: 'N' },
      ],
      // (The turn's first step and its Skip, side by side: HOST-UX-SPEC 3.2. Longer steps wrap in this room.)
      [
        { label: VERBS.prevTurn.label, key: VERBS.prevTurn.key },
        { label: VERBS.skipTurn.label, key: '' },
        { label: '🎲 Roll ▶', key: 'N' },
      ],
    ];
  });

  // ---------- The stage's menu: what the panel's own rows add ----------
  /** ± Points…: the Amount row, opened, the keys in it. */
  function openAmount(): void {
    if (partnerFold) otherFor = partnerPlay;
    else if (session.phase === 'tiebreaker') tbPoints = true;
    else adjust = true;
    void tick().then(() => amountBox?.focus());
  }
  // The intro's steps, ↩ Put back (keep tile) as it is here (greyed once points were given), the Amount row folded, and the
  // last tile closed to put back.
  offerMenu('flow', () => {
    const out: StageItem[] = [];
    if (session.intro) out.push({ id: 'skipintro', label: VERBS.skipIntro.label, onclick: onskipintro });
    if (session.phase === 'clue' && info)
      out.push({
        id: 'putback',
        label: VERBS.putBack.label,
        disabled: cancelBlocked,
        ...(cancelBlocked ? { hint: 'Points were given for this clue: undo them first, or use ▦ Done ▶ board' } : {}),
        onclick: oncancelclue,
      });
    if (scoring && !showAward) out.push({ label: amountFold, onclick: openAmount });
    if (session.phase === 'board' && !session.intro && lastClosedRef && session.lastClosed) {
      const id = session.lastClosed;
      out.push({ label: `↶ Reopen ${clueNameHere(game, session, lastClosedRef, dual)}`, onclick: () => onreopen(id, true) });
    }
    return out;
  });
  $effect(() => {
    boxMenu = slots.menu;
  });

  /**
   * The open clue's ✔ / ✘ for one player, first in their menu: as their chip's (their share in a partner clue, a steal's
   * words), whether or not the chips show quick buttons (a menu item is no slip of the mouse); greyed for one the clue
   * isn't theirs to judge, or the verdict they already have.
   */
  function verdictsFor(id: string): PlayerVerb[] {
    // The tiebreaker: ✔ crowns a tied player (their 🏆), ✘ marks them wrong with no points.
    if (session.phase === 'tiebreaker') {
      const p = session.players.find((x) => x.id === id);
      if (!p || tbTied.length < 2) return [];
      const tied = tbChip(id);
      const won = tbWinner?.id === id;
      const list = verdictVerbs(p.name, {
        kind: 'clue',
        what: 'tiebreaker',
        gets: tied ? '🏆' : null,
        loses: tied ? '(no points)' : null,
        ...(tied ? {} : { why: `${p.name} isn’t tied for first` }),
        // (Marked wrong, then in again once U opened the buzzers for the tied: a new answer, ✘ again.)
        marked: marks[id]?.right === false && buzzing && buzzedAgain(buzz, id) ? undefined : marks[id]?.right,
        free: false,
        enter: selected.length === 1 && selected[0] === id && !amount,
        right: () => onright(id),
        wrong: () => onwrong(id),
      });
      if (won) {
        list[0] = { ...list[0], hint: `${p.name} won the tiebreaker` };
        list[1] = { ...list[1], disabled: true, hint: `${p.name} won the tiebreaker: another player’s 🏆 changes it` };
      }
      return list as PlayerVerb[];
    }
    // A question pop-up with a worth: ✔ Right / ✘ Wrong at it, first in each player's menu.
    if (popQ) {
      const p = session.players.find((x) => x.id === id);
      if (!p) return [];
      const enter = selected.length === 1 && selected[0] === id && (amount ?? quickValue) === quickValue;
      return verdictVerbs(p.name, {
        kind: 'clue',
        what: 'question',
        gets: popQ.value ? `+${formatPoints(popQ.value, sym)}` : formatPoints(0, sym),
        loses: missLoses(id),
        marked: marks[id]?.right,
        free: missFree,
        enter,
        right: () => onright(id),
        wrong: () => onwrong(id),
      }) as PlayerVerb[];
    }
    if (session.phase !== 'clue' || !info || toolOnly || session.dd?.stage === 'splash' || partner?.stage === 'pick') return [];
    const p = session.players.find((x) => x.id === id);
    if (!p) return [];
    const ddFor = session.dd?.stage === 'question' ? session.dd.playerId : undefined;
    const notTheirs =
      ddFor && ddFor !== id
        ? `Only ${session.players.find((x) => x.id === ddFor)?.name ?? '?'} plays this Daily Double`
        : steal?.out.includes(id)
          ? `${p.name} already had their go at it`
          : partner && !steal && quickShare(id, true) === null
            ? `${p.name} isn’t in this partner clue`
            : '';
    const gets = quickShare(id, true) ?? quickGets;
    const loses = missLoses(id);
    // (Enter and Shift+Enter do these for the one selected, at the clue's value: a partner clue's Enter judges the pair.)
    const enter = selected.length === 1 && selected[0] === id && (!partner || !!steal) && (amount ?? quickValue) === quickValue;
    return verdictVerbs(p.name, {
      kind: partner && !steal ? 'partner' : steal ? 'steal' : 'clue',
      gets: notTheirs ? null : gets,
      loses: notTheirs ? null : loses,
      ...(notTheirs ? { why: notTheirs } : {}),
      marked: marks[id]?.right,
      free: missFree,
      enter,
      right: () => onright(id),
      wrong: () => onwrong(id),
    }) as PlayerVerb[];
  }
  $effect(() => {
    slots.verbs.flow = [verdictsFor];
    playerVerbs = slots.playerVerbs;
  });
</script>

<div
  bind:this={panelEl}
  class="panel"
  data-host-panel
  role="region"
  aria-label="Host controls"
  class:dual
  class:side
  class:final={session.phase === 'final' && !side}
  class:partnerclue={!!partner && !side}
  class:held
  class:keepchips={held && (session.phase === 'end' || session.phase === 'tiebreaker')}
  class:tilebox
  class:quiettools={quietTools}
  class:foldtools={(revealFold || phoneFold || partnerToolsFold) && !toolsOut && !ask}
  class:mediafold={mediaFold && !toolsOut && !ask}
  onpointerdowncapture={(e) => goon?.check && e.target instanceof Element && !e.target.closest('[data-goon], .cover-toggle') && goon.away()}
>
  <!-- What's going on, read out to screen readers as it changes (buttons and hints left out). Its chips on the right. -->
  <div class="status row" data-host-status use:announceChanges bind:this={statusEl}>
    {#if clicknote}
      <!-- Over the line's start, up to its chips and buttons, so nothing in the line moves and the one-window stage keeps
           its size. (Read out by Play when it's said.) -->
      <span
        class="clicknote"
        data-click-note
        data-quiet
        style:width={noteW ? `${noteW}px` : undefined}
        style:bottom={noteH ? 'auto' : undefined}
        style:height={noteH ? `${noteH}px` : undefined}
        title={clicknote.text}
        ><span class="nt" bind:this={noteEl}>{clicknote.text}</span>{#if clicknote.undo}<button
            class="small ghost"
            onclick={clicknote.undo}
            title={clicknote.undoSay?.title ?? 'Takes it back'}>{clicknote.undoSay?.label ?? '↶ Undo'}</button
          >{/if}</span
      >
    {/if}
    {#if session.phase === 'board'}
      <b>{round?.name}</b>
      <!-- (Says where the intro is, and nothing about picking tiles once none are left.) -->
      {#if session.intro}
        {@const intro = session.intro}
        {@const cats = round?.mode === 'board' ? round.categories.length : 0}
        {#if intro.stage === 'categories' && cats}
          {@const how =
            game.settings.roundIntro.categoryReveal === 'auto'
              ? 'they come up on their own'
              : `${clickWord()} the screen${touchScreen.on ? '' : ' (or N)'} for the next`}
          <!-- (The one just revealed is named: it's on stage. The next one never is: in one window this is on stream.) -->
          {@const k = Math.min(intro.revealed, cats)}
          {@const shown = k && round?.mode === 'board' ? categoryLabel(round.categories[k - 1]) : ''}
          <!-- (A long name is cut short, whole in the tooltip and for screen readers: the line stays one line.) -->
          <span class="muted" title="Revealing the categories: {k} of {cats}{shown ? `, ${shown}` : ''} · {how}" use:tinyCut={how}
            >Revealing the categories: {k} of {cats}{#if shown},{' '}<span class="catname">{shown}</span>{/if}
            <span class="hint">· {how}</span></span
          >
        {:else if intro.stage === 'fill'}
          <!-- (Its own words: the title card gave way to the board, and screen readers hear that.) -->
          <span class="muted" title="Round intro: the board comes up · {goOnSay}">Round intro: the board comes up <span class="hint">· {goOnSay}</span></span>
        {:else}
          <span class="muted" title="Round intro · {goOnSay}" use:tinyCut={goOnSay}>Round intro <span class="hint">· {goOnSay}</span></span>
        {/if}
      {:else if done}
        <span class="done">Round complete!</span>
      {:else}
        <!-- (The tile the keys are on, named: Enter opens it. Left out of what's said: the tile says it itself.) -->
        {@const keys = touchScreen.on ? '' : keyTileName ? `Enter opens ${keyTileName} · arrows move` : '(arrows + Enter)'}
        <!-- Who picks, in words, with the round's rule (picker.ts; not a secret: the stage's plate glows for them too), on
             the ★ picker chip: its menu ★ makes another player the picker, ⏭ passes to the next seat (Shift+P), 🏁 rolls
             for it, and says the rule. Nobody yet on a fresh board with two or more players: who picks first, rolled for
             or starred (not in a round played in seat order: its first seat picks). -->
        {@const picker = session.players.find((p) => p.id === session.currentPickerId)}
        {@const policy = pickerPolicy(game, session.currentRound)}
        {#snippet chip(words: string)}{#if onpickermenu}<button
              class="small ghost picker-chip"
              data-picker-chip
              aria-haspopup="menu"
              onclick={onpickermenu}
              title="{words}: ★ another {teams ? 'team' : 'player'} (or click their plate), ★ next seat picks (Shift+P), 🏁 roll-off">★ {words}</button
            >{:else}{words}{/if}{/snippet}
        {#if picker}
          {@const words = pickerSays(game, session) ?? `${picker.name} picks`}
          <span class="muted how" title={`${words} · pick a tile${keys ? ` ${keys}` : ''}`} use:tinyCut
            >{@render chip(words)} · pick a tile{#if keys}{' '}<span class="hint">{keys}</span>{/if}</span
          >
        {:else if policy === 'seat' && session.players.length >= 2}
          <span class="muted how" title="Nobody picks: ★ the first seat picks (Shift+P){keys ? ` · ${keys}` : ''}" use:tinyCut
            >{@render chip('Who picks?')}{#if keys}{' '}<span class="hint">{keys}</span>{/if}</span
          >
        {:else if session.players.length >= 2 && !used.length && policy !== 'seat'}
          <span
            class="muted how"
            title="Who picks first? 🏁 Roll-off: who picks, or ★ a {teams
              ? 'team'
              : 'player'} (right-click them, click their plate, or P then their number){keys ? ` · ${keys}` : ''}"
            use:tinyCut
            >{@render chip('Who picks first?')}{#if onwhofirst}{' '}<button
                class="small ghost"
                data-who-first
                onclick={onwhofirst}
                title="Everyone rolls a die: the highest picks first (O)">🏁 Roll-off: who picks</button
              >{:else}{' '}🏁 Roll-off: who picks{/if}
            <span class="hint"
              >· or ★ a {teams ? 'team' : 'player'}{#if keys}{' '}· {keys}{/if}</span
            ></span
          >
        {:else}
          <span class="muted how" title={keys ? `Pick a tile on the board. ${keys}` : 'Pick a tile on the board.'} use:tinyCut
            >Pick a tile on the board.{#if keys}{' '}<span class="hint">{keys}</span>{/if}</span
          >
        {/if}
      {/if}
      {#if !session.intro && lastClosedRef && session.lastClosed}
        {@const id = session.lastClosed}
        <button
          class="small ghost"
          onclick={() => reopenPicked(id, true)}
          title="The last tile you closed opens again as it was (Ctrl+Z closes it again); one marked as played goes back on the board"
        >
          ↶ Reopen {clueNameHere(game, session, lastClosedRef, dual)}
        </button>
      {/if}
      {#if !session.intro && used.length}
        <!-- A menu, not a list box: on a closed list box, ↓ (to look through it) would put a tile back at once. -->
        <button
          class="small ghost"
          aria-haspopup="menu"
          title="Put a used tile back on the board (or right-click it on the board)"
          onclick={(e) =>
            dropMenu(e, [
              { heading: 'Put back on the board' },
              ...used.map((t) => ({ label: clueNameHere(game, session, t.ref, dual), onclick: () => reopenPicked(t.id) })),
            ])}
        >
          ↩ Put back on the board… ▾
        </button>
      {/if}
    {:else if session.phase === 'clue' && info}
      <b>{categoryLabel(info.category)}</b>
      {#if !valueHidden(session, info.round.id, info.clue)}
        {@const worth = formatPoints(info.value, sym)}
        <span class="val" class:turns={valueNow} data-value-chip title={valueNow ? worth : undefined}>{worth}</span>
      {:else if dual}
        <span class="val" class:turns={valueNow} data-value-chip title={valueAway(info.clue)}>{formatPoints(info.value, sym)} 🙈</span>
      {:else}
        <!-- (As viewers see it, cut at 16 characters, shorter on a phone: the line keeps to one.) -->
        {@const words = valueWords(info.clue)}
        <span
          class="val"
          class:turns={words !== '?'}
          class:unsaid={valueNow && words === '?'}
          data-value-chip
          title="{words === '?' ? '' : `“${words}” · `}Hidden value: 👁 Show value shows it to everyone"><span dir="auto">{clip(words, 16)}</span></span
        >
      {/if}
      {#if valueNow}
        {@const { ref, shown } = valueNow}
        {@const [icon, ...words] = (shown ? VERBS.valueHide : VERBS.valueShow).label.split(' ')}
        {@const [orIcon, ...orWords] = (shown ? VERBS.valueShow : VERBS.valueHide).label.split(' ')}
        <button
          class="ghost small showvalue"
          data-show-value
          onclick={() => showValue(game, session, ref, !shown)}
          title={valueTitle(game, ref, shown, dual)}
          aria-label={words.join(' ')}
          ><span class="either" data-or={orIcon}>{icon}</span><span class="word either" data-or={orWords.join(' ')}>{' '}{words.join(' ')}</span></button
        >
      {/if}
      {#if session.dd?.stage === 'question'}
        {@const dd = session.dd}
        <span class="ddtag">DD {ddHidden ? '📱' : formatPoints(dd.wager ?? 0, sym)}</span>
        <button
          class="ghost small"
          onclick={() => (dd.shown = !dd.shown)}
          title={dual
            ? "Viewers don't see the wager until you show it"
            : ddHidden
              ? 'The wager their phone sent stays hidden here and on the slide until you show it'
              : 'Puts the wager on the slide (viewers can see this window anyway)'}
        >
          {dd.shown ? 'Hide wager' : 'Show wager'}
        </button>
      {/if}
      {#if partner}
        {@const named = (id: string | undefined) => session.players.find((p) => p.id === id)?.name}
        <span class="ddtag partnertag" data-partner-tag
          >🤝 {sidesOn(partner) && partner.partnerId ? sidesText(session, partner) : (named(partner.pickerId) ?? '?')}{sidesOn(partner) && partner.partnerId
            ? ''
            : partner.partnerId
              ? partner.partnerId === partner.pickerId
                ? partner.member
                  ? ` · ${partner.member.name}`
                  : partner.stage === 'pick' && teams
                    ? ' · its own team'
                    : ' · Solo'
                : ` + ${named(partner.partnerId) ?? '?'}`
              : ''}</span
        >
      {/if}
      {#if slidePos && !session.revealed}<span class="slidepos" data-slidepos>Slide {slidePos.at} of {slidePos.of}</span>{/if}
      <span class="muted sep">·</span>
      <!-- (Cut short on a narrow window, never wrapping the line: its tooltip has it whole. Cut to a sliver, it's hidden
           with the "·" before it.) -->
      <span class="say" class:muted={!session.revealed || toolOnly} class:revealed={session.revealed && !toolOnly} title={clueSay} use:tinyCut={clueSay}
        >{#if keyLink && onanswerkey}{@const [before, after] = clueSay.split(KEY_LINK)}{before}<a
            href="#answer-key"
            class="keylink"
            data-answer-key-link
            title="Every clue and answer on a sheet in a window of its own, opened apart from this one: keep that window off your stream"
            onclick={(e) => {
              e.preventDefault();
              // (Clicked with the mouse, it gives the keys back: 1, Enter after checking the sheet awards, as ever, never
              // opening it again. Enter on it, reached with the keys, opens it: see Play's keys.)
              if (e.detail) e.currentTarget.blur();
              onanswerkey();
            }}>{KEY_LINK}</a
          >{after.startsWith(')') ? ')' : ''}<button
            class="small ghost keysave"
            onclick={() => onanswerkey(true)}
            title="Save the answer key as a page to open on your phone or print">📄 Save</button
          >{after.replace(/^\)/, '')}{:else}{clueSay}{/if}</span
      >
      <!-- (A ✍ clue's once its answer is up, as the Final's: the notes may give it away while the players write theirs.
           Till then a held 🫣 Peek reads them, and they're nowhere in the page while it isn't held.) -->
      {#if info.clue.hostNotes && !dual}{#if notesShowNow(clueNotes(session, everyone))}<span
            class="notes"
            title="Host notes (viewers can see them in this window): {info.clue.hostNotes}">📝 {info.clue.hostNotes}</span
          >{:else}{@render notesPeek(info.clue.hostNotes)}{/if}{/if}
    {:else if session.phase === 'final'}
      <!-- (A 💰 wager tile by its own name: mid-board it's no Final.) -->
      {@const wager = wagerTile(session, game)}
      <b>{wager ? wagerTitle(game, session, wager.ref, dual) : finalRound ? finalName(finalRound) : 'Final'}</b>
      {#if session.intro?.stage === 'title'}
        <!-- Its title card is up: viewers don't see the category yet. -->
        <span class="muted" title="Title card · {goOnSay}" use:tinyCut={goOnSay}>Title card <span class="hint">· {goOnSay}</span></span>
      {:else}
        <!-- (Cut short on a narrow window, with the Final's own 🤫 cards' ⚠ chip: its tooltip has it whole.) -->
        {@const step = finalStepText[session.finalStep ?? 'wagers']}
        <span class="muted say" title={step} use:tinyCut={step}>{step}</span>
      {/if}
      <!-- (Once its answer is up: the notes may give it away while the players are still writing theirs.) -->
      {#if finalRound?.hostNotes?.trim() && !dual && !session.intro}{#if notesShowNow(finalNotes(session))}<span
            class="notes"
            title="Host notes (viewers can see them in this window): {finalRound.hostNotes}">📝 {finalRound.hostNotes}</span
          >{:else}{@render notesPeek(finalRound.hostNotes)}{/if}{/if}
    {:else if (session.phase === 'rpg' || session.phase === 'boardgame') && session.intro?.stage === 'title'}
      <b>{round?.name}</b>
      <span class="muted" title="Title card · {goOnSay}" use:tinyCut={goOnSay}>Title card <span class="hint">· {goOnSay}</span></span>
    {:else if session.phase === 'rpg'}
      <b>{round?.name}</b>
      {@const rpgHow = touchScreen.on
        ? 'Move with the pad · tap objects on the stage · drag avatars · drag a box to select several'
        : 'Move with the arrows or the pad (numpad / Alt+arrows) · click objects on the stage · drag avatars · drag a box to select several'}
      {#if unranked.length}
        {@const pending = `🏅 ${rankPending(unranked[0].label)}${unranked.length > 1 ? ` (and ${unranked.length - 1} more)` : ''}`}
        <span class="say" data-rank-pending title={pending} use:tinyCut={pending}>{pending}</span>
      {/if}
      <span class="muted hint" title={rpgHow} use:tinyCut={rpgHow}>{rpgHow}</span>
    {:else if session.phase === 'boardgame'}
      <b>{round?.name}</b>
      {#if raceSay}<span class="say" data-race-finish title={raceSay} use:tinyCut={raceSay}>{raceSay}</span>{/if}
      <span class="muted hint" title={boardHow} use:tinyCut={boardHow}>{boardHow}</span>
    {:else if session.phase === 'slides'}
      <b>{round?.name}</b>
      {#if slidePos}<span class="slidepos" data-slidepos>Slide {slidePos.at} of {slidePos.of}</span>{/if}
      <span class="muted hint" title={slidesHow} use:tinyCut={slidesHow}>{slidesHow}</span>
      {#if round?.mode === 'slides' && round.hostNotes?.trim() && !dual}<span
          class="notes"
          title="Host notes (viewers can see them in this window): {round.hostNotes}">📝 {round.hostNotes}</span
        >{/if}
    {:else if session.phase === 'tiebreaker'}
      <b>Tiebreaker</b>
      {#if slidePos && !answerShowing(session)}<span class="slidepos" data-slidepos>Slide {slidePos.at} of {slidePos.of}</span>{/if}
      <!-- (Who won, by the 🏆 row, then back to the results; points given there may settle it too.) -->
      {@const tbSay = tiebreakLine(session, touchScreen.on)}
      <span class="muted say" title={tbSay} use:tinyCut={tbSay}>{tbSay}</span>
      <!-- (Once its answer is up while the tied type theirs on their phones, as a ✍ clue's; else at once.) -->
      {#if game.tiebreaker?.hostNotes?.trim() && !dual}{#if notesShowNow(tiebreakerNotes(session, tbTyped))}<span
            class="notes"
            title="Host notes (viewers can see them in this window): {game.tiebreaker.hostNotes}">📝 {game.tiebreaker.hostNotes}</span
          >{:else}{@render notesPeek(game.tiebreaker.hostNotes)}{/if}{/if}
    {:else}
      <!-- (Who won and that the show is over, or the tie to settle; cut short on a narrow window, whole in its tooltip.) -->
      {@const said = endLine(session)}
      <b>Game over</b>
      <span class="muted say" title={said} use:tinyCut={said}>{said}</span>
      <span class="muted hint" title={touchScreen.on ? 'Tap a score to fix it' : 'Click a score to fix it'} use:tinyCut>· {clickWord()} a score to fix it</span>
    {/if}
    <!-- A question pop-up's notes, by the one rule: at once, or (typed on the phones) once its answer is up. -->
    {#if popQ?.q.hostNotes?.trim() && !dual}{#if notesShowNow(askedNotes(popQ, !!askTyped))}<span
          class="notes"
          data-asked-notes
          title="Host notes (viewers can see them in this window): {popQ.q.hostNotes}">📝 {popQ.q.hostNotes}</span
        >{:else}{@render notesPeek(popQ.q.hostNotes)}{/if}{/if}
    <!-- One window: a question pop-up's or the tiebreaker's multiple choices, once its answer is up (they mark the right one;
         two windows: the host's info has them). -->
    {#if choicesSay}<span class="notes" data-choices-line title={choicesSay}>{choicesSay}</span>{/if}
    {#if viewersSee.length}
      <!-- One window: the boxes open say viewers can read them (a card's name, never what's on it; the wager as it's
           typed): one chip, always in view, its whole sentence in its tooltip and for screen readers. -->
      <span class="viewers" data-viewers data-quiet title={viewersSee.join(' ')}
        ><span aria-hidden="true">⚠<span class="vw">{' '}Viewers see this</span></span><span class="sr-only">{viewersSee.join(' ')}</span></span
      >
    {/if}
    {#if app.live.cover}<span class="covered">⬛ Viewers see “{coverWords}”</span>{/if}
    {#if app.playUnstored && !app.test}
      <span class="unsaved" title="Storage is full or blocked: the scores aren't being saved, so closing or reloading this window loses them">⚠ Not saving</span
      >
    {/if}
    {#if pickerPending}<span class="pending">{session.phase === 'boardgame' ? 'Whose turn' : 'Picker'}: press 1–{Math.min(9, session.players.length)}</span
      >{/if}
    <span class="spacer"></span>
    {@render phoneChip?.()}
    {#if revealFold || mediaFold || phoneFold || partnerToolsFold}
      {@const rows = revealFold ? 'the reveal rows' : mediaFold ? 'the media rows' : partnerToolsFold ? 'the partner box' : "this moment's controls"}
      <button
        class="small ghost toolsfold"
        aria-expanded={toolsOut}
        aria-controls="host-tools"
        onclick={() => (toolsOut = !toolsOut)}
        title={toolsOut
          ? `Fold the tools row away: ${rows} get its room`
          : `The tools row (🎲 Dice, 🎡 Wheel, 🏁 Roll-off…${phoneFold ? ', ◀ / ▶ rounds' : ''}), folded away so ${rows} ${partnerToolsFold ? 'has' : 'have'} its room`}
        >⋯ Tools</button
      >
    {/if}
    {#if clockFits}
      <TimerControls defaultSeconds={timerDefault} bind:custom={timerSeconds} onstart={ontimerstart} onhidden={clockHidden} />
    {:else}
      <!-- (⏱️'s height kept, not its width: the line is one height at every moment, so nothing under it moves.) -->
      <span class="clockroom" aria-hidden="true"><input tabindex="-1" disabled /></span>
    {/if}
  </div>

  <SoundWarnings {dual} onhelp={onsound} />
  <MediaControls {dual} {game} {session} />
  <!-- (One wrapping line: 💠 Give beside 🙈 Hidden here when both fit, else on a line of its own. A board game zone's screen
       has its 💠 Give on the board game's tools row, by 📺 On screen: BoardHost.) -->
  <div class="here">
    <CoverRow {game} {session} {dual} />
    {#if session.phase !== 'boardgame'}<GiveRow {game} {session} {selected} {dual} {onasktoken} />{/if}
  </div>

  {#if showPlayers}
    <div
      class="players"
      data-host-players
      class:marking={chipSlots}
      bind:this={playersEl}
      style:min-height={foldedH ? `${foldedH}px` : undefined}
      use:scrollMore
    >
      {#each session.players as p, i (p.id)}
        {@const on = selected.includes(p.id)}
        <div
          class="p"
          data-player-row
          class:on
          class:picker={session.phase !== 'end' && session.currentPickerId === p.id}
          class:passed={passedIds.includes(p.id)}
          style:--c={p.color}
          role="group"
          aria-label={p.name}
          data-player-id={p.id}
        >
          {#if scoring}
            <button
              class="sel"
              onclick={() => toggle(p.id)}
              style:background={on ? p.color : undefined}
              style:color={on ? textOn(p.color) : undefined}
              aria-pressed={on}
              title="Toggle (key {i + 1})"
            >
              <!-- (Its number key: none on a touch screen, and the chip's room is better spent there, a 320px phone's
                   chips on one line.) -->
              <span class="key not-touch" class:gone={amountKeys}>{i + 1}</span>
              <span class="who" dir="auto" title={p.name}>{p.name}</span>{@render away(p.id, p.name)}
            </button>
          {:else}
            <span class="sel name"><span class="who" dir="auto" title={p.name}>{p.name}</span>{@render away(p.id, p.name)}</span>
          {/if}
          {#if editingScore === p.id}
            <!-- svelte-ignore a11y_autofocus -->
            <!-- (As wide as the score button it stands in for: opening it moves no other chip.) -->
            <input
              class="score-edit"
              style:width={scoreBox(p.id)}
              type="text"
              inputmode="text"
              autocomplete="off"
              spellcheck="false"
              autofocus
              aria-label="{p.name}’s score"
              value={score(session, p.id)}
              onfocus={(e) => e.currentTarget.select()}
              onkeydown={(e) => {
                if (e.key === 'Enter') commitScore(p.id, e.currentTarget.value);
                // Cancel: stop editing first, so the blur that follows doesn't commit the typed value.
                if (e.key === 'Escape') editingScore = null;
              }}
              onblur={(e) => {
                if (editingScore !== p.id) return;
                commitScore(p.id, e.currentTarget.value);
                // (Clicked away from something that isn't a number: commitScore said so, and the box closes rather than
                // staying open, unfocused, over the score.)
                if (editingScore === p.id) editingScore = null;
              }}
            />
          {:else}
            <!-- (Named for whose it is: on its own, a screen reader would say only "$0".) -->
            <button
              class="score ghost"
              onclick={() => (editingScore = p.id)}
              title="Set this score"
              aria-label="{p.name}’s score: {formatPoints(score(session, p.id), sym)}"
              style:min-width={scoreBox(p.id)}
            >
              {formatPoints(score(session, p.id), sym)}
            </button>
          {/if}
          {#if head}
            {@const v = formatStat(head, statValue(game, session, p.id, head))}
            {@const words = head.symbol ? v : `${head.name} ${v}`}
            <!-- (A digit's room more than it needs: 9 to 10 mid-clue doesn't widen the chip and wrap the row.) -->
            <span class="headnum" data-headline style:min-width="{words.length + 1}ch" title="{head.name}: the plates' big number this round">{words}</span>
          {/if}
          <!-- On the board and during a clue, the mark's place is kept (empty until they're marked), and ✔ / ✘'s where they
               aren't offered (the board, a wheel tile, another player's Daily Double): the chips keep one width, so
               opening a clue never wraps the row and shrinks the stage, and ✔ / ✘ never move under the host's cursor. The
               mark and ✔ / ✘ are one group: on a window too narrow for the whole chip (a 320px phone) they fold under the
               name and score together, inside the panel, never split or past its edge. -->
          {#if chipSlots || quickFor(p.id) || (popQ && marks[p.id]) || tbChip(p.id)}<span class="judge">
              <!-- (A question pop-up's ✔ / ✘ too, once marked, in any round; a tied player's in the tiebreaker.) -->
              {#if chipSlots || popQ || tbChip(p.id)}
                {@const m = marks[p.id]}
                {@const gone = !m && !popQ && passedIds.includes(p.id)}
                <!-- (Passed from their phone: "passed" in the mark's own place, so the chip keeps its width.) -->
                <span class="mark" class:right={m?.right} class:wrong={m && !m.right} class:gone class:empty={!m && !gone} style:min-width="{markCh}ch">
                  {#if m}{m.right ? '✔' : '✘'}{m.delta ? ` ${m.delta > 0 ? '+' : ''}${formatPoints(m.delta, sym)}` : ''}{:else if gone}passed{/if}
                </span>
              {/if}
              {#if quickFor(p.id)}
                <!-- Pressed once on this clue, the same one is off (＋ Award / − Deduct still give or take more on purpose); the
                 other one switches the verdict, a slip fixed (the mark taken back, the new one given: Play's award). -->
                {@const was = marks[p.id]?.right}
                <!-- (A partner clue: each of the two's own share, a ✘ often 0 for the partner.) -->
                {@const prize = rewardNow(p.id)}
                {@const gets = `${quickShare(p.id, true) ?? quickGets}${prize ? ` · ${prize}` : ''}`}
                {@const loses = missLoses(p.id)}
                <button
                  class="small quick right"
                  onclick={() => (onright(p.id), judged())}
                  disabled={was === true}
                  aria-label="Right: {p.name} {gets}"
                  title={was === true
                    ? `${p.name} is marked right on this clue (＋ Give adds more)`
                    : was === false
                      ? `Change to right: ${p.name} ${gets} (the ✘ taken back)`
                      : partner && !steal
                        ? `Got it: ${p.name} only, ${gets} (their share)`
                        : steal
                          ? `Stole it: ${p.name} ${gets}`
                          : `Right: ${p.name} ${gets}`}>✔</button
                >
                <button
                  class="small quick wrong"
                  onclick={() => (onwrong(p.id), judged())}
                  disabled={was === false}
                  aria-label="Wrong: {p.name} {loses}"
                  title={was === false
                    ? `${p.name} is marked wrong on this clue (${missFree ? '✎ Set the score… takes points' : '− Take takes more'})`
                    : was === true
                      ? `Change to wrong: ${p.name} ${loses} (the ✔ taken back)`
                      : partner && !steal
                        ? `Missed: ${p.name} only, ${loses} (their share)`
                        : `Wrong: ${p.name} ${loses}`}>✘</button
                >
              {:else if tbChip(p.id)}
                <!-- (The tiebreaker: ✘ only, a wrong answer with no points; who won is the Who won? row's 🏆.) -->
                {@const won = tbWinner?.id === p.id}
                <!-- (Marked wrong already: not again, unless they buzzed in again once U opened the buzzers for the tied.) -->
                {@const missed = marks[p.id]?.right === false && !(buzzing && buzzedAgain(buzz, p.id))}
                <button
                  class="small quick wrong"
                  onclick={() => (onwrong(p.id), judged())}
                  disabled={missed || won}
                  aria-label="Wrong: {p.name} (no points)"
                  title={won
                    ? `${p.name} won the tiebreaker (another player’s 🏆 changes it)`
                    : missed
                      ? `${p.name} is marked wrong on the tiebreaker (Ctrl+Z takes it back)`
                      : `Wrong: ${p.name}, no points (Shift+Enter)`}>✘</button
                >
              {:else if chipSlots && game.settings.deductOnWrong}
                <!-- (Hidden copies with the same classes: exactly as wide as the real ones.) -->
                <span class="quick-slot" aria-hidden="true" inert>
                  <button class="small quick" tabindex="-1" disabled aria-label="Right">✔</button>
                  <button class="small quick" tabindex="-1" disabled aria-label="Wrong">✘</button>
                </span>
              {/if}
            </span>{/if}
        </div>
      {/each}
    </div>
  {/if}

  <!-- ↩ Put back (keep tile): at the far left of a clue's flow row (the row level with the blue button), quiet, the row's
       width away from ▦ Done ▶ board at its other end. As the row runs out of room its words go, "(keep tile)" first,
       then "Put back" (still named in full): see .pbslot. -->
  {#snippet putBack()}
    {@const keyed = setup && !!partner}
    <span class="pbslot" class:keyed>
      <button
        class="ghost putback"
        data-flow="putback"
        onclick={oncancelclue}
        disabled={cancelBlocked}
        title={cancelBlocked
          ? 'Points were given for this clue: undo them first, or use ▦ Done ▶ board'
          : setup
            ? 'Shift+Esc (or Esc): the question never showed, so the tile stays on the board'
            : VERBS.putBack.title}
        >{putBackWords[0]}<span class="w1">{putBackWords[1]}</span><span class="w2">{putBackWords[2]}</span>{#if keyed}{' '}<kbd aria-hidden="true"
            >{VERBS.putBack.key}</kbd
          >{/if}</button
      >
    </span>
  {/snippet}

  <!-- The flow row's other places, at its right end beside the blue button, each kept while it's unused, so nothing moves
       as the clue goes on: ◀ Slide (with more than one question slide), 👁 Reveal answer while the blue button is still a
       slide, then the end place: ▦ Done ▶ board, a quiet skip while the blue button reveals (it asks first as the blue
       one would: goon.flowDone), and 🙈 Hide answer there once the answer is up (the tiebreaker's: ↩ Back to results).
       The blue button's own step is never here. As the row runs out of room their words go (see .slots): their signs,
       still named in full. -->
  {#snippet flowEnd()}
    {#if (session.phase === 'clue' && info && !setup) || session.phase === 'tiebreaker'}
      {@const tb = session.phase === 'tiebreaker'}
      {@const up = tb ? answerShowing(session) : session.revealed}
      <span class="slots" class:paged={!!slidePos} data-flow-slots>
        {#if slidePos}
          {#if !up}
            <button class="ghost back-slide" data-flow="pager" onclick={() => onslide(-1)} disabled={slidePos.at <= 1} title={VERBS.prevSlide.title}
              >{@render iconWord(VERBS.prevSlide.label)}</button
            >
          {:else}
            {@render kept(VERBS.prevSlide.label)}
          {/if}
          {#if !up && !noReveal && !toolFirst && next?.flow !== 'reveal'}
            <button class="ghost" data-flow="reveal" onclick={onreveal} title={VERBS.reveal.title}>{@render iconWord(VERBS.reveal.label)}</button>
          {:else}
            {@render kept(VERBS.reveal.label)}
          {/if}
        {/if}
        <span class="endcell">
          <!-- (Its room: the wider of its two, so what's left of it never moves.) -->
          <span class="sizer" aria-hidden="true" inert>
            <button class="ghost" tabindex="-1">{@render iconWord(tb ? FLOW.backToResults.label : VERBS.done.label)}</button>
            <button class="ghost" tabindex="-1">{@render iconWord(VERBS.hide.label)}</button>
          </span>
          {#if up && !noReveal}
            <button class="ghost" data-flow="reveal" onclick={onreveal} title={VERBS.hide.title}>{@render iconWord(VERBS.hide.label)}</button>
          {:else if tb}
            <!-- (A skip, while the blue button reveals: it asks first while nobody has won it, as the blue one would.) -->
            <button class="ghost done-board" data-flow="done" onclick={() => (goon ? goon.flowDone() : ontiebreakerdone())}
              >{@render iconWord(FLOW.backToResults.label)}</button
            >
          {:else if !(toolOnly && app.live.overlay) && next?.flow !== 'done'}
            <!-- (A wheel/dice tile with nothing to ask has one way out: the blue ▦ Done ▶ board.) -->
            <button class="ghost done-board" data-flow="done" onclick={() => (goon ? goon.flowDone() : onback())} title={VERBS.done.title}
              >{@render iconWord(VERBS.done.label)}</button
            >
          {/if}
        </span>
      </span>
    {:else if session.phase === 'slides' && slidePos}
      <!-- (Beside the blue Next slide ▶: the slides' pager.) -->
      <button class="ghost" data-flow="pager" onclick={() => onslide(-1)} disabled={slidePos.at <= 1} title={VERBS.prevSlide.title}
        >{VERBS.prevSlide.label}</button
      >
    {/if}
  {/snippet}

  <!-- An unused place in the flow row: its button, unseen, so the others keep theirs. -->
  {#snippet kept(label: string)}<span class="kept" aria-hidden="true" inert><button class="ghost" tabindex="-1">{@render iconWord(label)}</button></span
    >{/snippet}

  <!-- A button's sign, then its words (the words go on a narrow window: see .word). -->
  <!-- One window: a question's 📝 notes while they wait (hostnotes.ts), read by holding 🫣 Peek; not in the page till then
       (no tooltip, nothing for screen readers), as they may give the answer away. -->
  {#snippet notesPeek(notes: string)}<span class="notes" class:waiting={!notesHeld} data-notes-peek
      >📝 <Peek
        mode="hold"
        bind:on={notesHeld}
        what="Hold to read your 📝 host notes (🫣 Peek)"
        title="Hold to read your 📝 host notes: they wait till the answer is up, and viewers see them too while you hold it"
      />{#if notesHeld}{' '}{notes}{/if}</span
    >{/snippet}
  {#snippet iconWord(label: string)}{label.slice(0, label.indexOf(' '))} <span class="word">{label.slice(label.indexOf(' ') + 1)}</span>{/snippet}

  {#snippet away(id: string, name: string)}
    {#if phoneAwaySince(id) !== null}
      <span class="away" data-phone-away={id} role="img" aria-label="{name}’s phone is offline" title="{name}’s phone is offline (the 📱 chip lists the phones)"
        >📵</span
      >
    {/if}
  {/snippet}

  <!-- What this moment needs (it changes) on the left; the one main button in the NEXT cell on the right. -->
  <!-- The tool on the stage's box (its spin or roll, what it came to, its score cards): on top, but a board game's own
       dice or wheel under its turn box, and in an RPG round beside the pad, with the object's card. -->
  {#snippet toolBox()}<ToolsControls {game} {session} {selected} {dual} onclose={oncloseoverlay} onaway={ontoolaway} ring={goon?.ring === 'toolslot'} />
    <!-- A ✍ question pop-up's typed answers, under its box (nothing over it). -->
    {#if askTyped && !app.live.overlay}
      {@const a = askTyped}
      {@const ans = session.remote?.answers?.id === answerRoundId(session, askTag(a)) ? session.remote.answers : undefined}
      <AnswersHost
        {session}
        {dual}
        players={session.players.filter((p) => !a.who?.length || a.who.includes(p.id)).map((p) => p.id)}
        answers={ans?.seats ?? {}}
        clueId={askTag(a)}
        phones={answerPhones}
        {teams}
        open={!a.revealed && !ans?.locked}
        onjudge={onaskjudge}
        answerUp={!!a.revealed}
        choices={usableChoices(a.q.choices)}
        note={choicesNote}
        onjudgeall={onaskjudgeall}
        onwall={onanswerwall}
        worth={amountMasked ? '?' : formatPoints(Math.abs(amount ?? a.value ?? 0), sym)}
        loses={missFree ? formatPoints(0, sym) : ''}
      />
    {/if}
    <!-- A question pop-up's own 🤫 cards (its Question's): sent only by a press, until it's put away. -->
    {#if popQ?.q.cards?.length && !app.live.overlay}
      {#key popQ.id}<TileCards {game} {session} asked={popQ} ontakeback={oncardtakeback} />{/key}
    {/if}{/snippet}

  <div class="act">
    <!-- (data-more while its rows scroll on below its foot: see .action's cue.) -->
    <div class="action" data-host-action use:scrollMore>
      {#if (app.live.overlay || askedUp(session)) && !moverUp && session.phase !== 'rpg'}
        <div class="mode-host tools">{@render toolBox()}</div>
      {/if}

      <!-- 🤫 Cards an action's button offered: each goes only when you press its 📤 Send. Under what offered it (a board
           game's landing box, a space's or an RPG object's card, the tool's box) while that's on screen; here, the rest. -->
      <CardOffers {game} {session} {dual} />

      {#if ddWager}
        {#key info?.clue.id}
          <DDControls
            {game}
            {session}
            {dual}
            bind:override={wagerLimitsOff}
            phones={wagerPhones}
            phoneNote={wagerNote}
            onshow={() => goon?.main('enter')}
            oncancel={oncancelclue}
            lead={putBack}
          />
        {/key}
      {/if}

      {#if partner && info}
        {#key info.clue.id}
          <PartnerControls
            {game}
            {session}
            clue={info.clue}
            {dual}
            value={partnerValue}
            worthHidden={amountMasked}
            {marks}
            onspin={onpartnerspin}
            onclock={onpartnerclock}
            ontakeback={onpartnertakeback}
            {oncardtakeback}
            onmemberspin={onpartnermemberspin}
            onjudge={onpartnerjudge}
            ring={goon?.ring}
            {clockSecs}
            {selected}
            onpick={(id) => (selected = [id])}
            {answerPhones}
          />
        {/key}
      {/if}

      <!-- A tile's own 🤫 cards (any tile but a partner clue, whose 📤 Hand out the cards list has them, or which plays as a
           normal clue tonight: its cards are for partners): sent only by a press. -->
      {#if session.phase === 'clue' && info && !partner && info.clue.type !== 'partner' && cardSlides(info.clue).length}
        {#key info.clue.id}
          <TileCards {game} {session} clue={info.clue} ontakeback={oncardtakeback} ring={goon?.ring} />
        {/key}
      {/if}

      {#if everyone && info}
        <div class="mode-host">
          <AnswersHost
            {session}
            {dual}
            players={session.players.map((p) => p.id)}
            answers={session.remote?.answers?.id === answerRoundId(session, info.clue.id) ? session.remote.answers.seats : {}}
            clueId={info.clue.id}
            phones={answerPhones}
            {teams}
            open={!session.revealed && !session.remote?.answers?.locked}
            onjudge={onanswerjudge}
            choices={usableChoices(info.clue.choices)}
            note={choicesNote}
            onjudgeall={onanswerjudgeall}
            onwall={onanswerwall}
            enterJudges={!selected.length}
            ring={goon?.ring === 'judgeall'}
            worth={amountMasked ? '?' : formatPoints(Math.abs(amount ?? info.value ?? 0), sym)}
            loses={missFree ? formatPoints(0, sym) : ''}
          />
        </div>
      {/if}

      <!-- (Not while its title card is up: the category isn't on screen yet.) -->
      {#if session.phase === 'final' && session.intro?.stage !== 'title'}
        <div class="mode-host">
          <FinalControls
            {game}
            {session}
            {dual}
            armed={finishArmed}
            bind:override={wagerLimitsOff}
            phones={wagerPhones}
            phoneNote={wagerNote}
            typed={finalTyped}
            {answerPhones}
            {answersNote}
            {choicesNote}
            {onshowanswer}
            onshown={onfinalshown}
            onstep={onfinalstep}
            {onreveal}
            {onjudge}
            ongo={(by) => goon?.main(by)}
            ring={goon?.ring}
            onback={onbackfromfinal}
            {onslide}
            {oncardtakeback}
          />
        </div>
      {/if}

      {#if session.phase === 'boardgame'}
        <div class="mode-host bgame" use:scrollMore>
          <BoardHost
            {game}
            {session}
            bind:selected
            bind:steps={bgSteps}
            bind:space={bgSpace}
            {dual}
            {side}
            ring={goon?.ring}
            mover={moverUp ? toolBox : undefined}
            onhistory={() => onlog({ all: true })}
            {onwhofirst}
            {onasktoken}
          />
        </div>
      {/if}

      {#if session.phase === 'rpg'}
        <div class="mode-host" use:scrollMore>
          <RpgHost
            {game}
            {session}
            bind:selected
            bind:object={rpgObject}
            bind:selectedObjects={rpgSelObjects}
            again={rpgAgain}
            onclear={onrpgclear}
            bind:mapOpen={rpgMap}
            bind:mapSend={rpgMapSend}
            bind:ask={rpgAsk}
            {dual}
            tools={app.live.overlay || askedUp(session) ? toolBox : undefined}
            onhistory={() => onlog({ all: true })}
          />
        </div>
      {/if}

      {#if session.phase === 'end'}
        <div class="mode-host"><EndControls {game} {session} {onrolloff} {ontiebreaker} {oncowinners} onback={onbackfromend} {onrematch} {sample} /></div>
      {/if}

      <!-- The row's own quiet buttons (the intro's skip, the folded Amount row), after the Amount row's or as a row's start. -->
      {#snippet rowOwn()}
        {#if session.intro}
          <button class="ghost" onclick={onskipintro}>{VERBS.skipIntro.label}</button>
        {/if}
        {#if scoring && !showAward && !roundFold}
          <!-- (The keys go to the Amount box: the points are typed first, then who gets them. In a partner clue ✔ Got it /
               ✘ Missed give them: this is for anyone else.) -->
          <button class="ghost" aria-expanded="false" onclick={openAmount} title={amountTip}>{amountFold}</button>
        {/if}
      {/snippet}
      {#snippet buzzRow()}
        <!-- Buzzer mode: the first one in answers, the others are locked out until the buzzers open again. The buzzers'
             own things go together on a row of their own above the Amount row, one height whatever it says (the stage
             doesn't resize as people buzz or the slides change): how they stand, who buzzed, ⏭ Ann passes, → Next in line,
             the order, then ↺ Reset at the end. -->
        <div class="row buzzrow" data-buzzrow>
          {#if phonesDown && !selected.length && buzz?.phase !== 'answering'}
            <span class="phones-down" role="status">{phonesDown}</span>
          {:else if phonesPaused && !selected.length && buzz?.phase !== 'answering'}
            <span class="phones-down" role="status" data-phones-paused>⏸ Buzzers paused under the cover: phones can’t buzz till it comes off (K)</span>
          {/if}
          {#if tieNames}
            <span class="tie" role="status">Tie: {tieNames}</span>
            {#if onrolltie}
              <button class:ring={goon?.ring === 'rolltie'} data-box="rolltie" onclick={onrolltie} title="{VERBS.rollForIt.key}: {VERBS.rollForIt.title}"
                >{VERBS.rollForIt.label} <kbd aria-hidden="true">{VERBS.rollForIt.key}</kbd></button
              >
            {/if}
            <span class="muted hint">{touchScreen.on ? 'or tap one' : `or pick one (1–${pickN})`}</span>
          {:else if waitsForU}
            <span class="muted hint" data-buzz-waits
              >Buzzers off on this tile until you open them {touchScreen.on
                ? '(🔔) · a tap only picks a player'
                : `(U) · 1–${pickN} only picks a player, 0 lets go`}</span
            >
          {:else if answerUp && !selected.length}
            <span class="muted hint">Answer on screen: the buzzers stay closed (🙈 Hide answer to open them again)</span>
          {:else if allPassed}
            <span class="passed-all" role="status">Everyone passed: {afterBuzz}, or ↺ Reset to let them all buzz again</span>
          {:else if buzz?.phase === 'armed' && !selected.length}
            <!-- (Once anyone has passed, their names get this hint's room.) -->
            {#if !phonesDown && !phonesPaused && !passNames}
              <span class="muted hint">🔔 Buzzers open: the fastest phone answers ({touchScreen.on ? 'or tap a player' : `1–${pickN} picks by hand`})</span>
            {/if}
          {:else if buzzClosed && gotIt}
            <span class="muted hint"
              >{session.phase === 'tiebreaker'
                ? '🏆 Won: the buzzers are closed (another 🏆 changes it)'
                : `✔ Answered: ${afterBuzz}, or 🔔 open the buzzers again`}</span
            >
          {:else if buzzClosed && allMissed}
            <span class="muted hint">Everyone missed: {afterBuzz}, or U / ↺ Reset lets them all buzz again</span>
          {:else if buzz?.phase === 'lobby' && !selected.length}
            <!-- A wheel or dice tile's own tool is up: its question isn't on screen yet (or it has none: the tool is all). -->
            <span class="muted hint"
              >{toolOnly ? `Nothing to buzz on: this tile is just its ${toolName}` : `The buzzers wait for the question (after the ${toolName})`}</span
            >
          {:else if buzzClosed}
            <span class="muted hint">{touchScreen.on ? 'Buzzers closed (tap a player to pick them)' : 'Buzzers closed (number keys still pick)'}</span>
          {/if}
          {#if lockedNames}<span class="muted hint">Missed: {lockedNames}</span>{/if}
          {#if passNames && !allPassed}
            {@const passText = `Passed ${passedIds.length} of ${session.players.length}: ${passNames}`}
            <span class="muted hint passed" title={passText}>{passText}</span>
          {/if}
          {@render buzzExtra?.()}
          <span class="spacer"></span>
          <!-- Closed: they open on U, here (after a right answer, for the rest; on a tile that waits for U, with someone picked
               too). -->
          {#if (buzzClosed || waitsForU) && !answerUp && !tieNames && !allMissed && !(session.phase === 'tiebreaker' && gotIt)}
            <button class:ring={goon?.ring === 'buzzers'} data-box="buzzers" onclick={openBuzzers} title={VERBS.openBuzzers.title}
              >{VERBS.openBuzzers.label} <kbd aria-hidden="true">U</kbd></button
            >
          {/if}
          <!-- (Not while they're put away for the tile's own tool: nobody can buzz yet. Nor with the answer on screen, nor on a
               tile that waits for U: there's nothing to reset.) -->
          {#if buzz?.phase !== 'lobby' && !answerUp && !waitsForU}
            <button class="ghost small" onclick={() => onopenbuzzers?.(true)} title={VERBS.resetBuzzers.title}>{VERBS.resetBuzzers.label}</button>
          {/if}
        </div>
      {/snippet}
      <!-- The tiebreaker clue: who won it, the tied players only. One click settles the tie with no points, as ＋ Award
           with 0 does (another 🏆 changes it; Ctrl+Z takes it back). With one of them selected (their number), theirs takes
           Enter while the Amount row is folded. -->
      {#if tbTied.length >= 2}
        <div class="row tbwho" data-tb-who role="group" aria-label="Who won the tiebreaker?">
          <span class="muted">Who won?</span>
          {#each tbTied as p (p.id)}
            {@const won = tbWinner?.id === p.id}
            {@const k = session.players.findIndex((x) => x.id === p.id) + 1}
            {@const enter = !showAward && !won && selected.length === 1 && selected[0] === p.id}
            <button
              aria-pressed={won}
              data-player-id={p.id}
              onclick={() => ontiebreakwin(p.id)}
              title={won
                ? `${p.name} won the tiebreaker (another 🏆 changes it)`
                : `${p.name} won the tiebreaker: no points, the tie is settled${k <= 9 ? ` (or press ${k}, then Enter)` : ''}`}
              >🏆 {p.name}{#if enter}{' '}<kbd aria-hidden="true">⏎</kbd>{/if}</button
            >
          {/each}
        </div>
      {/if}
      <!-- (The ✍ tiebreaker: the tied players' typed answers, under Who won?: ✔ crowns, as their 🏆; ✘ is a 0 mark.) -->
      {#if tbTyped && tbTied.length >= 2}
        {@const ans = session.remote?.answers?.id === tiebreakerRoundId(session) ? session.remote.answers : undefined}
        <div class="mode-host">
          <AnswersHost
            {session}
            {dual}
            players={tbTied.map((p) => p.id)}
            answers={ans?.seats ?? {}}
            clueId={tbTag(session)}
            phones={answerPhones}
            {teams}
            open={!session.tiebreakerRevealed && !ans?.locked}
            answerUp={!!session.tiebreakerRevealed}
            won={tbWinner?.id ?? null}
            oneWinner
            onjudge={ontbjudge}
            choices={usableChoices(game.tiebreaker?.choices)}
            note={choicesNote}
            onjudgeall={ontbjudgeall}
            worth={formatPoints(0, sym)}
          />
        </div>
      {/if}
      <!-- The tiebreaker's own 🤫 cards: to the tied players only, sent only by a press, until ↩ Back to results. -->
      {#if session.phase === 'tiebreaker' && tbTied.length >= 2 && game.tiebreaker?.cards?.length}
        {#key tbTag(session)}<TileCards {game} {session} tied={tbTied.map((p) => p.id)} ontakeback={oncardtakeback} />{/key}
      {/if}
      <!-- (Phone buzzers on the tiebreaker: the tied players' buzzers, under Who won?, whether or not ± Points… is open.) -->
      {#if buzzing && session.phase === 'tiebreaker' && !showAward}{@render buzzRow()}{/if}
      <!-- The flow row, level with the blue button: in a clue ↩ Put back (keep tile) at its far left, the clue's other flow
           steps at its right end (see flowEnd); the Amount row is it while that's open (below). On PARTNER UP! ↩ Put back
           alone (a Daily Double's splash has its own row for it: the ⭐ box's Wager row, its whole room). -->
      <!-- (Not for a folded Amount row alone in an RPG or board-game round: its ± Points… is in the tools row.) -->
      <!-- 🏅 Rank: the Amount row's place (the folded one's too), one line at its height. -->
      {#snippet rankSlot()}
        <div class="row award rankrow" class:flowrow={session.phase === 'clue'} data-flowrow data-rank-row role="group" aria-label="🏅 Rank">
          {@render rankRow?.()}
        </div>
      {/snippet}
      {#if rankRow && !showAward}
        {@render rankSlot()}
      {:else if !showAward && (session.intro || (session.phase === 'clue' && !ddWager) || session.phase === 'tiebreaker' || session.phase === 'slides' || (scoring && !roundFold))}
        <div class="row flow" class:flowrow={session.phase === 'clue' || session.phase === 'tiebreaker'} data-flowrow>
          {#if session.phase === 'clue' && info}{@render putBack()}{/if}
          {@render rowOwn()}
          <span class="spacer"></span>
          {@render flowEnd()}
        </div>
      {/if}
      {#if showAward}
        {#if buzzing}{@render buzzRow()}{/if}
        {#if rankRow}
          {@render rankSlot()}
        {:else}
          <div class="row award" data-award-row class:flowrow={session.phase === 'clue' || session.phase === 'tiebreaker'} data-flowrow>
            {#if session.phase === 'clue' && info}{@render putBack()}{/if}
            <!-- (A phone on its side, in the column beside the stage: the word is the box's placeholder instead.) -->
            <label class="check">
              <span class="amt">Amount</span>
              <input
                type="number"
                min="0"
                bind:value={() => (ddHidden || amountMasked ? null : amount), typeAmount}
                placeholder={ddHidden ? 'hidden' : amountMasked ? '?' : side && !dual ? 'Amount' : undefined}
                bind:this={amountBox}
                onfocus={(e) => {
                  amountKeys = true;
                  amountFrom = e.relatedTarget instanceof HTMLElement && e.relatedTarget.matches('.tile[data-clue]') ? e.relatedTarget : null;
                }}
                onblur={() => ((amountKeys = false), (amountFrom = null))}
                onkeydown={(e) => {
                  // Give the keys back to the shortcuts afterwards, so the next "2" selects a player instead of typing.
                  // (Its Enter goes no further: given back to a tile, it would open it.)
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    // The points typed first (± Points…): who gets them next.
                    if (!pressed.length && amountMasked)
                      hint(
                        `Now ${touchScreen.on ? 'tap' : 'pick'} who ${e.shiftKey ? 'loses' : 'gets'} the tile’s value${
                          touchScreen.on ? `, then ${e.shiftKey ? '− Take' : '＋ Give'}` : ` (1–${pickN}), then ${e.shiftKey ? 'Shift+Enter' : 'Enter'}`
                        }`,
                      );
                    else if (!pressed.length && amount && !ddHidden)
                      hint(
                        touchScreen.on
                          ? `Now tap who ${e.shiftKey ? 'loses' : 'gets'} ${e.shiftKey && missFree ? formatPoints(0, sym) : `${e.shiftKey ? '−' : '+'}${formatPoints(Math.abs(amount), sym)}`}, then ${e.shiftKey ? '− Take' : '＋ Give'}`
                          : `Now pick who ${e.shiftKey ? 'loses' : 'gets'} ${e.shiftKey && missFree ? formatPoints(0, sym) : `${e.shiftKey ? '−' : '+'}${formatPoints(Math.abs(amount), sym)}`} (1–${pickN}), then ${e.shiftKey ? 'Shift+Enter' : 'Enter'}`,
                      );
                    else onaward(e.shiftKey ? -1 : 1);
                    amountDone(e.currentTarget);
                  } else if (e.key === 'Escape') amountDone(e.currentTarget);
                }}
              />
            </label>
            <!-- The green and red buttons' text: the name apart (in full in its tooltip, and in the button's name for screen
               readers), so a crowded row cuts it short instead of wrapping: see .named. The head holds both jobs' words in
               one cell, the other one unseen, so the button keeps its width when the job flips: see .job. -->
            {#snippet scoreText(l: { head: string; other: string; tail: string }, key: string)}
              <span class="job"><span>{l.head}</span><span class="other" aria-hidden="true">{l.other}</span></span>{#if pickedName}<span
                  class="who"
                  dir="auto"
                  title={pickedName}>{pickedName}</span
                >{/if}{l.tail}
              <kbd aria-hidden="true">{key}</kbd>
            {/snippet}
            <!-- (Green, never blue: the main button is the panel's one blue.) -->
            <button
              class="good named"
              data-award-give
              data-job={job}
              disabled={!canAward}
              onclick={() => onaward(1)}
              title={canAward ? awardTitle : awardWhyNot}
              aria-label={awardLabel.text}
            >
              {@render scoreText(awardLabel, '⏎')}
            </button>
            <button
              class="bad named"
              data-award-take
              data-job={job}
              disabled={!canAward || (session.phase === 'tiebreaker' && !amount)}
              onclick={() => onaward(-1)}
              title={canAward ? deductTitle : awardWhyNot}
              aria-label={deductLabel.text}
            >
              {@render scoreText(deductLabel, '⇧⏎')}
            </button>
            <!-- (Buzzer mode: the buzzers' own things are on their row, above.) -->
            {#if selected.length && !buzzing}
              <!-- (Just ✕ on a narrow window, so the row stays one line: see the media query. An RPG round's is the RPG box's
                 selection line's Clear selection, for players and objects at once: not two.) -->
              {#if session.phase !== 'rpg'}
                <button class="ghost clear" onclick={() => (selected = [])} title="Clear selection (Esc)" aria-label="Clear selection"
                  ><span class="word">Clear selection</span><span class="x" aria-hidden="true">✕</span></button
                >
              {/if}
              <!-- (An RPG or board-game round's row folds back with players picked too: picking doesn't open it there.) -->
              {#if roundFold}
                <button class="ghost" onclick={foldAmount} title="Fold the Amount row back (± Points… opens it)">✕ Close</button>
              {/if}
            {:else if session.phase === 'board' || roundFold}
              <!-- (It folds the row back: ± Points….) -->
              <button class="ghost" onclick={foldAmount} title="Fold the Amount row back (± Points… opens it)">✕ Close</button>
            {:else if !toolOnly && !buzzing}
              <!-- (In the tiebreaker this row is for points: its 🏆 row settles the tie.) -->
              <!-- (On a touch screen no keys: who to tap (a clue's chips, the RPG's or board game's players on the stage). Up to
                 1000px wide not even that: it would be cut to "T…".) -->
              {@const pickHint = touchScreen.on
                ? `Tap who ${session.phase === 'tiebreaker' ? 'gets them' : pickWho}`
                : session.phase === 'tiebreaker'
                  ? `Pick who gets them (1–${pickN})`
                  : `Pick who ${pickWho} (1–${pickN}, 0 for everyone)`}
              <span class="muted hint pick-hint" title={pickHint}>{pickHint}</span>
            {/if}
            <span class="spacer"></span>
            {@render rowOwn()}
            {@render flowEnd()}
          </div>
        {/if}
      {/if}
    </div>

    {#if next}
      {@const n = next}
      <div class="next" class:turn={session.phase === 'boardgame'}>
        <!-- A board game's turn: what the move owes, a line per space, above the blue button that runs it (HOST-UX-SPEC
             3.2). -->
        {#if session.phase === 'boardgame' && !boardEdit.on}<OwedList {game} {session} bind:selected {dual} />{/if}
        <!-- Its quiet companions first (◀ Previous turn, Skip), then the one main button (quiet while the strip asks). With
             the check open over it, it says so to screen readers: the check is what it opened. -->
        {#each n.also ?? [] as a (a.label)}
          <button class="also" data-next-also disabled={a.disabled} onclick={() => a.run()} title={a.title ?? a.key}>
            {a.label}{#if a.key}
              <kbd aria-hidden="true">{a.key}</kbd>{/if}
          </button>
        {/each}
        <span class="mainroom">
          <!-- (Its room in a clue: the widest of its steps there, so the flow row beside it never moves: see mainRoom.) -->
          {#if mainRoom.length}
            <span class="sizer" aria-hidden="true" inert>
              {#each mainRoom as l (l)}<button tabindex="-1">{l} <kbd aria-hidden="true">N</kbd></button>{/each}
            </span>
          {/if}
          <button
            class:primary={!ask}
            class:ring={goon?.ring === 'main'}
            data-next
            data-flow={n.flow}
            disabled={n.disabled}
            aria-expanded={goon?.check ? 'true' : undefined}
            aria-controls={goon?.check ? 'goon-check' : undefined}
            onclick={(e) => clickNext(e, n)}
            title={n.title ?? n.key}
          >
            {#if nextTo(n.label)}Next: <span class="nm">{nextTo(n.label)}</span> ▶{:else}{n.label}{/if}{#if n.key}
              <kbd aria-hidden="true">{n.key}</kbd>{/if}
          </button>
        </span>
      </div>
    {/if}
    {#if cellRoom.length}
      <!-- (The cell's room in an RPG or board-game round: see cellRoom. Unseen, no height.) -->
      <span class="cellroom" aria-hidden="true" inert>
        {#each cellRoom as row, i (i)}<span
            >{#each row as b (b.label)}<button tabindex="-1"
                >{b.label}{#if b.key}
                  <kbd aria-hidden="true">{b.key}</kbd>{/if}</button
              >{/each}</span
          >{/each}
      </span>
    {/if}
  </div>

  <!-- The tools, then the round's navigation (quiet; leaving a round asks), away from the main cell. (In one window, out
       of the keys' reach while the strip lies over it: nothing out of sight is pressed.) -->
  <div class="row toolsrow" data-tools-row id="host-tools" inert={!!ask && !dual}>
    {@render tools?.()}
    <!-- One window, an RPG or board-game round: the folded Amount row's ± Points…, here (no row of its own: the
         round's box keeps that room). -->
    {#if roundFold && scoring && !showAward}
      <button
        class="ghost"
        aria-expanded="false"
        data-adjust-score
        onclick={openAmount}
        title="Give or take points by hand (or press a player's number): the Amount row opens above">{amountFold}</button
      >
    {/if}
    <!-- (A Final's title card too: a way back from it without putting its category on stream.) -->
    {#if session.phase === 'board' || session.phase === 'rpg' || session.phase === 'boardgame' || session.phase === 'slides' || (session.phase === 'final' && session.intro?.stage === 'title')}
      <span class="spacer"></span>
      <!-- Fresh per round, so its click guard also covers the second half of a double-click on "Yes". -->
      {#key session.currentRound}
        <RoundNav {game} {session} onprev={onprevround} onnext={onnextround} ongoto={ongotoround} {unranked} ring={goon?.ring === 'wayout'} />
      {/key}
    {/if}
  </div>

  {#if ask}
    <!-- Confirmations: one strip across the panel, right above the fixed bar (never squeezed into a row of buttons). In a
         single window it lies over the tools row (and what's above it, if it needs more), so the panel keeps its height
         and the stage viewers see keeps its size for a question only the host sees. -->
    <div class="askslot">
      <div class="confirm" data-confirm-strip role="alert">
        {#key ask.key ?? ask}
          <InlineAsk
            text={ask.text}
            ok={ask.ok}
            cancel={ask.cancel}
            danger={ask.danger}
            alt={ask.alt}
            onalt={ask.onalt}
            altDanger={ask.altDanger}
            field={ask.field}
            value={ask.value}
            number={ask.number}
            focusCancel={!ask.field}
            fit
            onok={ask.onok}
            oncancel={ask.oncancel}
          />
        {/key}
      </div>
    </div>
  {/if}

  <!-- The fixed bar: the same buttons in the same places in every state and round, in groups by what they're for (the
       safety net, the lists, what viewers see, the windows and sound for the stream), 🚪 Exit at the far end. -->
  <div class="fixed" onclickcapture={barGuard}>
    <span class="group g-edit">
      <!-- Right-click either one for the whole history. Their words stay, in the column beside the stage too. -->
      <button
        onclick={onundo}
        oncontextmenu={(e) => (e.preventDefault(), onlog({ all: true }))}
        disabled={!undoText}
        title={undoText ? `Undo: ${undoText} (Ctrl+Z · right-click: history)` : 'Nothing to undo'}>↶ <span class="word">Undo</span></button
      >
      <button
        onclick={onredo}
        oncontextmenu={(e) => (e.preventDefault(), onlog({ all: true }))}
        disabled={!redoText}
        title={redoText ? `Redo: ${redoText} (Ctrl+Y or Ctrl+Shift+Z · right-click: history)` : 'Nothing to redo'}>↷ <span class="word">Redo</span></button
      >
    </span>
    <span class="divider" aria-hidden="true"></span>
    <span class="group g-lists">
      <button onclick={() => onlog()} class:on={logOpen} aria-pressed={logOpen} title={logOpen ? 'L: close the log' : 'L: the log (scores, steps and rolls)'}
        >📜 <span class="txt">Log</span></button
      >
      <!-- The game's rules go with its players (Most players). -->
      <button onclick={onplayers} title={playersCards ? `${teams ? 'Teams' : 'Players'}: the list, with each one’s sheet (I)` : teams ? 'Teams' : 'Players'}
        >👥 <span class="txt">{teams ? 'Teams' : 'Players'}</span></button
      >
      <button
        onclick={onrules}
        title="⚖ Rules: this round’s, every round’s, and 📺 On stream (the card’s words, captions)…{rulesTip ? ` · ${rulesTip}` : ''}"
        data-rules-button>⚖ <span class="txt">Rules</span></button
      >
    </span>
    <span class="divider" aria-hidden="true"></span>
    <span class="group g-screen">
      <!-- (Its words go to its sign where the others' do: see .txt below.) -->
      <button
        class="cover-toggle"
        class:on={app.live.cover}
        aria-pressed={!!app.live.cover}
        aria-label={app.live.cover ? 'Back on (K)' : 'Be right back (K)'}
        onclick={() => (app.live.cover = !app.live.cover)}
        oncontextmenu={(e) => oncovermenu && (e.preventDefault(), oncovermenu(e))}
        title={app.live.cover ? 'K: viewers see the game again' : `K: viewers see only your “${coverWords}” card`}
      >
        {app.live.cover ? '▶' : '⬛'} <span class="txt">{app.live.cover ? 'Back on' : 'Be right back'}</span> <kbd aria-hidden="true">K</kbd>
      </button>
      <button onclick={onhide} title="H: your controls go away; in one window viewers see only the stage">⛶ <span class="txt">Stage only</span></button>
    </span>
    <span class="divider" aria-hidden="true"></span>
    <!-- What goes to the stream: its sound, the audience window and the scores-only window (a lower third for OBS).
         Closing the audience window blacks out the stream capture, so it asks first. -->
    <span class="group g-windows">
      <button class="snd" onclick={onsound} title="Test the sound: hear it, pick where it plays, and see how to stream it (Discord, OBS)"
        >🔊 <span class="txt">Sound</span></button
      >
      <button
        onclick={() => (dual ? (askCloseAudience = true) : onaudience())}
        class:on={dual}
        aria-pressed={dual}
        title={dual ? 'The audience window is open: click to close it (A brings it to the front)' : 'A opens or focuses it'}
        >📺 <span class="txt">Audience</span>{dual ? ' ●' : ''}</button
      >
      <!-- (Its word goes where the bar has no room for it: see .sw.) -->
      <button
        class="sw"
        onclick={onscores}
        class:on={scoresWindow.open}
        aria-label={scoresWindow.open ? 'Close the scores window' : 'Scores window'}
        title={scoresWindow.open
          ? 'The scores window is open: click to close it (Shift+A brings it to the front)'
          : 'A window with only the scores, for OBS: the plates and the countdown, for a lower third (Shift+A)'}
        >▭ <span class="txt">Scores window</span>{scoresWindow.open ? ' ●' : ''}</button
      >
    </span>
    <span class="spacer"></span>
    <!-- ❔ Help beside 🚪 Exit, at the far end. -->
    <span class="group g-exit">
      <!-- (A dot while what moved lately hasn't been shown on this computer: the keys window opens on it.) -->
      {#if onkeys}<button
          class="ghost help"
          onclick={onkeys}
          title={`Every key for this round (?), 📖 How to host and 💡 the tips${movedNew('game') ? ' · 🆕 What moved lately' : ''}`}
          >❔ <span class="txt">Help</span>{#if movedNew('game')}<span class="newdot" data-moved-dot aria-hidden="true"></span>{/if}</button
        >{/if}
      <button class="ghost exit" onclick={() => ((exitOneWindow = !dual), (askExit = true))}>🚪 Exit</button>
    </span>
  </div>
  {#if goon?.check && !goon.check.held}
    {@const g = goon}
    <GoOnCheck
      check={g.check!}
      {side}
      lit={g.lit}
      flash={g.flash}
      onquick={g.quick}
      onanyway={g.anyway}
      onstep={g.takeStep}
      onnotyet={g.notYet}
      onquiet={g.quiet}
      onflash={g.flashIt}
    />
  {/if}
</div>

<style>
  .panel {
    /* (The check before going on is placed in it: GoOnCheck.) */
    position: relative;
    background: var(--panel);
    border-top: 1px solid var(--border);
    padding: 10px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    /* Its pop-ups (🎲 / 🎡 / 🏁, the 📱 chip’s pop-up) are fixed to the window (see anchored.ts): nothing here cuts them
       off, and they show over the stage only with an audience window. The stage above shrinks instead, down to its
       floor, and the panel's tall parts scroll. */
    min-height: 0;
  }
  /* Single window: one height the whole game, the Final's (room for its wagers and reveals), from the board to a clue,
     a Daily Double, a 🤝 partner clue, the RPG and board-game rounds, the Final, the tiebreaker and the results: the
     stage viewers see keeps one size and place all show long. Each moment's rows scroll in it (the action part, the
     players' chips); the status line stays at its top, the action part (the main button), the tools row and the fixed
     bar at its foot. An open 🎲 / 🎡 / 🏁 menu, the 📱 chip’s pop-up or a color box's picker stays inside it too,
     scrolling if it must (or, on a window too short for even that, goes where there's room). (At most 62% of the
     window: the stage keeps its floor.) */
  .panel:not(.dual) {
    flex: none;
    height: min(clamp(280px, 44vh, 440px), 62vh);
  }
  /* A phone or a touch tablet held upright, one window: the stage is as wide as the screen (16:9, the stage area exactly
     its height: see Play's .stage-area), and the panel takes all the rest, the black that was above and under the
     stage. Still one height the whole game (the window's, less the stage's), never less than it was. The stage keeps
     its size and place. (The short phone's fold below is for phones only.) */
  @media (orientation: portrait) and (max-width: 600px), (orientation: portrait) and (pointer: coarse) {
    .panel:not(.dual):not(.side) {
      flex: 1 1 0;
      height: auto;
      min-height: min(clamp(280px, 44vh, 440px), 62vh);
    }
  }
  /* A phone held upright, one window: "Who picks first? 🏁 Roll-off: who picks" drops its "· or ★ a player" (whole in
     the how-to's tooltip), so the line stays on one row and the action part keeps its room. */
  @media (orientation: portrait) and (max-width: 600px) {
    .panel:not(.dual):not(.side) > .status > .how:has(> [data-who-first]) > .hint {
      display: none;
    }
  }
  /* A short phone held upright (700px tall or less), one window: the status line's how-to (or a board round's "Pick a
     tile on the board.") keeps to one line, cut short (…), its whole text in its tooltip; it takes the line's room
     left, so it never pushes the line onto two. (The tools row folds behind ⋯ Tools there too: see phoneFold.) */
  @media (orientation: portrait) and (max-width: 600px) and (max-height: 700px) {
    .panel:not(.dual):not(.side) > .status > :is(.hint, .how, .muted:has(> .hint)) {
      flex: 1 1 0;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    /* (It, not the line's spacer, takes that room: what's after it, ⋯ Tools, still ends the line at its right.) */
    .panel:not(.dual):not(.side) > .status:has(> :is(.hint, .how), > .muted > .hint) > .spacer {
      flex-grow: 0;
    }
    /* The tools row kept out there (something in it on, 📊 Scoreboard, a deal, or ⋯ Tools pressed):
       the moment's part keeps a few rows in sight, and the panel scrolls instead (the fixed bar's below). */
    .panel:not(.dual):not(.side):not(.foldtools) > .act,
    .panel.foldtools:not(.dual):not(.side):has(
        > .toolsrow :global(:is([aria-pressed='true'], [aria-expanded='true'], .on, .warn, .cardsout, .winwarn, [data-plate-more-list]))
      )
      > .act {
      min-height: min(150px, 34vh);
    }
  }
  /* The action part sits on the tools row, the room to spare above it (between the chips and it): the main button and
     the flow row stay in one place under the stage whatever the moment (a plain clue or a wheel, dice or 🤫 cards tile,
     a board-game turn, the Final's steps), as with an audience window. (The Final's reveals fold the tools row away, see
     .foldtools: the part goes down onto the fixed bar then, once, and stays.) */
  .panel:not(.dual) > .act {
    margin-top: auto;
  }
  /* (A narrow window, a phone held upright, whose panel takes the screen's height left: the action part stays under the
     chips there, in the thumb's reach and with no tall gap above it, the room to spare above the tools row. The check
     before going on is drawn over that part there, with no spot kept for the blue button, and a tap where that button
     was presses nothing on it: see GoOnCheck, whose "… anyway" sat right there with the part at the foot.) */
  @media (max-width: 600px) {
    .panel:not(.dual):not(.side) > .act {
      margin-top: 0;
      margin-bottom: auto;
    }
  }
  .mode-host {
    min-height: 0;
    overflow: auto;
  }
  /* Under the stage, an RPG or board-game round's box is short and scrolls: while there's more below, its last rows
     fade out (data-more: see scrollmore.ts), so a row cut at its foot reads as "more below". (Beside the stage the
     board game's turn part is pinned at the foot instead.) The fade takes no room and never takes a click. */
  .panel:not(.side) .mode-host:global([data-more])::after {
    content: '';
    display: block;
    position: sticky;
    bottom: 0;
    height: 24px;
    margin-top: -24px;
    background: linear-gradient(transparent, var(--panel));
    pointer-events: none;
  }
  /*
    Beside the stage (RPG and board-game rounds on a wide window, with an audience window; a phone on its side in one
    window, at every moment): a column the window's height, the same stack with the
    round's controls scrolling in the middle and smaller buttons at its foot. An open 🎲 / 🎡 / 🏁 menu pops up over
    the column, never the stage.
  */
  .panel.side {
    width: clamp(420px, 28vw, 540px);
    flex-shrink: 0;
    border-top: none;
    border-left: 1px solid var(--border);
  }
  /* A phone on its side, one window (see Play's `side`): the column is narrower, the stage beside it as big as it can be,
     one size all game. If its rows can't all fit (the tools row out on a very short phone), the column scrolls, so the
     fixed bar is always in reach. */
  .panel.side:not(.dual) {
    height: auto;
    width: clamp(300px, 40vw, 380px);
    overflow: auto;
    padding: 8px 10px;
    gap: 6px;
  }
  /* There the fixed bar is one wrapping row of signs (still read out by name, their tooltips say what they do), as under
     the stage on a narrow window, not the wide column's grid of words: two rows, not four, and 🚪 Exit at its end. */
  .panel.side:not(.dual) > .fixed {
    display: flex;
  }
  /* (Its buttons wrap one by one, not group by group: with a touch screen's 32px buttons, groups wrapping whole took
     a 300px column's bar to three rows, out of the players' chips' room.) */
  .panel.side:not(.dual) > .fixed > .group {
    display: contents;
  }
  .panel.side:not(.dual) > .fixed :is(.word, .txt) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .panel.side:not(.dual) > .fixed > .spacer {
    display: block;
  }
  /* (And the Amount row on one line there: the word Amount as the box's placeholder, narrower buttons, so the round's
     box keeps that line.) */
  .panel.side:not(.dual) .award input {
    width: 72px;
  }
  .panel.side:not(.dual) .award > label {
    gap: 0;
  }
  .panel.side:not(.dual) .award .amt {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .panel.side:not(.dual) .award > button {
    padding-inline: 8px;
  }
  /* There the status line's how-to keeps to one line under the round's name (⋯ Tools up on the name's line), cut short
     (…), whole in its tooltip. */
  .panel.side:not(.dual) > .status > :is(.hint, .how, .muted:has(> .hint)) {
    order: 1;
    flex-basis: 100%;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* With an audience window the stage here is only a preview: the controls get more of the width (two player cards a
     row in RPG and board-game rounds, so less scrolling). */
  .panel.side.dual {
    width: clamp(420px, 36vw, 720px);
  }
  /* What's on stage to show or give, in one wrapping line (no line at all with neither). */
  .here {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .here > :global(*) {
    flex: 1 1 auto;
    min-width: 0;
    max-width: 100%;
  }
  .here:not(:has(> *)) {
    display: none;
  }
  /* The action row and its NEXT cell: the main button keeps its place at the right, level with the row's foot. */
  .act {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
    gap: 10px;
    min-height: 0;
  }
  /* The row's buttons are one height (32px, as its rows' min-heights), whatever font draws a sign in them: ＋ falls back
     to a taller font on some computers, and a clue's ＋ Award made the row taller than the board's, shrinking the stage. */
  .act :global(button:not(.small, .tiny)),
  .award input {
    line-height: calc(18 / 14);
  }
  .action {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    min-height: 0;
  }
  /* The folded row (± Points…) as tall as the Amount row: opening a clue doesn't resize the stage. */
  /* 🏅 Rank's row: one line, whatever it holds (the stage keeps its size): its chips shrink, cut short. */
  .rankrow {
    flex-wrap: nowrap;
    min-height: 32px;
    overflow: hidden;
  }
  .flow {
    min-height: 32px;
  }
  /* A clue's flow row (↩ Put back at its far left, its other flow steps at its right end, the Amount row while that's
     open) stays in view at the action part's foot, level with the blue button, as the rows above it scroll. In a
     one-window 🤝 partner clue the box's foot holds that place (✔ Got it, 📤 Send and start): there the row scrolls under
     it (Shift+Esc, Esc and the stage's menu still reach its buttons), as two rows held there would leave the box no room
     on a laptop. */
  .action > .flowrow {
    position: sticky;
    bottom: 0;
    z-index: 1;
    background: var(--panel);
  }
  .panel.partnerclue:not(.dual) > .act > .action:has(:global([data-partner-foot])) > .flowrow {
    position: static;
  }
  /* (What's brought into view in the scrolling part, a score effect's Skip / Confirm as it comes, stops above that row,
     not under it: its 32px and the gap.) */
  .action:has(> .flowrow) {
    scroll-padding-bottom: 40px;
  }
  .panel.partnerclue:not(.dual) > .act > .action:has(:global([data-partner-foot])) {
    scroll-padding-bottom: 0;
  }
  /* ↩ Put back (keep tile)'s place: the room the row has left once ＋ Award and − Deduct have theirs, up to its whole
     label, a gap after it. As that runs out its words go, "(keep tile)" first, then "Put back" (still named in full), so
     it never wraps the row (the one-window stage keeps its size). */
  .pbslot {
    container: pb / inline-size;
    display: flex;
    flex: 100 1 2.9em;
    min-width: 2.9em;
    max-width: 13.5em;
    margin-right: 6px;
  }
  /* (PARTNER UP!'s shows its key, ⇧Esc.) */
  .pbslot.keyed {
    max-width: 16.5em;
  }
  /* A clue with several question slides, from 1240px wide (where the row holds them all in words before a pick): after
     ＋ Award and − Deduct, the right end's places (◀ Slide, 👁 Reveal answer, ▦ Done ▶ board) have the room before
     ↩ Put back's words, and those before "Pick who answered" (each grows a hundred times faster than the next). So a
     player picked (＋ Award Ann +$600 taking more room) takes it from "(keep tile)" and "Put back" first, and ▦ Done ▶
     board keeps its place under the pointer. (Narrower, they share the room as on any clue: see .slots.) */
  @media (min-width: 1240px) {
    .award:has(> .slots.paged) > .named {
      flex-grow: 100000;
    }
    .award > .slots.paged {
      flex-grow: 1000;
    }
    .award:has(> .slots.paged) > .pbslot {
      flex-grow: 10;
    }
  }
  /* (Never wider than its place: in a font wider than these sizes allow for, its words are cut short.) */
  .putback {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  @container pb (width < 8.2em) {
    .pbslot:not(.keyed) .w1 {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  @container pb (width < 10.6em) {
    .pbslot.keyed .w1 {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  @container pb (width < 13.3em) {
    .pbslot:not(.keyed) .w2 {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  @container pb (width < 16.2em) {
    .pbslot.keyed .w2 {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  /* The flow row's other places, at its right end: the room left after ↩ Put back's, up to their whole words, which go
     as that runs out (◀ Slide's first), down to their signs (still named in full): never wrapping the row. */
  .slots {
    container: flow / inline-size;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 6px;
    flex: 100 1 3.6em;
    min-width: 3.6em;
    max-width: 12em;
  }
  .slots.paged {
    flex-basis: 10.8em;
    min-width: 10.8em;
    max-width: 29em;
  }
  @container flow (width < 11.5em) {
    .slots .word {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  /* (◀ as its sign, 👁 Reveal answer's place and the end place in words take 24.1em in DejaVu Sans, the widest font
     they're drawn in, with the buttons' padding over 1180px wide; 22.8em under it. ◀ Slide in words takes 26.9em.) */
  @container flow (width < 24.5em) {
    .slots.paged .word {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  @container flow (width < 28.5em) {
    .slots.paged .back-slide .word {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  /* An unused place: its button, unseen. The end place is as wide as the wider of its two (▦ Done ▶ board, then
     🙈 Hide answer in its place). */
  .kept {
    display: contents;
    visibility: hidden;
  }
  .endcell {
    display: grid;
    justify-items: end;
  }
  .endcell > *,
  .sizer > * {
    grid-area: 1 / 1;
  }
  .sizer {
    display: grid;
    visibility: hidden;
  }
  /* (In the main button's cell, under it: as wide as its widest row, no height.) */
  .panel:not(.side) > .act > .next {
    grid-column: 2;
    grid-row: 1;
  }
  .cellroom {
    grid-column: 2;
    grid-row: 1;
    display: grid;
    height: 0;
    overflow: hidden;
    visibility: hidden;
  }
  .cellroom > * {
    grid-area: 1 / 1;
    display: flex;
    gap: 6px;
  }
  /* The buzzers' row keeps one height (a button's) when it only has a hint in it. */
  .buzzrow {
    min-height: 32px;
  }
  .next {
    display: flex;
    justify-content: flex-end;
    align-items: stretch;
    flex-wrap: wrap;
    gap: 6px;
  }
  /* A board game's turn under the stage: the cell keeps the width its room gives it (cellRoom), whatever the blue button
     and its Skip say; they wrap in it (the button's words onto a second line, the quiet ones above it), and the owed list
     above them takes its width. */
  .panel:not(.side) > .act > .next.turn {
    contain: inline-size;
  }
  .next.turn [data-next] {
    white-space: normal;
  }
  /* Beside the stage: the owed list the column's width, right above the button. */
  .side > .act > .next.turn:has(:global([data-landing])) {
    justify-self: stretch;
  }
  /* A phone (the panel under the stage, narrow): the main cell on its own row at the foot, at the right, so the action
     row gets the panel's whole width (the Final's reveal rows with their ½ Halve and 0 Nullify, the check's lines). */
  @media (max-width: 600px) {
    .panel:not(.side) > .act {
      grid-template-columns: minmax(0, 1fr);
    }
    .panel:not(.side) > .act > .next {
      grid-column: 1;
      grid-row: 2;
      justify-self: end;
    }
    .panel:not(.side) > .act > .next.turn {
      justify-self: stretch;
    }
    .panel:not(.side) > .act > .cellroom {
      display: none;
    }
  }
  /* The blue button over its room (the widest of its steps in a clue: see mainRoom), as wide as it. */
  .mainroom {
    display: grid;
  }
  .mainroom > * {
    grid-area: 1 / 1;
  }
  .mainroom > [data-next] {
    justify-self: stretch;
  }
  /* (Next: <round> ▶: the name cut as RoundNav's is, "Next: " and ▶ whole.) */
  [data-next] .nm {
    display: inline-block;
    max-width: 8.9em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    vertical-align: bottom;
  }
  @media (max-width: 1340px) {
    [data-next] .nm {
      max-width: 4.9em;
    }
  }
  /* The keycap look for every key hint in the panel, its boxes' too (as weak as a bare kbd rule, so a box's own kbd
     rule still wins). */
  :where(.panel) :global(kbd) {
    font:
      11px/1 ui-monospace,
      monospace;
    padding: 1px 4px;
    margin-left: 4px;
    border: 1px solid currentColor;
    border-radius: 4px;
    opacity: 0.75;
  }
  /* The fixed bar: its groups in one row (wrapping on a narrow window), 🚪 Exit at the far right. */
  .fixed {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding-top: 8px;
    border-top: 1px solid var(--border);
  }
  /* Under the stage ❔ Help 🚪 Exit go to the right by their own margin, not the spacer's: a spacer between two gaps
     took a gap's room more from a full line. (A phone held upright keeps the spacer: there the groups are undone.) */
  .panel:not(.side) > .fixed > .spacer {
    display: none;
  }
  .panel:not(.side) > .fixed > .g-exit {
    margin-left: auto;
  }
  /* The intro's category just revealed: a long name is cut short (shorter in a window under 900px wide), so the status
     line wraps no sooner than it did without the name. */
  .catname {
    display: inline-block;
    max-width: 18em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    vertical-align: bottom;
  }
  @media (max-width: 899px) {
    .catname {
      max-width: 9vw;
    }
  }
  /* Only the action part gives up height (it scrolls): the status, the tools and the fixed bar keep theirs. */
  .panel > :is(.status, .toolsrow, .askslot, .fixed) {
    flex-shrink: 0;
  }
  .group {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .confirm {
    padding: 6px 10px;
    border: 1px solid var(--warn);
    border-radius: 8px;
  }
  /* Under the stage, the strip's answers are the panel's own size (InlineAsk's are small in the boxes it's in): the
     answer that leaves a round is clicked under pressure. (Beside the stage the panel's buttons are small anyway.) */
  .panel:not(.side) > .askslot > .confirm :global(.ia > button) {
    font-size: 14px;
    padding: 6px 12px;
  }
  /* An answer never runs off the panel's edge (on a phone, "Go to <a long round name> ▶"): too long for the strip, its
     words are cut short (…), its ▶ kept, the whole answer in its tooltip and read out in full. One line, so the strip
     keeps its height (with an audience window it's under the stage, which would give up that room). Where it fits, it
     looks as before. */
  .confirm :global(.ia > button) {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* (The question wraps, a name with no spaces in it too.) */
  .confirm :global(.ia > .ask) {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .confirm :global(.ia > button:has(> .words)) {
    display: inline-flex;
    align-items: baseline;
    justify-content: center;
  }
  .confirm :global(.ia > button > .words) {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    /* (The space before ▶, kept at the words' end.) */
    white-space: pre;
  }
  /* Single window: the strip takes no room of its own (its slot is no height, and the panel's gap before it is taken
     back), lying over the tools row from its foot up, so the panel, and the stage above it, keep their size. */
  .panel:not(.dual) > .askslot {
    position: relative;
    height: 0;
    margin-top: -10px;
  }
  .panel:not(.dual) > .askslot > .confirm {
    /* (Thin above and below its buttons: as tall as the tools row it lies over, give or take the gap above it.) */
    padding-block: 1px;
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 2;
    background: var(--panel);
  }
  .toolsrow:empty {
    display: none;
  }
  /* Folded in the Final's reveals (see revealFold), unless something in it is on (or a plate's "+N" list is open from
     it): then it stays, and ⋯ Tools isn't needed. */
  .panel.foldtools > .toolsrow:not(:has(:global(:is([aria-pressed='true'], [aria-expanded='true'], .on, .warn, .cardsout, .winwarn, [data-plate-more-list])))) {
    display: none;
  }
  .panel.foldtools:has(> .toolsrow :global(:is([aria-pressed='true'], [aria-expanded='true'], .on, .warn, .cardsout, .winwarn, [data-plate-more-list])))
    .toolsfold {
    display: none;
  }
  /* The same for a slide's clips whose rows would push the fixed bar out of sight (see mediaFold). (Not kept out by
     🔇 Stop sounds: it's there whenever they play, and their rows have ■ and Shift+M stops them all.) */
  .panel.mediafold > .toolsrow:not(:has(:global(:is([aria-pressed='true'], [aria-expanded='true'], .on, .warn, .cardsout, .winwarn, [data-plate-more-list])))) {
    display: none;
  }
  .panel.mediafold:has(> .toolsrow :global(:is([aria-pressed='true'], [aria-expanded='true'], .on, .warn, .cardsout, .winwarn, [data-plate-more-list])))
    .toolsfold {
    display: none;
  }
  /* Under the stage, with 🔇 Stop sounds, cards out or a 🎭 deal's state in the tools row (they come and go on the
     board), ◀ Previous round as ◀ (still read out by name, its tooltip says it): the board's tools and the round's ◀ /
     picker / ▶ stay on one line, as in a clue, so the stage keeps one size. (Up to 1520px wide: on a wider window it
     fits in full.) Up to 1440px wide, and beside the stage, it's ◀ anyway (with 📊 Scoreboard and a long Final's name
     the row would wrap). */
  .side > .toolsrow :global(.rn .word) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  @media (max-width: 1440px) {
    .panel:not(.side) > .toolsrow :global(.rn .word) {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  @media (max-width: 1520px) {
    .panel:not(.side) > .toolsrow:has(:global(.tl :is(.stop, .cardsout, .dealt))) :global(.rn .word) {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  /* With a mouse, under the stage up to 1520px wide, beside the round's ◀ / picker / ▶: 🏅 Rank as 🏅 (still read out by
     name, its tooltip says it), so the tools and the round's navigation stay on one line and the stage keeps one size. (In DejaVu Sans, the
     widest font it's drawn in, a board-game turn's row with both words takes 1300px: at 1280 wide the round's
     navigation went to a line of its own.) The same on every screen, a clue's too, where there's no navigation beside
     it: a button that's 🏅 on the board and 🏅 Rank in a clue is hard to find. */
  @media (max-width: 1520px) and (hover: hover) {
    .panel:not(.side) > .toolsrow :global([data-rank-tool] .word) {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  /* In the column: the action part takes the height left and scrolls; the tools and the fixed bar stay at its foot. */
  /* In a single window (the panel one height: see .panel:not(.dual)), a 🤝 partner clue's box scrolls, its foot kept in
     sight (📤 Send and start and ✔ Got it / ✘ Missed; the steal's row); a wheel or dice tile's tool keeps its height at
     the top, what's under it scrolls (on a window 680px tall or more the action part gives way before the players'
     chips, .tilebox, so there on a short laptop window the tool itself scrolls under the flow row). */
  .panel.held:not(.dual) > .act > .action > .tools {
    flex-shrink: 0;
  }
  .panel.partnerclue:not(.dual) :global([data-partner-foot]) {
    position: sticky;
    bottom: 0;
    z-index: 1;
    /* (The box's own green on the panel: what scrolls under it doesn't show through.) */
    background: linear-gradient(rgba(43, 182, 115, 0.1), rgba(43, 182, 115, 0.1)), var(--panel);
  }
  /* Under the stage, while the action part's rows go on below its sticky foot (the flow row, or a 🤝 partner clue's
     ✔ Got it row), a "▾ more" tab sits on the foot's top edge at its right end, and the rows fade out just above it
     (data-more: see scrollmore.ts): a row cut there reads as more below, never as a strip of half-drawn buttons. Low,
     so a line above the foot still reads; it takes no room and never takes a click, and scrolled to the end, it goes.
     (On a window too short for a row above the foot, 200% zoom on a laptop, the tab would be cut by the box's top: the
     fade alone says it there, and the players' chips have their own. On a window 600px wide or less, a phone held
     upright, the flow row wraps and the tab would lie over its right-hand button, ＋ Award: the fade alone there too.) */
  .panel:not(.side) > .act > .action:global([data-more]) > .flowrow::before,
  .panel.partnerclue:not(.dual) > .act > .action:global([data-more]) :global([data-partner-foot])::before {
    content: '▾ more';
    position: absolute;
    right: 6px;
    top: 0;
    transform: translateY(-50%);
    z-index: 1;
    padding: 0 6px;
    font-size: 12px;
    font-weight: 600;
    line-height: 16px;
    color: var(--muted);
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 999px;
    pointer-events: none;
  }
  .panel:not(.side) > .act > .action:global([data-more]) > .flowrow::after,
  .panel.partnerclue:not(.dual) > .act > .action:global([data-more]) :global([data-partner-foot])::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: 100%;
    height: 12px;
    background: linear-gradient(transparent, var(--panel));
    pointer-events: none;
  }
  @media (max-height: 499px), (max-width: 600px) {
    .panel:not(.side) > .act > .action:global([data-more]) > .flowrow::before,
    .panel.partnerclue:not(.dual) > .act > .action:global([data-more]) :global([data-partner-foot])::before {
      content: none;
    }
  }
  /* (There the flow row scrolls under the foot, with the rows.) */
  .panel.partnerclue:not(.dual) > .act > .action:has(:global([data-partner-foot])) > .flowrow::before,
  .panel.partnerclue:not(.dual) > .act > .action:has(:global([data-partner-foot])) > .flowrow::after {
    content: none;
  }
  /* Under the stage, when the panel runs out of height (a tall wheel editor, a long Final), the action part scrolls in
     its place: it never spills up over the stage, out of the scrollbar's reach (the row sits at its foot). It keeps one
     row of buttons (＋ Award, the main button) in sight, at 200% zoom on a laptop too: the stage gives way first. */
  .panel:not(.side) > .act {
    flex: 0 1 auto;
    grid-template-rows: minmax(0, 1fr);
    min-height: 32px;
  }
  .panel:not(.side) > .act > .action {
    max-height: 100%;
    overflow: auto;
  }
  /* A situation's box open: the tools row in the ghost look (its words and edges as they are). What's on keeps its
     look (📊 Scoreboard pressed, a deal out, a warning), and under the mouse it's a button as ever. */
  .panel.quiettools > .toolsrow :global(:is(.tl > button, .tl > .pop > button, .rn > button):not([aria-pressed='true'], .on, .warn, :hover, :disabled)) {
    background: transparent;
  }
  .side > .act {
    flex: 1 1 auto;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) auto;
    align-items: start;
  }
  .side > .act > .action {
    align-self: stretch;
    overflow: auto;
  }
  /* No main button this moment (an RPG round has none): the action part takes the NEXT row and its gap too, so the
     round's box gets that room before it scrolls (an object's card opened under the pinned pad needs every row). */
  .side > .act:not(:has(> .next)) {
    grid-template-rows: minmax(0, 1fr);
  }
  .side > .act > .next {
    justify-self: end;
    align-self: end;
  }
  .side > .toolsrow,
  .side > .toolsrow :global(.tl),
  .side > .fixed,
  .side .group {
    gap: 4px;
  }
  .side > :is(.toolsrow, .fixed) :global(:is(button, select)) {
    padding: 4px 8px;
    font-size: 12px;
  }
  /* The fixed bar as a two-column grid of its groups, 🚪 Exit in the bottom-right cell: ↶ Undo ↷ Redo and the lists,
     then the stream's (🔊 Sound, 📺 Audience, ▭ Scores window) across both, then ⬛ Be right back ⛶ Stage only at the
     left of the last row and ❔ Help 🚪 Exit at its right. */
  .side > .fixed {
    display: grid;
    /* (↶ Undo ↷ Redo as wide as they need, the lists the rest: Log, Players and Rules stay on one line. The last row
       spans both, so ⬛ Be right back's and ⛶ Stage only's words don't widen the left column.) */
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-areas: 'edit lists' 'windows windows' 'foot foot';
    align-items: start;
  }
  .side .g-edit {
    grid-area: edit;
  }
  .side .g-lists {
    grid-area: lists;
  }
  .side .g-screen {
    grid-area: foot;
    justify-self: start;
  }
  .side .g-windows {
    grid-area: windows;
  }
  .side .g-exit {
    grid-area: foot;
    justify-self: end;
    justify-content: flex-end;
  }
  .side > .fixed > :is(.divider, .spacer) {
    display: none;
  }
  .side .award .hint {
    display: none;
  }
  /* (Amount, ＋ Award and − Deduct on one line in the column: their keys are in their tooltips.) */
  .side .award input {
    width: 80px;
  }
  .side .award kbd {
    display: none;
  }
  /* The round's how-to under its name and the chips, not between them (one line less in the column). */
  .side > .status > .hint {
    order: 1;
    flex-basis: 100%;
  }
  .clear .x {
    display: none;
  }
  /* Up to 1280px wide under the stage: ＋ Award and − Deduct without their keys (they're in their tooltips) and Clear
     selection as ✕, so a picked player's name has the room on the Amount row. */
  @media (max-width: 1280px) {
    .panel:not(.side) .award kbd,
    .panel:not(.side) .clear .word {
      display: none;
    }
    .panel:not(.side) .clear .x {
      display: inline;
    }
  }
  /* A clue with several question slides, up to 1500px wide: Clear selection as ✕ too, so a player picked leaves the flow
     row's right end where it was (see .slots.paged). */
  @media (max-width: 1500px) {
    .panel:not(.side) .award:has(> .slots.paged) .clear .word {
      display: none;
    }
    .panel:not(.side) .award:has(> .slots.paged) .clear .x {
      display: inline;
    }
  }
  /* "Pick who answered" takes only the room the row has left (its keys are in the tooltips and ❔ Help): on a crowded row it's
     cut short (…), or not there, instead of wrapping the row, which would shrink the stage. */
  .award .pick-hint {
    flex: 1 1 0;
    min-width: 0;
    max-width: max-content;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  /* A touch screen up to 1000px wide (a phone, a tablet upright or a phone on its side): no hint at all, the row has no
     room for it there (it would be cut to "T…"); who to tap is in sight (a clue's chips just above, the RPG's and the
     board game's players on the stage). */
  @media (hover: none) and (max-width: 1000px) {
    .award .pick-hint {
      display: none;
    }
  }
  /* Up to 1100px wide under the stage, a clue with several question slides (◀ Slide on its row): the hint goes, so the
     row stays one line and the stage keeps its size (the flow row's own buttons shrink to their signs by themselves:
     see .slots). */
  @media (max-width: 1100px) {
    .panel:not(.side) .award:has(.back-slide) .pick-hint {
      display: none;
    }
  }
  /* A narrow window under the stage: the fixed bar's buttons a little smaller and 4px apart (as beside the stage and on
     a touch screen), so 🚪 Exit stays on its line at the right instead of wrapping under ↶ Undo, with room to spare on
     a wider font (Linux's DejaVu Sans takes the bar about 50px wider than Windows' Segoe UI: at 1041px, ❔ Help in
     words, and at 991px, ❔ Help as its sign and the rest in words, it was predicted to have about 25px left there;
     from 990px down they're signs, 🚪 Exit in words); and the Amount row's too, so a clue's buttons stay on one line. */
  @media (max-width: 1180px) {
    .panel:not(.side) > .fixed,
    .panel:not(.side) > .fixed > .group {
      gap: 4px;
    }
    .panel:not(.side) > .act :global(button) {
      padding: 5px 9px;
    }
    .panel:not(.side) .award input {
      width: 80px;
      padding-block: 5px;
    }
    /* (The folded row as tall as the Amount row is here.) */
    .panel:not(.side) .flow {
      min-height: 30px;
    }
    .panel:not(.side) > .fixed :global(button) {
      padding: 5px 7px;
      font-size: 13px;
    }
    .panel:not(.side) > .fixed > .divider {
      margin: 0;
    }
    /* (And the tools row's, never its menus': on the board the tools and the round's ◀ / picker / ▶ stay on one line,
       as in a clue, so the stage keeps one size.) */
    .panel:not(.side) > .toolsrow :global(:is(.tl > button, .tl > .pop > button, .rn > button, .rn > .room)) {
      padding-left: 9px;
      padding-right: 9px;
    }
  }
  /* With a mouse, under the stage up to 1340px wide, ▭ Scores window as ▭ (still read out by name, its ● when open),
     first: with its word the bar would wrap to two lines there. (A touch screen keeps the words: see below.) */
  @media (max-width: 1340px) and (hover: hover) {
    .panel:not(.side) > .fixed .sw .txt {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  /* With a mouse, under the stage up to 1040px wide, ❔ Help as its sign (still read out by name), before the others:
     its word would wrap the bar to two lines (with ⬛ Be right back and 📺 Audience ●, up to 1008px), where it fitted on
     one before. */
  @media (max-width: 1040px) and (hover: hover) {
    .panel:not(.side) > .fixed .g-exit .txt {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  /* With a mouse, narrower still under the stage (a laptop zoomed in): ↶ ↷ 🔊 📜 👥 ⚖ ⬛ ⛶ 📺 ❔ as their signs only (still
     read out by name, their tooltips say what they do), so the fixed bar stays one line, 🚪 Exit at its right. */
  @media (max-width: 990px) and (hover: hover) {
    .panel:not(.side) > .fixed :is(.word, .txt) {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  /* A touch screen shows no tooltips, so under the stage the bar keeps the words a sign can't say at every width:
     ▭ Scores window, 📺 Audience, ⬛ Be right back and ⛶ Stage only. The others (↶ ↷ 📜 👥 ⚖ 🔊 ❔) keep theirs where all
     of it fits on one line (from 1100px wide, a tablet on its side, with its buttons a little smaller up to 1340px
     as at 1180px with a mouse); narrower, they go to their signs. On a phone held upright the bar wraps anyway: its
     rows come out of the panel, never the stage. */
  @media (hover: none) and (max-width: 1099px) {
    .panel:not(.side) > .fixed :is(.g-edit .word, .g-lists .txt, .snd .txt, .g-exit .txt) {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    /* (Its buttons 4px apart, as beside the stage: one line from about 760px wide, a tablet held upright.) */
    .panel:not(.side) > .fixed,
    .panel:not(.side) > .fixed > .group {
      gap: 4px;
    }
  }
  /* (A phone 340px wide or less: ⬛ Be right back as ⬛, still read out by name, so the bar keeps to three rows and the
     moment's box its room: with its words it took a fourth.) */
  @media (hover: none) and (max-width: 340px) {
    .panel:not(.side) > .fixed .cover-toggle .txt {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  /* (On a phone held upright its buttons wrap one by one, not a group at a time, so it takes one row more at most.) */
  @media (hover: none) and (max-width: 560px) {
    .panel:not(.side) > .fixed > .group {
      display: contents;
    }
    .panel:not(.side) > .fixed > .spacer {
      display: block;
    }
  }
  @media (hover: none) and (max-width: 1340px) {
    .panel:not(.side) > .fixed :global(button) {
      padding: 5px 8px;
      font-size: 13px;
    }
    .panel:not(.side) > .fixed > .divider {
      margin: 0;
    }
  }
  /* (Where ↶ ↷ 📜 👥 ⚖ 🔊 ❔ are their signs, 5px each side: the signs are 32px squares anyway, and the words keep a
     tablet held upright 820px wide to one line with room to spare on a wider font, about 25px with DejaVu Sans.) */
  @media (hover: none) and (max-width: 1099px) {
    .panel:not(.side) > .fixed :global(button) {
      padding-inline: 5px;
    }
  }
  /* A touch screen (no mouse): the fixed bar's buttons and ⋯ Tools at least 32px to tap (they're 26-28px otherwise).
     ⋯ Tools grows into the panel's padding above it and the gap under the status line, never making the line taller:
     on a short phone the moment's box under it keeps its room. */
  @media (hover: none) {
    .panel > .fixed :global(button),
    .panel .toolsfold {
      min-width: 32px;
      min-height: 32px;
    }
    .panel .toolsfold {
      margin-block: -6px;
    }
  }
  /* (On a phone held upright the bar's rows 2px apart and 2px under its line: as tall as it was with smaller buttons.) */
  @media (hover: none) and (max-width: 560px) {
    .panel:not(.side) > .fixed {
      row-gap: 2px;
      padding-top: 2px;
    }
  }
  /* A phone on its side (a touch screen up to 500px tall): the panel under the stage is so short that a second line of
     the bar would push it off the screen, so there it's signs only, as with a mouse up to 990px (🚪 Exit in words), on one line, 2px under its line. */
  @media (hover: none) and (max-height: 500px) {
    .panel:not(.side) > .fixed :is(.word, .txt) {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    .panel:not(.side) > .fixed {
      padding-top: 2px;
    }
  }
  /* Beside the stage, a board game's box takes the column's height: its turn part sits at the foot, by the blue button. */
  .side .mode-host.bgame {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
  }
  /* The player cards (RPG and board games) take the column's width and height: the round's box scrolls instead. */
  .side .mode-host :global(.cards) {
    max-height: none;
  }
  .side .mode-host :global(.cards > *) {
    flex-grow: 1;
  }
  /* Above a round's own box (RPG, board game, Final) or a 🤝 partner clue's, the tools keep their height (a shop's
     "Short by…" answers, the wheel's ✎ Edit wheel) and that box scrolls instead. A tall wheel editor still scrolls in
     here. */
  .tools:has(~ .mode-host),
  .tools:has(~ :global([data-partner-panel])) {
    flex-shrink: 0;
    max-height: 45vh;
  }
  /* (While a roll's or a wheel's box is up, the round's own box under it keeps a few rows in sight too: the column, or
     the act row, scrolls instead of shrinking the round's controls to nothing.) */
  .mode-host.tools ~ .mode-host {
    min-height: min(120px, 25vh);
  }
  /* A short window under the stage (a laptop zoomed in): the moment's own box (✍ answers with their ✔ / ✘, the Final's
     wagers and reveals, the end, an RPG or board-game round) keeps a few rows in sight. The stage gives way first, then
     the panel scrolls (the fixed bar's keys still work when it's out of sight). Not on a taller window: the stage keeps
     its size there. */
  @media (max-height: 560px) {
    .panel:not(.side) > .act:has(> .action > .mode-host:not(.tools)) {
      min-height: min(150px, 34vh);
    }
  }
  .val {
    color: var(--value);
    font-weight: 800;
  }
  .ddtag {
    background: #7a00ff;
    color: #fff;
    border-radius: 6px;
    padding: 1px 8px;
    font-weight: 700;
    font-size: 12px;
  }
  .partnertag {
    background: #1f8a57;
    max-width: 260px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .done,
  .revealed {
    color: var(--good);
    font-weight: 600;
  }
  .slidepos {
    font-size: 12px;
    font-weight: 600;
    padding: 1px 7px;
    border: 1px solid var(--border);
    border-radius: 999px;
    white-space: nowrap;
  }
  .hint {
    font-size: 12px;
  }
  .phones-down {
    font-size: 12px;
    color: var(--warn);
  }
  .tie {
    font-weight: 700;
    color: var(--warn);
  }
  /* Who passed: on one line in the room left, cut short (…) rather than wrapping the row, which would shrink the stage
     viewers see in one window (its tooltip has them all). */
  .hint.passed {
    flex: 1 1 0;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* Everyone passed: the answer comes next (👁 Reveal answer wears the ring). */
  .passed-all {
    font-weight: 700;
  }
  /* The open clue's words: cut short (…) rather than wrapping the line, which would shrink the stage viewers see (its
     tooltip has them whole). They take the room they need first; the host notes and the spacer get the rest. */
  .say {
    flex: 1000 1 0;
    min-width: 0;
    max-width: max-content;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  /* One window, a clue's answer hidden: "check your 🖨 answer key" (a link to the sheet) and 📄 Save, in the line's words:
     cut short with them on a narrow window, never wrapping the line (the stage keeps its size). */
  .keylink {
    color: inherit;
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  .keysave {
    margin-left: 6px;
    padding: 0 6px;
    font-size: 12px;
    line-height: 1.4;
    vertical-align: baseline;
  }
  /* One line, cut short (the whole note is in its tooltip): a long one doesn't push the row onto more lines, shrinking
     the stage viewers see. (It takes the row's room, not the spacer's.) */
  .notes {
    background: var(--panel-2);
    padding: 2px 8px;
    border-radius: 6px;
    flex: 100 1 0;
    min-width: 8em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* (Waiting, it's only as wide as its 🫣 Peek; held, it takes the row's room as the notes do, cut short, so the row
     keeps one line and the Peek stays under the pointer.) */
  .notes.waiting {
    flex: 0 1 auto;
  }
  /* What a click on the stage says: over the status line's start, up to its chips (measured as it shows), the line's own
     words under it, so nothing in the line moves and the one-window stage keeps its size. */
  .status {
    position: relative;
  }
  /* (Nor the line's gap before it: what's last in the line ends at its right edge.) */
  .clockroom {
    visibility: hidden;
    margin-left: -8px;
  }
  /* (As TimerControls' seconds box, but no width.) */
  .clockroom input {
    width: 0;
    padding: 3px 0;
    border-left: 0;
    border-right: 0;
  }
  /* A touch screen (no mouse): ⋯ Tools at least 32px to tap, as the tools row's buttons are. It grows into the line's
     gaps (4px above and below, half the 8px between its lines), not the line: the status line keeps its height, so
     the moment's box under it keeps its room. (TimerControls' buttons do the same.) */
  @media (hover: none) {
    .toolsfold {
      min-height: 32px;
      margin-block: -4px;
    }
  }
  .clicknote {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    max-width: 100%;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    background: var(--panel);
    font-weight: 600;
  }
  .clicknote .nt {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .clicknote button {
    flex-shrink: 0;
  }
  /* A status-line span cut to a sliver (tinyCut): hidden, with the "·" before it, rather than a stray letter. (Out of
     sight only: it keeps its place, so it's measured again as the line's room changes, and screen readers still read
     it whole.) */
  .status > :global([data-tiny]),
  .status > .sep:has(+ :global([data-tiny])) {
    opacity: 0;
  }
  /* 👁 Show value: beside the value, never wrapping; just its picture on a phone (its name in its tooltip and for screen
     readers), so the line stays one line. */
  .showvalue {
    white-space: nowrap;
    flex-shrink: 0;
  }
  /* (Its picture and its words are each as wide as the wider of what they say now and once pressed, which is kept under
     them as a row of no height: the button is one width in both.) */
  .either {
    display: inline-grid;
    justify-items: center;
  }
  .either::after {
    content: attr(data-or);
    height: 0;
    overflow: hidden;
    visibility: hidden;
  }
  .showvalue .word {
    margin-left: 0.3em;
  }
  @media (max-width: 600px) {
    .showvalue .word {
      display: none;
    }
  }
  .panel.side:not(.dual) .showvalue .word {
    display: none;
  }
  /* The value 👁 / 🙈 turns, and a hidden one's words: pressing neither wraps the line nor unwraps it, so what's under it
     stays put. The line breaks by its items' least widths, so the value's is the same whichever is up (3em holds $600; $1,000 and up is cut on a full line as narrow as a phone),
     and it's cut short before the line wraps: whole in the tooltip, and whole here where there's room. */
  .val.turns {
    flex: 1000000 1 0;
    min-width: 3em;
    max-width: max-content;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  /* ("?" keeps its own width, with no gap after it: the line's words have the rest of the 3em as their least.) */
  .val.unsaid {
    flex: none;
    width: 0.75em;
  }
  .val.unsaid ~ .say {
    min-width: 2.25em;
  }
  /* (A chip, never wrapping: the status line keeps one line.) */
  .viewers {
    color: var(--warn);
    font-size: 12px;
    font-weight: 600;
    padding: 1px 7px;
    border: 1px solid var(--warn);
    border-radius: 999px;
    white-space: nowrap;
    flex-shrink: 0;
  }
  /* A phone (under 395px wide, or on its side, the panel a column beside the stage; nobody streams its screen): the chip
     is just ⚠, its sentence still in its tooltip and for screen readers, so the moment's own words have the line's
     room. */
  @media (max-width: 395px) {
    .viewers .vw {
      display: none;
    }
  }
  .panel.side:not(.dual) .viewers .vw {
    display: none;
  }
  .covered,
  .unsaved {
    color: var(--warn);
    font-weight: 600;
  }
  /* A fixed width (the round's widest mark: see markCh), kept while empty: the chip doesn't grow when its player is
     marked. */
  /* (No padding: the chip's gaps set it apart, and its ch take the room the padding had, for ✔ / ✘ at their size.) */
  .mark {
    font-size: 12px;
    font-weight: 700;
    white-space: nowrap;
  }
  .mark.empty {
    visibility: hidden;
  }
  .mark.gone {
    font-weight: 400;
    color: var(--muted);
  }
  /* Passed from their phone: faded, still clickable (a host can still pick them). */
  .p.passed {
    opacity: 0.55;
  }
  .pending {
    background: var(--warn);
    color: #000;
    border-radius: 6px;
    padding: 1px 8px;
    font-weight: 700;
    font-size: 12px;
  }
  .players {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  /* Under the stage on a short window, many players' chips scroll in their own box (a row stays in sight): the buttons
     under them stay in the window, and the page never scrolls the stage away. (The same in a phone on its side's
     column, the one window's panel beside the stage.) */
  .panel:not(.side) > .players,
  .panel.side:not(.dual) > .players {
    flex-shrink: 1000;
    min-height: 48px;
    overflow: auto;
    /* (Room for a selected chip's ring.) */
    padding: 2px;
    margin: -2px;
  }
  /* While more chips are below what shows (a short window, a laptop at 200% zoom: one chip a row, one row in sight), the
     cut row fades out at the box's foot, as the round's box does (data-more: see scrollmore.ts), so it reads as more
     players below. A mask: it takes no room (no row of its own in the wrapping chips) and never takes a click. Scrolled
     to the end, it goes, and the last chip shows whole. */
  .panel:not(.side) > .players:global([data-more]) {
    mask-image: linear-gradient(#000 calc(100% - 18px), transparent);
  }
  /* A 🤝 partner clue's panel keeps one height (see .partnerclue), so there it's the action part that gives up height
     first (it scrolls, ✔ Got it / ✘ Missed or the steal's row kept at its foot), down to room for that row and the main
     button: the chips stay whole, quick buttons and all, while there's room. Then they scroll, as above. The same at
     the end and in the tiebreaker (held too), down to one row of buttons: every score in sight to fix, and every
     player to pick the winner from. */
  .panel:is(.partnerclue, .keepchips):not(.dual) > .players {
    flex-shrink: 1;
  }
  .panel:is(.partnerclue, .keepchips):not(.dual) > .act {
    flex-shrink: 1000;
  }
  .panel.partnerclue:not(.dual) > .act {
    min-height: 80px;
  }
  /* And in a clue whose tile has a box of its own (its 🤫 cards, a wheel or dice tile's tool: .tilebox), on a window
     680px tall or more: that box scrolls in the action part (the flow row at its foot), keeping its first line in sight
     above the flow row (the row's 32px, the gap and a line of buttons), and the chips get the room first (a laptop's
     1280×720: two rows of chips whole, every ✔ / ✘ in reach). (On a shorter one, a laptop's browser window, a phone on
     its side or 200% zoom, there isn't room for a second row of chips over that line: given the room first they'd show
     a strip of it, its ✔ / ✘ out of reach. The chips give way first there as on any clue, down to one whole row, and
     their box says there are more below; the tool's box keeps the room it had over the flow row.) */
  @media (min-height: 680px) {
    .panel.tilebox:not(.dual) > .players {
      flex-shrink: 1;
    }
    .panel.tilebox:not(.dual) > .act {
      flex-shrink: 1000;
      min-height: 76px;
    }
  }
  /* (Never wider than the panel: a chip too wide for it, on a 320px phone, folds its mark and ✔ / ✘ under its name and
     score. Their room is kept either way, so where it folds is set for the round: no ✔ / ✘ refolds it.) */
  .p {
    display: flex;
    flex-wrap: wrap;
    max-width: 100%;
    min-width: 0;
    align-items: center;
    gap: 4px;
    border: 2px solid var(--c);
    border-radius: 8px;
    padding: 3px;
  }
  /* (A 320px window: the chip's parts a little closer, so a short name's chip stays one line. ✔ / ✘ stay as far apart.
     The same in a phone on its side's column, 300px wide at its narrowest.) */
  @media (max-width: 340px) {
    .p {
      gap: 2px;
    }
  }
  .panel.side:not(.dual) .p {
    gap: 2px;
  }
  .p.on {
    box-shadow: 0 0 0 2px var(--c);
  }
  /* (Read out as words, not "black star"; a browser without alt text for it keeps the plain star.) On the name's corner,
     taking no room: the chip keeps its width as the pick goes to another player. (Not on Game over: nobody picks next,
     and a star there reads as the winner's.) */
  .p.picker .sel::after {
    content: '★';
    content: '★' / ', picks next';
    position: absolute;
    top: -9px;
    right: -7px;
    font-size: 13px;
    line-height: 1;
    color: var(--warn);
    pointer-events: none;
  }
  /* (A little narrower than the panel's buttons, as the score is: room for ✔ / ✘ at their size, so a crowded row of chips
     wraps no sooner.) */
  .sel {
    position: relative;
    font-weight: 700;
    border: none;
    padding-inline: 10px;
  }
  .sel.name {
    padding: 6px 10px;
  }
  /* A very long name ends in "…", so its row never runs past the panel. */
  .who {
    display: inline-block;
    max-width: 14em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    vertical-align: bottom;
  }
  .key {
    font-size: 12px;
    opacity: 0.7;
    margin-right: 4px;
  }
  /* The keys are in the Amount box: number keys type the points there, not pick (the key's room kept). */
  .key.gone {
    visibility: hidden;
  }
  /* Their phone dropped. */
  .away {
    margin-left: 4px;
    font-size: 12px;
  }
  .score {
    font-weight: 700;
    min-width: 70px;
    border: none;
    padding-inline: 8px;
  }
  /* (Bold as the score button is: its width, set in ch as the button's is, then comes out the same.) */
  /* The round's headline token beside the score (the plates' big number), bold as the score. */
  .headnum {
    font-weight: 700;
    font-size: 13px;
    white-space: nowrap;
    padding-inline: 2px;
  }
  .score-edit {
    font-weight: 700;
    /* (Its text as wide as the button's: 7px and its 1px edge, the button's 8px.) */
    padding-inline: 7px;
  }
  /* ✔ / ✘: the show's most-clicked pair, where a slip costs points, big enough to hit at once and apart (the chip's gap
     and 2px more). (Their signs at the panel's size, not .small's.) */
  .p .quick {
    min-width: 36px;
    min-height: 32px;
    padding: 4px 8px;
    font-size: 14px;
  }
  .quick + .quick {
    margin-left: 2px;
  }
  /* On the board and in a clue the chips are ✔ / ✘'s height with them or without (a game that doesn't take points for a
     wrong answer keeps no room for them on the board): opening a clue never makes the rows taller. And no taller than
     the chips were before ✔ / ✘ grew (thinner above and below them): a crowded 🤝 partner clue still has every chip in
     sight. */
  .players.marking > .p {
    padding-block: 1px;
    min-height: 38px;
  }
  /* The mark and ✔ / ✘, one group: folded, they go to the chip's second line together, at its right. */
  .judge {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-left: auto;
  }
  /* ✔ / ✘'s place where they aren't offered: unseen, but as wide (the chip's gap still applies). */
  .quick-slot {
    display: contents;
    visibility: hidden;
  }
  .right {
    color: var(--good);
  }
  .wrong {
    color: var(--bad);
  }
  .small {
    font-size: 12px;
  }
  .award input {
    width: 110px;
  }
  /* ＋ Award and − Deduct take the room the row has, up to their whole label: on a crowded row (a long name, a narrow
     window) the name is cut short (…) instead of the row wrapping, which would shrink the stage when a player is picked.
     The amount never is. (Only when not even 12em each is left do they wrap.) They have the room first: ↩ Put back's
     and the flow places' words come after. */
  /* The head: both jobs' words in one cell ("✔ Right" over "＋ Give"), the other one unseen, so the width holds. */
  .award .named .job {
    display: inline-grid;
    flex: none;
  }
  .award .named .job > span {
    grid-area: 1 / 1;
    white-space: nowrap;
  }
  .award .named .job > .other {
    visibility: hidden;
  }
  .award .named {
    display: flex;
    align-items: center;
    gap: 4px;
    flex: 1000 1 12em;
    max-width: max-content;
    overflow: hidden;
  }
  /* (So they get the room first, and what's left goes before the moment's other buttons.) */
  .award > .spacer {
    flex: none;
    margin-left: auto;
  }
  /* ❔ Help's dot: what moved lately, not shown yet (on its corner, taking no room). */
  .help {
    position: relative;
  }
  .newdot {
    position: absolute;
    top: 3px;
    right: 3px;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--accent);
  }
  /* ⬛ Be right back's K: beside the stage its tooltip says it, and a touch screen has no keys (nor tooltips) to need it,
     so there its words keep to one line with ⛶ Stage only's (the column's groups each one line; a small phone's bar three rows). */
  .side .cover-toggle kbd {
    display: none;
  }
  @media (hover: none) {
    .panel > .fixed .cover-toggle kbd {
      display: none;
    }
  }
  /* ▶ Back on while viewers see the card: filled, so it's plain the stream is covered. */
  .cover-toggle.on {
    background: var(--warn);
    border-color: var(--warn);
    color: #000;
    font-weight: 700;
  }
  .divider {
    width: 1px;
    align-self: stretch;
    background: var(--border);
    margin: 0 4px;
  }
</style>
