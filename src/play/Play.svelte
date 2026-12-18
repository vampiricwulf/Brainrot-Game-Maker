<script lang="ts">
  import { stageHooks } from '../lib/actions';
  import { focusRescue, rescuing } from '../lib/focusrescue';
  import { modal, takeFocus } from '../lib/modal';
  import { scrollMore } from '../lib/scrollmore';
  import { keyNote, touchScreen } from '../lib/touch.svelte';
  import { app, clearToast, hint, sceneFrom, toast, toastMs } from '../lib/app.svelte';
  import { clockNow } from '../lib/clocknow.svelte';
  import { prefs } from '../lib/prefs.svelte';
  import { isTextField } from '../lib/undokeys';
  import { oneShot, restOfPress } from '../lib/oneshot';
  import {
    blankName,
    categoryLabel,
    clueCardWords,
    finalName,
    formatPoints,
    GAME_OWNER,
    getClue,
    isBoard,
    isBoardGame,
    isFinal,
    isWagerTile,
    isRpg,
    isSlides,
    MAX_PLAYERS,
    newId,
    PARTNER_GAMES,
    PLAYER_WHEEL,
    questionSlides,
    roundName,
    takesTyped,
    wholePoints,
    type ClueRef,
    type GameSettings,
    type PickerPolicy,
    type RoundRules,
  } from '../lib/model';
  import {
    applyScore,
    awardOpen,
    backToLastRound,
    currentFinal,
    clueName,
    clueNameHere,
    clueReason,
    clueSaid,
    clueScored,
    currentClueInfo,
    ddShowQuestion,
    describeStep,
    undoneText,
    finalAdvance,
    finalBack,
    finalClock,
    finalJudge,
    finalRevealNow,
    finalShow,
    finalShowAnswer,
    finalTag,
    finalUnjudged,
    findClueRef,
    toggleEvent,
    hasWager,
    typedAnswer,
    goToRound,
    introNext,
    nameList,
    newSession,
    openClue,
    playerName,
    redo,
    redoStep,
    restorePlayer,
    answerShowing,
    score,
    skipIntro,
    startIntro,
    toggleUsed,
    undo,
    blankSlide,
    toolOnlyClue,
    answerless,
    stepSlide,
    finalStepFix,
    startTiebreaker,
    tbTag,
    stepOf,
    logZero,
    tiebreakHolds,
    tiedForFirst,
    tiedLeaders,
    winnerKnown,
    finalTakeNewcomers,
    finalLetsNonPositive,
    wagerTile,
    wagerTitle,
    tilePoints,
    forViewers,
    coWinnersHold,
    ownPlayers,
    clueMarks,
    partnerSteal,
    partnerBuzz,
    questionNext,
    stealersLeft,
    slidePosition,
    switchVerdict,
    attachGains,
    stampNoReward,
    seatFirst,
    applyRank,
    askedHead,
    askedPosition,
    askedReason,
    askedUp,
    askTag,
    askedSlide,
    askedSlides,
    hideAskedAnswer,
    stepAsked,
  } from '../lib/session';
  import {
    cardRecipients,
    cardSlides,
    partnerCandidates,
    partnerChoiceLabel,
    sideMoveLabel,
    sidesOn,
    partnerPlayers,
    partnerRules,
    noLoss,
    partnerShares,
    rivalIds,
    rivalsOn,
    raceOn,
    guessOn,
    guessersNow,
    sendCards,
    HIDDEN_WORTH,
    sharesText,
    stealOn,
    wasCopied,
  } from '../lib/partner';
  import { cardLinks, cardWords } from '../lib/phonecard';
  import { canCopyPicture, hasPicture } from './host/cardcopy';
  import { cardsOut, dropOverCards, finalRecipients, sendCard, sentToText, tileRecipients } from '../lib/sentcards';
  import { dropGonePhones } from '../lib/deals';
  import { closeCardWindow } from '../lib/cardwindow.svelte';
  import { confirmScore, dropOffersBut, followKeptRow, scoreNow, scoresAt, skipScore } from './host/offered.svelte';
  import { forgetRecipients, recipientsOf } from './host/tilecardpicks.svelte';
  import {
    anywayLabel,
    answerRow,
    asked,
    beforeToolGoes,
    ddWaits,
    doneSay,
    doneStep,
    escBounce,
    finalWaits,
    goOnDecision,
    inside,
    leftNow,
    mainStep,
    onVerb,
    revealStep as revealGoStep,
    everyonePassed,
    judgedOn,
    mergeItems,
    ringNow,
    swallowSay,
    todo,
    type Check,
    type GoActs,
    type GoCtx,
    type FinalNow,
    type GoPanel,
    type PartnerNow,
    type GoSource,
    type Inside,
    type LeftItem,
    type QuietKind,
    boardKeyAsks,
    liveQuiet,
    raceFirstPress,
    type BoardPress,
    type Quick,
    type Step,
  } from './host/goon';
  import {
    addTime,
    clockWords,
    musicTrack,
    newLive,
    overlayDoneAt,
    setMusic,
    startTimer,
    tileToolUp,
    timerRemaining,
    timerResumed,
    toggleTimer,
    toolOverlay,
    type Live,
    type StageAction,
    type TimerState,
  } from '../lib/live';
  import { answerWall, fitWall, wallQuestion } from '../lib/answerwall';
  import { questionsOnAir, type Typing } from '../lib/onair';
  import { WALL_MOST } from './stagefit';
  import {
    answerRoundId,
    askedTyped,
    buzzAnswerUp,
    buzzArm,
    buzzClueOpened,
    buzzDone,
    buzzFromRoom,
    buzzIdle,
    buzzOpensShut,
    buzzReset,
    buzzResetOut,
    buzzWaitsForU,
    uResets,
    buzzTake,
    cardsFullText,
    newBuzz,
    partnerAnswerId,
    raceGuesses,
    roomCardsFull,
    teamsOn,
    buzzedAgain,
    buzzKey,
    lockAnswers,
    tiebreakOut,
    tiebreakerRoundId,
    whoBuzzed,
    type BuzzState,
  } from '../lib/buzz';
  import { KICK_BLOCK_MS } from '../lib/buzzproto';
  import {
    buzzerBase,
    buzzerOn,
    closeRoom,
    endRoom,
    inRoom,
    kept,
    onRoomAnswer,
    onRoomBuzz,
    onRoomCardSeen,
    onRoomColor,
    onRoomPasses,
    onRoomQueue,
    onRoomWager,
    rejectPhone,
    rejoinRoom,
    remote,
    roomCanFree,
    roomHasAnswers,
    roomHasPassFinal,
    roomMembers,
    unpassSeat,
  } from '../lib/remote.svelte';
  import { judgeAllPlan, letter, rightChoice, usableChoices } from '../lib/choices';
  import { clearRoom, type SavedRoom } from '../lib/persist';
  import type { RoomQueue } from '../lib/roomlink';
  import PhoneRoom from './PhoneRoom.svelte';
  import PhoneChip from './host/PhoneChip.svelte';
  import OnStream from './OnStream.svelte';
  import { forgetNotBack, phonesBackState, phonesNotBack } from './host/phoneaway.svelte';
  import {
    applyScoreCard,
    leaveRoundTools,
    openDice,
    openPlayerWheel,
    openWheel,
    quickDice,
    rollDice,
    scoreCardsLeft,
    spinningRolls,
    spinWheel,
    startRollOff,
    toggleScoreboard,
    wheelSpentUp,
  } from '../lib/overlay';
  import type { AskedQuestion, DicePreset } from '../lib/model';
  import { tileDice } from '../lib/tools';
  import { dailyDoublesShort } from '../lib/validate';
  import type { Place } from '../lib/historylabel';
  import { mark, step } from '../lib/history.svelte';
  import { obsKeyed } from '../lib/colors';
  import { announce } from '../lib/announce';
  import { keyedRoundColors, keyedThemeColors, otherStageKey, roundStageColors, STAGE_KEYS } from '../lib/theme';
  import ToolLauncher from './host/ToolLauncher.svelte';
  import PlateMore from './host/PlateMore.svelte';
  import { bank, closeBank, openBankFor, toggleBank } from './host/bankbox.svelte';
  import KeysHelp from './KeysHelp.svelte';
  import { BEFORE, KEYS_FIRST } from './hostkeys';
  import Stage from '../lib/Stage.svelte';
  import PlayerList from '../editor/PlayerList.svelte';
  import { RememberedFold } from '../lib/fold.svelte';
  import { rowPhoneActs, rowPhoneWord, teamRow } from './host/rowphone';
  import PlayerStarts from '../editor/PlayerStarts.svelte';
  import StartsSecretNote from '../editor/StartsSecretNote.svelte';
  import { ownStartsSet } from './roster';
  import { playerFields, settleGains } from '../lib/toolset';
  import { liveGame, tokenFields, tokenOf } from '../lib/tokens';
  import { tokenDraft } from '../lib/newtoken';
  import { panelViewer, statWhere } from '../lib/visibility';
  import { lockSeatsHint } from '../lib/phonesheet';
  import GameRules from './GameRules.svelte';
  import RoundRulesFields from '../editor/RoundRulesFields.svelte';
  import { roundOverrides, roundRulesTip, roundsOwning } from '../lib/rulesgist';
  import SettingsDialog from '../editor/SettingsDialog.svelte';
  import InlineAsk from './host/InlineAsk.svelte';
  import AudienceView from './AudienceView.svelte';
  import type { HostAsk, PlayerVerbs } from './host/slots.svelte';
  import { setTypedScore } from './host/scoreset';
  import { selectItems, stageMenuOf, type Moment, type StageItem, type StageRow } from './host/stagemenu';
  import { CHECK, FLOW, rollOffHeading, VERBS } from './host/verbs';
  import { CHECK_GUARD_MS, DOUBLE_CLICK_MS, KEY_GUARD_MS } from './host/guard';
  import { focusedQuietly, focusMain, focusQuiet } from './host/focus';
  import HostPanel from './HostPanel.svelte';
  import ModeCards from './ModeCards.svelte';
  import JoinAsk from './JoinAsk.svelte';
  import BuzzTest from './BuzzTest.svelte';
  import { notJoined, waitingFor } from './phonewords';
  import { keptScores, savedWhen } from './keptgame';
  import { stageWords } from './stagewords';
  import ScoreLog from './ScoreLog.svelte';
  import HostInfo from './HostInfo.svelte';
  import AudioHelp from './AudioHelp.svelte';
  import SoundWarnings from './host/SoundWarnings.svelte';
  import { cueHere, playCue } from './cues';
  import { BUILTIN } from '../lib/sounds';
  import { watchSinks } from '../lib/audioout.svelte';
  import {
    closedClue,
    copySettingParts,
    finalNextStep,
    lastAction,
    logged,
    reopenClue,
    openWagerTile,
    leaveWagerTile,
    shutWagerTile,
    reopenWagerTile,
    startStep,
    playStep,
    redoAction,
    redoFrom,
    revealStep,
    setPicker,
    settingParts,
    nextPicker,
    stepText,
    undoAction,
    whoWasWhoStep,
    type Undone,
  } from '../lib/toolset';
  import { awardJob, awardVerdict, groupPops, missCounts, pressIds, rankPops, stopsTimer } from './flow';
  import { plateDiffs } from './platediff.svelte';
  import RankRow from './host/RankRow.svelte';
  import { rankBack, rankFor, rankPick, rankTie, rankWhyNot, unrankedCovers, type RankNow } from './host/rankops';
  import { rankText } from '../lib/rank';
  import { missesFreeNow } from '../lib/rules';
  import { awardMovesPicker, pickerMenu, pickerPolicy } from '../lib/picker';
  import { nextUndo, redoStepBlocker, stillUndone, type TimelineRow } from '../lib/timeline';
  import {
    addLive,
    bigObject,
    droppedFile,
    dropHere,
    everythingOn,
    giveTo,
    joinPartyNow,
    moveGroup,
    moveObject,
    objectAt,
    objectMenu,
    objectName,
    pickUp,
    removeObject,
    rpgNow,
    selectionWords,
    sendPlayers,
    START_FIRST,
    staysWords,
    stepParty,
    talkTitle,
    toggleMap,
    tokenMenu,
    tokenQuestion,
    type AvatarDrop,
    type BandPick,
    type RpgAsk,
    type StagePoint,
    type TokenAskReq,
  } from './rpg/hostops';
  import { closeMenu, dropMenu, isMenuKey, showMenu, type MenuEntry, type MenuItem } from '../lib/menustate.svelte';
  import { browserMenuFits } from '../lib/nomenu';
  import { longPress } from '../lib/longpress';
  import { currentPlayer, ensureBoard, HOP_MS, spaceSaid, turnKey, unrevealed, waysNow, type ArrowWay } from '../lib/boardgame';
  import { activeParty, ensureWorld, focusRef, musicAt, refindPositions } from '../lib/rpg';
  import { hiddenNow, itemShown, spaceSeen } from '../lib/hidden';
  import {
    boardNow,
    isMover,
    landerToPick,
    moveCounts,
    moveNow,
    moverResult,
    moverSliceNoNumber,
    moverSliceWords,
    putMoverAway,
    rollMover,
    setSpaceShown,
    runSpace,
    sendNow,
    setTurn,
    sideTool,
  } from './boardgame/bgops';
  import { boardEdit, editAt, setEditing } from './boardgame/boardedit.svelte';
  import { zoneRolled } from './boardgame/zoneturn.svelte';
  import { partnerUpVerbs, playerMenu, revealVerbs, type SeatPhone } from './playermenu';
  import { makeUp, passUp, rollUp, type UpHost } from './whosup';
  import { padMove } from './numpad';
  import PlayerCard, { playerCards } from './rpg/PlayerCard.svelte';
  import PlayersTools from './rpg/PlayersTools.svelte';
  import { editScreen } from './rpg/screenedit.svelte';
  import { boxNext, dragDone, dragGhost, dropHover, itemDrag, plateMore } from './dragdrop.svelte';
  import Avatar from '../lib/rpg/Avatar.svelte';
  import { shopBuy, wareMenu } from './host/shopops';
  import { stockAsk } from './host/shopask.svelte';
  import { SLIDE_H, SLIDE_W } from '../lib/model';
  import { clone } from '../lib/ops';
  import type { ActionEvent, Clue, ClueCard, Dir8, FinalRound, Game, ScoreEvent, Session, SlideElement, StatField } from '../lib/model';
  import { codeOnCover, type Pop } from '../lib/live';
  import { CLICK, CLICK_AGAIN_MS, stageClick, type Click, type ClickAct, type ClickNow } from '../lib/stageclick';
  import {
    audience,
    audienceTitle,
    closeAudienceWindow,
    closeScoresWindow,
    hideFromViewers,
    showToViewers,
    openScoresWindow,
    scoresWindow,
    sound,
    mediaCommand,
    onAudienceKey,
    openAudienceWindow,
    pushGame,
    pushLive,
    pushSession,
    pushState,
  } from '../lib/sync.svelte';
  import { mediaUsage, slideMediaIds } from '../lib/usage';
  import {
    forgetStageMedia,
    gameSound,
    keyTarget,
    localMedia,
    openMediaPopup,
    popupFailed,
    remoteMedia,
    sounding,
    stopAll as stopListed,
  } from '../lib/mediactl.svelte';
  import { registerGameFonts } from '../lib/fonts';
  import { prizeClock, prizeGivenHere, prizeShowing, prizesEntering, prizesSaid, shownSecs, type PrizeClock } from '../lib/prizes';
  import { objectToken, placedToken, spaceToken, stageItemToken, thingToken } from './host/tokenfly';
  import { inTauri, popupBlocked, toggleFullscreen } from '../lib/platform';
  import { onDestroy, onMount, setContext, tick, untrack } from 'svelte';
  import { NEXT_GAME } from './host/nextgame';
  import { PANEL_AREA, type PanelPlace } from './host/panelarea';
  import { MediaQuery } from 'svelte/reactivity';
  import { createPhones } from './host/phones.svelte';
  import { createPregame } from './host/pregame.svelte';
  import { createPartner } from './host/partner.svelte';
  import { amountHidden } from './host/worth';
  import { createMidgame } from './host/midgame.svelte';
  import ShrinkDialog from '../editor/ShrinkDialog.svelte';
  import { openShrinkDialog, shrinkDialog } from '../lib/shrink/dialog.svelte';
  import { jobFor, progressText, stopAll } from '../lib/shrink/jobs.svelte';
  import {
    findItem,
    isBoardMoment,
    isCovered,
    itemsOnStage,
    placedPicture,
    pointInBox,
    slideHolder,
    slideOnStage,
    roundSlideOnStage,
    stageMoment,
    toStage,
  } from '../lib/stageitems';
  import { endStageDrag, stageSel, unpick } from './stagepick.svelte';
  import {
    addPicture,
    addStageFile,
    addText,
    addVideo,
    hereRow,
    hideAllAgain,
    copyItem,
    coverLabelNow,
    deleteItem,
    deletePlaced,
    duplicate,
    itemMenu,
    pasteItems,
    nudgeItem,
    nudgePlaced,
    placedAt,
    placedMenu,
    setItemText,
    touchSlide,
    uncover,
    showAll,
    showNext,
    showValue,
    valueTurn,
    rankHook,
  } from './host/stageops';
  import { clipboard, copyFromMenu, pastingOurs } from '../lib/clipboard.svelte';
  import MediaPicker from '../editor/slide/MediaPicker.svelte';
  import { fileKind, isGameDrop } from '../lib/mediadrop';
  import { pickFile, safeFilename, saveFile, savedWhere } from '../lib/fileio';
  import { answerKeyHtml } from '../lib/answerkey';
  import { ACCEPT } from '../lib/media.svelte';
  import LiveItemsEditor from './LiveItemsEditor.svelte';
  import { holdWakeLock } from '../lib/wakelock';
  import { keepComputerAwake } from '../lib/desktop.svelte';

  let {
    onexit,
    oncancel,
    onresume,
    onnextgame,
    gameRev = 0,
    gameCopy,
    editsDiffer = false,
  }: {
    /** Leave the game: `keep`, it stays saved and resumable (Exit asks); else it's discarded. */
    onexit: (keep: boolean) => void;
    /**
     * The pre-game screen's ▶ Resume: play on with the game kept to resume (with the editor's version of the game:
     * `withEdits`), shown as picked here. The pre-game's buzzer room, if one is open, goes with it.
     */
    onresume?: (withEdits: boolean, room: SavedRoom['remote'] | null) => void;
    /**
     * Pre-game "Back to editor" ("Back" to the start screen in a player-only file): nothing was played, so nothing is
     * saved or cleared. ◀ Fix in editor's `fix`: the editor tab of the first thing to check (a round's id, 'media'…);
     * a check's own Fix ›, its tab and `at`, the place on it.
     */
    oncancel: (fix?: string, at?: Place) => void;
    /**
     * Game over › ▶ Next game…: back to the editor to open the stream's next game (Open… / Recent games). The buzzer
     * room (and its players) and the audience window stay up for it.
     */
    onnextgame?: () => void;
    /** Goes up when the game in play changes (App's watcher). */
    gameRev?: number;
    /** That watcher's plain copy of the game (null until it has started). Never read inside an effect. */
    gameCopy?: () => Game | null;
    /**
     * App's answer, a moment after changes stop: the editor's game differs from the game kept to resume, so "Resume with
     * my edits" is offered. (Worked out here, it read the whole game on every key of a player's name.)
     */
    editsDiffer?: boolean;
  } = $props();

  // Play is only mounted when these exist.
  const game = $derived(app.playGame!);
  const session = $derived(app.session!);

  // Resuming into an open clue starts with its Amount (a Daily Double's wager, and who's playing it), as picking it did.
  const ddUp = untrack(() => (session.dd?.stage === 'question' ? session.dd : null));
  /** The open clue, as the buzzers' saved state names it. */
  const clueKey = (c: ClueRef | null | undefined) => (c ? `${c.round}.${c.cat}.${c.row}` : null);
  // Phone buzzers: resuming mid-clue (or mid-tiebreaker), whoever was answering still is (see the buzzers below).
  const buzzUp = untrack(() => (session.remote?.buzz && session.remote.buzz.clue === buzzKey(session) ? session.remote.buzz : null));
  // A partner clue: nobody picked (Enter judges it, or presses its main button), and the Amount is the tile's value.
  // (Its steal is answered as any clue: whoever was answering it still is.)
  // (One whose guessers buzz in: whoever buzzed still answers, as on any clue.)
  const partnerUp = untrack(() => session.phase === 'clue' && !!session.partner && !partnerSteal(session) && !partnerBuzz(session));
  let selected = $state<string[]>(ddUp?.playerId ? [ddUp.playerId] : !partnerUp && buzzUp?.phase === 'answering' && buzzUp.answering ? [buzzUp.answering] : []);
  /** The host panel's Amount row opened by hand (± Points…, or a number key in an RPG or board-game round). */
  let amountOpen = $state(false);
  let amount = $state<number | null>(
    // (A question pop-up up over the tile: its worth, as it came up.)
    ddUp
      ? (ddUp.wager ?? null)
      : untrack(() => (session.phase === 'clue' ? askedUp(session)?.value : undefined) ?? currentClueInfo(session, game)?.value ?? null),
  );
  /**
   * The Amount is a number of its own, not the open tile's value (the host typed it, or it's a question pop-up's worth):
   * in one window the panel says it while the tile's value is hidden in play. Off wherever the tile's value (or nothing)
   * is put there: set the Amount with setAmount.
   */
  let amountOwn = $state(untrack(() => session.phase === 'clue' && typeof askedUp(session)?.value === 'number'));
  function setAmount(n: number | null, own = false): void {
    amount = n;
    amountOwn = own;
  }
  /** What the Amount is as a tile opens: its value (at a Daily Double's question, the wager). */
  const tileAmount = (): number | null => (session.dd?.stage === 'question' ? (session.dd.wager ?? null) : (currentClueInfo(session, game)?.value ?? null));
  let showLog = $state(false);
  /** The game has tokens or stats (or the show made some up): the toolset (tokens & stats, sheets) is in every round. */
  const toolsetOn = $derived(!!(game.statFields?.length || session.madeUp?.length));
  /**
   * 👥 Players shows each player's tokens and stats under their row (their card): in a game with tokens or stats, and
   * in RPG and board game rounds (knocked out, their avatar, tokens made up for the show). The 1-9 keys and the round's
   * box pick who.
   */
  const cardsOn = $derived(toolsetOn || session.phase === 'rpg' || session.phase === 'boardgame');
  /**
   * 👥 Players, open at a player's card (I, or 👥 Their sheet on their menu): it scrolls to it and flashes. (In
   * a round with no cards, just 👥 Players.)
   */
  function openCards(who?: string): void {
    if (!showPlayers) openPlayers();
    if (!who) return;
    // (Their card flashes where there are cards; in a plain game, their row.)
    if (cardsOn) playerCards.flash = who;
    else void tick().then(() => midRoster?.flashRow(who));
  }
  /** 👥 Players' score chip asking for a player's new score, under their row (null: not asking). */
  let rosterScoreAsk = $state<string | null>(null);
  $effect(() => {
    if (!showPlayers) untrack(() => (rosterScoreAsk = null));
  });
  /**
   * ✎ Set on a score in 👥 Players: its own ↶ Undo step, the same as a set on the host panel's chip. The players' step
   * under way ends first (else the set would fold into it, "Changed the players"), and the next one begins after.
   */
  function setRosterScore(id: string, typed: string): void {
    commitRoster(null, { reopen: false });
    const ok = setTypedScore(session, id, typed, sym);
    beginRoster();
    if (ok) rosterScoreAsk = null;
  }
  /** 👥 Players in the game (✎ Rename… and I open it at a player's row). */
  let midRoster = $state<ReturnType<typeof PlayerList>>();
  /**
   * 👥 Players with tokens shows them first (docs/HOST-UX-SPEC.md 4.4): the roster's tools (names, colours, order, phones,
   * removing a player) fold behind ✎ Edit players at its top, closed to start and remembered on this computer. ✎ Rename…
   * (or F2) opens them for this time. (A game with no tokens or stats has no cards: its roster is open, as before.)
   */
  const rosterFold = new RememberedFold('jb.playersRosterOpen');
  /** ✎ Rename… on a player's menu: 👥 Players, open at their row, their name ready to type over. */
  function renamePlayer(who: string): void {
    hideControls = false;
    if (!showPlayers) openPlayers();
    void tick().then(() => midRoster?.rename(who));
  }
  // A round's box asked for a player's card (its 👥 by their name): 👥 Players, open at it.
  $effect(() => {
    const who = playerCards.ask;
    if (!who) return;
    untrack(() => {
      playerCards.ask = null;
      hideControls = false;
      openCards(who);
    });
  });
  /**
   * Shift+I (and its menu line's 📺 Show their sheet): the first selected player's sheet on screen; again, the next
   * selected player's, then off. Where there are sheets (cardsOn).
   */
  function sheetKey(): void {
    if (app.live.overlay?.kind === 'sheet') {
      const at = selected.indexOf(app.live.overlay.playerId);
      // (A sheet put up from a player's menu: the first selected player's next.)
      const next = selected[at + 1];
      app.live.overlay = next ? { kind: 'sheet', nonce: newId(), playerId: next } : null;
      announce(next ? `${playerName(session, next)}’s sheet on screen` : 'Sheet off screen');
      return;
    }
    const id = selected[0] ?? session.players[0]?.id;
    if (!id) return;
    app.live.overlay = { kind: 'sheet', nonce: newId(), playerId: id };
    announce(`${playerName(session, id)}’s sheet on screen`);
  }
  /** The 📜 Log's "Only scores" tick (L opens it as it was left; right-clicking ↶ Undo or ↷ Redo, the whole list). */
  let logScoresOnly = $state(false);
  let showPlayers = $state(false);
  // (✎ Rename… opened the roster's tools for this time only: closed, 👥 Players is as the host left ✎ Edit players.)
  $effect(() => {
    if (!showPlayers) untrack(() => (rosterFold.here = null));
  });
  // One Bank on screen at a time: opening 👥 Players closes the tools row's 🏦 Bank box.
  $effect(() => {
    if (showPlayers && untrack(() => bank.open)) untrack(closeBank);
  });
  /**
   * The round being played, for ⚖ Rules mid-game: its own rules at the top of the window, and the game's it sets
   * otherwise noted beside them.
   */
  const rulesRound = $derived(game.rounds[session.currentRound]);
  /**
   * A change to the round being played's own rules, from ⚖ Rules: made in the game played as one 📜 Log step (Ctrl+Z on
   * the game screen takes it back), and kept in the editor's copy as one undoable step there (as ⚖ Game rules' changes are).
   */
  function applyRoundRule(label: string, set: (r: RoundRules & { picker?: PickerPolicy }) => void): void {
    const r = rulesRound;
    if (!r) return;
    const lets = isFinal(r) ? finalLetsNonPositive(game, r) : null;
    if (app.pregame) set(r as RoundRules);
    else logged(session, `⚖ ${label}`, () => set(r as RoundRules), game);
    // (The Final being played: who's in it was settled as its wagers began. Said, so the change doesn't seem to do nothing.)
    if (isFinal(r) && session.phase === 'final' && session.final?.roundId === r.id && finalLetsNonPositive(game, r) !== lets)
      hint('Who plays this Final is set already: tick players in or out at the wagers');
    // (The app's copy of this game: the editor's, or a play-only file's own, as ⚖ Game rules' changes are kept.)
    const ed = app.game.id === game.id ? app.game.rounds.find((x) => x.id === r.id) : undefined;
    if (ed && ed !== r) step(label, () => set(ed as RoundRules), { during: 'play' });
  }
  /**
   * A change in ⚖ Rules' Every round mid-game: one 📜 Log step (Ctrl+Z on the game screen takes it back). The editor's
   * copy of the game follows the game's rules by itself (pregame.svelte.ts, RULES).
   */
  function applyGameRule(label: string, change: (s: GameSettings) => void): void {
    if (app.pregame) change(game.settings);
    else logged(session, label, () => change(game.settings), game);
  }
  /**
   * An Undo or Redo of a mid-show change in ⚖ Rules, 📺 On stream or a buzzer setting: the editor's copy of this game
   * follows it (one step there, as the change was), so ◀ Back to editor finds what's played.
   */
  function settingsFollow(a: ActionEvent, undone: boolean): void {
    const parts = settingParts(a);
    if (!parts.length || app.game.id !== game.id || app.game === game) return;
    step(`${undone ? 'Undid' : 'Redid'} ${a.text}`, () => copySettingParts(game, app.game, parts), { during: 'play' });
  }
  /** ⚖ Rules mid-game (the host panel's ⚖ Rules): this round's, then the same rules as before the game, in a window. */
  let showRules = $state(false);
  /** ⚖ Rules opened from the 📱 pop-up's "⚖ Rules ›": "Open the buzzers" is ringed (and has the keys), until it closes. */
  let rulesRing = $state(false);
  /** ⚖ Rules opened from ⬛'s right-click › ✎ The card’s words…: the keys go to the card's words, at 📺 On stream. */
  let rulesWords = $state(false);
  $effect(() => {
    if (!showRules) rulesRing = rulesWords = false;
  });
  let hideControls = $state(false);
  let showKeys = $state(false);
  /**
   * 📺 Show the Starting soon card (📺 On stream's first line, one window, before Start): viewers see the audience window's Starting soon card (the QR
   * code and room code, the countdown, who's playing) on the stage, where the stage is in the game, instead of the
   * set-up page. Esc, or ◀ Back to setup, comes back.
   */
  let joinScreen = $state(false);
  let joinBtn = $state<HTMLButtonElement | null>(null);
  /** The keys window opens on the keys of what's being played (the pre-game screen's own there). */
  const keysFirst = $derived(app.pregame ? BEFORE : KEYS_FIRST[session.phase]);
  /** 🔊 Sound: Test sound, output device, Discord/OBS steps. */
  let showSound = $state(false);
  /** P was pressed: the next 1–9 sets the picker. */
  let pickerPending = $state(false);
  /**
   * 🏅 Rank, open (Shift+Q, 🏅 Rank in the tools row, a ranked cover uncovered): what it ranks and who's placed so far.
   * It takes the Amount row's place; the number keys place players, Enter gives the points (giveRank), Esc closes it.
   */
  let ranking = $state<RankNow | null>(null);
  /** Everyone in the final reveal is judged and N was pressed once: the next N finishes the game. */
  let finishArmed = $state(false);
  /**
   * Wagers (a Daily Double's, the Final's): "Ignore the limit" is ticked, so a wager over its max (their score, or the
   * game's wager floor if that's more) doesn't hold up N / Show question. Unticked by default: the max holds.
   */
  let wagerLimitsOff = $state(false);
  /** Seconds typed in the host panel's timer box: T starts that countdown, like its Start button. */
  let timerSeconds = $state<number | null>(null);
  /**
   * The moment the typed seconds were for: the phase, the round, the open clue, the Final being played, and a slides
   * round's slide. Seconds typed once are that moment's only: a new clue (or the board, an undo or a reopen) empties the
   * box, so the next Start or T takes that clue's own countdown (the Final's, or the game's) again.
   */
  const timerMoment = $derived(
    JSON.stringify([
      session.phase,
      session.currentRound,
      session.currentClue ? clueKey(session.currentClue) : null,
      session.phase === 'final' ? (session.final?.roundId ?? null) : null,
      session.phase === 'slides' ? (session.slide ?? 0) : null,
    ]),
  );
  $effect(() => {
    void timerMoment;
    untrack(() => (timerSeconds = null));
  });
  // The play screen open (the pre-game screen, the game, its results): the screen stays awake, asked again each time the
  // window shows, and in the desktop app the computer doesn't sleep either; let go once it's left.
  $effect(() => {
    const stop = holdWakeLock();
    keepComputerAwake(true);
    return () => {
      stop();
      keepComputerAwake(false);
    };
  });
  /** RPG rounds: the object whose card is open in the host panel. */
  let rpgObject = $state<string | null>(null);
  /** RPG rounds: the objects selected on the stage (Shift/Ctrl+click, or a box): they drag with the selected players. */
  let rpgSelObjects = $state<string[]>([]);
  /**
   * RPG rounds: the selection a click on an empty spot, a box, Esc or ✕ just cleared or replaced: “↩ Select them again”
   * brings it back, for 5 s (a selection is never an undo step, so Ctrl+Z can't).
   */
  let rpgAgain = $state<{ players: string[]; objects: string[] } | null>(null);
  /** RPG rounds: the host's full map is open (J). */
  let rpgMap = $state(false);
  /** RPG rounds: a name or text the host panel is asking for (right-clicking the stage asks for text there). */
  let rpgAsk = $state<RpgAsk | null>(null);
  /** Board-game rounds: the steps typed or rolled in the host panel (Enter moves them). */
  let bgSteps = $state<number | null>(null);
  /** The movement wheel's slice this turn's spin landed on, when it names no number (“Lose a turn”): Enter says so. */
  let bgNoNumber = $state<string | null>(null);
  // The Steps box's count is kept here, not in the host panel (H takes that away). A new turn starts with no count (the
  // last player's roll isn't theirs), and a move uses it up; an Undo of a move puts its count back, so Enter moves it again.
  /**
   * The round, whose turn it is and their move so far, as text: a shuffle, an award or any other step leaves it (and the
   * count) alone, and so does running the landing. (The round too: the next board's first turn can look just like this one's.)
   */
  const bgTurnKey = $derived.by(() => {
    const { bs } = boardNow(game, session);
    return bs ? JSON.stringify([session.currentRound, currentPlayer(bs) ?? null, bs.turns ?? 0, bs.last ? { ...bs.last, ran: undefined } : null]) : '';
  });
  $effect(() => {
    void bgTurnKey;
    bgNoNumber = null;
    // (The redo list read untracked: any step, a Shuffle say, starts it afresh, and that mustn't empty a roll waiting here.
    // Only a move undone in this round: another round's count isn't for whoever's turn it is in this one.)
    bgSteps =
      untrack(() => {
        const top = session.actionRedo?.at(-1);
        return top && top.round === session.currentRound ? moveCounts.get(top.id) : undefined;
      }) ?? null;
  });
  // A new turn empties the Amount box too: points typed (or a question's) on an earlier turn aren't this one's, and Enter
  // would give them away instead of moving. (Not a move: points typed this turn stay, for 100, 1 Enter, 2 Enter.)
  const bgAmountKey = $derived.by(() => {
    const { bs } = boardNow(game, session);
    return bs ? turnKey(session.currentRound, bs) : '';
  });
  $effect(() => {
    if (bgAmountKey) untrack(() => setAmount(null));
  });
  // A slice's buttons kept under the landing box (its ↔ Move put the wheel away) go at the next turn, or once a wheel or
  // dice is up again (the next spin). (A round change drops them with its offers: dropOffersBut.)
  $effect(() => {
    const turn = bgAmountKey;
    const o = app.live.overlay;
    const tool = o?.kind === 'wheel' || o?.kind === 'dice';
    untrack(() => followKeptRow(turn, tool));
  });
  /** The roll or spin whose count already went in: S hiding or bringing it back doesn't put it back over a typed count or a new turn's empty box. */
  let bgFilledFrom: unknown = null;
  $effect(() => {
    // Every roll or spin of the round's own mover, once it has landed on stream (under the scores too).
    const { round, bs } = boardNow(game, session);
    const o = toolOverlay(app.live);
    // (A roll made for another player, one whose turn was skipped while it rolled, fills in nobody's count: see turnOf.)
    const turn = bs ? currentPlayer(bs) : undefined;
    if ((o?.kind === 'dice' || o?.kind === 'wheel') && o.tagged?.length && !(turn && o.tagged.includes(turn))) return;
    const key = o?.kind === 'dice' ? o.roll : o?.kind === 'wheel' ? o.spin : null;
    const r = round ? moverResult(game, round, o) : null;
    // (A movement wheel whose slices name no number fills in nothing: the host is told why, once a spin. One that
    // landed on a slice with none, “Lose a turn”, says nothing until Enter.)
    const words = round && r === null ? moverSliceNoNumber(game, round, o) : null;
    const landed = round && r === null ? moverSliceWords(round, o) : null;
    if ((r === null && words === null && landed === null) || key === bgFilledFrom) return;
    const fill = () => {
      bgFilledFrom = key;
      if (r !== null) {
        bgSteps = r;
        // (Spaces act by themselves: the piece moves that many, a beat later, HOST-UX-SPEC 3.3.)
        midgame.selfMove();
      } else {
        bgNoNumber = landed;
        if (words !== null) hint(`No number on “${words}”: type the steps (slices named “3” or “Back 2” fill them in)`);
      }
    };
    const wait = o && (o.kind === 'dice' || o.kind === 'wheel') ? overlayDoneAt(o) - Date.now() : 0;
    if (wait <= 0) return void fill();
    const t = setTimeout(fill, wait);
    return () => clearTimeout(t);
  });
  /** RPG rounds: the full map was opened to send these players somewhere (from their menu). */
  let rpgMapSend = $state<{ players: string[]; label: string } | null>(null);
  /** Board-game rounds: the space whose card is open in the host panel (clicked on the stage). */
  let bgSpace = $state<string | null>(null);
  /** The player whose score the host panel is asking for (✎ Set the score… in their menu). */
  let editingScore = $state<string | null>(null);
  /**
   * Single window: the host panel's box while the keys (❔ Help) or 👥 Players are open. They show in there, never over the stage
   * viewers see (they scroll in the panel's own box, so the stage keeps its size).
   */
  let panelBox = $state<{ top: number; left: number; width: number; height: number } | null>(null);
  /** What each combined Undo took back (from the score log or the action log), so Redo goes back the same way. */
  const undone = $state<Undone[]>([]);

  const sym = $derived(game.settings.currencySymbol);
  // (▶ Test this round never goes on stream: an audience window left open keeps its card, and the test plays here.)
  const dual = $derived(audience.open && !app.test);
  // One window (the audience window closed): words selected in the host's own text (copied into chat) don't stay blue
  // on stream. (A field keeps what's selected in it.)
  $effect(() => {
    if (dual) return;
    const s = getSelection();
    if (s && !s.isCollapsed && !isTextField(document.activeElement)) s.removeAllRanges();
  });
  /**
   * Single window: a list or window open in the host panel (?, L, 👥 Players, ⚖ Rules, 🔊 Sound, 🗜 Make smaller, the
   * RPG's ⤢ Full map, ✎ Edit board's ⚙ Buttons).
   */
  const panelWindow = $derived(!dual && (showKeys || showPlayers || showRules || showLog || showSound || !!shrinkDialog.open || rpgMap || !!boardEdit.buttons));
  /** The pre-game screen's "things to check" box (the bar at the foot brings it into view). */
  let checksEl = $state<HTMLElement>();
  /** A window wide for its height (1280×720, 1920×1080), where a tall host panel fits better beside the stage. */
  const wide = new MediaQuery('(min-aspect-ratio: 3/2) and (min-width: 1000px)');
  /** The pre-game screen's two columns (its CSS's breakpoint): ✅ Before you start goes at the foot of the right one. */
  const twoCols = new MediaQuery('(min-width: 1200px)');
  /**
   * A phone on its side (a short landscape touch screen): under the stage the panel would leave it a strip. Only one wide
   * enough (560px and 3:2 or wider) that the stage beside the column is bigger than it was under the panel: a narrower
   * short window (480×320, a phone upright whose keyboard took half its height) keeps the panel under the stage.
   */
  const phoneSide = new MediaQuery('(orientation: landscape) and (max-height: 500px) and (min-width: 560px) and (min-aspect-ratio: 3/2) and (pointer: coarse)');
  // RPG and board-game rounds have a tall host panel (the player cards, the round's own controls): with an audience
  // window, on a wide window, it goes beside the host's stage copy instead of under it. In one window it stays under the
  // stage, as in every other round: the stage viewers see keeps one size and place the whole game (its rows scroll).
  // A phone on its side, one window, is the exception: there the panel is a column beside the stage at every moment,
  // the whole game, so the stage is far wider than under it (about twice on a big phone) and still keeps one size and place.
  const side = $derived(dual ? wide.current && (session.phase === 'rpg' || session.phase === 'boardgame') : phoneSide.current);

  // Timeouts that touch the live state (score pops, roll-off pickers) are cancelled if the game is left.
  const pending = new Set<ReturnType<typeof setTimeout>>();
  function later(fn: () => void, ms: number): void {
    const id = setTimeout(() => {
      pending.delete(id);
      fn();
    }, ms);
    pending.add(id);
  }

  // Mirror state to the audience window whenever it changes. Before Start, viewers get a "Starting soon" card and no
  // session: the board would give away the categories the round intro reveals.
  // The game goes as App's plain copy (its watcher), and only while a window is open: copying the whole game on every
  // change made ▶ Play and each rule ticked lag in big games. What changed goes together a moment later, the game
  // first, so a viewer never gets a session or overlay that refers to a part of the game it hasn't got yet.
  const viewers = $derived((audience.open || scoresWindow.open) && !app.test);
  // The files only a quick 🤫 card shows (added in play: the game uses them nowhere else) stay out of the viewers' copy
  // of the game after a reload or Resume too, as when they were added (CardSend).
  untrack(() => {
    // (No card with a file of its own, as in a new game: nothing to look up. Looking through a big game took a while.)
    const ids = (session.cards ?? []).flatMap((c) => ('slide' in c.content ? slideMediaIds(c.content.slide) : []));
    if (!ids.length) return;
    const used = mediaUsage(game);
    // (A picture put on the stage is for viewers, though.)
    const onStage = new Set(slideMediaIds({ background: {}, elements: Object.values(session.stageItems ?? {}).flat() }));
    hideFromViewers(ids.filter((id) => !used.has(id) && !onStage.has(id)));
  });
  let sentGame: Game | null = null;
  let outSession: Parameters<typeof pushSession>[0] | null = null;
  let outLive: Parameters<typeof pushLive>[0] | null = null;
  let sendQueued = false;
  let left = false;
  $effect(() => () => (left = true));
  function sendSoon(): void {
    if (sendQueued) return;
    sendQueued = true;
    queueMicrotask(() => {
      sendQueued = false;
      if (left || app.test || !(audience.open || scoresWindow.open)) return;
      // (Until the watcher has started, a copy of its own.)
      const g = gameCopy?.() ?? $state.snapshot(game);
      if (g !== sentGame) pushGame((sentGame = g));
      if (outSession && outLive) pushState(outSession, outLive);
      else if (outSession) pushSession(outSession);
      else if (outLive) pushLive(outLive);
      outSession = outLive = null;
    });
  }
  $effect(() => {
    void gameRev;
    // A window opened again gets the game again.
    if (!viewers) sentGame = null;
    else sendSoon();
  });
  $effect(() => {
    // The action log (the host's undo history), the buzzer room's key, what the check before going on doesn't ask about
    // and the host's 🤫 cards stay here: viewers never need them (forViewers takes the cards out too).
    const { actionLog, actionRedo, remote, goonQuiet, cards: _c, lastCard: _l, ...s } = session;
    if (viewers && !app.pregame) {
      // Nor wagers that aren't on screen yet (typed by the host or sent from a phone).
      outSession = forViewers($state.snapshot(s));
      sendSoon();
    }
  });
  /** The players (teams with the members who joined) for the "Starting soon" card. */
  function lineup(): NonNullable<Live['lineup']> {
    return session.players.map((p) => {
      const members = pregameTeams && session.remote ? teamMembers(p.id).filter(Boolean) : [];
      return { name: p.name, color: p.color, ...(members.length ? { members } : {}), ...(app.live.phones?.includes(p.id) ? { phone: true } : {}) };
    });
  }
  // A ✍ clue opened: its answers start (kept in the session, see `everyone`; back on it, by Undo or a reload, as they were).
  $effect(() => {
    const id = everyone && info ? answerRoundId(session, info.clue.id) : null;
    untrack(() => {
      const r = session.remote;
      if (id && r && r.answers?.id !== id) r.answers = { id, seats: {} };
    });
  });
  // A ✍ clue's answers lock once its answer is shown, for good (hiding it again doesn't let anyone change theirs).
  $effect(() => {
    if (!everyone || !info || !session.revealed) return;
    const id = answerRoundId(session, info.clue.id);
    untrack(() => lockAnswers(session, id));
  });
  // The ✍ tiebreaker's answers lock once its answer is shown, for good (🙈 Hide answer doesn't let the tied change
  // theirs), as a ✍ clue's.
  $effect(() => {
    if (!tbTyped || !session.tiebreakerRevealed) return;
    const id = tiebreakerRoundId(session);
    untrack(() => lockAnswers(session, id));
  });
  // A ✍ question pop-up: its answers start when it comes up, and lock once its answer is shown, for good (🙈 Hide answer
  // doesn't let anyone change theirs), as a ✍ clue's.
  $effect(() => {
    const a = askTyped;
    const id = a ? answerRoundId(session, askTag(a)) : null;
    const lock = !!a?.revealed;
    untrack(() => {
      const r = session.remote;
      if (!id || !r) return;
      if (r.answers?.id !== id) r.answers = { id, seats: {}, ...(lock ? { locked: true } : {}) };
      else if (lock && !r.answers.locked) r.answers = { ...r.answers, locked: true };
    });
  });
  // The Final's question shows with phones taking answers: its answers start (kept in FinalState, through a reload and
  // a trip to another round). Only then: once it has gone by without them, it's out loud (finalAnswerAsk).
  $effect(() => {
    const f = finalTyped && session.finalStep === 'question' ? session.final : undefined;
    untrack(() => {
      if (f && !f.answers) f.answers = {};
    });
  });
  // A typed answer round open on phones (a ✍ clue's, a ✍ question pop-up's, the ✍ tiebreaker's, the Final's question):
  // viewers see who is asked and who has answered (never what), with its Question's tag (onair.ts). Only while they can:
  // once the answers are locked (the answer shown, hidden again or not), nobody is answering.
  $effect(() => {
    const t = typing?.open ? typing : null;
    const ans = session.remote?.answers;
    const fin = t && t.tag.startsWith('final:') ? session.final : undefined;
    const ids = t ? (t.asked ?? session.players.map((p) => p.id)) : [];
    const inNow = fin
      ? fin.players.filter((p) => fin.answers?.[p])
      : t && ans?.id === answerRoundId(session, t.tag)
        ? session.players.filter((p) => ids.includes(p.id) && ans.seats[p.id]).map((p) => p.id)
        : [];
    const next = t ? { in: inNow, tag: t.tag, ...(t.asked ? { asked: t.asked } : {}) } : null;
    untrack(() => {
      if (!next) return void (app.live.answers && delete app.live.answers);
      if (app.live.answers && JSON.stringify(app.live.answers) === JSON.stringify(next)) return;
      app.live.answers = next;
    });
  });
  // A 🤝 partner clue played each for themselves, the others typing their guesses on phones: viewers see who races and
  // whose guess is in (never what), until it's judged or its answer shows.
  $effect(() => {
    const s = partner;
    const got = s && session.remote?.answers?.id === partnerAnswerId(s) ? session.remote.answers.seats : undefined;
    const race = s && info && phonesOn && roomHasAnswers() ? raceGuesses(game, session, got) : null;
    untrack(() => {
      if (!race) return void (app.live.guesses && delete app.live.guesses);
      const was = app.live.guesses;
      if (was && JSON.stringify(was) === JSON.stringify(race)) return;
      app.live.guesses = race;
    });
  });
  // 📺 Show their answers: the wall the host put up, grouped, mirrored for viewers (the audience window never gets the answers
  // themselves, nor who on a team typed one): only while its clue is open with the answer up.
  $effect(() => {
    const w = answerWall(game, session, WALL_MOST);
    const next = w ? fitWall(w, WALL_MOST) : null;
    untrack(() => {
      if (!next) return void (app.live.wall && delete app.live.wall);
      if (app.live.wall && JSON.stringify(app.live.wall) === JSON.stringify(next)) return;
      app.live.wall = next;
    });
  });
  // The wall goes with its Question's answer (session.ts takes it down as a clue opens or closes, or R hides the answer;
  // askAway and 🙈 Hide answer for a pop-up): one left up any other way (its Question not on air with its answer up,
  // answerwall.ts wallQuestion) comes down here. Never put up here, nor a step: Undo and Redo put it back as they were.
  $effect(() => {
    const w = session.answerWall;
    if (!w) return;
    if (!wallQuestion(game, session, w.clue)) untrack(() => delete session.answerWall);
  });
  /**
   * 📺 Show their answers (names: with who wrote each) or, null, off the stage: one step. For the Question in front (a ✍
   * question pop-up, or the open clue; a pop-up played out loud over a clue: the clue's), once its answer is up; its tag
   * is the wall's.
   */
  function answerWallSet(names: boolean | null): void {
    const id = [onAir.top, onAir.beneath].find((q) => q && wallQuestion(game, session, q.tag))?.tag;
    if (!id) return;
    logged(
      session,
      names === null ? 'Answers off the stage' : names ? 'Answers on stage, with names' : 'Answers on stage',
      () => (session.answerWall = names === null ? null : { clue: id, ...(names ? { names: true as const } : {}) }),
    );
  }
  // 🤫 Just you: a standard tile's own card went to someone (sent from its panel, until the tile closes): the stream says
  // who has a private question, never what's on it. (Not a Daily Double's or a partner clue's: their badges say who plays.)
  $effect(() => {
    const plain = session.phase === 'clue' && !!info && !session.dd && !session.partner && !session.revealed;
    const seats = plain
      ? [
          ...new Set(
            cardsOut(game, session)
              .filter((c) => c.until === 'tile')
              .flatMap((c) => c.to.map((t) => t.seat)),
          ),
        ]
      : [];
    const ids = session.players.map((p) => p.id).filter((id) => seats.includes(id));
    untrack(() => {
      const was = app.live.tileCardFor ?? [];
      if (ids.length === was.length && ids.every((x, i) => x === was[i])) return;
      if (ids.length) app.live.tileCardFor = ids;
      else delete app.live.tileCardFor;
    });
  });
  // Who has a phone buzzer connected right now: their plates (and the "Starting soon" lineup) show 📱.
  $effect(() => {
    const on = phonesOn && remote.status === 'online' ? [...new Set(remote.phones.filter((p) => p.connected && p.seatId).map((p) => p.seatId!))].sort() : [];
    // (Again for a new live state: a 🔁 Rematch starts one, with the same phones still in the room.)
    void app.live;
    untrack(() => {
      const was = app.live.phones ?? [];
      if (on.length === was.length && on.every((x, i) => x === was[i])) return;
      if (on.length) app.live.phones = on;
      else delete app.live.phones;
    });
  });
  // Who passed on the open clue (phone buzzers): their plates wear ⏭, and the stage says so while the clue is open. Not
  // once the answer is up or the clue is answered right (the room's passes outlive both).
  $effect(() => {
    const ids =
      session.revealed || (buzz.phase === 'closed' && buzz.done) ? [] : session.players.map((p) => p.id).filter((id) => passed.some((x) => x.seatId === id));
    void app.live;
    untrack(() => {
      const was = app.live.passed ?? [];
      if (ids.length === was.length && ids.every((x, i) => x === was[i])) return;
      if (ids.length) app.live.passed = ids;
      else delete app.live.passed;
    });
  });
  // 🎭 A place the room no longer lists (a seat freed or kicked, Change player on its phone, someone off their team) goes
  // from the deal's phones when its cards went: a phone there next is new, counted as one that came after, a part or
  // not. Only from a list the room sent since its welcome (until then it's the one before a reconnect, or none).
  $effect(() => {
    const phones = phonesOn && remote.status === 'online' && remote.listed ? remote.phones : null;
    untrack(() => {
      if (phones && session.deal) dropGonePhones(session.deal, phones);
    });
  });
  $effect(() => {
    const l = $state.snapshot(app.live);
    if (viewers) {
      outLive = app.pregame ? { ...l, pregame: true, lineup: lineup() } : l;
      sendSoon();
    }
  });
  // Score pops belong to the moment: a new clue, the Daily Double splash, another round or Final step clears them. Back to
  // the board from a clue they stay (over the score bar there).
  let popsAt = '';
  let popsPhase = untrack(() => session.phase);
  $effect(() => {
    const c = session.currentClue;
    const at = `${session.phase} ${session.currentRound} ${c ? `${c.round}.${c.cat}.${c.row}` : ''} ${session.dd?.stage ?? ''} ${session.partner?.stage ?? ''} ${session.finalStep ?? ''}`;
    untrack(() => {
      const fromClue = popsPhase === 'clue' && session.phase === 'board';
      if (at !== popsAt && !fromClue && app.live.pops.length) app.live.pops = [];
      popsAt = at;
      popsPhase = session.phase;
    });
  });
  // "Press N again to finish" only applies right where it was armed, and not once a judgment is taken back (Ctrl+Z).
  $effect(() => {
    void session.phase;
    void session.finalStep;
    void finalUnjudged(session).length;
    void session.final?.players.length;
    finishArmed = false;
  });
  // H hid the controls, but a list (?, L, 👥 Players, ⚖ Rules, 🔊 Sound), a wager to type (a Daily Double's, the
  // Final's) or a partner to choose needs them: they come back for it, and hide again once it's done (unless the host
  // pressed H meanwhile).
  const needControls = $derived(
    panelWindow || !!ownPlayers(session)?.setup || (session.phase === 'final' && session.finalStep === 'wagers' && session.intro?.stage !== 'title'),
  );
  let hideAgain = false;

  /**
   * ⛶ Stage only: the controls go. In one window, the first time ever, a short note says how to bring them back (there's no
   * button for it on screen until the mouse moves). Viewers see it for those few seconds too.
   */
  function hideByButton(): void {
    hideAgain = false;
    hideControls = true;
    if (dual) return;
    try {
      if (localStorage.getItem('jb.hideHintSeen')) return;
      localStorage.setItem('jb.hideHintSeen', '1');
    } catch {
      /* not kept: said again next time */
    }
    // (Not a toast: those stay off the stage while it's on air.)
    hideNote = true;
    setTimeout(() => (hideNote = false), 3500);
  }
  /** The note ⛶ Stage only shows the first time: "Press H to bring the controls back". */
  let hideNote = $state(false);
  $effect(() => {
    const need = needControls;
    untrack(() => {
      if (need && hideControls) {
        hideControls = false;
        hideAgain = true;
      } else if (!need && hideAgain) {
        hideAgain = false;
        hideControls = true;
      }
    });
  });
  // Beside the stage: a toast goes under the host panel's status line, so the 📱 chip and the ⏱️ countdown on it stay in
  // sight (a toast about a phone asking to join says to click that chip).
  $effect(() => {
    void hideControls;
    if (!side) return;
    const el = document.querySelector<HTMLElement>('.play > .panel > .status');
    if (!el) return;
    const set = () => document.body.style.setProperty('--toast-top', `${Math.round(el.getBoundingClientRect().bottom + 6)}px`);
    const ro = new ResizeObserver(set);
    ro.observe(el);
    set();
    window.addEventListener('resize', set);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', set);
      document.body.style.removeProperty('--toast-top');
    };
  });
  /** With an audience window: where the 📜 Log goes, in the room its margin takes from the stage preview and info. */
  let logBeside = $state<{ top: number; left: number; height: number } | null>(null);
  $effect(() => {
    if (!dual || !showLog) return void (logBeside = null);
    let ro: ResizeObserver | undefined;
    const read = () => {
      const el = document.querySelector<HTMLElement>('.play > .stage-area');
      if (!el) return;
      if (!ro) (ro = new ResizeObserver(read)).observe(el);
      const r = el.getBoundingClientRect();
      logBeside = { top: r.top, left: r.right, height: r.height };
    };
    read();
    window.addEventListener('resize', read);
    window.addEventListener('scroll', read, true);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', read);
      window.removeEventListener('scroll', read, true);
    };
  });
  $effect(() => {
    if (!panelWindow) return void (panelBox = null);
    let ro: ResizeObserver | undefined;
    const read = () => {
      const el = document.querySelector<HTMLElement>('.play > .panel');
      if (!el) return;
      if (!ro) (ro = new ResizeObserver(read)).observe(el);
      const r = el.getBoundingClientRect();
      panelBox = { top: r.top, left: r.left, width: r.width, height: r.height };
    };
    // Now, so a box over the panel (👥 Players) never paints with its full-window layout first; and after the panel is
    // back (read returns while it isn't there).
    read();
    const raf = requestAnimationFrame(read);
    window.addEventListener('resize', read);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', read);
    };
  });
  // Undo took the Final back from its question to the wagers: its countdown and think music stop.
  let finalStepWas = untrack(() => session.finalStep);
  $effect(() => {
    const now = session.phase === 'final' ? session.finalStep : undefined;
    untrack(() => {
      if ((finalStepWas === 'question' || finalStepWas === 'answer') && now === 'wagers') {
        app.live.timer = null;
        app.live.sound = null;
      }
      finalStepWas = now;
    });
  });
  /** Quiet a clue's media under the cover: paused, or a site's own player (Drive, Streamable), which can't be paused, taken
   *  off (it starts again from the start after the cover). */
  function hush(id: string): void {
    const m = (dual ? remoteMedia : localMedia)[id];
    mediaCommand({ el: id, op: m?.kind === 'external' ? 'stop' : 'pause' });
  }
  // ⬛ Be right back: what's going on waits under it (the countdown, a clue's video or sound), and goes on after it.
  // ($state.raw: 🔇 Stop sounds' soundOn follows it, by the object; 🔇 replaces it, the rest write to it in place.)
  let coverHeld = $state.raw<{ timer: TimerState | null; media: string[] } | null>(null);
  $effect(() => {
    const on = !!app.live.cover;
    untrack(() => {
      if (on && !coverHeld) {
        const t = app.live.timer;
        const running = t && !t.expired && t.startedAt !== null ? t : null;
        if (running) toggleTimer(app.live);
        // (Not a game sound's or the RPG music's row: those wait under the cover by themselves, holdWhile and coverUp.)
        const media = Object.entries(dual ? remoteMedia : localMedia)
          .filter(([, m]) => !m.paused && !gameSound(m) && (dual || (m as { role?: string }).role !== 'mirror'))
          .map(([id]) => id);
        for (const id of media) hush(id);
        coverHeld = { timer: running, media };
      } else if (!on && coverHeld) {
        const held = coverHeld;
        coverHeld = null;
        const t = app.live.timer;
        // The same countdown, still paused (not one started or stopped meanwhile).
        if (held.timer && t === held.timer && t.startedAt === null && !t.expired) toggleTimer(app.live);
        for (const id of held.media) if ((dual ? remoteMedia : localMedia)[id]) mediaCommand({ el: id, op: 'play' });
      }
    });
  });
  // Under the cover, media that starts on its own (a slide's autoplay: an answer revealed meanwhile) waits too.
  $effect(() => {
    if (!app.live.cover) return;
    const map = dual ? remoteMedia : localMedia;
    const playing = Object.entries(map)
      .filter(([, m]) => !m.paused && !gameSound(m) && (dual || (m as { role?: string }).role !== 'mirror'))
      .map(([id]) => id);
    untrack(() => {
      if (!coverHeld) return;
      for (const id of playing) {
        hush(id);
        if (!coverHeld.media.includes(id)) coverHeld.media.push(id);
      }
    });
  });
  // Under the cover, a countdown started meanwhile (a tile opened, the Final's question, T) waits too, and goes on after it.
  $effect(() => {
    const t = app.live.timer;
    if (!app.live.cover || !t || t.expired || t.startedAt === null) return;
    untrack(() => {
      if (!coverHeld) return;
      toggleTimer(app.live);
      coverHeld.timer = app.live.timer;
    });
  });
  // "Ignore the limit" is for the wagers being entered now: the next Daily Double or Final starts with the max held
  // again (the default).
  $effect(() => {
    void session.phase;
    void session.currentRound; // a Final straight after another Final
    wagerLimitsOff = false;
  });
  // An undo back to a step saved before the category and the wagers were one screen: it's the wager screen.
  $effect(() => {
    if (session.phase === 'final' && (session.finalStep as string) === 'category') untrack(() => finalStepFix(session, game));
  });
  /** Controls hidden: the "Show controls" button shows for a moment only after the mouse moves (else it's on stream). */
  let pointerMoved = $state(false);
  let pointerTimer: ReturnType<typeof setTimeout> | undefined;
  function pointerMove(): void {
    if (!hideControls) return;
    pointerMoved = true;
    clearTimeout(pointerTimer);
    pointerTimer = setTimeout(() => (pointerMoved = false), 2500);
  }
  /**
   * A touch screen has no mouse to move: a tap shows "Show controls" instead. That first tap does nothing else (it
   * would open a tile or turn a slide on stream, unseen); once the button shows, taps go through.
   */
  let swallowTap = false;
  function touchDown(e: PointerEvent): void {
    swallowTap = false;
    if (!hideControls || e.pointerType === 'mouse') return;
    swallowTap = !pointerMoved && !(e.target instanceof Element && e.target.closest('.show-controls'));
    pointerMove();
  }
  /** A touch screen without a keyboard: the first-time note says to tap, not to press H. */
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  $effect(() => {
    if (!hideControls) pointerMoved = false;
  });
  // Single window with the controls hidden: the whole window is on stream, so no toast pops up over the stage.
  $effect(() => {
    app.onAir = hideControls && !dual;
    return () => (app.onAir = false);
  });
  /**
   * One window: no focus ring on the stage's tiles (viewers see the stage, and a stream crops it), nor with the controls
   * hidden on anything on the stage, until the host moves the keys themselves (Tab, or the board's arrow keys): then
   * they need to see where they are. The keys put back on a tile for them (Esc, a round's first tile) take it off again.
   */
  let ringOff = $state(true);
  $effect(() => {
    if (hideControls) ringOff = true;
  });
  // An RPG round's question (a new screen's name…), its object card and a board game's space card are for that round
  // only, and so are a shop, a player's sheet, an object's pop-up, dice or a wheel on the stage: they don't follow into the next round.
  // (Not as the game screen opens: dice or a wheel kept through a reload, see keptOverlay, stay up.)
  let overlayRound = untrack(() => session.currentRound);
  $effect(() => {
    void session.currentRound;
    rpgAsk = null;
    rpgObject = null;
    rpgSelObjects = [];
    rpgAgain = null;
    boxNext.on = false;
    bgSpace = null;
    untrack(() => {
      // ✎ Edit board is for the board on screen: another round starts without it.
      setEditing(false);
      if (session.currentRound === overlayRound) return;
      overlayRound = session.currentRound;
      leaveRoundTools(app.live);
      // (A question pop-up asked in another round is put away too: askedUp no longer sees it.)
      if (session.asked && session.asked.round !== session.currentRound) askAway();
    });
  });
  // The followed party moving on (the keys, the pad, the map, a doorway, a drag) closes a shop or a pop-up left up on
  // stream, as a new round does. Not one the same step opened beside its move (a pop-up, then Go to Cellar): that one is new.
  let overlayAt = untrack(() => ({ nonce: app.live.overlay?.nonce, asked: session.asked?.id, screen: rpgScreen() }));
  function rpgScreen(): string | undefined {
    const { st } = rpgNow(game, session);
    return st ? focusRef(st)?.screen : undefined;
  }
  $effect(() => {
    const nonce = app.live.overlay?.nonce;
    const asked = session.asked?.id;
    const screen = rpgScreen();
    untrack(() => {
      const moved = nonce === overlayAt.nonce && screen !== overlayAt.screen && !!screen && !!overlayAt.screen;
      const sameAsk = asked === overlayAt.asked;
      overlayAt = { nonce, asked, screen };
      if (!moved) return;
      const o = app.live.overlay;
      const left = (k?: string) => k === 'shop' || k === 'popup';
      if (left(o?.kind)) app.live.overlay = null;
      else if (o?.kind === 'scoreboard' && left(o.under?.kind)) o.under = undefined;
      // (A question pop-up left up goes too, as it did when it was a pop-up: not one the same step asked.)
      if (session.asked && sameAsk) askAway();
    });
  });
  // The RPG music's row in Playing now (Live.music): a new round forgets it, and a track ■ silenced plays again once
  // another track has played (the party went where the music changes).
  let musicRound = untrack(() => session.currentRound);
  $effect(() => {
    const round = session.currentRound;
    untrack(() => {
      if (round === musicRound) return;
      musicRound = round;
      setMusic(app.live, null);
    });
  });
  const musicNow = $derived(musicAt(game, session)?.media);
  $effect(() => {
    const track = musicNow;
    untrack(() => musicTrack(app.live, track));
  });
  /**
   * The round's party or turn order takes in the players added or removed. A Final's wager screen (a 💰 wager tile's too)
   * takes in the players `added` (by the step under way only, so its Undo takes them out of the Final too).
   */
  function catchUp(added: string[] = []): void {
    const round = game.rounds[session.currentRound];
    // (After an Undo a party can be back on a screen deleted since: it goes to one that's there.)
    if (session.phase === 'rpg' && isRpg(round)) (ensureWorld(session, game, round), refindPositions(session, game));
    else if (session.phase === 'boardgame' && isBoardGame(round)) ensureBoard(session, game, round);
    else if (session.phase === 'final' && finalRound) finalTakeNewcomers(session, game, finalRound, added);
  }
  // Players added or removed mid-round (👥 Players), or a round's state put back by Undo: its party or turn order
  // catches up at once, not only when the round is next visited. (Nobody comes into a Final here: a player an Undo
  // brings back from an earlier round would join it outside any step, and a Redo would leave them in it.)
  $effect(() => {
    void session.players.map((p) => p.id).join();
    void session.worlds;
    void session.boardgames;
    untrack(() => catchUp());
  });
  // A player taken out by Undo (one added in 👥 Players) isn't selected any more either.
  $effect(() => {
    const here = new Set(session.players.map((p) => p.id));
    untrack(() => {
      if (selected.some((id) => !here.has(id))) selected = selected.filter((id) => here.has(id));
    });
  });

  // ✎ Edit board ends with the game.
  onMount(() => () => setEditing(false));
  // A new show, or a game resumed, starts clean: the stage videos' places from before are forgotten. (Now, as it mounts:
  // its stage items register before its own onMount runs.)
  forgetStageMedia();
  // A 🗜 copy for phones made here belongs to the game being played: leaving it (back to the editor, or a resume that
  // replaces it) stops the copy (nothing is changed), and its window closes.
  onMount(() => () => {
    stopAll();
    shrinkDialog.open = null;
  });
  // A hint goes once the host picks someone, or types an amount or the steps ("Select a player first", "Enter an amount
  // first", "Roll first (D), or type the steps").
  onMount(() => sceneFrom(() => `${selected.join()}|${amount}|${bgSteps}`));

  onMount(() => {
    registerGameFonts(game);
    // Game audio output: route every sound this window plays (single-window mode) to the chosen device.
    const offSinks = watchSinks();
    // Keys pressed in the audience window work as if pressed here (the host clicked it to allow sound).
    const offKeys = onAudienceKey((k) => onkey(new KeyboardEvent('keydown', k)));
    // Phone buzzers: a resumed game (after a reload or a crash) gets back into its room.
    const offBuzz = onRoomBuzz(roomBuzz);
    const offQueue = onRoomQueue(roomQueueIn);
    const offWager = onRoomWager(roomWager);
    const offAnswer = onRoomAnswer(roomAnswer);
    const offColor = onRoomColor(roomColor);
    const offSeen = onRoomCardSeen(roomCardSeen);
    const offPasses = onRoomPasses((p) => (phones.roomPasses = p));
    if (session.remote && phonesOn) rejoinRoom(session.remote);
    else if (session.remote) {
      // Buzzer mode was turned off (in the editor) while the room was left open: it's closed now.
      endRoom(session.remote);
      session.remote = null;
      void clearRoom();
    }
    // Time's up watcher (the host is the single source of truth for expiry).
    const id = setInterval(() => {
      const t = app.live.timer;
      // (Paused too: −10 can take the last seconds off while it's paused.)
      if (t && !t.expired && timerRemaining(t) <= 0) {
        t.elapsed = t.total;
        t.startedAt = null;
        t.expired = true;
        t.expiredAt = Date.now();
        playCue(app.live, game, 'timesUp');
      }
    }, 150);
    return () => {
      clearInterval(id);
      offSinks();
      offKeys();
      offBuzz();
      offQueue();
      offWager();
      offAnswer();
      offColor();
      offSeen();
      offPasses();
      // Leaving the game (Discard & leave, the results): the phones are told it's over. Not ◀ Back to editor, Keep &
      // leave or ▶ Next game…: the room stays open in the editor (see keepRoomInEditor, in host/phones.svelte.ts).
      // (A room kept in the editor that this game didn't take, as when viewing a finished game's results, stays open.)
      // Its saved copy goes too (a room out of reach, left with ◀ Back to editor, would pull a reload back into it).
      if (!phones.keepRoomOpen && !app.test && !kept.handedOff && !(kept.room && inRoom(kept.room.remote.code))) {
        closeRoom();
        void clearRoom();
      }
      // The scores window belongs to this game (the audience window stays up between games: App shows its card), and so
      // do the card window and the cards actions offered.
      closeScoresWindow();
      closeCardWindow();
      dropOffersBut(null);
      for (const t of pending) clearTimeout(t);
      pending.clear();
    };
  });

  /** Seconds for the open clue's countdown: its own setting, else the game default (0/blank = none). */
  function clueTimer(): number | null {
    // In a Final, its own think time (a 💰 wager tile: its own countdown, which may be none).
    if (session.phase === 'final' && !askedUp(session)) return finalClock(session, game);
    // (A question pop-up up: its own ⏱️, as a clue's; the tiebreaker's, its own.)
    const c = askedUp(session)?.q ?? (session.phase === 'tiebreaker' ? game.tiebreaker : currentClueInfo(session, game)?.clue);
    const t = c?.timerSeconds ?? game.settings.defaultTimerSeconds;
    return t && t > 0 ? t : null;
  }

  // A question pop-up's own countdown (started as it showed) ends with it: its answer up, or the pop-up put away (no
  // TIME'S UP over the board after).
  $effect(() => {
    const t = app.live.timer;
    const a = askedUp(session);
    if (t?.ask && (!a || a.id !== t.ask || a.revealed)) untrack(() => (app.live.timer = null));
  });

  /** A question pop-up is put away: it goes, and its 🤫 cards come off the phones. */
  function askAway(): void {
    // (Its 📺 wall goes with it.)
    if (session.asked && session.answerWall?.clue === askTag(session.asked)) delete session.answerWall;
    session.asked = null;
    dropOverCards(game, session);
  }

  function autoTimer(): void {
    const t = clueTimer();
    if (t && game.settings.timerAutoStart) startTimer(app.live, t);
  }

  /** The media element on screen the Space / ← → / M / Y shortcuts reach (keyTarget: MediaControls marks its row). */
  function firstMedia(): [string, { paused: boolean; muted: boolean; openUrl?: string }] | undefined {
    return keyTarget(dual ? Object.entries(remoteMedia) : Object.entries(localMedia).filter(([, s]) => s.role !== 'mirror'), stageSel.id);
  }

  /** Open the audience window, or bring it to the front if it's already open. Never closes it. */
  async function openAudience(): Promise<boolean> {
    const ok = await openAudienceWindow(audienceTitle(game));
    if (!ok) toast(inTauri() ? "Couldn't open the audience window. Try again, or use single-window mode." : popupBlocked(), 5000);
    return ok;
  }

  /** The host panel's scores-window button (a lower-third capture for OBS): opens or closes it. */
  function toggleScores(): void {
    if (scoresWindow.open) closeScoresWindow();
    else openScores();
  }

  function openScores(): void {
    if (!openScoresWindow()) toast(popupBlocked(), 5000);
  }

  /** The host panel's audience button (it asks before closing, since it's usually the stream capture). */
  function toggleAudience(): void {
    if (!audience.open) openAudience();
    else closeAudienceWindow();
  }

  // What changed on the plates is this game's: the pre-game screen (a new game, a 🔁 Rematch) forgets the last one's.
  $effect(() => {
    if (app.pregame) plateDiffs.reset();
  });

  /** A score pop on stream for a moment. */
  function pop(p: Omit<Pop, 'id'>): void {
    const id = newId();
    const live = app.live;
    live.pops.push({ id, at: Date.now(), ...p });
    later(() => (live.pops = live.pops.filter((x) => x.id !== id)), 2200);
  }

  /** The countdown stops (a right answer, the answer going up): no "Time's up" over the answer. */
  function stopTimer(what: 'right' | 'wrong' | 'reveal', ownPlayer = false): void {
    if (app.live.timer && stopsTimer(session.phase, what, ownPlayer)) app.live.timer = null;
  }

  /** The winner fanfare, once the end screen has its winner (not while a tie for first is still to settle). */
  function winnerCue(): void {
    if (session.phase === 'end' && winnerKnown(session)) playCue(app.live, game, 'winner');
  }

  /**
   * The round intro's cue (or the Final's think music) while its music may still be playing (a whole theme song, maybe):
   * the first tile opened stops the intro's, whatever played in between, the Final's answer the think music, and 🔇 Stop
   * sounds either. (Not the built-in sound: it's short, and ends by itself.)
   */
  let introNonce = $state<string | undefined>();
  /** A cue whose music may go on a while: it stops whatever is still playing (its row in Playing now says it's on). */
  function longCue(key: 'roundIntro' | 'finalThink'): void {
    playCue(app.live, game, key, true, key === 'roundIntro' ? 'intro' : 'think');
    const s = app.live.sound;
    introNonce = s && !s.media.startsWith(BUILTIN) ? s.nonce : undefined;
  }
  /** The round intro's sound, with the title card: it stops whatever is still playing (the last round's intro too). */
  function introCue(): void {
    longCue('roundIntro');
  }
  /** The game's sound cues stop (the Final's answer going up stops its think music): not a slide's media. */
  function stopCues(): void {
    app.live.sound = null;
    introNonce = undefined;
  }
  /** Playing now's rows (MediaControls'): the window whose media viewers hear. */
  const nowRows = $derived(dual ? Object.entries(remoteMedia) : Object.entries(localMedia).filter(([, s]) => s.role !== 'mirror'));
  /**
   * Something viewers hear is playing (MERGES-2 §P.5): a listed row of Playing now, or one waiting under ⬛ Be right back
   * (a game sound waits by itself; a slide's media the cover paused). Then 🔇 Stop sounds shows.
   */
  const soundOn = $derived(sounding(nowRows, (id, s) => !!app.live.cover && (gameSound(s) || !!coverHeld?.media.includes(id))));
  /**
   * 🔇 Stop sounds (Shift+M): everything viewers hear stops. Every game cue (short ones with no row too), a slide's
   * media (paused where it is; a site's own player taken off), and the RPG music, silent until its track changes.
   */
  function stopSounds(): void {
    stopCues();
    stopListed(nowRows, mediaCommand, () => {
      const track = musicAt(game, session)?.media;
      if (track) setMusic(app.live, { off: track });
    });
    // (Under the cover: what it paused stays paused after it.)
    if (coverHeld) coverHeld = { ...coverHeld, media: [] };
  }

  function reasonNow(): string {
    // (A question pop-up's points say what asked it: "Riddle cat · question".)
    const ask = askedUp(session);
    if (ask) return askedReason(ask).reason;
    if (session.phase === 'clue' && session.currentClue)
      return (
        clueReason(game, session.currentClue) +
        (session.dd?.stage === 'question'
          ? ' (Daily Double)'
          : partnerSteal(session)
            ? ' (a steal)'
            : session.partner && session.partner.stage !== 'pick'
              ? ' (partner clue)'
              : '')
      );
    if (session.phase === 'final') {
      const f = currentFinal(session, game);
      // (A 💰 wager tile's points are the tile's, as its judgments'.)
      const tile = wagerTile(session, game);
      return tile ? clueName(game, tile.ref) : f ? finalName(f) : 'Final';
    }
    if (session.phase === 'tiebreaker') return 'Tiebreaker';
    return 'Adjustment';
  }

  /**
   * Enter / Shift+Enter, the green and red buttons and the Amount box's Enter: what the buttons say. One player at the
   * clue's value (or the wager): ✔ Right / ✘ Wrong, the ✔ / ✘ their chip gives (⏎ / ⇧⏎ in their menu), so the other one
   * switches their verdict. Another amount, several players or no clue: ＋ Give / − Take, on top. Nobody picked on a
   * Daily Double's question: its player, the only one who can answer it.
   */
  function press(sign: 1 | -1): void {
    const ids = pressIds(session, selected);
    award(sign, ids, amount, true, awardJob(session, game, ids, amount) === 'verdict');
  }

  /**
   * `verdict`: a quick ✔ / ✘ (a chip's, a player's menu, or press's ✔ Right / ✘ Wrong on one player at the clue's
   * value), where the other one on a player already marked switches their verdict (switchVerdict) rather than adding.
   * ＋ Give / − Take (`verdict` false) always give or take more.
   */
  function award(sign: 1 | -1, ids = selected, amt = amount, picker = true, verdict = false): void {
    // (The tiebreaker: its Who won? row says who to pick; ✘ is for one who answered wrong.)
    if (!ids.length && session.phase === 'tiebreaker' && !amt)
      return hint(
        sign < 0
          ? `Who was wrong? ${touchScreen.on ? 'Tap their ✘' : 'Press their number, then Shift+Enter (or their ✘)'}`
          : touchScreen.on
            ? 'Who won? Tap their 🏆'
            : 'Who won? Click their 🏆, or press their number then Enter',
      );
    if (!ids.length)
      return hint(
        `Select a ${pregameTeams ? 'team' : 'player'} first (${touchScreen.on ? 'tap a name' : `press 1–${Math.min(9, session.players.length) || 9} or click a name`})`,
      );
    // The tiebreaker settles the tie, with or without points (its Amount starts at 0). Its ✘ Wrong is a 0 mark, below.
    if (!amt && session.phase === 'tiebreaker') {
      if (sign > 0) return tiebreakWin(sign, ids);
      const why = tbMissWhy(ids);
      if (why) return hint(why);
    }
    // A Daily Double wagered at 0, a partner clue's 0, or a clue worth 0 (not a wheel or dice tile with nothing to judge),
    // is still right or wrong: a 0 result is logged.
    const own = ownPlayers(session);
    // (A question pop-up worth nothing, its 🎁 the prize: a 0 mark too.)
    const ask0 = askedUp(session);
    const zero =
      (!!ask0 && !ask0.value && !amt) ||
      // (The tiebreaker's ✘ Wrong: a 0 mark, so their chip shows it.)
      (!amt && session.phase === 'tiebreaker') ||
      (amt === 0 && session.phase === 'clue' && (own ? !own.setup : info?.value === 0 && !toolOnlyClue(info.clue)));
    if (!amt && !zero) return hint('Enter an amount first');
    const batch = newId();
    // (An answer judged leads with its ✔ / ✘, a question pop-up's or a board game turn's too; the host's own adjustment
    // has none.) Misses cost nothing: a wrong one takes nothing (− Deduct with no question up still does).
    const judged = awardVerdict(sign, session.phase, !!askedUp(session), !!bgQuestion && bgQuestion.turn === bgAmountKey);
    const free = !missCounts(sign, judged, missesFreeNow(game, session));
    // (🎁 What a switch to ✔ didn't give, as ✔ says it: "Bob has Mario: not given".)
    const notes: string[] = [];
    // (A question pop-up: its marks are its own, since it came up, as a clue's are; a second ✔ / ✘ switches.)
    const ask = askedUp(session);
    const switched =
      verdict && ids.length === 1 && ask
        ? switchVerdict(session, game, ids[0], askTag(ask), ask.at, sign > 0, amt!, reasonNow(), batch, undefined, undefined, notes)
        : verdict && ids.length === 1 && session.phase === 'clue' && info
          ? switchVerdict(
              session,
              game,
              ids[0],
              info.clue.id,
              partner?.at ?? markSince,
              sign > 0,
              zero ? 0 : amt!,
              reasonNow(),
              batch,
              undefined,
              undefined,
              notes,
            )
          : null;
    if (notes.length) toast(notes.join(' · '), 3000);
    const events = switched ?? scoreInto(sign, ids, zero ? 0 : amt!, batch, free);
    if (ask) quietAsked(ask, events);
    // 🎁 Right on a board clue: what the clue also gives (once each per opening; a switch gave it already).
    // (A partner clue's describer, either way: never theirs, even switched once it's closed.)
    if (judged === 'right' && session.phase === 'clue' && info && !switched && !ask) giveRewards(events, partner?.at ?? markSince);
    else if (session.phase === 'clue' && info && !ask) stampNoReward(session, events);
    // (🎁 A question pop-up's, once each since it came up.)
    else if (judged === 'right' && ask && !switched) giveRewards(events, ask.at);
    if (events.length) playCue(app.live, game, sign > 0 ? 'right' : 'wrong');
    // A Daily Double's own player wrong: nobody else answers it, so its clock is done too (no TIME'S UP after).
    const ownMiss = sign < 0 && session.phase === 'clue' && session.dd?.stage === 'question' && ids.length === 1 && ids[0] === session.dd.playerId;
    // (A ✍ clue: one right answer doesn't end the others' time; showing the answer does.)
    if (events.length && ((sign > 0 && !everyone) || ownMiss)) {
      // The countdown it stops, for an Undo of this award while the clue is still open.
      const what = sign > 0 ? 'right' : 'wrong';
      const t = app.live.timer;
      if (t && !t.expired && timerRemaining(t) > 0 && stopsTimer(session.phase, what, ownMiss))
        timerSteps.set(batch, { clue: info?.clue.id, timer: $state.snapshot(t) as TimerState, at: Date.now() });
      stopTimer(what, ownMiss);
    }
    // (A question pop-up's own countdown: a right answer, out loud, ends it as a clue's does, in any round. Typed on the
    // phones, the others still have their time: showing the answer ends it.)
    if (events.length && sign > 0 && ask && !askTyped && app.live.timer?.ask === ask.id) app.live.timer = null;
    // Buzzer mode: a right answer closes the buzzers; a wrong one locks that player out, and the next in the buzz order
    // answers (with nobody left in it, the buzzers open for the rest).
    const b = app.live.buzz;
    const buzzBefore = b ? ($state.snapshot(b) as BuzzState) : null;
    let next: string | null = null;
    if (buzzing && b?.answering && events.length && ids.includes(b.answering)) {
      dropBuzzRoll(b.armId);
      if (sign > 0) setBuzz(buzzDone(b));
      // Wrong: everyone it was taken from is locked out (not only the one answering), so none of them answers next.
      else next = passOn({ ...b, lockedOut: [...new Set([...b.lockedOut, ...ids.filter((id) => id !== b.answering)])] }, b.answering);
    }
    // The buzzers as they were, for an Undo of this award (and as they are now, for a Redo).
    if (buzzBefore && app.live.buzz && app.live.buzz !== b)
      buzzSteps.set(batch, { clue: buzzWhat, before: buzzBefore, after: $state.snapshot(app.live.buzz) as BuzzState });
    // One pop per player, or one for a group ("Everyone +$200"). A switched verdict says what it is now, as their chip
    // in the panel does (✘ −$200 then ✔: "✔ Ann +$200", not the +$400 net that reads as a bigger win), in place of the
    // pop it switches (two pops, ✔ then ✘, side by side at the foot read as two verdicts).
    if (switched) app.live.pops = app.live.pops.filter((x) => !x.playerId || !ids.includes(x.playerId));
    const shown = events;
    for (const p of groupPops(shown, session.players, sym, game.theme?.value || '#ffcc00', judged, liveGame(game, session), session)) pop(p);
    // Screen readers: what changed, and where that leaves each player.
    for (const e of shown) {
      const total = formatPoints(score(session, e.playerId), sym);
      announce(
        `${playerName(session, e.playerId)} ${e.delta > 0 ? '+' : ''}${formatPoints(e.delta, sym)}${switched ? ` (changed to ${sign > 0 ? 'right' : 'wrong'})` : ''}, now ${total}`,
      );
    }
    // Awarding control of the board follows TV rules: the last correct player picks next, unless the round's policy says
    // otherwise (picker.ts: keeps the pick, or seat order). (Kept on the award, so undoing it gives the picker back.)
    if (picker && awardMovesPicker(game, session.currentRound) && sign > 0 && ids.length === 1 && events.length && session.currentPickerId !== ids[0]) {
      events[0].picker = { was: session.currentPickerId, now: ids[0] };
      session.currentPickerId = ids[0];
    }
    // A quick ✔/✘ on someone else (a blurted answer) leaves whoever is answering with the turn.
    const still = buzzing && b?.answering && !ids.includes(b.answering) && app.live.buzz === b ? b.answering : null;
    selected = next ? [next] : still ? [still] : [];
  }

  /**
   * A chip's or a player menu's ✔ / ✘: a question pop-up up (Session.asked) at its worth; a partner clue's share; else
   * the clue's value (or the wager).
   */
  function quickVerdict(id: string, right: boolean): void {
    const ask = askedUp(session);
    if (ask) return award(right ? 1 : -1, [id], ask.value ?? 0, true, true);
    // (The tiebreaker: ✔ crowns them, as their 🏆; ✘ is a 0 mark.)
    if (session.phase === 'tiebreaker') return right ? tiebreakWin(1, [id]) : award(-1, [id], 0, true, true);
    if (partner) return partnerQuick(id, right);
    award(right ? 1 : -1, [id], session.dd?.wager ?? info?.value ?? 0, true, true);
  }

  /**
   * 🎁 What a right answer on the clue also gives (attachGains), with a note for what wasn't given ("Bob has Mario: not
   * given"; "a token: not given" in the panel's words).
   */
  function giveRewards(events: Parameters<typeof attachGains>[2], since: number): void {
    const notes: string[] = [];
    attachGains(session, game, events, since, notes);
    if (notes.length) toast(notes.join(' · '), 3000);
  }

  // 🎁 The tokens question rewards gave follow the score log (ScoreEvent.gain): counted while a right answer counts, not
  // when it's undone, switched, turned off in 📜 Log or moved, whatever did it. What the player had spent since isn't
  // taken back (settleGains: idempotent), with a note for the host.
  $effect(() => {
    void session.scoreLog.map((e) => (e.gain?.stats?.length ? `${e.id}${e.undone ? '-' : '+'}` : '')).join('');
    void Object.keys(session.keptGains ?? {}).join();
    void JSON.stringify(session.droppedGains ?? {});
    void JSON.stringify(session.cutGains ?? {});
    untrack(() => {
      const notes = settleGains(game, session, panelViewer(!dual));
      if (notes.length) toast(notes.join(' · '));
    });
  });

  // (Closed as the moment changes: a clue opened or closed, another round.)
  $effect(() => {
    void session.phase;
    void session.currentRound;
    void session.currentClue;
    untrack(() => (ranking = null));
  });

  /** One covered item on stage uncovered (a click, its menu): a 🏅 ranked one opens 🏅 Rank on it (rankHook). */
  function uncoverOne(id: string): void {
    const el = [...(slideNow?.elements ?? []), ...itemsNow].find((e) => e.id === id);
    uncover(session, id, true, coverLabelNow(slideNow, itemsNow, id), !!el?.cover?.ranked);
  }
  rankHook.open = (c) => openRank(c);
  onDestroy(() => (rankHook.open = undefined));
  // (Its cover covered again: the Rank row on it closes.)
  $effect(() => {
    const id = ranking?.cover;
    if (id && !itemShown(session.reveals, id)) untrack(() => (ranking = null));
  });

  /** 🏅 Rank opens on what's on now (`cover`: a ranked cover just uncovered), or says why it can't. */
  function openRank(cover?: { id: string; label: string }): void {
    const why = rankWhyNot(game, session);
    if (why) return hint(why);
    ranking = rankFor(game, session, cover);
    if (ranking) hint(`🏅 Rank ${ranking.heading}: ${touchScreen.on ? 'tap' : 'press'} the players best first (= ties), then Enter`);
  }

  /** 🏅 Rank's Enter: the placement points as one step (Ctrl+Z takes it back), a pop with its medal over each plate. */
  function giveRank(): void {
    const r = ranking;
    if (!r) return;
    if (!r.order.length) return hint(`Place someone first: ${touchScreen.on ? 'tap them' : 'their number'}, best first`);
    const satOut = session.players.filter((p) => !r.order.some((x) => x.id === p.id)).map((p) => p.id);
    const events = applyRank(session, game, r.key, r.heading, r.order, r.round);
    ranking = null;
    if (!events.length) return;
    for (const p of rankPops(events, session.players, sym)) pop(p);
    const results = events.map((e) => ({ id: e.playerId, place: e.rank!.place, points: e.delta }));
    announce(rankText(`🏅 ${r.heading}`, results, (id) => playerName(session, id), sym, satOut));
  }

  /** 🏅 Rank's own keys while it's open: 1–9 place (again: take out), = ties, Backspace, Enter gives, Esc closes. */
  function rankKeys(e: KeyboardEvent): boolean {
    const r = ranking;
    if (!r || e.ctrlKey || e.metaKey || e.altKey) return false;
    // (Shift+Enter would deduct: nothing while it's open. Shift+Q closes it, in the keys' switch.)
    if (e.shiftKey) {
      if (e.key !== 'Enter') return false;
      hint('Enter gives the placement points (Esc: nothing given)');
      return true;
    }
    const mine = /^[0-9]$/.test(e.key) || ['=', 'Backspace', 'Enter', 'Escape'].includes(e.key);
    // (A held key is one press.)
    if (mine && e.repeat) return true;
    if (/^[1-9]$/.test(e.key)) {
      const p = session.players[+e.key - 1];
      if (p) r.order = rankPick(r.order, p.id);
    } else if (e.key === '0') hint('Press the players’ numbers, best first: anyone left out sat out');
    else if (e.key === '=') r.order = rankTie(r.order);
    else if (e.key === 'Backspace') r.order = rankBack(r.order);
    else if (e.key === 'Enter') giveRank();
    else if (e.key === 'Escape') {
      ranking = null;
      hint('🏅 Rank closed: nothing given');
    } else return false;
    return true;
  }

  /**
   * Players `ids` right (sign 1) or wrong (-1) for `amt` (0: nothing at stake, still right or wrong), in step `batch`:
   * the score log's events. Wrong with no negative scores, from a player on 0 (or less): nothing to take, but it's still
   * a wrong answer (the log says so, the cue plays, and in Buzzer mode that player is locked out). `free`: a miss under
   * Misses cost nothing (missCounts), logged as $0 with `amt` at stake, the player still wrong (and locked out).
   */
  function scoreInto(sign: 1 | -1, ids: string[], amt: number, batch: string, free = false): ScoreEvent[] {
    // (What it's for in the 📜 Log: the question pop-up up (`ask:<id>`), else the open clue.)
    const ask = askedUp(session);
    // (The tiebreaker's: this play's, `tb:<tbAt>`.)
    const tag = ask ? askTag(ask) : session.phase === 'tiebreaker' ? tbTag(session) : info?.clue.id;
    if (!amt || (free && sign < 0)) return logZero(session, ids, reasonNow(), tag, sign > 0, batch, free ? amt : undefined);
    const events = applyScore(session, game, ids, sign * Math.abs(amt), reasonNow(), tag, false, batch);
    if (sign < 0) {
      const missed = ids.filter((id) => !events.some((e) => e.playerId === id));
      if (missed.length) events.push(...logZero(session, missed, reasonNow(), tag, false, batch));
    }
    return events;
  }

  /** A question pop-up's points from a secret in one window: the words said there (askedReason's `quiet`). */
  function quietAsked(ask: AskedQuestion, events: ScoreEvent[]): void {
    const quiet = askedReason(ask).quiet;
    if (quiet) for (const e of events) e.quiet = quiet;
  }

  /**
   * A ✍ question pop-up's ✔ Judge all: who it would mark now, by the choice marked ✔ Right, once its answer is up or its
   * answers are locked, someone left to judge (else null).
   */
  function askJudgeAllNow(): { right: string[]; wrong: string[] } | null {
    const a = askTyped;
    const ans = a ? session.remote?.answers : undefined;
    if (!a || !ans || ans.id !== answerRoundId(session, askTag(a)) || !(a.revealed || ans.locked)) return null;
    const tag = askTag(a);
    const judged = Object.fromEntries(session.scoreLog.filter((e) => !e.undone && e.clueId === tag && e.ts >= a.at).map((e) => [e.playerId, true]));
    const who = session.players.filter((p) => !a.who?.length || a.who.includes(p.id)).map((p) => p.id);
    const plan = judgeAllPlan(who, ans.seats, usableChoices(a.q.choices), judged);
    return plan.right.length || plan.wrong.length ? plan : null;
  }

  /** ✔ Judge all on a ✍ question pop-up: each right one ✔ at its worth (and its 🎁), each wrong one ✘, in one step. */
  function askJudgeAll(): void {
    const a = askTyped;
    const plan = askJudgeAllNow();
    if (!a || !plan) return;
    const amt = amount ?? a.value ?? 0;
    // (Worth nothing: 0 marks, its 🎁 the prize.)
    if (!amt && a.value) return hint('Enter an amount first');
    const batch = newId();
    const right = scoreInto(1, plan.right, amt, batch);
    giveRewards(right, a.at);
    const wrong = scoreInto(-1, plan.wrong, amt, batch, !missCounts(-1, 'wrong', missesFreeNow(game, session)));
    const events = [...right, ...wrong];
    quietAsked(a, events);
    if (!events.length) return;
    playCue(app.live, game, right.length ? 'right' : 'wrong');
    for (const [list, v] of [
      [right, 'right'],
      [wrong, 'wrong'],
    ] as const)
      for (const p of groupPops(list, session.players, sym, game.theme?.value || '#ffcc00', v, liveGame(game, session), session)) pop(p);
    for (const e of events)
      announce(
        `${playerName(session, e.playerId)} ${e.delta > 0 ? '+' : ''}${formatPoints(e.delta, sym)}, now ${formatPoints(score(session, e.playerId), sym)}`,
      );
    selected = [];
  }

  /**
   * The ✍ tiebreaker's ✔ Judge all: who it would mark now, by the choice marked ✔ Right, once its answer is up or its
   * answers are locked (one winner only: several right are left to the 🏆), someone left to judge (else null).
   */
  function tbJudgeAllNow(): { right: string[]; wrong: string[]; several?: string[] } | null {
    const ans = tbTyped ? session.remote?.answers : undefined;
    if (!ans || ans.id !== tiebreakerRoundId(session) || !(session.tiebreakerRevealed || ans.locked)) return null;
    const tied = tiedForFirst(session).map((p) => p.id);
    const judged: Record<string, true> = Object.fromEntries(Object.keys(judgedOn(session, tbTag(session))).map((id) => [id, true]));
    // (Its winner, crowned: judged, with no score event, and nobody else is crowned over them.)
    const won = !!session.rollOffWinner && !!session.tiebreakClue && tiebreakHolds(session, tied);
    if (won) judged[session.rollOffWinner!] = true;
    const plan = judgeAllPlan(tied, ans.seats, usableChoices(game.tiebreaker?.choices), judged, true, won);
    return plan.right.length || plan.wrong.length || plan.several?.length ? plan : null;
  }

  /**
   * ✔ Judge all on the ✍ tiebreaker: never several winners. One tied player picked the right one: the others who picked
   * another are ✘ (0 marks), then they're crowned. Several did: only the wrong ones are marked, and the host picks the
   * winner with 🏆. Nobody did: everyone who picked is ✘.
   */
  function tbJudgeAll(): void {
    const plan = tbJudgeAllNow();
    if (!plan) return;
    if (plan.wrong.length) award(-1, plan.wrong, 0, true, true);
    if (plan.right.length === 1) tiebreakWin(1, plan.right);
    else if (plan.several?.length) {
      const usable = usableChoices(game.tiebreaker?.choices);
      const right = rightChoice(usable);
      hint(`${plan.several.length} picked ${right ? letter(usable.indexOf(right)) : 'it'}: pick the winner with 🏆`);
    }
    selected = [];
  }

  /** Who ✔ Judge all would mark now: a ✍ multiple-choice clue's answers locked, someone left to judge (else null). */
  function judgeAllNow(): { right: string[]; wrong: string[] } | null {
    const ans = everyone && info ? session.remote?.answers : undefined;
    if (!info || !ans || ans.id !== answerRoundId(session, info.clue.id) || !(session.revealed || ans.locked)) return null;
    const clueId = info.clue.id;
    const judged = Object.fromEntries(session.scoreLog.filter((e) => !e.undone && e.clueId === clueId).map((e) => [e.playerId, true]));
    const plan = judgeAllPlan(
      session.players.map((p) => p.id),
      ans.seats,
      usableChoices(info.clue.choices),
      judged,
    );
    return plan.right.length || plan.wrong.length ? plan : null;
  }

  /**
   * ✔ Judge all on a ✍ multiple-choice clue, once its answers are locked: everyone not judged yet who picked the choice
   * marked ✔ Right is right, everyone who picked another is wrong (the clue's value, as ✔ / ✘ on each), in one step.
   * Players with no answer, or words that name no choice, are left to the host. With no ✔ given on the clue yet, the
   * first right player (in the players' order) picks next, as judging the rows top to bottom would have it.
   */
  function judgeAll(): void {
    const plan = judgeAllNow();
    if (!info || !plan) return;
    const clueId = info.clue.id;
    const amt = amount ?? info.value;
    const zero = amt === 0 && info.value === 0 && !toolOnlyClue(info.clue);
    if (!amt && !zero) return hint('Enter an amount first');
    const picked = session.scoreLog.some((e) => !e.undone && e.clueId === clueId && (e.right ?? e.delta > 0));
    const batch = newId();
    const right = scoreInto(1, plan.right, amt, batch);
    giveRewards(right, markSince);
    const wrong = scoreInto(-1, plan.wrong, amt, batch, !missCounts(-1, 'wrong', missesFreeNow(game, session)));
    const events = [...right, ...wrong];
    if (!events.length) return;
    playCue(app.live, game, right.length ? 'right' : 'wrong');
    for (const [list, v] of [
      [right, 'right'],
      [wrong, 'wrong'],
    ] as const)
      for (const p of groupPops(list, session.players, sym, game.theme?.value || '#ffcc00', v, liveGame(game, session), session)) pop(p);
    // (Each player's name and total, never what they picked.)
    for (const e of events)
      announce(
        `${playerName(session, e.playerId)} ${e.delta > 0 ? '+' : ''}${formatPoints(e.delta, sym)}, now ${formatPoints(score(session, e.playerId), sym)}`,
      );
    const first = right.find((e) => e.playerId === plan.right[0]);
    if (!picked && first && awardMovesPicker(game, session.currentRound) && session.currentPickerId !== first.playerId) {
      first.picker = { was: session.currentPickerId, now: first.playerId };
      session.currentPickerId = first.playerId;
    }
    selected = [];
  }

  /**
   * A ✍ clue's answers judged (a row's ✔ / ✘, ✔ Judge all): with no row left to judge, the keys go on to the main button
   * (▦ Done ▶ board), not to the rescue's guess (🙈 Hide answer). While one is left, the next row's ✔ takes them.
   */
  function answersJudged(): void {
    void tick().then(() => {
      const a = document.activeElement;
      if (document.querySelector('.play .panel [data-answer-row] button') || (a && a !== document.body && !(a as HTMLButtonElement).disabled)) return;
      focusMain();
    });
  }

  /**
   * The tiebreaker clue's winner with no points (its 🏆, or Amount 0 and ＋ Award): the tie is settled, the scores stay
   * as they are.
   */
  function tiebreakWin(sign: 1 | -1, ids: string[]): void {
    const id = ids[0];
    if (sign < 0) return hint('Nothing to deduct: click the winner’s 🏆 (± Points… to give or take some)');
    // (Points given here settled it.)
    if (!tiedForFirst(session).length) return hint('Nobody is tied for first any more: ↩ Back to results');
    if (ids.length > 1) return hint(`Who won? Click their 🏆, or select the one ${pregameTeams ? 'team' : 'player'} who did, then Enter`);
    // (Tied, settled or not: picking the other one replaces a wrong pick, as a step of its own.)
    if (!tiedForFirst(session).some((p) => p.id === id)) return hint(`${playerName(session, id)} isn’t tied for first`);
    const tied = tiedForFirst(session).map((p) => p.id);
    if (session.rollOffWinner === id && session.tiebreakClue && tiebreakHolds(session, tied))
      return hint(`${playerName(session, id)} already won the tiebreaker: ↩ Back to results`);
    // (Phone buzzers: the tied players' buzzers close on the winner, as on a right answer; Ctrl+Z opens them as they were.)
    const b = buzzing ? app.live.buzz : null;
    const before = b ? ($state.snapshot(b) as BuzzState) : null;
    const queue = $state.snapshot(phones.roomQueue) as RoomQueue | null;
    const last = session.actionLog?.at(-1)?.id;
    logged(session, `${playerName(session, id)} won the tiebreaker clue`, () => {
      session.rollOffWinner = id;
      session.tieAmong = tied;
      session.tiebreakClue = true;
      if (b) {
        dropBuzzRoll(b.armId);
        setBuzz(buzzDone({ ...b, answering: id }));
      }
    });
    const step = session.actionLog?.at(-1)?.id;
    if (before && step && step !== last) resetSteps.set(step, { clue: buzzWhat, before, after: $state.snapshot(app.live.buzz) as BuzzState, queue });
    playCue(app.live, game, 'right');
    stopTimer('right');
    const p = session.players.find((x) => x.id === id);
    if (p) pop({ text: `${p.name} wins the tiebreaker!`, color: p.color });
    selected = [];
  }

  /**
   * Why the tiebreaker's ✘ Wrong (a 0 mark, `tb:<tbAt>`) can't go on these players: one not tied for first, one marked
   * wrong already (unless they buzzed in again once U opened the buzzers after everyone missed: buzzedAgain), or its
   * winner (another's 🏆 changes that). '' when it can.
   */
  function tbMissWhy(ids: string[]): string {
    const tied = tiedForFirst(session).map((p) => p.id);
    const out = ids.find((id) => !tied.includes(id));
    if (out) return `${playerName(session, out)} isn’t tied for first`;
    const marks = clueMarks(session, tbTag(session), session.tbAt ?? 0);
    const again = ids.find((id) => marks[id] && !marks[id].right && !(buzzing && buzzedAgain(buzz, id)));
    if (again) return `${playerName(session, again)} is marked wrong already (Ctrl+Z takes it back)`;
    const won = session.tiebreakClue && tiebreakHolds(session, tied) ? ids.find((id) => id === session.rollOffWinner) : undefined;
    if (won) return `${playerName(session, won)} won the tiebreaker: another player’s 🏆 changes it`;
    return '';
  }

  /** The chroma key OBS takes out (🎨 Theme › Stage background), if the game has one. */
  const stageKey = $derived(game.theme?.stageBg ? STAGE_KEYS[game.theme.stageBg] : undefined);
  /** Players whose color a chroma-key stage background would take out on stream (the pre-game screen warns). */
  const keyedOut = $derived(stageKey ? session.players.filter((p) => obsKeyed(p.color, stageKey)) : []);
  /** Does the game have a Jeopardy board? (Without one, the theme's board-only looks never show.) */
  const hasBoard = $derived(game.rounds.some(isBoard));
  /** The theme's colors that key would make see-through (🎨 Theme says so too), of those the game shows. */
  const keyedTheme = $derived(game.theme ? keyedThemeColors(game.theme, game.theme.stageBg, hasBoard) : []);
  /** What the board-game and RPG rounds show behind everything (their backdrops, spaces, screens), with its color. */
  const roundColors = $derived(roundStageColors(game));
  /** Those that key would make see-through (a note of their own: they're changed in the round's editor). */
  const keyedRounds = $derived(keyedRoundColors(roundColors, game.theme?.stageBg));
  /** The key the notes name, and where it's set (a player-only file has no 🎨 Theme). */
  const keyWhere = $derived(app.playerOnly ? game.theme?.stageBg : `${game.theme?.stageBg}, 🎨 Theme › Stage background`);
  /** The other key, which the notes offer only when it would leave the theme's colors, every player's and the rounds' alone. */
  const otherKey = $derived(
    game.theme ? otherStageKey(game.theme, [...session.players.map((p) => p.color), ...roundColors.map(([, c]) => c)], hasBoard) : undefined,
  );

  const info = $derived(currentClueInfo(session, game));

  /** A ✍ clue with phone buzzers: everyone types an answer on their phone instead of buzzing. */
  // (Only with a room that takes answers; once taken for a clue, its answers stay so through a reload, before the room
  // has said what it can do.)
  const everyone = $derived(
    buzzerOn(game.settings) &&
      session.phase === 'clue' &&
      !session.dd &&
      !!info &&
      takesTyped(info.clue) &&
      ((!!remote.code && roomHasAnswers()) || session.remote?.answers?.id === answerRoundId(session, info.clue.id)),
  );
  /**
   * A ✍ question pop-up with phone buzzers: who answers it types theirs on their phone (in a board, RPG, board game or
   * slides round: over a clue, the Final or the tiebreaker it plays out loud). With a room that takes answers; once taken
   * for it, through a reload too.
   */
  const askTyped = $derived.by(() => {
    const a = askedTyped(session);
    return a && buzzerOn(game.settings) && ((!!remote.code && roomHasAnswers()) || session.remote?.answers?.id === answerRoundId(session, askTag(a)))
      ? a
      : null;
  });
  /**
   * The ✍ tiebreaker with phone buzzers: the tied players type their answer on their phones instead of buzzing (with a
   * room that takes answers; once taken for this play, through a reload too).
   */
  const tbTyped = $derived(
    buzzerOn(game.settings) &&
      session.phase === 'tiebreaker' &&
      !!game.tiebreaker?.everyone &&
      ((!!remote.code && roomHasAnswers()) || session.remote?.answers?.id === tiebreakerRoundId(session)),
  );
  const finalRound = $derived(currentFinal(session, game));
  /** The Final: players type their answer on their phone (with a room that takes answers; once begun, through a reload too). */
  const finalTyped = $derived(
    buzzerOn(game.settings) &&
      session.phase === 'final' &&
      !!finalRound &&
      !finalRound.phoneAnswersOff &&
      session.intro?.stage !== 'title' &&
      ((!!remote.code && roomHasAnswers()) || !!session.final?.answers),
  );
  /**
   * The phone answer round on now (onair.ts' Typing), from the four tests above in phoneAnswerAsk's order (a tile, a
   * pop-up, the tiebreaker, the Final): its Question's tag, who is asked (the ask builders' seats; left out: everyone)
   * and whether phones can still send. Never a 🤝 partner clue's guess: it is Area G's box, and nothing on the stage.
   */
  const typing = $derived.by((): Typing | null => {
    const ans = session.remote?.answers;
    const locked = (tag: string) => ans?.id === answerRoundId(session, tag) && !!ans.locked;
    if (everyone && info) return { tag: info.clue.id, open: !session.revealed && !locked(info.clue.id) };
    if (askTyped) {
      const tag = askTag(askTyped);
      return { tag, ...(askTyped.who?.length ? { asked: [...askTyped.who] } : {}), open: !askTyped.revealed && !locked(tag) };
    }
    if (tbTyped) {
      const tag = tbTag(session);
      return { tag, asked: tiedForFirst(session).map((p) => p.id), open: !session.tiebreakerRevealed && !locked(tag) };
    }
    const f = session.final;
    if (finalTyped && finalRound && f)
      return { tag: finalTag(finalRound.id), asked: [...f.players], open: session.finalStep === 'question' && !f.answersLocked };
    return null;
  });
  /**
   * A ✍ question pop-up's or the ✍ tiebreaker's typed answer round (not a tile's: `everyone`; nor the Final's), for the
   * check at 👁 Reveal answer: who is asked, in seat order, and what their phones sent.
   */
  const typedRound = $derived.by(() => {
    const t = typing;
    if (!t || !(t.tag.startsWith('ask:') || t.tag === tbTag(session))) return null;
    const ans = session.remote?.answers;
    const ids = session.players.filter((p) => !t.asked || t.asked.includes(p.id)).map((p) => p.id);
    return { tag: t.tag, ids, seats: ans?.id === answerRoundId(session, t.tag) ? ans.seats : {}, open: t.open };
  });
  /** The Questions on air (onair.ts): a pop-up on top, the one beneath it; the host's own read, with `typing`. */
  const onAir = $derived(questionsOnAir(game, session, typing));
  /**
   * Buzzer mode, while a clue is open (a Daily Double has its one player, a partner clue its two; a ✍ clue has everyone
   * answer): players buzz in. On the tiebreaker too: the tied players only (the others locked out, tiebreakOut).
   */
  const buzzing = $derived(
    buzzerOn(game.settings) &&
      ((session.phase === 'clue' && (!ownPlayers(session) || !!partnerBuzz(session)) && !everyone) || (session.phase === 'tiebreaker' && !tbTyped)),
  );
  /** A partner clue whose guessers buzz in (partnerBuzz): who may buzz and who can't. */
  const pbNow = $derived(session.phase === 'clue' ? partnerBuzz(session) : null);
  /** What the buzzers are on, for their Undo steps: the open clue, or this play of the tiebreaker (tb:<tbAt>). */
  const buzzWhat = $derived(session.phase === 'tiebreaker' ? tbTag(session) : info?.clue.id);
  /** A wheel or dice tile's own tool is still up: its question isn't on screen yet, so nobody buzzes and phones get no text. */
  const toolFirst = $derived(!!info && tileToolUp(app.live, info.clue) && !session.revealed);
  /** The buzzers' state (see buzz.ts). */
  const buzz = $derived(app.live.buzz ?? newBuzz(session.remote?.armId ?? 0));
  /** A tile with no answer step whose buzzers the host hasn't opened yet: only U (or its 🔔 button) opens them. */
  const waitsForU = $derived(buzzing && session.phase === 'clue' && buzzWaitsForU(info?.clue, buzz));
  /**
   * When the open clue opened (the session's clueAt, kept over a reload): how each player was marked on it (✔ / ✘, or
   * Award / Deduct) counts only since then, on their chip and in the check before going on (a reopened tile starts
   * afresh). A session saved before clueAt: since it opened in this window (after a reload, all of it).
   */
  let markOpened = $state(0);
  const markSince = $derived(session.clueAt ?? markOpened);
  const openClueKey = $derived(session.phase === 'clue' ? clueKey(session.currentClue) : null);
  let markClue: string | null = untrack(() => openClueKey);
  $effect(() => {
    const k = openClueKey;
    untrack(() => {
      if (k === markClue) return;
      markClue = k;
      markOpened = Date.now();
    });
  });
  // A tile's (or the Final's) 🤫 cards' chosen players are for it only: another one starts from its Goes to.
  // (A 💰 wager tile's by its clue: another one on the same board is another holder.)
  const cardsHolder = $derived(openClueKey ?? (session.phase === 'final' ? `final:${wagerTile(session, game)?.clue.id ?? session.currentRound}` : null));
  $effect(() => {
    void cardsHolder;
    untrack(forgetRecipients);
  });
  /** A partner clue's steal: the buzzers open for everyone but `out` (the two who missed it), nobody answering. */
  const stealArm = (b: BuzzState, out: string[]): BuzzState => buzzArm({ ...b, answering: null, lockedOut: out }, playerIds());
  /**
   * Who stays locked out when the buzzers open afresh (U once everyone missed, 0): a partner clue's steal's two who
   * played it, the tiebreaker's untied players. Null: nobody.
   */
  const fixedOut = (): string[] | null =>
    partnerSteal(session)?.out ?? partnerBuzz(session)?.out ?? (session.phase === 'tiebreaker' ? tiebreakOut(session) : null);
  const playerIds = () => session.players.map((p) => p.id);

  /**
   * ↺ Reset buzzers (0, or U while someone answers), by its step: an Undo puts the buzzers back as they were (who was
   * answering, who missed it, the buzz order and the round of passes), a Redo resets them again.
   */
  const resetSteps = new Map<string, { clue: string | undefined; before: BuzzState; after: BuzzState; queue: RoomQueue | null }>();
  function resetFollow(a: ActionEvent, undone: boolean): void {
    // (A clue closed or opened again by the step: its buzzers come back by themselves, from the clue's saved state.)
    // (The tiebreaker has no passes: its steps are only the reset and the 🏆, kept here as they were.)
    const tb = session.phase === 'tiebreaker';
    if (!buzzing || a.closed || a.opened || (!tb && !(`pass:${openClueKey}` in JSON.parse(a.before)))) return;
    const s = resetSteps.get(a.id);
    if (s && s.clue === buzzWhat) {
      const to = undone ? s.before : s.after;
      setBuzz(to);
      phones.roomQueue = undone ? s.queue : null;
      selected = to.phase === 'answering' && to.answering ? [to.answering] : [];
      return;
    }
    if (tb) return;
    // (After a reload: the round of passes the step put back, at least.)
    const passAt = session.remote?.buzz?.passAt;
    const { passAt: _was, ...rest } = $state.snapshot(buzz) as BuzzState;
    setBuzz({ ...rest, ...(passAt !== undefined ? { passAt } : {}) });
  }

  /** Awards that changed the buzzers (by their step): an Undo puts them back as they were, a Redo as they were after. */
  const buzzSteps = new Map<string, { clue: string | undefined; before: BuzzState; after: BuzzState }>();
  /** A score step undone or redone: the buzzers follow it, while its clue is still open. */
  function buzzFollow(events: { batchId?: string; id: string }[], undone: boolean): void {
    const s = events.length ? buzzSteps.get(events[0].batchId ?? events[0].id) : undefined;
    if (!s || !buzzing || s.clue !== buzzWhat) return;
    const to = undone ? s.before : s.after;
    // The phones' queue stays for the same opening (a miss undone and made again passes to the same next in line); one
    // from another opening isn't this one's.
    if (phones.roomQueue && phones.roomQueue.armId !== to.armId) phones.roomQueue = null;
    setBuzz(to);
    selected = to.phase === 'answering' && to.answering ? [to.answering] : [];
  }

  /**
   * A partner clue's ✘ Missed that let the others steal it, undone or redone: the steal closes or opens again, with nobody
   * picked (whoever was answering the steal isn't, once it's closed; opened again, the buzzers open afresh).
   */
  function stealFollow(events: { steal?: true }[]): void {
    if (events.some((e) => e.steal)) selected = [];
  }

  /**
   * Right answers (and a Daily Double's player wrong) that stopped a running countdown, by their step: an Undo puts it
   * back with the time it had left.
   */
  const timerSteps = new Map<string, { clue: string | undefined; timer: TimerState; at: number }>();
  /**
   * The partner clue's countdown, stopped when its picker or partner was taken out (back to PARTNER UP!): an Undo of that
   * puts it back with the time it had left, and a Redo stops it again.
   */
  let pairClock: { clue: string; at?: number; timer: TimerState; stopped: number } | null = null;
  function stopPairClock(): void {
    const s = session.partner;
    const t = app.live.timer;
    pairClock = s && t && !t.expired && timerRemaining(t) > 0 ? { clue: s.clue, at: s.at, timer: $state.snapshot(t) as TimerState, stopped: Date.now() } : null;
    app.live.timer = null;
  }
  /** After an Undo or Redo of a step: the open partner clue's countdown follows its stage (`was`: before the step). */
  function pairClockFollow(was: string | undefined): void {
    const s = session.phase === 'clue' ? session.partner : null;
    if (!s || !was || s.stage === was) return;
    if (s.stage === 'pick') return stopPairClock();
    if (was !== 'pick') return;
    const c = pairClock;
    pairClock = null;
    // (Not over a countdown the host started meanwhile, nor once the answer is up.)
    if (c?.clue === s.clue && c.at === s.at && !app.live.timer && !session.revealed) app.live.timer = timerResumed(c.timer, c.stopped);
  }
  /** The countdowns stopped once everyone passed, by their step (see allPassed): an Undo puts one back as it was. */
  const clockSteps = new Map<string, { clue: string; timer: TimerState; at: number }>();
  /** One of those undone or redone while its clue is still open (the answer not up): its countdown comes back, or stops again. */
  function clockFollow(a: ActionEvent, undone: boolean): void {
    const s = clockSteps.get(a.id);
    if (!s || session.phase !== 'clue' || s.clue !== info?.clue.id || session.revealed) return;
    if (undone) {
      if (!app.live.timer) app.live.timer = timerResumed(s.timer, s.at);
      return;
    }
    const t = app.live.timer;
    if (t && !t.expired && timerRemaining(t) > 0) clockSteps.set(a.id, { ...s, timer: $state.snapshot(t) as TimerState, at: Date.now() });
    app.live.timer = null;
  }
  /** One of those undone or redone while its clue is still open (the answer not up): its countdown comes back, or stops again. */
  function timerFollow(events: { batchId?: string; id: string }[], undone: boolean): void {
    const key = events.length ? (events[0].batchId ?? events[0].id) : '';
    const s = timerSteps.get(key);
    if (!s || session.phase !== 'clue' || s.clue !== info?.clue.id || session.revealed) return;
    if (undone) {
      // (Not over a countdown the host started meanwhile.)
      if (!app.live.timer) app.live.timer = timerResumed(s.timer, s.at);
      return;
    }
    // Redone: it stops again, kept as it is now for the next Undo (none running now: nothing to bring back).
    const t = app.live.timer;
    if (t && !t.expired && timerRemaining(t) > 0) timerSteps.set(key, { ...s, timer: $state.snapshot(t) as TimerState, at: Date.now() });
    else timerSteps.delete(key);
    stopTimer('right');
  }

  function setBuzz(b: BuzzState): void {
    // An opening the room has already used (an Undo back to before the buzzers reopened) isn't used again: the room
    // would take its decided buzz for this one. Open, it's a new opening; otherwise the latest one.
    const floor = session.remote?.armId ?? 0;
    // The answer is on screen: nobody buzzes any more (a wrong answer then doesn't open them for the rest).
    if (b.phase === 'armed' && buzzAnswerUp(session))
      b = {
        phase: 'closed',
        armId: Math.max(floor, b.armId - 1),
        answering: null,
        lockedOut: [...b.lockedOut],
        done: true,
        ...(b.passAt !== undefined ? { passAt: b.passAt } : {}),
      };
    // (A clue's first opening moves up with it: they're still never opened.)
    if (b.armId < floor) {
      const armId = b.phase === 'armed' ? floor + 1 : floor;
      b = { ...b, armId, ...(b.armAt === b.armId ? { armAt: armId } : {}) };
    }
    app.live.buzz = b;
    // The room's openings only go up, also after a reload (see Session.remote).
    if (session.remote && (session.remote.armId ?? 0) < b.armId) session.remote.armId = b.armId;
    // Saved with the game while a clue is open, so a reload mid-clue doesn't open the buzzers afresh for everyone.
    if (session.remote) {
      if (buzzClue) session.remote.buzz = { ...b, clue: buzzClue, floor: phones.clueArmFloor };
      else delete session.remote.buzz;
    }
  }

  // The buzzers follow the clue: a tile opening (or a resumed game opening on one) starts them afresh, open at once or
  // closed until the host opens them (📱 Phone buzzers); leaving it (back to the board, a Daily Double) puts them away.
  // On a wheel or dice tile they start once its own tool closes (its question comes up then).
  let buzzClue: string | null = null;
  $effect(() => {
    // (The tiebreaker's: 'tb', so a reload during it keeps who is answering and who missed.)
    // (A partner clue whose guessers buzz in: who guesses is in the key, so the buzzers start afresh when the clue turns
    // into a steal, when an Undo turns it back, and when who guesses changes. A mark doesn't change it.)
    const key = buzzing && !toolFirst ? buzzKey(session) : null;
    untrack(() => {
      if (key === buzzClue && app.live.buzz) return;
      buzzClue = key;
      // The phones' queue starts afresh: only openings after this one belong to this clue.
      phones.roomQueue = null;
      // Back after a reload on the same clue: the buzzers as they were (who's answering, who already missed it).
      const saved = key && session.remote?.buzz?.clue === key ? $state.snapshot(session.remote.buzz) : null;
      if (saved) {
        const { clue: _clue, floor, ...b } = saved;
        phones.clueArmFloor = floor;
        return setBuzz(b);
      }
      // A partner clue's miss let the others steal it: the buzzers open for them at once, the two locked out.
      const steal = key ? partnerSteal(session) : null;
      // (From the room's latest opening: a 🔔 Test the buzzers on the board took one the buzzers here never had.)
      const from = buzzFromRoom(buzz, session.remote?.armId ?? 0);
      // (The tiebreaker: by the game's Buzzers open setting, as a clue; everyone not tied locked out from the start. A tile
      // with no answer step: always on U.)
      const atOnce = game.settings.buzzArm !== 'host' && !(session.phase === 'clue' && buzzOpensShut(info?.clue));
      const pb = key ? partnerBuzz(session) : null;
      const next = steal
        ? stealArm(from, steal.out)
        : pb
          ? buzzClueOpened(from, atOnce && pb.live, undefined, [...pb.out, ...pb.wrong])
          : key
            ? buzzClueOpened(from, atOnce, undefined, tiebreakOut(session))
            : buzzIdle(from);
      phones.clueArmFloor = next.phase === 'armed' ? next.armId - 1 : next.armId;
      setBuzz(next);
    });
  });
  // The answer revealed while the buzzers are open: they close (setBuzz keeps them so).
  $effect(() => {
    if (buzzing && buzzAnswerUp(session) && buzz.phase === 'armed') untrack(() => setBuzz(buzz));
  });
  // The answer hidden again after it closed them with nobody answering: they're just closed, not "answered" (the host
  // panel offers 🔔 Open the buzzers, the phones say Get ready, not Clue over). (A right answer's close names who.)
  $effect(() => {
    if (buzzing && !buzzAnswerUp(session) && buzz.phase === 'closed' && buzz.done && !buzz.doneBy)
      untrack(() => {
        const { done: _done, doneBy: _by, ...rest } = $state.snapshot(buzz) as BuzzState;
        setBuzz(rest);
      });
  });
  // Outside buzzer mode viewers see who's answering too: the one player selected during a clue. In buzzer mode a player
  // picked (or let go) by hand, a number key or a click in the host panel, answers (or the buzzers open again for the rest).
  $effect(() => {
    // (The tiebreaker with phone buzzers: only a tied player picked answers; anyone else's pick is no buzz.)
    // (A partner clue whose guessers buzz in: a guesser picked by hand answers once the countdown runs.)
    const pb = pbNow;
    const one =
      selected.length === 1 &&
      ((session.phase === 'clue' && !ownPlayers(session)) ||
        (!!pb?.live && [...pb.can, ...pb.wrong].includes(selected[0])) ||
        (buzzing && session.phase === 'tiebreaker' && !tiebreakOut(session).includes(selected[0])))
        ? selected[0]
        : null;
    const none = !selected.length;
    // (A player picked while a wheel or dice tile's tool is up answers once it closes.)
    const on = buzzing && !toolFirst;
    untrack(() => {
      const b = app.live.buzz;
      if (!on) {
        if (!buzzerOn(game.settings) && (b?.answering ?? null) !== one) app.live.buzz = { ...buzzIdle(buzz), answering: one };
        return;
      }
      if (!b) return;
      // (A tile with no answer step before U: a pick is only a pick, for the panel's buttons. Nobody is answering.)
      if (one && one !== b.answering && !waitsForU) setBuzz(buzzTake(b, one, true)!);
      // Let go (nobody picked): the buzzers open again. A second player picked (to give both points) isn't letting go.
      else if (none && b.answering) setBuzz(buzzArm({ ...b, answering: null }, playerIds()));
    });
  });

  /**
   * A phone's buzz won (the room decided): that player answers, the others are locked out until a wrong answer or 0
   * opens the buzzers again. Never an undo step: a stray buzz must not cost the host their redo.
   */
  function buzzPlayer(id: string, by?: string): boolean {
    const b = app.live.buzz;
    const p = session.players.find((x) => x.id === id);
    // Someone picked already (a number key or a click): the host's choice stands. And only while the buzzers are open.
    if (!buzzing || !b || !p || selected.length || b.phase !== 'armed') return false;
    // Teams: who on the team buzzed ("Ann (Red team)").
    const next = buzzTake(b, id, false, by);
    if (!next) return false;
    setBuzz(next);
    selected = [id];
    playCue(app.live, game, 'buzz');
    return true;
  }

  /** U or 🔔 Open the buzzers: everyone who hasn't missed this clue may buzz. While someone is answering: everyone (0). */
  function openBuzzers(all = false): void {
    if (!buzzing) return;
    // (A partner clue whose guessers buzz in: they open with the countdown.)
    const pb = partnerBuzz(session);
    if (pb && !pb.live) return hint('Start the countdown first (Enter): the buzzers open with it');
    // (A wheel or dice tile with nothing to ask: no question comes once its tool closes. The buzzers' row says the same.)
    if (info && toolOnlyClue(info.clue)) return hint(`Nothing to buzz on: this tile is just its ${info.clue.type === 'dice' ? 'dice' : 'wheel'}`);
    if (toolFirst) return hint(`Close the ${info?.clue.type === 'dice' ? 'dice' : 'wheel'} first: the question isn’t on screen yet`);
    if (buzzAnswerUp(session)) return hint('The answer is showing: the buzzers stay closed');
    // (U resets them, as 0 does, while someone answers and once everyone has missed.)
    if (all || uResets(buzz, playerIds())) {
      // (A partner clue's steal: open for everyone but the ones who missed it, the two who played it. The tiebreaker:
      // for the tied only.)
      const steal = partnerSteal(session);
      const out = fixedOut();
      const tied = session.phase === 'tiebreaker' ? session.players.filter((p) => !out?.includes(p.id)) : [];
      if (selected.length || buzz.lockedOut.some((id) => !out?.includes(id)))
        toast(
          steal
            ? `Buzzers open for everyone but ${nameList(steal.out.map((id) => playerName(session, id)))}`
            : pb
              ? `Buzzers open for ${nameList([...pb.can, ...pb.wrong].map((id) => playerName(session, id)))}`
              : session.phase === 'tiebreaker'
                ? `Buzzers open for ${nameList(tied.map((p) => p.name))}`
                : 'Buzzers open for everyone',
        );
      // One step: Ctrl+Z puts the buzzers back as they were, with the buzz order and the round of passes it ended.
      const before = $state.snapshot(buzz) as BuzzState;
      const queue = $state.snapshot(phones.roomQueue) as RoomQueue | null;
      const last = session.actionLog?.at(-1)?.id;
      logged(session, VERBS.resetBuzzers.label, () => {
        selected = [];
        // (A partner clue whose guessers buzz in: a new round of passes, the others still out.)
        setBuzz(pb && !steal ? buzzResetOut(buzz, pb.out) : out ? stealArm(buzz, out) : buzzReset(buzz));
        phones.roomQueue = null;
      });
      const step = session.actionLog?.at(-1)?.id;
      if (step && step !== last) resetSteps.set(step, { clue: buzzWhat, before, after: $state.snapshot(app.live.buzz) as BuzzState, queue });
      return;
    }
    if (buzz.phase === 'armed') return;
    // (Someone picked before a tile with no answer step had its buzzers opened: let go first, or no phone could buzz in.)
    if (waitsForU) selected = [];
    setBuzz(buzzArm(buzz, playerIds()));
  }

  // ---------- Phone buzzers (host/phones.svelte.ts) ----------

  const phones = createPhones({
    get game() {
      return game;
    },
    get session() {
      return session;
    },
    get buzz() {
      return buzz;
    },
    get buzzing() {
      return buzzing;
    },
    get info() {
      return info;
    },
    get everyone() {
      return everyone;
    },
    get tbTyped() {
      return tbTyped;
    },
    get askTyped() {
      return askTyped;
    },
    get finalRound() {
      return finalRound;
    },
    get finalTyped() {
      return finalTyped;
    },
    get toolFirst() {
      return toolFirst;
    },
    get markSince() {
      return markSince;
    },
    get wagerLimitsOff() {
      return wagerLimitsOff;
    },
    get partner() {
      return partner;
    },
    get phoneCards() {
      return phoneCards;
    },
    get pregameTeams() {
      return pregameTeams;
    },
    get dual() {
      return dual;
    },
    get keptRoom() {
      return keptRoom;
    },
    get selected() {
      return selected;
    },
    set selected(ids: string[]) {
      selected = ids;
    },
    buzzPlayer,
    setBuzz,
    later,
    catchUp,
    rollOffResult,
    partnerWheelUp: () => partnerWheelUp(),
    oncancel: (fix, at) => oncancel(fix, at),
    onexit: (keep) => onexit(keep),
    onnextgame: () => onnextgame?.(),
  });
  const phonesOn = $derived(phones.phonesOn);
  /** ⚖ Game rules' note beside "A pass is final": the room this window is in is older and can't hold it. */
  const passNote = $derived(
    game.settings.passFinal && remote.status === 'online' && !roomHasPassFinal()
      ? 'This buzzer server is older: players can still take a pass back (it needs updating)'
      : '',
  );
  /** 🔒 Lock seats so players can't switch seats and peek: a game with holder-only tokens, its room's seats open (§8). */
  const lockHint = $derived(lockSeatsHint(game, session, phonesOn));
  /**
   * A room started again mid-game (the last one lost or closed): the seats whose phone isn't in it yet. Their phones say
   * the room closed, with a box for the new code from the stream: the 📱 chip offers 📺 Show the new code.
   */
  const notBack = $derived(app.pregame || !phonesOn ? [] : phonesNotBack(session.players.map((p) => p.id)));
  /** Where that wait is: 'back' only the moment the last of those phones is back in the room (see notBackState). */
  const backState = $derived(app.pregame || !phonesOn ? 'none' : phonesBackState(session.players.map((p) => p.id)));
  /** 📺 Show the new code (or the join code) raised the cover itself (it wasn't up already): taking the code down takes the cover down too. */
  let coverForCode = false;
  /**
   * The room's code on ⬛ Be right back (the 📱 chip), even with the join code hidden from the stream: 'new' for 📺 Show
   * the new code (a room started again mid-game), 'join' for 📺 Show the join code (a latecomer), or null to take it down.
   * It comes down with Esc; K takes it down as any cover. A cover that was up already (K) stays up: only the code goes.
   */
  function showCode(kind: 'new' | 'join' | null): void {
    if (kind) {
      if (!codeOnCover(app.live)) coverForCode = !app.live.cover;
      app.live.cover = true;
      app.live.coverCode = kind;
    } else {
      delete app.live.coverCode;
      if (coverForCode) app.live.cover = false;
      coverForCode = false;
    }
  }
  const showNewCode = (on: boolean) => showCode(on ? 'new' : null);
  const showJoinCode = (on: boolean) => showCode(on ? 'join' : null);
  // The code goes with the cover (K, the stage menu). The new code: every phone back, it comes down (and the cover it
  // raised); nobody left to wait for otherwise (the room gone too, phones off, their players removed, a reload), only the
  // code goes, the cover stays. Then the wait is over: a phone gone later is 📵 offline, not "not back". The join code:
  // once nobody new can join (the seats locked, the room full, closed or lost), the code comes off with a toast, and the
  // cover stays.
  $effect(() => {
    const code = codeOnCover(app.live);
    const up = !!app.live.cover;
    const state = backState;
    const room = app.live.room;
    untrack(() => {
      if (code && !up) {
        delete app.live.coverCode;
        coverForCode = false;
      } else if (code === 'new' && state === 'back') {
        const lifted = coverForCode;
        showNewCode(false);
        toast(`Every phone is back in the new room${lifted ? ': the cover came down' : ': the code is off the cover'}`, 4000);
      } else if (code === 'new' && state === 'none') {
        delete app.live.coverCode;
        coverForCode = false;
      } else if (code === 'join' && (!room || room.closed)) {
        delete app.live.coverCode;
        coverForCode = false;
        toast('Joining closed: the code is off the cover', 4000);
      }
      if (state !== 'waiting') forgetNotBack();
    });
  });
  const queueRows = $derived(phones.queueRows);
  const passNow = $derived(phones.passNow);
  const passed = $derived(phones.passed);
  const passNames = $derived(phones.passNames);
  const tie = $derived(phones.tie);
  const nextInLine = $derived(phones.nextInLine);
  const wagerPhones = $derived(phones.wagerPhones);
  const wagerNote = $derived(phones.wagerNote);
  const choicesNote = $derived(phones.choicesNote);
  const answersNote = $derived(phones.answersNote);
  const phonesDown = $derived(phones.phonesDown);
  const phonesPaused = $derived(phones.phonesPaused);
  const {
    setBuzzSetting,
    ordinal,
    roomQueueIn,
    passOn,
    dropBuzzRoll,
    skipAnswering,
    takeNext,
    rollTie,
    startPhoneRoom,
    roomState,
    roomAnswer,
    roomCardSeen,
    roomColor,
    roomWager,
    roomBuzz,
    addPhonePlayer,
    givePhoneSeat,
    kickPhone,
    kickTeamMember,
    moveTeamMember,
    backToEditor,
    closePhoneRoom,
    lockSeats,
    exitGame,
    nextGame,
  } = phones;
  if (untrack(() => !!onnextgame) && !app.playerOnly) setContext(NEXT_GAME, nextGame);
  // (⤢ Full map, ⚙ Buttons…: in one window, over the host panel too.)
  setContext<PanelPlace>(PANEL_AREA, () => ({ dual, box: panelBox }));

  /**
   * 🎭 Who was who off the screen, as a step (Ctrl+Z puts it back): it's drawn over everything, in any phase, so a tile,
   * the tiebreaker, another round or the Final going on would play under it (the buzzers open on a question nobody sees).
   */
  function whoWasWhoOff(): void {
    if (session.deal?.shown && whoWasWhoStep(session, false)) announce('Who was who is off the screen');
  }

  function pick(ref: ClueRef): void {
    whoWasWhoOff();
    // (💰 Everyone wagers: played as a Final is, its wagers taken first.)
    const wager = getClue(game, ref)?.clue;
    if (wager && isWagerTile(wager)) openWagerTile(session, game, ref);
    else openClue(session, ref, game);
    selected = [];
    const c = currentClueInfo(session, game);
    setAmount(c?.value ?? null);
    app.live.timer = null;
    app.live.overlay = null;
    delete app.live.toolTile;
    // The round intro's music (a whole theme song, maybe) stops once a tile opens, so it doesn't play under the clues.
    // (A partner clue's own sound has no built-in one: without a file chosen, or with its file missing, the tile opens
    // as any does.)
    playCue(app.live, game, session.dd ? 'dailyDouble' : session.partner && cueHere(game, 'partner') ? 'partner' : 'tileOpen', !!introNonce);
    introNonce = undefined;
    // (Their own splash first: no tool, no countdown.)
    if (session.dd || session.partner) return;
    // (Its countdown starts with its question. Picked again after it was played, it's back at its reveals: Enter waits a
    // moment before it judges anyone.)
    if (session.phase === 'final') return void (finalShownAt = Date.now());
    if (c?.clue.type === 'wheel') {
      const w = game.wheels.find((x) => x.id === c.clue.wheelId);
      if (c.clue.wheelId === PLAYER_WHEEL) openPlayerWheel(app.live, session, pregameTeams);
      else if (w) openWheel(app.live, session, w);
      else toast('This tile has no wheel chosen');
    } else if (c?.clue.type === 'dice') {
      const d = tileDice(game, c.clue.diceId);
      if (d) openDice(app.live, d);
      else toast('This tile has no dice chosen');
    } else autoTimer();
    // The tile's own wheel or dice (not one opened over the clue later): closing it shows the question.
    if (app.live.overlay && (c?.clue.type === 'wheel' || c?.clue.type === 'dice')) app.live.toolTile = c.clue.id;
  }

  // ---------- Tools (dice / wheel / roll-off) ----------
  let lastDice: DicePreset = quickDice(6, 1, 'd6');
  $effect(() => {
    const o = app.live.overlay;
    if (o?.kind === 'dice') lastDice = o.preset;
  });
  // The tile's own wheel or dice replaced (dice rolled over it, a roll-off, a slice's pop-up): it's gone, so a wheel or
  // dice opened later isn't taken for it. (The scores over it don't count: it's still up under them.)
  $effect(() => {
    if (app.live.toolTile && !(info && tileToolUp(app.live, info.clue))) untrack(() => delete app.live.toolTile);
  });

  /**
   * The rolls of the wheels still spinning on stage: 📜 Log shows them as "… spinning" until they land, so a log open on
   * stream (one window) never gives a spin away before the wheel does. Worked out again when a spin starts and lands.
   */
  let spinningIds = $state<string[]>([]);
  $effect(() => {
    const o = toolOverlay(app.live);
    const ids = spinningRolls(o, Date.now());
    untrack(() => {
      if (ids.length !== spinningIds.length || ids.some((id, i) => id !== spinningIds[i])) spinningIds = ids;
    });
    if (!ids.length || !o) return;
    const t = setTimeout(() => (spinningIds = spinningRolls(toolOverlay(app.live), Date.now())), Math.max(0, overlayDoneAt(o) - Date.now()) + 50);
    return () => clearTimeout(t);
  });

  /** Roll-offs whose result was already applied (closing one early applies it; the timer then mustn't again). */
  const rollOffsApplied = new Set<string>();

  /** The roll-off's result: who picks first, or (a tiebreaker for tied winners) who wins the game. */
  function rollOffResult(
    s: typeof session,
    o: { nonce: string; winner: string; ranking: string[]; purpose?: 'first' | 'tiebreak' | 'buzz'; armId?: number },
  ): void {
    if (rollOffsApplied.has(o.nonce)) return;
    rollOffsApplied.add(o.nonce);
    if (o.purpose === 'buzz') {
      // A buzzer tie: the first in the roll answers, the rest follow in roll order. Only if the host hasn't moved on.
      const b = app.live.buzz;
      if (app.session !== s || !buzzing || !b || b.armId !== o.armId || b.phase !== 'armed' || selected.length) return;
      setBuzz({ ...buzzTake(b, o.winner, true)!, rollOrder: [...o.ranking] });
      selected = [o.winner];
      return;
    }
    if (o.purpose === 'tiebreak') {
      logged(s, `${playerName(s, o.winner)} won the roll-off`, () => {
        s.rollOffWinner = o.winner;
        // (The tie it settles: who rolled. A later tie with someone else is open again.)
        s.tieAmong = [...o.ranking];
        s.tiebreakClue = undefined;
      });
      // Settled: now there's a winner to cheer.
      if (app.session === s) winnerCue();
    }
    // Who's up: a board's picker, a board game's turn (whosup.ts).
    else makeUp(upHost(s), o.winner, true);
  }

  function rolloff(ids: string[], sides: number, purpose: 'first' | 'tiebreak' = 'first'): void {
    startRollOff(app.live, session, ids, sides, purpose);
    const o = app.live.overlay;
    if (o?.kind !== 'rolloff') return;
    const nonce = o.nonce;
    const result = { nonce: o.nonce, winner: o.winner, ranking: o.ranking, purpose };
    const s = session;
    later(
      () => {
        // Only in this game, and only if that roll-off is still the one on screen (or was closed after finishing).
        if (app.session !== s) return;
        if (app.live.overlay?.kind !== 'rolloff' || app.live.overlay.nonce === nonce) rollOffResult(s, result);
      },
      overlayDoneAt(o) - Date.now() + 200,
    );
  }

  /** Reveal or hide the answer (R / the host button / clicking the slide). */
  function revealToggle(): void {
    // A question pop-up (from an RPG object, a space or a wheel slice) reveals its own answer, with no tool over it.
    const asked = !app.live.overlay ? askedUp(session) : null;
    if (asked) {
      if (asked.revealed) hideAskedAnswer(session, asked);
      else {
        asked.revealed = true;
        playCue(app.live, game, 'reveal');
      }
      return;
    }
    // A wheel or dice tile with nothing to ask has no answer: no "Answer is showing", reveal sound or "Clue over" on the
    // phones. (One an older save has revealed still hides.)
    if (session.phase === 'clue' && info && !session.revealed && toolOnlyClue(info.clue))
      return hint(`Nothing to reveal: this tile is just its ${info.clue.type === 'dice' ? 'dice' : 'wheel'}`);
    if (session.phase === 'clue' && info && !session.revealed && answerless(info.clue))
      return hint('Nothing to reveal: this tile is just its slides (▦ Done ▶ board when it’s over)');
    const wasFinalQuestion = session.phase === 'final' && session.finalStep === 'question';
    revealStep(session, game);
    if (answerShowing(session)) {
      // The countdown has done its job once the answer is up (no "Time's up" over it).
      stopTimer('reveal');
      if (app.live.timer?.expired) app.live.timer = null;
      // The Final's think music stops for the reveal's sound.
      playCue(app.live, game, 'reveal', wasFinalQuestion);
    }
  }

  /**
   * A clue with several question slides: the next one (N, the main button, a click on the slide) or the one before
   * (Shift+N, ◀ Slide). The buzzers stay as they are (the host opens them when they like). Returns whether it moved.
   */
  function slideStep(d: 1 | -1): boolean {
    // (A question pop-up up, nothing over it: its own question slides.)
    const ask = askedUp(session);
    if (ask && !app.live.overlay) return stepAsked(ask, d);
    return stepSlide(session, game, d);
  }

  // Host clicks on the stage. A short guard stops one double-click from both revealing and leaving the clue, from
  // opening a tile and revealing its answer, or from going back to the board (or ending the intro) and opening the tile
  // under the pointer.
  let lastStageAct = 0;
  let boardBackAt = 0;
  function stagePick(ref: ClueRef, byKey = false): void {
    const now = Date.now();
    // (Enter or Space on a tile is no double-click: it opens it, however soon after a click on the stage.)
    if (!byKey && now - boardBackAt < 450) return;
    lastStageAct = now;
    pick(ref);
  }
  /**
   * A click on the stage (the host's copy of it): what it does now is stageclick.ts's to say, from the moment: the blue
   * button's step through the check, the stage's own job at once (a wheel spins, landed dice move the piece, a partner
   * clue's clock starts), or words for the status line ("Last slide: click again…").
   */
  function stageAct(a: StageAction): void {
    const now = Date.now();
    if (now - lastStageAct < 450) return;
    lastStageAct = now;
    doClick(a, stageClick(clickNow(a)));
    if (session.phase === 'board' && !session.intro) boardBackAt = now;
  }

  /** A click that said "click again": the moment it's for (that click goes on), and when. */
  let clickAgain: { key: string; at: number } | null = null;
  const againKey = (on: StageAction): string => `${on}|${momentNow}|${partner?.stage ?? ''}`;

  /** What a click on the stage reads of the moment (names and counts only: see stageclick.ts). */
  function clickNow(on: StageAction): ClickNow {
    const st = mainNow;
    const p = partner;
    const t = app.live.timer;
    const o = app.live.overlay;
    const left = partnerNow?.copy.filter((k) => k.what && !k.copied) ?? [];
    return {
      on,
      phase: session.phase,
      step: st ? { id: st.id, label: st.verb.label, left: leftMain.length > 0 } : null,
      armed: !!clickAgain && clickAgain.key === againKey(on) && Date.now() - clickAgain.at >= CLICK_AGAIN_MS,
      revealed: answerShowing(session),
      partner:
        p && p.stage !== 'pick'
          ? {
              stage: p.stage,
              judged: partnerJudged,
              steal: partnerJudged && stealOpen() && !t?.expired ? stealHint() : null,
              soon: Date.now() - partners.partnerShownAt < KEY_GUARD_MS,
              send: unsentCards().length > 0,
              copyFor: [...new Set(left.flatMap((k) => k.to))].map((id) => playerName(session, id)),
              copyCards: left.length,
              clock: !t ? 'none' : t.expired ? 'out' : 'up',
              cards: !!info && cardSlides(info.clue).length > 0,
            }
          : null,
      ddWait: session.phase === 'clue' && session.dd?.stage === 'splash' ? (ddWaits(go)?.say ?? null) : null,
      wagerWait: session.phase === 'final' ? (finalWaits(go)?.say ?? null) : null,
      over: o
        ? {
            busy: Date.now() < overlayDoneAt(o),
            shop: o.kind === 'shop',
            popupHidden: false,
            wheel: o.kind === 'wheel' && !o.spin ? (wheelSpentUp(o, session, game) ? 'spent' : 'fresh') : null,
            diceFresh: o.kind === 'dice' && !o.roll,
            mover: session.phase === 'boardgame' && boardMover(o),
          }
        : askedUp(session)
          ? // A question pop-up with nothing over it: a click shows its answer, then is the blue button's (Next ▶).
            { busy: false, shop: false, popupHidden: !askedUp(session)!.revealed, wheel: null, diceFresh: false, mover: false }
          : null,
    };
  }

  /** What a click on the stage does (`byKey`: N with the controls hidden, as a click: its words go in a toast). */
  function doClick(on: StageAction, r: Click, byKey = false): void {
    if (r.do !== 'say' || !r.arm) clickAgain = null;
    if (r.do === 'go') return void goOn('stage', mainNow);
    if (r.do === 'act') return clickAct(r.act);
    if (r.do !== 'say') return;
    if (r.arm) clickAgain = { key: againKey(on), at: Date.now() };
    // (What it points at flashes once; a Daily Double's keys go to its Wager box, as N's do: the click doesn't take them.)
    if (r.flash === 'dd') {
      const w = ddWaits(go);
      flashTo('.play .panel [data-dd] input[type=number]', w?.at === 'names' ? '.play .panel [data-dd-names]' : undefined);
    } else if (r.flash === 'wagers') {
      // (The wagers: the keys stay in the box they're in. The reveals: they go to the spotlit one's wager, as N's do.)
      const w = finalWaits(go);
      if (w && session.finalStep === 'reveal') flashTo(w.at, w.row);
      else if (w) flashBox(w.row);
    } else if (r.flash === 'copy') flashBox('.play .panel [data-partner-foot] .end');
    if (byKey) hint(r.say);
    else clickSay(r.say);
  }

  /** The stage's own job, done by a click. */
  function clickAct(a: ClickAct): void {
    const o = app.live.overlay;
    switch (a) {
      case 'intro':
        return intro();
      case 'reveal':
        // (No blue button here: the next question slide, or the answer, as R does.)
        if (!slideStep(1)) revealToggle();
        return;
      case 'back':
        return back();
      case 'whowaswho':
        // (🎭 Who was who over the stage: a click takes it off, as 🙈 Hide does in 🎭 Deal…. Ctrl+Z puts it back.)
        return whoWasWhoOff();
      case 'clock':
        return clockByClick();
      case 'popreveal': {
        const asked = askedUp(session);
        // (Several question slides: the next one first, as on a clue.)
        if (asked && !o && !stepAsked(asked, 1)) {
          asked.revealed = true;
          playCue(app.live, game, 'reveal');
        }
        return;
      }
      case 'spin':
        return spinWheel(app.live, session, game);
      case 'roll':
        if (o?.kind === 'dice') rollDice(app.live, session, o.preset, false, true);
        return;
      case 'move':
        // A board game's own dice (or movement wheel), landed: the token moves, with Enter's checks (a fork, a zone, the
        // count typed over it). Esc still only puts them away.
        if (!boardEnter()) closeOverlay();
        return;
      case 'close':
        return closeOverlay();
    }
  }

  /**
   * A click on the stage during a partner clue's hand-out with nothing to send (or a clue with no cards, its clock not
   * started): the clock starts, as ⏱️ Start the countdown does, and the status line says so with ⏹ Stop the countdown a
   * few seconds, since a host who drives from the stage may not see it happen. That button takes the clock back while
   * nothing has happened since (it isn't a step of the game's Undo: Ctrl+Z doesn't, so it isn't called ↶ Undo).
   */
  function clockByClick(): void {
    const s = partner;
    if (!s) return;
    const was = app.live.timer ? ($state.snapshot(app.live.timer) as TimerState) : null;
    const stage = s.stage;
    if (stage === 'live') clockKey(false);
    else partnerClock();
    const at = app.live.timer?.startedAt;
    if (s.stage !== 'live' || !at) return;
    clickSay(
      CLICK.clockOn,
      () => {
        if (partner !== s || s.stage !== 'live' || partnerJudged || app.live.timer?.startedAt !== at) return;
        app.live.timer = was;
        s.stage = stage;
        partners.partnerClockAt = 0;
        partners.partnerLiveByT = false;
        announce('Countdown stopped: the cards are handed out again');
      },
      { label: '⏹ Stop the countdown', title: 'Stops it, as it was before the click: the cards are handed out again' },
    );
  }

  /**
   * The status line's note for a click on the stage: what to do ("Copy the card to Bob first…"), or what it did with a
   * button that takes it back (`undo`, named by `undoSay`). It goes after a few seconds, or once the moment changes. With the controls hidden there's no status line:
   * a click that did nothing opens the moment's menu at the pointer, the note at its top.
   */
  let clickNote = $state<{ text: string; undo?: () => void; undoSay?: { label: string; title: string }; key: string; n: number } | null>(null);
  let clickNotes = 0;
  const noteKey = (): string => `${momentNow}|${partner?.stage ?? ''}`;
  function clickSay(text: string, undo?: () => void, undoSay?: { label: string; title: string }): void {
    if (hideControls) {
      if (!undo) clickMenu(text);
      return;
    }
    const n = ++clickNotes;
    clickNote = { text, ...(undo ? { undo, ...(undoSay ? { undoSay } : {}) } : {}), key: noteKey(), n };
    announce(text);
    setTimeout(() => clickNote?.n === n && (clickNote = null), undo ? 6000 : toastMs(text));
  }
  $effect(() => {
    const k = noteKey();
    untrack(() => clickNote && clickNote.key !== k && (clickNote = null));
  });
  /** The controls hidden: the moment's menu where the stage was clicked, under what the click would have said. */
  function clickMenu(text: string): void {
    if (!stagePt) return hint(text);
    const m = momentMenu();
    showMenu(new MouseEvent('contextmenu', { clientX: stagePt.x, clientY: stagePt.y }), [
      { heading: text },
      ...stageMenuOf({ ...m, main: mainItem() }, [], standingItems(m), stageAddItems()),
    ]);
  }

  /**
   * Dice, a wheel or a roll-off still going on screen: D, W and O wait for it (its result is already in the log, and
   * a used slice already gone), with a word why.
   */
  function toolBusy(): boolean {
    // (Under the scores too: it's still going, and comes back with S.)
    const o = toolOverlay(app.live);
    if ((o?.kind !== 'dice' && o?.kind !== 'wheel' && o?.kind !== 'rolloff') || Date.now() >= overlayDoneAt(o)) return false;
    toast(`Still ${o.kind === 'wheel' ? 'spinning' : 'rolling'}: wait for it to land`);
    return true;
  }

  /**
   * A click on what's over the stage (or N with the controls hidden, as a click): spin or roll it if that hasn't happened
   * yet, a pop-up's answer, otherwise the blue button's step that puts it away (through the check: a score effect not
   * given, a wheel on "Spin again"); a board game's landed dice move the piece.
   */
  function overlayPrimary(byKey = false): void {
    doClick('overlay', stageClick(clickNow('overlay')), byKey);
  }

  /**
   * The score cards ▦ Done (partner.svelte.ts `back`) or Esc on a board game's own roll or movement wheel was held back
   * for: the next one goes ahead without them.
   */
  let cardsAsked = '';
  /**
   * A slice's or a face's ↔ Move pressed in a board-game round (the tool's box's `onaway`, MERGES-3-SPEC §B.5): it puts
   * the wheel or dice away, so a score card of the spin left is asked about first, the score card only (goon.ts
   * beforeToolGoes: the check with the tool's step, else the status line and a second press). In the check Esc is Not yet
   * and N again is "<label> without it" (`away`: the button's words, "Back 3 spaces"). `then` (keep its other buttons,
   * put the tool away, move) runs once the card is given, skipped or passed.
   */
  function toolAway(then: () => void, label: string): void {
    const run = () => {
      cardsAsked = '';
      then();
    };
    const d = beforeToolGoes({ ...go, now: Date.now() }, mainNow, cardsAsked);
    if (d.do === 'check' && mainNow) return goOn('away', { ...mainNow, run, away: label });
    if (d.do === 'hint') {
      cardsAsked = d.left;
      return hint('Score effect not given yet: Confirm or Skip it (press the move again to go without it)');
    }
    run();
  }

  /**
   * What's over the stage goes: Esc's, a tool box's ✕ and the menu's. With a score effect not given it asks in the check
   * as the blue button does (`goOn('esc')`: only that, and Esc again there is "… without it"); `asked`: the blue
   * button's step, which went through the check already.
   */
  function closeOverlay(asked = false): void {
    const o = app.live.overlay;
    // A question pop-up with nothing over it: it goes (what was under it is on air again). Ctrl+Z takes back the step
    // that asked it, not this.
    if (!o && askedUp(session)) return askAway();
    // The scores over a wheel, dice or a pop-up: closing them shows it again (its result and score card are still to come).
    if (o?.kind === 'scoreboard' && o.under) return void (app.live.overlay = o.under);
    // Still spinning or rolling: it lands first (on stream, then its score effect), as W, D and a click wait. (Not the
    // roll-off or the partner wheel: closed early, they apply their result below.)
    if (((o?.kind === 'wheel' && !o.partnerFor) || o?.kind === 'dice') && toolBusy()) return;
    // A score effect that landed on stream, neither confirmed nor skipped: Esc asks in the check, as the blue button
    // does. With the controls hidden in one window it holds (the pill pulses), so it's never lost unseen. (The status
    // line's words where no tool step can ask.)
    // (Strictly true: a click handler passes its event.)
    const left = asked === true ? '' : scoreCardsLeft(o, session).join();
    if (left && mainNow?.id === 'tool') return goOn('esc', mainNow);
    // A board game's own roll or movement wheel (no tool step to ask in the check): the first Esc says so, a second one
    // closes without it.
    if (left && left !== cardsAsked) {
      cardsAsked = left;
      return hint('Score effect not given yet: Confirm or Skip it (Esc again closes without it)');
    }
    cardsAsked = '';
    // The result was decided up front, so closing early (skipping the animation) still sets the picker.
    if (o?.kind === 'rolloff') rollOffResult(session, o);
    // (The partner wheel's too: its landing is the partner. The keys go to the blue button, Show question ▶, not to the
    // nearest button the wheel's controls leave, like ↩ Put back.)
    if (o?.kind === 'wheel') {
      partnerLanded(o);
      if (o.partnerFor && partner?.stage === 'pick') void tick().then(focusMain);
    }
    app.live.overlay = null;
    // Only the tile's own wheel or dice: closing the scores, or a roll or a wheel opened mid-clue (the same kind too),
    // leaves the clue and its countdown as they are.
    if (session.phase !== 'clue' || !info || o?.kind !== info.clue.type || app.live.toolTile !== info.clue.id) return;
    delete app.live.toolTile;
    // A wheel/dice tile shows its question once the tool is closed, and its countdown starts (not over its answer,
    // revealed meanwhile). One with nothing to ask is done: no empty slide, no countdown. Unless it never spun or rolled
    // (opened by mistake): that one stays on the board. (A "land once" wheel with every slice landed can't spin: closing
    // it uses the tile up, or nothing ever could.)
    if (toolOnlyClue(info.clue)) {
      const unused = (o.kind === 'wheel' && !o.spin && !wheelSpentUp(o, session, game)) || (o.kind === 'dice' && !o.roll);
      back(unused);
      if (unused) hint(`${o.kind === 'wheel' ? 'Never spun' : 'Never rolled'}: the tile stays on the board`);
    } else if (!session.revealed && !questionSlides(info.clue).every(blankSlide)) autoTimer();
  }

  // A Daily Double's wager fixed in the Amount box once its question is up (a typo on the splash): the wager is that now,
  // for the quick ✔/✘ and for Show wager too.
  $effect(() => {
    const a = amount;
    untrack(() => {
      const dd = session.dd;
      if (dd?.stage === 'question' && typeof a === 'number' && Number.isInteger(a) && a >= 0 && a !== dd.wager) {
        dd.wager = a;
        // The host's amount now: the player's phone says so, not what it sent.
        delete dd.draftFrom;
        delete dd.draftBy;
      }
    });
  });

  /** When the Daily Double's question went up (here only, not saved): an Enter right after it doesn't judge its player. */
  let ddShownAt = 0;
  /**
   * The Daily Double's Show question ▶ (the blue button, N, Enter in the Wager box): its question, for the wager typed.
   * Who picked it and the wager are typed, so nothing asks: with one missing (or over the max) the keys stay in the Wager
   * box, the names or the box flash, and the status line says what's missing. (Never a phone's wager in one window.)
   */
  function ddGo(): void {
    const dd = session.dd;
    if (dd?.stage !== 'splash') return;
    const wait = ddWaits(go);
    if (!wait && dd.playerId && typeof dd.draft === 'number') return ddShow(dd.playerId, dd.draft);
    flashTo('.play .panel [data-dd] input[type=number]', wait?.at === 'names' ? '.play .panel [data-dd-names]' : undefined);
    if (wait) waitSay(wait.say);
  }
  /**
   * What a Daily Double or the Final's wagers still wait on, by the blue button, N or Enter: in the status line, as a
   * stage click says it (the host's eyes are on the panel, not the window's foot). The controls hidden: a toast, since
   * clickSay would open the stage's menu where nothing was clicked.
   */
  function waitSay(text: string): void {
    if (hideControls) hint(text);
    else clickSay(text);
  }
  function ddShow(playerId: string, wager: number): void {
    ddShowQuestion(session, game, playerId, wager);
    ddShownAt = Date.now();
    selected = [playerId];
    setAmount(wager);
    autoTimer();
  }

  // ---------- 🤝 Partner clues (host/partner.svelte.ts; docs/PARTNER-CLUES-SPEC.md §6, §7) ----------

  const partners = createPartner({
    get game() {
      return game;
    },
    get session() {
      return session;
    },
    get info() {
      return info;
    },
    get phonesOn() {
      return phonesOn;
    },
    get pregameTeams() {
      return pregameTeams;
    },
    get sym() {
      return sym;
    },
    get mainNow() {
      return mainNow;
    },
    get timerSeconds() {
      return timerSeconds;
    },
    get selected() {
      return selected;
    },
    set selected(ids: string[]) {
      selected = ids;
    },
    get amount() {
      return amount;
    },
    set amount(n: number | null) {
      setAmount(n);
    },
    get ringOff() {
      return ringOff;
    },
    set ringOff(on: boolean) {
      ringOff = on;
    },
    get cardsAsked() {
      return cardsAsked;
    },
    set cardsAsked(text: string) {
      cardsAsked = text;
    },
    get quickKey() {
      return quickKey;
    },
    timerSteps,
    toolBusy,
    roomState,
    goOn,
    award,
    stopTimer,
    pop,
    clueTimer,
    clockKey,
    autoTimer,
    get buzzing() {
      return buzzing;
    },
    get buzzWhat() {
      return buzzWhat;
    },
    buzzSteps,
    get allPassed() {
      return allPassed;
    },
    setBuzz,
    passOn,
  });
  const partner = $derived(partners.partner);
  const phoneCards = $derived(partners.phoneCards);
  const partnerMarks = $derived(partners.partnerMarks);
  const partnerJudged = $derived(partners.partnerJudged);
  const keepQuestion = $derived(partners.keepQuestion);
  const {
    back,
    cancelClue,
    cardTakeBack,
    checkJudge,
    dealGone,
    describerWanted,
    dropPartnerWheel,
    memberSpin,
    partnerChoose,
    partnerClock,
    partnerCopy,
    partnerDescriber,
    partnerEnter,
    partnerHandOut,
    partnerJudge,
    partnerWrong,
    partnerLanded,
    partnerNumber,
    partnerPicker,
    partnerQuick,
    partnerShow,
    partnerSide,
    partnerSolo,
    partnerSpin,
    partnerTakeBack,
    partnerTimerStarted,
    partnerValue,
    partnerWheelUp,
    stealHint,
    stealOpen,
    toolGoing,
    unsentCards,
  } = partners;

  // ---------- The blue button and the check before going on (host/goon.ts, docs/SPEC.md §6.2) ----------

  /**
   * Whose 🤫 cards the check asks about: the open tile's (not a partner clue's), before its answer; the Final's, at its
   * wagers, before its question.
   */
  function cardHolder(): { holder: Clue | FinalRound; final: boolean } | null {
    // (A partner clue played as a normal one tonight: its cards are for partners, so none.)
    if (session.phase === 'clue' && info && !partner && info.clue.type !== 'partner') return { holder: info.clue, final: false };
    if (session.phase === 'final' && (session.finalStep ?? 'wagers') === 'wagers' && finalRound) return { holder: finalRound, final: true };
    return null;
  }
  /** Who a card of `h` goes to: who the host chose in its box, else its Goes to (the Final's: everyone playing it). */
  const cardTo = (h: NonNullable<ReturnType<typeof cardHolder>>, card: ClueCard) =>
    recipientsOf(session, h.holder.id, card, () => (h.final ? finalRecipients(session, card) : tileRecipients(session, card)));

  /** The open tile's (or the Final's) 🤫 cards not sent yet, to phones that get cards, with who each goes to (the check asks first). */
  function tileCardsLeft(): GoCtx['cards'] {
    const h = cardHolder();
    if (!h || !phoneCards) return [];
    const out = cardsOut(game, session);
    const full = roomCardsFull(game, session) ? cardsFullText(game, session) : undefined;
    return cardSlides(h.holder).flatMap((card, i) => {
      if (out.some((c) => 'clue' in c.content && c.content.clue === h.holder.id && c.content.card === card.id)) return [];
      const to = cardTo(h, card).map((t) => t.seat);
      return to.length ? [{ id: card.id, name: clueCardWords(card, i, true), to, ...(full ? { full } : {}) }] : [];
    });
  }

  /** 📤 Send it, in the check: an open tile's (or the Final's) card to who it's chosen for in its box (as its 📤 Send does). */
  function sendTileCard(cardId: string): void {
    const h = cardHolder();
    const cards = h ? cardSlides(h.holder) : [];
    const i = cards.findIndex((c) => c.id === cardId);
    if (!h || i < 0) return;
    const card = cards[i];
    const over = phoneCards && roomCardsFull(game, session);
    if (over) return toast(cardsFullText(game, session), 4000);
    const c = sendCard(
      game,
      session,
      { to: cardTo(h, card), content: { clue: h.holder.id, card: card.id }, until: h.final && !wagerTile(session, game) ? 'round' : 'tile' },
      Date.now(),
      over,
    );
    if (!c) return toast(`Choose who gets ${clueCardWords(card, i)} first`);
    announce(`${clueCardWords(card, i, true)} sent to ${sentToText(session, c.to, pregameTeams)}`);
  }

  /** ✘ The rest are wrong, in the check: each of these ✍ answers wrong, as each row's ✘ does, in one step. */
  function wrongRest(ids: string[]): void {
    if (!info) return;
    const amt = amount ?? info.value;
    const zero = amt === 0 && info.value === 0 && !toolOnlyClue(info.clue);
    if (!amt && !zero) return hint('Enter an amount first');
    const events = scoreInto(-1, ids, zero ? 0 : Math.abs(amt), newId(), !missCounts(-1, 'wrong', missesFreeNow(game, session)));
    if (!events.length) return;
    playCue(app.live, game, 'wrong');
    for (const p of groupPops(events, session.players, sym, game.theme?.value || '#ffcc00', 'wrong')) pop(p);
    for (const e of events)
      announce(
        `${playerName(session, e.playerId)} ${e.delta > 0 ? '+' : ''}${formatPoints(e.delta, sym)}, now ${formatPoints(score(session, e.playerId), sym)}`,
      );
    selected = [];
    answersJudged();
  }

  /**
   * The keys to what `sel` finds (a ✍ answer's row to judge, a wheel's score effect, the Daily Double's Wager box), and
   * its row (`flash`: another one, the Daily Double's names) flashed once. (The Daily Double's box doesn't scroll: it
   * keeps its top in view.)
   */
  function flashTo(sel: string, flash?: string): void {
    void tick().then(() => {
      const el = document.querySelector<HTMLElement>(sel);
      if (!el) return;
      el.focus({ preventScroll: !!el.closest('[data-dd]') });
      // (A score effect's Skip and Confirm come into view with who it's for: the keys on its first player.)
      el.closest('[data-score-card]')?.lastElementChild?.scrollIntoView({ block: 'nearest' });
      flashEl((flash ? document.querySelector<HTMLElement>(flash) : null) ?? el.closest<HTMLElement>('[data-answer-row], [data-score-card]') ?? el);
    });
  }
  /** What `sel` finds flashed once, the keys left where they are (the end screen's tie box). */
  const flashBox = (sel: string): void => void tick().then(() => flashEl(document.querySelector<HTMLElement>(sel)));
  /** One flash of its outline (none with Reduce motion: app.css). */
  function flashEl(el: HTMLElement | null): void {
    if (!el) return;
    el.classList.remove('goon-flash');
    void el.offsetWidth;
    el.classList.add('goon-flash');
  }

  /** What the blue button's step and the check's fixes do: this screen's own functions. */
  const goActs: GoActs = {
    intro: () => intro(),
    slide: () => void slideStep(1),
    nextRound: () => nextRound(1),
    reveal: () => revealToggle(),
    back: () => back(),
    award: (sign, ids, amt, keep, verdict) => {
      // (One of several picked: the others stay picked, for their own line.)
      const rest = keep ? selected.filter((id) => !ids.includes(id)) : null;
      award(sign, ids, amt, true, verdict);
      if (rest) selected = rest.filter((id) => session.players.some((p) => p.id === id));
    },
    openBuzzers: () => openBuzzers(),
    rollTie: () => rollTie(),
    pick: (id) => {
      selected = [id];
      saySelected();
    },
    clock: (more) => clockKey(more),
    judgeAll: () => (judgeAll(), answersJudged()),
    wrongRest,
    toRow: (id) => flashTo(answerRow(id)),
    sendCard: sendTileCard,
    partnerPicker,
    partnerSpin: () => partnerSpin(),
    partnerChoose,
    partnerSide,
    memberSpin: () => memberSpin(),
    describer: partnerDescriber,
    partnerSolo,
    putBack: () => cancelClue(),
    partnerShow: () => partnerShow(),
    closeWheel: () => closeOverlay(),
    // (T on the check's ⏱️ Start the countdown does what T does outside: the clue goes live, and its first Enter after only
    // says the clock is running.)
    partnerClock: () => (quickKey && !quickKey.shiftKey && quickKey.key.toLowerCase() === 't' ? clockKey(false) : partnerHandOut(!!quickKey)),
    copyCard: partnerCopy,
    partnerJudge: checkJudge,
    closeTool: () => closeOverlay(true),
    spin: () => wKey(),
    roll: () => dKey(),
    revealPopup: () => revealToggle(),
    scoreCard: (key) => void applyScoreCard(game, session, app.live, key, { tile: info && tileToolUp(app.live, info.clue) ? info.clue.id : undefined }),
    focusOn: (sel) => flashTo(sel),
    ddShow: () => ddGo(),
    finalShow: () => finalShowQuestion(),
    finalOn: () => {
      finalNextStep(session, game);
      finalStep();
    },
    finalNext: () => {
      if (!wagersWaiting()) finalRevealNext();
    },
    judge: (id, right) => judge(id, right),
    tbBack: () => tiebreakerDone(),
    tbWin: (id) => tiebreakWin(1, [id]),
    nextTurn: () => boardTurn(1),
    prevTurn: () => boardTurn(-1),
    boardRoll: () => moveRoll(),
    zoneRoll: () => void midgame.zoneRoll(),
    rollResult: () => midgame.rollResult(),
    boardMove: (steps, way) => boardMoveBy(steps, way),
    boardOwed: (next) => boardOwed(next),
    skipTurn: (said) => {
      boardTurn(1);
      if (said) toast(said, 4000);
    },
    rank: (id) => openRank({ id, label: coverLabelNow(slideNow, itemsNow, id) ?? '?' }),
  };

  /**
   * Screen readers hear the question as it goes on stream, and the answer once it's revealed: only what viewers see
   * (stagewords.ts), so it holds in one window too. Said after the status line's own words (“Memes $400 · Answer
   * hidden”, which wait 600 ms), in the same breath. Said again only for another slide, or after the cover. A text
   * box with an entrance delay is said when it comes in, not before viewers can see it.
   */
  let stageSaid = '';
  let stageSay: ReturnType<typeof setTimeout>[] = [];
  const stageHush = () => (stageSay.forEach(clearTimeout), (stageSay = []));
  $effect(() => {
    const w = stageWords(session, game, app.live);
    if (!w) {
      stageSaid = '';
      return void stageHush();
    }
    if (w.key === stageSaid) return;
    stageSaid = w.key;
    stageHush();
    if (w.words) stageSay.push(setTimeout(() => announce(w.words), 650));
    for (const l of w.later ?? []) stageSay.push(setTimeout(() => announce(l.words), Math.max(650, l.after)));
  });
  onDestroy(stageHush);

  /**
   * Goes up once a wheel, dice or a roll-off on stage lands (under the scores too): the blue button (greyed while it
   * turns) and the check follow.
   */
  let toolTick = $state(0);
  $effect(() => {
    const o = toolOverlay(app.live);
    if (o?.kind !== 'wheel' && o?.kind !== 'dice' && o?.kind !== 'rolloff') return;
    const wait = overlayDoneAt(o) - Date.now();
    if (wait <= 0) return;
    const t = setTimeout(() => toolTick++, wait + 20);
    return () => clearTimeout(t);
  });

  /** Goes up once a board game's token has stepped to where its move ends: the check's “Moving…” follows. */
  let hopTick = $state(0);
  /** The hop (by when it started) hopTick last went up for: once each, however often the effect runs again. */
  let hopDone = 0;
  $effect(() => {
    const h = boardNow(game, session).bs?.hop;
    if (!h) return;
    const at = h.at;
    const done = () => {
      if (hopDone === at) return;
      hopDone = at;
      hopTick = untrack(() => hopTick) + 1;
    };
    const wait = at + HOP_MS * (h.path.length - 1) - Date.now();
    // (Run again once it's over, its timer cleared before it went off: it goes up now. The blue button says Moving… till
    // then, and a press is held back.)
    if (wait <= 0) return done();
    const t = setTimeout(done, wait + 20);
    return () => clearTimeout(t);
  });

  /**
   * Goes up while a partner clue's check counts its seconds down, or its wheel turns, and while the Final's think clock
   * runs (its check, and the blue button's “first: …”, say the seconds left): the check and the blue button follow.
   */
  let partnerTick = $state(0);
  const partnerTicks = $derived.by(() => {
    const o = app.live.overlay;
    const t = app.live.timer;
    const turning = !!partner && o?.kind === 'wheel' && !!o.partnerFor && !!o.spin && o.partnerLanded !== o.spin.startedAt;
    const running = !!t && !t.expired && t.startedAt !== null;
    const thinking = session.phase === 'final' && session.finalStep === 'question';
    return turning || (running && ((!!check && !!partner) || thinking));
  });
  $effect(() => {
    if (!partnerTicks) return;
    const id = setInterval(() => partnerTick++, 500);
    return () => clearInterval(id);
  });

  /** One window, and the Amount is the open tile's value, hidden in play (worth.ts): the checks and the shares don't say it. */
  const worthMasked = $derived(amountHidden(game, session, dual, amount, amountOwn));
  // The Amount box emptied while the value showed, or under a question pop-up, and the value hidden now: the Amount is the
  // tile's again, as the box looks (empty, "?"). The host can't type back a value they can't see.
  $effect(() => {
    if (worthMasked && amount === null) untrack(() => setAmount(tileAmount()));
  });
  /**
   * The open 🤝 partner clue as the blue button and the check read it (goon.ts PartnerNow): its wheel, the cards still
   * to hand out (names and who they're for, never their words), the clock, the verdict, a steal. This screen's and
   * lib's, never the 🤝 box's (H hides the box).
   */
  const partnerNow = $derived.by((): PartnerNow | null => {
    // (Hidden, the shares' signs alone are said.)
    const worth = () => (worthMasked ? HIDDEN_WORTH : partnerValue());
    void partnerTick;
    const s = partner;
    if (!s || !info) return null;
    const o = app.live.overlay;
    const w = o?.kind === 'wheel' && o.partnerFor === s.clue ? o : null;
    const rules = partnerRules(info.clue);
    const cards = cardSlides(info.clue);
    const here = new Set(app.live.phones ?? []);
    const handing = s.stage === 'distribute' && !partnerJudged && !session.revealed;
    const unsent = handing ? unsentCards() : [];
    const go = (t: Session) => sendCards(t, t.partner!, unsent);
    const t = app.live.timer;
    const people = teamsOn(game.settings) && phoneCards && s.pickerId ? roomMembers(s.pickerId) : [];
    const steal = partnerSteal(session);
    return {
      wheel: w ? (w.spin && w.partnerLanded !== w.spin.startedAt && Date.now() < overlayDoneAt(w) ? 'turning' : 'landed') : null,
      teams: buzzerOn(game.settings) && teamsOn(game.settings),
      people,
      giverVerb: PARTNER_GAMES[rules.game].verb,
      cards: cards.length,
      send: unsent.map((c) => {
        const to = [...new Set(cardRecipients(session, s, c).map((x) => x.seat))];
        const phoned = to.filter((id) => here.has(id));
        return { name: clueCardWords(c, cards.indexOf(c), true), to: phoned.length ? phoned : to };
      }),
      copy: handing
        ? cards.flatMap((c, i) => {
            const to = cardRecipients(session, s, c);
            const off = phoneCards ? to.filter((x) => !here.has(x.seat)) : to;
            if (!to.length || !off.length) return [];
            const what = cardWords(c) || cardLinks(game, c).length ? ('words' as const) : canCopyPicture && hasPicture(game, c) ? ('picture' as const) : null;
            const seats = [...new Set(off.map((x) => x.seat))];
            return [{ id: c.id, name: clueCardWords(c, i, true), to: seats, phoneless: phoneCards, what, copied: wasCopied(s, c.id, seats) }];
          })
        : [],
      ...(unsent.length && roomCardsFull(game, session, go) ? { full: cardsFullText(game, session, go) } : {}),
      secs:
        t && !t.expired && t.startedAt === null
          ? Math.max(1, Math.ceil(timerRemaining(t)))
          : timerSeconds || clueTimer() || game.settings.defaultTimerSeconds || 30,
      clock: !t ? null : t.expired ? 'out' : { left: Math.max(0, Math.ceil(timerRemaining(t))), running: t.startedAt !== null },
      judged: partnerJudged,
      got: sharesText(partnerShares(worth(), rules, s, true, partnerMarks), (id) => playerName(session, id), sym, worthMasked),
      missed: sharesText(
        partnerShares(worth(), noLoss(rules, missesFreeNow(game, session)), s, false, partnerMarks),
        (id) => playerName(session, id),
        sym,
        worthMasked,
      ),
      stealOn: stealOn(rules, game.settings),
      stealers: steal && !steal.by && !session.revealed && !t?.expired ? stealersLeft(session.players, steal, partnerMarks) : [],
      pair: partnerPlayers(s).map((x) => x.id),
      // (✔ is for one of them: each for themselves, the others; a race, or only whoever answered scores on a clue that
      // buzzes, the guessers.)
      ...(rivalsOn(s) || raceOn(s) || (guessOn(s) && rules.answererOnly)
        ? (() => {
            const ids = rivalsOn(s) ? rivalIds(s) : guessersNow(s);
            return { rivals: true, rivalIds: ids.filter((id) => !partnerMarks[id]), rivalWon: ids.some((id) => partnerMarks[id]?.right) };
          })()
        : {}),
      // (Play's own values, not allPassed: that reads this back.)
      passed: !!partnerBuzz(session) && everyonePassed({ session, buzzing, buzz, selected, passed: passed.map((x) => x.seatId) }),
      // (The guessers buzz in on phones, the cards being handed out: the step says who the buzzers open for.)
      ...(buzzing && s.stage === 'distribute' && pbNow
        ? {
            buzzers: {
              who: nameList([...pbNow.can, ...pbNow.wrong].map((id) => playerName(session, id))),
              host: game.settings.buzzArm === 'host' || buzzOpensShut(info?.clue),
            },
          }
        : {}),
    };
  });

  /**
   * The Final's countdown at its question, as the check reads it: at the moment the stage's clock and the status line
   * show (clockNow), so its "(26 s left)" never says a second less than they do.
   */
  function finalTimeLeft(): FinalNow['clock'] {
    const t = app.live.timer;
    if (session.phase !== 'final' || session.finalStep !== 'question' || !t) return null;
    return t.expired ? 'out' : { left: Math.max(0, Math.ceil(timerRemaining(t, clockNow()))), running: t.startedAt !== null };
  }

  /** What the blue button and the check read now: this screen's state and lib's (never a box's: H hides the boxes). */
  const go = $derived.by((): GoCtx => {
    const ans = everyone && info && session.remote?.answers?.id === answerRoundId(session, info.clue.id) ? session.remote.answers : undefined;
    return {
      session,
      game,
      dual,
      live: app.live,
      // (Read again once a spin or a roll lands, or what's over the stage changes: the blue button wakes.)
      now: (void toolTick, void partnerTick, void hopTick, void app.live.overlay, Date.now()),
      selected,
      amount,
      marks: session.phase === 'clue' && info ? clueMarks(session, info.clue.id, partner?.at ?? markSince) : {},
      buzzing: buzzing && !phonesDown,
      buzz: app.live.buzz ?? null,
      tie,
      passed: passed.map((x) => x.seatId),
      everyone,
      answers: everyone ? { seats: ans?.seats ?? {}, locked: !!ans?.locked } : null,
      round: typedRound,
      phones: app.live.phones ?? [],
      judgeAll: judgeAllNow(),
      clockUp: !!app.live.timer && !app.live.timer.expired,
      cards: tileCardsLeft(),
      ddHidden: !dual && session.dd?.stage === 'question' && session.dd.draftFrom === 'phone' && !session.dd.shown,
      worthHidden: worthMasked,
      missFree: missesFreeNow(game, session),
      wagerLimitsOff,
      ddPhone: !!session.dd?.playerId && wagerPhones.includes(session.dd.playerId),
      partner: partnerNow,
      final: { teams: pregameTeams, wagerPhones, clock: finalTimeLeft() },
      board:
        session.phase === 'boardgame'
          ? {
              editing: boardEdit.on,
              steps: bgSteps,
              noNumber: bgNoNumber,
              question: bgQuestion?.turn === bgAmountKey ? bgQuestion : null,
              zoneRolled: ((bs) => !!bs && zoneRolled(session.currentRound, bs))(boardNow(game, session).bs),
            }
          : null,
      // (The controls hidden: a wager missing is said in a toast, naming whose, with no box under it.)
      controlsHidden: hideControls,
      unranked: unrankedCovers(game, session, slideNow, itemsNow),
      landScores: session.phase === 'boardgame' ? landScores() : undefined,
      act: goActs,
    };
  });
  /**
   * A board game's score cards waiting under the landing box (MERGES-3-SPEC §S.5): Next turn ▶ asks about them, with
   * their card's Confirm and Skip. One window: what ran them in its quiet words.
   */
  function landScores(): GoCtx['landScores'] {
    return scoresAt(session, 'land').map((o) => {
      const { deltas, ready } = scoreNow(session, o);
      return {
        key: o.key,
        from: !dual && o.quiet ? o.quiet : o.reason,
        action: o.action,
        targets: o.targets,
        deltas,
        ready,
        confirm: () => void confirmScore(game, session, o.key),
        skip: () => skipScore(o.key),
      };
    });
  }
  /**
   * Everyone passed (or missed) with the countdown up: nobody is playing the clue any more, so it stops (no "Time's up"
   * for nobody on stream). Its own step: Ctrl+Z puts it back with the time it had left. (Started again by hand meanwhile,
   * it runs.)
   */
  const allPassed = $derived(everyonePassed(go));
  /** An Undo or Redo is being followed: everyone passed again by it isn't a new step (that would empty the Redos). */
  let following = false;
  /**
   * The round of passes an Undo or Redo went back to, while the room hasn't yet sent who passed in it (they come a round
   * trip later, after `following` is over): everyone passed again once they come is the Undo's too, not a new step.
   */
  let followPass: string | null = null;
  /** After an Undo or Redo: wait for the room's passes of the round it left, if they aren't all in yet. */
  function followPasses(): void {
    following = true;
    followPass = null;
    void tick().then(() => {
      following = false;
      followPass = passNow && !allPassed && phones.roomPasses?.id !== passNow.id ? passNow.id : null;
    });
  }
  // The room's passes for that round have come: the next change is the host's own again.
  $effect(() => {
    const id = phones.roomPasses?.id;
    untrack(() => {
      if (followPass && id === followPass) void tick().then(() => (followPass = null));
    });
  });
  $effect(() => {
    if (!allPassed) return;
    untrack(() => {
      if (following || (followPass && passNow?.id === followPass)) return;
      const t = app.live.timer;
      if (!t || t.expired || timerRemaining(t) <= 0 || !info) return;
      const timer = $state.snapshot(t) as TimerState;
      const id = playStep(session, 'Countdown stopped: everyone passed', `clock:${info.clue.id}`);
      clockSteps.set(id, { clue: info.clue.id, timer, at: Date.now() });
      app.live.timer = null;
      announce('Everyone passed: the countdown stopped');
    });
  });
  /** The blue button's step now (null: no blue button now: see goon.ts). */
  const mainNow = $derived(mainStep(go));
  /** What going on by it would skip or lose now: its tooltip's "first: …", and the ring on the box's next action. */
  const leftMain = $derived(mainNow ? leftNow(go, mainNow) : []);

  /** The open check: Play's, so it holds with the controls hidden too. `moment`: what it's for (it goes with it). */
  type OpenCheck = Check & { opener: HTMLElement | null; moment: string; unhid?: boolean };
  let check = $state.raw<OpenCheck | null>(null);
  /** Goes up to flash the check (a stage click while it's open, a key with nothing to do there). */
  let checkFlash = $state(0);
  /** A press the guard held back: the words of what it will press, lit up a moment. */
  let checkLit = $state<string | null>(null);
  /** When Not yet closed it: an Esc right after does nothing (a bounced Esc never closes the clue). */
  let notYetAt = 0;
  /** When the host last pressed a key other than Esc, or clicked: an Esc after that is no bounce of Not yet. */
  let otherInputAt = 0;
  /** The key pressing one of its fixes, while it runs (a click: null): the keys' own guards apply to it (checkJudge). */
  let quickKey: KeyboardEvent | null = null;
  /**
   * Where the check was when it closed: a click there waits a moment when it went by itself (its moment went), and the
   * rest of the press that closed it (a double-click on one of its buttons) never lands on what was under it (`rest`).
   */
  let checkGone: { r: DOMRect; at: number; rest?: boolean } | null = null;
  /** A click (or the press under it) where the check just was, that it holds back. */
  function underGone(e: MouseEvent): boolean {
    const g = checkGone;
    if (!g || (g.rest ? !restOfPress(g.at, Date.now(), e.detail, DOUBLE_CLICK_MS) : Date.now() - g.at >= CHECK_GUARD_MS)) return false;
    return e.clientX >= g.r.left && e.clientX <= g.r.right && e.clientY >= g.r.top && e.clientY <= g.r.bottom;
  }
  /** The moment on screen, as the check knows it: it closes by itself when this changes (Ctrl+Z out of the clue…). */
  const momentNow = $derived.by(() => {
    // (A board game's turn: its own dice or movement wheel are part of it, as the check walks it; the turn changing isn't.)
    const { round: bg, bs } = boardNow(game, session);
    const o = app.live.overlay;
    const over = bg && isMover(bg, toolOverlay(app.live)) ? '' : (o?.nonce ?? (askedUp(session) ? `ask:${askedUp(session)!.id}` : ''));
    const turn = bs ? `${bs.turn}.${bs.turns ?? 0}` : '';
    return `${session.phase}|${session.currentRound}|${openClueKey ?? ''}|${session.revealed}|${session.slide ?? 0}|${session.intro?.stage ?? ''}|${session.dd?.stage ?? ''}|${over}|${session.finalStep ?? ''}|${session.final?.current ?? ''}|${!!session.tiebreakerRevealed}|${turn}`;
  });
  /** What the check's items say (to redraw it only when that changes: a number key moving its ⏎ too). */
  const itemsSaid = (items: LeftItem[]) =>
    JSON.stringify(items.map((i) => [i.id, i.done ?? '', i.text, i.quick.map((q) => [q.label, q.why ?? '', !!q.enter, !!q.ring])]));
  // What's left follows what happens meanwhile: an item done elsewhere keeps its line, ticked; new ones join at the end.
  $effect(() => {
    const ck = check;
    if (!ck) return;
    const now = asked(ck.openedBy, leftNow(go, ck.step));
    const c = go;
    untrack(() => {
      if (check !== ck) return;
      const items = mergeItems(ck.items, now, (id) => doneSay(c, id));
      if (itemsSaid(items) === itemsSaid(ck.items)) return;
      check = { ...ck, items, ...(!todo(items).length && todo(ck.items).length ? { nothingAt: Date.now() } : {}) };
    });
  });
  $effect(() => {
    const m = momentNow;
    untrack(() => {
      if (check && check.moment !== m) closeCheck('gone');
    });
  });

  /**
   * The blue button pressed (`source`: a click, Shift+click, N, Enter where it's Next, a stage click, the flow row's
   * Done as a skip): with nothing left its step, else the check. With the controls hidden in one window, what can be
   * done later goes on, the rest changes nothing on stream (the pill pulses: H shows the check); in two windows the
   * controls come back while it's open.
   */
  function goOn(source: GoSource, st: Step | null = mainNow): void {
    if (!st) return;
    if (check) return flashCheck();
    if (st.busy) return hint(st.busy);
    // A board game's race won: the first press says where to click (the way out stays a click); pressed again, it plays on.
    if (source === 'n' || source === 'enter' || source === 'main' || source === 'stage') {
      const race = raceFirstPress(game, session, raceSaid);
      if (race) {
        raceSaid = race.key;
        return hint(race.text);
      }
    }
    // (Read again now: a running clock's seconds left are this press's, not those of when it started.)
    partnerTick++;
    const items = asked(source, leftNow(go, st));
    const d = goOnDecision(source, st, items, hideControls, dual);
    if (d === 'run') return void st.run();
    // (The strip's question, if one asks, goes as its cancel: the strip and the check never show together.)
    partners.keepAsk = null;
    const a = document.activeElement;
    check = {
      step: st,
      items,
      openedBy: source,
      at: Date.now(),
      held: d === 'hold',
      opener: a instanceof HTMLElement && a !== document.body ? a : null,
      moment: momentNow,
    };
    if (d === 'hold') return holdNote();
    if (hideControls) {
      hideAgain = false;
      hideControls = false;
      check = { ...check, unhid: true };
    }
    if (source === 'stage') {
      if (dual) noteAtPointer(items);
      else flashCheck();
    }
  }

  /**
   * ▦ Done ▶ board as a skip, while the blue button is still 👁 Reveal answer or a slide (the clue's row, the stage's
   * menu), or the tiebreaker's ↩ Back to results there: it asks as the blue one would.
   */
  function doneSkip(source: GoSource): void {
    const d = doneStep(go);
    if (d) goOn(source, d);
    else back();
  }

  /** The check closes: Not yet, a fix that closes it, its step taken, or its moment gone. */
  function closeCheck(how: 'notyet' | 'quick' | 'step' | 'gone'): void {
    const ck = check;
    if (!ck) return;
    const r = document.querySelector('.play .panel [data-goon]')?.getBoundingClientRect();
    checkGone = r ? { r, at: Date.now(), ...(how === 'gone' ? {} : { rest: true }) } : null;
    if (how === 'notyet') notYetAt = Date.now();
    check = null;
    checkLit = null;
    // (Two windows: the controls it brought back hide again.)
    if (ck.unhid) hideControls = true;
    if (how === 'gone' || ck.unhid) return;
    // The keys go back where they were (the blue button, a box, the tile); Not yet on an answer to judge: to its row.
    const to = how === 'notyet' ? todo(ck.items)[0]?.focus : undefined;
    void tick().then(() => {
      if (to) return flashTo(to);
      const a = document.activeElement;
      if (a && a !== document.body && a.isConnected) return;
      const o = ck.opener;
      if (o?.isConnected && !(o as HTMLButtonElement).disabled) focusQuiet(o);
      else focusMain();
    });
  }

  /** A fix pressed in the check (its button or its key). */
  function runQuick(q: Quick): void {
    const ck = check;
    const item = ck?.items.find((i) => i.quick.includes(q));
    if (!ck || !item || item.done) return;
    if (q.why) return flashCheck(q.why);
    // (It waited, saying why: a moment after the question, the cards aren't sent yet.)
    if (q.run() === false) return;
    if (q.then === 'close') {
      closeCheck('quick');
      if (q.after) hint(q.after);
      return;
    }
    if (q.then !== 'go') return checkKeysBack();
    // Then the step, once nothing's left: a fix that couldn't (it said why), or another item still to do, keeps it open.
    const now = mergeItems(ck.items, asked(ck.openedBy, leftNow(go, ck.step)), (id) => doneSay(go, id));
    if (todo(now).length) {
      check = { ...(check ?? ck), items: now };
      return checkKeysBack();
    }
    takeStep();
  }

  /**
   * One of the check's buttons ran and it stays open: the keys go back to the card itself, as when it opened, so Enter is
   * its main button's again. (Left where they were, the button pressed may go, or turn disabled: the focus rescue then
   * guessed the tick box, where Enter is the box's own, and nothing happened: a way picked at a fork, then Enter.)
   */
  function checkKeysBack(): void {
    tabbedTo = null;
    void tick().then(() => {
      if (check && !check.held) focusQuiet(document.querySelector<HTMLElement>('.play .panel [data-goon]'));
    });
  }

  /** The check's step: "… anyway", or with nothing left, the step itself. */
  function takeStep(): void {
    const ck = check;
    if (!ck) return;
    closeCheck('step');
    ck.step.run();
  }

  /** "Don't ask about … again this game": that kind goes from the check, and won't ask again until a new game. */
  function quietKind(kind: QuietKind): void {
    session.goonQuiet = [...new Set([...(session.goonQuiet ?? []), kind])];
    if (check) check = { ...check, items: check.items.filter((i) => i.quiet !== kind) };
    announce(CHECK.ticked(kind));
  }

  /** The keys window's Ask again: the check asks about that kind again in this game. */
  function askAgain(kind: QuietKind): void {
    session.goonQuiet = (session.goonQuiet ?? []).filter((k) => k !== kind);
    announce(`The check asks about ${CHECK.quiet[kind]} again`);
  }

  /** The check flashes (none with Reduce motion), the status line saying why; held with the controls hidden, the pill pulses. */
  function flashCheck(say?: string): void {
    if (check?.held) return holdNote();
    checkFlash++;
    if (say) hint(say);
  }

  /**
   * A hint raised with the controls hidden in one window (its toast isn't drawn there: nobody would see "Round complete:
   * click … to go on"): the Show controls pill pulses a while instead, as for a held check.
   */
  let hintPulse = $state(false);
  let hintPulseTimer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    if (!app.airHints) return;
    untrack(() => {
      hintPulse = true;
      clearTimeout(hintPulseTimer);
      hintPulseTimer = setTimeout(() => (hintPulse = false), 3000);
    });
  });
  $effect(() => () => clearTimeout(hintPulseTimer));

  /** A press the guard held back: what it will press lights up, and the status line says it. */
  function lightUp(then: Inside, say: string): void {
    const ck = check;
    if (!ck) return;
    const lit = then.do === 'quick' ? then.quick.label : then.do === 'anyway' ? anywayLabel(ck) : ck.step.verb.label;
    checkLit = lit;
    hint(say);
    setTimeout(() => {
      if (checkLit === lit) checkLit = null;
    }, 800);
  }

  /** What Esc does outside the check, said when a second one bounces off Not yet. */
  function escWould(): string {
    const d = session.phase === 'clue' ? doneStep(go) : null;
    return d ? `${FLOW.done.label}${leftNow(go, d).length ? ' without points' : ''}` : 'it closes what’s up';
  }

  /**
   * A key while the check is open (inside it, 3.6): true when it's dealt with, false to go on as outside (1–9, the
   * cover, the media; or after closing it, ?, L, H, Ctrl+Z).
   */
  function checkKey(e: KeyboardEvent, t: HTMLElement | null): boolean {
    const ck = check!;
    // Held with the controls hidden in one window: H brings the panel back with the check open in it.
    if (ck.held && e.key.toLowerCase() === 'h' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      hideAgain = false;
      hideControls = false;
      check = { ...ck, held: false, at: Date.now() };
      return true;
    }
    // Enter or Space on one of its buttons reached with Tab presses that button.
    if ((e.key === ' ' || e.key === 'Enter') && !e.shiftKey && t && t === tabbedTo && t.closest('[data-goon] :is(button, input)')) return true;
    const k = { key: e.key, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, repeat: e.repeat, awards: selected.length > 0 && awardOpen(session) };
    const r = inside(k, ck, Date.now());
    if (r.do === 'pass') return false;
    if (r.do === 'native') return true;
    if (r.do === 'leave') {
      closeCheck('notyet');
      return false;
    }
    e.preventDefault();
    if (r.do === 'notyet') closeCheck('notyet');
    else if (r.do === 'flash') flashCheck(r.say);
    else if (r.do === 'swallow') lightUp(r.then, swallowSay(k, r.then, ck));
    else if (r.do === 'quick') {
      quickKey = e;
      try {
        runQuick(r.quick);
      } finally {
        quickKey = null;
      }
    } else if (r.do === 'anyway' || r.do === 'step') takeStep();
    return true;
  }

  /** Held with the controls hidden in one window: the pill pulses, with one note that never says what's left. */
  let heldNote = $state(false);
  let heldNoteTimer: ReturnType<typeof setTimeout> | undefined;
  function holdNote(): void {
    heldNote = true;
    clearTimeout(heldNoteTimer);
    heldNoteTimer = setTimeout(() => (heldNote = false), 3000);
  }

  /** Two windows: a click on the stage that opened the check shows a note there a moment, the first time for each kind. */
  let stageNote = $state<{ x: number; y: number; n: number } | null>(null);
  /** Where the last press on the stage was. */
  let stagePt: { x: number; y: number } | null = null;
  /** The kinds of item the note was shown for in this game. */
  const notedKinds = new Set<string>();
  $effect(() => {
    void app.session;
    notedKinds.clear();
  });
  function noteAtPointer(items: LeftItem[], always = false): void {
    if (!dual || !stagePt) return;
    const kinds = items.map((i) => i.id.split(':')[0]);
    if (!always && kinds.every((k) => notedKinds.has(k))) return;
    for (const k of kinds) notedKinds.add(k);
    const n = (stageNote?.n ?? 0) + 1;
    stageNote = { ...stagePt, n };
    setTimeout(() => {
      if (stageNote?.n === n) stageNote = null;
    }, 2000);
  }
  /** A click on the stage while the check is open answers nothing: it flashes the check (and in two windows says where). */
  function stageWhileCheck(e: MouseEvent): void {
    if (!check) return;
    e.preventDefault();
    e.stopPropagation();
    flashCheck(CHECK.answerFirst);
    noteAtPointer(check.items, true);
  }

  /** The blue button is a board game's turn (its steps or Next turn ▶), not a tool's or a pop-up's over it. */
  const turnStepNow = (): boolean => mainNow?.id === 'turn' || mainNow?.id === 'turnstep';
  /** A board game's last key press of the blue button: when, and what the button said then (boardPress). */
  let boardKeyAt: BoardPress | null = null;
  /** The race win the blue button's first press after it was said for (raceFirstPress): the panel's own, not saved. */
  let raceSaid: string | null = null;
  /** The blue button lit a moment: a key the guard held back (boardPress). */
  let mainLit = $state(false);
  let mainLitTimer: ReturnType<typeof setTimeout> | undefined;
  /**
   * N or Enter on a board game's turn: the blue button, whatever it says (HOST-UX-SPEC 3.2). A key held down never
   * presses it; a press within KEY_GUARD_MS of the one before, when that one changed what the button says (▶ Move Ann: 5
   * after 🎲 Roll ▶), lights it and says what it is now instead of pressing it: a key pressed twice by habit runs one step.
   * (Another key or a click between the two, the second is meant: the window's capture handlers forget the first.)
   */
  function boardPress(source: 'n' | 'enter', repeat: boolean): void {
    const st = mainNow;
    if (!st || repeat) return;
    if (boardKeyAsks(boardKeyAt, Date.now(), st, !!check)) {
      boardKeyAt = null;
      mainLit = true;
      clearTimeout(mainLitTimer);
      mainLitTimer = setTimeout(() => (mainLit = false), 800);
      return hint(`Now it’s: ${st.verb.label}. Press again`);
    }
    // (A greyed button's press runs no step: only a step that ran is "the step before", so N, N at once then N as it
    // lands still asks first.)
    if (!st.busy) boardKeyAt = { at: Date.now(), label: st.verb.label };
    goOn(source, st);
  }
  $effect(() => () => clearTimeout(mainLitTimer));

  /** What the host panel gets of all this. */
  const goPanel = $derived<GoPanel>({
    step: mainNow,
    check,
    first: leftMain[0]?.text ?? null,
    // (While the check is open, its strongest button has the ring: one at a time.)
    ring: check ? null : mainLit ? 'main' : ringNow(go, mainNow, leftMain),
    lit: checkLit,
    flash: checkFlash,
    main: (src) => goOn(src),
    flowDone: () => doneSkip('flow'),
    quick: runQuick,
    anyway: takeStep,
    takeStep,
    notYet: () => closeCheck('notyet'),
    quiet: quietKind,
    away: () => closeCheck('notyet'),
    flashIt: () => flashCheck(),
  });

  /** Which clue is open now (null: none; a 💰 wager tile by its id), so an Undo or Redo can tell whether it opened or closed one. */
  const openNow = () => (session.phase === 'clue' ? clueKey(session.currentClue) : (wagerTile(session, game)?.clue.id ?? null));
  /**
   * A step that closed a clue (▦ Done ▶ board) or opened one again (↶ Reopen), undone or redone, that opened or closed it
   * (not one that only put its tile back, with another clue open): the panel follows, as
   * the clue opening or ▦ Done would. Opened again, whoever was answering (or playing the Daily Double) still is, and
   * the Amount is the clue's (the buzzers come back by themselves, from the clue's saved state).
   */
  function clueFollow(a: ActionEvent): void {
    const id = (a.closed ?? a.opened)?.clueId ?? (a.closedWager ?? a.openedWager)?.clue;
    if (!id) return;
    setAmount(null);
    selected = [];
    app.live.timer = null;
    delete app.live.toolTile;
    dropPartnerWheel();
    // (A 💰 wager tile back at its reveals: Enter waits a moment before it judges anyone.)
    if (session.phase === 'final') return void (finalShownAt = Date.now());
    // Closed again: the keys go on from its tile, as after ▦ Done ▶ board.
    if (session.phase !== 'clue') return tileFocus(id);
    const dd = session.dd;
    const b = session.remote?.buzz;
    if (dd?.stage === 'question' && dd.playerId) selected = [dd.playerId];
    else if ((!session.partner || partnerBuzz(session)) && b?.clue === buzzKey(session) && b.phase === 'answering' && b.answering) selected = [b.answering];
    setAmount(tileAmount());
  }

  /** The keys go on from tile `id` of the board that is back (the arrow keys move from it), not from the top of the page. */
  function tileFocus(id: string): void {
    void tick().then(() => {
      ringOff = true;
      document.querySelector<HTMLElement>(`.play .stage-box .tile[data-clue="${id}"]`)?.focus({ preventScroll: true });
    });
  }

  /** Who keeps points from a tile ("Jordan keeps +$200, Sam keeps −$200"): its score changes still counted, by player. */
  function keepsText(clueId: string): string {
    const by = new Map<string, number>();
    for (const e of session.scoreLog)
      if (!e.undone && tilePoints(e, clueId) && session.players.some((p) => p.id === e.playerId)) by.set(e.playerId, (by.get(e.playerId) ?? 0) + e.delta);
    return [...by].map(([id, d]) => `${playerName(session, id)} keeps ${d < 0 ? '' : '+'}${formatPoints(d, sym)}`).join(', ');
  }

  /**
   * ↶ Reopen or ↩ Put back on the board, a used tile. The status line's quick ↶ Reopen <tile> (`last`) opens the clue
   * closed last again just as it was, while no other tile opened since, as a step (Ctrl+Z closes it again): its marks
   * stay its own, so judging it again switches them, never stacks points. Otherwise (↩ Put back on the board… ▾, the
   * tile's menu, the 📜 Log) the tile goes back on the board to be
   * played afresh: with points still given for it, the panel's strip says who keeps them and offers ↶ Take them back
   * (no toast besides: it said the same).
   */
  function reopenTile(clueId: string, last = false): void {
    if (!session.used[clueId]) return toggleTile(clueId);
    const keeps = keepsText(clueId);
    if (last && (reopenWagerTile(session, game, clueId) || (closedClue(session, clueId) && reopenClue(session, game, clueId)))) {
      clueFollow(session.actionLog!.at(-1)!);
      return toast(`${tileHere(clueId)} is open again, as it was${keeps ? `: ${keeps}` : ''}`);
    }
    toggleTile(clueId, !!keeps);
    if (keeps) takeBackAsk = clueId;
  }
  /** Tile `clueId` as the panel names it now (clueNameHere): read it after the act it says, as points show a hidden value. */
  function tileHere(clueId: string): string {
    const ref = findClueRef(game, clueId);
    return ref ? clueNameHere(game, session, ref, dual) : 'That tile';
  }
  /** A tile put back on the board with points still given for it: the panel's strip offers to take them back. */
  let takeBackAsk = $state<string | null>(null);
  const takeBackQuestion = $derived.by<HostAsk | null>(() => {
    const id = takeBackAsk;
    if (!id || session.phase !== 'board' || session.used[id]) return null;
    const keeps = keepsText(id);
    if (!keeps) return null;
    return {
      text: `${tileHere(id)} is back on the board: ${keeps}.`,
      ok: '↶ Take them back',
      cancel: 'Keep them',
      onok: () => {
        takeBackAsk = null;
        // (One at a time, newest first: a switched verdict taken back brings back the mark it took, taken back next.)
        const counted = () => [...session.scoreLog].reverse().find((e) => !e.undone && tilePoints(e, id) && session.players.some((p) => p.id === e.playerId));
        for (let e = counted(), n = 0; e && n < 1000; e = counted(), n++) toggleEvent(session, e.id);
        toast(`Took back the points for ${findClueRef(game, id) ? tileHere(id) : 'that tile'} (📜 Log: ↩ Count again gives them back)`);
      },
      oncancel: () => (takeBackAsk = null),
    };
  });
  // (Gone once the board moves on: a tile opens, the round changes.)
  $effect(() => {
    if (session.phase !== 'board') untrack(() => (takeBackAsk = null));
  });

  /**
   * Esc on an open clue. Nothing scored on it, no 💠 prize handed out on this visit and its answer not shown: ↩ Put back (keep tile), so a reflex Esc never uses
   * a tile up. Otherwise ▦ Done ▶ board at once, and the toast says how to get it back.
   */
  function escClue(): void {
    const id = info?.clue.id;
    const ref = session.currentClue;
    // (Before a Daily Double's or partner clue's question shows, closing it leaves the tile on the board anyway.)
    if (ownPlayers(session)?.setup) return back();
    if (!id || !ref || (!session.revealed && !clueScored(session, id) && !prizeGivenHere(session, id))) return cancelClue();
    back();
    if (session.phase === 'board' && session.used[id]) toast((usedUpSaid = `${tileHere(id)} used up · Ctrl+Z or ↶ Reopen opens it again`));
  }

  /** escClue's toast, said last: it goes once the board does (another tile opens, the round moves on). */
  let usedUpSaid = '';
  $effect(() => {
    if (session.phase !== 'board' || session.currentClue)
      untrack(() => {
        if (usedUpSaid && app.toast === usedUpSaid) clearToast();
        usedUpSaid = '';
      });
  });

  /**
   * Put a used tile back on the board, or mark one as played (an undoable step, as closing a clue is). `quiet`: no toast
   * (the strip says it).
   */
  function toggleTile(clueId: string, quiet = false): void {
    const ref = findClueRef(game, clueId);
    const say = (name: string) => (session.used[clueId] ? `${name} back on the board` : `${name} marked as played`);
    const [text, hidden] = ref ? clueSaid(game, ref, say) : [say('That tile')];
    logged(session, text, () => toggleUsed(session, clueId), undefined, hidden);
    const name = tileHere(clueId);
    if (!quiet) toast(session.used[clueId] ? `${name} marked as played` : `${name} is back on the board`);
  }

  /**
   * Right-click on a tile of the host's board: open it or skip it, or put a used one back (it says who scored it). Its own
   * lines come first, then the moment's menu (↶ Undo · ↷ Redo, ⬛ Be right back, and a picture or text put where it was
   * clicked: the board fills the stage).
   */
  function tileMenu(e: MouseEvent, ref: ClueRef): void {
    const clue = getClue(game, ref)?.clue;
    if (!clue) return;
    // A board picture over (or under) the tile: its group first.
    const pic = momentKey ? placedUnder(e) : undefined;
    const lead: MenuEntry[] = pic ? [...placedEntries(pic), { sep: true }] : [];
    const at = boardPoint(e);
    const value = valueTurn(game, session, ref);
    if (!session.used[clue.id])
      return momentMenuAt(e, at, [
        ...lead,
        { heading: tileHere(clue.id) },
        { label: VERBS.tileOpen.label, keys: 'Enter', onclick: () => pick(ref) },
        { label: VERBS.tileSkip.label, onclick: () => toggleTile(clue.id) },
        ...('shown' in value
          ? [{ label: (value.shown ? VERBS.valueHide : VERBS.valueShow).label, keys: 'V', onclick: () => showValue(game, session, ref, !value.shown) }]
          : []),
      ]);
    const scored = session.scoreLog.filter((x) => !x.undone && tilePoints(x, clue.id));
    const prizes = prizesSaid(game, session, clue.id, panelViewer(!dual));
    momentMenuAt(e, at, [
      ...lead,
      { heading: tileHere(clue.id) },
      {
        heading: scored.length
          ? scored.map((x) => `${playerName(session, x.playerId)} ${x.delta < 0 ? '' : '+'}${formatPoints(x.delta, sym)}`).join(', ')
          : 'No points given',
      },
      ...(prizes ? [{ heading: prizes }] : []),
      { label: VERBS.tileReopen.label, onclick: () => reopenTile(clue.id) },
    ]);
  }

  /**
   * V: 👁 Show value, or 🙈 Hide value again, of the tile that's open, or on the board of the one the keys are on; with
   * nothing to show there it says why.
   */
  function valueKey(): void {
    const on = document.activeElement;
    const ref =
      session.phase === 'board'
        ? on instanceof HTMLElement && on.matches('.play .stage-box .tile[data-clue]')
          ? findClueRef(game, on.dataset.clue!)
          : null
        : session.phase === 'clue'
          ? session.currentClue
          : wagerTile(session, game)?.ref;
    if (session.phase === 'board' && !session.intro && !ref) return hint('V shows a tile’s hidden value: move to the tile with the arrows first');
    if (!ref) return;
    const turn = valueTurn(game, session, ref);
    if ('why' in turn) return hint(turn.why);
    showValue(game, session, ref, !turn.shown);
  }

  /** Where a pointer is on the host's stage, in stage pixels (from anywhere on it: a tile, the board). */
  function boardPoint(e: MouseEvent): StagePoint | undefined {
    const box = document.querySelector('.play [data-stage-box] .stage')?.getBoundingClientRect();
    if (!box || !box.width) return undefined;
    return toStage(box, e);
  }

  function nextRound(delta: number): void {
    whoWasWhoOff();
    goToRound(session, game, session.currentRound + delta);
    app.live.timer = null;
    selected = [];
    setAmount(null);
    if (session.intro?.stage === 'title') introCue();
    winnerCue();
    boardFocus();
  }

  /**
   * Another round is up: the button pressed for it is gone (the round buttons are new for each round), so the keys go on
   * from the new board's tile, not from the top of the page (nor the panel's first button, the timer's Start); with no
   * tile to pick, from the panel's main button (a title card, a board game, a Final), else the round's own first one (an
   * Adventure's, not a tool card's). The end screen with no tie: its box, so Tab goes on from there.
   */
  /** True while boardFocus puts the keys on a button it picked (not a tile): a guess, like the rescue's (see onfocusin). */
  let placing = false;
  function boardFocus(): void {
    void tick().then(() => {
      const at = document.activeElement;
      if (at && at !== document.body && at.isConnected && !(at as HTMLButtonElement).disabled) return;
      const tile = document.querySelector<HTMLElement>('.play .stage-box .tile[tabindex="0"]:not(:disabled)');
      // (The end screen with no tie: the end box itself, with no ring, not its first button, ◀ Back to final reveals.)
      const end =
        session.phase === 'end' && !document.querySelector('.play .panel [data-tie]') ? document.querySelector<HTMLElement>('.play .panel .end') : null;
      const to =
        tile ??
        document.querySelector<HTMLElement>('.play .panel [data-next]:not(:disabled)') ??
        end ??
        document.querySelector<HTMLElement>('.play .panel .mode-host:not(.tools) button:not(:disabled)');
      placing = !tile;
      if (tile) ringOff = true;
      to?.focus({ preventScroll: true });
      placing = false;
    });
  }

  // The board becomes pickable (the game starts on it, its intro ends): the keys go on from its first open tile (arrows
  // + Enter), unless the focus is somewhere already. The end screen (no blue button): from its first button, a tie box's
  // ❓ Tiebreaker clue.
  $effect(() => {
    if (app.pregame || (session.phase !== 'board' && session.phase !== 'end') || session.intro) return;
    untrack(boardFocus);
  });

  /**
   * The Final's wagers with some still to type, not whole or over the max (or, in the reveals, the spotlit player's
   * missing): typed values, so no check opens (goon.ts finalWaits). The keys go to the first box to fill, its row
   * flashes, and the status line says what to do (the box's first line, under it, says whose; the controls hidden, the
   * toast says whose too: "Waiting on Bob's phone & Cat…"). True: it waits.
   */
  function wagersWaiting(): boolean {
    const w = finalWaits(go);
    if (!w) return false;
    flashTo(w.at, w.row);
    waitSay(w.say);
    return true;
  }

  /** Show question ▶ from the Final's wagers (one missing: the keys go to its box). Ctrl+Z goes back to the wagers. */
  function finalShowQuestion(): void {
    if (wagersWaiting()) return;
    // (The wager being typed is a step of its own first: its box's blur takes it.)
    const a = document.activeElement;
    if (a instanceof HTMLInputElement && a.matches('[data-wager]')) a.blur();
    finalNextStep(session, game);
    finalStep();
  }

  /**
   * Final round started by mistake (or a tile was skipped): back to the round before it, wagers kept. From a 💰 wager
   * tile: back to its board, the tile still to play.
   */
  function backFromFinal(): void {
    whoWasWhoOff();
    const tile = wagerTile(session, game);
    if (tile) {
      if (leaveWagerTile(session, game)) wagerTileOff(tile.clue.id);
      return;
    }
    goToRound(session, game, Math.max(0, session.currentRound - 1));
    app.live.timer = null;
    app.live.sound = null;
    boardFocus();
  }

  /** 💰 Wager tile `id` has gone off the stage: its clock and sound go with it, and the keys go on from it on the board. */
  function wagerTileOff(id: string): void {
    app.live.timer = null;
    app.live.sound = null;
    tileFocus(id);
  }

  /** From the end screen: back to the final reveals to fix a judgment, or to the board if there was no Final. */
  function backFromEnd(): void {
    whoWasWhoOff();
    app.live.sound = null;
    app.live.overlay = null;
    backToLastRound(session, game);
  }

  /**
   * The tiebreaker clue: the winner's 🏆 (or their number, then Enter) settles the tie. Its Amount starts at 0 (settling
   * the tie adds no points; ± Points… lets the host type some).
   */
  function tiebreaker(): void {
    whoWasWhoOff();
    startTiebreaker(session);
    selected = [];
    setAmount(0);
    app.live.timer = null;
    // (⚖ Rules' "Start the countdown when a question shows": its own seconds, else the game's.)
    autoTimer();
  }

  /** ↩ Back to results from the tiebreaker clue: the fanfare if it settled the tie. */
  function tiebreakerDone(): void {
    session.phase = 'end';
    app.live.timer = null;
    // (The tiebreaker's 🤫 cards come off the phones.)
    dropOverCards(game, session);
    winnerCue();
  }

  /** Same players (names, colors and pictures) at 0 and a fresh board, via the pre-game screen. */
  /** The board's ★ picker chip (the status line): ★ a player, ★ Next seat picks, 🏁 Roll-off: who picks, the rule. */
  function pickerChipMenu(e: MouseEvent): void {
    dropMenu(
      e,
      pickerMenu(game, session, {
        make: (id) => setPicker(session, id),
        next: nextPickerNow,
        clear: () => setPicker(session, undefined),
        roll:
          session.phase === 'board'
            ? () =>
                !toolBusy() &&
                rolloff(
                  session.players.map((p) => p.id),
                  game.settings.rollOffDie || 20,
                )
            : undefined,
      }),
    );
  }

  /**
   * ★ Next seat picks (Shift+P, the ★ picker chip's menu, the picker's right-click menu): the seat after the
   * picker picks, as a step. Not on a tile of a round played in seat order: its close passes the pick on from whoever
   * picked it.
   */
  function nextPickerNow(): void {
    if (session.phase === 'clue' && pickerPolicy(game, session.currentRound) === 'seat') return hint('In seat order, the pick passes on as the tile closes');
    nextPicker(session);
    const p = session.players.find((x) => x.id === session.currentPickerId);
    if (p) announce(`${p.name} picks next`);
  }

  /** Who's up's verbs (P then N, Shift+P, O, a roll-off's winner) on this screen: the picker's and the turn's steps. */
  function upHost(s: typeof session = session): UpHost {
    return {
      game,
      session: s,
      setPicker: (id, how) => setPicker(s, id, how),
      setTurn: (id) => setTurn(game, s, id),
      nextPicker: nextPickerNow,
      nextTurn: () => mainNow && goOn('n', mainNow),
      mainId: mainNow?.id,
      mainLabel: mainNow?.verb.label,
      editing: boardEdit.on,
      rolloff: (ids) => rolloff(ids, game.settings.rollOffDie || 20),
      hint,
      announce,
    };
  }

  function rematch(): void {
    // Until the rematch starts, the finished game stays viewable from the editor ("View results").
    app.resumable = { game: $state.snapshot(game), session: $state.snapshot(session), savedAt: Date.now() };
    // From the game as it's saved, not the copy just played: what was changed live (✎ Edit board, improvised screens,
    // items left lying) was for that game only, unless kept (💾 Keep for next time).
    if (app.game.id === game.id) {
      const buzzer = game.settings.buzzer;
      app.playGame = clone(app.game);
      app.playGame.settings.buzzer = buzzer;
    }
    const s = newSession(app.playGame!);
    // (With their pictures: a picture is only taken off with its −🖼️.)
    s.players = session.players.map(({ id, name, color, avatar }) => ({ id, name, color, startScore: 0, ...(avatar ? { avatar } : {}) }));
    // The same buzzer room: the phones stay joined (not the last game's answers, wagers taken or buzzers mid-clue: the
    // rematch's clues have the same ids).
    if (session.remote) {
      const { answers: _a, wagerGot: _w, buzz: _b, ...room } = $state.snapshot(session.remote);
      s.remote = room;
    } else s.remote = session.remote;
    selected = [];
    setAmount(null);
    // (Viewers' card says "Rematch! Starting soon…".)
    app.live = { ...newLive(), rematch: true };
    app.session = s;
    app.pregame = true;
  }

  /**
   * The intro's next step. The last category's reveal ends it, and the status line goes straight to "Pick a tile", so
   * screen readers hear that one's name here (the others are named in the status line as they come up).
   */
  function intro(): void {
    const i = session.intro;
    const r = game.rounds[session.currentRound];
    const last = i?.stage === 'categories' && r?.mode === 'board' ? r.categories[i.revealed] : undefined;
    introNext(session, game);
    if (last && !session.intro) announce(`${categoryLabel(last)} revealed`);
  }

  // Auto-advance through category reveals when set to 'auto'. (Not under the cover: it goes on, from where it was, after.)
  $effect(() => {
    const i = session.intro;
    if (!i || app.pregame || app.live.cover) return;
    const mode = game.settings.roundIntro.categoryReveal;
    const delay = i.stage === 'title' ? 0 : i.stage === 'fill' ? 1900 : mode === 'auto' ? 1300 : 0;
    if (!delay || (i.stage === 'categories' && mode !== 'auto')) return;
    void i.revealed;
    const t = setTimeout(intro, delay);
    return () => clearTimeout(t);
  });

  /** The Final's question is up: its countdown and the think music. (A 💰 wager tile with no countdown has neither.) */
  function thinkClock(): void {
    const t = finalClock(session, game);
    if (!t) return;
    startTimer(app.live, t);
    // (The think music stops the Final's intro, if it's still going.)
    longCue('finalThink');
  }

  function finalStep(): void {
    // (The Final went on, to its question, its answer, the reveals or past it: not under Who was who.)
    whoWasWhoOff();
    app.live.timer = null;
    // A 💰 wager tile closed: its board is back, the keys on its tile (the status line then offers ↶ Reopen, as for any).
    const shut = session.phase === 'board' ? lastAction(session)?.closedWager?.clue : undefined;
    if (shut && findClueRef(game, shut)?.round === session.currentRound) {
      selected = [];
      setAmount(null);
      return tileFocus(shut);
    }
    if (session.phase === 'final' && session.finalStep === 'question') thinkClock();
    if (session.phase === 'final' && session.finalStep === 'answer') stopCues();
    // The reveals start on the first player: Enter waits a moment before it judges them (N, then Enter at once, only
    // says so).
    if (session.phase === 'final' && session.finalStep === 'reveal') finalShownAt = Date.now();
    winnerCue();
    // The Final went on to the next round (another Final too): its title card's sound.
    if (session.intro?.stage === 'title') introCue();
  }

  /**
   * The reveals' blue button (and N): show their typed answer (if they sent one from their phone) or else their wager,
   * then (once they're judged, C or X: the wager goes up with it) the next player still to judge; finishing takes a
   * second N once all are judged. (The spotlit one's verdict due, the blue button asks for it first, in the check.)
   */
  function finalRevealNext(): void {
    // Their answer or wager is up: they're judged before anyone else is spotlit (N never skips past them).
    if (finalRevealNow(session).at === 'judge') return void goOn('n');
    const r = finalAdvance(session);
    if (r === 'answer' || r === 'shown' || r === 'next') finalShownAt = Date.now();
    // (Screen readers hear who is spotlit and their wager: they're on the stage and in the rows, not the status line.
    // Never the words of an answer.)
    const now = session.final?.current;
    const wager = now ? session.final?.wagers[now] : undefined;
    if (r === 'answer' && now) announce(`${playerName(session, now)}’s answer is on screen`);
    else if (r === 'shown' && now)
      announce(typeof wager === 'number' ? `${playerName(session, now)} wagered ${formatPoints(wager, sym)}` : `${playerName(session, now)}: no wager yet`);
    else if (r === 'next' && now) announce(`Spotlight: ${playerName(session, now)}`);
    if (r === 'done') {
      // The final controls show "press N again to finish" while armed.
      if (finishArmed) {
        finalNextStep(session, game);
        finalStep();
      } else {
        finishArmed = true;
        const after = game.rounds[session.currentRound + 1];
        if (wagerTile(session, game)) announce('Everyone is judged: press N again to go back to the board');
        else announce(`Everyone is judged: press N again ${after ? `to go on to ${roundName(after, session.currentRound + 1)}` : 'for the 🏆 Results'}`);
      }
    } else if (r === 'waiting' && session.final?.current) hint(`Mark ${playerName(session, session.final.current)} right (C) or wrong (X) first`);
  }

  /** Judge a player in the final reveal (their wager goes up with it). */
  function judge(id: string, right: boolean): void {
    // No wager typed for them: it's asked for (never taken as 0).
    // (🎁 What a 💰 wager tile's reward couldn't give, said as on any tile.)
    const notes: string[] = [];
    if (!finalJudge(session, game, id, right, notes)) return toast(`Enter ${playerName(session, id)}’s wager first (in their row)`, 4000);
    if (notes.length) toast(notes.join(' · '), 3000);
    finalShow(session, id);
    // Their typed answer goes up with it too (judged before N showed it, it would never reach the stream).
    if (typedAnswer(session.final, id) && !session.final?.answerShown?.[id]) finalShowAnswer(session, id);
    playCue(app.live, game, right ? 'right' : 'wrong');
    // (Their new total, not ± the wager: with no negative scores a wrong answer can take less.)
    announce(`${playerName(session, id)} ${right ? 'right' : 'wrong'}, now ${formatPoints(score(session, id), sym)}`);
  }

  /** Put a player's typed Final answer on screen (Show answer in their row or on their plate; N does it as it comes). */
  function showAnswer(id: string): void {
    finalShowAnswer(session, id);
    if (id === session.final?.current) finalShownAt = Date.now();
    announce(`${playerName(session, id)}’s answer is on screen`);
  }

  /** C / X in the final reveal: judge the spotlit player. */
  function finalJudgeKey(right: boolean): void {
    const id = session.final?.current;
    // Before the reveals: what starts them (C or X there would otherwise do nothing, and say nothing).
    if (session.phase === 'final' && session.finalStep === 'answer' && mainNow) return hint(`Enter / C judge in the reveals: ${mainNow.verb.label} first (N)`);
    if (!id || session.phase !== 'final' || session.finalStep !== 'reveal') return;
    judge(id, right);
  }

  /**
   * When the spotlit player's answer or wager went up, or the spotlight moved to them: Enter waits a moment (KEY_GUARD_MS)
   * before it judges them, so the Enter that showed it, pressed twice, never judges before they're seen.
   */
  let finalShownAt = 0;

  /**
   * Enter / Shift+Enter in the Final's reveals: ✔ Right / ✘ Wrong for the spotlit player, as C / X. Just after their answer
   * or wager went up it only says so (never the wager or the words: this can be on stream); judged that way already, it
   * says N goes on (a mashed Enter makes no second log row), and the other verdict re-judges them, as C / X do.
   */
  function finalEnter(wrong: boolean): void {
    const f = session.final;
    const id = f?.current;
    if (!f || !id || !f.order.includes(id)) return goOnHint();
    const who = playerName(session, id);
    if (Date.now() - finalShownAt < KEY_GUARD_MS) return hint(`It just went up: press ${wrong ? 'Shift+Enter' : 'Enter'} again to judge ${who}`);
    if (f.results[id] === (wrong ? 'wrong' : 'right')) return hint(`${who} is judged: N goes on`);
    judge(id, !wrong);
  }

  /** The action log goes back into earlier rounds too: Undo and Redo say where, since nobody can see it happen. */
  const inRound = (a: ActionEvent) =>
    a.round !== undefined && a.round !== session.currentRound ? ` (in ${game.rounds[a.round]?.name ?? 'another round'})` : '';

  /** What ↶ Undo would take back next, and ↷ Redo bring back (their tooltips say it). */
  const undoText = $derived.by(() => {
    const next = nextUndo(session);
    if (next?.log === 'action') {
      const a = session.actionLog!.at(-1)!;
      return `${stepText(a, !dual)}${inRound(a)}`;
    }
    const here = (e: ScoreEvent) => !e.undone && stepOf(e) === next?.id && session.players.some((p) => p.id === e.playerId);
    return next ? describeStep(session, session.scoreLog.filter(here), sym, !dual, game) : null;
  });
  const redoText = $derived.by(() => {
    const from = redoFrom(session, [...undone]);
    const a = session.actionRedo?.at(-1);
    if (from === 'action' && a) return `${stepText(a, !dual)}${inRound(a)}`;
    const top = session.scoreLog.find((e) => e.id === session.redoStack.at(-1));
    if (!top) return null;
    const events = session.scoreLog.filter((e) => e.undone && stepOf(e) === stepOf(top) && session.redoStack.includes(e.id));
    const text = describeStep(session, events, sym, !dual);
    return dual ? text : undoneText(session, game, events, text);
  });

  /**
   * On the results (or the tiebreaker clue opened from them, or a slides outro after it), the next Undo belongs to the game's closing Final (one of its
   * judgments, or one of its steps, which only land in a Final on screen): back to its reveals first, so it's taken back
   * there (not out of sight, or not at all).
   */
  function undoIntoFinal(): void {
    if (session.phase !== 'end' && session.phase !== 'tiebreaker' && session.phase !== 'slides') return;
    // The closing Final: the last round, or the last one before a slides outro ("Thanks for watching").
    const fi = game.rounds.findIndex((r) => isFinal(r) && r.id === session.final?.roundId);
    const fin = game.rounds[fi];
    if (!isFinal(fin) || !game.rounds.slice(fi + 1).every(isSlides)) return;
    // On a slides round: only the outro after that Final (not a slides round before it).
    if (session.phase === 'slides' && session.currentRound <= fi) return;
    const next = nextUndo(session);
    // (Its steps by the Final step they kept, not by round: steps taken on the results are in the last round too.)
    const ofFinal =
      next?.log === 'action'
        ? `step:${fin.id}` in JSON.parse(session.actionLog!.at(-1)!.before)
        : !!next && session.scoreLog.some((e) => !e.undone && stepOf(e) === next.id && e.clueId === finalTag(fin.id));
    if (!ofFinal) return;
    // (The tiebreaker's countdown goes with it, as ↩ Back to results stops it.)
    app.live.timer = null;
    app.live.sound = null;
    app.live.overlay = null;
    backToLastRound(session, game, fi);
  }

  /**
   * An Undo or Redo of a step that changes what the board moves by (its `mover:` part): the round's own roll or spin on
   * screen goes first, as Move by's change puts it away (a movement wheel left up would be a side wheel blocking D).
   * Returns a follow-up for after the step: a side spin of the wheel the step brings back as the mover goes then too
   * (else it would turn into the round's move).
   */
  function moverStepFollow(json: string | undefined): () => void {
    const { round } = boardNow(game, session);
    if (!round || !json) return () => {};
    try {
      if (!Object.keys(JSON.parse(json) as Record<string, unknown>).some((k) => k.startsWith('mover:'))) return () => {};
    } catch {
      // (Not a step's parts: nothing to follow.)
      return () => {};
    }
    putMoverAway(round, app.live);
    return () => putMoverAway(round, app.live);
  }

  /**
   * One Undo: whichever came last, a score change or a step (an RPG or board-game move, an item, a tile marked played, the
   * picker, a Players or Final change). Returns what it took back, or null with nothing to undo.
   */
  function undoOnce(): string | null {
    // (An item being dragged: the drag ends first, as its own step, and that's the one taken back.)
    endStageDrag();
    followPasses();
    undoIntoFinal();
    const next = nextUndo(session);
    if (next?.log === 'action') {
      const was = session.partner?.stage;
      const clueWas = openNow();
      const moverAfter = moverStepFollow(session.actionLog?.at(-1)?.before);
      const a = undoAction(session, game)!;
      moverAfter();
      // (A board game's landing it brings back is never run by itself: HOST-UX-SPEC 3.3.)
      midgame.seeLanding();
      undone.push({ log: 'action', id: a.id });
      pairClockFollow(was);
      resetFollow(a, true);
      settingsFollow(a, true);
      clockFollow(a, true);
      if (openNow() !== clueWas) clueFollow(a);
      // A Daily Double's player back (taken out, then the Undo): picked again, for its ✔ / ✘ and Enter.
      const dd = session.phase === 'clue' ? session.dd : null;
      if (dd?.stage === 'question' && dd.playerId && !selected.length) selected = [dd.playerId];
      return `${stepText(a, !dual)}${inRound(a)}`;
    }
    const events = undo(session);
    if (!events.length) return null;
    undone.push({ log: 'score', id: stepOf(events[0]) });
    // Its pop goes with it: no "−$200" left on stage once the score is back (a group's pop, with no player, too).
    const hit = new Set(events.map((e) => e.playerId));
    if (app.live.pops.length) app.live.pops = app.live.pops.filter((p) => !!p.playerId && !hit.has(p.playerId));
    stealFollow(events);
    buzzFollow(events, true);
    timerFollow(events, true);
    const text = describeStep(session, events, sym, !dual, game);
    return dual ? text : undoneText(session, game, events, text);
  }

  /**
   * 🎁 Rewards settled now (settleGains, as the effect would just after), so what a Redo says of the step never names a
   * part it leaves out: its notes, said with it (" · Bob has Mario: not given"), or '' (into `into` instead, given).
   */
  const settleNow = (into?: string[]): string => {
    const notes = settleGains(game, session, panelViewer(!dual));
    if (into) return (into.push(...notes), '');
    return notes.length ? ` · ${notes.join(' · ')}` : '';
  };

  /**
   * One Redo, back the way the Undos went. Returns what it brought back, or null with nothing to redo. (`notes`: what
   * settling the rewards said goes there, not into the words: ↷ Redo to here says them once, after.)
   */
  function redoOnce(notes?: string[]): string | null {
    // (An item being dragged: the drag ends first, as its own step. A new step leaves nothing to redo.)
    endStageDrag();
    followPasses();
    const finalWas = session.phase === 'final' ? session.finalStep : undefined;
    // A Redo back onto the Final's question starts its countdown and think music again (as N did); onto the answer, the music stops.
    const after = (t: string | null) => {
      if (finalWas && session.phase === 'final' && session.finalStep !== finalWas) {
        if (session.finalStep === 'question') {
          app.live.timer = null;
          thinkClock();
        } else if (session.finalStep === 'answer') stopCues();
      }
      return t;
    };
    if (redoFrom(session, undone) === 'action') {
      const was = session.partner?.stage;
      const clueWas = openNow();
      const moverAfter = moverStepFollow(session.actionRedo?.at(-1)?.after);
      const a = redoAction(session, game);
      moverAfter();
      midgame.seeLanding();
      pairClockFollow(was);
      if (a) {
        resetFollow(a, false);
        settingsFollow(a, false);
        clockFollow(a, false);
        if (openNow() !== clueWas) clueFollow(a);
      }
      if (a) return after(`${stepText(a, !dual)}${inRound(a)}`);
    }
    const events = redo(session);
    stealFollow(events);
    buzzFollow(events, false);
    timerFollow(events, false);
    const left = settleNow(notes);
    return after(events.length ? `${describeStep(session, events, sym, !dual, game)}${left}` : null);
  }

  function doUndo(): void {
    const text = undoOnce();
    // No Redo button in the toast: it sits over the host's nav row. ↷ Redo is next to ↶ Undo (or Ctrl+Shift+Z).
    if (text) toast(`Undid ${text}`, 4000);
    else toast('Nothing to undo');
  }

  /**
   * ⚖ Rules' 📺 On stream › Reduce motion on stream, changed during the show: this computer's setting (as in ⚙ Settings),
   * not the game's, so never a step. The next Ctrl+Z says so first rather than pass it by for an older step (undoKey).
   */
  let prefChanged: { what: string; at: number } | null = null;
  /** When Ctrl+Z last asked about a step from before the open clue (see undoKey). */
  let undoAskedAt = 0;
  /**
   * Ctrl+Z. On an open clue with nothing in it to undo yet, the next step is from before it (a tile marked played minutes
   * ago): the first press asks, the second (within a few seconds) undoes it. A reflex Ctrl+Z never changes something
   * unrelated unseen. (↶ Undo, the stage's menu and 📜 Log go straight on.)
   */
  function undoKey(): void {
    const next = nextUndo(session);
    // A setting of this computer's changed since the newest step (no Undo takes it back): said first, never passed by.
    const pref = prefChanged;
    prefChanged = null;
    if (pref && (!next || next.ts < pref.at))
      return hint(
        `📺 ${pref.what}: this computer’s setting, which Ctrl+Z doesn’t undo (⚖ Rules › 📺 On stream changes it back)${undoText ? `. Ctrl+Z again: undo ${undoText}` : ''}`,
        6000,
      );
    const at = session.phase === 'clue' ? session.clueAt : undefined;
    if (next && at !== undefined && next.ts < at && undoText && Date.now() - undoAskedAt > 5000) {
      undoAskedAt = Date.now();
      return hint(`Undo ${undoText} (from before this clue)? Ctrl+Z again`, 5000);
    }
    undoAskedAt = 0;
    doUndo();
  }

  function doRedo(): void {
    const text = redoOnce();
    if (text) toast(`Redid ${text}`);
    else toast('Nothing to redo');
  }

  const clock = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  /** 🕘 History's ↶ Undo to here: undo every step newer than the row (a roll or a change undone in Scores marks a moment). */
  function undoBackTo(row: TimelineRow): void {
    const moment = row.kind === 'roll' || (row.kind === 'score' && row.state === 'off');
    const wasOpen = openNow();
    let n = 0;
    // Undo goes newest first, so the row is reached once everything newer is undone.
    for (let next = nextUndo(session); next && next.id !== row.id && (moment ? next.ts > row.ts : next.ts >= row.ts) && n < 1000; next = nextUndo(session)) {
      if (!undoOnce()) break;
      n++;
    }
    // A clue an Undo of its ▦ Done opened again, though it was opened after the row: back to the board, its tile to play
    // (as it was then).
    const tile = wagerTile(session, game);
    if (openNow() && openNow() !== wasOpen)
      if (tile) {
        if ((session.openedAt ?? 0) > row.ts) {
          // (At its reveals too, where ↩ Back to the board isn't offered: one put back and picked again opened there.)
          if (!leaveWagerTile(session, game)) shutWagerTile(session, game);
          wagerTileOff(tile.clue.id);
        }
      } else if ((session.clueAt ?? 0) > row.ts) back(true);
    if (n) toast(`Undid ${n} step${n === 1 ? '' : 's'} (back to ${clock(row.ts)})`, 4000);
  }

  /**
   * 🕘 History's ↷ Redo just this on an undone score row: only it counts again (its buzzers, steal and countdown follow,
   * as a Redo of it would); the steps undone before it stay undone, and Ctrl+Y goes on with them as before.
   */
  function redoOne(row: TimelineRow): void {
    const blocker = redoStepBlocker(session, row.id, undone, sym, !dual);
    if (blocker) return void toast(blocker);
    followPasses();
    const events = redoStep(session, row.id);
    if (!events.length) return void toast('Nothing to redo');
    // (Not the next Redo any more: Ctrl+Y goes on with the Undo before it.)
    for (let i = undone.length - 1; i >= 0; i--)
      if (undone[i].log === 'score' && undone[i].id === row.id) {
        undone.splice(i, 1);
        break;
      }
    stealFollow(events);
    buzzFollow(events, false);
    timerFollow(events, false);
    const left = settleNow();
    toast(`Redid ${describeStep(session, events, sym, !dual, game)}${left}`);
  }

  /** 🕘 History's ↷ Redo to here: redo until that row is back. */
  function redoUpTo(row: TimelineRow): void {
    let n = 0;
    const notes: string[] = [];
    while (stillUndone(session, row) && n < 1000 && redoOnce(notes)) n++;
    if (n) toast(`Redid ${n} step${n === 1 ? '' : 's'} (up to ${clock(row.ts)})${notes.length ? ` · ${notes.join(' · ')}` : ''}`);
  }

  // ---------- RPG rounds ----------

  const ALTKEY: Record<string, Dir8> = {
    q: 'nw',
    w: 'n',
    e: 'ne',
    a: 'w',
    d: 'e',
    z: 'sw',
    x: 's',
    c: 'se',
    arrowup: 'n',
    arrowdown: 's',
    arrowleft: 'w',
    arrowright: 'e',
  };

  function rpgStep(d: Dir8): void {
    const why = stepParty(game, session, d);
    if (why) toast(why);
    rpgObject = null;
  }

  /** Files dropped on the stage in an RPG round become hidden objects on the screen they're dropped on. */
  async function dropOnStage(e: DragEvent): Promise<void> {
    if (momentKey && e.dataTransfer?.files.length) return dropItems(e);
    if (session.phase !== 'rpg' || !e.dataTransfer?.files.length) return;
    e.preventDefault();
    const at = stagePoint(e);
    for (const file of Array.from(e.dataTransfer.files)) {
      try {
        // (One window: named by what it is, “Added a picture”, never by its file.)
        const el = await droppedFile(game, file, at, !dual);
        const said = dual ? el.name : `a ${el.name?.toLowerCase()}`;
        if (addLive(game, session, el, `Added ${said}`, at.screen)) {
          rpgObject = el.id;
          toast(`Added ${said}, hidden: reveal it from its card`, 3000);
        }
      } catch (err) {
        toast(err instanceof Error ? err.message : String(err), 4000);
      }
    }
  }

  /**
   * An object on the stage was dragged on its own: it stays there (undoable), and it's what's selected now. A big one,
   * the first time in a game, says how to draw a box over it instead.
   */
  function objectMoved(id: string, at: { x: number; y: number }): void {
    const el = objectAt(game, session, id)?.el;
    const moved = moveObject(game, session, id, at);
    if (!rpgSelObjects.includes(id)) replaceSelection([], [id]);
    if (moved && el && bigObject(el) && !bigHinted) {
      bigHinted = true;
      toast(`Moved ${objectName(el)} · 🔒 Lock it in the editor, or Alt+drag to draw a box over it (↶ Undo puts it back)`, 6000);
    }
  }
  /** The big-object hint (see objectMoved) was said this game. */
  let bigHinted = false;

  // ---------- RPG rounds: selecting with a box ----------

  /** The selection when the box being drawn began (Esc puts it back; Shift, Ctrl, ⌘ or a touch adds to it). */
  let bandFrom: { players: string[]; objects: string[] } | null = null;
  let againTimer: ReturnType<typeof setTimeout> | undefined;
  const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

  /** Remember a selection that's going away, for “↩ Select them again” (5 s). Nothing selected: nothing to bring back. */
  function remember(players: string[], objects: string[]): void {
    if (!players.length && !objects.length) return;
    rpgAgain = { players: [...players], objects: [...objects] };
    clearTimeout(againTimer);
    againTimer = setTimeout(() => (rpgAgain = null), 5000);
  }
  /** The stage's selection is now these: what was selected, unless all of it still is, can be brought back. */
  function replaceSelection(players: string[], objects: string[]): void {
    if (!selected.every((id) => players.includes(id)) || !rpgSelObjects.every((id) => objects.includes(id))) remember(selected, rpgSelObjects);
    selected = players;
    rpgSelObjects = objects;
  }
  /** ✕, Esc or a click on an empty spot: nobody and nothing is selected (“↩ Select them again” for 5 s). */
  function clearRpgSelection(): void {
    replaceSelection([], []);
  }
  /** ↩ Select them again: the selection as it was (who's still playing, and what's still on the stage). */
  function selectAgain(): void {
    const s = rpgAgain;
    if (!s) return;
    rpgAgain = null;
    clearTimeout(againTimer);
    selected = s.players.filter((id) => session.players.some((p) => p.id === id));
    rpgSelObjects = s.objects.filter((id) => objectAt(game, session, id) && !rpgNow(game, session).st?.objects[id]?.taken);
  }

  /**
   * A box on the stage: the selection follows it as it's drawn (replaced by what's in it, or added to with Shift, Ctrl,
   * ⌘ or a touch); let go, it stays (an empty box or a click on an empty spot clears it); Esc puts back what was selected.
   */
  function bandPicked(b: BandPick): void {
    // (One window with the controls hidden: a touch screen's first tap only shows Show controls, as elsewhere.)
    if (!bandFrom && b.phase === 'end' && swallowTap) return;
    bandFrom ??= { players: [...selected], objects: [...rpgSelObjects] };
    const from = bandFrom;
    if (b.phase === 'cancel') {
      bandFrom = null;
      [selected, rpgSelObjects] = [from.players, from.objects];
      return;
    }
    const players = b.add ? [...from.players, ...b.players.filter((id) => !from.players.includes(id))] : b.players;
    const objects = b.add ? [...from.objects, ...b.objects.filter((id) => !from.objects.includes(id))] : b.objects;
    if (!sameIds(selected, players)) selected = players;
    if (!sameIds(rpgSelObjects, objects)) rpgSelObjects = objects;
    if (b.phase !== 'end') return;
    bandFrom = null;
    if (sameIds(from.players, players) && sameIds(from.objects, objects)) return;
    if (!from.players.every((id) => players.includes(id)) || !from.objects.every((id) => objects.includes(id))) remember(from.players, from.objects);
    // (Screen readers hear what's selected now; one window never names a secret object.)
    const said = selectionWords(game, session, players, objects, !dual);
    announce(said ? `Selected: ${said}` : 'Nothing selected');
  }

  /** The stage menu's ▭ Select in a box: the next drag on a screen draws one, even from a player or an object. */
  function boxNextDrag(): void {
    boxNext.on = true;
    hint('Drag on the stage to draw a box, even from a player or an object (Esc: no box)');
  }

  /** The stage menu's Select everything here: the players and the things a box would catch on that screen (Shift adds). */
  function selectAllHere(at?: StagePoint): void {
    const { st } = rpgNow(game, session);
    const ref = at?.screen ?? (st && focusRef(st));
    if (!ref) return;
    const all = everythingOn(game, session, ref, !dual);
    if (menuShift) {
      selected = [...selected, ...all.players.filter((id) => !selected.includes(id))];
      rpgSelObjects = [...rpgSelObjects, ...all.objects.filter((id) => !rpgSelObjects.includes(id))];
    } else replaceSelection(all.players, all.objects);
  }
  /** Shift was held at the last press or key (a menu's item has no event of its own to say). */
  let menuShift = false;

  /** An object on the stage was clicked: its card, or with Shift or Ctrl, in or out of the selection. */
  function objectClicked(id: string, toggle?: boolean): void {
    if (!toggle) return void (rpgObject = id);
    rpgSelObjects = rpgSelObjects.includes(id) ? rpgSelObjects.filter((x) => x !== id) : [...rpgSelObjects, id];
  }

  /** A pile of tokens on the stage was dropped on a player: they pick it up. */
  function objectPicked(id: string, playerId: string): void {
    const found = objectAt(game, session, id);
    if (!found) return;
    toast(pickUp(game, session, found.st, found.el, playerId, !dual), 3000);
    if (rpgObject === id) rpgObject = null;
  }

  /** Take an object off the stage (the Delete key, its menu): its card closes. */
  function removeObj(id: string): void {
    const said = removeObject(game, session, id, !dual);
    if (said) toast(said, 3000);
    if (rpgObject === id) rpgObject = null;
  }

  // ---------- Dragging a token from a player's card or score plate onto the stage ----------

  /** The player a token dragged over the stage would go to (their avatar, piece, score plate or card on the stats strip). */
  const itemTo = (e: DragEvent) => (e.target as HTMLElement).closest<HTMLElement>('[data-player-id]')?.dataset.playerId;

  function itemOver(e: DragEvent): void {
    const d = itemDrag.now;
    // (A token from the 🏦 Bank isn't the stage's: the tools row's backdrop takes it over a plate, and nothing else does.)
    if (!d || d.from === null) return;
    const to = itemTo(e);
    // On a player: they get it. On an RPG screen: it's dropped there.
    if ((to && to !== d.from) || (!to && session.phase === 'rpg')) e.preventDefault();
    dropHover.at = to && to !== d.from ? `player:${to}` : null;
  }

  function itemDrop(e: DragEvent): void {
    const d = itemDrag.now;
    const to = itemTo(e);
    dragDone();
    if (!d || d.from === null) return;
    e.preventDefault();
    // (One drag, one step Ctrl+Z takes back. One window: a 🔒 token's toast says “a token”, as its step does there.)
    const said = to
      ? to !== d.from && giveTo(game, session, d.from, to, d.entryId, d.n, !dual)
      : dropHere(game, session, d.from, d.entryId, d.n, stagePoint(e), !dual);
    if (said) toast(said, 3000);
  }

  // ---------- Right-click on the stage (host) ----------

  /** Stage coordinates (1920×1080) of a pointer event over the stage: in an RPG round, on the screen under it (split view has several). */
  function stagePoint(e: MouseEvent): StagePoint {
    const pane = (e.target as HTMLElement).closest<HTMLElement>('.pane[data-screen]');
    const box = (pane ?? (e.currentTarget as HTMLElement).querySelector('.stage'))?.getBoundingClientRect();
    if (!box) return { x: SLIDE_W / 2, y: SLIDE_H / 2 };
    const at = toStage(box, e);
    return pane ? { ...at, screen: { map: pane.dataset.map!, screen: pane.dataset.screen! } } : at;
  }

  const toggleSelect = (id: string) => (selected = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  /**
   * Right-click a player anywhere in the host's window (the stage, the host panel: their score chip, their button in any
   * box): their menu. (A box to type in, and words selected to copy, keep the browser's own.)
   */
  function playerMenuAt(e: MouseEvent): void {
    if (e.defaultPrevented || browserMenuFits(e.target, getSelection())) return;
    const at = e.target instanceof Element ? e.target : null;
    const id = at?.closest<HTMLElement>('[data-player-id]')?.dataset.playerId;
    if (!id || !session.players.some((p) => p.id === id)) return;
    // What it asks of the host panel brings the controls back when they're hidden.
    const items = playerMenu(
      {
        game,
        session,
        selected,
        toggle: toggleSelect,
        setScore: askScore,
        sendTo: (players, label) => ((hideControls = false), (rpgMapSend = { players, label }), (rpgMap = true)),
        openCard: (who) => ((hideControls = false), openCards(who)),
        nextPicker: nextPickerNow,
        askToken,
        giveToken: giveTokenTo,
        oneWindow: !dual,
        verbs: (who) => momentVerbs(who, at),
        phone: seatPhone,
        pass: seatPass,
        team: teamPhone,
        rename: renamePlayer,
        remove: (who) => ((hideControls = false), openPlayers(), (midgame.removing = who)),
      },
      id,
    );
    showMenu(e, items);
  }

  /**
   * A player's ＋ Give a token… (docs/HOST-UX-SPEC.md 2.6): the 🏦 Bank's box on the tools row, opened with them picked;
   * in a game with no token yet, opened on its 💠 New token box, "For Bob". (Not while a window covers the panel in one
   * window: it would open unseen under it.)
   */
  function giveTokenTo(id: string): void {
    if (check || panelWindow) return;
    hideControls = false;
    plateMore.now = null;
    openBankFor([id], tokenFields(game, session).length ? undefined : { draft: tokenDraft() });
  }

  /** What the host panel's boxes add to a player's menu (read back from it: see slots.svelte.ts offerPlayerVerbs). */
  let boxVerbs = $state<PlayerVerbs | null>(null);

  /**
   * This moment's verbs for a player, first in their menu: the boxes' own (🤫 Send a card…'s from inside it, the clue's ✔
   * / ✘, who found a Daily Double, the Final's wagers), PARTNER UP!'s who picked it and the partner, the Final's reveals.
   * One that works in the panel (a box to type in) brings the controls back first.
   */
  function momentVerbs(id: string, at: Element | null): MenuEntry[] {
    const fromBoxes = (boxVerbs?.(id, at) ?? []).map(({ panel, ...v }): MenuEntry =>
      panel ? { ...v, onclick: () => ((hideControls = false), void tick().then(v.onclick)) } : v,
    );
    return [
      ...fromBoxes,
      ...partnerUpVerbs(session, id, { picked: partnerPicker, partner: partnerChoose, spinning: toolGoing() }),
      ...revealVerbs(game, session, id, {
        spotlight,
        showAnswer,
        showWager: (who) => {
          finalShow(session, who);
          if (who === session.final?.current) finalShownAt = Date.now();
        },
        judge,
      }),
    ];
  }

  /** Each second while 👥 Players is open with the room up, for its rows' "📵 lost 0:12" and "⛔ kicked 1:40". */
  let rowsNow = $state(Date.now());
  $effect(() => {
    if (!showPlayers || !roomUp) return;
    rowsNow = Date.now();
    const t = setInterval(() => (rowsNow = Date.now()), 1000);
    return () => clearInterval(t);
  });
  /** 👥 Players in the game: each row's phone in words, and its buttons (not with Teams: a team's row lists its people). */
  const midPhone = $derived.by(() => {
    if (!roomUp || pregameTeams) return undefined;
    const now = rowsNow;
    const locked = !!session.remote?.locked;
    return (id: string) => rowPhoneWord(id, now, locked);
  });
  const midTeam = $derived.by(() => {
    if (!roomUp || !pregameTeams) return undefined;
    const now = rowsNow;
    const locked = !!session.remote?.locked;
    return (id: string) => teamRow(id, now, locked);
  });
  const midActs = $derived.by(() => {
    if (!roomUp || pregameTeams) return undefined;
    const now = rowsNow;
    return (id: string) => rowPhoneActs(id, now);
  });
  /** Teams, with the room up: a team's ⛔ Kick all (2 min)… on its menu, asking in the panel's strip. */
  function teamPhone(id: string): { on: boolean; down: boolean; kickAll: () => void } | null {
    if (!roomUp || !teamsOn(game.settings)) return null;
    return {
      on: remote.phones.some((p) => p.seatId === id && p.member),
      down: remote.status !== 'online',
      kickAll: () => ((hideControls = false), (partners.keepAsk = null), (tokenAsk = null), (scoreAsk = null), (kickAsk = id)),
    };
  }
  /**
   * A player's pass on the open clue, for their menu's ↩ Take back (teams too): null while nobody has passed, or once the
   * answer is up or the clue answered right (the room's passes outlive both). Not a 📜 Log step: the pass is the room's.
   */
  function seatPass(id: string): { passed: boolean; why?: string; takeBack: () => void } | null {
    const ask = passNow;
    if (!ask || !passed.length || session.revealed || (buzz.phase === 'closed' && buzz.done)) return null;
    const name = session.players.find((p) => p.id === id)?.name ?? '';
    return {
      passed: passed.some((x) => x.seatId === id),
      why:
        remote.status !== 'online'
          ? 'The buzzer room isn’t reachable right now'
          : !roomHasPassFinal()
            ? 'This buzzer server is older: pick them by hand (their number) to let them answer, or ↺ Reset buzzers (0) for everyone'
            : undefined,
      takeBack: () => {
        if (unpassSeat(ask.id, id)) toast(`↩ ${name} can buzz again`);
      },
    };
  }
  /** A player's seat in the buzzer room, for their menu (none with no room up, or with Teams: their 📱 rows are people). */
  function seatPhone(id: string): SeatPhone | null {
    if (!roomUp || teamsOn(game.settings)) return null;
    const on = remote.phones.some((p) => p.seatId === id);
    return {
      down: remote.status !== 'online',
      on,
      canFree: roomCanFree(),
      letBack: !on && roomCanFree() && Date.now() - (remote.kicked[id] ?? -Infinity) < KICK_BLOCK_MS,
      free: () => kickPhone(id, true),
      letIn: () => kickPhone(id, true),
      kick: () => ((hideControls = false), (partners.keepAsk = null), (tokenAsk = null), (scoreAsk = null), (kickAsk = id)),
    };
  }
  /**
   * A token menu's question, asked in the panel's strip (hostops.ts tokenQuestion): ✎ Set… a token (a plate's token chip
   * or card stat, a game plate, the tools row's 🏦 chip, a player's menu; `player` GAME_OWNER for a game's or an
   * opponent's), how many to give or drop, or moving a one-of-a-kind token from whoever holds it (null: not asking). In
   * one window a 🔒 one is "🔒 Token 2". One question at a time in the strip: asking puts a ⛔ Kick question away, and a
   * tile's keep question or a take-back asked since puts this one away.
   */
  let tokenAsk = $state<TokenAskReq | null>(null);
  function askToken(req: TokenAskReq): void {
    // (✎ This token… on a token made tonight: its box, in the 🏦 Bank's on the tools row, not a question in the strip; not
    // while a window covers the panel in one window, where it would open unseen.)
    if (req.what === 'edit') {
      if (check || panelWindow) return;
      hideControls = false;
      plateMore.now = null;
      bank.open = true;
      bank.ask = req;
      return;
    }
    hideControls = false;
    kickAsk = null;
    scoreAsk = null;
    tokenAsk = req;
  }
  $effect(() => {
    if (partners.keepAsk) untrack(() => (tokenAsk = null));
  });
  $effect(() => {
    if (takeBackAsk) untrack(() => (tokenAsk = null));
  });
  const tokenQuestionAsked = $derived.by<HostAsk | null>(() => {
    const q = tokenAsk ? tokenQuestion(game, session, tokenAsk, { viewer: panelViewer(!dual), oneWindow: !dual, home: 'strip' }) : null;
    if (!q) return null;
    return {
      // (The ask itself: asked again, for another token or player, it's a new one.)
      key: tokenAsk,
      text: q.text,
      field: q.field,
      number: q.number,
      value: q.value,
      ok: q.ok,
      onok: (v) => {
        tokenAsk = null;
        const said = q.onok(v);
        if (said) toast(said, 3000);
      },
      oncancel: () => (tokenAsk = null),
    };
  });
  // Nothing to ask any more (nobody else holds the one of a kind it would move): the ask goes, so it doesn't come back
  // by itself once someone does.
  $effect(() => {
    if (tokenAsk && !tokenQuestionAsked) untrack(() => (tokenAsk = null));
  });
  /** The one token menu (hostops.ts tokenMenu) for player `who`'s token (GAME_OWNER: a game's), asking in the strip. */
  const tokenMenuFor = (f: StatField, who: string): MenuEntry[] =>
    tokenMenu(game, session, f, who, {
      viewer: panelViewer(!dual),
      oneWindow: !dual,
      home: 'strip',
      pos: who !== GAME_OWNER && !!rpgNow(game, session).st?.positions[who],
      selected,
      ask: askToken,
    });
  /** The host panel's strip asks something now (HostPanel's `asking`). */
  let panelAsking = $state(false);
  // In one window the strip lies over the tools row and makes it inert, a plate's "+N" list with it: the list closes
  // first (the question names the token and the player, so nothing is lost), and one opened while it asks closes at once.
  $effect(() => {
    if (panelAsking && !dual && plateMore.now) plateMore.now = null;
  });
  // In one window a window over the panel (the 📜 Log, ⌨ Keys…) makes it inert, the tools row with it: a plate's "+N"
  // list and the 🏦 Bank close, so Esc goes to the window (it's no use:modal one) and Shift+B isn't left with a box unseen.
  $effect(() => {
    if (!panelWindow) return;
    untrack(() => {
      if (plateMore.now) plateMore.now = null;
      if (bank.open) closeBank();
    });
  });
  /**
   * A token on a player's score plate, or on their card on the stats strip, right-clicked: its token menu (not the
   * player's), asking in the strip. Null when it's no token of a player there.
   */
  function tokenMenuAt(t: Element | null): MenuEntry[] | null {
    const el = t?.closest<HTMLElement>('[data-token]');
    const who = el?.closest<HTMLElement>('[data-player-id]')?.dataset.playerId;
    const f = el?.dataset.token ? tokenOf(game, session, el.dataset.token) : undefined;
    if (!f || !who || !session.players.some((p) => p.id === who)) return null;
    const items = tokenMenuFor(f, who);
    return items.length ? items : null;
  }
  /**
   * ✎ Set the score… on a player's menu: "Ann’s score:" asked in the panel's strip, in every round (null: not asking).
   * One question at a time there: asking puts a token's or a kick's question away, and one asked since puts this away.
   */
  let scoreAsk = $state<string | null>(null);
  function askScore(who: string): void {
    hideControls = false;
    kickAsk = null;
    tokenAsk = null;
    scoreAsk = who;
  }
  $effect(() => {
    if (partners.keepAsk || takeBackAsk) untrack(() => (scoreAsk = null));
  });
  const scoreQuestion = $derived.by<HostAsk | null>(() => {
    const id = scoreAsk;
    const p = id ? session.players.find((x) => x.id === id) : undefined;
    if (!p) return null;
    return {
      key: `score:${p.id}`,
      text: `${p.name}’s score:`,
      field: 'Score',
      value: String(score(session, p.id)),
      ok: '✎ Set',
      onok: (v) => {
        if (setTypedScore(session, p.id, v, sym)) scoreAsk = null;
      },
      oncancel: () => (scoreAsk = null),
    };
  });
  /** ⛔ Kick from phone asked from a player's menu: it asks first, in the panel's strip (null: not asking). */
  let kickAsk = $state<string | null>(null);
  // (One question at a time in the strip: putting a tile back asked since puts this one away.)
  $effect(() => {
    if (partners.keepAsk) untrack(() => (kickAsk = null));
  });
  const kickQuestion = $derived.by<HostAsk | null>(() => {
    const id = kickAsk;
    if (!id || !session.players.some((p) => p.id === id)) return null;
    const name = playerName(session, id);
    // (A team: everyone on it, with ⛔ Kick all's words.)
    const n = teamsOn(game.settings) ? remote.phones.filter((p) => p.seatId === id && p.member).length : 0;
    if (teamsOn(game.settings))
      return {
        key: `kick:${id}`,
        text: `Take everyone off ${name}? ${n === 1 ? 'The phone on it can’t' : `The ${n} phones on it can’t`} join it again for 2 minutes.`,
        ok: '⛔ Kick all',
        cancel: 'Keep them',
        danger: true,
        onok: () => ((kickAsk = null), kickPhone(id)),
        oncancel: () => (kickAsk = null),
      };
    return {
      key: `kick:${id}`,
      text: `Kick ${name} from their phone? That phone (and any on the same Wi-Fi) can’t take ${name}’s seat for 2 minutes.`,
      ok: '⛔ Kick',
      cancel: 'Keep them',
      danger: true,
      onok: () => ((kickAsk = null), kickPhone(id)),
      oncancel: () => (kickAsk = null),
    };
  });

  /**
   * Shift+F10 or the menu key: the menu of what has the keys, under it, as a right-click on it opens: a player's button
   * anywhere here, a tile on the board; on the main button (a box's step, the clue's row of buttons), the stage or
   * nothing in particular, the moment's. True when there was one.
   */
  function menuKey(t: HTMLElement | null): boolean {
    const main = document.querySelector<HTMLElement>('.play .panel [data-next]');
    let at = !t || t === document.body ? (main ?? document.querySelector<HTMLElement>('.play .stage-box')) : t;
    // A picked picture or text box (on the stage, or one placed in the editor and unlocked) has the keys: its own menu, as
    // a right-click on it would open. (Not with the keys on a button of the panel or a player: theirs.)
    const item = stageSel.id
      ? document.querySelector<HTMLElement>(`.play :is([data-stage-item="${CSS.escape(stageSel.id)}"], [data-placed-item="${CSS.escape(stageSel.id)}"])`)
      : null;
    if (item && (!t || t === document.body || t.closest('.stage-box'))) at = item;
    // The RPG stage itself: the selected player's menu (their avatar on screen), else the selected object's, else its own.
    if (at?.matches('.stage-box .rpg')) {
      const pick = selected[0]
        ? `[data-player-id="${selected[0]}"]`
        : (rpgSelObjects[0] ?? rpgObject)
          ? `[data-object="${rpgSelObjects[0] ?? rpgObject}"]`
          : null;
      at = (pick && at.querySelector<HTMLElement>(pick)) || at;
    }
    if (
      !at?.closest('.play') ||
      !at.closest('[data-player-id], .tile[data-clue], .stage-box, .panel :is([data-next], [data-next-also], [data-step], [data-flow])')
    )
      return false;
    const r = at.getBoundingClientRect();
    byMenuKey = true;
    try {
      at.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 8, clientY: r.bottom + 2 }));
    } finally {
      byMenuKey = false;
    }
    return true;
  }
  /** The menu being opened came from Shift+F10 (no spot on the stage was pointed at). */
  let byMenuKey = false;

  // ---------- Pictures and text boxes the host puts on the stage (lib/stageitems.ts, host/stageops.ts) ----------

  /** The moment on stage, as its items are kept (null: an RPG's or a board game's stage, or before the game starts). */
  const momentKey = $derived(app.live.pregame ? null : stageMoment(session, game));
  const itemsNow = $derived(itemsOnStage(session, momentKey));
  // (A question pop-up's on top: Q, a click and 🙈 Hidden here reach its covered pictures.)
  const slideNow = $derived(slideOnStage(session, game));
  // A button's 👁 Show the next hidden thing does what Q does, on what's on stage when it's pressed.
  $effect(() => {
    stageHooks.showNext = () => showNext(game, session, slideNow, itemsNow);
    return () => {
      stageHooks.showNext = undefined;
    };
  });
  // Another moment on stage: what was picked on the last one is put down (one on every screen too).
  $effect(() => {
    void momentKey;
    untrack(() => unpick());
  });
  /** What the panel's strip asks about the stage's items: text to put on it, or a text box's new words. */
  let itemAsk = $state<{ what: 'text'; at?: StagePoint } | { what: 'words'; id: string } | null>(null);
  const stageAsk = $derived.by<HostAsk | null>(() => {
    const a = itemAsk;
    if (!a) return null;
    if (a.what === 'text')
      return {
        text: a.at ? 'Text to put here on the stage:' : 'Text to put on the stage:',
        field: 'Text',
        ok: '🔤 Add text',
        onok: (text) => {
          itemAsk = null;
          if (text && momentKey) stageSel.id = addText(session, momentKey, text, a.at).id;
        },
        oncancel: () => (itemAsk = null),
      };
    const el = findItem(session, a.id)?.el;
    if (el?.kind !== 'text') return null;
    return {
      key: a,
      text: 'The text box’s words:',
      field: 'Text',
      value: el.text,
      ok: '✎ Change',
      onok: (text) => ((itemAsk = null), text && setItemText(session, a.id, text)),
      oncancel: () => (itemAsk = null),
    };
  });
  /**
   * 🖼️ Picture here… or 🎞️ Video here…: the picker (the game's pictures or videos, a file from this computer, a link), where
   * the stage was clicked.
   */
  let picturePick = $state<{ x: number; y: number; at?: StagePoint; key: string; kind: 'image' | 'video' } | null>(null);
  /** ⚙ Advanced edit (the slide editor on the stage's items), or 🎨 Edit the picture (the picture editor), open. */
  let itemsEdit = $state<{ key: string; id?: string; image?: boolean; placed?: boolean } | null>(null);

  // A picture on the stage is for viewers, even the same file as a 🤫 card's made in play (kept from them till now).
  $effect(() => {
    // (And the slides changed during the game: a picture put on one in ⚙ Edit the slide… is for viewers too.)
    const ids = slideMediaIds({
      background: {},
      elements: [...Object.values(session.stageItems ?? {}).flat(), ...(session.liveSlides ?? []).flatMap((k) => slideHolder(game, k)?.get() ?? [])],
    });
    untrack(() => {
      // (The game goes again with it: its file wasn't in the viewers' copy.)
      if (ids.length && showToViewers(ids)) {
        sentGame = null;
        sendSoon();
      }
    });
  });
  /** Adding is greyed under the cover and a tool (it would go on unseen, under the wheel or the dice). */
  const addingOff = $derived(
    app.live.cover ? '⬛ Be right back is up: ▶ Back on first (K)' : app.live.overlay || askedUp(session) ? 'Close what’s over the stage first' : null,
  );

  /** The stage's own items in the moment's menu: add text or a picture there; show what's hidden (an RPG screen's too). */
  function stageAddItems(at?: StagePoint): StageItem[] {
    if (!momentKey) return hiddenHereItems();
    return [...stageAdding(at), ...hiddenHereItems()];
  }

  /** The stage's own items in the moment's menu: add text or a picture there, or paste. */
  function stageAdding(at?: StagePoint): StageItem[] {
    const off = addingOff ? { disabled: true, hint: addingOff } : {};
    return [
      { id: 'addtext', label: at ? '🔤 Text here…' : '🔤 Add text…', ...off, onclick: () => askText(at) },
      { id: 'addpic', label: at ? '🖼️ Picture here…' : '🖼️ Add a picture…', ...off, onclick: () => pickFor('image', at) },
      { id: 'addvideo', label: at ? '🎞️ Video here…' : '🎞️ Add a video…', ...off, onclick: () => pickFor('video', at) },
      {
        id: 'pastepic',
        // (An item copied with 📋 Copy, or a picture copied anywhere else: whichever was copied last.)
        label: clipboard.elements.length ? '📋 Paste' : '📋 Paste a picture',
        keys: 'Ctrl+V',
        ...off,
        onclick: () => void pasteFromMenu(at),
      },
    ];
  }

  /** 🙈 Hidden here in the stage's menu (the row's): 👁 Show next (Q) and ✨ Show all, or 🙈 Hide them all again. */
  function hiddenHereItems(): StageItem[] {
    const row = hereRow(game, session, slideNow, itemsNow);
    if (!row.length) return [];
    const left = row.filter((h) => hiddenNow(session, h)).length;
    return left
      ? [
          { id: 'uncovernext', label: `👁 Show next (${left} left)`, keys: 'Q', onclick: () => showNext(game, session, slideNow, itemsNow) },
          { id: 'uncoverall', label: `✨ Show all (${left})`, onclick: () => showAll(game, session, slideNow, itemsNow) },
        ]
      : [{ id: 'coverall', label: '🙈 Hide them all again', onclick: () => hideAllAgain(game, session, slideNow, itemsNow) }];
  }

  function askText(at?: StagePoint): void {
    hideControls = false;
    itemAsk = { what: 'text', at };
  }

  function pickFor(kind: 'image' | 'video', at?: StagePoint): void {
    if (!momentKey) return;
    // One window: the picker would be on stream over the stage, the game's files and their names in it (an answer,
    // often). A file from this computer instead, in the computer's own window.
    if (!dual) {
      void pickFile(ACCEPT[kind]).then((f) => f && putFiles([f], at));
      return;
    }
    const box = document.querySelector('.play [data-stage-box]')?.getBoundingClientRect();
    const x = stagePt?.x ?? (box ? box.left + box.width / 2 : innerWidth / 2);
    const y = stagePt?.y ?? (box ? box.top + box.height / 2 : innerHeight / 2);
    // (The picker works on the game being played: a file added there is in it, as one dropped on the stage.)
    app.editGame = app.playGame;
    picturePick = { x, y, at, key: momentKey, kind };
  }
  function pictureDone(): void {
    picturePick = null;
    if (!itemsEdit) app.editGame = null;
  }

  /**
   * An item put on the moment `key`: picked, if that moment is still up; and for a video, a toast of what to do next
   * (or that this browser may not play it, or that it's on the screen it was dropped on). A picture toasts nothing.
   */
  function landed(el: SlideElement, key: string, mayNotPlay: boolean): void {
    if (momentKey === key) stageSel.id = el.id;
    if (el.kind !== 'video') return;
    if (mayNotPlay) toast('⚠ This browser may not play that video. Try converting it to MP4 (H.264)', 6000);
    else if (momentKey !== key) toast('The video is on the screen you dropped it on', 4000);
    else toast('Video on the stage, paused: Space plays it', 3000);
  }

  /** Pictures and videos dropped on the stage or pasted: each goes on, a little apart, and the last is picked. */
  async function putFiles(files: (File | Blob)[], at?: StagePoint): Promise<void> {
    const key = momentKey;
    if (!key) return;
    if (addingOff) return hint(addingOff);
    let i = 0;
    for (const f of files) {
      try {
        const spot = at ? { x: at.x + i * 40, y: at.y + i * 40 } : undefined;
        // (Storing a big file takes a while, with nothing to show meanwhile: the toast after it takes this one's place.)
        if (f instanceof File && fileKind(f) === 'video' && f.size > 50 * 1024 * 1024) toast('Putting the video on the stage…', 60000);
        const { el, mayNotPlay } = await addStageFile(game, session, key, f, spot);
        landed(el, key, mayNotPlay);
        i++;
      } catch (err) {
        // (One window: the toast is on stream, so it doesn't name the file.)
        toast(dual ? (err instanceof Error ? err.message : String(err)) : 'That file isn’t a picture or video that can go on the stage', 4000);
      }
    }
  }

  function dropItems(e: DragEvent): void {
    // (A game file dropped here opens as one does anywhere: it isn't a picture or video.)
    if (isGameDrop(e)) return;
    e.preventDefault();
    void putFiles(Array.from(e.dataTransfer?.files ?? []), stagePoint(e));
  }

  /**
   * Ctrl+V with a picture copied: it goes on the stage (not while typing, nor with a window open over the game); with an
   * item copied (📋 Copy, Ctrl+C), a copy of it goes on this screen, where it was.
   */
  function onPaste(e: ClipboardEvent): void {
    if (!momentKey || app.pregame || app.editGame || isTextField(e.target) || (e.target instanceof Element && e.target.closest('[role="dialog"]'))) return;
    if (pastingOurs(e.clipboardData)) {
      e.preventDefault();
      return pasteOurs();
    }
    // (By type or by name: a copied .mkv often has no type.)
    const files = Array.from(e.clipboardData?.files ?? []).filter((f) => {
      const k = fileKind(f);
      return k === 'image' || k === 'video';
    });
    if (!files.length) return;
    e.preventDefault();
    void putFiles(files);
  }

  /** The items copied with 📋 Copy (or in the editor) pasted on this screen, the last one picked. */
  function pasteOurs(): void {
    if (!momentKey) return;
    if (addingOff) return hint(addingOff);
    const id = pasteItems(game, session, momentKey);
    if (id) stageSel.id = id;
  }

  /**
   * 📋 Paste a picture from the menu (📋 Paste with an item copied): the browser may ask first; where it can't read the
   * clipboard, Ctrl+V can. An item copied here goes on unless a picture was copied since.
   */
  async function pasteFromMenu(at?: StagePoint): Promise<void> {
    const ours = clipboard.elements.length > 0;
    try {
      let text = '';
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith('image/'));
        if (type) return void (await putFiles([await item.getType(type)], at));
        if (item.types.includes('text/plain')) text ||= await (await item.getType('text/plain')).text();
      }
      if (ours && (!text || text === clipboard.text)) return pasteOurs();
      toast('No picture copied: copy one first (or drop a picture or video file on the stage)', 4000);
    } catch {
      if (ours) return pasteOurs();
      toast('Couldn’t read the clipboard here: press Ctrl+V on the stage instead', 4000);
    }
  }

  const SHOW_IT = 'Show it to viewers first: in one window, viewers see what you edit';
  const SHOW_THEM = 'Show them to viewers first: in one window, viewers see the editor and everything in it';
  /** Covered, in one window: it isn't edited till it's shown (what's edited is on stream). */
  const keptCovered = (el: SlideElement | undefined): boolean => !dual && !!el && isCovered(el, session.reveals);

  // The audience window closed (one window now) with one of these open: what wouldn't open in one window goes, with the
  // same words. (Only as it closes: a cover put on in ⚙ Advanced edit later doesn't shut it.)
  $effect(() => {
    if (!dual) untrack(closeForOneWindow);
  });
  function closeForOneWindow(): void {
    // (A menu's lines were written for two windows: names, and editors that one window doesn't give.)
    closeMenu();
    if (picturePick) pictureDone();
    if (itemAsk?.what === 'words' && keptCovered(findItem(session, itemAsk.id)?.el)) {
      const { id } = itemAsk;
      itemAsk = null;
      toast(SHOW_IT, 4000);
      // (The keys go back to the text box that asked, as Cancel gives them, unless something else has them by then.)
      void tick().then(() => {
        const has = document.activeElement;
        if (!has || has === document.body) document.querySelector<HTMLElement>(`.play [data-stage-item="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
      });
    }
    const e = itemsEdit;
    if (!e) return;
    const el = e.id ? (e.placed ? placedAt(game, e.key, e.id) : findItem(session, e.id))?.el : undefined;
    const why = e.image
      ? keptCovered(el) && SHOW_IT
      : e.placed
        ? 'Closed the editor: in one window, viewers would see the names of the files in it'
        : (session.stageItems?.[e.key] ?? []).some(keptCovered) && SHOW_THEM;
    if (!why) return;
    itemsEdit = null;
    toast(why, 4000);
  }

  /**
   * Edit an item: a text box's words (asked in the panel), a picture in the picture editor. In one window a covered one
   * stays covered: what's edited is on stream.
   */
  function editItem(id: string): void {
    const el = findItem(session, id)?.el;
    if (!el || !momentKey) return;
    stageSel.id = id;
    if (keptCovered(el)) return void toast(SHOW_IT, 4000);
    if (el.kind === 'text') {
      hideControls = false;
      itemAsk = { what: 'words', id };
    } else if (el.kind === 'image') openItemsEdit(id, true);
    else openItemsEdit(id);
  }

  /**
   * The stage's items in the full editor (or, with `image`, one picture in the picture editor). In one window the full
   * editor shows every item kept with the one it opens for, on stream: none of them may still be covered, whichever way
   * it's opened (Enter, a double-click, the menu).
   */
  function openItemsEdit(id?: string, image = false): void {
    const key = id ? findItem(session, id)?.key : momentKey;
    if (!key) return;
    if (!image && (session.stageItems?.[key] ?? []).some(keptCovered)) return void toast(SHOW_THEM, 4000);
    itemsEdit = { key, id, image };
  }

  /** A stage video's (or sound's) row in Playing now, for its menu's ▶ Play / ⏸ Pause and ⏮ From the start. */
  function playingOf(id: string): { paused: boolean; toggle: () => void; restart: () => void } | null {
    const row = nowRows.find(([r]) => r === id)?.[1];
    if (!row) return null;
    return { paused: row.paused, toggle: () => mediaCommand({ el: id, op: 'toggle' }), restart: () => mediaCommand({ el: id, op: 'restart' }) };
  }

  function itemMenuAt(e: MouseEvent, id: string): void {
    stageSel.id = id;
    showMenu(
      e,
      itemMenu(session, id, momentKey, {
        edit: () => editItem(id),
        advanced: () => openItemsEdit(id),
        picked: (x) => (stageSel.id = x),
        copy: () => copyFromMenu((d) => copyItem(game, session, id, d)),
        playing: playingOf(id),
        make: withControls(() => {
          const el = findItem(session, id)?.el;
          return el ? stageItemToken(game, session, app.live, selected, el) : null;
        }),
      }),
    );
  }

  /**
   * The stage's 💠 Make it a token… (tokenfly.ts: null where viewers can't see the thing), bringing the controls back
   * first: its box is drawn in the 🏦 Bank's box on the tools row. (Not while a window covers the panel in one window: it
   * would open unseen under it, as Shift+B and ＋ Give a token… don't.)
   */
  function withControls(line: () => MenuItem | null): MenuItem | null {
    const item = line();
    return (
      item && {
        ...item,
        onclick: () => {
          if (check || panelWindow) return;
          hideControls = false;
          item.onclick();
        },
      }
    );
  }

  /**
   * When the slide on stage came up (prizes prizeShowing: another tile, slide or answer is another showing), so a
   * placed picture still on its way in isn't made a token before viewers see it (prizes prizeArrived).
   */
  const showingNow = $derived(prizeShowing(game, session, app.live));
  let showingAt = { on: '', at: 0 };
  $effect(() => {
    const on = showingNow;
    untrack(() => {
      if (on !== showingAt.on) showingAt = { on, at: Date.now() };
    });
  });
  /**
   * When each item of that slide began its entrance on the stage, as the prizes' clock has it (GiveRow): one hidden
   * outright, or words that type their letters, as it's uncovered, not as the slide came up.
   */
  const enteringNow = $derived(prizesEntering(game, session, app.live, true));
  let placedClock: PrizeClock = { on: '', at: {} };
  $effect(() => {
    const [on, ids] = [showingNow, enteringNow];
    untrack(() => (placedClock = prizeClock(placedClock, on, ids, Date.now())));
  });
  /**
   * Seconds item `id` has been on its way in on the stage (no slide of that kind: as long as can be; one the clock doesn't
   * time, not on that slide: since the slide came up).
   */
  const shownSecsFor = (id: string): number => {
    if (!showingNow) return Infinity;
    if (placedClock.on === showingNow && id in placedClock.at) return shownSecs(placedClock, showingNow, id, Date.now());
    return showingAt.on === showingNow ? (Date.now() - showingAt.at) / 1000 : 0;
  };

  // ---------- Pictures placed in the editor (a slide's, the board's), changed during the game ----------

  /** The slide's (or the board's) items placed in the editor, on stage now; those the host unlocked to move. */
  const placedNow = $derived(momentKey ? (slideHolder(game, momentKey)?.get() ?? []) : []);
  const looseNow = $derived(placedNow.filter((x) => placedPicture(x) && !!session.looseEls?.[x.id]));
  // What's picked is on stage now (one of the stage's own, or a picture unlocked here), else nothing is.
  $effect(() => {
    const id = stageSel.id;
    if (id && !itemsNow.some((x) => x.id === id) && !looseNow.some((x) => x.id === id)) untrack(() => unpick());
  });

  /**
   * The picture placed in the editor under a right-click: its handles (unlocked), its spot on the slide, or on the board
   * (by where it is: one under the tiles, or that clicks go through, has nothing to click). `texts`: a text box placed
   * there instead (for 💠 Make it a token…, the one line such a box has: HOST-UX-SPEC 2.6).
   */
  function placedUnder(e: MouseEvent, texts = false): string | undefined {
    const t = e.target instanceof Element ? e.target : null;
    const kind = (x: SlideElement) => (texts ? x.kind === 'text' : placedPicture(x));
    const ok = (id: string | undefined) => (id && placedNow.some((x) => x.id === id && kind(x)) ? id : undefined);
    const byHit = ok(t?.closest<HTMLElement>('[data-placed-item]')?.dataset.placedItem);
    if (byHit) return byHit;
    const onSlide = ok(t?.closest<HTMLElement>('.slide-area [data-el]')?.dataset.el);
    if (onSlide) return onSlide;
    // (A picture under another item on the slide, a text box over it say: the topmost picture under the pointer.)
    if (!byMenuKey && !isBoardMoment(momentKey))
      for (const n of document.elementsFromPoint(e.clientX, e.clientY)) {
        const id = ok(
          (n as HTMLElement).closest?.<HTMLElement>('.slide-area [data-el], [data-placed-item]')?.dataset.el ?? (n as HTMLElement).dataset?.placedItem,
        );
        if (id) return id;
      }
    if (!isBoardMoment(momentKey) || byMenuKey) return undefined;
    const p = boardPoint(e);
    if (!p) return undefined;
    return [...placedNow]
      .filter(kind)
      .sort((a, b) => b.zIndex - a.zIndex)
      .find((x) => pointInBox(x, p))?.id;
  }

  /** A placed picture's group of the menu. */
  function placedEntries(id: string): MenuEntry[] {
    const key = momentKey;
    if (!key) return [];
    // (Unlocked, the right-click picks it, as a stage item's does: Delete takes it off, as its line says.)
    const loose = looseNow.some((x) => x.id === id);
    if (loose) stageSel.id = id;
    return placedMenu(session, game, key, id, {
      picked: loose,
      edit: () => editPlaced(id),
      // (In one window the full editor's layers would name the slide's files, on stream: the picture editor only.)
      advanced: dual ? () => (itemsEdit = { key, placed: true }) : undefined,
      make: withControls(() => placedToken(game, session, app.live, selected, key, id, shownSecsFor(id))),
    });
  }

  /** The picture editor on a placed picture (in one window, not while it's covered: it's on stream). */
  function editPlaced(id: string): void {
    const key = momentKey;
    const el = key ? placedAt(game, key, id)?.el : undefined;
    if (!key || !el) return;
    if (keptCovered(el)) return void toast(SHOW_IT, 4000);
    itemsEdit = { key, id, image: true, placed: true };
  }

  /** A stage item or an unlocked placed picture is picked, and on the stage now (so Esc puts it down: itemKey). */
  function itemPicked(): boolean {
    const id = stageSel.id;
    return !!id && (itemsNow.some((x) => x.id === id) || (!!momentKey && looseNow.some((x) => x.id === id)));
  }

  /** The picked item's keys: Esc puts it down, Delete takes it off, Enter edits it, Ctrl+D copies it, the arrows move it. */
  function itemKey(e: KeyboardEvent): boolean {
    const id = stageSel.id;
    // A picture placed in the editor, unlocked: its keys are as an item's (but no Ctrl+D).
    const placed = !!id && !!momentKey && looseNow.some((x) => x.id === id);
    // (Only one on the stage now: one picked a moment ago on another, a file still loading then, isn't.)
    if (!id || (!placed && !itemsNow.some((x) => x.id === id))) return (unpick(), false);
    const k = e.key;
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
    const t = e.target instanceof Element ? e.target : null;
    // A held key is one press (a held Ctrl+D would fill the stage with copies): only the arrows repeat.
    if (e.repeat && !k.startsWith('Arrow')) return (e.preventDefault(), true);
    if (k === 'Escape' && plain && !e.shiftKey) {
      e.preventDefault();
      unpick();
      return true;
    }
    if ((k === 'Delete' || k === 'Backspace') && plain) {
      e.preventDefault();
      if (placed) deletePlaced(session, game, momentKey!, id);
      else deleteItem(session, id);
      unpick();
      return true;
    }
    // (Enter awards with players picked, and presses the tile or button the keys are on.)
    if (k === 'Enter' && plain && !e.shiftKey && !selected.length && !t?.closest('button, [role="button"], .tile')) {
      e.preventDefault();
      if (placed) editPlaced(id);
      else editItem(id);
      return true;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && k.toLowerCase() === 'd' && !placed) {
      e.preventDefault();
      stageSel.id = duplicate(session, id, momentKey);
      return true;
    }
    // Ctrl+C: copied, to paste on another screen with Ctrl+V (not with some text selected: that's the browser's copy).
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && k.toLowerCase() === 'c' && !placed && !window.getSelection()?.toString()) {
      e.preventDefault();
      copyFromMenu((d) => copyItem(game, session, id, d));
      return true;
    }
    // Space: a picked video's or sound's own, wherever the keys are (a tile keeps them after its clue closes, and Space
    // there would open it: the toast as it landed said "Space plays it").
    if (k === ' ' && plain && !e.shiftKey) {
      const m = firstMedia();
      if (m?.[0] === id) {
        e.preventDefault();
        mediaCommand({ el: id, op: 'toggle' });
        return true;
      }
    }
    const arrow: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    // (With a video or sound on screen the arrows seek it, as ever.)
    if (arrow[k] && plain && !firstMedia()) {
      e.preventDefault();
      const by = e.shiftKey ? 50 : 10;
      const last = session.actionLog?.at(-1)?.id;
      if (placed) nudgePlaced(session, game, momentKey!, id, arrow[k][0] * by, arrow[k][1] * by);
      else nudgeItem(session, id, arrow[k][0] * by, arrow[k][1] * by);
      foldNudge(id, e.repeat, last);
      return true;
    }
    nudgeRun = null;
    return false;
  }

  /** A held arrow key's run: the item and the step its first press made. */
  let nudgeRun: { id: string; step: string } | null = null;
  /**
   * A held arrow key is one step: each repeat's step folds into the first press's, which already holds where the item
   * was (Ctrl+Z puts it back there at once, and a long hold doesn't push the rest of the undo history out).
   */
  function foldNudge(id: string, repeat: boolean, last: string | undefined): void {
    const log = session.actionLog;
    const now = log?.at(-1);
    // (Nothing moved: at the stage's edge.)
    if (!log || !now || now.id === last) return;
    const prev = log.at(-2);
    const run = nudgeRun;
    const keysOf = (before: string) => Object.keys(JSON.parse(before) as object);
    if (repeat && run?.id === id && prev?.id === run.step && !now.score && keysOf(now.before).every((x) => keysOf(prev.before).includes(x))) log.pop();
    else nudgeRun = { id, step: now.id };
  }

  // ---------- The stage's menu: the moment's own (see host/stagemenu.ts) ----------

  /** What the host panel's boxes add to the stage's menu (its own items there; not while the controls are hidden). */
  let boxMenu = $state<(() => StageItem[]) | null>(null);

  /**
   * ↶ Undo · ↷ Redo and ⬛ Be right back, in every moment. (One window: neither names its step, as it's on stream.) The
   * countdown too where the moment's own actions don't have it (the board, a round's title card, Game over…): the
   * status line has ⏱️ only where a clock fits, so T and this menu start one anywhere.
   */
  function standingItems(m: Moment): (StageItem | StageRow)[] {
    return [
      ...(m.steps.some((it) => it.id === 'clock') ? [] : [clockItem()]),
      // (One line: ↷ Redo brings back the step Ctrl+Z took back. In one window, where viewers see it, neither names it.)
      {
        id: 'undoredo',
        row: '',
        items: [
          { label: '↶ Undo', keys: 'Ctrl+Z', disabled: !undoText, ...(dual && undoText ? { hint: `Undo: ${undoText}` } : {}), onclick: doUndo },
          { label: '↷ Redo', keys: 'Ctrl+Y', disabled: !redoText, ...(dual && redoText ? { hint: `Redo: ${redoText}` } : {}), onclick: doRedo },
        ],
      },
      { id: 'cover', label: app.live.cover ? '▶ Back on' : '⬛ Be right back', keys: 'K', onclick: () => (app.live.cover = !app.live.cover) },
    ];
  }

  /** The countdown, as T does it: start it, or pause or go on with the one up. */
  function clockItem(): StageItem {
    const t = app.live.timer;
    const label = t && !t.expired ? (t.startedAt === null ? '▶ Go on with the countdown' : '⏸️ Pause the countdown') : '⏱️ Start the countdown';
    return { id: 'clock', label, keys: 'T', onclick: () => clockKey(false) };
  }

  /** ↩ Put back (keep tile): greyed once points were given for the clue (Undo them first). */
  function putBackItem(keys: string): StageItem {
    const blocked = !!info && (!ownPlayers(session)?.setup || (!!partner && Object.keys(partnerMarks).length > 0)) && clueScored(session, info.clue.id);
    return {
      id: 'putback',
      label: VERBS.putBack.label,
      keys,
      disabled: blocked,
      ...(blocked ? { hint: 'Points were given for this clue: undo them first, or use ▦ Done ▶ board' } : {}),
      onclick: cancelClue,
    };
  }

  /**
   * An open clue's own actions once its question is up: the slide before, the answer at once (R: while it's the blue
   * button's step, that's the one), the buzzers, the countdown. The next slide is the blue button's.
   */
  function clueSteps(): StageItem[] {
    if (!info) return [];
    const out: StageItem[] = [];
    if (tie.length && buzzing)
      out.push({ id: 'rolltie', label: VERBS.rollForIt.label, keys: VERBS.rollForIt.key, hint: VERBS.rollForIt.title, onclick: rollTie });
    const pos = slidePosition(session, game);
    if (pos)
      out.push({ id: 'slide-', label: VERBS.prevSlide.label, keys: 'Shift+N', disabled: answerShowing(session) || pos.at <= 1, onclick: () => slideStep(-1) });
    if (!answerless(info.clue)) {
      const first = toolFirst ? `Close the ${info.clue.type === 'dice' ? 'dice' : 'wheel'} first: the question’s next` : undefined;
      out.push({
        id: 'reveal',
        label: session.revealed ? VERBS.hide.label : VERBS.reveal.label,
        keys: 'R',
        disabled: !!first,
        ...(first ? { hint: first } : {}),
        onclick: revealToggle,
      });
    }
    if (buzzing)
      out.push({
        id: 'buzzers',
        label: VERBS.openBuzzers.label,
        keys: 'U',
        hint: VERBS.openBuzzers.title,
        disabled: buzz.phase !== 'closed' || session.revealed,
        onclick: () => openBuzzers(),
      });
    out.push(clockItem());
    return out;
  }

  /**
   * A wheel, dice, a pop-up or the scores on screen (not a partner clue's wheel: its box has it). Putting it away is the
   * blue button's step (Show question ▶, ▦ Done ▶ board, Next ▶): only a question pop-up keeps ✕ Close until its
   * answer is up (it goes unseen), and a shop its ✕ Close shop.
   */
  /** A question pop-up (Session.asked): 👁 Reveal answer (R), and ✕ Close before it (Esc). Next ▶ is the blue button's. */
  function askedMoment(a: AskedQuestion): Moment {
    return {
      heading: askedHead(a, dual),
      steps: [
        // (Several question slides: the one before, Shift+N.)
        ...(askedPosition(a)
          ? [{ id: 'slide-', label: VERBS.prevSlide.label, keys: 'Shift+N', disabled: !!a.revealed || askedPosition(a)!.at <= 1, onclick: () => slideStep(-1) }]
          : []),
        { id: 'reveal', label: a.revealed ? VERBS.hide.label : VERBS.reveal.label, keys: 'R', onclick: revealToggle },
      ],
      exits: a.revealed
        ? []
        : [{ id: 'close', label: VERBS.closeToolBox.label, keys: 'Esc', hint: 'The question goes, its answer unseen', onclick: () => closeOverlay() }],
    };
  }

  function toolMoment(o: NonNullable<Live['overlay']>): Moment {
    const busy = toolGoing();
    const tile = !!info && tileToolUp(app.live, info.clue);
    const steps: StageItem[] = [];
    let heading = '';
    if (o.kind === 'wheel') {
      heading = `🎡 ${o.name}`;
      const spent = wheelSpentUp(o, session, game);
      steps.push({
        id: 'spin',
        label: (!o.spin ? VERBS.spin : VERBS.spinAgain).label,
        keys: 'W',
        disabled: busy || spent,
        ...(spent ? { hint: 'Every slice has landed: Restore them to spin again' } : {}),
        onclick: wKey,
      });
    } else if (o.kind === 'dice') {
      heading = `🎲 ${o.name}`;
      steps.push({
        id: 'roll',
        label: (o.roll ? VERBS.rollAgain : VERBS.roll).label,
        keys: 'D',
        disabled: busy,
        onclick: () => rollDice(app.live, session, o.preset, o.mover, true),
      });
    } else if (o.kind === 'popup') {
      // (A 💬 Talk's title is its object's name: one window's is masked while it's a secret, as the box's is.)
      heading = `🖼️ ${talkTitle(game, session, o, !dual)}`;
    } else if (o.kind === 'rolloff') heading = rollOffHeading(o.purpose, session.phase);
    else if (o.kind === 'scoreboard') heading = '📊 Standings on screen';
    else if (o.kind === 'sheet') heading = `📺 ${playerName(session, o.playerId)}’s sheet`;
    else if (o.kind === 'shop') heading = `🛒 ${game.shops?.find((s) => s.id === o.shopId)?.name ?? 'Shop'}`;
    const close: StageItem[] = o.kind === 'shop' ? [{ id: 'close', label: '✕ Close shop', keys: 'Esc', onclick: () => (app.live.overlay = null) }] : [];
    return { heading, steps, exits: tile ? [...close, putBackItem('Shift+Esc')] : close };
  }

  /**
   * A 🤝 partner clue: PARTNER UP!'s choices, then its question's. Show question ▶ (Next ▶ while its wheel is up) is the
   * blue button's step.
   */
  function partnerMoment(s: NonNullable<typeof partner>): Moment {
    const heading = `🤝 Partner clue · ${info ? tileHere(info.clue.id) : ''}`;
    if (s.stage === 'pick') {
      // (Shift+Esc, as the box's ↩ Put back and the check show it; Esc puts it back too while the wheel's away.)
      const exits = [putBackItem('Shift+Esc')];
      // Who picked it, by their number.
      if (!s.pickerId)
        return {
          heading,
          steps: session.players.map((p, i) => ({
            id: `picker:${p.id}`,
            label: `★ ${p.name} picked it`,
            keys: i < 9 ? String(i + 1) : undefined,
            onclick: () => partnerNumber(i + 1),
          })),
          exits,
        };
      const going = toolGoing();
      const up = toolOverlay(app.live);
      const member = describerWanted() || (up?.kind === 'wheel' && !!up.members);
      const candidates = partnerCandidates(session, s);
      // Sides: each player as their chip does it (the box's own items take these places), and no wheel with everyone
      // against the picker.
      if (sidesOn(s)) {
        const pickerName = playerName(session, s.pickerId);
        const moves = session.players
          .filter((p) => p.id !== s.pickerId)
          .map((p): StageItem => {
            const n = session.players.indexOf(p) + 1;
            return {
              id: `side:${p.id}`,
              label: sideMoveLabel(s, p.id, p.name, pickerName),
              // (Their number while it does this: not while the wheel turns.)
              keys: n && n <= 9 && !going ? String(n) : undefined,
              disabled: going,
              onclick: () => partnerNumber(n),
            };
          });
        const wheel: StageItem[] =
          s.sides === 'everyone'
            ? []
            : [
                {
                  id: 'spin',
                  label: (s.partnerId ? (s.how === 'only' ? VERBS.spinAnyway : VERBS.spinAgain) : VERBS.partnerSpin).label,
                  keys: 'W',
                  disabled: going || !candidates.length,
                  onclick: partnerSpin,
                },
              ];
        return { heading, steps: [...wheel, ...moves], exits };
      }
      const spin: StageItem = member
        ? { id: 'describer', label: VERBS.describerSpin.label, keys: 'W', disabled: going, onclick: memberSpin }
        : {
            id: 'spin',
            label: (s.partnerId ? (s.how === 'only' ? VERBS.spinAnyway : VERBS.spinAgain) : VERBS.partnerSpin).label,
            keys: 'W',
            disabled: going || !candidates.length,
            onclick: partnerSpin,
          };
      const picks = candidates.map((p): StageItem => {
        const n = session.players.indexOf(p) + 1;
        return {
          id: `partner:${p.id}`,
          label: partnerChoiceLabel(p.name, p.id === s.pickerId),
          // (Their number while it does this: not while the wheel turns, nor for the partner already.)
          keys: n && n <= 9 && !going && s.partnerId !== p.id ? String(n) : undefined,
          disabled: going || s.partnerId === p.id,
          onclick: () => partnerNumber(n),
        };
      });
      return { heading, steps: [spin, ...picks], exits };
    }
    // The question up: the cards, the verdict, then the clue's own.
    const steps: StageItem[] = [];
    const judged = partnerJudged;
    if (s.stage === 'distribute' && !judged && !session.revealed) {
      const unsent = unsentCards();
      const go = (t: Session) => sendCards(t, t.partner!, unsent);
      const full = unsent.length > 0 && roomCardsFull(game, session, go);
      const running = !!app.live.timer && app.live.timer.startedAt !== null && !app.live.timer.expired;
      const t = app.live.timer;
      const secs =
        t && !t.expired && t.startedAt === null
          ? Math.max(1, Math.ceil(timerRemaining(t)))
          : timerSeconds || clueTimer() || game.settings.defaultTimerSeconds || 30;
      const verb = unsent.length ? (running ? VERBS.sendCards : VERBS.sendAndStart) : VERBS.startClock(secs);
      steps.push({
        id: 'hand',
        label: verb.label,
        keys: 'Enter',
        disabled: full,
        ...(full ? { hint: cardsFullText(game, session, go) } : {}),
        onclick: partnerClock,
      });
    }
    const live = s.stage === 'live' && !judged;
    const steal = !!partnerSteal(session);
    // (Each for themselves: a ✔ for each of the others not marked yet, by name.)
    const rivalWon = rivalsOn(s) && rivalIds(s).some((x) => partnerMarks[x]?.right);
    if (rivalsOn(s))
      for (const id of rivalIds(s).filter((x) => !partnerMarks[x]))
        steps.push({ id: `got:${id}`, label: `✔ ${playerName(session, id)} got it`, disabled: judged || steal, onclick: () => partnerJudge(true, id) });
    if (!rivalsOn(s) || rivalWon)
      steps.push({ id: 'got', label: VERBS.gotIt.label, keys: live ? 'Enter' : undefined, disabled: judged || steal, onclick: () => partnerJudge(true) });
    steps.push(
      { id: 'missed', label: VERBS.missed.label, keys: live ? 'Shift+Enter' : undefined, disabled: judged || steal, onclick: () => partnerJudge(false) },
      ...clueSteps(),
    );
    return { heading, steps, exits: [doneItem(), putBackItem('Shift+Esc')] };
  }

  /**
   * ▦ Done ▶ board as a way out (while the blue button is still 👁 Reveal answer or a slide): it asks as the blue one would.
   * Esc's tag only while Esc does this (escClue): before the answer, with no points or 💠 prize given, Esc puts the tile back.
   */
  function doneItem(): StageItem {
    const esc = escIsDone();
    return {
      id: 'done',
      label: VERBS.done.label,
      ...(esc ? { keys: 'Esc' } : {}),
      hint: `Back to the board, the tile used (asking first when something’s left${esc ? ': Esc closes at once' : ''})`,
      onclick: () => doneSkip('menu'),
    };
  }

  /** Esc now closes the clue, its tile used (escClue's back()), and not something before it or ↩ Put back's job. */
  function escIsDone(): boolean {
    const id = info?.clue.id;
    if (session.phase !== 'clue' || !id || !session.currentClue) return false;
    if (app.live.coverCode || showLog || app.live.overlay || askedUp(session) || session.deal?.shown || boxNext.on || rpgObject || bgSpace) return false;
    // (A stage item picked, or a placed picture: Esc puts it down first, itemKey's.)
    if (itemPicked()) return false;
    return !ownPlayers(session)?.setup && (session.revealed || clueScored(session, id) || prizeGivenHere(session, id));
  }

  /**
   * The Final, from its wagers to its reveals. Its next step (Show question ▶, its slides, 👁 Reveal answer, Start player
   * reveals ▶, Show their answer ▶ / Show their wager ▶ / Next player ▶, 🏆 Results ▶) is the blue button's.
   */
  function finalMoment(): Moment {
    const round = finalRound;
    const f = session.final;
    const tile = wagerTile(session, game);
    const heading = tile ? wagerTitle(game, session, tile.ref, dual) : round ? finalName(round) : 'Final';
    if (!f) return { heading, steps: [] };
    const noun = pregameTeams ? 'team' : 'player';
    const step = session.finalStep ?? 'wagers';
    if (step === 'wagers' || step === 'answer') return { heading, steps: [] };
    if (step === 'question') {
      const pos = slidePosition(session, game);
      return {
        heading,
        steps: [
          ...(pos ? [{ id: 'slide-', label: VERBS.prevSlide.label, keys: 'Shift+N', disabled: pos.at <= 1, onclick: () => slideStep(-1) }] : []),
          // (R: the answer at once, its slides left or not.)
          { id: 'reveal', label: VERBS.reveal.label, keys: 'R', onclick: revealToggle },
          clockItem(),
        ],
      };
    }
    // The reveals: N shows the spotlit one's answer, then their wager; Enter / C or Shift+Enter / X judge them; then the next one.
    const cur = f.current && f.order.includes(f.current) ? f.current : undefined;
    const judge = !!cur && !f.results[cur] && hasWager(f, cur);
    return {
      heading,
      steps: [
        { id: 'prev', label: `◀ ${noun === 'team' ? 'Team' : 'Player'} before`, keys: 'Shift+N', onclick: () => nKey(true) },
        { id: 'right', label: '✔ Right', keys: 'Enter / C', disabled: !judge, onclick: () => finalJudgeKey(true) },
        { id: 'wrong', label: '✘ Wrong', keys: 'Shift+Enter / X', disabled: !judge, onclick: () => finalJudgeKey(false) },
      ],
    };
  }

  /** A board game's turn, as its keys go: D, Enter, Shift+N, E (N is the blue button's Next turn ▶). */
  function boardMoment(): Moment {
    const { round } = boardNow(game, session);
    const heading = round?.name ?? '';
    if (boardEdit.on) return { heading, steps: [{ id: 'edit', label: VERBS.doneEditing.label, keys: 'Esc', onclick: () => setEditing(false) }] };
    const wheel = round?.mode === 'boardgame' && round.mover.kind === 'wheel';
    return {
      heading,
      steps: [
        ...(round?.mode === 'boardgame' && round.mover.kind !== 'step'
          ? [{ id: 'roll', label: (wheel ? VERBS.boardSpin : VERBS.boardRoll).label, keys: 'D', onclick: moveRoll }]
          : []),
        {
          id: 'move',
          label: bgSteps ? VERBS.move(bgSteps).label : '▶ Move',
          keys: 'Enter',
          // (One space a turn: Enter takes the way on, or says which ways there are.)
          ...(!bgSteps && round?.mode === 'boardgame' && round.mover.kind !== 'step'
            ? { disabled: true, hint: `${wheel ? 'Spin' : 'Roll'} first${keyNote('D')}, or type the steps` }
            : {}),
          onclick: () => void boardEnter(),
        },
        { id: 'turn-', label: VERBS.prevTurn.label, keys: 'Shift+N', onclick: () => nKey(true) },
        { id: 'edit', label: '✎ Edit board', keys: 'E', onclick: () => ((hideControls = false), setEditing(true)) },
      ],
    };
  }

  /** An RPG round's own items (`at`: where on the stage it was right-clicked, for text put there). */
  function rpgItems(at?: StagePoint): StageItem[] {
    const { st } = rpgNow(game, session);
    if (!st) return [];
    const ref = at?.screen ?? focusRef(st);
    const here = ref ? everythingOn(game, session, ref, !dual) : { players: [], objects: [] };
    return [
      ...selectItems({ players: here.players.length, objects: here.objects.length }, boxNextDrag, () => selectAllHere(at)),
      // The host panel asks for the text (with the controls hidden, they come back for it).
      ...(at ? [{ label: '🔤 Text here…', onclick: () => ((hideControls = false), (rpgAsk = { what: 'text', at })) }] : []),
      { label: '🗺️ Full map (jump anywhere)', keys: 'J', onclick: () => (rpgMap = true) },
      { label: st.mapShown ? '🗺️ Hide the map from viewers' : '🗺️ Show the map to viewers', keys: 'V', onclick: () => toggleMap(game, session) },
      { label: '🚩 Regroup', keys: 'G', onclick: regroupKey },
    ];
  }

  /**
   * The stage menu's first item: the blue button's step (goon.ts), as N does it, asking first when something's left (the
   * check); greyed only while something plays out. None where there's no blue button.
   */
  function mainItem(): StageItem | undefined {
    const st = mainNow;
    if (!st) return undefined;
    const first = leftMain[0]?.text;
    const hint = st.busy ?? [st.verb.title, first ? `first: ${first}` : ''].filter(Boolean).join(' · ');
    return {
      id: 'main',
      label: st.verb.label,
      ...(st.key ? { keys: 'N' } : {}),
      ...(st.busy ? { disabled: true } : {}),
      ...(hint ? { hint } : {}),
      onclick: () => goOn('menu', st),
    };
  }

  /** The moment on screen: its heading, its own actions as the keys do them, its ways out (the blue button's step: mainItem). */
  function momentMenu(at?: StagePoint): Moment {
    const round = game.rounds[session.currentRound];
    const here = round ? (isFinal(round) ? finalName(round) : roundName(round, session.currentRound)) : '';
    // (The intro's next step is the blue button's.)
    if (session.intro) return { heading: here, steps: [{ id: 'skipintro', label: VERBS.skipIntro.label, onclick: () => skipIntro(session) }] };
    const o = app.live.overlay;
    const { round: bg, bs } = boardNow(game, session);
    const mover = !!bg && !!bs && !!o && moverResult(game, bg, o) !== null;
    if (o && !(o.kind === 'wheel' && o.partnerFor) && !mover && !(o.kind === 'dice' && o.mover)) return toolMoment(o);
    const asked = askedUp(session);
    if (asked && !o) return askedMoment(asked);
    if (partner) return partnerMoment(partner);
    // A Daily Double's splash: who picked it and the wager are typed in its box; Show question ▶ is the blue button's (with
    // one missing, the keys go to the Wager box).
    if (session.phase === 'clue' && info && session.dd?.stage === 'splash')
      return { heading: `⭐ Daily Double · ${clueNameHere(game, session, session.currentClue!, dual)}`, steps: [], exits: [putBackItem('Esc')] };
    if (session.phase === 'clue' && info)
      return {
        heading: `${session.dd ? '⭐ Daily Double · ' : ''}${clueNameHere(game, session, session.currentClue!, dual)}`,
        steps: clueSteps(),
        exits: [doneItem(), putBackItem('Shift+Esc')],
      };
    // (A played-out board's Next: <round> ▶ is the blue button's; with clues left, the round's own ▶ asks in the strip.)
    if (session.phase === 'board') return { heading: here, steps: [] };
    if (session.phase === 'slides') {
      // (The next slide, then the next round, are the blue button's.)
      const pos = slidePosition(session, game);
      return {
        heading: here,
        steps: [{ id: 'slide-', label: VERBS.prevSlide.label, keys: 'Shift+N', disabled: !pos || pos.at <= 1, onclick: () => slideStep(-1) }],
      };
    }
    if (session.phase === 'final') return finalMoment();
    if (session.phase === 'tiebreaker') {
      const pos = slidePosition(session, game);
      const shown = answerShowing(session);
      // (Who won, as the panel's 🏆 row: the tied players only.)
      const tied = tiedForFirst(session);
      return {
        heading: 'Tiebreaker',
        steps: [
          ...(pos ? [{ id: 'slide-', label: VERBS.prevSlide.label, keys: 'Shift+N', disabled: shown || pos.at <= 1, onclick: () => slideStep(-1) }] : []),
          { id: 'reveal', label: shown ? VERBS.hide.label : VERBS.reveal.label, keys: 'R', onclick: revealToggle },
          ...(tied.length >= 2 ? tied.map((p): StageItem => ({ id: `tbwin:${p.id}`, label: `🏆 ${p.name} won`, onclick: () => tiebreakWin(1, [p.id]) })) : []),
          clockItem(),
        ],
        // (Before the answer, a skip; through the check: nobody has won it yet, it asks first.)
        exits: [{ id: 'done', label: FLOW.backToResults.label, onclick: () => doneSkip('menu') }],
      };
    }
    if (session.phase === 'end') {
      const ties = coWinnersHold(session) ? [] : tiedLeaders(session);
      if (!ties.length) return { heading: 'Game over', steps: [] };
      const ready = !!game.tiebreaker && !questionSlides(game.tiebreaker).every(blankSlide);
      return {
        heading: 'Game over · tie for first',
        steps: [
          { id: 'tbclue', label: VERBS.tiebreakerClue.label, disabled: !ready, onclick: tiebreaker },
          {
            id: 'rolloff',
            label: VERBS.rollOff.label,
            keys: 'O',
            onclick: () =>
              rolloff(
                ties.map((p) => p.id),
                game.settings.rollOffDie || 20,
                'tiebreak',
              ),
          },
          {
            id: 'cowinners',
            label: VERBS.coWinners.label,
            onclick: () => {
              logged(session, 'Co-winners declared', () => (session.coWinners = ties.map((p) => p.id)));
              winnerCue();
            },
          },
        ],
      };
    }
    if (session.phase === 'boardgame') return boardMoment();
    if (session.phase === 'rpg') return { heading: here, steps: rpgItems(at) };
    return { heading: here, steps: [] };
  }

  /**
   * The moment's menu (a right-click on the stage, Shift+F10 on the main button or the stage, a long press): the blue
   * button's step first (N, through the check), then the moment's own actions as the keys do them, with what the boxes
   * open add, then ↶ Undo and ⬛ Be right back.
   */
  function momentMenuAt(e: MouseEvent, at?: StagePoint, lead: MenuEntry[] = [], tail: MenuEntry[] = []): void {
    // (With the check open, the moment waits on it: the menu doesn't open, the check flashes, as a click does.)
    if (check) {
      e.preventDefault();
      return flashCheck(CHECK.answerFirst);
    }
    const m = momentMenu(at);
    // (`lead`: what was right-clicked, a group of its own before the moment's. `tail`: one after it, so the blue button's
    // line stays first: the words under the click.)
    showMenu(e, [
      ...lead,
      ...(lead.length ? [{ sep: true } as const] : []),
      ...stageMenuOf({ ...m, main: mainItem() }, hideControls ? [] : (boxMenu?.() ?? []), standingItems(m), stageAddItems(at)),
      ...(tail.length ? [{ sep: true } as const, ...tail] : []),
    ]);
  }

  /**
   * A right-click anywhere in the host's window: on a player, their menu; on the main button, a box's step button or a
   * clue's row of buttons, the moment's (the stage's own come first: see stageMenu).
   */
  function hostMenu(e: MouseEvent): void {
    if (e.defaultPrevented || browserMenuFits(e.target, getSelection())) return;
    const t = e.target instanceof Element ? e.target : null;
    // (A player's token on a plate or the stats strip: its own menu before theirs.)
    const tokenItems = tokenMenuAt(t);
    if (tokenItems) return showMenu(e, tokenItems);
    if (t?.closest('[data-player-id]')) return playerMenuAt(e);
    if (t?.closest('.panel :is([data-next], [data-next-also], [data-step], [data-flow])')) momentMenuAt(e);
  }

  function stageMenu(e: MouseEvent): void {
    if (e.defaultPrevented || browserMenuFits(e.target, getSelection())) return;
    const t = e.target as HTMLElement;
    const objId = t.closest<HTMLElement>('[data-object]')?.dataset.object;
    const playerId = t.closest<HTMLElement>('[data-player-id]')?.dataset.playerId;
    const spaceId = t.closest<HTMLElement>('[data-space]')?.dataset.space;
    // A player's token on their score plate or their card on the stats strip: its token menu (− 1 · ＋ 1 · ✎ Set…, ▶
    // Spend…), asking in the panel's strip, before their own menu.
    const tokenItems = tokenMenuAt(t);
    if (tokenItems) return showMenu(e, tokenItems);
    if (playerId && session.players.some((p) => p.id === playerId)) return playerMenuAt(e);
    // A game's or opponent's token on the score bar: − 1, ＋ 1, ✎ Set… (asked in the panel's strip), 👁 Hide from the plates.
    const counterId = t.closest<HTMLElement>('[data-game-plate]')?.dataset.gamePlate;
    const counter = counterId ? tokenOf(game, session, counterId) : undefined;
    if (counter) {
      const items = tokenMenuFor(counter, GAME_OWNER);
      if (items.length) return showMenu(e, items);
    }
    // A ware in the shop on the stage: buy it for someone, or change its stock (asked in the shop's box).
    const ware = t.closest<HTMLElement>('[data-ware]')?.dataset.ware;
    const shop = app.live.overlay?.kind === 'shop' ? app.live.overlay : undefined;
    if (ware && shop)
      return showMenu(e, wareMenu(game, session, shop, selected, ware, { stock: () => ((hideControls = false), (stockAsk.item = ware)), oneWindow: !dual }));
    // A picture or text box the host put on the stage: its own menu. A slide's covered item: uncover it.
    const itemId = t.closest<HTMLElement>('[data-stage-item]')?.dataset.stageItem;
    if (itemId && momentKey) return itemMenuAt(e, itemId);
    // A picture placed in the editor (a slide's, or the board's): its own group, heading the moment's menu (its Reveal and
    // Done stay there, however big the picture). Any other covered item: uncover it, likewise.
    const placedId = momentKey ? placedUnder(e) : undefined;
    if (placedId) return momentMenuAt(e, byMenuKey ? undefined : stagePoint(e), placedEntries(placedId));
    // A text box placed in the editor that viewers see: 💠 Make it a token…, after the moment's menu (a question's words
    // are where the stage is right-clicked most: the blue button's line stays first). A covered one: its cover's line, and
    // so is any covered item's cover, even over words viewers see.
    const textId = momentKey && !t.closest('[data-uncover]') ? placedUnder(e, true) : undefined;
    const textLine = textId && momentKey ? withControls(() => placedToken(game, session, app.live, selected, momentKey!, textId, shownSecsFor(textId))) : null;
    if (textLine)
      return momentMenuAt(
        e,
        byMenuKey ? undefined : stagePoint(e),
        [],
        [{ heading: isBoardMoment(momentKey) ? '🔤 Words on the board' : '🔤 Words on the slide' }, textLine],
      );
    const coverId = t.closest<HTMLElement>('[data-uncover]')?.dataset.uncover;
    if (coverId && momentKey)
      return momentMenuAt(e, byMenuKey ? undefined : stagePoint(e), [
        { heading: '🙈 A covered item' },
        { label: '👁 Show to viewers', onclick: () => uncoverOne(coverId) },
      ]);
    if (session.phase === 'rpg') {
      const { st } = rpgNow(game, session);
      if (!st) return;
      if (objId) {
        // Removed: its card closes, as with the Delete key. Its card's buttons come first, run as from its card.
        const closed = () => rpgObject === objId && (rpgObject = null);
        const removed = (text: string) => (toast(text, 3000), closed());
        const found = objectAt(game, session, objId);
        return showMenu(
          e,
          objectMenu(game, session, objId, {
            oneWindow: !dual,
            cardOpen: rpgObject === objId,
            run: { live: app.live, selected, teams: buzzerOn(game.settings) && teamsOn(game.settings) },
            open: () => ((hideControls = false), (rpgObject = objId)),
            edit: found ? () => ((hideControls = false), editScreen(found.st, found.screen)) : undefined,
            closed,
            removed,
            make: withControls(() => objectToken(game, session, app.live, selected, objId)),
          }),
        );
      }
      // A picture or text box with no name or class that viewers see (its own click target, for this alone): 💠 Make it
      // a token…, heading the moment's menu (HOST-UX-SPEC 2.6). It stays on the map, as scenery. A hidden one has none.
      const thingId = t.closest<HTMLElement>('[data-thing]')?.dataset.thing;
      const thingLine = thingId ? withControls(() => thingToken(game, session, app.live, selected, thingId)) : null;
      const thing = thingId && thingLine ? objectAt(game, session, thingId)?.el : undefined;
      if (thing && thingLine)
        return momentMenuAt(e, byMenuKey ? undefined : stagePoint(e), [
          { heading: thing.kind === 'text' ? '🔤 Words on the screen' : '🖼️ A picture on the screen' },
          thingLine,
        ]);
      return momentMenuAt(e, byMenuKey ? undefined : stagePoint(e));
    }
    if (session.phase === 'boardgame') {
      const { round, bs } = boardNow(game, session);
      if (!round || !bs) return;
      const turnId = bs.order[bs.turn];
      if (spaceId) {
        const sp = round.spaces.find((s) => s.id === spaceId);
        if (!sp) return;
        const movers = selected.length ? selected : turnId ? [turnId] : [];
        const them = selected.length ? `the selected (${selected.length})` : playerName(session, turnId);
        const make = withControls(() => spaceToken(game, session, app.live, selected, round, sp));
        // Its own lines first, then the moment's menu (↶ Undo · ↷ Redo, ⬛ Be right back), as a placed picture's do.
        return momentMenuAt(e, byMenuKey ? undefined : stagePoint(e), [
          // (One window: on stream, so a secret space not revealed yet is “? (secret)”, as in its toasts.)
          { heading: spaceSaid(spaceSeen(session, round.id), sp, !dual) },
          { label: '🗂 Open its card', onclick: () => ((hideControls = false), (bgSpace = sp.id)) },
          // (✎ Edit board at it. In one window a secret one not revealed yet keeps its name behind 🫣 Peek in the panel.)
          {
            label: '✎ Edit this space',
            hint: 'Open ✎ Edit board with this space picked',
            onclick: () => ((hideControls = false), (bgSpace = null), editAt(sp.id)),
          },
          {
            label: `📍 Move ${them} here`,
            disabled: !movers.length || movers.every((m) => bs.positions[m]?.space === sp.id),
            onclick: () => sendNow(game, session, movers, { space: sp.id }, !dual),
          },
          {
            label: `▶ Run its landing actions for ${them}`,
            disabled: !movers.length || !sp.onLand?.length,
            onclick: () => {
              // (A question it put up for everyone, nobody picked: who it ran for is picked, so ✔ marks them, HOST-UX-SPEC 1.11.)
              const asked = session.asked?.id;
              toast(runSpace(game, session, app.live, sp, movers, 'onLand', !dual), 3000);
              selected = landerToPick(session, asked, movers.length === 1 ? movers[0] : undefined, selected) ?? selected;
            },
          },
          // (💠 Make it a token…: only while viewers see it, HOST-UX-SPEC 2.6.)
          ...(make ? [make] : []),
          {
            label: '👁 Show to viewers',
            disabled: !unrevealed(spaceSeen(session, round.id), sp),
            onclick: () => setSpaceShown(session, round, sp, true),
          },
          {
            label: '🙈 Hide from viewers',
            hint: 'Viewers see a “?” in its place until you show it again',
            disabled: unrevealed(spaceSeen(session, round.id), sp),
            onclick: () => setSpaceShown(session, round, sp, false),
          },
        ]);
      }
      // A picture or text box on the board viewers see (the board's own, placed in the editor): 💠 Make it a token…,
      // heading the moment's menu (HOST-UX-SPEC 2.6). It stays where it is. (Not while a zone's screen is up instead.)
      const elId = !round.zones.some((z) => z.id === bs.zoneShown) ? t.closest<HTMLElement>('[data-el]')?.dataset.el : undefined;
      const onBoard = elId ? round.slide.elements.find((x) => x.id === elId) : undefined;
      const boardLine = onBoard ? withControls(() => stageItemToken(game, session, app.live, selected, onBoard)) : null;
      if (onBoard && boardLine)
        return momentMenuAt(e, byMenuKey ? undefined : stagePoint(e), [
          { heading: onBoard.kind === 'text' ? '🔤 Words on the board' : '🖼️ A picture on the board' },
          boardLine,
        ]);
    }
    // Anywhere else on the host's stage: the moment's own menu (never the browser's: it may be on stream).
    momentMenuAt(e, byMenuKey ? undefined : stagePoint(e));
  }

  /**
   * A score plate on the stage (or its menu's 🔦 Spotlight) during the Final reveals: spotlight that player (their wager
   * stays hidden until N).
   */
  function spotlight(id: string): void {
    const f = session.final;
    if (!f || session.finalStep !== 'reveal') return;
    const round = currentFinal(session, game);
    if (f.order.includes(id)) {
      if (f.current !== id) finalShownAt = Date.now();
      f.current = id;
      announce(`Spotlight: ${playerName(session, id)}`);
    } else toast(`${playerName(session, id)} isn't playing ${wagerTile(session, game) ? 'this tile' : round ? finalName(round) : 'this Final'}`);
  }

  /**
   * An avatar on the stage was clicked (selected), or dragged: to a spot on its screen, to another screen (a map's, a
   * split-view pane, or off an edge with a way out) or onto a party. Selected, the rest of the selection goes with it.
   */
  function avatarAct(id: string, drop?: AvatarDrop): void {
    const { st } = rpgNow(game, session);
    if (!drop || !st?.positions[id]) return void toggleSelect(id);
    // Dragged while not selected: it goes on its own, and it's what's selected now. Selected, the others selected go
    // with it only from the same screen (not someone elsewhere), and to another screen only from the same party (a
    // drop onto a party takes them all into it).
    const at = st.positions[id];
    const party = (p: string) => st.parties.find((x) => x.members.includes(p))?.id;
    const who = selected.includes(id)
      ? selected.filter((x) => {
          const pos = st.positions[x];
          return pos && pos.map === at.map && pos.screen === at.screen && ('party' in drop || party(x) === party(id));
        })
      : [id];
    if (!selected.includes(id)) replaceSelection([id], []);
    if ('spot' in drop) return logged(session, `Move ${playerName(session, id)}`, () => Object.assign(st.positions[id], drop.spot));
    const said = 'party' in drop ? joinPartyNow(game, session, who, drop.party) : sendPlayers(game, session, who, drop.to, drop);
    // (Only players go to another screen: the objects selected stay, and the toast says so.)
    const stays = said ? staysWords(game, session, rpgSelObjects, !dual) : '';
    if (said) toast(stays ? `${said} · ${stays}` : said, 3000);
  }

  // ---------- Board games: tokens and spaces on the stage ----------

  /** A token was clicked (selected), or dragged onto a space or a zone (sent there, with the rest of the selection). */
  function tokenAct(id: string, to?: { space?: string; zone?: string }): void {
    if (!to) return void toggleSelect(id);
    const said = sendNow(game, session, selected.includes(id) ? selected : [id], to, !dual);
    if (said) toast(said, 3000);
  }

  /** A space was clicked: at a fork (or on a one-space board) a way on, the same as its button; otherwise its card. */
  function spaceAct(id: string): void {
    const { round, bs } = boardNow(game, session);
    const w = round && bs ? waysNow(round, bs) : null;
    if (w?.ways.includes(id)) {
      toast(moveNow(game, session, w.steps, id, w.playerId, !dual), 3000);
      app.live.overlay = null;
    } else bgSpace = bgSpace === id ? null : id;
  }

  /**
   * 🖨 Answer key: the game's clues and answers on a sheet of their own, for the host (in one window the panel never shows
   * an answer before it's revealed). In a window of its own (keep it off the stream), or saved as a file (`save`, or the
   * desktop app, or the window blocked) to print or open on a phone. Never drawn in the host panel or on the stage.
   */
  async function answerKey(save = false): Promise<void> {
    const html = answerKeyHtml($state.snapshot(game), { used: app.pregame ? {} : $state.snapshot(session.used), beforeStart: app.pregame });
    const blob = new Blob([html], { type: 'text/html' });
    if (!save && !inTauri()) {
      const url = URL.createObjectURL(blob);
      const w = window.open(url, 'jb-answer-key', 'popup=yes,width=900,height=900');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      if (w) return toast('🖨 The answer key opened in its own window: keep that window off your stream', 5000);
    }
    const name = `${safeFilename(game.title)}-answer-key.html`;
    try {
      const saved = await saveFile(name, blob);
      toast(`🖨 Answer key: ${savedWhere(saved, name)}. Print it, or open it on your phone`, 6000);
    } catch (err) {
      toast(`Couldn’t save the answer key: ${err instanceof Error ? err.message : err}`, 5000);
    }
  }

  /** What the join screen's stage shows: the audience window's "Starting soon" card, as viewers there get it. */
  const soonLive = $derived<Live>({ ...app.live, pregame: true, lineup: lineup() });
  /** Back from the join screen to the set-up page, the keys on its 📺 Show the Starting soon card (📺 On stream). */
  function leaveJoinScreen(): void {
    joinScreen = false;
    void tick().then(() => joinBtn?.focus());
  }

  /** Players (or teams) added by "＋ Add 3 sample players" ("…sample teams"), by id → their sample name. */
  const samples = new Map<string, string>();
  /** Every player's start score as last seen before the game (one deleted, then brought back by an Undo, keeps it). */
  const startScores = new Map<string, number>();
  $effect(() => {
    if (!app.pregame) return;
    for (const p of session.players) startScores.set(p.id, p.startScore ?? 0);
  });

  function start(): void {
    if (!session.players.length) return;
    // A name left blank (or only spaces, or invisible characters) would be an empty plate on stream.
    session.players.forEach((p, i) => blankName(p.name) && (p.name = `${pregameTeams ? 'Team' : 'Player'} ${i + 1}`));
    // A start score is whole points, within what reads on screen (even one still being typed as the game starts).
    session.players.forEach((p) => (p.startScore = wholePoints(p.startScore) ?? 0));
    // A board short of the 🤝 partner clues its box asks for: the rest go on tiles with a written question and answer
    // now, before the Daily Doubles (which never land on one), each board a step as 🎲 Place now is.
    // (Not with 🤝 Make them normal clues on: tonight they'd play as normal clues anyway, and the saved game stays as it is.)
    const pts = session.plainPartners
      ? []
      : game.rounds.flatMap((r, ri) => (isBoard(r) && partnerShort(r) ? [{ n: placePartnerTiles(ri, false), name: r.name }] : []));
    const ptN = pts.reduce((a, p) => a + p.n, 0);
    // A board short of Daily Doubles (a new one's ⭐ Daily Doubles 1, none placed) would play without them: the rest go
    // in at random now, each board a step as 🎲 Place now is.
    const placed = game.rounds.flatMap((r, ri) => (isBoard(r) && dailyDoublesShort(r) ? [{ n: placeDailyDoubles(ri, false), name: r.name }] : []));
    const n = placed.reduce((a, p) => a + p.n, 0);
    const where = (list: { n: number; name: string }[]) => nameList(list.filter((p) => p.n).map((p) => p.name));
    // (One toast for both: a second would cover the first.)
    const said = [
      ptN ? `🤝 Placed ${ptN} partner clue${ptN === 1 ? '' : 's'} at random in ${where(pts)}` : '',
      n ? `⭐ Placed ${n} Daily Double${n === 1 ? '' : 's'} at random in ${where(placed)} (${n === 1 ? 'it wasn’t' : 'they weren’t'} on the board yet)` : '',
    ].filter(Boolean);
    if (said.length) toast(said.join(' · '), 5000);
    // 🕘 History's ▶ Played: once the game really starts (◀ Back to editor from here leaves none), after the steps made on
    // this screen (🎲 Place now, the Daily Doubles just placed), as the game played has them.
    if (!app.test) mark('played', 'Played');
    // (The players are kept with the game as they're changed here: see keepRoster, in host/pregame.svelte.ts.)
    // A picture chosen for a player here was stored in the editor's game: the game being played gets it too.
    for (const p of session.players) {
      const m = p.avatar && !game.media.some((x) => x.id === p.avatar) ? app.game.media.find((x) => x.id === p.avatar) : undefined;
      if (m) game.media.push($state.snapshot(m));
    }
    // This game now replaces any older saved one (autosave starts once pre-game is over), its room too: closed (its
    // phones are told the game is over), unless this game took it over (Keep & leave, then ▶ Play).
    const old = app.resumable?.session.remote;
    if (old && old.code !== session.remote?.code) endRoom(old);
    app.resumable = null;
    void clearRoom();
    app.pregame = false;
    joinScreen = false;
    phones.stopPractice(true);
    app.live.soonAt = undefined;
    app.live.rematch = undefined;
    // A game can open with a Final or an RPG round: those start through goToRound (only a title card).
    if (!isBoard(game.rounds[0])) goToRound(session, game, 0);
    else {
      // (A round played in seat order: the first seat picks, unless one was ★ the picker before.)
      seatFirst(session, game);
      startIntro(session, game);
    }
    if (session.intro?.stage === 'title') introCue();
    // The whole page changed (the status line only speaks up at its next change): screen readers are told, and the keys
    // go on from the board's tile or the panel's main button, not from <body>.
    announce(`${game.title.trim() || 'The game'} has started`);
    boardFocus();
  }

  // A game resumed (after a reload, or from the editor) or a round tested comes up already started: the same.
  onMount(() => {
    if (app.pregame) return;
    const tested = app.test ? game.rounds.find((r) => r.id === app.test) : undefined;
    announce(tested ? `Testing ${tested.name.trim() || 'the round'}` : `${game.title.trim() || 'The game'} resumed`);
    boardFocus();
  });

  // ---------- Pre-game (host/pregame.svelte.ts) ----------

  const pregame = createPregame({
    get game() {
      return game;
    },
    get session() {
      return session;
    },
    phones,
    get phonesOn() {
      return phonesOn;
    },
    get dual() {
      return dual;
    },
    get showSound() {
      return showSound;
    },
    get showKeys() {
      return showKeys;
    },
    set showKeys(on: boolean) {
      showKeys = on;
    },
    get checksEl() {
      return checksEl;
    },
    get left() {
      return left;
    },
    samples,
    startScores,
    get gameRev() {
      return gameRev;
    },
    get gameCopy() {
      return gameCopy;
    },
    get onresume() {
      return onresume;
    },
    openAudience,
    openScores,
    flashTo,
    start,
    startPhoneRoom,
    closePhoneRoom,
  });
  const allIn = $derived(pregame.allIn);
  const asksNow = $derived(pregame.asksNow);
  const checks = $derived(pregame.checks);
  const checksReady = $derived(pregame.checksReady);
  const fixAt = $derived(pregame.fixAt);
  const joined = $derived(pregame.joined);
  const joinedText = $derived(pregame.joinedText);
  const keptGame = $derived(pregame.keptGame);
  const keptLoses = $derived(pregame.keptLoses);
  const keptRoom = $derived(pregame.keptRoom);
  const keptWhere = $derived(pregame.keptWhere);
  const phoneUsesNow = $derived(pregame.phoneUsesNow);
  const phonesIn = $derived(pregame.phonesIn);
  const pregameTeams = $derived(pregame.pregameTeams);
  const roomUp = $derived(pregame.roomUp);
  const rowPhone = $derived(pregame.rowPhone);
  const soonLeft = $derived(pregame.soonLeft);
  const stream = $derived(pregame.stream);
  const streamGistNow = $derived(pregame.streamGistNow);
  const untitled = $derived(pregame.untitled);
  const wantAudience = $derived(pregame.wantAudience);
  /** The join screen is up: one window only (the audience window has the Starting soon card itself). */
  const joinShown = $derived(app.pregame && joinScreen && !wantAudience);
  // Start asks something (a game in progress it would discard, phones not in): its question is on the set-up page.
  $effect(() => {
    if (pregame.startAsk && joinScreen) untrack(() => (joinScreen = false));
  });
  const warnings = $derived(pregame.warnings);
  const {
    addSamplePlayers,
    editorHasIt,
    fields,
    lineAnswer,
    partnerShort,
    pickDisplay,
    placeDailyDoubles,
    placePartnerTiles,
    plainPartners,
    useBuzzers,
    pregameKey,
    raiseMost,
    recheckNow,
    rename,
    resumeKept,
    showAsks,
    setStream,
    startAnyway,
    startClicked,
    startRoomHere,
    streamFold,
    teamMembers,
    tipsShown,
    titleFocus,
    toChecks,
  } = pregame;

  // ---------- Players mid-game, and a board game's moves (host/midgame.svelte.ts) ----------

  const midgame = createMidgame({
    get game() {
      return game;
    },
    get session() {
      return session;
    },
    get partner() {
      return partner;
    },
    get dual() {
      return dual;
    },
    get pregameTeams() {
      return pregameTeams;
    },
    get showLog() {
      return showLog;
    },
    get bgAmountKey() {
      return bgAmountKey;
    },
    get bgNoNumber() {
      return bgNoNumber;
    },
    get selected() {
      return selected;
    },
    set selected(ids: string[]) {
      selected = ids;
    },
    askAmount(n: number) {
      setAmount(n, true);
    },
    tileAmountBack() {
      setAmount(tileAmount());
    },
    get bgSteps() {
      return bgSteps;
    },
    set bgSteps(n: number | null) {
      bgSteps = n;
    },
    get showPlayers() {
      return showPlayers;
    },
    set showPlayers(on: boolean) {
      showPlayers = on;
    },
    get hideControls() {
      return hideControls;
    },
    set hideControls(on: boolean) {
      hideControls = on;
    },
    catchUp,
    stopPairClock,
    dropPartnerWheel,
  });
  const removingPlayer = $derived(midgame.removingPlayer);
  const bgQuestion = $derived(midgame.bgQuestion);
  /** Misses cost nothing, and − Deduct now would be a miss judged (a question up): it takes nothing (award's missCounts). */
  const deductFree = $derived(
    !missCounts(-1, awardVerdict(-1, session.phase, !!askedUp(session), !!bgQuestion && bgQuestion.turn === bgAmountKey), missesFreeNow(game, session)),
  );
  const {
    regroupKey,
    removeFromGame,
    keepPlayer,
    commitRoster,
    beginRoster,
    openPlayers,
    closePlayers,
    playersEsc,
    boardArrow,
    boardEnter,
    boardMover,
    boardTurn,
    boardMoveBy,
    boardOwed,
    boardEditKey,
  } = midgame;

  // What the keyboard moved the focus to: with Tab (or Shift+Tab), or the app after a key (a window closed, ▲▼, a
  // strip's Cancel), never the main button, one clicked with the mouse, nor one the app gave the keys to after a step
  // (focusQuiet) (see onfocusin). (Not :focus-visible: browsers show a clicked button's focus too, once any key is
  // pressed.) A Tab that moved nothing here (out to the browser's address bar) doesn't count for the next click.
  let tabbing = false;
  /** The last thing the host used was the keyboard (not the mouse). */
  let viaKeys = false;
  /**
   * Buttons the mouse pressed (each until Tab reaches it): Enter there awards, even once a window gives one back (its
   * window opened with a click, then a checkbox in it clicked, then closed with Esc).
   */
  const pointed = new WeakSet<Element>();
  let tabbedTo: EventTarget | null = null;
  /** The main button, when the keys are on it by the focus rescue's guess (see onfocusin): Enter there isn't N. */
  let guessedMain: Element | null = null;
  /** The list tabbedTo is in (a ✍ clue's ✔ / ✘ rows…): after it goes, the rescue's pick in that same list counts. */
  let tabbedList: Element | null = null;

  /**
   * The Final's steps go on with their own keys (N, C / X) or a click, never Enter (but in its wager boxes): which. (Not
   * with the controls hidden: the panel's gone, and its last main button with it.)
   */
  function goOnHint(): void {
    if (!mainNow || hideControls) return;
    // (The spotlit one's verdict first: C or X.)
    const say = leftMain.find((i) => i.must)?.enterSay;
    hint(say ?? (mainNow.key ? `Press ${mainNow.key} for ${mainNow.verb.label}` : `Click ${mainNow.verb.label} to go on`));
  }

  /**
   * Shift+B: the 🏦 Bank's box on the tools row, opened (the controls shown first, a plate's "+N" list closed: one box at
   * a time) or closed; a game with no token says so. Not while a window covers the panel in one window (the 📜 Log): it
   * would open unseen under it.
   */
  function bankKey(): void {
    if (check || panelWindow) return;
    if (!bank.open && !tokenFields(game, session).length) return void hint('No tokens yet: right-click a player › ＋ Give a token…');
    if (!bank.open) {
      hideControls = false;
      plateMore.now = null;
    }
    toggleBank();
  }

  /** A number key changed who's selected: screen readers hear who is now (before Enter awards them). */
  function saySelected(): void {
    announce(selected.length ? `Selected: ${nameList(selected.map((id) => playerName(session, id)))}` : 'No one selected');
  }

  function onkey(e: KeyboardEvent): void {
    // Ctrl+A selects nothing here, not even the room code (in one window it would show on stream): only in a field, and
    // the live screen editor's items. (By its letter, or its place on a keyboard of other letters: Ctrl+Ф.)
    const selectAll = e.key.toLowerCase() === 'a' || (e.code === 'KeyA' && !/^[a-z]$/i.test(e.key));
    if ((e.ctrlKey || e.metaKey) && !e.altKey && selectAll && !app.editGame && !isTextField(e.target)) return void e.preventDefault();
    // The ? list hears this window's keys itself; Esc or ? from the audience window (no target here) closes it too.
    if (showKeys && !e.target && (e.key === 'Escape' || e.key === '?')) return void (showKeys = false);
    if (showPlayers && e.key === 'Escape' && e.target) return playersEsc(e);
    // The join screen takes Esc (back to the set-up page) and Ctrl+Enter (Start, from the set-up page, where a question
    // it asks shows); no other key does anything there unseen (the page's own keys: Tab, Enter on its buttons).
    if (app.pregame && joinShown && !showKeys) {
      if (e.defaultPrevented) return;
      if (e.key === 'Escape') return void (e.preventDefault(), leaveJoinScreen());
      if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return;
      joinScreen = false;
    }
    if (app.pregame) return pregameKey(e);
    // The live screen editor (RPG) has its own keys, and 🗜's window its own buttons.
    if (showPlayers || showRules || showKeys || showSound || app.editGame || rpgMap || shrinkDialog.open) return;
    // (A key from the audience window has no target here.)
    const t = e.target instanceof HTMLElement ? e.target : null;
    // Typing in a field (a quick-wheel list, a wager…) is never a shortcut, not even '?'. A ticked checkbox isn't a field,
    // but Space still ticks it (not the media), and Enter is its own (the wager boxes' Enter, next to "Ignore the limit").
    if (t?.closest('input:not([type="checkbox"]), textarea, select, [contenteditable]') || ((e.key === ' ' || e.key === 'Enter') && t?.matches('input')))
      return;
    // An Esc right after Not yet (a bounce) does nothing: it never closes the clue.
    if (!check && e.key === 'Escape' && !e.shiftKey && escBounce(notYetAt, Date.now(), otherInputAt)) {
      e.preventDefault();
      return hint(`Esc again: ${escWould()}`);
    }
    // The check before going on is open: its keys first (3.6).
    if (check && checkKey(e, t)) return;
    // 🏅 Rank open: its keys next, before a picked stage item's, a tile's or a button's Enter (the numbers place players,
    // Enter gives the points: never an award, never a tile opened). Its own buttons reached with Tab press as ever.
    if (ranking && t && t === tabbedTo && t.closest('[data-rank-row]') && (e.key === 'Enter' || e.key === ' ')) return;
    if (rankKeys(e)) {
      e.preventDefault();
      pickerPending = false;
      return;
    }
    // Shift+F10 or the menu key: the menu of what has the keys, as a right-click on it.
    if (isMenuKey(e)) {
      if (menuKey(t)) e.preventDefault();
      return;
    }
    // The picked item on the stage (one the host put there): its keys first.
    if (stageSel.id && itemKey(e)) return;
    // A held key is one press, as a partner clue's Enter (N would run through every slide on stream, R flash the answer):
    // only the arrows repeat (seeking, the party's moves, the numpad's too), and Tab and the page keys keep their own.
    if (e.repeat && (e.key.length === 1 || e.key === 'Enter' || e.key === 'Escape') && !(session.phase === 'rpg' && padMove(e))) return void e.preventDefault();
    // Players picked on the board (2, then Enter with the keys on a tile): the points next, in the Amount box. The tile
    // doesn't open, and 1, 2… still pick more first. (A played tile with points typed: Enter awards, below.)
    if (e.key === 'Enter' && session.phase === 'board' && selected.length && t?.matches('.tile[data-clue]') && (!t.matches('.used') || !amount)) {
      const box = document.querySelector<HTMLInputElement>('.play .panel .award input[type=number]');
      if (box) {
        e.preventDefault();
        box.focus();
        box.select();
        return hint('Type the points, then Enter');
      }
    }
    // The blue button leaving a round (a played-out board, a slides round's last slide) goes only from a click: Space on it
    // is the keyboard's click (the browser's own) only once Tabbed to, Enter on it only says to click it, never a press.
    // (Space on it with the keys there otherwise, after a mouse click or the rescue's guess: the slide's media, below.)
    // With players picked, Enter there gives them the points, as anywhere ("2, Enter" on a debate's last slide).
    if (!e.shiftKey && t?.matches('[data-next]') && mainNow?.clickOnly && (e.key === 'Enter' || e.key === ' ')) {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (selected.length && awardOpen(session)) return press(1);
        return hint(clickToGoOn(mainNow.verb.label));
      }
      if (t === tabbedTo) return;
    }
    // Enter or Space on a button reached with the keyboard (see tabbedTo) presses it (a tile opens), and on a fold's line
    // opens or closes it (PARTNER UP!'s cards). On a button clicked with the mouse, Enter still awards. (Not Shift+Enter:
    // it's ✘ Missed or − Deduct wherever the keys are, never a press of the ✔ Got it or ＋ Award they're on.)
    if (
      (e.key === ' ' || (e.key === 'Enter' && !e.shiftKey)) &&
      t &&
      t.matches('button, [role="button"], summary') &&
      (t === tabbedTo || t.matches('.tile[data-clue]:not(.used)'))
    )
      return;
    // Enter on a link (the status line's 🖨 answer key) follows it, however the keys got there: it never awards too.
    if (e.key === 'Enter' && !e.shiftKey && t?.matches('a[href]')) return;
    if (e.key === '?') {
      showKeys = true;
      return;
    }
    const k = e.key.toLowerCase();

    if ((e.ctrlKey || e.metaKey) && k === 'z') {
      e.preventDefault();
      if (e.shiftKey) doRedo();
      else undoKey();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && k === 'y') {
      e.preventDefault();
      doRedo();
      return;
    }
    if (session.phase === 'rpg' && !e.ctrlKey && !e.metaKey) {
      // (By the key's place, not its letter: on a Mac Option+Q types "œ".)
      // Plain arrows too, unless a video or sound is on screen (they seek it, as anywhere).
      const plainArrow = !e.altKey && !e.shiftKey && k.startsWith('arrow') && !firstMedia() ? ALTKEY[k] : undefined;
      // (The number pad with NumLock off: with it on, its digits pick players below.)
      const pad = padMove(e);
      const d = (pad === 'regroup' ? undefined : pad) ?? plainArrow ?? (e.altKey ? (ALTKEY[k] ?? ALTKEY[e.code.replace(/^Key/, '').toLowerCase()]) : undefined);
      if (d && session.intro) {
        // (Not under the round's title card: nobody would see the party move.)
        e.preventDefault();
        hint(START_FIRST);
        return;
      }
      if (d) {
        e.preventDefault();
        rpgStep(d);
        return;
      }
      if (pad === 'regroup') {
        e.preventDefault();
        regroupKey();
        return;
      }
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // Board games: E edits the board; while it's edited, its own keys (and none of the round's moves).
    if (session.phase === 'boardgame' && (boardEdit.on || (k === 'e' && !e.shiftKey)) && boardEditKey(e, k)) {
      e.preventDefault();
      return;
    }
    // A board game's fork: an arrow picks the way that lies that way (HOST-UX-SPEC 3.2), over the arrows' other jobs.
    if (session.phase === 'boardgame' && !e.shiftKey && k.startsWith('arrow') && boardArrow(k.slice(5) as ArrowWay)) {
      e.preventDefault();
      return;
    }

    // RPG rounds: the full map (J), regroup (G) and the map on screen for viewers (V; M mutes the media, as anywhere).
    if (session.phase === 'rpg' && !e.shiftKey && ['g', 'v', 'j'].includes(k)) {
      e.preventDefault();
      if (k === 'j') rpgMap = true;
      else if (k === 'g') regroupKey();
      else {
        toggleMap(game, session);
        // (Said, as S says the scores are: it changes what viewers see, out of a screen reader's sight.)
        const shown = rpgNow(game, session).st?.mapShown;
        if (shown !== undefined) announce(shown ? 'Map on stream' : 'Map off stream');
      }
      return;
    }
    // I is 👥 Players in every round (at the selected player's card, where there are cards); Shift+I, in every round
    // with sheets, the selected player's sheet on screen (again: the next selected, then off).
    if (k === 'i' && (!e.shiftKey || cardsOn)) {
      e.preventDefault();
      if (e.shiftKey) sheetKey();
      else openCards(selected[0]);
      return;
    }

    if (/^[0-9]$/.test(e.key)) {
      const n = +e.key;
      const reveal = session.phase === 'final' && session.finalStep === 'reveal' ? session.final : undefined;
      if (pickerPending) {
        // P then a number: they're up (★ the picker; a board game's turn). No such player (0 among them) just ends the P.
        const p = session.players[n - 1];
        if (p) makeUp(upHost(), p.id);
      } else if (reveal && n) {
        // The final reveals: spotlight player N (in the players' order, as everywhere else: the score plates' and the
        // panel's), if they're in this Final. (N then shows their wager.)
        const id = session.players[n - 1]?.id;
        if (!id || !reveal.order.includes(id)) return;
        if (reveal.current !== id) finalShownAt = Date.now();
        reveal.current = id;
        announce(`Spotlight: ${playerName(session, id)}`);
      } else if (partner?.stage === 'pick') {
        // A partner clue's PARTNER UP!: who picked it (nobody marked yet), else the partner (overruling the wheel).
        if (n) partnerNumber(n);
      } else if (buzzing && !n) {
        // 0: reset the buzzers (nobody locked out, open for everyone). 1–9 pick a player by hand, over any phone's buzz.
        // (A tile with no answer step before U: it only lets go of who's picked, and opens nothing.)
        if (waitsForU) {
          selected = [];
          saySelected();
        } else openBuzzers(true);
      } else if (!n) {
        // 0: everyone, or no one (a group award is 0, then Enter).
        selected = selected.length === session.players.length ? [] : session.players.map((p) => p.id);
        saySelected();
      } else {
        const p = session.players[n - 1];
        if (!p) return;
        selected = selected.includes(p.id) ? selected.filter((x) => x !== p.id) : [...selected, p.id];
        // An RPG or board-game round: a click on a player picks them to move, and leaves the Amount row folded; their
        // number opens it, as a pick does on the board (then the points typed in it, and Enter).
        if ((session.phase === 'rpg' || session.phase === 'boardgame') && selected.includes(p.id)) amountOpen = true;
        saySelected();
      }
      pickerPending = false;
      return;
    }
    pickerPending = false;

    switch (k) {
      case 'enter':
        // The Final's reveals: ✔ Right / ✘ Wrong for the spotlit player (C / X too), a moment after it went up.
        if (session.phase === 'final' && session.finalStep === 'reveal') {
          finalEnter(e.shiftKey);
          break;
        }
        // Enter on the blue button where Enter awards nothing (a slides round, a round's title card or its categories
        // coming up): as N. (In clues "1, Enter" awards with the keys on it.)
        if (!selected.length && !e.shiftKey && t?.matches('[data-next]') && t !== guessedMain && mainNow?.enterIsNext) {
          goOn('enter', mainNow);
          break;
        }
        // The Final's steps go on with their own keys (N, C / X): Enter says which.
        if (!selected.length && !e.shiftKey && t?.matches('[data-next]') && session.phase === 'final' && mainNow) {
          goOnHint();
          break;
        }
        // Before the reveals, Enter (as C) says what starts them.
        if (session.phase === 'final' && session.finalStep === 'answer' && mainNow) {
          finalJudgeKey(!e.shiftKey);
          break;
        }
        // A board game's turn: Enter presses the blue button, as N does (HOST-UX-SPEC 3.2); with a player selected and an
        // amount typed, it gives them the points, and with a space's question up it judges, as on a clue.
        if (session.phase === 'boardgame' && session.intro) break;
        if (session.phase === 'boardgame' && (!selected.length || !amount) && !e.shiftKey && turnStepNow()) {
          boardPress('enter', e.repeat);
          break;
        }
        // A partner clue: its main button, then ✔ Got it / ✘ Missed (with players picked by hand, an award as below).
        if (partnerEnter(e)) break;
        // A Daily Double's question just went up (the Enter that showed it pressed twice, or Enter on the button the keys
        // went to): its player isn't judged before they've answered. (No amount: viewers may see this window.)
        if (session.phase === 'clue' && session.dd?.stage === 'question' && Date.now() - ddShownAt < KEY_GUARD_MS) {
          hint(`The question just went up: press ${e.shiftKey ? 'Shift+Enter' : 'Enter'} again to judge ${playerName(session, session.dd.playerId ?? '')}`);
          break;
        }
        if (!selected.length && !e.shiftKey && session.phase === 'clue' && info) {
          // A wheel or dice tile's own tool, not spun yet: Enter judges nobody. Its key spins it.
          if (mainNow?.tool) {
            hint(mainNow.tool === 'spin' ? 'Spin the wheel first: W' : 'Roll the dice first: D');
            break;
          }
          // A ✍ multiple-choice clue, its answers locked: Enter with nobody selected is ✔ Judge all (one step: one Ctrl+Z
          // takes it back). With players selected it awards them, below.
          if (judgeAllNow()) {
            judgeAll();
            answersJudged();
            break;
          }
          // A ✍ clue with everyone judged: nobody is left to award.
          const id = info.clue.id;
          if (everyone && session.players.every((p) => session.scoreLog.some((e) => !e.undone && e.clueId === id && e.playerId === p.id))) {
            hint('Everyone is judged: Esc goes back to the board');
            break;
          }
          // Every phone passed: nobody is left to award; the answer comes next (👁 Reveal answer wears the ring), or the
          // board on a tile with no answer step; with question slides left, the next of them.
          if (allPassed) {
            const then = { slide: 'shows the next slide', answer: 'reveals the answer', board: 'goes back to the board' };
            hint(`Everyone passed: N ${then[questionNext(session, game, info.clue)]}, 0 lets them all buzz again`);
            break;
          }
        }
        // A slides round with nobody picked: Enter gives nothing and says nothing (a rules slide never asks about points).
        if (session.phase === 'slides' && !selected.length) break;
        // Only where the award row is up (not on the Daily Double splash, the final reveals or the end screen). A Daily
        // Double's question with nobody selected (its player's number pressed again lets them go): Enter judges its player,
        // the only one who can answer it, so "1, Enter" works as on any clue.
        if (awardOpen(session)) press(e.shiftKey ? -1 : 1);
        break;
      case 'r':
        // A wheel or dice tile's question comes once its wheel or dice is closed: R asks in the check (the tool first:
        // spin, wait, or Show question ▶), and R again there is 👁 Reveal anyway (a wheel that won't spin, or one only
        // for show). With the controls hidden in one window it holds: nothing on stream changes.
        if (session.phase === 'clue' && info && !session.revealed && !toolOnlyClue(info.clue) && tileToolUp(app.live, info.clue)) goOn('r', revealGoStep(go));
        else revealToggle();
        break;
      case 'escape':
        // (📺 Show the new code's or the join code's cover: Esc takes it down, before anything else.)
        if (app.live.coverCode) showCode(null);
        else if (showLog) showLog = false;
        // (Shift+Esc on a wheel or dice tile with its own wheel or dice up cancels, as ↩ Put back does: the tool goes with
        // the tile, not once its score effect was given.)
        else if (app.live.overlay && e.shiftKey && session.phase === 'clue' && info && tileToolUp(app.live, info.clue)) cancelClue();
        else if (app.live.overlay) closeOverlay();
        // (A question pop-up with nothing over it: it goes, as it did when it was a pop-up.)
        else if (askedUp(session)) closeOverlay();
        else if (session.deal?.shown) whoWasWhoOff();
        // (▭ Select in a box waiting for its drag: no box.)
        else if (boxNext.on) {
          boxNext.on = false;
          hint('No box');
        } else if (rpgObject) rpgObject = null;
        // One Esc clears the whole selection, players and objects (↩ Select them again brings it back).
        else if (session.phase === 'rpg' && (selected.length || rpgSelObjects.length)) clearRpgSelection();
        else if (bgSpace) bgSpace = null;
        // Shift+Esc cancels: back to the board without using up the tile.
        else if (session.phase === 'clue' && e.shiftKey) cancelClue();
        else if (session.phase === 'clue') escClue();
        else if (selected.length) selected = [];
        break;
      case 'd':
        // (Shift+D: Move by, in the turn box, for what the board game moves by from now on.)
        if (e.shiftKey && session.phase === 'boardgame') void focusMoveBy();
        else dKey();
        break;
      case 'w':
        wKey();
        break;
      case 'o': {
        if (toolBusy()) break;
        // A buzzer tie: 🏁 Roll-off: who answers (the tied players roll for who answers).
        if (buzzing && tie.length >= 2) {
          rollTie();
          break;
        }
        // On a tie for first at the end: the tied leaders roll for the win (not "Who goes first?").
        const ties = session.phase === 'end' && !coWinnersHold(session) ? tiedLeaders(session) : [];
        if (ties.length)
          rolloff(
            ties.map((p) => p.id),
            game.settings.rollOffDie || 20,
            'tiebreak',
          );
        else rollUp(upHost());
        break;
      }
      case 's':
        toggleScoreboard(app.live);
        announce(app.live.overlay?.kind === 'scoreboard' ? 'Standings on screen' : 'Standings off screen');
        break;
      case 'n':
        nKey(e.shiftKey, e.repeat);
        break;
      case 'c':
      case 'x':
        finalJudgeKey(k === 'c');
        break;
      case 't':
        clockKey(e.shiftKey);
        break;
      // The cover, in every round (B as well, the key many stream tools use for "be right back"; Shift+K too). Shift+B:
      // the 🏦 Bank on the tools row (again: closed), never while the check before going on is open.
      case 'k':
      case 'b':
        if (k === 'b' && e.shiftKey) bankKey();
        else app.live.cover = !app.live.cover;
        break;
      // Q: 👁 Show next: the next hidden thing of 🙈 Hidden here, in its order (a reveal board's cards, one key a reveal;
      // an RPG screen's hidden objects).
      // Shift+Q: 🏅 Rank (again: closed, nothing given).
      case 'q':
        if (e.shiftKey) {
          if (ranking) {
            ranking = null;
            hint('🏅 Rank closed: nothing given');
          } else openRank();
        } else if (showNext(game, session, slideNow, itemsNow) < 0) hint('Nothing hidden on stage');
        break;
      // V: 👁 Show value (an RPG round's V is its map, above).
      case 'v':
        if (!e.shiftKey) valueKey();
        break;
      case 'p':
        // Who's up (whosup.ts). Shift+P passes it on: ⏭ the next seat picks (as the ★ picker chip's), or a board game's
        // Next turn ▶ through its check; P then a number: that player picks, or it's their turn.
        if (e.shiftKey) passUp(upHost());
        else pickerPending = true;
        break;
      case 'l':
        showLog = !showLog;
        break;
      case 'h':
        hideAgain = false;
        hideControls = !hideControls;
        announce(hideControls ? 'Host controls hidden: H shows them' : 'Host controls shown');
        break;
      case 'f':
        toggleFullscreen();
        break;
      case 'a':
        // Shift+A: the scores-only window (opens or focuses it).
        if (e.shiftKey) openScores();
        else openAudience();
        break;
      case ' ': {
        const m = firstMedia();
        if (m) mediaCommand({ el: m[0], op: 'toggle' });
        break;
      }
      case 'arrowleft':
      case 'arrowright': {
        const m = firstMedia();
        if (m) mediaCommand({ el: m[0], op: 'seekBy', value: k === 'arrowleft' ? -5 : 5 });
        break;
      }
      case 'm': {
        // Shift+M: 🔇 Stop sounds (everything viewers hear: the slide's media too, the game's sounds, the RPG music).
        if (e.shiftKey) {
          stopSounds();
          break;
        }
        const m = firstMedia();
        if (m) mediaCommand({ el: m[0], op: 'muted', value: !m[1].muted });
        break;
      }
      case 'u':
        // (A partner clue: only when its guessers buzz in, and for its steal.)
        if (partner && !partnerSteal(session) && !partnerBuzz(session)) {
          hint('Nobody buzzes on a partner clue');
          break;
        }
        // (A question pop-up is answered out loud, or typed: the host picks who.)
        if (!buzzing && askedUp(session)) {
          hint(`Nobody buzzes on a question pop-up: ${touchScreen.on ? 'tap a player, then ✔ Right' : '1–9 then Enter'}`);
          break;
        }
        // Buzzer mode: open the buzzers (after reading the clue, when the 📱 Phone buzzers card says the host opens them).
        if (!buzzing) return;
        openBuzzers();
        break;
      case 'y': {
        const m = firstMedia();
        if (m?.[1].openUrl && !openMediaPopup(m[1].openUrl)) toast(popupFailed(), 5000);
        break;
      }
      case 'delete':
      case 'backspace':
        // The RPG object whose card is open comes off the screen (Ctrl+Z brings it back).
        if (session.phase === 'rpg' && rpgObject) removeObj(rpgObject);
        else return;
        break;
      default:
        return;
    }
    e.preventDefault();
  }

  /**
   * A board game's move: roll (or spin) the round's own mover (D, the turn's 🎲 Roll, the check's). Not under the round's
   * title card (nobody would see it), nor over side dice or a side wheel: it waits until they're put away.
   */
  function moveRoll(): void {
    if (session.intro) return hint('Start the round first (N, or click the title card)');
    // (The turn of a player in a zone: the zone's own roll, once, HOST-UX-SPEC 3.4.)
    if (!toolOverlay(app.live) && midgame.zoneRoll()) return;
    const why = rollMover(game, session, app.live);
    // (Each says what to do first, as Enter's do: it goes once the way is picked, N is pressed…)
    if (why) hint(why);
  }

  /**
   * D (and the stage's menu): a board game's own roll (side dice up: those roll); else the dice on screen roll (again),
   * and with none up the last dice go up ready, as W puts a wheel up: D again rolls them, so nothing rolls on stream
   * unseen. Over a wheel or dice whose score effect isn't given yet it asks in the check first, as Esc does.
   */
  function dKey(): void {
    if (session.phase === 'boardgame') {
      // Side dice up (a space's roll, 🎲 Dice): D rolls them, as their ↻ Roll again does; the move waits for them.
      const side = sideTool(game, session, app.live);
      if (side?.kind === 'dice' && !session.intro) return void (toolBusy() || rollDice(app.live, session, side.preset, side.mover, true));
      return moveRoll();
    }
    if (toolBusy()) return;
    // (Under the scores too: they roll, as before.)
    const o = toolOverlay(app.live);
    if (o?.kind === 'dice') return rollDice(app.live, session, lastDice, false, true);
    // (Something else up with a score card left: the check asks about it first, as Esc's does.)
    if (scoreCardsLeft(o, session).length && mainNow?.id === 'tool') return goOn('esc', mainNow);
    openDice(app.live, lastDice);
    announce(`🎲 ${lastDice.name} up: D rolls them`);
  }

  /**
   * Shift+D: Move by, in the board game's turn box (SEVEN-CHANGES-SPEC §1.5), focused with its list open (the controls
   * shown first when H hid them). Not while ✎ Edit board is open (the turn box isn't there), nor while it's greyed.
   */
  async function focusMoveBy(): Promise<void> {
    // (Not under a window that covers the panel in one window, the 📜 Log or a check: it would open unseen, as Shift+B.)
    if (check || panelWindow) return;
    if (hideControls) {
      hideControls = false;
      await tick();
    }
    const sel = document.querySelector<HTMLSelectElement>('.play [data-move-by] select');
    if (!sel) return void hint('Move by is in the turn box: close ✎ Edit board first');
    if (sel.disabled) return void hint(sel.title);
    sel.focus();
    try {
      sel.showPicker();
    } catch {
      // (Where the list can't be opened from a key, it's focused: the arrows and Enter pick.)
    }
  }

  /**
   * W (and the stage's menu): spin the wheel on screen (a partner clue's on PARTNER UP!), else the first saved one; a
   * board game whose move is a wheel: that one, as D.
   */
  function wKey(): void {
    // A partner clue's PARTNER UP!: the partner wheel (W again: spin it again); teams, the picker's own team playing
    // it: the member wheel, for who describes.
    if (partner?.stage === 'pick') {
      const up = toolOverlay(app.live);
      if (describerWanted() || (up?.kind === 'wheel' && up.members)) memberSpin();
      else partnerSpin();
      return;
    }
    // A board game whose move is a wheel: W spins it, as D does (a side wheel up: that one spins).
    const { round } = boardNow(game, session);
    if (round?.mover.kind === 'wheel' && sideTool(game, session, app.live)?.kind !== 'wheel') return moveRoll();
    const o = app.live.overlay;
    if (toolBusy()) return;
    if (o?.kind === 'wheel') {
      if (wheelSpentUp(o, session, game)) toast('Every slice has landed: Restore them to spin again');
      else spinWheel(app.live, session, game);
    } else if (game.wheels[0]) openWheel(app.live, session, game.wheels[0]);
    else toast('No saved wheels: use the 🎡 Wheel button for a quick one');
  }

  /** T (and the stage's menu): start, pause or go on with the countdown; Shift+T (`more`): 10 more seconds. */
  function clockKey(more: boolean): void {
    // Shift+T: 10 more seconds on the countdown that's up (none up: one starts, as with T).
    const added = more && !!app.live.timer;
    if (added) addTime(app.live, 10);
    else if (app.live.timer && !app.live.timer.expired) toggleTimer(app.live);
    else startTimer(app.live, timerSeconds || clueTimer() || game.settings.defaultTimerSeconds || 30);
    // (A partner clue handing out its cards with none waiting for a phone goes live with it.)
    if (!added) partnerTimerStarted();
    // (Said once here: the running countdown stays quiet.)
    if (app.live.timer) announce(clockWords(app.live.timer, added ? 'more' : 'start'), 'clock');
  }

  /** Leaving a round takes a click: what N or Enter says instead (a played-out board, a slides round's last slide). */
  function clickToGoOn(label: string): string {
    return session.phase === 'slides' ? `Last slide: click ${label} to go on` : `Round complete: click ${label} to go on`;
  }

  /** N (and the stage's menu), Shift+N (`back`): the moment's next step, or the other way. */
  function nKey(back: boolean, repeat = false): void {
    const e = { shiftKey: back, repeat };
    // Something over the stage (a wheel, dice, the scores, a sheet, a roll-off, a pop-up), in any round: N is its blue
    // button (a tile's own tool: Show question ▶ or ▦ Done ▶ board; a pop-up: 👁 Reveal answer, then Next ▶; else Next ▶),
    // through the check. With the controls hidden, as a click on it: spin or roll first, then that step.
    if (!e.shiftKey && (mainNow?.id === 'tool' || mainNow?.id === 'popreveal')) {
      if (hideControls) overlayPrimary(true);
      else goOn('n', mainNow);
      return;
    }
    // A question pop-up with several slides, in any round: N its next slide (then 👁 Reveal answer), Shift+N the one before.
    if (askedUp(session) && !app.live.overlay) {
      if (e.shiftKey) slideStep(-1);
      else if (mainNow) goOn('n', mainNow);
      return;
    }
    // Shift+N goes the other way: the turn before, the player before in the reveals, or a clue's slide before.
    if (session.intro) {
      // The round's intro first (its title card, then a board's tiles and categories).
      if (!e.shiftKey) {
        if (mainNow) goOn('n', mainNow);
        else intro();
      }
    } else if (session.phase === 'boardgame') {
      // A board game's turn: N presses the blue button, whatever it says (🎲 Roll ▶, ▶ Move Ann: 5, what the space owes,
      // Next turn ▶: HOST-UX-SPEC 3.2). Shift+N: the turn before, never asking.
      if (e.shiftKey) boardTurn(-1);
      else if (turnStepNow()) boardPress('n', e.repeat);
      else if (mainNow) goOn('n', mainNow);
    } else if (session.phase === 'final' && session.finalStep === 'reveal') {
      // The reveals: N the blue button (the spotlit one's answer or wager, the next player), asking for the spotlit one's
      // verdict first; with everyone judged, N twice finishes (finishArmed). Shift+N: the player before.
      if (e.shiftKey) {
        if (finalBack(session) && session.final?.current) {
          // (Moved to them: Enter waits a moment before it judges them, as after N.)
          finalShownAt = Date.now();
          announce(`Spotlight: ${playerName(session, session.final.current)}`);
        }
      } else if (mainNow?.id === 'finish' && !leftMain.length) finalRevealNext();
      else if (mainNow) goOn('n', mainNow);
    } else if (session.phase === 'final') {
      // The Final's wagers (one missing: the keys go to its box), its question slides (Shift+N the one before), its
      // answer, the reveals starting: the blue button, asking first when something's left. Nobody plays it: N twice goes
      // on, as at the reveals' end (finishArmed).
      if (e.shiftKey) {
        if (session.finalStep === 'question') slideStep(-1);
      } else if (mainNow?.id === 'finalshow' && !session.final?.players.length) {
        if (finishArmed) goOn('n', mainNow);
        else {
          finishArmed = true;
          const after = game.rounds[session.currentRound + 1];
          if (wagerTile(session, game)) return hint(`Nobody plays this tile: press N again to go back to the board (or click ${mainNow.verb.label})`);
          hint(
            `Nobody plays this Final: press N again ${after ? `to go on to ${roundName(after, session.currentRound + 1)}` : 'for the 🏆 Results'} (or click ${mainNow.verb.label})`,
          );
        }
      } else if (mainNow) goOn('n', mainNow);
    } else if (session.phase === 'clue') {
      // Shift+N: a clue's question slide before. N: the blue button (the next slide, 👁 Reveal answer, ▦ Done ▶ board),
      // asking first when something's left (goOn), with the controls hidden too.
      if (e.shiftKey) slideStep(-1);
      // (A 🤝 partner clue too: N never spins, sends or judges; the check offers those. A Daily Double's splash: its
      // question, or with no wager the keys to its Wager box.)
      else if (mainNow) goOn('n', mainNow);
    } else if (session.phase === 'tiebreaker') {
      // The tiebreaker: N the blue button (the next slide, 👁 Reveal answer, ↩ Back to results, asking first while
      // nobody has won it); Shift+N the slide before.
      if (e.shiftKey) slideStep(-1);
      else if (mainNow) goOn('n', mainNow);
    } else if (session.phase === 'slides') {
      // A slides round: N the next slide; on the last one it says to click the blue button (only a click leaves a round).
      if (e.shiftKey) slideStep(-1);
      else if (mainNow?.clickOnly) hint(clickToGoOn(mainNow.verb.label));
      else if (mainNow) goOn('n', mainNow);
    } else if (session.phase === 'board' && !e.shiftKey && mainNow?.clickOnly) {
      // A played-out board goes on only from its button (N mashed after the last clue mustn't jump on stream).
      hint(clickToGoOn(mainNow.verb.label));
    } else if (session.phase === 'rpg' && mainNow?.id === 'turn') {
      // An adventure that takes turns (HOST-UX-SPEC 3.4): N is Next turn ▶, through the check; Shift+N the turn before.
      if (e.shiftKey) boardTurn(-1);
      else goOn('n', mainNow);
    } else if (session.phase === 'rpg' && !e.shiftKey) {
      // An RPG round has no blue button: N never leaves it, it says where the way on is.
      const here = game.rounds[session.currentRound];
      hint(
        `N doesn’t leave ${here ? roundName(here, session.currentRound) : 'this round'}: ${onVerb(game, session.currentRound).label} at the end of the tools row (it asks first)`,
      );
    } else if (session.phase === 'board' && !mainNow) {
      // The board has no blue button: N (or Shift+N) says what to do instead of nothing.
      hint('Pick a tile on the board: click it, or Enter on it');
    } else if (session.phase === 'end' && !e.shiftKey && !coWinnersHold(session) && tiedLeaders(session).length) {
      // The end screen has no blue button: a tie is settled in its box (N mashed after the Final mustn't start one on
      // stream). N says so, and the box flashes.
      hint('Tie for first: settle it in the tie box (O: a roll-off)');
      if (!hideControls) flashBox('.play .panel [data-tie]');
    }
  }
</script>

<svelte:window
  onkeydown={onkey}
  onpaste={onPaste}
  onpointermove={pointerMove}
  onkeydowncapture={(e) => {
    // Ctrl+Enter with the keys on the Start bar's question (its Not yet keeps Enter to itself): Start, as anywhere here.
    if (app.pregame && e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target instanceof Element && e.target.closest('[data-start-ask]')) {
      e.stopPropagation();
      return pregameKey(e);
    }
    menuShift = e.shiftKey;
    tabbing = e.key === 'Tab';
    viaKeys = true;
    if (e.key !== 'Escape' && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) otherInputAt = Date.now();
    // (Another key between two presses of the blue button: the second isn't a habit's double press, boardPress.)
    if (!['n', 'N', 'Enter', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key) && !e.repeat) boardKeyAt = null;
    if (tabbing || (e.key.startsWith('Arrow') && e.target instanceof Element && e.target.closest('.board, [data-space]'))) ringOff = false;
  }}
  onmousedowncapture={(e) => {
    // (The rest of a double-click that closed the check: no focus to what was under it either.)
    if (e.detail >= 2 && underGone(e)) {
      e.preventDefault();
      e.stopPropagation();
    }
  }}
  onclickcapture={(e) => {
    if (underGone(e)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (!swallowTap) return;
    swallowTap = false;
    e.preventDefault();
    e.stopPropagation();
  }}
  onpointerdowncapture={(e) => {
    menuShift = e.shiftKey;
    otherInputAt = Date.now();
    boardKeyAt = null;
    touchDown(e);
    tabbing = false;
    viaKeys = false;
    const b = e.target instanceof Element ? e.target.closest('button, [role="button"]') : null;
    if (b) pointed.add(b);
  }}
  onfocusin={(e) => {
    const el = e.target instanceof Element ? e.target : null;
    // The main button never counts, unless Tabbed to: "1, Enter" still awards with the keys on it. Nor does a button
    // clicked with the mouse that the app gives the keys back to (its window closed with Esc). Nor the rescue's guess at
    // the nearest button (the one with the keys turned off or went away), nor boardFocus's pick of the round's first
    // button (an Adventure's party chip): Enter or Space there would press a button nobody chose (▦ Done ▶ board after
    // ＋ Award, ◀ Previous round in the Final's wagers, Start 15s after H, H), not do what the keys say. Unless it's the
    // next row of the list the keys were in (✔ on one ✍ answer, then the next one's ✔): Enter presses that one too.
    const nextRow = !!el && !!tabbedList?.isConnected && tabbedList.contains(el);
    const guess = (rescuing() || placing) && !nextRow;
    // (The rescue's guess landing on the main button itself, as after H, H in a slides round, where no ⏱️ Start is
    // first in the panel: Enter there isn't its step either.)
    guessedMain = rescuing() && !nextRow && el?.matches('[data-next]') ? el : null;
    if (tabbing && el) pointed.delete(el);
    // (The keys the app gave a button after a step (focusQuiet): Enter there still goes through the checks below, as
    // partnerEnter's second-Enter guard, never a press of that button.)
    const quiet = focusedQuietly(el);
    tabbedTo = el && !quiet && (tabbing || (viaKeys && !guess && !pointed.has(el) && !el.matches('[data-next]'))) ? el : null;
    // (Noted while the button is still in the page: a removed one's closest() finds nothing.)
    tabbedList = tabbedTo instanceof Element ? tabbedTo.closest('ul, ol, [role="list"]') : null;
    tabbing = false;
    fields.focusin(e);
  }}
  oninput={(e) => fields.input(e as Event & { inputType?: string })}
/>

{#if joinShown}
  <!-- 📺 The join screen (one window, before Start): the Starting soon card on the stage, laid out where the stage is in
       the game (the same size and place: a crop set in OBS now fits the game), the host's line under it where the host
       panel is. Nothing here is secret. -->
  <main class="join-cover" aria-label="Join screen" data-join-screen>
    <div class="join-stage">
      <div class="stage-box" data-stage-box role="region" aria-label="Stage">
        <Stage background={stageKey}>
          <AudienceView {game} {session} live={soonLive} role="single" />
        </Stage>
      </div>
    </div>
    <div class="join-host">
      <!-- The room's line, as the Start bar's: someone asking to join is answered right here (the first one, "+1 more"
           after it, one by one), so the set-up page stays off stream. -->
      <span class="small join-line" role="status" data-join-host-line>
        {#if roomUp && asksNow.length}
          <JoinAsk
            phone={asksNow[0]}
            full={session.players.length >= game.settings.maxPlayers}
            down={remote.status !== 'online'}
            line
            onadd={addPhonePlayer}
            onreject={rejectPhone}
          />
          {#if asksNow.length > 1}<span class="muted">(+{asksNow.length - 1} more)</span>{/if}
        {:else if roomUp}📱 Room <b>{remote.code}</b> · {joinedText}
        {:else}Viewers see the Starting soon card{/if}
      </span>
      <!-- The card's countdown, the same as 📺 On stream's. -->
      <span class="small join-soon" data-join-soon>
        {#if app.live.soonAt}
          <span role="timer">{soonLeft ? `Starting in ${Math.floor(soonLeft / 60)}:${String(soonLeft % 60).padStart(2, '0')}` : 'Starting now!'}</span>
          <button class="small" onclick={() => (app.live.soonAt = undefined)} aria-label="Stop countdown">■ Stop</button>
        {:else}
          <button
            class="small"
            disabled={!pregame.soonMinutes || pregame.soonMinutes < 0}
            onclick={() => (app.live.soonAt = Date.now() + pregame.soonMinutes * 60_000)}
            title="The Starting soon card counts down from it (📺 On stream sets the minutes)">▶ Start {pregame.soonMinutes || 5} min</button
          >
        {/if}
      </span>
      <button use:takeFocus onclick={leaveJoinScreen} title="Back to the set-up page (Esc)">◀ Back to setup <kbd aria-hidden="true">Esc</kbd></button>
      <button class="primary" use:oneShot onclick={() => ((joinScreen = false), void startClicked())} disabled={!session.players.length}>Start game ▶</button>
    </div>
  </main>
{:else if app.pregame}
  <main class="pregame">
    <div class="pregame-top">
      <!-- ▶ Play lands here (keyboard and screen reader users start at the top of the page, not on <body>). The game's
           name shows on stream: it's renamed right here. -->
      <div class="title-row">
        {#if pregame.renaming}
          <input
            class="title-in"
            value={game.title}
            maxlength="120"
            aria-label="Game title"
            use:takeFocus
            onfocus={(e) => e.currentTarget.select()}
            onkeydown={(e) => {
              if (e.key === 'Enter') rename(e.currentTarget.value);
              else if (e.key === 'Escape') {
                e.stopPropagation();
                pregame.renaming = false;
              }
            }}
            onblur={(e) => pregame.renaming && rename(e.currentTarget.value, !e.relatedTarget)}
          />
        {:else}
          <!-- (A double-click on it, or F2 while it has the keys, renames it too.) -->
          <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
          <h1
            tabindex="-1"
            use:titleFocus
            ondblclick={() => (pregame.renaming = true)}
            onkeydown={(e) => e.key === 'F2' && (e.preventDefault(), (pregame.renaming = true))}>{game.title}</h1
          >
          <button
            class="ghost small"
            onclick={() => (pregame.renaming = true)}
            title="The game's name shows on stream (the title card, the audience window) · F2 or a double-click on it">✎ Rename</button
          >
          {#if untitled}<span class="warn small" data-warn="untitled">Name your game: its title shows on stream.</span>{/if}
        {/if}
      </div>
      {#if keptGame}
        {@const kept = keptGame}
        {@const scores = keptScores(kept.game, kept.session)}
        <!-- A game kept to resume (Exit › Keep): what it is (where it got to, its scores), to play on with it here, or set
             up a fresh one below (Start replaces it, asking first when it would lose points or tiles played). -->
        <div class="resume-card" role="group" aria-label="Game in progress">
          <span>
            ⏸ Game in progress: <b>{kept.game.title}</b
            >{#if keptWhere.name}{` · ${keptWhere.name}${keptWhere.at ? ` (${keptWhere.at})` : ''}`}{/if}{#if scores}{` · ${scores}`}{/if}
            <span class="muted small">· saved {savedWhen(kept.savedAt)}</span>
            {#if keptRoom}<span class="small">· 📱 Its phones wait in room <b>{keptRoom}</b>: ▶ Resume it goes back to them.</span>{/if}
          </span>
          <button class="primary" use:oneShot onclick={() => void resumeKept(false)}>▶ Resume it</button>
          {#if !app.playerOnly && kept.game.id === app.game.id && editsDiffer}
            <button
              use:oneShot
              onclick={() => void resumeKept(true)}
              title="Play on with the editor's current version of this game (fixed typos, new slides…). Scores and used tiles are kept."
            >
              Resume with my edits
            </button>
          {/if}
          <span class="muted small">Or start fresh below: Start game replaces it{keptLoses ? ' (it asks first)' : ''}.</span>
        </div>
      {/if}
    </div>
    <!-- Wide windows: who's playing on the left, how it's played and shown on the right. -->
    <div class="cols">
      <div class="col">
        <section class="part" data-place="play:players" aria-labelledby="pregame-players">
          {#if pregameTeams}
            <!-- Phone buzzer teams: each row is a team, and people join it from their phone with their own name. -->
            <h2 id="pregame-players">👥 Teams</h2>
            <p class="hint">
              Each row is a team; people join it from their phone{app.playerOnly ? '' : ' (kept with the game for next time). Start scores are for tonight'}.
              Names and colors can still change during the game.
            </p>
          {:else}
            <h2 id="pregame-players">👥 Players</h2>
            <p class="hint">
              Who's playing{app.playerOnly ? '' : ' (kept with the game for next time). Start scores are for tonight'}. Names and colors can still change during
              the game.
            </p>
          {/if}
          <!-- Each player's own starting values, under their row with the start scores (a game with stats of players' own). -->
          {#snippet ownStarts(id: string)}
            <PlayerStarts
              {game}
              {id}
              name={session.players.find((p) => p.id === id)?.name ?? ''}
              onStream={!wantAudience}
              onset={(f, v) => pregame.setStartStat(id, f, v)}
            />
          {/snippet}
          <!-- (One window: the 🔒 host-only stats the boxes leave out, said once under the list.) -->
          {#snippet startsNote()}
            {#if !wantAudience}<StartsSecretNote {game} />{/if}
          {/snippet}
          <!-- Deleting is done at once: the note under the list offers Undo. -->
          <PlayerList
            bind:this={pregame.roster}
            bind:players={session.players}
            max={game.settings.maxPlayers}
            showScores
            avatars={!app.playerOnly}
            quiet={!wantAudience}
            rowMenu
            phone={rowPhone}
            phoneActs={pregame.rowActs}
            onfree={(id) => kickPhone(id, true)}
            onletback={(id) => kickPhone(id, true)}
            onkick={(id) => kickPhone(id)}
            teams={pregameTeams}
            members={pregameTeams && session.remote ? teamMembers : undefined}
            team={pregame.rowTeam}
            onkickall={(id) => kickPhone(id)}
            onkickmember={kickTeamMember}
            onmove={moveTeamMember}
            onraise={game.settings.maxPlayers < MAX_PLAYERS ? raiseMost : undefined}
            starts={playerFields(game).length ? ownStarts : undefined}
            {startsNote}
            startsSet={ownStartsSet(
              game.players,
              playerFields(game).filter((f) => wantAudience || (statWhere(f) !== 'hidden' && statWhere(f) !== 'holder')),
            )}
          />
          {#if keyedOut.length && game.theme?.stageBg}
            <p class="warn small" data-warn="chroma">
              ⚠ {nameList(keyedOut.map((p) => p.name || 'A player'))}’s color is close to the chroma key ({keyWhere}): OBS would key it out on stream. Pick
              another color{otherKey && !app.playerOnly ? `, or a ${otherKey} key` : ''}.
            </p>
          {/if}
          {#if keyedTheme.length && game.theme.stageBg}
            <p class="warn small" data-warn="chroma-theme">
              ⚠ Some of the theme’s colors are close to the chroma key ({keyWhere}): OBS would make them see-through on stream ({keyedTheme
                .join(', ')
                .toLowerCase()}).{app.playerOnly
                ? `${otherKey ? ` A ${otherKey} key would keep them.` : ''} Ask whoever made it for a copy with other colors.`
                : ` Pick others in 🎨 Theme${otherKey ? `, or a ${otherKey} key` : ''}.`}
            </p>
          {/if}
          {#if keyedRounds.length && game.theme.stageBg}
            <p class="warn small" data-warn="chroma-rounds">
              ⚠ Some of the rounds’ colors are close to the chroma key ({keyWhere}): OBS would make them see-through on stream ({keyedRounds.join(
                ', ',
              )}).{app.playerOnly
                ? otherKey
                  ? ` A ${otherKey} key would keep them.`
                  : ''
                : ` Pick others in their round’s editor${otherKey ? `, or a ${otherKey} key` : ''}.`}
            </p>
          {/if}
          {#if !session.players.length}
            <div class="row">
              <!-- (Plain words: "＋ Add player" here would look like a button.) -->
              <span class="warn">Add {pregameTeams ? 'teams' : 'players'} above to start, or</span>
              <button onclick={addSamplePlayers}>＋ Add 3 sample {pregameTeams ? 'teams' : 'players'}</button>
            </div>
          {/if}
        </section>
        <div class="part" data-place="play:buzzers">
          <PhoneRoom
            {session}
            settings={game.settings}
            onset={setBuzzSetting}
            max={game.settings.maxPlayers}
            onstart={startRoomHere}
            onadd={addPhonePlayer}
            onreject={rejectPhone}
            ongive={givePhoneSeat}
            onclose={closePhoneRoom}
            onlock={lockSeats}
            {lockHint}
            onsetup={app.playerOnly ? undefined : () => (pregame.showSettings = true)}
            onpick={(id) => pregame.roster?.focusRow(id)}
            uses={phoneUsesNow}
          >
            {#snippet buzztest()}{@render buzzTest()}{/snippet}
          </PhoneRoom>
        </div>
        {#if !twoCols.current}{@render beforeStart()}{/if}
      </div>
      <div class="col">
        <GameRules
          s={game.settings}
          players={session.players.length}
          teams={pregameTeams}
          hasFinal={game.rounds.some(isFinal)}
          owners={roundsOwning(game)}
          phones={phonesOn}
          onset={setBuzzSetting}
          {passNote}
        />

        <section class="part" aria-labelledby="pregame-display">
          <h2 id="pregame-display">🖥 Display</h2>
          <ModeCards dual={wantAudience} onsingle={() => pickDisplay(false)} onaudience={() => pickDisplay(true)} />
          <!-- The audience window's own buttons, under the cards: open it now (Start opens it too), bring it forward (A),
               or close it, apart and asking first. (What viewers see in one window, the sound and a window closed by
               accident are said once, in ✅ Before you start.) -->
          {#if dual}
            <div class="row aud-line small" data-audience-line>
              {#if pregame.askCloseAud}
                <InlineAsk
                  text="Close the audience window? Your stream capture goes black."
                  ok="Close it"
                  cancel="Keep it"
                  danger
                  focusCancel
                  onok={() => ((pregame.askCloseAud = false), closeAudienceWindow())}
                  oncancel={() => (pregame.askCloseAud = false)}
                />
              {:else}
                <span class="good-ink">📺 Audience window open ✓</span>
                <button class="small" onclick={() => void openAudience()} title="Bring it to the front (A)">Bring it forward</button>
                <button class="small ghost aud-close" onclick={() => (pregame.askCloseAud = true)} title="Close it (asks first: your stream capture goes black)"
                  >Close it</button
                >
              {/if}
            </div>
          {:else if wantAudience && !audience.lost}
            <div class="row aud-line small" data-audience-line>
              <span class="muted">📺 Audience window: not open yet (Start opens it)</span>
              <button class="small" onclick={() => void openAudience()} title="Open it now, to set up its capture in OBS or Discord (A)">📺 Open it now</button>
            </div>
          {/if}
          <!-- 🖨 The answer key: the game's clues and answers on a sheet of their own (a window, or a file), never on this page. -->
          <div class="row aud-line small" data-answer-key>
            <button
              class="small"
              onclick={() => void answerKey()}
              title="Every clue, answer and host note on a sheet in a window of its own, to print (keep that window off your stream). Also in ❔ Help during the game."
              >🖨 Answer key</button
            >
            <button class="small ghost" onclick={() => void answerKey(true)} title="Save the answer key as a page to open on your phone or print"
              >📄 Save it as a file</button
            >
            <span class="muted"
              >{wantAudience ? 'Every answer, for your eyes only' : 'In one window you see answers only once revealed: keep this sheet at hand'}</span
            >
          </div>
        </section>

        <section class="part" data-place="play:stream" aria-labelledby="pregame-stream">
          <!-- Rare setup, folded: its line says what's set (this computer remembers whether it was left open; it opens by
               itself while the countdown runs). -->
          <details class="fold" bind:open={() => streamFold.open, (v) => streamFold.set(v)} data-stream-fold>
            <summary><h2 id="pregame-stream">📺 On stream</h2> <span class="muted small">· {streamGistNow}</span></summary>
            <OnStream
              {stream}
              {setStream}
              rpg={game.rounds.some(isRpg)}
              phones={phonesOn}
              {dual}
              bind:soonMinutes={pregame.soonMinutes}
              {soonLeft}
              pregame={wantAudience ? undefined : { show: () => (joinScreen = true) }}
              bind:showBtn={joinBtn}
            />
          </details>
        </section>
        <!-- Two columns: the checks at the foot of this one, in view next to Start (the 📱 card makes the left one long). -->
        {#if twoCols.current}{@render beforeStart()}{/if}
      </div>
    </div>

    <!-- Always in view at the foot of the window, however long the page above gets. -->
    <div class="actions">
      <!-- (On a phone, "◀ Back": " to editor" is left for screen readers, so the bar fits a 320px screen.) -->
      <button class="ghost" onclick={() => backToEditor()}
        >◀ Back{#if !app.playerOnly}<span class="to-editor">{' '}to editor</span>{/if}</button
      >
      <!-- The notes wrap in their own room: Start stays at the right end of the bar, on its line. -->
      <span class="notes">
        {#if pregame.startAsk}
          <!-- Start asks here (not a pop-up), one question for both: phone buzzers on with no room (📱 Start the room is the
               answer to press), and a game in progress it would throw away (▶ Resume it instead, or Start new game, red).
               Not yet leaves things as they are; a later Ctrl+Enter answers the last button. -->
          {@const where = [keptWhere.name, keptWhere.at].filter(Boolean).join(', ')}
          {@const lost = `the game in progress${where ? ` (${where})` : ''}`}
          <!-- (Some players' phones not in the room yet: who, as it is now.) -->
          {@const notIn = notJoined(pregame.notIn, pregameTeams)}
          {@const noRoom = keptRoom
            ? `no room is started for a new game (the game in progress's phones wait in room ${keptRoom}: ▶ Resume it goes back to them)`
            : "the buzzer room isn't started: no phone can join"}
          <span class="start-ask" data-start-ask>
            <InlineAsk
              text={pregame.startAsk.noRoom && pregame.startAsk.lose
                ? `Start without phones, and discard ${lost}? Phone buzzers are on, but ${noRoom}.`
                : pregame.startAsk.lose
                  ? `Start a new game? The game in progress${where ? ` (${where})` : ''} is discarded.${notIn ? ` ${notIn}` : ''}`
                  : pregame.startAsk.noRoom
                    ? `Phone buzzers are on, but ${noRoom}.`
                    : `${notIn} Start anyway?`}
              alts={[
                ...(pregame.startAsk.lose ? [{ label: '▶ Resume it instead', onclick: () => void resumeKept(false) }] : []),
                ...(pregame.startAsk.noRoom ? [{ label: '📱 Start the room', onclick: () => void startRoomHere(), strong: true }] : []),
              ]}
              ok={pregame.startAsk.noRoom ? 'Start without phones' : pregame.startAsk.lose ? 'Start new game' : 'Start anyway'}
              danger={pregame.startAsk.lose}
              plain={!pregame.startAsk.lose}
              cancel="Not yet"
              focusCancel
              onok={() => void startAnyway()}
              oncancel={() => (pregame.startAsk = null)}
            />
          </span>
        {:else if roomUp}
          <!-- The room's live line, in sight however far the 📱 card is scrolled: who's asking to join, with the card's
               ✔ Add and ✕ No, else the code, who's in and who it's waiting for. One height whatever it says, so the
               bar never jumps. -->
          <span
            class="small room-note"
            class:warn={remote.status !== 'online'}
            class:ok={allIn && !asksNow.length}
            role="status"
            tabindex="-1"
            bind:this={pregame.roomLine}
            data-room-line
          >
            {#if asksNow.length === 1}
              <JoinAsk
                phone={asksNow[0]}
                full={session.players.length >= game.settings.maxPlayers}
                line
                onadd={(conn, name) => lineAnswer(() => addPhonePlayer(conn, name))}
                onreject={(conn) => lineAnswer(() => rejectPhone(conn))}
              />
            {:else if asksNow.length}
              <span class="txt">📱 <b>{asksNow.length}</b> want to join</span>
              <button class="small" onclick={showAsks} title="Show them in 📱 Phone buzzers, each with ✔ Add and ✕ No">Show ↓</button>
            {:else}
              {@const more = remote.status === 'online' ? waitingFor(joined.waiting) : ''}
              <span class="txt" title={more ? `${joinedText} · waiting for ${joined.waiting.join(', ')}` : undefined}
                >📱 Room <b>{remote.code}</b> · {joinedText}{more ? ` · ${more}` : ''}</span
              >
            {/if}
          </span>
        {/if}
        {#if keptGame && !pregame.startAsk}
          <!-- (Start replaces it: said by Start, as the card above it may be scrolled away.) -->
          <span
            class="muted small"
            data-kept-note
            title={keptLoses
              ? 'Start game asks before replacing it; ▶ Resume it (at the top) plays on with it'
              : 'Start game replaces it; ▶ Resume it (at the top) plays on with it'}>⏸ A game in progress is kept</span
          >
        {/if}
        {#if !session.players.length}<span class="muted small">Add {pregameTeams ? 'teams' : 'players'} to start</span>{/if}
        {#if checks.length}
          <!-- One pointer to the ✅ Before you start card's checks, which can be out of sight (a 720-high window). -->
          <button class="ghost small" data-checks-pointer onclick={toChecks} title="Show them in ✅ Before you start"
            >{warnings ? `⚠ ${warnings} to check` : `ℹ ${checks.length} note${checks.length === 1 ? '' : 's'}`}</button
          >
        {/if}
      </span>
      <button
        class="primary big"
        use:oneShot
        onclick={() => void startClicked()}
        disabled={!session.players.length}
        aria-keyshortcuts="Control+Enter"
        title={!session.players.length
          ? `Add ${pregameTeams ? 'teams' : 'players'} to start`
          : pregame.startAsk?.lose
            ? 'Answer the question beside it first: Start new game, or Ctrl+Enter again'
            : `Start the game${wantAudience && !dual ? ', opening the audience window to capture in OBS' : ''} (Ctrl+Enter)`}
      >
        {wantAudience && !dual ? '📺 Open audience window & start' : 'Start game ▶'}
        {#if session.players.length}<kbd class="start-key" aria-hidden="true">Ctrl+⏎</kbd>{/if}
      </button>
    </div>
  </main>
{:else}
  <!-- Right-clicking a player anywhere here (the stage, the host panel) gives their menu, and the stage or the main button
       the moment's, as do Shift+F10 on it and a long press on a touch screen. The page's main part, named by the game's
       title (for screen readers). -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <main
    class="play"
    class:hidden={hideControls}
    class:still={!pointerMoved}
    class:ring-off={ringOff}
    class:side
    class:dual
    class:logged={dual && showLog}
    oncontextmenu={hostMenu}
    use:focusRescue
    use:longPress
  >
    <h1 class="sr-only">{game.title}</h1>
    <!-- The stage keeps a floor: the host panel's tall parts (tools, Final, results, RPG and board game rounds) scroll. -->
    <div class="stage-area" class:dual>
      <!-- (Named, as the host panel is, so a screen reader can jump between them.) -->
      <div
        class="stage-box"
        data-stage-box
        role="region"
        aria-label="Stage"
        ondragover={(e) =>
          itemDrag.now ? itemOver(e) : (session.phase === 'rpg' || !!momentKey) && e.dataTransfer?.types.includes('Files') && e.preventDefault()}
        ondrop={(e) => (itemDrag.now ? itemDrop(e) : dropOnStage(e))}
        ondragleave={() => itemDrag.now && (dropHover.at = null)}
        oncontextmenu={stageMenu}
        onpointerdowncapture={(e) => (stagePt = { x: e.clientX, y: e.clientY })}
        onclickcapture={stageWhileCheck}
      >
        <!-- (One window: the key under every screen, as in the audience window. The mirror stays black: no viewer sees it.) -->
        <Stage hostOnly={dual} background={dual ? undefined : stageKey}>
          <AudienceView
            {game}
            {session}
            live={app.live}
            role={dual ? 'mirror' : 'single'}
            onpick={stagePick}
            ontilemenu={tileMenu}
            onpicker={(id) => setPicker(session, session.currentPickerId === id ? undefined : id)}
            onspotlight={spotlight}
            onact={stageAct}
            onobject={objectClicked}
            onavatar={avatarAct}
            onobjectmove={objectMoved}
            onpickup={objectPicked}
            ongroupmove={(players, objects) => moveGroup(game, session, players, objects)}
            onband={bandPicked}
            selectedObjects={rpgSelObjects}
            ontoken={tokenAct}
            onspace={spaceAct}
            onspacecard={(id) => ((hideControls = false), (bgSpace = id))}
            onzonecard={(id) => ((hideControls = false), (bgSpace = bgSpace === `zone:${id}` ? null : `zone:${id}`))}
            {selected}
            onshopbuy={(item) => app.live.overlay?.kind === 'shop' && shopBuy(game, session, app.live.overlay, selected, item, {}, !dual)}
            onuncover={uncoverOne}
            onitemstart={() => startStep(session)}
            onitemedit={editItem}
            onplacedstart={(key) => (touchSlide(session, key), startStep(session, game))}
            onplacededit={editPlaced}
          />
        </Stage>
      </div>
      {#if dual}
        <HostInfo {game} {session} />
      {/if}
    </div>
    {#if stageNote}
      <!-- Two windows: a click on the stage that opened the check says where it is, there, a moment. -->
      <div class="stage-note" style:left="{stageNote.x}px" style:top="{stageNote.y}px" role="status">{CHECK.seePanel}</div>
    {/if}
    {#if picturePick}
      {@const pp = picturePick}
      <!-- 🖼️ Picture here… or 🎞️ Video here…: the picker drops from where the stage was clicked. -->
      <div class="pic-anchor" style:left="{pp.x}px" style:top="{pp.y}px">
        <MediaPicker
          kind={pp.kind}
          onpick={async (id) => {
            pictureDone();
            try {
              if (pp.kind === 'video') {
                const { el, mayNotPlay } = await addVideo(game, session, pp.key, id, pp.at);
                landed(el, pp.key, mayNotPlay);
              } else landed(await addPicture(session, pp.key, id, pp.at), pp.key, false);
            } catch (err) {
              toast(err instanceof Error ? err.message : String(err), 4000);
            }
          }}
          onclose={pictureDone}
        />
      </div>
    {/if}
    {#if itemsEdit}
      <LiveItemsEditor
        key={itemsEdit.key}
        id={itemsEdit.id}
        image={itemsEdit.image}
        placed={itemsEdit.placed}
        under={roundSlideOnStage(session, game)}
        {dual}
        onclose={() => (itemsEdit = null)}
      />
    {/if}
    {#if dragGhost.now}
      <!-- An avatar dragged off the stage (over the host panel), by the pointer. -->
      <div class="drag-ghost" style:left="{dragGhost.now.x}px" style:top="{dragGhost.now.y}px" aria-hidden="true">
        <Avatar player={dragGhost.now.player} size={44} />
      </div>
    {/if}
    {#if hideControls}
      <!-- (Never where the focus rescue puts the keys: then it would show, on stream. Tab reaches it.) -->
      <button
        class="show-controls"
        class:shown={pointerMoved || !!check?.held || hintPulse}
        class:pulse={heldNote || hintPulse}
        data-hint-pulse={hintPulse || undefined}
        onclick={() => ((hideAgain = false), (hideControls = false), check?.held && (check = { ...check, held: false, at: Date.now() }))}
        title="H"
        data-no-rescue>Show controls</button
      >
      {#if heldNote}<div class="toast note-pill" data-toast role="status" data-goon-held>{CHECK.hiddenNote}</div>
      {:else if hideNote}<div class="toast note-pill" data-toast role="status"
          >{coarse ? 'Tap the screen, then Show controls (top right), to bring the controls back' : 'Press H to bring the controls back'}</div
        >{/if}
    {:else}
      {#snippet rankRowNow()}
        {#if ranking}
          {@const r = ranking}
          <RankRow
            {game}
            {session}
            rank={r}
            {sym}
            onpick={(id) => (r.order = rankPick(r.order, id))}
            ontie={() => (r.order = rankTie(r.order))}
            ongive={giveRank}
            oncancel={() => (ranking = null)}
          />
        {/if}
      {/snippet}
      <HostPanel
        {game}
        {session}
        missFree={deductFree}
        bind:selected
        bind:amount
        bind:amountOwn
        bind:adjust={amountOpen}
        bind:rpgObject
        bind:rpgSelObjects
        rpgAgain={rpgAgain ? selectAgain : null}
        onrpgclear={clearRpgSelection}
        bind:rpgMap
        bind:rpgAsk
        bind:rpgMapSend
        bind:bgSpace
        bind:editingScore
        bind:wagerLimitsOff
        {wagerPhones}
        {wagerNote}
        {finalTyped}
        {answersNote}
        onshowanswer={showAnswer}
        onfinalshown={(id) => {
          if (id === session.final?.current) finalShownAt = Date.now();
        }}
        bind:timerSeconds
        ontimerstart={partnerTimerStarted}
        bind:bgSteps
        {undoText}
        {redoText}
        {pickerPending}
        {finishArmed}
        onaward={press}
        onright={(id) => quickVerdict(id, true)}
        onwrong={(id) => quickVerdict(id, false)}
        onreveal={revealToggle}
        onslide={slideStep}
        onback={() => back()}
        oncancelclue={cancelClue}
        onasktoken={askToken}
        askcancel={stageAsk ?? tokenQuestionAsked ?? scoreQuestion ?? keepQuestion ?? kickQuestion ?? takeBackQuestion}
        onreopen={reopenTile}
        onanswerkey={(save) => void answerKey(save)}
        onundo={doUndo}
        onredo={doRedo}
        {everyone}
        {askTyped}
        onaskjudge={(id, sign) => {
          const a = askedUp(session);
          // (At its worth: a verdict, as ✔ / ✘ on a clue's typed answer.)
          if (a) award(sign, [id], amount ?? a.value ?? 0, true, amount == null || amount === a.value);
        }}
        onaskjudgeall={askJudgeAllNow() ? askJudgeAll : undefined}
        {tbTyped}
        ontbjudge={(id, sign) => (sign > 0 ? tiebreakWin(1, [id]) : award(-1, [id], 0, true, true))}
        ontbjudgeall={tbJudgeAllNow() ? tbJudgeAll : undefined}
        {choicesNote}
        onanswerjudgeall={() => (judgeAll(), answersJudged())}
        onanswerwall={answerWallSet}
        answerPhones={app.live.phones ?? []}
        onanswerjudge={(id, sign) => {
          // (The first right answer picks next, not whoever was ticked last.)
          award(sign, [id], amount ?? info?.value ?? null, !session.scoreLog.some((e) => !e.undone && e.clueId === info?.clue.id && (e.right ?? e.delta > 0)));
          answersJudged();
        }}
        onnextround={() => nextRound(1)}
        unranked={go.unranked}
        onprevround={() => nextRound(-1)}
        ongotoround={(i) => nextRound(i - session.currentRound)}
        onbackfromfinal={backFromFinal}
        onbackfromend={backFromEnd}
        onrematch={rematch}
        sample={(id, name) => samples.get(id) === name}
        onskipintro={() => skipIntro(session)}
        onpartnerspin={partnerSpin}
        onpartnerclock={partnerClock}
        onpartnertakeback={partnerTakeBack}
        oncardtakeback={cardTakeBack}
        onpartnermemberspin={memberSpin}
        onpartnerjudge={partnerJudge}
        onpartnerwrong={partnerWrong}
        onfinalstep={finalStep}
        ontiebreaker={tiebreaker}
        ontiebreakerdone={tiebreakerDone}
        ontiebreakwin={(id) => tiebreakWin(1, [id])}
        oncowinners={winnerCue}
        onjudge={judge}
        logOpen={showLog}
        onlog={(o) => {
          if (o?.all) logScoresOnly = false;
          showLog = !!o || !showLog;
        }}
        onplayers={openPlayers}
        playersCards={cardsOn}
        onrules={() => (showRules = true)}
        oncovermenu={(e) => showMenu(e, [{ label: '✎ The card’s words…', onclick: () => ((rulesWords = true), (showRules = true)) }])}
        rulesTip={roundRulesTip(game, rulesRound)}
        onpickermenu={pickerChipMenu}
        {dual}
        {side}
        onaudience={toggleAudience}
        onscores={toggleScores}
        onsound={() => (showSound = true)}
        onkeys={() => (showKeys = true)}
        oncloseoverlay={() => closeOverlay()}
        ontoolaway={toolAway}
        onopenbuzzers={openBuzzers}
        bind:boxMenu
        bind:playerVerbs={boxVerbs}
        bind:asking={panelAsking}
        {markSince}
        goon={goPanel}
        clicknote={clickNote}
        onclipped={(text) => hint(text)}
        tieNames={tie.length ? nameList(tie.map((id) => playerName(session, id))) : ''}
        inQueue={queueRows.map((r) => r.id)}
        onrolltie={rollTie}
        {phonesDown}
        {phonesPaused}
        {passNames}
        passedIds={passed.map((x) => x.seatId)}
        {allPassed}
        onrolloff={(ids) => rolloff(ids, game.settings.rollOffDie || 20, 'tiebreak')}
        onwhofirst={() => !toolBusy() && rollUp(upHost())}
        onmoveby={() => void focusMoveBy()}
        onhide={hideByButton}
        onexit={exitGame}
        rankRow={ranking ? rankRowNow : undefined}
      >
        {#snippet buzzExtra()}
          {#if buzzing && buzz.phase === 'answering' && buzz.answering && buzz.by}
            <span class="buzzed-by" role="status">🔔 {whoBuzzed(playerName(session, buzz.answering), buzz.by)} buzzed</span>
          {/if}
          {#if buzzing && buzz.phase === 'answering' && buzz.answering}
            <button onclick={skipAnswering} title="No points taken: they can't buzz again on this clue, and the next in the buzz order answers">
              ⏭ {playerName(session, buzz.answering)} passes
            </button>
          {/if}
          {#if nextInLine}
            <button onclick={() => takeNext(nextInLine.id, nextInLine.by)} title="They answer now (the buzzers stay open for the others until then)"
              >→ Next in line: {nextInLine.name}</button
            >
          {/if}
          {#if queueRows.length}
            <ol class="buzz-queue" aria-label="Buzz order">
              {#each queueRows as r (r.id)}
                <!-- (In the order they buzzed: the one answering now in bold, those who missed struck out where they are.) -->
                <li class:out={r.out} class:now={r.id === buzz.answering}>
                  {r.rank}. {r.name}{#if r.rolled}&nbsp;🎲 {ordinal(r.rolled)}{/if}{#if r.after}&nbsp;<span class="muted">{r.after}</span>{/if}
                </li>
              {/each}
            </ol>
          {/if}
        {/snippet}
        {#snippet phoneChip()}
          {#if phonesOn}
            <PhoneChip
              {session}
              settings={game.settings}
              onrules={() => ((rulesRing = true), (showRules = true))}
              max={game.settings.maxPlayers}
              onstart={startPhoneRoom}
              onadd={addPhonePlayer}
              onreject={rejectPhone}
              ongive={givePhoneSeat}
              onlock={lockSeats}
              onset={setBuzzSetting}
              {lockHint}
              onpick={(id) => ((hideControls = false), openCards(id))}
              {notBack}
              newCodeShown={codeOnCover(app.live) === 'new'}
              joinCodeShown={codeOnCover(app.live) === 'join'}
              onshowjoin={showJoinCode}
              {setStream}
              buzztest={phones.practiceMoment && !app.pregame ? buzzTest : undefined}
              lockedWaiting={phones.lockedWait && session.remote?.locked ? playerName(session, phones.lockedWait) : undefined}
              onshowcode={showNewCode}
            />
          {/if}
        {/snippet}
        {#snippet tools()}
          <ToolLauncher
            onrank={rankWhyNot(game, session) ? undefined : () => (ranking ? (ranking = null) : openRank())}
            rankOn={!!ranking}
            {game}
            {session}
            {dual}
            {selected}
            asking={panelAsking}
            onrolloff={rolloff}
            onstopsounds={soundOn ? stopSounds : undefined}
            oncardtakeback={cardTakeBack}
            onpartnertakeback={partnerTakeBack}
            ondealgone={dealGone}
          />
          <!-- A plate's "+N" list: here, so in one window it stays in the panel (see PlateMore.svelte). -->
          <PlateMore {game} {session} {dual} menu={tokenMenuFor} />
        {/snippet}
      </HostPanel>
    {/if}
  </main>
  {#if showLog && (dual || panelBox)}
    <!-- Single window: in the host panel's own box (scrolling there), never over the stage viewers see. -->
    <ScoreLog
      {game}
      {session}
      {sym}
      hide={!dual}
      bind:scoresOnly={logScoresOnly}
      area={panelBox}
      beside={dual ? logBeside : null}
      spinning={spinningIds}
      undos={undone}
      onreopen={reopenTile}
      onback={undoBackTo}
      onredoto={redoUpTo}
      onredoone={redoOne}
      onclose={() => (showLog = false)}
    />
  {/if}
  {#if showPlayers}
    <!-- One window: over the band under the stage, as wide as it is, its words in the title's ⓘ and Done beside ✕, so
         the players' cards have the room (a few in sight at once on a laptop). -->
    {@const them = pregameTeams ? 'teams' : 'players'}
    {@const phoneWords = ` 📱 Free seat and ⛔ Kick act on their phone (↩ Let back undoes a kick for 2 minutes; Ctrl+Z doesn’t).`}
    {@const about = cardsOn
      ? `Their score and tokens are under each row (✎ to set); ✎ Edit players adds, removes, renames, recolors and reorders ${them}.${phoneWords}`
      : `Add, remove, rename, recolor and reorder ${them}; their score is under each row (✎ to set).${phoneWords}`}
    <!-- Every click, change or dropped row (a player dragged to a new place) in here ends a step (see commitRoster, in host/midgame.svelte.ts). -->
    <div
      class="backdrop"
      class:in-panel={!!panelBox}
      style:top={panelBox ? `${panelBox.top}px` : undefined}
      style:left={panelBox ? `${panelBox.left}px` : undefined}
      style:width={panelBox ? `${panelBox.width}px` : undefined}
      style:height={panelBox ? `${panelBox.height}px` : undefined}
      role="presentation"
      onclick={(e) => (e.target === e.currentTarget ? closePlayers() : commitRoster(e.target))}
      onchange={() => commitRoster()}
      ondrop={() => commitRoster()}
    >
      <!-- Phone buzzer teams: each row is a team, as before the game (a new one is "Team 4", not "Player 4"). -->
      <div
        class="modal players-modal"
        role="dialog"
        aria-modal="true"
        aria-label={pregameTeams ? 'Teams' : 'Players'}
        use:modal
        use:scrollMore
        bind:this={midgame.playersBox}
      >
        <div class="row" data-head
          ><h2 class="modal-title">{pregameTeams ? '👥 Teams' : '👥 Players'}</h2>{#if cardsOn}<button
              class="small ghost edit-players"
              aria-expanded={rosterFold.open}
              title="Names, colours, order, phones and removing a player"
              data-edit-players
              onclick={() => rosterFold.set(!rosterFold.open)}>✎ Edit {them}</button
            >{/if}{#if panelBox}<span class="muted about" title={about} aria-label={about}>ⓘ</span>{/if}<span class="spacer"></span>{#if panelBox}<button
              class="primary small"
              data-done
              onclick={closePlayers}>Done</button
            >{/if}<button class="ghost modal-x" onclick={closePlayers} aria-label="Close" title="Close (Esc)">✕</button></div
        >
        {#if !panelBox}<p class="muted">{about}</p>{/if}
        {#if cardsOn}
          <PlayersTools {game} {session} {selected} hide={!dual} />
        {/if}
        <PlayerList
          bind:this={midRoster}
          bind:players={session.players}
          max={game.settings.maxPlayers}
          tools={!cardsOn || rosterFold.open}
          onedit={() => {
            if (!rosterFold.open) rosterFold.here = true;
          }}
          inGame
          rowMenu
          phone={midPhone}
          phoneActs={midActs}
          onfree={(id) => kickPhone(id, true)}
          onletback={(id) => kickPhone(id, true)}
          onkick={(id) => kickPhone(id)}
          teams={pregameTeams}
          members={pregameTeams && session.remote ? teamMembers : undefined}
          team={midTeam}
          onkickall={(id) => kickPhone(id)}
          onkickmember={kickTeamMember}
          onmove={moveTeamMember}
          onremove={(id) => (midgame.removing = id)}
          onraise={game.settings.maxPlayers < MAX_PLAYERS ? raiseMost : undefined}
        >
          {#snippet below(id)}
            <!-- Their tokens and stats, under their row (one window: on stream, as the card hides what it must). -->
            {@const pl = session.players.find((x) => x.id === id)}
            <!-- (In an RPG or board game round, with its world or board: ▶ Use moves them, ⬇ drops it on the screen.) -->
            {@const rpg = rpgNow(game, session)}
            {@const bg = boardNow(game, session)}
            <!-- Their score first, in every game (scores are public: in one window too), ✎ setting it right here. -->
            <div class="row-below">
              {#if pl}
                {@const pts = formatPoints(score(session, pl.id), sym)}
                {#if rosterScoreAsk === pl.id}
                  <div class="score-ask" data-score-chip={pl.id}>
                    <InlineAsk
                      text="{pl.name}’s score:"
                      field="Score"
                      value={String(score(session, pl.id))}
                      ok="✎ Set"
                      onok={(v) => setRosterScore(pl.id, v)}
                      oncancel={() => (rosterScoreAsk = null)}
                    />
                  </div>
                {:else}
                  <span class="score-chip" data-score-chip={pl.id}
                    ><b>{pts}</b><button
                      class="ghost small"
                      onclick={() => (rosterScoreAsk = pl.id)}
                      aria-label="{pl.name}’s score: {pts}. ✎ Set"
                      title="Set {pl.name}’s score (its own ↶ Undo step)">✎</button
                    ></span
                  >
                {/if}
                {#if stageKey && obsKeyed(pl.color, stageKey)}
                  <!-- (The pre-game screen's chroma-key warning, during the game too: a color picked live, on a phone too.) -->
                  <span class="warn small keyed" data-warn="chroma" data-keyed={pl.id}
                    >⚠ Close to the chroma key ({keyWhere}): OBS would key {pl.name || 'them'} out on stream. Pick another color.</span
                  >
                {/if}
              {/if}
              {#if cardsOn && pl}<PlayerCard
                  {game}
                  {session}
                  player={pl}
                  hide={!dual}
                  {selected}
                  world={rpg.world}
                  st={rpg.st}
                  board={bg.round}
                  bs={bg.bs}
                />{/if}
            </div>
          {/snippet}
        </PlayerList>
        {#if removingPlayer}
          {@const p = removingPlayer}
          {@const n = pregameTeams && session.remote ? teamMembers(p.id).length : 0}
          <div class="ask" role="alert">
            <span>
              Remove <b>{p.name}</b> ({formatPoints(score(session, p.id), sym)})? {pregameTeams ? 'Its' : 'Their'} points leave the standings. You can restore {pregameTeams
                ? 'it'
                : 'them'} here.
              <!-- (Its phones lose their place on it: a restored team is picked again from the phones.) -->
              {#if n}{n === 1 ? 'The 1 person on it goes' : `The ${n} people on it go`} back to picking a team on their phone{n === 1 ? '' : 's'}.{/if}
            </span>
            <button class="small" onclick={keepPlayer} use:takeFocus>Keep</button>
            <button class="bad small" onclick={() => removeFromGame(p.id)}>Remove</button>
          </div>
        {/if}
        {#if session.removedPlayers?.length}
          <div class="removed">
            <span class="muted small">Removed this game:</span>
            {#each session.removedPlayers as p (p.id)}
              <span class="gone" style:border-color={p.color}>
                {p.name} <span class="muted small">{formatPoints(score(session, p.id), sym)}</span>
                <button
                  class="small"
                  disabled={session.players.length >= game.settings.maxPlayers}
                  onclick={() => {
                    restorePlayer(session, p.id);
                    // (This button goes with it: the keys go to their row's −.)
                    void tick().then(() => midgame.playersBox?.querySelector<HTMLElement>(`[data-place="player:${p.id}"] button.del`)?.focus());
                  }}>↩ Restore</button
                >
              </span>
            {/each}
          </div>
        {/if}
        {#if !panelBox}<div class="modal-foot"><button class="primary" data-done onclick={closePlayers}>Done</button></div>{/if}
      </div>
    </div>
  {/if}
{/if}
{#if showKeys}
  <KeysHelp
    onanswerkey={() => void answerKey()}
    area={app.pregame ? null : panelBox}
    first={keysFirst}
    silenced={app.pregame ? [] : (session.goonQuiet ?? []).filter(liveQuiet)}
    onaskagain={askAgain}
    onclose={() => (showKeys = false)}
  />
{/if}
{#if showRules && !app.pregame}
  <!-- ⚖ Rules mid-game: This round's own, then Every round's; changes count at once, and are kept with the game in the
       editor (undoable there). -->
  <div
    class="backdrop"
    class:in-panel={!!panelBox}
    style:top={panelBox ? `${panelBox.top}px` : undefined}
    style:left={panelBox ? `${panelBox.left}px` : undefined}
    style:width={panelBox ? `${panelBox.width}px` : undefined}
    style:height={panelBox ? `${panelBox.height}px` : undefined}
    role="presentation"
    onclick={(e) => e.target === e.currentTarget && (showRules = false)}
  >
    <div
      class="modal rules-modal"
      role="dialog"
      aria-label="Rules"
      use:modal={{
        // (Esc blurs the field first, so a mid-game field saved on its change, such as Points symbol, is saved.)
        esc: () => {
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
          showRules = false;
        },
        enter: () => (showRules = false),
      }}
      use:scrollMore
    >
      <div class="row" data-head>
        <h2 class="modal-title">⚖ Rules</h2>
        <span class="spacer"></span>
        <button class="ghost modal-x" onclick={() => (showRules = false)} aria-label="Close" title="Close (Esc)">✕</button>
      </div>
      <p class="muted">For this game from now on{editorHasIt() ? ', and kept with it in the editor' : ''}.</p>
      {#if rulesRound}
        <!-- The round being played: its own rules first (they go before the game's), as one step each. -->
        <div class="this-round" data-this-round-rules>
          <h3>This round: {roundName(rulesRound, session.currentRound)}</h3>
          <RoundRulesFields round={rulesRound} {game} apply={applyRoundRule} open />
        </div>
      {/if}
      <div class="every-round" data-every-round-rules>
        <h3>Every round</h3>
        <GameRules
          s={game.settings}
          players={session.players.length}
          teams={pregameTeams}
          folded={false}
          level={4}
          hasFinal={game.rounds.some(isFinal)}
          notes={roundOverrides(game, rulesRound)}
          phones={phonesOn}
          onset={setBuzzSetting}
          ringArm={rulesRing}
          onrule={applyGameRule}
          {passNote}
        />
      </div>
      <!-- What viewers see beyond the game (the cover's words, the captions, the join code's corner), as before the game,
           counting at once. -->
      <div class="on-stream" data-rules-stream>
        <h3>📺 On stream</h3>
        <OnStream
          {stream}
          {setStream}
          rpg={game.rounds.some(isRpg)}
          phones={phonesOn}
          {dual}
          during
          focusWords={rulesWords}
          onpref={(what) => (prefChanged = { what, at: Date.now() })}
        />
      </div>
      <div class="modal-foot"><button class="primary" onclick={() => (showRules = false)}>Done</button></div>
    </div>
  </div>
{/if}
<!-- ✅ Before you start, under 👥 Players: On stream, what viewers will see and hear (✕ folds these tips, and the line
     left offers them again), then The game, the checks, each with its own Fix › (never folded: they're warnings). -->
<!-- 🔔 Test the buzzers: a practice race (no points, nothing in the 📜 Log), its results under it: ▶ Play's 📱 card, and
     the 📱 chip's pop-up on the board between clues. -->
{#snippet buzzTest()}
  <BuzzTest
    practice={phones.practice}
    rows={phones.practiceNow}
    can={phones.canPractice}
    onstart={() => phones.startPractice()}
    onstop={() => phones.stopPractice()}
  />
{/snippet}

{#snippet beforeStart()}
  <section class="part before-start" aria-labelledby="pregame-before">
    <h2 id="pregame-before">✅ Before you start</h2>
    <!-- What may keep the stream quiet, or a closed audience window, with Reopen (never folded: they're warnings). -->
    <SoundWarnings {dual} clickOnce={!prefs.liveChecklist} onhelp={() => (showSound = true)} />
    {#if prefs.liveChecklist}
      <div class="live-check" role="group" aria-labelledby="pregame-live">
        <div class="row live-head">
          <h3 id="pregame-live">Going live</h3>
          <button
            class="ghost small"
            onclick={() => tipsShown(false)}
            data-tips-toggle
            aria-label="Hide the going-live tips"
            title="Hide these tips (the game's checks stay)">✕</button
          >
        </div>
        <ul>
          {#if !wantAudience}
            <li class="lead exposed">
              🖥 Viewers see this page now (one window): everything on it is on stream. In the game they see the players' typed answers once the answer is up,
              and host notes (a wager you type shows as dots). You won’t see the answers before you reveal them: keep the 🖨 Answer key at hand. H hides the
              controls; the 📺 audience window keeps them secret and shows you the answers. 📺 On stream › 📺 Show the Starting soon card puts the Starting soon
              card up instead.
            </li>
          {:else}
            <li class:done={dual}>
              {dual
                ? '📺 Audience window open: share it in Discord or capture it in OBS (Window capture).'
                : '📺 The audience window opens when you press Start: share it in Discord or capture it in OBS.'}
            </li>
          {/if}
          {#if phonesOn}
            <li class:done={roomUp && remote.status === 'online' && phonesIn > 0}>
              {#if !roomUp && keptRoom}📱 The phones of the game in progress wait in room {keptRoom}: ▶ Resume it goes back to them.
              {:else if !roomUp}📱 Phone buzzers are on: <button class="link-btn" onclick={startRoomHere}>start the room</button> so players can join.
              {:else if remote.status !== 'online'}📱 Room {remote.code}: {joinedText}
              {:else}📱 Room {remote.code} open: {joinedText}.{/if}
            </li>
          {/if}
          {#if wantAudience}
            <li class:done={dual && audience.activated} data-check="sound-click">
              {dual && audience.activated && !sound.cueBlocked
                ? '🔊 The audience window can play sound.'
                : dual && sound.cueBlocked
                  ? '🔊 The audience window blocked a sound: click it once so it can play sound.'
                  : '🔊 Sound in the audience window: click it once (browsers keep it quiet until then).'}
            </li>
          {/if}
          <li class="tip">🔊 Streaming on Discord or OBS? {@render testSound()}</li>
        </ul>
      </div>
    {:else}
      <div class="row small live-off">
        <span class="muted">Going-live tips hidden{wantAudience ? '' : ' (one window: viewers see this page)'}.</span>
        <button class="ghost small" onclick={() => tipsShown(true)} data-tips-toggle>Show them</button>
        {@render testSound()}
      </div>
    {/if}
    <!-- (The bar's ⚠ 2 to check brings these into sight, with the keys on them.) -->
    <div class="checks" role="group" aria-labelledby="pregame-game" tabindex="-1" bind:this={checksEl} data-checks>
      <h3 id="pregame-game">The game</h3>
      {#if checks.length}
        <ul>
          {#each checks as c, i}
            <li class:warn-line={c.level === 'warn'}>
              <!-- (Its tooltip: what a grouped line stands for, in the words viewers may see. Its words describe the
                   line's buttons, so Fix › and 🎲 Place now say which check they're for: only the words shown, never
                   the tooltip's, as in one window this screen is on stream.) -->
              <span id="pregame-check-{i}" title={(!wantAudience && c.quietDetails ? c.quietDetails : c.details)?.join('\n') || undefined}
                >{c.level === 'warn' ? '' : 'ℹ '}{!wantAudience && c.quiet ? c.quiet : c.text}</span
              >
              {#if c.ddRound !== undefined}
                {@const ri = c.ddRound}
                <button
                  class="small"
                  aria-describedby="pregame-check-{i}"
                  onclick={() => {
                    placeDailyDoubles(ri);
                    recheckNow();
                  }}>🎲 Place now</button
                >
              {/if}
              {#if c.ptRound !== undefined}
                {@const ri = c.ptRound}
                <button
                  class="small"
                  aria-describedby="pregame-check-{i}"
                  onclick={() => {
                    placePartnerTiles(ri);
                    recheckNow();
                  }}>🎲 Place now</button
                >
              {/if}
              {#if c.hand}
                <!-- (Only a note: copying by hand works. Its two fixes, for tonight.) -->
                {#if buzzerBase() || !app.playerOnly}
                  <button
                    class="small"
                    data-use-buzzers
                    aria-describedby="pregame-check-{i}"
                    onclick={useBuzzers}
                    title={buzzerBase() ? 'Turn phone buzzers on: the phones get the cards' : 'Set up phone buzzers in ⚙ Settings'}>📱 Use phone buzzers</button
                  >
                {/if}
                {#if c.hand.partner}
                  <button
                    class="small"
                    data-plain-partners
                    aria-describedby="pregame-check-{i}"
                    onclick={() => plainPartners(true)}
                    title="Tonight only: the partner clues play as normal clues (the saved game keeps them)">🤝 Make them normal clues</button
                  >
                {/if}
              {/if}
              {#if c.plain}
                <button class="small" data-partner-clues aria-describedby="pregame-check-{i}" onclick={() => plainPartners(false)}
                  >🤝 Play them as partner clues</button
                >
              {/if}
              {#if c.shrink}
                {@const id = c.shrink}
                {@const job = jobFor(id)}
                {@const pct = job ? progressText(job) : ''}
                <!-- (Names no file: in one window this screen is on stream. While its copy is made, how far it got.) -->
                <button
                  class="small"
                  data-checklist-shrink
                  aria-describedby="pregame-check-{i}"
                  onclick={() => openShrinkDialog(id)}
                  title="Make smaller copies of these files for phones"
                  >{#if job}🗜 Making smaller…{#if pct}{' '}<span aria-hidden="true">{pct}</span>{/if}{:else}🗜 Make smaller{/if}</button
                >
              {/if}
              {#if c.fix && !app.playerOnly && c.ddRound === undefined && c.ptRound === undefined}
                <!-- Its own place in the editor (◀ Fix in editor, below, goes to the first one). -->
                <button
                  class="small ghost fix"
                  data-check-fix
                  aria-describedby="pregame-check-{i}"
                  onclick={() => backToEditor(c.fix, c.place)}
                  title="Fix it in the editor">Fix ›</button
                >
              {/if}
            </li>
          {/each}
        </ul>
        <div class="row">
          {#if !app.playerOnly && fixAt}<button class="small" onclick={() => backToEditor(fixAt)}>◀ Fix in editor</button>{/if}
          <span class="muted small"
            >{warnings
              ? 'These are only warnings: you can still start.'
              : checks.every((c) => c.ddRound !== undefined || c.ptRound !== undefined)
                ? 'Start takes care of these.'
                : checks.some((c) => c.ddRound !== undefined || c.ptRound !== undefined)
                  ? 'Start places what isn’t placed yet; the rest are notes.'
                  : 'Only notes: you can start as it is.'}</span
          >
        </div>
      {:else if checksReady}
        <p class="muted small">✓ Nothing to check: the game is ready to play.</p>
      {/if}
    </div>
  </section>
{/snippet}
{#snippet testSound()}
  <!-- The sound window, one name (before the game too, from 🖥 Display's notes; during it, 🔊 Sound in the host panel). -->
  <button class="small" onclick={() => (showSound = true)} title="Test the sound, pick where it plays, and see how to stream it">🔊 Test the sound…</button>
{/snippet}

{#if pregame.showSettings}
  <SettingsDialog at="buzzer" onclose={() => (pregame.showSettings = false)} />
{/if}
{#if shrinkDialog.open && (dual || app.pregame || panelBox)}
  <!-- 🗜 for the game being played: in one window the host's window is on stream, so it names no file, and mid-game it
       opens in the host panel's own box (scrolling there), never over the stage viewers see. -->
  {#key shrinkDialog.open}<ShrinkDialog ids={shrinkDialog.open} secret={!dual} area={panelBox} onclose={() => (shrinkDialog.open = null)} />{/key}
{/if}
{#if showSound && (dual || app.pregame || panelBox)}
  <!-- Single window, mid-game: in the host panel's own box (scrolling there), never over the stage viewers see. Its steps share the
       audience window when it's open, or before Start with 📺 picked (Start opens it); a test round, or a game whose
       audience window was closed, plays in this window. -->
  <AudioHelp
    {dual}
    audienceMode={dual || (app.pregame && wantAudience)}
    area={panelBox}
    windowTitle={audienceTitle(game)}
    onclose={() => (showSound = false)}
  />
{/if}

<style>
  .pic-anchor {
    position: fixed;
    width: 1px;
    height: 1px;
    z-index: 160;
  }
  /* As tall as the window at least: the Start bar rests at its foot (a 1080p screen), not under the last card. */
  /* The join screen: as the game is laid out in one window (.stage-area over HostPanel's .panel:not(.dual)), so the
     stage keeps its size and place from here into the game. */
  .join-cover {
    height: 100%;
    display: flex;
    flex-direction: column;
    background: #000;
  }
  .join-stage {
    flex: 1;
    min-height: 38vh;
    display: flex;
  }
  .join-host {
    flex: none;
    height: min(clamp(280px, 44vh, 440px), 62vh);
    overflow: auto;
    display: flex;
    flex-wrap: wrap;
    gap: 8px 12px;
    align-items: center;
    align-content: safe center;
    justify-content: center;
    padding: 8px 14px;
    background: var(--panel);
  }
  .pregame {
    max-width: 860px;
    min-height: 100vh;
    box-sizing: border-box;
    margin: 0 auto;
    padding: 32px 20px 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .pregame-top,
  .col,
  .part {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }
  .cols {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  /* Wide windows (a 1280 or 1366 laptop too): two columns, players and buzzers on the left; the rules, the display and
     on stream on the right, so the display choice is in view without scrolling. */
  @media (min-width: 1200px) {
    .pregame {
      max-width: 1360px;
    }
    .cols {
      display: grid;
      /* The player rows (name, start score, ▲▼🗑) want a little more room than the rules. */
      grid-template-columns: minmax(0, 7fr) minmax(0, 6fr);
      gap: 28px;
      align-items: start;
    }
  }
  .title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .title-in {
    font-size: 22px;
    font-weight: 700;
    min-width: min(420px, 100%);
  }
  .resume-card {
    display: flex;
    align-items: center;
    gap: 8px 12px;
    flex-wrap: wrap;
    padding: 8px 12px;
    border: 1px solid var(--warn);
    border-radius: 8px;
  }
  /* The Start bar's room line: one line, one height (with buttons or without), plain until everyone's in. */
  .room-note {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 26px;
    max-width: 100%;
    min-width: 0;
    white-space: nowrap;
  }
  .room-note > .txt {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* 🖥 Display: the audience window's line under the cards (Close it apart, at the right). */
  .aud-line {
    min-height: 28px;
  }
  .aud-line .aud-close {
    margin-left: auto;
  }
  .good-ink {
    color: var(--good, var(--text));
  }
  .room-note.ok {
    color: var(--good, var(--text));
  }
  .room-note.warn {
    color: var(--warn);
  }
  .live-check ul {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 13px;
  }
  .live-check li::before {
    content: '○ ';
    color: var(--muted);
  }
  .live-check li.tip::before {
    content: '• ';
  }
  .live-check li.done::before {
    content: '✓ ';
    color: var(--good, #3ccf6e);
    font-weight: 700;
  }
  .live-head {
    justify-content: space-between;
  }
  /* ✅ Before you start: its two groups, On stream and The game, each under a small heading. */
  .before-start h3 {
    margin: 0;
    font-size: 13px;
    color: var(--muted);
    font-weight: 600;
  }
  .before-start .live-check,
  .before-start .checks {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  /* (One window: the first tip says the page is on stream.) */
  .live-check li.lead::before {
    content: '⚠ ';
    color: var(--warn);
  }
  .link-btn {
    padding: 0;
    border: 0;
    background: none;
    color: var(--accent);
    text-decoration: underline;
    font: inherit;
    cursor: pointer;
  }
  .pregame h1 {
    margin: 0;
    /* A title that's one long word breaks rather than push the page sideways. */
    overflow-wrap: anywhere;
  }
  .pregame h1:focus {
    outline: none;
  }
  .pregame h2 {
    margin: 0;
    font-size: 16px;
  }
  /* One look for every part of the page: a card with its heading (Players, 📱 Phone buzzers, ⚖ Game rules, Display, On
     stream). */
  .pregame section.part,
  .pregame .part > :global(.card),
  .pregame :global(details.rules) {
    padding: 12px 16px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--panel);
  }
  .pregame section.part {
    gap: 12px;
  }
  .pregame :global(:is(.card, details.rules) h2) {
    font-size: 16px;
  }
  .pregame p {
    margin: 0;
  }
  .warn {
    color: var(--warn);
  }
  .buzz-queue {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 12px;
  }
  .buzzed-by {
    font-weight: 600;
  }
  .buzz-queue .out {
    text-decoration: line-through;
    color: var(--muted);
  }
  .buzz-queue .now {
    font-weight: 700;
  }
  .small {
    font-size: 12px;
  }
  /* 📺 On stream, folded: its heading and what's set on one line. */
  .fold summary {
    cursor: pointer;
  }
  .fold summary h2 {
    display: inline;
    margin: 0;
  }
  .fold :global(.stream-opts) {
    margin-top: 8px;
  }
  .checks:focus {
    outline: none;
  }
  .checks ul {
    margin: 0;
    padding-left: 20px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 13px;
  }
  .checks li.warn-line {
    color: var(--warn);
  }
  .checks li button {
    margin-left: 6px;
  }
  /* The way out and Start: stuck to the foot of the window, however long the page above (an open ⚖ Game rules). */
  .actions {
    position: sticky;
    bottom: 0;
    z-index: 5;
    display: flex;
    gap: 8px;
    align-items: center;
    margin: auto -20px 0;
    padding: 10px 20px;
    background: var(--bg);
    border-top: 1px solid var(--border);
    box-shadow: 0 -8px 16px -8px rgba(0, 0, 0, 0.6);
  }
  .big {
    font-size: 16px;
    padding: 10px 22px;
  }
  /* Start game's key, as the host panel's main buttons show theirs. */
  .start-key {
    font:
      11px/1 ui-monospace,
      monospace;
    padding: 2px 4px;
    margin-left: 6px;
    border: 1px solid currentColor;
    border-radius: 4px;
    vertical-align: middle;
  }
  .actions > button {
    flex: none;
  }
  /* A phone (or a window as narrow): ◀ Back and Start game ▶ without Ctrl+⏎ (its key still in Start's tooltip), so the
     bar fits a 320px screen, never wider than the window. */
  @media (max-width: 420px) {
    .start-key {
      display: none;
    }
    .to-editor {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  /* Between ◀ Back and Start: the notes, right against Start, wrapping onto lines of their own when they're long. */
  .actions .notes {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;
    text-align: right;
  }
  /* (Start's question: its own box, laid out as before.) */
  .start-ask {
    display: contents;
  }
  .play {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  /* One window: exactly the window's height, never scrolling (that would take the stage out of sight on a short or
     scaled-up screen). The host panel under the stage is one height the whole game (see HostPanel's .panel:not(.dual)),
     so the stage viewers see keeps one size and place from the first round to the results; the panel's rows scroll
     instead. (Its pop-ups are fixed to the window, so its scrolling never cuts them off: see anchored.ts.) */
  .play:not(.dual) {
    overflow: hidden;
  }
  /* An audience window: the 📜 Log drawer takes its room from the host's stage preview and info (see logBeside), not
     from the host panel, whose rows keep their words (the keys still reach them). As wide as the drawer (see ScoreLog). */
  .play.dual.logged > .stage-area {
    margin-right: min(460px, 100vw);
  }
  .play:not(.dual):not(.side) > :global(.panel) {
    overflow: auto;
  }
  .stage-area {
    flex: 1;
    min-height: 38vh;
    display: flex;
  }
  /* A phone or a touch tablet held upright, one window, the controls shown: the stage area is the stage's own height
     (the screen's width, 16:9, and a pixel over so its rounding never makes it a hair narrower), and the host panel
     under it gets the rest (see HostPanel's .panel:not(.dual)), not black above and under the stage. On a window too
     short for both (a phone with its browser's bars showing, a small square window) the stage area gives way first,
     down to what it had before (38vh), so the panel is never pushed past the window's foot. */
  @media (orientation: portrait) and (max-width: 600px), (orientation: portrait) and (pointer: coarse) {
    .play:not(.dual):not(.side):not(.hidden) > .stage-area {
      flex: 0 1 calc(100vw * 9 / 16 + 1px);
      min-height: min(38vh, calc(100vw * 9 / 16 + 1px));
    }
  }
  .stage-box {
    flex: 1;
    min-width: 0;
  }
  /* One window with the controls hidden: the stage is all viewers see, so no focus ring on it (the keys still work)
     until the host moves the keys themselves (see ringOff). With the controls shown, none on a tile either: a stream
     crops the stage. */
  .play.hidden.ring-off:not(.dual) .stage-box :global(:focus-visible),
  .play.ring-off:not(.dual) .stage-box :global(.tile:focus-visible) {
    outline: none;
    --tile-ring: 0 0 0 transparent;
  }
  /* And no cursor over it while the mouse is still (as in the audience window). */
  .play.hidden.still:not(.dual) .stage-box,
  .play.hidden.still:not(.dual) .stage-box :global(*) {
    cursor: none !important;
  }
  /* Nor a tile lit under it: with no pointer, viewers would take it for a hint at the next pick. */
  .play.hidden.still:not(.dual) .stage-box :global(.tile:hover:not(:disabled):not(.used)) {
    filter: none !important;
  }
  .stage-area.dual > :global(.info) {
    width: min(360px, 35vw);
    flex-shrink: 0;
  }
  /* The host panel beside the stage (see `side`). With an audience window, the host info goes under the stage. */
  .play.side {
    flex-direction: row;
  }
  .side > .stage-area {
    min-width: 0;
    min-height: 0;
  }
  .side > .stage-area.dual {
    flex-direction: column;
  }
  .side > .stage-area.dual > .stage-box {
    flex: none;
    aspect-ratio: 16 / 9;
    max-height: 75%;
  }
  /* Under the stage, the host info reads across in columns (a wide, short strip), not one long empty column. The
     columns are on its .flow, which has no height limit: they balance and grow down, and the strip scrolls down, never
     sideways (a multi-column box of a fixed height sends its extra columns sideways). */
  .side > .stage-area.dual > :global(.info) {
    width: auto;
    flex: 1;
    min-height: 0;
    border-left: none;
    border-top: 1px solid var(--border);
    display: block;
    overflow: hidden auto;
  }
  .side > .stage-area.dual > :global(.info > .flow) {
    display: block;
    columns: 260px;
    column-gap: 24px;
    overflow-wrap: anywhere;
  }
  .side > .stage-area.dual > :global(.info > .flow > *) {
    break-inside: avoid;
    margin-bottom: 4px;
  }
  .side > .stage-area.dual > :global(.info > .flow > .label) {
    break-after: avoid;
  }
  /* Beside the pointer, like a dragged file: what's under the pointer stays in sight. */
  .drag-ghost {
    position: fixed;
    z-index: 300;
    transform: translate(6px, 6px);
    opacity: 0.9;
    pointer-events: none;
    filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.6));
  }
  /* Out of sight (it would be on stream) until the mouse moves; keyboard focus shows it too. At the top right, clear of
     the score plates along the stage's foot. */
  .show-controls {
    position: fixed;
    right: 8px;
    top: 8px;
    z-index: 5;
    opacity: 0;
    font-size: 12px;
    transition: opacity 0.3s;
  }
  .show-controls.shown {
    opacity: 0.7;
  }
  /* The check before going on is waiting, or a hint was raised (its toast isn't drawn), the controls hidden in one
     window: the pill pulses (H shows it). */
  .show-controls.pulse {
    opacity: 1;
    animation: pill-pulse 1s ease-in-out infinite;
  }
  @keyframes pill-pulse {
    50% {
      box-shadow: 0 0 0 4px var(--accent);
    }
  }
  /* Beside the pointer that clicked the stage (two windows: the host's own stage copy). */
  .stage-note {
    position: fixed;
    z-index: 300;
    transform: translate(10px, 10px);
    padding: 4px 10px;
    border-radius: 6px;
    background: var(--panel-2);
    border: 1px solid var(--accent);
    font-size: 13px;
    pointer-events: none;
  }
  .show-controls:hover,
  .show-controls:focus-visible {
    opacity: 1;
  }
  /* (The keys there without the host moving them: still out of sight.) */
  .play.ring-off:not(.dual) .show-controls:focus-visible:not(.shown, :hover) {
    outline: none;
    opacity: 0;
  }
  /* The host panel beside the stage: messages show over it, not over the stage, at its top under the status line (its
     📱 chip and ⏱️ stay in sight; at its foot they'd cover the nav buttons: 👥 Players, Exit). (One window with the
     controls hidden has no column: its notes keep their place at the stage's foot, off the Show controls pill.) */
  :global(body:has(.play.side.dual, .play.side:not(.hidden)) .toast) {
    left: auto;
    right: 12px;
    top: var(--toast-top, 12px);
    bottom: auto;
    transform: none;
    max-width: 400px;
  }
  /* (A phone on its side: no wider than the column, so it never covers the stage.) */
  :global(body:has(.play.side:not(.dual):not(.hidden)) .toast) {
    right: 8px;
    max-width: calc(clamp(300px, 40vw, 380px) - 16px);
  }
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    display: grid;
    /* A viewport-sized track so the modal's max-height/height: 100% resolves against the window. */
    grid-template-rows: minmax(0, 1fr);
    grid-template-columns: minmax(0, 1fr);
    place-items: center;
    z-index: 100;
    padding: 16px;
  }
  .backdrop.in-panel {
    inset: auto;
    padding: 8px;
  }
  /* One window: ⚖ Game rules takes the panel's width (its fields' grids flow into more columns), so more of it shows in
     the band under the stage without scrolling. */
  .backdrop.in-panel .rules-modal,
  .backdrop.in-panel .players-modal {
    width: min(1180px, 100%);
  }
  /* Under a 👥 row: their score first, then their card (tokens and stats), wrapping. */
  .row-below {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 10px;
    align-items: flex-start;
  }
  .row-below .keyed {
    color: var(--warn);
    align-self: center;
  }
  .score-chip {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    padding: 0 0 0 10px;
    border: 1px solid var(--border);
    border-radius: 999px;
    white-space: nowrap;
  }
  .score-chip button {
    border-radius: 999px;
  }
  /* 👥 Players over the band under the stage: tighter, so more players are in sight. */
  .backdrop.in-panel .players-modal {
    padding: 8px 12px;
    gap: 4px;
  }
  /* There it has no foot (Done is beside ✕), so while there's more below, its last rows fade out at its foot edge
     instead of over Done (data-more: see scrollmore.ts). The fade takes no room (its margin takes back its height and
     the gap) and never takes a click. */
  .backdrop.in-panel .players-modal:global([data-more])::after {
    content: '';
    display: block;
    flex-shrink: 0;
    position: sticky;
    bottom: 0;
    height: 24px;
    margin-top: -28px;
    background: linear-gradient(transparent, var(--panel));
    pointer-events: none;
  }
  .players-modal .about {
    margin-left: 6px;
    cursor: help;
  }
  /* ⚖ Rules mid-game: the round being played's own rules, above the game's. */
  .rules-modal .this-round h3,
  .rules-modal .every-round h3,
  .rules-modal .on-stream h3 {
    margin: 0 0 6px;
    font-size: 15px;
  }
  .rules-modal .every-round,
  .rules-modal .on-stream {
    margin-top: 6px;
  }
  .modal {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    width: min(760px, 100%);
    max-height: 100%;
    overflow: auto;
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .modal h2,
  .modal p {
    margin: 0;
  }
  .removed {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  .gone {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    border: 2px solid;
    border-radius: 8px;
    padding: 3px 3px 3px 8px;
  }
  .ask {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    padding: 8px 10px;
    border: 1px solid var(--warn);
    border-radius: 8px;
  }
  /* A touch screen (no mouse): the page's buttons, its small ones (✎ Rename, ± Start scores, 🔊 Test the sound…, the
     tips' ✕) and a player row's ▲ ▼ 🗑 too, and the ⚖ Game rules and 📺 On stream headings, are at least 32px to tap.
     (Here, before the game. In the game the host panel's buttons are 26-28px: its fixed bar, ⋯ Tools and the Final's
     reveal rows get the same floor in HostPanel and FinalControls, the clock's and the tools' menus have their own
     rules in TimerControls and ToolLauncher; the editor stays dense.)
     The headings grow into their card's padding above, and into the room under them only as far as nothing to tap
     is there (open: over the padding of what they fold), on top of it. */
  @media (hover: none) {
    .pregame :global(button) {
      min-width: 32px;
      min-height: 32px;
    }
    .pregame :global(:is(details.rules, details.fold) > summary) {
      position: relative;
      padding-block: 7px;
      margin-block: -7px -3px;
    }
  }
</style>
