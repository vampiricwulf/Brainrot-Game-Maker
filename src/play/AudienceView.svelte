<!--
  Everything viewers see, in 1920×1080 stage coordinates. It never renders an answer until
  session.revealed / finalStep === 'answer' (spec §7). Reused by the audience window, the single-window
  stage and the host's mirror in dual mode.
-->
<script lang="ts">
  import { calmHere, fade as fadeIn, fly as flyIn, scale as scaleIn } from '../lib/motion.svelte';
  import { ScoreTicker } from './scoretick.svelte';
  import { buzzersReopened, passedLine } from './stagewords';
  import type { ScaleParams, TransitionConfig } from 'svelte/transition';
  import { textOn } from '../lib/colors';
  import { followClueLook } from '../lib/cluetext';
  import {
    categoryLabel,
    finalName,
    formatPoints,
    isBoard,
    isFinal,
    PARTNER_GAMES,
    questionSlides,
    newTextEl,
    roundName,
    type ClueRef,
    type Player,
    type Slide,
    type Game,
    type Session,
  } from '../lib/model';
  import {
    blankSlide,
    clueSlideIndex,
    coWinnersHold,
    currentClueInfo,
    currentFinal,
    finalCostNothing,
    nameList,
    ownPlayers,
    partnerBuzz,
    partnerSteal,
    shownQuestionSlide,
    places,
    score,
    slidesRound,
    standings,
    tiedLeaders,
    askedSlide,
    askedSlides,
    askedOnStream,
    askedUp,
    valueSaid,
    wagerTile,
  } from '../lib/session';
  import {
    buzzVerb,
    everyoneElse,
    guessOn,
    manyVerb,
    partnerRoles,
    partnerRules,
    partSides,
    raceOn,
    raceVerb,
    rivalPart,
    rivalsOn,
    sideIds,
    sidesOn,
  } from '../lib/partner';
  import { onMount, untrack } from 'svelte';
  import { BADGE_FULL, clearOf, joinSpot, type Ink, type Rect } from '../lib/joinspot';
  import { holdWhile, provideCover } from '../lib/hold';
  import { imgFallback, mediaUrls } from '../lib/media.svelte';
  import { mediaScope, previewMediaScope, type MediaRole } from '../lib/mediactl.svelte';
  import { autoPlay } from '../lib/audioout.svelte';
  import { codeOnCover, cuesAfter, soonLeft as soonLeftAt, tileToolUp, type Live, type SoundCue, type StageAction } from '../lib/live';
  import { plateCenter, plateWidth, wagersIn } from './flow';
  import { BlipWatch, plateDiffs, popWords, sameStep } from './platediff.svelte';
  import { gamePlates } from '../lib/toolset';
  import { autofit } from '../lib/autofit';
  import QuestionBand from './QuestionBand.svelte';
  import SlideView from '../lib/slide/SlideView.svelte';
  import Board from './Board.svelte';
  import ScoreBar from './ScoreBar.svelte';
  import TimerDisplay from './TimerDisplay.svelte';
  import Confetti from './Confetti.svelte';
  import ToolOverlay from './tools/ToolOverlay.svelte';
  import { boardEdit } from './boardgame/boardedit.svelte';
  import DealReveal from './tools/DealReveal.svelte';
  import { dealReveal } from '../lib/deals';
  import RpgStage from './rpg/RpgStage.svelte';
  import BoardGameStage from './boardgame/BoardGameStage.svelte';
  import { askedTurn, boardNow, isMover } from './boardgame/bgops';
  import DecorLayer from './DecorLayer.svelte';
  import type { AvatarDrop, BandPick } from './rpg/hostops';
  import { boardLayout, presetTheme, rightFill, splashColors, STAGE_KEYS, themeStyle } from '../lib/theme';
  import AnsweringPlate from './AnsweringPlate.svelte';
  import QrCode from '../lib/QrCode.svelte';
  import CuePlayer from './CuePlayer.svelte';
  import { cueRow, ownFile, soundUrl } from './cues';
  import { choiceStrip, JOIN_ROOM, PILL_BAND, QUESTION_BAND, slideFit, TIMER_BAND, TIMER_CORNER, TIMER_ROOM, wallStrip } from './stagefit';
  import { buzzOpensShut, questionText, teamsOn } from '../lib/buzz';
  import { answeringWords, questionsOnAir, roundAskingSomeone, roundPlayers, type RoundOnAir } from '../lib/onair';
  import { letter, pickOf, rightChoice, usableChoices, type UsableChoice } from '../lib/choices';
  import { foldLines } from '../lib/buzzproto';
  import { itemsOnStage, placedPicture, stageMoment } from '../lib/stageitems';
  import StageItems from './StageItems.svelte';
  import ItemHandles from './ItemHandles.svelte';

  let {
    game,
    session,
    live,
    role = 'single',
    demo = false,
    onpick,
    ontilemenu,
    onpicker,
    onspotlight,
    onact,
    onobject,
    onavatar,
    onobjectmove,
    onpickup,
    ongroupmove,
    onband,
    ontoken,
    onspace,
    onspacecard,
    onzonecard,
    onshopbuy,
    onuncover,
    onitemstart,
    onitemedit,
    onplacedstart,
    onplacededit,
    selected = [],
    selectedObjects = [],
  }: {
    game: Game;
    session: Session;
    live: Live;
    /** single: one-window mode · mirror: host's copy in dual mode (muted) · audience: the stream window */
    role?: MediaRole;
    /**
     * An editor's preview (🎨 Theme, 🖼️ Board images): its media keeps out of where a game left mid-clue had its own, and
     * its board shows no host marks (it's how the stream looks).
     */
    demo?: boolean;
    onpick?: (ref: ClueRef, byKey?: boolean) => void;
    /** Host only: a tile was right-clicked (its menu: open it, skip it, put it back). */
    ontilemenu?: (e: MouseEvent, ref: ClueRef) => void;
    onpicker?: (id: string) => void;
    /** Host only, in the Final reveals: a score plate was clicked (spotlight that player). */
    onspotlight?: (id: string) => void;
    /** Host clicked the stage (only passed in the host's window, never the audience window). */
    onact?: (a: StageAction) => void;
    /** RPG rounds, host only: an object on the stage was clicked (`toggle`: with Shift or Ctrl, to select it). */
    onobject?: (elId: string, toggle?: boolean) => void;
    /** RPG rounds, host only: an avatar was dragged (to a spot, another screen or a party), or clicked. */
    onavatar?: (playerId: string, drop?: AvatarDrop) => void;
    /** RPG rounds, host only: an object was dragged to a new spot. */
    onobjectmove?: (elId: string, at: { x: number; y: number }) => void;
    /** RPG rounds, host only: a pile of tokens was dropped on a player (they pick it up). */
    onpickup?: (elId: string, playerId: string) => void;
    /** RPG rounds, host only: selected players and objects were dragged together to new spots. */
    ongroupmove?: (players: Record<string, { x: number; y: number }>, objects: Record<string, { x: number; y: number }>) => void;
    /** RPG rounds, host only: a box drawn on a screen (what's in it), or a click on an empty spot. */
    onband?: (b: BandPick) => void;
    /** Board-game rounds, host only: a token was clicked, or dragged onto a space or a zone. */
    ontoken?: (playerId: string, to?: { space?: string; zone?: string }) => void;
    /** Board-game rounds, host only: a space was clicked. */
    onspace?: (spaceId: string) => void;
    /** Board-game rounds, host only: Enter on a space the keys went to (its card). */
    onspacecard?: (spaceId: string) => void;
    /** Board-game rounds, host only: a zone's label was clicked (its card). */
    onzonecard?: (zoneId: string) => void;
    /** Host only: a ware in the shop on screen was clicked. */
    onshopbuy?: (itemId: string) => void;
    /** Host only: a covered item (on the slide, or put on the stage) was clicked: uncover it. */
    onuncover?: (id: string) => void;
    /** Host only: an item put on the stage starts being dragged (returns what ends it, as one step). */
    onitemstart?: () => (label: string) => void;
    /** Host only: an item put on the stage was double-clicked. */
    onitemedit?: (id: string) => void;
    /** Host only: a picture placed in the editor (unlocked in play) starts being dragged, on the moment `key`. */
    onplacedstart?: (key: string) => (label: string) => void;
    /** Host only: a picture placed in the editor (unlocked in play) was double-clicked. */
    onplacededit?: (id: string) => void;
    /** Host only: the selected players (the host's copy in dual mode rings them). */
    selected?: string[];
    /** RPG rounds, host only: the objects selected on the stage. */
    selectedObjects?: string[];
  } = $props();
  const act = (a: StageAction) => onact?.(a);
  /** What the host put on the stage for the moment on now (and on every moment): none before the game starts. */
  const stageItems = $derived(live.pregame || demo ? [] : itemsOnStage(session, stageMoment(session, game)));
  const whoWasWho = $derived(dealReveal(session));
  // A screen's entrance is |global: it plays when the screen comes up, whatever brought it (a clue opened from the board,
  // the Final's next step). The editor's previews come up still: each switch of what they show would play it again.
  const still =
    <P,>(t: (node: Element, p?: P) => TransitionConfig) =>
    (node: Element, p?: P): TransitionConfig =>
      demo ? { duration: 0 } : t(node, p);
  const fade = still(fadeIn);
  const fly = still(flyIn);
  const scale = still(scaleIn);
  /** The clue whose question has been on screen here (clueIn). */
  let shownClue = '';
  /**
   * How a clue's slide comes in: its question zooms in from the tile the first time it shows (a wheel or dice tile's, once
   * its tool closes); its next slides, its answer and its question again (R twice, ◀ Slide back) come in quietly.
   */
  function clueIn(id: string, waiting: boolean): ScaleParams {
    const first = !waiting && !session.revealed && shownClue !== id;
    if (!waiting && !session.revealed) shownClue = id;
    return first ? { start: 0.15, duration: 450 } : { start: 0.98, duration: 200 };
  }

  const info = $derived(currentClueInfo(session, game));
  const finalRound = $derived(currentFinal(session, game));
  /** The Final's category, in the theme's clue text (🎨 Theme → Clue text), its whole look, like its question and answer. */
  const finalCategorySlide = $derived.by(() => {
    // (In the room between the Final's label and "Make your wagers…", not the whole slide: a long one ran under both.)
    const slide: Slide = {
      background: {},
      elements: [newTextEl(finalRound ? finalRound.category || finalName(finalRound) : '', { x: 120, y: 170, w: 1680, h: 540 })],
    };
    const t = slide.elements[0];
    // (Its own box: where it goes isn't part of the look. It always shrinks to fit it, whatever the look says, as no
    // editor shows this slide to warn: a long category in a look made for a whole slide was cut off.)
    if (t?.kind === 'text') {
      followClueLook(game.theme, t);
      t.autoFit = true;
    }
    return slide;
  });
  const finalLabel = $derived(finalRound ? finalName(finalRound).toUpperCase() : '');
  // With no category the big slide already says the Final's name: no second, smaller one over it.
  const finalLabelShown = $derived(!!finalRound?.category?.trim());
  /** The Final's players whose wager is in (a ✔ on their score plate while wagers are taken). */
  const ticks = $derived(wagersIn(session));
  const stream = $derived(game.settings.stream);
  /**
   * A typed Final answer whose lines don't fit the spotlight's answer line even at its smallest size (a long last line
   * under short ones): it goes on as one paragraph instead, which any answer fits, rather than cut off at top and bottom.
   */
  let flatAnswer = $state<string | null>(null);
  /** The "Starting soon" countdown's clock (ticks only while there's one). */
  let clock = $state(Date.now());
  onMount(() => {
    const id = setInterval(() => live.soonAt && (clock = Date.now()), 250);
    return () => clearInterval(id);
  });
  // A countdown just started: the clock catches up before it's drawn (not the time since the window opened, for a beat).
  $effect.pre(() => {
    if (live.soonAt) untrack(() => (clock = Date.now()));
  });
  // (Worked out from this window's own clock: a host window in the background ticks only now and then.)
  const soonLeft = $derived(soonLeftAt(live.soonAt, clock));
  const mmss = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  const sym = $derived(game.settings.currencySymbol);
  const round = $derived.by(() => {
    const r = game.rounds[session.currentRound];
    return isBoard(r) ? r : undefined;
  });
  const byId = $derived(Object.fromEntries(session.players.map((p) => [p.id, p])));
  const ddPlayer = $derived(session.dd?.playerId ? byId[session.dd.playerId] : undefined);
  /** The open clue is played by its own players (a Daily Double, a partner clue): nobody buzzes. */
  const own = $derived(ownPlayers(session));
  /** A partner clue whose guessers buzz in (partnerBuzz): who's answering shows as on any buzz-in clue. */
  const guessBuzz = $derived(session.phase === 'clue' && !!partnerBuzz(session));
  // A 🤝 partner clue: who picked it, their partner once the wheel (or the host) chose them, and who plays which part.
  // (Only names and parts: what's on its cards never comes here.)
  const pt = $derived(session.phase === 'clue' && info ? session.partner : null);
  const ptGame = $derived(pt && info ? PARTNER_GAMES[partnerRules(info.clue).game] : undefined);
  const ptPicker = $derived(pt?.pickerId ? byId[pt.pickerId] : undefined);
  const ptPartner = $derived(pt?.partnerId ? byId[pt.partnerId] : undefined);
  const ptRoles = $derived(pt ? partnerRoles(pt) : null);
  const ptSolo = $derived(!!ptRoles?.solo && !!ptPicker);
  /** Teams: one person on the picker's team describes to the rest of it (its name, from the member wheel). */
  const ptMember = $derived(ptSolo && game.settings.buzzTeams ? pt?.member : undefined);
  const ptGiver = $derived(ptRoles?.giver ? byId[ptRoles.giver] : undefined);
  const ptGuesser = $derived(ptRoles?.guesser ? byId[ptRoles.guesser] : undefined);
  /**
   * Sides (several to a part): who's on each, the picker's first, and the givers and guessers; null without sides (or
   * before the other side has anyone). `rest`: the other side is every other player (the picker against everyone).
   */
  const ptSides = $derived.by(() => {
    if (!pt || !sidesOn(pt) || !pt.partnerId) return null;
    const list = (ids: string[]) => ids.flatMap((id) => (byId[id] ? [byId[id]] : []));
    const { picker, partner } = sideIds(pt);
    const { givers, guessers } = partSides(pt);
    // (The same test as the panel's words, sidesText and partNames: the picker alone against all the others.)
    const rest = everyoneElse(pt, session.players.length);
    // (Each for themselves: the others' part, "everyone races to guess".)
    const race = rivalsOn(pt) ? rivalPart(pt) : null;
    return {
      race,
      picker: list(picker),
      partner: list(partner),
      givers: list(givers),
      guessers: list(guessers),
      rest,
      giverRest: rest && givers.length > 1,
      guesserRest: rest && guessers.length > 1,
    };
  });
  /** A race (PartnerRules.race): nobody describes, "⚔ Ann vs everyone else: first right answer wins". */
  const ptRace = $derived(!!pt && raceOn(pt));
  /** The guessers buzz in (or a race): 🔔 before them, and their verb "buzz to guess". */
  const ptBuzz = $derived(!!pt && guessOn(pt));
  /** The guessers lose together: the badge ends " · they lose together". */
  const ptTogether = $derived(!!pt && !!info && guessOn(pt) && !!partnerRules(info.clue).together);
  /** The parts badge over the question: "🗣️ Bob describes → 🎯 Ann guesses" (Solo: "🤝 Ann · Solo!"). */
  const ptBadge = $derived(!!pt && pt.stage !== 'pick' && (ptSolo || (!!ptGiver && !!ptGuesser) || (ptRace && !!ptSides?.partner.length)));
  /**
   * Each for themselves, the others typing their guesses on phones (Live.guesses): the racers, for the badge's ✍ dots,
   * and whose guess is in. Names and colours only.
   */
  const raceDots = $derived.by(() => {
    const g = live.guesses;
    if (!g || session.phase !== 'clue' || session.revealed || ptStealOut) return null;
    const list = g.of.flatMap((id) => (byId[id] ? [byId[id]] : []));
    return list.length ? { list, in: g.in } : null;
  });
  /** Its miss let the others steal it, and nobody has yet: "🔔 Steal! Ann and Bob missed it" in the badge's place. */
  const ptStealOut = $derived.by(() => {
    const st = pt && !session.revealed ? partnerSteal(session) : null;
    return st && !st.by ? st.out.flatMap((id) => (byId[id] ? [byId[id]] : [])) : null;
  });
  /** 🤫 Just you: who the open tile's own card went to ("Ann has a private question"): names only, never what's on it. */
  const privateFor = $derived(
    session.phase === 'clue' && info && !session.revealed ? (live.tileCardFor ?? []).flatMap((id) => (byId[id] ? [byId[id]] : [])) : [],
  );
  const spotlight = $derived(session.final?.current ? byId[session.final.current] : undefined);
  /** The spotlit player's total on their card counts to its new one once they're judged (as the plates do: the same `p:<id>`). */
  let spotScoreEl = $state<HTMLElement>();
  const spotTicker = new ScoreTicker(() => calmHere(spotScoreEl));
  // (A new spotlight starts on their score as it is: it counts only when they're judged.)
  let spotFor = $state('');
  $effect(() => {
    if (!spotlight) return;
    const id = spotlight.id;
    spotTicker.to({ [`p:${id}`]: score(session, id) }, untrack(() => spotFor) !== id);
    spotFor = id;
  });
  $effect(() => () => spotTicker.stop());
  /**
   * The Final's question with phones taking answers: who plays it, for "✍ Answers on phones" (only when one of them has
   * a phone connected: no pill nobody can fill).
   */
  const finalAnswering = $derived.by(() => {
    const f = session.final;
    if (session.phase !== 'final' || session.finalStep !== 'question' || !live.answers || !f?.players.some((id) => live.phones?.includes(id))) return [];
    return session.players.filter((p) => f.players.includes(p.id));
  });
  const themeCss = $derived(themeStyle(game.theme, game.theme?.boardImage ? mediaUrls[game.theme.boardImage] : undefined));
  /** A multiple choice's letter: on the theme's value color, in black or white, whichever reads on it. */
  const chipBg = $derived((game.theme ?? presetTheme('classic')).value);
  const chipInk = $derived(textOn(chipBg));
  const bar = $derived(game.theme?.scoreBar ?? 'bottom');
  const bannerUrl = $derived(game.theme?.banner ? mediaUrls[game.theme.banner] : undefined);
  const layout = $derived(boardLayout(game.theme, !!bannerUrl));
  /** On the board, score pops sit over the score bar. */
  const popsOnBar = $derived(session.phase === 'board' && !session.intro && layout.score ? layout.score : null);
  /** The score bar is at the top of the board: pops fly in from above. */
  const barTop = $derived(!!popsOnBar && popsOnBar.top === 0);
  /**
   * The score plates are on stage (the board's bar, the Final's wagers and reveals): a player's own pop sits over their
   * plate there (ScoreBar draws it, with what changed on their plate's row in the same step). Only a group's stays here.
   */
  const platesUp = $derived(
    (session.phase === 'board' && session.intro?.stage !== 'title' && !!layout.score) ||
      (session.phase === 'final' && bar !== 'hidden' && (session.finalStep === 'wagers' || session.finalStep === 'reveal')),
  );
  /**
   * The shop over the board: it stops above the score bar's band (as the Final's wager screen does), the buyer's plate
   * lit (null: nobody's chosen, the picker's is). Undefined: no shop there (RPG and board game rounds keep the whole
   * stage).
   */
  const shopBuyer = $derived(
    live.overlay?.kind === 'shop' && session.phase === 'board' && session.intro?.stage !== 'title' && layout.score ? (live.overlay.buyer ?? null) : undefined,
  );
  /** The pops this layer shows: all but those on the plates. */
  const stagePops = $derived(platesUp ? live.pops.filter((p) => !p.playerId || !session.players.some((x) => x.id === p.playerId)) : live.pops);
  // The plates' changes in this window (a token's count, as viewers see it), kept while the plates are gone;
  // forgotten on the pre-game screen, so a new game (a 🔁 Rematch, the same players) starts from its own.
  $effect(() => {
    if (demo) return;
    if (live.pregame) plateDiffs.reset();
    else plateDiffs.feed(game, session);
  });
  /**
   * With no plates up (a clue, a slide, the shop over the stage), a count that changes on a player's plate still says
   * so at the foot: with their score pop if one came with it ("✔ Ann +$200 · 🎟 +1"), else in a pop of its own ("Ann 🎟
   * +1"). Not in RPG and board game rounds (their stats strip shows it), nor on the end screen.
   */
  const changesHere = $derived(!platesUp && !demo && session.phase !== 'rpg' && session.phase !== 'boardgame' && session.phase !== 'end');
  const blips = new BlipWatch();
  // (Only what changes while there are no plates up: one made on the board isn't said again as a clue opens.)
  $effect(() => blips.watch(changesHere, (id, at) => stagePops.some((p) => p.playerId === id && sameStep(p.at, at))));
  $effect(() => () => blips.stop());
  const footBlips = $derived(
    changesHere
      ? Object.values(blips.shown).filter(
          (c) => !stagePops.some((p) => p.playerId === c.playerId && sameStep(p.at, c.at)) && session.players.some((x) => x.id === c.playerId),
        )
      : [],
  );
  /**
   * A foot pop leaving: at once when it's because the plates came back (the board after a clue), as the layer moves up
   * onto the score bar then and a fading pop would sit over another player's plate; the plate's own pop says it.
   */
  const popOut = (node: Element) => (platesUp ? { duration: 0 } : fade(node));
  /** A player's pop over their plate (its centre: popFit keeps it on the stage); null for a group's pop. */
  function popX(playerId: string | undefined): number | null {
    const i = playerId ? session.players.findIndex((p) => p.id === playerId) : -1;
    if (i < 0) return null;
    return plateCenter(session.players.length + gamePlates(game, session).length, i, barReserve);
  }
  /** Less room than this for a pop's name ("Ch…" at best): it shows just the points (its plate says whose they are). */
  const POP_NAME_MIN = 60;
  /**
   * A pop over a plate: its name gives way ("…", or left out where too little of it would show) so the pop is no wider
   * than `cap`; its points always show whole. Still too wide without the name, its ✔ / ✘ gives way too (its green or
   * red still says which). Then it's nudged to stay on the stage (by its real width).
   */
  function popFit(node: HTMLElement, o: { at: number | null; cap: number }) {
    const fit = ({ at, cap }: { at: number | null; cap: number }) => {
      const who = node.querySelector<HTMLElement>('.who');
      const mark = node.querySelector<HTMLElement>('.mark');
      if (who) who.style.display = who.style.maxWidth = '';
      if (mark) mark.style.display = '';
      if (at === null) {
        node.style.removeProperty('--nudge');
        return;
      }
      if (who && node.querySelector('.amt')) {
        who.style.maxWidth = 'none';
        const room = cap - (node.offsetWidth - who.offsetWidth);
        if (who.scrollWidth > room) {
          if (room < POP_NAME_MIN) who.style.display = 'none';
          else who.style.maxWidth = `${room}px`;
        }
        if (mark && who.style.display === 'none' && node.offsetWidth > cap + 1) mark.style.display = 'none';
      }
      const half = node.offsetWidth / 2;
      node.style.setProperty('--nudge', `${Math.min(1920 - half, Math.max(half, at)) - at}px`);
    };
    fit(o);
    // Again when its size changes for another reason (on the score bar its font is smaller; a font finishing loading).
    const ro = new ResizeObserver(() => fit(o));
    ro.observe(node);
    return {
      update: (n: { at: number | null; cap: number }) => fit((o = n)),
      destroy: () => ro.disconnect(),
    };
  }
  /**
   * On the board, a pop's top is this far inside the score bar's band: with the pop's height (.on-bar .pop, 58px) it
   * covers the plate's name strip and stops at the score, even on the picker's plate (raised 6px).
   */
  const POP_BAR_INSET = 10;
  /** Slide dots (● ● ○) up to this many slides; more (a long rules deck) say "3 / 45" instead, so they stay on the stage. */
  const PIPS_MAX = 20;
  /** How wide the slide dots are (32px each, an 18px gap, 20px padding a side). */
  const pipsW = (of: number) => (of > PIPS_MAX ? 180 : 50 * of + 22);
  /** The clue's caption is up (bottom left): pops along the foot go above it. */
  const captionUp = $derived(!!stream?.clueCaption && session.phase === 'clue' && !own?.setup);
  /**
   * The clue's caption: "Movies · $400" ("Movies · Daily Double", a partner clue's "Movies · $400 · 🤝"), a value hidden in
   * play as its tile's words, or "Movies · ?".
   */
  const captionText = $derived(
    info ? `${categoryLabel(info.category)} · ${session.dd ? 'Daily Double' : valueSaid(game, session, info)}${pt ? ' · 🤝' : ''}` : '',
  );
  const decorBehind = $derived((round?.decor ?? []).filter((d) => d.behind));
  const decorAbove = $derived((round?.decor ?? []).filter((d) => !d.behind));
  /** The round's title card, for an RPG, board-game or Final round (a board round has its own, before the tiles fill in). */
  const introName = $derived.by(() => {
    const r = game.rounds[session.currentRound];
    if (session.intro?.stage !== 'title' || session.phase === 'board' || !r) return null;
    return isFinal(r) ? finalName(r) : roundName(r, session.currentRound);
  });
  /**
   * After a miss the buzzers open again for the others: "🔔 Buzzers open" with each player, those who missed it struck
   * through, until someone buzzes or the answer shows (a pill in the top band, as "Ann is answering" is).
   */
  const reopened = $derived.by(() => {
    const r = own ? null : buzzersReopened(session, live);
    return r?.flatMap((x) => (byId[x.id] ? [{ p: byId[x.id], out: x.out, passed: !!x.passed }] : [])) ?? null;
  });
  /**
   * Phone buzzers: who passed on the open clue, a line in the top band ("⏭ Passed" and their chips; more than 8, the
   * count; "⏭ Everyone passed"). It gives way to "Ann is answering", and inside "🔔 Buzzers open" a passed player is dimmed.
   */
  const passedNow = $derived(own ? null : passedLine(session, live));
  const passedChips = $derived(passedNow && passedNow.ids.length <= 8 ? passedNow.ids.flatMap((id) => (byId[id] ? [byId[id]] : [])) : []);
  // (Not once the answer is on screen: the host picking who gets the points isn't someone answering.)
  // (The tiebreaker's too: a tied player who buzzed in on their phone, or was picked.)
  const answering = $derived(
    ((session.phase === 'clue' && (!own || guessBuzz) && !session.revealed) || (session.phase === 'tiebreaker' && !session.tiebreakerRevealed)) &&
      live.buzz?.answering
      ? byId[live.buzz.answering]
      : undefined,
  );
  /**
   * While the countdown, "Ann is answering" or the Daily Double badge is up over a question, the slide moves down into
   * the room under them (a top band), so they never cover its first line. The countdown alone, over a slide with nothing
   * in its corner (the words in the middle), goes over it: the slide stays full size and still.
   */
  /** A question pop-up up now (Session.asked). */
  const asked = $derived(askedUp(session));
  /** A question pop-up in a board game: whose turn it is, on a pill in its band (the pop-up covers the board). */
  const askedTurnPlayer = $derived.by(() => {
    const id = askedTurn(game, session, live.overlay);
    return id ? byId[id] : undefined;
  });
  /**
   * The Questions on air (onair.ts): a question pop-up on top, the one beneath it (the tile, the Final or the tiebreaker
   * the round has up, or none); without a pop-up, the round's alone. The answer round on now is what the host mirrors
   * (Live.answers, there while answers are open), so `round` is on the Question it's for.
   */
  const onAir = $derived(questionsOnAir(game, session, live.answers?.tag ? { tag: live.answers.tag, asked: live.answers.asked, open: true } : null));
  /** The round's own Question (under a pop-up, the one beneath it). */
  const baseQ = $derived(asked ? onAir.beneath : onAir.top);
  /** A question pop-up's Question, drawn in its own layer. */
  const askQ = $derived(asked ? onAir.top : null);
  /** The pop-up's layer is what's on stream (no tool over it). */
  const askUp = $derived(!!asked && !live.overlay);
  /**
   * The round's own Question's answer round on phones (a ✍ clue's, the tiebreaker's: the pill and dots; the Final has its
   * own). None when it asks nobody still in the game (a tiebreaker whose tie points have settled).
   */
  const baseRound = $derived(baseQ?.home !== 'final' && !baseQ?.answerUp ? roundAskingSomeone(baseQ?.round, session.players) : undefined);
  /** A ✍ question pop-up's answer round on phones: its ✍ pill and dots, in its own layer (none when it asks nobody left). */
  const askRound = $derived(askQ && !askQ.answerUp ? roundAskingSomeone(askQ.round, session.players) : undefined);
  /** Who a round asks, as players (everyone: all of them), and the pill's words. */
  const roundWho = (r: RoundOnAir): Player[] => roundPlayers(r, session.players);
  const roundWords = (r: RoundOnAir): string => answeringWords(r.asked === 'everyone' ? 'everyone' : roundWho(r).map((p) => p.name), teamsOn(game.settings));
  const band = $derived.by(() => {
    const onSlide =
      (session.phase === 'clue' && !own?.setup) ||
      (session.phase === 'final' && (session.finalStep === 'question' || session.finalStep === 'answer')) ||
      session.phase === 'tiebreaker' ||
      session.phase === 'slides' ||
      (!!asked && !live.overlay);
    if (!onSlide) return 0;
    const pill =
      answering ||
      reopened ||
      passedNow ||
      buzzNow ||
      (session.phase === 'clue' && session.dd?.stage === 'question' && ddPlayer) ||
      ptBadge ||
      privateFor.length ||
      baseRound ||
      finalAnswering.length ||
      askedTurnPlayer ||
      askRound;
    if (live.timer) return timerClear && !pill ? 0 : TIMER_BAND;
    return pill ? PILL_BAND : 0;
  });
  /**
   * A countdown on the board sits at the right end of the score bar (the plates and the join code make room), so it
   * never covers a category or a plate; with no score bar the board moves down under it.
   */
  const timerOnBoard = $derived(!!live.timer && session.phase === 'board' && session.intro?.stage !== 'title');
  const timerBar = $derived(timerOnBoard && layout.score ? layout.score : null);
  const boardDown = $derived(timerOnBoard && !layout.score ? Math.max(0, TIMER_BAND - layout.board.top) : 0);
  /**
   * 📺 Show their answers: the open ✍ clue's typed answers, grouped, in a strip along the foot of its answer (only what the
   * host put up, after the reveal: Play mirrors it to live.wall). It takes the choices' place there.
   */
  const wall = $derived(
    session.phase === 'clue' && session.revealed && !!info && !own && !introName && live.wall && session.answerWall?.clue === baseQ?.tag ? live.wall : null,
  );
  const wallBox = $derived(wall && !wall.picks ? wallStrip(wall.rows.length + (wall.more ? 1 : 0)) : null);
  /** 📺 Show their answers on a clue with multiple choices: how many picked each (and who), on the strip of choices. */
  const picks = $derived(session.phase === 'clue' ? wall?.picks : undefined);
  /** A ✍ question pop-up's 📺 wall (its tag the wall's, its answer up), in its own layer, along its foot. */
  const askWall = $derived(askQ?.typed && askQ.answerUp && live.wall && session.answerWall?.clue === askQ.tag ? live.wall : null);
  const askWallBox = $derived(askWall && !askWall.picks ? wallStrip(askWall.rows.length + (askWall.more ? 1 : 0)) : null);
  const askPicks = $derived(askWall?.picks);
  type Strip = { key: string; list: UsableChoice[]; right?: string; cols: number; h: number };
  /**
   * A typed Question's multiple choices (onair.ts `typed`: a ✍ clue's, a typed Final's, a ✍ tiebreaker's, a ✍ question
   * pop-up's), in a strip under the question from its first slide (the phones get them as it opens: never before
   * viewers do), with or without phone buzzers. With the answer it stays only while one is marked ✔ Right, that one lit
   * (`right`), or while 📺 Show their answers is up (`picks`: how many picked each, and with names on who). Never who
   * picked what otherwise.
   */
  function stripOf(q: typeof baseQ, w: typeof wall, pk: typeof picks): Strip | null {
    if (!q?.typed || !q.choices.length) return null;
    const right = rightChoice(q.choices)?.id;
    if ((q.answerUp && !right && !pk) || (w && !pk)) return null;
    return { key: q.tag, list: q.choices, ...(q.answerUp ? { right } : {}), ...choiceStrip(q.choices.length) };
  }
  const strip = $derived(introName ? null : stripOf(baseQ, wall, picks));
  /** A question pop-up's strip, along the foot of its own layer (its slide drawn smaller over it). */
  const askStrip = $derived(stripOf(askQ, askWall, askPicks));
  /** What's along the foot of a slide: the strip of choices, or the answers wall (0: nothing). */
  const bottom = $derived(strip?.h ?? wallBox?.h ?? 0);
  /**
   * 📺 On stream › Show the question above the answer (decision 21): a Question's answer slide (a clue's, the Final's, the
   * tiebreaker's, a pop-up's in its own layer) has the question's words (as the phones get them: none hidden from
   * viewers, nor still covered) in a band across its top, under a badge's band when one is up; none with no words (a
   * picture question). The slide shrinks under it.
   */
  const recapOf = (q: typeof baseQ): string => (stream?.questionOnAnswer && q?.answerUp ? questionText(q.question, session.reveals) : '');
  const recap = $derived(introName ? '' : recapOf(baseQ));
  const askRecap = $derived(recapOf(askQ));
  /** What's along the top of a slide: a badge's or the countdown's band, and the question above the answer. */
  const top = $derived(band + (recap ? QUESTION_BAND : 0));
  /** The slide drawn smaller between the top band and the strip of choices or the wall (both, either or neither). */
  const fit = $derived(slideFit(top, bottom));
  /** What's along the foot (the caption, the slide dots, score pops) sits this far up: above the strip, if it's there. */
  const foot = $derived(bottom ? bottom + 8 : 0);
  /** A question pop-up's layer has its own: its top, its foot, its slide's fit. */
  const askTop = $derived(band + (askRecap ? QUESTION_BAND : 0));
  const askBottom = $derived(askStrip?.h ?? askWallBox?.h ?? 0);
  const askFit = $derived(slideFit(askTop, askBottom));
  const askFoot = $derived(askBottom ? askBottom + 8 : 0);
  /** The layer on stream's (a pop-up's, when it's up): for what sits over it (the countdown's corner, the join code, pops). */
  const shownTop = $derived(askUp ? askTop : top);
  const shownBottom = $derived(askUp ? askBottom : bottom);
  const shownFit = $derived(askUp ? askFit : fit);
  const shownFoot = $derived(askUp ? askFoot : foot);
  const coverText = $derived(stream?.coverText?.trim() || 'Be right back');
  const keyColor = $derived(game.theme?.stageBg ? STAGE_KEYS[game.theme.stageBg] : undefined);
  /** The Daily Double and PARTNER UP! splashes' colors, clear of that key. */
  const splash = $derived(splashColors(game.theme?.stageBg));
  /** The green for what's right (a blue where a green stage key would make it see-through in OBS). */
  const rightBg = $derived(rightFill(game.theme?.stageBg));
  // A sound cue plays once, when it arrives. One already old by then (this window was opened or reconnected since it
  // started) stays quiet: an audience window opened mid-game doesn't replay the round intro. Short cues overlap (a
  // right-answer sound isn't cut off by the reveal's), a few at most; the host stopping the sound stops them all. Under
  // the cover nothing new plays, and what's playing waits.
  let heard = '';
  let cues = $state<SoundCue[]>([]);
  // A cue whose file doesn't load here (an online link that stopped working) plays its built-in sound instead.
  let failed = $state<string[]>([]);
  /** The cues playing now: a failed one that's gone (ended, cut off by another, or stopped) is forgotten. */
  function setCues(next: SoundCue[]): void {
    cues = next;
    if (failed.length) failed = failed.filter((n) => next.some((c) => c.nonce === n));
  }
  $effect(() => {
    const c = live.sound;
    untrack(() => {
      if (!c) return void (cues.length && setCues([]));
      if (c.nonce === heard) return;
      heard = c.nonce;
      // (The host's silent copy keeps none: they'd all play at once if the audience window closed.)
      if (role === 'mirror') return void (cues.length && setCues([]));
      if ((c.at && Date.now() - c.at >= 4000) || live.cover) return void (c.cut && setCues([]));
      setCues(cuesAfter(cues, c));
    });
  });
  const cueDone = (nonce: string) => setCues(cues.filter((c) => c.nonce !== nonce));
  /** A cue's sound at its volume (🔊 Sounds). */
  function loudness(node: HTMLMediaElement, v: number) {
    node.volume = v;
    return { update: (n: number) => (node.volume = n) };
  }
  // (A tool's result card on stage waits under the cover too.)
  provideCover(() => !!live.cover);
  // A clue's (or a Final's) media goes on where it was when its slide comes back (the answer hidden again). An editor's
  // preview plays its own from the start and leaves a game left mid-clue its places, for Resume.
  $effect.pre(() => {
    if (demo) return previewMediaScope();
    const c = session.currentClue;
    mediaScope(
      session.phase === 'clue' && c
        ? `clue:${c.round}.${c.cat}.${c.row}`
        : session.phase === 'final' || session.phase === 'tiebreaker' || session.phase === 'slides'
          ? // (A 💰 wager tile by its own id: a board can have several.)
            `${session.phase}:${(session.phase === 'final' && wagerTile(session, game)?.clue.id) || session.currentRound}`
          : '',
    );
  });
  /**
   * Phone buzzers: the join code in a corner while the room is open (unless the host turned it off), kept off the board's
   * tiles: on the board it sits at the end of the score bar (none without one); on clue slides and title cards in the
   * bottom-right corner (the caption is bottom-left); not over a Final, RPG or board game round, a Daily Double (only
   * the player who found it plays it: nobody buzzes), the tiebreaker (its tied players have seats already: the code is for joining), a
   * wheel, dice or roll-off on screen (it showed through their backdrop), or the results.
   */
  const codeSpot = $derived.by((): 'bar' | 'corner' | null => {
    if (!live.room || stream?.hideJoinCode || live.pregame) return null;
    if (introName || (session.phase === 'board' && session.intro?.stage === 'title')) return 'corner';
    if (session.phase === 'board') return layout.score ? 'bar' : null;
    if (session.phase === 'clue') return own ? null : 'corner';
    if (session.phase === 'slides') return 'corner';
    return null;
  });
  /**
   * The host just opened the buzzers ("When I press U", or a tile with no answer step, which always waits for U): a cue on
   * the clue's slide while they're open.
   */
  const buzzNow = $derived(
    !!live.room &&
      (game.settings.buzzArm === 'host' || (session.phase === 'clue' && buzzOpensShut(info?.clue))) &&
      ((session.phase === 'clue' && (!own || guessBuzz) && !session.revealed) || (session.phase === 'tiebreaker' && !session.tiebreakerRevealed)) &&
      live.buzz?.phase === 'armed' &&
      !live.overlay,
  );
  /** Where each text box's words are on the slide shown (a text box's empty frame isn't something the join code would cover). */
  let ink = $state<Ink>({});
  function inkOf(area: HTMLElement) {
    const measure = () => {
      const out: Ink = {};
      for (const el of area.querySelectorAll<HTMLElement>('[data-el]')) {
        const inner = el.querySelector<HTMLElement>(':scope > .text > .inner');
        // (offsetTop/offsetHeight: local slide px inside the item, whatever the stage's scale or an entrance's transform.)
        if (inner?.offsetHeight) out[el.dataset.el!] = { y: inner.offsetTop, h: inner.offsetHeight };
      }
      if (Object.entries(out).some(([id, r]) => ink[id]?.y !== r.y || ink[id]?.h !== r.h)) ink = { ...ink, ...out };
    };
    // Re-measured when autofit or fonts change a box's height; a new slide's boxes (question -> answer) are watched too.
    const ro = new ResizeObserver(measure);
    // A new slide's words are measured just before it's first drawn, which can move it down under the countdown (its
    // corner taken): it's drawn at that size from the start, not shrinking into it (the scale's easing is held a moment).
    let held = 0;
    const hold = () => {
      area.style.transition = 'none';
      cancelAnimationFrame(held);
      held = requestAnimationFrame(() => (held = requestAnimationFrame(() => (area.style.transition = ''))));
    };
    const watch = () => {
      hold();
      ro.disconnect();
      area.querySelectorAll('.text > .inner').forEach((n) => ro.observe(n));
    };
    const mo = new MutationObserver(watch);
    mo.observe(area, { childList: true, subtree: true });
    watch();
    return {
      destroy: () => {
        cancelAnimationFrame(held);
        ro.disconnect();
        mo.disconnect();
      },
    };
  }
  /** The slide on stream: a clue's, a slides round's, the tiebreaker's, the Final's question or answer (none: undefined). */
  const shownSlide = $derived.by((): Slide | undefined => {
    if (introName) return undefined;
    // (A question pop-up with nothing over it is what's on stream.)
    const a = askedOnStream(session, live.overlay);
    if (a) return a;
    const sr = slidesRound(session, game);
    if (sr) return shownQuestionSlide(session, sr);
    if (session.phase === 'clue' && info) return session.revealed ? info.clue.answerSlide : shownQuestionSlide(session, info.clue);
    const tb = session.phase === 'tiebreaker' ? game.tiebreaker : undefined;
    if (tb) return session.tiebreakerRevealed ? tb.answerSlide : shownQuestionSlide(session, tb);
    if (session.phase === 'final' && finalRound) {
      if (session.finalStep === 'question') return shownQuestionSlide(session, finalRound);
      if (session.finalStep === 'answer') return finalRound.answerSlide;
    }
    return undefined;
  });
  /**
   * Nothing on the slide reaches the countdown's corner (as the slide is drawn with no top band: smaller over a strip of
   * choices, if there is one), so the countdown goes over it. A text box counts by its words.
   */
  const timerClear = $derived.by(() => {
    if (!shownSlide) return false;
    const f = slideFit(0, shownBottom);
    return clearOf(shownSlide, TIMER_CORNER, ink, f?.scale ?? 1, f?.originY ?? 1080, session.reveals);
  });
  /**
   * In a corner over a slide: one with nothing of the slide (nor the caption, slide dots or countdown) under it, smaller
   * if need be; with every corner taken it isn't shown. (A title card's middle is the round's name: its corner is free.)
   */
  const spot = $derived.by(() => {
    if (codeSpot !== 'corner') return null;
    const tb = session.phase === 'tiebreaker' ? game.tiebreaker : undefined;
    const sr = slidesRound(session, game);
    const slide = shownSlide;
    if (!slide) return { corner: 'br' as const, small: false };
    const taken: Rect[] = [];
    if (shownTop) taken.push({ x: 0, y: 0, w: 1920, h: shownTop });
    else if (live.timer) taken.push(TIMER_CORNER);
    if (tb) taken.push({ x: 0, y: 24 + top, w: 1920, h: 70 });
    if (shownBottom) taken.push({ x: 0, y: 1080 - shownBottom, w: 1920, h: shownBottom });
    if (session.phase === 'clue' && info && stream?.clueCaption) {
      const text = captionText;
      taken.push({ x: 24, y: 1080 - (shownFoot || 24) - 72, w: Math.min(1500, 44 + text.length * 26), h: 72 });
    }
    const of = session.phase === 'clue' && info ? questionSlides(info.clue).length : tb ? questionSlides(tb).length : sr ? questionSlides(sr).length : 1;
    if (of > 1) taken.push({ x: 960 - pipsW(of) / 2, y: 1080 - (shownFoot || 31) - 40, w: pipsW(of), h: 40 });
    return joinSpot(slide, taken, shownFit?.scale ?? 1, ink, shownFit?.originY, { w: keptW, h: BADGE_FULL.h }, session.reveals);
  });
  /** Under a wheel, dice or roll-off the code goes (its room on the score bar stays: the plates don't move). */
  const codeShown = $derived(!!codeSpot && !live.overlay && (codeSpot !== 'corner' || !!spot));
  /**
   * The join code's width at the end of the score bar, as last measured there (stage px): its words are wider in some
   * fonts. Kept while a wheel or dice hides it, so the plates don't move.
   */
  let barJoinW = $state(0);
  /**
   * The full badge's width in a corner, as last measured there with these words in this theme (stage px): a wide board
   * font (Press Start 2P) makes it wider than the 440 joinSpot keeps by default, and the corner kept is then that wide.
   */
  let cornerJoin = $state({ at: '', w: 0 });
  const cornerAt = $derived(`${themeCss}|${!!live.room?.closed}`);
  const keptW = $derived(Math.max(BADGE_FULL.w, cornerJoin.at === cornerAt ? cornerJoin.w : 0));
  /** `at`: the words and theme it shows now (cornerAt): measured again when they change, its size the same or not. */
  function joinWidth(node: HTMLElement, p: { onBar: boolean; at: string }) {
    const measure = () => {
      if (!node.offsetWidth) return;
      if (p.onBar) barJoinW = node.offsetWidth;
      // (Not the small one: it's just the code.)
      else if (!node.classList.contains('small')) cornerJoin = { at: p.at, w: node.offsetWidth };
    };
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    measure();
    return { update: (q: { onBar: boolean; at: string }) => ((p = q), measure()), destroy: () => ro.disconnect() };
  }
  /** Room kept free at the score bar's right end on the board: the join code's (and a gap), the countdown's. */
  const barReserve = $derived((codeSpot === 'bar' ? Math.max(JOIN_ROOM, barJoinW + 16) : 0) + (timerBar ? TIMER_ROOM : 0));
  /** How wide a pop over a plate may be: its plate and a gap (9px past each edge), so it never covers the next plates' names. */
  const popCap = $derived(plateWidth(session.players.length + gamePlates(game, session).length, barReserve) + 18);
  const ties = $derived(tiedLeaders(session));
  /** A tie for first the host hasn't settled yet (roll-off, tiebreaker clue or co-winners): nobody has won so far. */
  const tieOpen = $derived(!!ties.length && !coWinnersHold(session));
  const winners = $derived.by(() => {
    if (ties.length) return ties;
    const top = standings(session)[0];
    return top ? [top.player] : [];
  });
</script>

<!-- Several question slides: where it is (● ● ○), so viewers know there's more to come; a long deck, as "3 / 45". -->
{#snippet slidePips(at: number, of: number, above: number = foot)}
  <div class="pips" role="img" aria-label="Slide {at + 1} of {of}" data-slide-pips style:bottom={above ? `${above}px` : undefined}>
    {#if of > PIPS_MAX}<b>{at + 1} / {of}</b>{:else}{#each { length: of } as _, i (i)}<span class:on={i <= at}></span>{/each}{/if}
  </div>
{/snippet}

<!-- A partner clue's two: who picked it and their partner ("?" until chosen; `waiting`: it pulses meanwhile), together. -->
{#snippet plate(p: Player | undefined, waiting: boolean)}
  {#if p}
    <div class="pu-plate" style:background={p.color} style:color={textOn(p.color)} in:scale={{ start: 0.4, duration: 350 }}>{p.name}</div>
  {:else}
    <div class="pu-plate unknown" class:waiting>?</div>
  {/if}
{/snippet}
{#snippet choicesView(st: Strip, pk: typeof picks)}
  <!-- The question's multiple choices, A to F as the phones letter them; with the answer, the right one lit. -->
  <div class="choices" data-choices style:--cols={st.cols} style:height="{st.h - 40}px" in:fade={{ duration: 300 }}>
    {#each st.list as c, i (c.id)}
      {@const got = pk?.[c.id]}
      <div class="choice" class:right={st.right === c.id} class:dim={!!st.right && st.right !== c.id} data-choice-pick={got ? got.count : undefined}>
        <span class="letter" style:background={chipBg} style:color={chipInk}>{st.right === c.id ? '✔' : letter(i)}</span>
        {#if got}
          <!-- 📺 Show their answers: how many picked it ("×2"), and with names on, who (never who on a team). -->
          <span class="said">
            <span
              class="words"
              dir="auto"
              use:autofit={{
                size: 56,
                min: 24,
                enabled: true,
                group: `choices:${st.key}`,
                text: `${c.text}|${st.cols}|${got.count}|${got.names?.length ?? -1}`,
              }}><span>{c.text}<span class="times">{` ×${got.count}`}</span></span></span
            >
            {#if got.names?.length}<span class="names" dir="auto">{got.names.join(', ')}</span>{/if}
          </span>
        {:else}
          <span class="words" dir="auto" use:autofit={{ size: 56, min: 24, enabled: true, group: `choices:${st.key}`, text: `${c.text}|${st.cols}` }}
            ><span>{c.text}</span></span
          >
        {/if}
      </div>
    {/each}
  </div>
{/snippet}
{#snippet wallView(w: NonNullable<typeof wall>, box: NonNullable<typeof wallBox>, key: string)}
  <!-- 📺 Show their answers: what the players typed, grouped ("Doge ×2"), most written first, ✔ / ✘ once judged; names only
       when the host chose them (the players' or teams', never who on a team typed it). -->
  <div class="choices wall" data-answer-wall style:--cols={box.cols} style:height="{box.h - 40}px" in:fade={{ duration: 300 }}>
    {#each w.rows as r, i (i)}
      <div class="choice" class:right={r.mark === 'right'} class:wrong={r.mark === 'wrong'} data-wall-row>
        {#if r.mark}<span class="mark" aria-label={r.mark === 'right' ? 'right' : 'wrong'}>{r.mark === 'right' ? '✔' : '✘'}</span>{/if}
        <span class="said">
          <span class="words" dir="auto" use:autofit={{ size: 48, min: 22, enabled: true, group: `wall:${key}`, text: `${r.text}|${box.cols}` }}
            ><span
              >{r.text}{#if r.count > 1}<span class="times">{` ×${r.count}`}</span>{/if}</span
            ></span
          >
          {#if r.names}<span class="names" dir="auto">{r.names.join(', ')}</span>{/if}
        </span>
      </div>
    {/each}
    {#if w.more}<div class="choice more" data-wall-more>+{w.more} more</div>{/if}
    {#if !w.rows.length && !w.more}<div class="choice more" data-wall-none>No answers came in</div>{/if}
  </div>
{/snippet}
{#snippet answerDots(list: Player[], ins: string[], label: string)}
  <!-- A dot per player, filled in once theirs is in (never the words). -->
  <span class="dots" role="img" aria-label={label}>
    {#each list as p (p.id)}<span class="dot" class:in={ins.includes(p.id)} style:--c={p.color} title={p.name}></span>{/each}
  </span>
{/snippet}

{#snippet sideNames(list: Player[], rest: boolean, race = false)}
  {#if rest}{race ? 'everyone' : 'everyone else'}{:else}{#each list.slice(0, 4) as p, i (p.id)}{i ? (i === list.length - 1 ? ' & ' : ', ') : ''}<span
        style:color={p.color}>{p.name}</span
      >{/each}{#if list.length > 4}{' '}+{list.length - 4}{/if}{/if}
{/snippet}

{#snippet placedHandles(slide: Slide)}
  <!-- Pictures placed in the editor that the host unlocked in play: handles to move, resize and turn them (host only). -->
  {#if onplacedstart}
    {@const loose = slide.elements.filter((e) => placedPicture(e) && session.looseEls?.[e.id])}
    {#if loose.length}
      <ItemHandles
        kind="placed"
        items={loose}
        among={slide.elements}
        {role}
        reveals={session.reveals}
        onstart={() => onplacedstart(stageMoment(session, game) ?? '')}
        {onuncover}
        onedit={onplacededit}
      />
    {/if}
  {/if}
{/snippet}

{#snippet sidePlates(list: Player[], rest: boolean, race = false)}
  {#if rest}<span class="pu-and">{race ? 'each of the others' : 'everyone else'}</span>
  {:else}
    <!-- (Two a side, then how many more, so many players never squeeze the plates.) -->
    {#each list.slice(0, list.length > 3 ? 2 : 3) as p (p.id)}{@render plate(p, false)}{/each}
    {#if list.length > 3}<span class="pu-and">+{list.length - 2}</span>{/if}
  {/if}
{/snippet}

{#snippet pairPlates(waiting: boolean)}
  <div class="pu-pair" class:paired={!!ptPartner}>
    {#if ptSides}
      <!-- Sides: each side's players (three, then how many more), "vs" between. -->
      {@render sidePlates(ptSides.picker, false)}<span class="pu-and">vs</span>{@render sidePlates(ptSides.partner, ptSides.rest, !!ptSides.race)}
    {:else if ptSolo && ptMember}
      {@render plate(ptPicker, false)}<span class="pu-and">· {ptMember.name} {ptGame?.verb ?? 'describes'}!</span>
    {:else if ptSolo}
      <!-- (Teams: the picking team plays it among itself, its describer still to be picked.) -->
      {@render plate(ptPicker, false)}<span class="pu-and">· {game.settings.buzzTeams ? 'its own team' : 'Solo'}!</span>
    {:else}
      {@render plate(ptPicker, false)}<span class="pu-and">🤝</span>{@render plate(ptPartner, waiting && !!ptPicker)}
    {/if}
  </div>
{/snippet}

<div class="theme" style={themeCss} style:--right={rightBg}>
  <!-- The board's background color under every screen, there all along: a clue zooms in over it, the board fades back in
     over it, and so do the Final, the slides and the end (each covers it once it's in). A light theme doesn't blink to
     black between them. On a keyed stage, the key, as round the board. -->
  <div class="board-under" style:background={keyColor}></div>
  {#if live.pregame}
    <!-- The host is still on the pre-game screen. -->
    <div class="full title-card" in:fade={{ duration: 300 }}>
      <div class="soon" class:has-room={!!live.room}>
        {#if bannerUrl}<img class="card-img" src={bannerUrl} alt="" draggable="false" onerror={imgFallback} />{/if}
        <!-- A long title shrinks to two or three lines instead of pushing the join code off the stage. -->
        <div class="round-name" use:autofit={{ size: live.room ? 110 : 150, min: live.room ? 48 : 64, enabled: true, text: `${game.title}|${!!live.room}` }}
          >{game.title}</div
        >
        <div class="soon-text">{live.rematch ? 'Rematch! ' : ''}{stream?.soonText?.trim() || 'Starting soon…'}</div>
        {#if soonLeft !== null}<div class="soon-count">{soonLeft ? mmss(soonLeft) : 'Starting now!'}</div>{/if}
        {#if live.lineup?.length}
          <!-- Who's playing (teams: with the members who joined from their phones). -->
          <ul class="lineup" class:small={live.lineup.length > 6}>
            {#each live.lineup as p, i (i)}
              <li style:--c={p.color}>
                <span class="lineup-name"
                  >{#if p.phone}<span class="lineup-phone" title="Phone buzzer connected">📱</span>{' '}{/if}{p.name}</span
                >
                {#if p.members?.length}<span class="lineup-members">{p.members.join(', ')}</span>{/if}
              </li>
            {/each}
          </ul>
        {/if}
        {#if live.room}
          <!-- Phone buzzers: viewers who play join from their phone. -->
          <div class="join">
            <QrCode text={live.room.link} size={240} label="QR code to join on your phone" />
            <div class="join-text">
              <!-- (Nobody new can join, seats locked or all taken: the players' code, not an invitation.) -->
              <div class="join-how">{live.room.closed ? '📱 Players’ buzzers' : '📱 Join on your phone'}</div>
              <div class="join-code">{live.room.code}</div>
              <div class="join-link">{live.room.link.replace(/^https?:\/\//, '')}</div>
            </div>
          </div>
        {/if}
      </div>
    </div>
  {:else if introName}
    <div
      class="full title-card"
      class:clickable={!!onact}
      onclick={() => act('intro')}
      role="presentation"
      in:scale={{ start: 0.3, duration: 600 }}
      out:fade={{ duration: 250 }}
    >
      <div class="round-name">{introName}</div>
    </div>
  {:else if session.phase === 'board'}
    {#if session.intro?.stage === 'title'}
      <div
        class="full title-card"
        class:clickable={!!onact}
        onclick={() => act('intro')}
        role="presentation"
        in:scale|global={{ start: 0.3, duration: 600 }}
        out:fade={{ duration: 250 }}
      >
        <div class="round-name">{round ? roundName(round, session.currentRound) : ''}</div>
      </div>
    {:else}
      <div class="board-screen" in:fade|global={{ duration: 200 }}>
        <div class="board-bg" style:top="{layout.bg.top}px" style:height="{layout.bg.height}px" style:background={game.theme?.boardImage ? undefined : keyColor}
        ></div>
        {#if decorBehind.length}<div class="layer behind"><DecorLayer items={decorBehind} /></div>{/if}
        {#if layout.banner && bannerUrl}
          <div class="banner" style:top="{layout.banner.top}px" style:height="{layout.banner.height}px">
            <img src={bannerUrl} alt="" draggable="false" style:object-fit={game.theme.bannerFit ?? 'contain'} onerror={imgFallback} />
          </div>
        {/if}
        <div
          class="board-area bar-{bar}"
          class:clickable={!!onact && !!session.intro}
          style:top="{layout.board.top + boardDown}px"
          style:height="{layout.board.height - boardDown}px"
          onclick={() => session.intro && act('intro')}
          role="presentation"
        >
          <!-- (The host's own board with the audience window open marks its Daily Doubles, 🤝 and ✍ tiles. The editor's
             previews show the board as viewers see it: no marks.) -->
          <Board {game} {session} {onpick} {ontilemenu} hostMarks={role === 'mirror' && !demo} />
        </div>
        {#if layout.score}
          <div class="score-area bar-{bar}" style:top="{layout.score.top}px" style:height="{layout.score.height}px">
            <ScoreBar
              {game}
              {session}
              phones={live.phones}
              passed={live.passed}
              onpicker={shopBuyer === undefined ? onpicker : undefined}
              host={!!onact}
              reserve={barReserve}
              pops={live.pops}
              top={layout.score.top === 0}
              lit={shopBuyer ?? undefined}
            />
          </div>
        {/if}
        {#if decorAbove.length}<div class="layer above"><DecorLayer items={decorAbove} /></div>{/if}
        <!-- The board's pictures the host unlocked: their handles, over the board (in the host's window). -->
        {#if onplacedstart && round?.decor?.some((d) => session.looseEls?.[d.id])}<div class="layer above placed"
            >{@render placedHandles({ background: {}, elements: round.decor })}</div
          >{/if}
      </div>
    {/if}
  {:else if session.phase === 'clue' && info}
    {#if session.dd?.stage === 'splash'}
      <!-- The background fills the stage at once; only what's on it spins in (no black corners). The host's click on it is
         its Show question ▶ (who found it and the wager missing: the status line says so), and never takes the keys out of
         the Wager box. -->
      <div
        class="full dd"
        class:clickable={!!onact}
        style:--splash-1={splash.dd[0]}
        style:--splash-2={splash.dd[1]}
        onmousedown={(e) => onact && e.preventDefault()}
        onclick={() => act('dd')}
        role="presentation"
      >
        <div class="dd-in" in:scale|global={{ start: 0.05, duration: 700 }}>
          <div class="dd-text">DAILY<br />DOUBLE!</div>
          {#if ddPlayer}
            <div class="dd-player" style:background={ddPlayer.color} style:color={textOn(ddPlayer.color)}>{ddPlayer.name}</div>
          {/if}
        </div>
      </div>
    {:else if pt?.stage === 'pick'}
      <!-- 🤝 PARTNER UP!: who picked it, and a "?" until the wheel (or the host) chooses their partner; then the two
         plates come together. -->
      <!-- (The host's click on it, its "?" too: Show question ▶, asking first for who picked it and the partner.) -->
      <div
        class="full partner-up"
        class:clickable={!!onact}
        data-partner-up
        style:--splash-1={splash.partner[0]}
        style:--splash-2={splash.partner[1]}
        onclick={() => act('partnerup')}
        role="presentation"
      >
        <div class="pu-in" in:scale|global={{ start: 0.05, duration: 700 }}>
          <div class="pu-text">PARTNER<br />UP!</div>
          {@render pairPlates(true)}
          {#if ptRace}<div class="pu-race" data-partner-race>A race: nobody describes</div>{/if}
        </div>
      </div>
    {:else}
      <!-- A wheel or dice tile's question waits for its tool to close (it would show through), then comes in with its countdown.
         (The scores up over the tool: it's still to close. Not for dice or a wheel opened later over the question.) -->
      {@const waiting = tileToolUp(live, info.clue) && !session.revealed}
      <!-- The question slide the host is on (a clue can have several: the first one zooms in, the next ones come in quietly). -->
      {@const at = clueSlideIndex(session, info.clue)}
      {#key `${info.clue.id}-${session.revealed}-${waiting}-${at}`}
        <div
          class="full"
          class:clickable={!!onact}
          onclick={() => act(session.revealed ? 'back' : 'reveal')}
          role="presentation"
          data-slide={session.revealed ? 'answer' : at + 1}
          in:scale|global={clueIn(info.clue.id, waiting)}
        >
          {#if waiting}
            <!-- (Nothing until the tool closes.) -->
          {:else if pt && ptGame && !session.revealed && blankSlide(shownQuestionSlide(session, info.clue))}
            <!-- A partner clue with nothing on its question slide: a card of its own, the game's name, the two and the
               category. -->
            <div class="partner-card" data-partner-card>
              <div class="pu-text small">{ptGame.label === 'Custom' ? 'Partner clue' : ptGame.label}!</div>
              {@render pairPlates(false)}
              <div class="pc-cat">{categoryLabel(info.category)}</div>
            </div>
          {:else}<div class="slide-area" style:scale={fit?.scale} style:transform-origin={fit && `50% ${fit.originY}px`} use:inkOf
              ><SlideView
                slide={session.revealed ? info.clue.answerSlide : shownQuestionSlide(session, info.clue)}
                {role}
                reveals={session.reveals}
                {onuncover}
              />{@render placedHandles(session.revealed ? info.clue.answerSlide : shownQuestionSlide(session, info.clue))}</div
            >{/if}
        </div>
      {/key}
      <!-- A clue with several question slides: where it is (● ● ○), so viewers know there's more to come. -->
      {@const of = questionSlides(info.clue).length}
      {#if of > 1 && !session.revealed && !waiting}{@render slidePips(at, of)}{/if}
      {#if stream?.clueCaption && !waiting}
        <!-- (With the slide pips showing, it stops short of them: 24px in, 22px padding a side, a 16px gap; with the join
           code in the corner, short of that, about 420px wide.) -->
        {@const pipsMax = of > 1 && !session.revealed ? 960 - pipsW(of) / 2 - 24 - 44 - 16 : 1500}
        {@const captionMax = `${Math.min(pipsMax, codeShown && live.room && spot?.corner === 'br' ? 1920 - 24 - 44 - 16 - (spot.small ? 300 : 440) - 24 : 1500)}px`}
        <div class="caption" style:max-width={captionMax} style:bottom={foot ? `${foot}px` : undefined}>{captionText}</div>
      {/if}
      {#if session.dd?.stage === 'question' && ddPlayer}
        <div class="dd-badge" data-dd-badge style:border-color={ddPlayer.color}>
          <span class="dd-name" style:background={ddPlayer.color} style:color={textOn(ddPlayer.color)}>{ddPlayer.name}</span> · Daily Double{#if session.dd.shown}{` · ${formatPoints(session.dd.wager ?? 0, sym)}`}{/if}
        </div>
      {/if}
      {#if ptBadge && ptGame}
        <!-- Who plays which part, in their colours and in words (colour is never the only sign). Each for themselves, the
           others typing their guesses: ✍ a dot per racer at its end, filled once their guess is in (never the words). -->
        <div class="dd-badge partner-badge" class:raced={!!raceDots} class:beside={!!answering} data-partner-badge>
          <span class="pt-words">
            {#if ptStealOut}
              🔔 Steal! {#each ptStealOut as p, i (p.id)}{i ? ' and ' : ''}<span style:color={p.color}>{p.name}</span>{/each} missed it
            {:else if ptRace && ptSides}
              ⚔ {@render sideNames(ptSides.picker, false)} vs {@render sideNames(ptSides.partner, ptSides.rest)}: first right answer wins{ptTogether
                ? ' · they lose together'
                : ''}
            {:else if ptSides}
              {ptGame.icon}
              {@render sideNames(ptSides.givers, ptSides.giverRest, ptSides.race === 'giver')}
              {ptSides.race === 'giver'
                ? raceVerb(ptGame, 'giver', ptSides.givers.length > 1 && !ptSides.giverRest)
                : manyVerb(ptGame.verb, ptSides.givers.length > 1 && !ptSides.giverRest)} → {ptBuzz ? '🔔' : '🎯'}
              {@render sideNames(ptSides.guessers, ptSides.guesserRest, ptSides.race === 'guesser')}
              {ptBuzz
                ? buzzVerb(ptSides.guessers.length > 1 && !ptSides.guesserRest, ptGame)
                : ptSides.race === 'guesser'
                  ? raceVerb(ptGame, 'guesser', ptSides.guessers.length > 1 && !ptSides.guesserRest)
                  : manyVerb(ptGame.guessVerb, ptSides.guessers.length > 1 && !ptSides.guesserRest)}{ptTogether ? ' · they lose together' : ''}
            {:else if ptSolo && ptPicker && ptMember}
              {ptGame.icon} <span style:color={ptPicker.color}>{ptMember.name}</span>
              {ptGame.verb} → 🎯 <span style:color={ptPicker.color}>{ptPicker.name}</span>
              {ptGame.guessVerb}
            {:else if ptSolo && ptPicker}
              🤝 <span style:color={ptPicker.color}>{ptPicker.name}</span> · Solo!
            {:else if ptGiver && ptGuesser}
              {ptGame.icon} <span style:color={ptGiver.color}>{ptGiver.name}</span>
              {ptGame.verb} → {ptBuzz ? '🔔' : '🎯'} <span style:color={ptGuesser.color}>{ptGuesser.name}</span>
              {ptBuzz ? buzzVerb(false, ptGame) : ptGame.guessVerb}{ptTogether ? ' · they lose together' : ''}
            {/if}
          </span>
          {#if raceDots}
            <span class="pt-race" data-race-guesses
              >✍ {@render answerDots(raceDots.list, raceDots.in, `${raceDots.in.length} of ${raceDots.list.length} guesses in`)}</span
            >
          {/if}
        </div>
      {/if}
      {#if privateFor.length && !waiting}
        <!-- 🤫 Just you: who has a private question (in their colours and by name; never what's on the card). -->
        <div class="dd-badge private-badge" data-private-badge>
          🤫 {#each privateFor as p, i (p.id)}{i ? (i === privateFor.length - 1 ? ' and ' : ', ') : ''}<span style:color={p.color}>{p.name}</span>{/each}
          {privateFor.length > 1 ? 'have' : 'has'} a private question
        </div>
      {/if}
    {/if}
  {:else if session.phase === 'final'}
    {#key session.finalStep}
      <!-- The host's clicks: on the wagers, who they wait on (never the question; the keys stay in the wager box); the
         question's next slide or answer; the reveals starting; the spotlit player's card, their next step. -->
      <!-- (The score bar where the theme puts it, as on the board: Top moves the rest down under it; Hidden leaves it out,
         the reveal card says each player's total and the host spotlights from the panel or the number keys.) -->
      <div
        class="full final-screen bar-{bar}"
        class:clickable={!!onact && session.finalStep !== 'reveal'}
        onmousedown={(e) => onact && session.finalStep === 'wagers' && e.preventDefault()}
        onclick={() =>
          session.finalStep === 'wagers'
            ? act('wagers')
            : session.finalStep === 'question'
              ? act('reveal')
              : session.finalStep === 'answer'
                ? act('final-next')
                : undefined}
        role="presentation"
        in:fade|global={{ duration: 400 }}
      >
        {#if session.finalStep === 'wagers'}
          {#if finalLabelShown}<div class="final-label">{finalLabel}</div>{/if}
          <div class="final-cat"><SlideView slide={finalCategorySlide} /></div>
          <div class="final-sub">Make your wagers…</div>
          <!-- The scores stay up while players decide what to wager (a ✔ once a wager is in). -->
          {#if bar !== 'hidden'}<div class="score-area"
              ><ScoreBar
                {game}
                {session}
                phones={live.phones}
                passed={live.passed}
                host={!!onact}
                lit={null}
                {ticks}
                pops={live.pops}
                top={bar === 'top'}
              /></div
            >{/if}
        {:else if session.finalStep === 'question'}
          {#if finalRound}
            {@const fAt = clueSlideIndex(session, finalRound)}
            {@const fOf = questionSlides(finalRound).length}
            <div class="slide-area" style:scale={fit?.scale} style:transform-origin={fit && `50% ${fit.originY}px`} data-slide={fAt + 1} use:inkOf>
              <SlideView slide={shownQuestionSlide(session, finalRound)} {role} reveals={session.reveals} {onuncover} />{@render placedHandles(
                shownQuestionSlide(session, finalRound),
              )}
            </div>
            <!-- Several question slides: where it is (● ○), as on a clue. -->
            {#if fOf > 1}{@render slidePips(fAt, fOf)}{/if}
          {/if}
        {:else if session.finalStep === 'answer'}
          {#if finalRound}<div class="slide-area" style:scale={fit?.scale} style:transform-origin={fit && `50% ${fit.originY}px`} use:inkOf
              ><SlideView slide={finalRound.answerSlide} {role} reveals={session.reveals} {onuncover} />{@render placedHandles(finalRound.answerSlide)}</div
            >{/if}
        {:else if session.finalStep === 'reveal'}
          <div class="reveal" class:clickable={!!onact && !!spotlight} onclick={() => spotlight && act('spotlight')} role="presentation">
            <div class="final-label small">{finalLabel}</div>
            {#if spotlight && session.final}
              {@const f = session.final}
              {@const res = f.results[spotlight.id]}
              <!-- (Viewers get only answers already shown; one window reads the host's session, so it's checked here too.) -->
              {@const shown = f.answerShown?.[spotlight.id] ? f.answers?.[spotlight.id] : undefined}
              <!-- (A multiple choice's pick, or words that name one: its letter and its words.) -->
              {@const usable = finalRound && !finalRound.phoneAnswersOff ? usableChoices(finalRound.choices) : []}
              {@const pickAt = shown && usable.length ? usable.findIndex((c) => c.id === pickOf(shown, usable)) : -1}
              {#key spotlight.id}
                <div class="spot" class:typed={!!f.answers} in:fly|global={{ y: 80, duration: 400 }} style:--c={spotlight.color}>
                  {#if f.answers}
                    <div class="spot-name" style:background={spotlight.color} style:color={textOn(spotlight.color)}>{spotlight.name}</div>
                  {:else}
                    <!-- One width all through the Final, the longest name's (the card's frame doesn't jump from one player to
                       the next): every player's name laid in the same place, unseen, under the one shown. -->
                    <div class="spot-head">
                      {#each f.players as id (id)}<div class="spot-size" data-n={byId[id]?.name ?? ''} aria-hidden="true"></div>{/each}
                      <div class="spot-name" style:background={spotlight.color} style:color={textOn(spotlight.color)}>{spotlight.name}</div>
                    </div>
                  {/if}
                  {#if f.answers}
                    <!-- What they typed on their phone, once the host puts it up (its room kept: the card doesn't jump). Typed over
                       a few lines: three at most (more go on the third, " / " between), each line its own; one paragraph if they don't fit. -->
                    {@const typedLines = shown ? foldLines(shown.text, flatAnswer === shown.text ? 1 : 3) : ''}
                    <div
                      class="spot-answer"
                      dir="auto"
                      data-spot-answer
                      use:autofit={{
                        size: 72,
                        min: 28,
                        enabled: true,
                        text: pickAt >= 0 ? `${pickAt} ${usable[pickAt].text}` : typedLines,
                        onfit: (r) => {
                          if (r.overflow && shown && pickAt < 0 && typedLines.includes('\n')) flatAnswer = shown.text;
                        },
                      }}
                    >
                      {#if shown && pickAt >= 0}
                        <span><span class="pick-letter" style:background={chipBg} style:color={chipInk}>{letter(pickAt)}</span> {usable[pickAt].text}</span>
                      {:else if shown}<span class="lines">“{typedLines}”</span>{:else}<span class="hold" aria-hidden="true">&nbsp;</span>{/if}
                    </div>
                  {/if}
                  <div class="spot-wager">
                    <!-- (No wager in yet: it stays ??? until the host types it, never $0.) -->
                    {#if f.shown[spotlight.id] && typeof f.wagers[spotlight.id] === 'number'}
                      Wagered <b>{formatPoints(f.wagers[spotlight.id], sym)}</b>
                    {:else}
                      Wager: ???
                    {/if}
                  </div>
                  {#if res}
                    <!-- (Misses cost nothing: a wrong one took nothing, and says so on the same line.) -->
                    <div class="spot-result {res}" in:scale={{ start: 2, duration: 350 }} data-spot-result
                      >{res === 'right' ? '✔ CORRECT' : finalCostNothing(session, spotlight.id) ? `✘ WRONG · ${formatPoints(0, sym)}` : '✘ WRONG'}</div
                    >
                  {:else}
                    <!-- Its room kept: the card doesn't jump when the result comes in. -->
                    <div class="spot-hold" aria-hidden="true">✔ CORRECT</div>
                  {/if}
                  <div class="spot-score" bind:this={spotScoreEl}
                    >{formatPoints(spotTicker.at(`p:${spotlight.id}`, score(session, spotlight.id), spotFor !== spotlight.id), sym)}</div
                  >
                </div>
              {/key}
            {/if}
          </div>
          {#if bar !== 'hidden'}
            <div class="score-area">
              <ScoreBar
                {game}
                {session}
                phones={live.phones}
                passed={live.passed}
                onpicker={onspotlight}
                hint="Click to spotlight this player (right-click: judge them)"
                host={!!onact}
                lit={session.final?.current ?? null}
                pops={live.pops}
                top={bar === 'top'}
              />
            </div>
          {/if}
        {/if}
      </div>
    {/key}
  {:else if session.phase === 'rpg'}
    <RpgStage {game} {session} {role} {selected} {selectedObjects} {onobject} {onavatar} {onobjectmove} {onpickup} {ongroupmove} {onband} music={live.music} />
  {:else if session.phase === 'boardgame'}
    <BoardGameStage {game} {session} {role} {selected} {ontoken} {onspace} {onspacecard} {onzonecard} />
  {:else if session.phase === 'slides' && slidesRound(session, game)}
    {@const sr = slidesRound(session, game)!}
    {@const srAt = clueSlideIndex(session, sr)}
    {@const srOf = questionSlides(sr).length}
    {#key `${sr.id}-${srAt}`}
      <div class="full" class:clickable={!!onact} onclick={() => act('reveal')} role="presentation" data-slide={srAt + 1} in:fade|global={{ duration: 300 }}>
        <div class="slide-area" style:scale={fit?.scale} use:inkOf
          ><SlideView slide={shownQuestionSlide(session, sr)} {role} reveals={session.reveals} {onuncover} />{@render placedHandles(
            shownQuestionSlide(session, sr),
          )}</div
        >
      </div>
    {/key}
    {#if srOf > 1}{@render slidePips(srAt, srOf)}{/if}
  {:else if session.phase === 'tiebreaker' && game.tiebreaker}
    {@const tb = game.tiebreaker}
    {@const tbAt = clueSlideIndex(session, tb)}
    {@const tbOf = questionSlides(tb).length}
    {#key `${session.tiebreakerRevealed}-${tbAt}`}
      <!-- (Its answer up, a click goes back to the results, through the check: “Nobody has won the tiebreaker…”.) -->
      <div
        class="full"
        class:clickable={!!onact}
        onclick={() => act(session.tiebreakerRevealed ? 'back' : 'reveal')}
        role="presentation"
        data-slide={session.tiebreakerRevealed ? 'answer' : tbAt + 1}
        in:fade|global={{ duration: 300 }}
      >
        <div class="slide-area" style:scale={fit?.scale} style:transform-origin={fit && `50% ${fit.originY}px`} use:inkOf
          ><SlideView
            slide={session.tiebreakerRevealed ? tb.answerSlide : shownQuestionSlide(session, tb)}
            {role}
            reveals={session.reveals}
            {onuncover}
          />{@render placedHandles(session.tiebreakerRevealed ? tb.answerSlide : shownQuestionSlide(session, tb))}</div
        >
        <!-- Over the top of the slide: under a pill's or the question's band when one is up, as the slide shrinks under it. -->
        <div class="final-label small" style:top="{24 + top}px">TIEBREAKER</div>
      </div>
    {/key}
    <!-- Several question slides: where it is (● ● ○), as on a clue. -->
    {#if tbOf > 1 && !session.tiebreakerRevealed}{@render slidePips(tbAt, tbOf)}{/if}
  {:else if session.phase === 'end'}
    {@const ranked = places(session)}
    <!-- Everything's at full size while it fits (6 places); with more, it shrinks just enough for the last one to show. -->
    {@const k = Math.min(1, 1040 / (300 + 120 * ranked.length))}
    {@const heading = tieOpen
      ? `Tie for first: ${nameList(winners.map((w) => w.name))}!`
      : winners.length > 1
        ? `It's a tie: ${nameList(winners.map((w) => w.name))}!`
        : winners.length
          ? `${winners[0].name} wins!`
          : 'Game over'}
    <div class="full end" in:fade={{ duration: 500 }} style:--k={k}>
      {#if !tieOpen}<Confetti colors={[...winners.map((w) => w.color), game.theme?.value ?? '#ffcc00', '#ffffff']} keepOut={{ left: 410, right: 1510 }} />{/if}
      <!-- Long names (a tie of two) shrink the heading instead of pushing the last places off the bottom. -->
      <h1 use:autofit={{ size: Math.round(110 * k), min: Math.round(44 * k), enabled: true, text: heading }}><span dir="auto">{heading}</span></h1>
      <ol>
        {#each ranked as { player, score: s, place }, i (player.id)}
          <li style:--c={player.color} in:fly|global={{ y: 60, delay: 300 + (ranked.length - i) * 250, duration: 500 }}>
            <span class="rank">{place}</span>
            <span class="nm" style:background={player.color} style:color={textOn(player.color)}>{player.name}</span>
            <span class="sc">{formatPoints(s, sym)}</span>
          </li>
        {/each}
      </ol>
    </div>
  {/if}

  {#if stageItems.length}
    <!-- Pictures and text boxes the host put on the stage for this moment, over it (under the countdown and the tools). -->
    <StageItems items={stageItems} reveals={session.reveals} {role} host={!!onact} onstart={onitemstart} {onuncover} onedit={onitemedit} />
  {/if}

  {#if strip}
    {@render choicesView(strip, picks)}
  {:else if wall && wallBox}
    {@render wallView(wall, wallBox, info?.clue.id ?? '')}
  {/if}

  {#if recap}
    <!-- The question above the answer (its words, cut short to fit two lines' room), clear of the countdown's corner. -->
    <QuestionBand text={recap} top={band + 20} right={live.timer && !band ? TIMER_ROOM : 24} fit={live.timer ? '1' : '0'} />
  {/if}

  {#if live.timer && (session.phase === 'clue' || session.phase === 'final' || session.phase === 'tiebreaker' || session.phase === 'slides' || session.phase === 'board' || session.phase === 'rpg' || session.phase === 'boardgame' || session.phase === 'end')}
    <TimerDisplay timer={live.timer} middle={timerBar ? timerBar.top + timerBar.height / 2 : undefined} />
  {/if}

  {#if answering}
    <AnsweringPlate player={answering} by={live.buzz?.by} />
  {:else if passedNow?.all}
    <!-- Every player still able to buzz passed (on their phones): nobody will take it. -->
    <div class="everyone passedline" data-passed-line="all" in:fly={{ y: -60, duration: 250 }}>⏭ Everyone passed</div>
  {:else if reopened}
    <!-- The buzzers open again after a miss: who may still buzz, and who missed it (struck through, in words too); one who
         passed on their phone, dimmed. -->
    <div class="everyone reopened" data-buzzers-open in:fly={{ y: -60, duration: 250 }}>
      <span>🔔 Buzzers open</span>
      {#each reopened as { p, out, passed } (p.id)}
        {#if out}<s class="who out" style:background={p.color} style:color={textOn(p.color)} title="{p.name} missed it">{p.name}</s>{:else if passed}<span
            class="who passed"
            style:background={p.color}
            style:color={textOn(p.color)}
            title="{p.name} passed">⏭ {p.name}</span
          >{:else}<span class="who" style:background={p.color} style:color={textOn(p.color)}>{p.name}</span>{/if}
      {/each}
    </div>
  {:else if passedNow}
    <!-- Who passed on their phones while the clue is open: their chips (more than 8: the count alone). -->
    <div class="everyone reopened passedline" data-passed-line in:fly={{ y: -60, duration: 250 }}>
      {#if passedNow.ids.length <= 8}
        <span>⏭ Passed</span>
        {#each passedChips as p (p.id)}<span class="who" style:background={p.color} style:color={textOn(p.color)}>{p.name}</span>{/each}
      {:else}
        <span>⏭ Passed {passedNow.ids.length} of {passedNow.of}</span>
      {/if}
    </div>
  {:else if baseRound}
    <!-- A ✍ clue (everyone answers) or the ✍ tiebreaker (its tied players, by name): who answers on their phone; a dot per
         player asked fills in once theirs is in (never the words). -->
    {@const who = roundWho(baseRound)}
    {@const ins = live.answers?.in ?? []}
    <div class="everyone" data-everyone in:fly={{ y: -60, duration: 250 }}>
      <span>{roundWords(baseRound)}</span>
      {@render answerDots(who, ins, `${ins.length} of ${who.length} answers in`)}
    </div>
  {:else if live.answers && finalAnswering.length}
    <!-- The Final's question: its players type their answer on their phone (not "everyone": some may sit it out). -->
    <div class="everyone" data-everyone in:fly={{ y: -60, duration: 250 }}>
      <span>✍ Answers on phones</span>
      {@render answerDots(finalAnswering, live.answers.in, `${live.answers.in.length} of ${finalAnswering.length} answers in`)}
    </div>
  {/if}

  <!-- 🎭 Who was who: only once the host shows it (names and parts; nothing of the deal reaches this before that). On the
     host's stage a click takes it off. -->
  {#if whoWasWho}
    <DealReveal name={whoWasWho.name} lines={whoWasWho.lines} onclick={onact ? () => act('whowaswho') : undefined} />
  {/if}

  <!-- (While the host edits the board, the dice stay up on their stage but let clicks through to the board: a click picks
     a space there, it doesn't move anyone.) -->
  <!-- A question pop-up (Session.asked): a layer of its own over whatever is on air, drawn as a clue's slide is (moved
       down under the countdown's or a pill's band, its slide pips); a tool opened over it goes over it. -->
  {#if asked && !live.overlay}
    {@const of = askedSlides(asked).length}
    {@const at = Math.min(asked.slide ?? 0, of - 1)}
    <div class="asked" data-asked>
      {#key `${asked.id}-${!!asked.revealed}-${at}`}
        <div
          class="full"
          class:clickable={!!onact}
          onclick={onact ? () => act('overlay') : undefined}
          role="presentation"
          data-slide={asked.revealed ? 'answer' : at + 1}
          in:fade|global={{ duration: 300 }}
        >
          <div class="slide-area" style:scale={askFit?.scale} style:transform-origin={askFit && `50% ${askFit.originY}px`} use:inkOf
            ><SlideView slide={asked.revealed ? asked.q.answerSlide : askedSlide(asked)} {role} reveals={session.reveals} {onuncover} /></div
          >
        </div>
      {/key}
      {#if askStrip}{@render choicesView(askStrip, askPicks)}{:else if askWall && askWallBox}{@render wallView(askWall, askWallBox, askQ?.tag ?? '')}{/if}
      {#if askRecap}
        <!-- Its question above its answer (📺 On stream's tick), in its own layer. -->
        <QuestionBand text={askRecap} top={band + 20} right={live.timer && !band ? TIMER_ROOM : 24} fit={live.timer ? '1' : '0'} />
      {/if}
      {#if of > 1 && !asked.revealed}{@render slidePips(at, of, askFoot)}{/if}
      <!-- (A board game: whose turn it is, in its band, over the board it covers. A ✍ pop-up: who answers on their phone
           and a dot per player asked, filled in once theirs is in; in a board game beside the turn, in one pill.) -->
      {#if askedTurnPlayer || askRound}
        {@const who = askRound ? roundWho(askRound) : []}
        {@const ins = live.answers?.in ?? []}
        {@const said = askRound ? `${roundWords(askRound).slice(2)}, ${ins.length} of ${who.length} answers in` : ''}
        <div
          class="everyone"
          role="group"
          aria-label={[askedTurnPlayer ? `${askedTurnPlayer.name}’s turn` : '', said].filter(Boolean).join(': ')}
          data-asked-turn={askedTurnPlayer ? '' : undefined}
          data-everyone={askRound ? '' : undefined}
          in:fly={{ y: -60, duration: 250 }}
        >
          {#if askedTurnPlayer}<span>🎲</span><span class="who" dir="auto" style:background={askedTurnPlayer.color} style:color={textOn(askedTurnPlayer.color)}
              >{askedTurnPlayer.name}</span
            ><span>’s turn</span>{/if}
          {#if askRound}
            {#if askedTurnPlayer}<span>✍</span>{:else}<span>{roundWords(askRound)}</span>{/if}
            {@render answerDots(who, ins, `${ins.length} of ${who.length} answers in`)}
          {/if}
        </div>
      {/if}
    </div>
  {/if}
  {#if live.overlay}
    {@const editing = !!onact && boardEdit.on && session.phase === 'boardgame'}
    {@const bgRound = boardNow(game, session).round}
    <!-- (A board game's own move dice sit small in the board's corner, HOST-UX-SPEC 3.3: the board stays in sight.) -->
    <ToolOverlay
      corner={!!bgRound && live.overlay.kind === 'dice' && isMover(bgRound, live.overlay)}
      o={live.overlay}
      {game}
      {session}
      {role}
      passthrough={editing}
      onclick={onact && !editing ? () => act('overlay') : undefined}
      {onshopbuy}
      band={shopBuyer !== undefined ? layout.score : null}
    />
  {/if}

  <!--
  On the board a player's pop sits on their plate's name, above its score (a group's in the middle of the bar), inside
  the score bar's band whether it's at the top or the foot: never over a row of tiles. Elsewhere they sit near the foot
  of the stage.
-->
  <div
    class="pops"
    style:top={popsOnBar ? `${popsOnBar.top + POP_BAR_INSET}px` : undefined}
    style:bottom={popsOnBar ? undefined : `${(shownFoot || 40) + (captionUp ? 90 : 0)}px`}
    class:on-bar={!!popsOnBar}
  >
    {#each stagePops as p (p.id)}
      {@const at = popsOnBar ? popX(p.playerId) : null}
      {@const more = changesHere && p.playerId ? popWords(p, plateDiffs.recent) : []}
      <div
        class="pop"
        class:anchored={at !== null}
        style:left={at !== null ? `${at}px` : undefined}
        use:popFit={{ at, cap: popCap }}
        class:right={p.verdict === 'right'}
        class:wrong={p.verdict === 'wrong'}
        style:background={p.verdict ? undefined : p.color}
        style:color={p.verdict ? undefined : textOn(p.color)}
        in:fly={{ y: barTop ? -60 : 60, duration: 250 }}
        out:popOut
      >
        <!-- An answer judged: ✔ / ✘ first, on the Final's CORRECT / WRONG green or red, the name in its own colour inside
             (a player's colour alone says nothing: Bob's green −$200 read as a win). -->
        {#if p.verdict}<span class="mark">{p.verdict === 'right' ? '✔' : '✘'}</span>{' '}{/if}{#if p.who}<span
            class="who"
            style:background={p.verdict ? p.color : undefined}
            style:color={p.verdict ? textOn(p.color) : undefined}>{p.who}</span
          >
          <span class="amt"
            >{p.amount}{#if more.length}<span data-plate-blip>{`${p.amount ? ' · ' : ''}${more.join(' · ')}`}</span>{/if}</span
          >{:else}<span class="who">{p.text}</span>{/if}
      </div>
    {/each}
    {#each footBlips as c (c.key)}
      {@const pl = session.players.find((x) => x.id === c.playerId)!}
      <div class="pop" data-plate-blip style:background={pl.color} style:color={textOn(pl.color)} in:fly={{ y: 60, duration: 250 }} out:popOut>
        <span class="who">{pl.name}</span> <span class="amt">{c.parts.join(' · ')}</span>
      </div>
    {/each}
  </div>

  {#if codeShown && live.room}
    <div
      class="join-badge"
      class:on-bar={codeSpot === 'bar'}
      use:joinWidth={{ onBar: codeSpot === 'bar', at: cornerAt }}
      class:small={spot?.small}
      data-corner={spot?.corner}
      data-kept-w={codeSpot === 'corner' ? keptW : undefined}
      style:top={codeSpot === 'bar' && layout.score ? `${layout.score.top + layout.score.height / 2}px` : spot?.corner.startsWith('t') ? '24px' : undefined}
      style:bottom={spot?.corner.startsWith('t') ? 'auto' : undefined}
      style:left={spot?.corner.endsWith('l') ? '24px' : undefined}
      style:right={codeSpot === 'bar' && timerBar ? `${24 + TIMER_ROOM}px` : spot?.corner.endsWith('l') ? 'auto' : undefined}
    >
      <!-- Nobody new can join (seats locked, or all taken): it doesn't invite everyone watching, it's the players' code. -->
      {#if spot?.small}<span class="jb-code">📱 {live.room.code}</span>
      {:else}<span class="jb-how">{live.room.closed ? '📱 Players’ buzzers' : '📱 Join on your phone'}</span>
        <span class="jb-code">{live.room.code}</span>{/if}
      <!-- In the corner there's room for where to go, too. -->
      {#if codeSpot === 'corner' && !spot?.small && !live.room.closed}<span class="jb-link"
          >{live.room.link.replace(/^https?:\/\//, '').replace(/\/[^/]*$/, '')}</span
        >{/if}
    </div>
  {/if}

  <!-- Buzzers opened by the host (⚖ Rules › Countdown: "When I press U", or a tile with no answer step, always opened with
     U): viewers see it, a light around the stage and a moment's "🔔 Buzz now!". -->
  {#if buzzNow}
    <div class="buzz-now" data-buzz-now aria-hidden="true">
      <!-- (Not after a miss: "🔔 Buzzers open" says it there, with who may still buzz.) -->
      {#if !reopened && !passedNow}{#key live.buzz?.armId}<div class="bn-pill" in:scale={{ start: 0.6, duration: 250 }}>🔔 Buzz now!</div>{/key}{/if}
    </div>
  {/if}

  <!-- Panic button: viewers see only the cover card (the host's copy shows it faded, to keep working underneath). -->
  {#if live.cover}
    <div class="cover" class:host={role === 'mirror'}>
      <div class="cover-in">
        {#if bannerUrl}<img class="card-img" src={bannerUrl} alt="" draggable="false" onerror={imgFallback} />{/if}
        <div class="cover-card"
          ><span class="pause" aria-hidden="true"></span><span class="cover-text" use:autofit={{ size: 120, min: 56, enabled: true, text: coverText }}
            >{coverText}</span
          ></div
        >
        {#if live.room && (codeOnCover(live) || !stream?.hideJoinCode)}
          <!-- (The join screen's card, a QR code, the code big, the link, for viewers to type or scan from the stream:
               under every cover while the join code isn't hidden. 📺 Show the new code (the room started again, the
               players' phones ask for its code) and 📺 Show the join code (a latecomer joins) put it up even when it
               is: data-cover-code, the card the host asked for. Seats locked: the players' own phones, said so.) -->
          <div class="join cover-join" data-cover-join data-cover-code={codeOnCover(live) ?? undefined}>
            <QrCode text={live.room.link} size={200} label="QR code to join on your phone" />
            <div class="join-text">
              <div class="join-how"
                >{codeOnCover(live) === 'new'
                  ? '📱 New buzzer code'
                  : live.room.closed && !codeOnCover(live)
                    ? '📱 Players’ buzzers'
                    : '📱 Join on your phone'}</div
              >
              <div class="join-code"><b>{live.room.code}</b></div>
              <div class="join-link">{live.room.link.replace(/^https?:\/\//, '')}</div>
            </div>
          </div>
        {/if}
      </div>
    </div>
  {/if}

  <!-- Game sound cues: played (and reported if the browser blocks it) where the sound belongs, never in the host's mirror.
       A long one has a row in the host panel's Playing now (cueRow). -->
  {#if role !== 'mirror'}
    {#each cues as c (c.nonce)}
      {@const url = failed.includes(c.nonce) ? soundUrl(c.fallback) : (soundUrl(c.media) ?? soundUrl(c.fallback))}
      {#if url}
        <audio
          use:loudness={c.volume ?? 1}
          use:autoPlay={url}
          use:holdWhile={!!live.cover}
          use:cueRow={{ cue: c, role, file: ownFile(c, failed.includes(c.nonce)), done: cueDone }}
          onended={() => cueDone(c.nonce)}
          onerror={() => c.fallback && !failed.includes(c.nonce) && (failed = [...failed, c.nonce])}
        ></audio>
      {/if}
    {/each}
  {/if}
  <!-- The dice, wheel and board-move sounds, timed with the animations. -->
  {#if role !== 'mirror'}<CuePlayer {game} {session} {live} />{/if}
</div>

<style>
  .theme {
    display: contents;
    /* The theme's tile color, lighter and darker: the glow behind title cards, reveals and the end screen. */
    --tile-light: color-mix(in srgb, var(--tile) 88%, white);
    --tile-dark: color-mix(in srgb, var(--tile) 35%, black);
  }
  .cover {
    position: absolute;
    inset: 0;
    z-index: 100;
    display: grid;
    place-items: center;
    background: radial-gradient(circle, var(--tile-light), #000);
  }
  .cover-join {
    font-family: var(--board-font);
    font-size: 44px;
    font-weight: 700;
    color: #fff;
    text-shadow: 3px 3px 0 #000;
  }
  .cover-join b {
    letter-spacing: 0.12em;
  }
  /* (The new code's card on the cover: the join screen's, a little smaller under "Be right back".) */
  .join.cover-join {
    margin-top: 24px;
    text-shadow: none;
  }
  .join.cover-join .join-code {
    font-size: 104px;
  }
  /* (Under a banner the column is tall: with a long cover text on three lines it must still fit the stage, so the card
     and the gaps are smaller.) */
  .cover-in:has(.card-img):has(.join) {
    gap: 28px;
  }
  .cover-in:has(.card-img) .join.cover-join {
    margin-top: 0;
    padding: 10px 30px;
  }
  .cover-in:has(.card-img) .join.cover-join :global(.qr) {
    width: 164px;
    height: 164px;
  }
  .cover-in:has(.card-img) .join.cover-join .join-how {
    font-size: 36px;
  }
  .cover-in:has(.card-img) .join.cover-join .join-code {
    font-size: 80px;
  }
  .cover-in:has(.card-img) .join.cover-join .join-link {
    font-size: 30px;
  }
  /* The join code, small, in a corner (or at the end of the score bar on the board). */
  .join-badge {
    position: absolute;
    right: 24px;
    bottom: 24px;
    z-index: 4;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 8px 18px;
    border-radius: 14px;
    background: rgba(0, 0, 0, 0.72);
    color: #fff;
    /* The board's fonts, as the clue caption across from it and the Starting soon card's code. */
    font-family: var(--board-font);
    line-height: 1.1;
    pointer-events: none;
  }
  .join-badge.on-bar {
    bottom: auto;
    transform: translateY(-50%);
  }
  .jb-how {
    font-size: 32px;
    font-weight: 700;
  }
  .jb-code {
    font-family: var(--value-font);
    font-size: 48px;
    letter-spacing: 0.12em;
    /* (White where the value color is too close to the dark box: Pastel's purple, theme.ts.) */
    color: var(--value-on-dark, var(--value));
  }
  .jb-link {
    font-size: 22px;
    opacity: 0.85;
  }
  /* Buzzers open: a light around the stage, and "🔔 Buzz now!" for a moment (it fades, the light stays). */
  .buzz-now {
    position: absolute;
    inset: 0;
    z-index: 5;
    pointer-events: none;
  }
  /* The glow pulses on its own layer: the pill over it stays solid. */
  .buzz-now::before {
    content: '';
    position: absolute;
    inset: 0;
    box-shadow:
      inset 0 0 0 10px var(--value, #ffcc00),
      inset 0 0 60px 20px color-mix(in srgb, var(--value, #ffcc00) 55%, transparent);
    animation: bn-glow 1.4s ease-in-out infinite alternate;
  }
  .bn-pill {
    position: absolute;
    top: 30px;
    left: 50%;
    translate: -50% 0;
    padding: 10px 36px;
    border-radius: 999px;
    background: var(--value, #ffcc00);
    color: #000;
    font:
      64px 'Anton',
      'Oswald',
      sans-serif;
    box-shadow: 0 8px 30px rgba(0, 0, 0, 0.6);
    animation: bn-out 0.5s ease-in 2s forwards;
  }
  @keyframes bn-glow {
    from {
      opacity: 0.55;
    }
    to {
      opacity: 1;
    }
  }
  @keyframes bn-out {
    to {
      opacity: 0;
    }
  }
  /* What viewers see follows "Reduce motion on stream", not the computer showing it (app.css). */
  :global(html.reduce-stream) .buzz-now::before {
    animation: none;
  }
  .cover.host {
    opacity: 0.35;
    pointer-events: none;
  }
  .cover-in {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 50px;
  }
  .cover-card {
    display: flex;
    align-items: center;
    gap: 50px;
    padding: 0 60px;
    font:
      120px 'Anton',
      'Oswald',
      sans-serif;
    color: var(--value);
    text-align: center;
    text-shadow: 6px 6px 0 #000;
  }
  /* A long text: in even lines beside the ❚❚, clear of the stage's sides, three at most (a longer one shrinks to fit):
     the tallest banner over it and the phones' join line under it stay on the stage. */
  .cover-text {
    max-width: 1500px;
    max-height: 560px;
    /* (Its shadow kept whole beyond the box.) */
    overflow: clip;
    overflow-clip-margin: 12px;
    text-wrap: balance;
  }
  /* Two bars, drawn: the ⏸ character is thin or missing in many fonts. */
  .pause {
    flex: none;
    width: 90px;
    height: 110px;
    background: linear-gradient(to right, currentColor 0 34%, transparent 34% 66%, currentColor 66%);
    filter: drop-shadow(6px 6px 0 #000);
  }
  .card-img {
    max-width: 1400px;
    max-height: 300px;
    object-fit: contain;
  }
  /* Board screen, back to front: background, images behind the tiles, banner + board, score bar, images on top. */
  .board-screen {
    position: absolute;
    inset: 0;
  }
  .board-bg {
    position: absolute;
    left: 0;
    width: 1920px;
    z-index: 0;
    background:
      var(--board-image, none) center / cover no-repeat,
      var(--board-bg, var(--board-gap));
  }
  /* (The board's color, not its picture: the quiet fade between a clue's slides dips to it too.) */
  .board-under {
    position: absolute;
    inset: 0;
    background: var(--board-bg, var(--board-gap));
  }
  .layer {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .layer.behind {
    z-index: 1;
  }
  .layer.above {
    z-index: 4;
  }
  /* (The handles of the board's pictures the host unlocked: over the tiles, so they can be dragged.) */
  .layer.placed {
    z-index: 20;
  }
  .banner {
    position: absolute;
    left: 0;
    width: 1920px;
    z-index: 2;
    padding: 10px 10px 0;
    box-sizing: border-box;
  }
  .banner img {
    display: block;
    width: 100%;
    height: 100%;
  }
  .board-area {
    position: absolute;
    left: 0;
    width: 1920px;
    z-index: 2;
  }
  .board-screen .score-area {
    z-index: 3;
  }
  .score-area {
    position: absolute;
    left: 0;
    top: 850px;
    width: 1920px;
    height: 230px;
  }
  .full {
    position: absolute;
    inset: 0;
    background: var(--tile);
  }
  /* A question pop-up's layer: over the round's stage, under the countdown and the stream's own corners (as the tools'). */
  .asked {
    position: absolute;
    inset: 0;
    z-index: 40;
  }
  /* A slide, moved down under a top band when there's something over its top (see band). */
  .slide-area {
    position: absolute;
    inset: 0;
    /* Its own layer: however high a slide item is stacked, it stays under the stream's join code, Buzz now! frame,
       caption, pops, tools and cover (as it does while shifted down). */
    isolation: isolate;
    transform-origin: 50% 100%;
    transition:
      scale 0.3s ease,
      transform-origin 0.3s ease;
  }
  /* A question's multiple choices along the foot of the stage (the slide is drawn smaller over them: slideFit). */
  .choices {
    position: absolute;
    left: 24px;
    right: 24px;
    bottom: 24px;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-content: flex-end;
    gap: 16px;
    z-index: 15;
    pointer-events: none;
  }
  .choice {
    box-sizing: border-box;
    width: calc((100% - (var(--cols) - 1) * 16px) / var(--cols));
    height: 120px;
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 8px 20px;
    border-radius: 18px;
    background: rgba(0, 0, 0, 0.75);
    border: 5px solid var(--value, #ffcc00);
    color: #fff;
    font-family: var(--board-font);
    font-weight: 800;
    transition:
      opacity 0.3s,
      background 0.3s;
  }
  .choice .letter {
    flex: none;
    width: 84px;
    height: 84px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 56px;
    font-weight: 900;
  }
  .choice .words {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: grid;
    align-items: center;
    font-size: 56px;
    line-height: 1.1;
    overflow: hidden;
  }
  .choice.right {
    background: var(--right, #1f9d55);
    border-color: #fff;
  }
  .choice.dim {
    opacity: 0.4;
  }
  /* 📺 Show their answers' boxes: the words (and "×2") big, the names small under them, ✔ / ✘ in front once judged. */
  .wall .choice.wrong {
    background: #c53030;
    border-color: #fff;
  }
  .wall .choice.more {
    justify-content: center;
    font-size: 48px;
  }
  .wall .mark {
    flex: none;
    font-size: 56px;
    font-weight: 900;
  }
  .wall .said,
  .choice .said {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .wall .words,
  .choice .said .words {
    flex: 1;
    height: auto;
  }
  .wall .times,
  .choice .times {
    opacity: 0.85;
  }
  .wall .names,
  .choice .names {
    font-size: 26px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .clickable {
    cursor: pointer;
  }
  .title-card {
    display: grid;
    place-items: center;
    background: radial-gradient(circle at 50% 45%, var(--tile-light), var(--tile) 50%, var(--tile-dark));
  }
  .round-name {
    font-family: var(--value-font);
    font-size: 200px;
    font-weight: 900;
    color: var(--value);
    text-align: center;
    text-shadow: 10px 10px 0 #000;
    -webkit-text-stroke: 4px #000;
    paint-order: stroke fill;
    padding: 0 60px;
    line-height: 1;
  }
  .soon {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 50px;
  }
  .soon .round-name {
    font-size: 150px;
    max-width: 1800px;
    max-height: 330px;
    overflow: hidden;
    box-sizing: border-box;
  }
  .soon.has-room .round-name {
    max-height: 230px;
  }
  /* Lines tall enough for the font's glyphs: at line-height 1 they stood out of the line, which read as overflowing at
     every size (the title always shrank to its smallest). */
  .soon .round-name {
    line-height: 1.5;
  }
  /* Everything else keeps its size; the banner gives way if it still doesn't fit the stage's height. */
  .soon {
    max-height: 1060px;
  }
  .soon > * {
    flex-shrink: 0;
  }
  .soon > .card-img {
    flex-shrink: 1;
    min-height: 0;
  }
  .soon.has-room {
    gap: 28px;
  }
  .soon.has-room .round-name {
    font-size: 110px;
  }
  .join {
    display: flex;
    align-items: center;
    gap: 40px;
    padding: 24px 36px;
    border-radius: 24px;
    background: rgba(0, 0, 0, 0.55);
  }
  .join-text {
    display: flex;
    flex-direction: column;
    gap: 6px;
    color: #fff;
    font-family: var(--board-font);
  }
  .join-how {
    font-size: 44px;
    font-weight: 800;
  }
  .join-code {
    font-family: var(--value-font);
    font-size: 120px;
    letter-spacing: 0.12em;
    line-height: 1;
    color: var(--value-on-dark, var(--value));
  }
  .join-link {
    font-size: 36px;
  }
  .lineup {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 14px 18px;
    max-width: 1700px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .lineup li {
    display: flex;
    flex-direction: column;
    align-items: center;
    max-width: 520px;
    padding: 8px 26px;
    border-radius: 14px;
    border-bottom: 6px solid var(--c);
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    font-family: var(--board-font);
  }
  .lineup-name {
    font-size: 44px;
    font-weight: 800;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .everyone {
    position: absolute;
    top: 24px;
    left: 50%;
    translate: -50% 0;
    display: flex;
    align-items: center;
    gap: 22px;
    padding: 10px 30px;
    font-family: var(--board-font);
    font-size: 46px;
    font-weight: 800;
    color: #fff;
    white-space: nowrap;
    background: rgba(0, 0, 0, 0.75);
    border: 5px solid var(--value, #ffcc00);
    border-radius: 999px;
    z-index: 16;
    pointer-events: none;
  }
  /* After a miss: each player a filled chip, those who missed it dimmed and struck through. */
  .everyone.reopened {
    max-width: 1300px;
    gap: 14px;
    overflow: hidden;
  }
  .everyone .who {
    min-width: 0;
    flex: 0 1 auto;
    overflow: hidden;
    text-overflow: ellipsis;
    padding: 0 16px;
    border-radius: 12px;
    font-size: 38px;
    text-decoration: none;
  }
  .everyone .who.out {
    opacity: 0.45;
    text-decoration: line-through;
    text-decoration-thickness: 5px;
  }
  .everyone .who.passed {
    opacity: 0.45;
  }
  .everyone .dots,
  .partner-badge .dots {
    display: flex;
    gap: 10px;
  }
  .everyone .dot,
  .partner-badge .dot {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 4px solid var(--c);
    transition: background 0.2s;
  }
  .everyone .dot.in,
  .partner-badge .dot.in {
    background: var(--c);
  }
  .lineup-phone {
    display: inline-block;
    font-size: 0.7em;
    animation: phone-in 0.4s ease-out;
  }
  @keyframes phone-in {
    from {
      scale: 0.3;
      opacity: 0;
    }
  }
  .lineup-members {
    font-size: 26px;
    opacity: 0.85;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .lineup.small .lineup-name {
    font-size: 32px;
  }
  /* With the phones' join code too, everything fits the stage's height: a smaller banner and lineup, closer together. */
  .soon.has-room:has(.lineup) {
    gap: 20px;
  }
  .soon.has-room .card-img {
    max-height: 180px;
  }
  .soon.has-room .lineup li {
    padding: 4px 20px;
  }
  .soon.has-room .lineup-name {
    font-size: 32px;
  }
  .soon.has-room .lineup-members {
    font-size: 20px;
  }
  .soon-text,
  .soon-count {
    font-family: var(--board-font);
    font-size: 70px;
    font-weight: 800;
    color: var(--stage-text, #fff);
    text-align: center;
    padding: 0 60px;
    /* (The theme's shadow under its stage text: a light theme's dark words get a light one.) */
    text-shadow: 5px 5px 0 var(--tile-shadow, #000);
  }
  .soon-count {
    font-family: var(--value-font);
    font-size: 110px;
    color: var(--value);
    font-variant-numeric: tabular-nums;
    text-shadow: 5px 5px 0 #000;
  }
  .dd {
    display: grid;
    place-items: center;
    background: radial-gradient(circle, var(--splash-1) 0%, var(--splash-2) 35%, var(--tile) 70%);
  }
  .dd-in {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 40px;
    animation: dd-spin 0.7s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  @keyframes dd-spin {
    from {
      rotate: -540deg;
    }
  }
  .dd-text {
    font-family: var(--value-font);
    font-size: 230px;
    line-height: 0.95;
    font-weight: 900;
    color: var(--dd-text, var(--value));
    text-align: center;
    text-shadow: 12px 12px 0 #000;
    -webkit-text-stroke: 5px #000;
    paint-order: stroke fill;
  }
  .dd-player {
    max-width: 1700px;
    box-sizing: border-box;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--board-font);
    font-size: 70px;
    font-weight: 800;
    padding: 8px 40px;
    border-radius: 20px;
    border: 6px solid #fff;
  }
  /* 🤝 PARTNER UP! (in the Daily Double splash's place), and a blank question's own card. */
  .partner-up {
    display: grid;
    place-items: center;
    background: radial-gradient(circle, var(--splash-1) 0%, var(--splash-2) 35%, var(--tile) 72%);
  }
  .pu-in {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 50px;
  }
  .pu-text {
    font-family: var(--value-font);
    font-size: 210px;
    line-height: 0.95;
    font-weight: 900;
    color: var(--dd-text, var(--value));
    text-align: center;
    text-shadow: 12px 12px 0 #000;
    -webkit-text-stroke: 5px #000;
    paint-order: stroke fill;
  }
  .pu-text.small {
    font-size: 150px;
  }
  .pu-race {
    margin-top: 18px;
    font-size: 44px;
    font-weight: 700;
    text-align: center;
  }
  .pu-pair {
    display: flex;
    align-items: center;
    gap: 90px;
    max-width: 1800px;
    transition: gap 0.5s ease;
  }
  .pu-pair.paired {
    gap: 28px;
  }
  .pu-and {
    font-family: var(--board-font);
    font-size: 80px;
    font-weight: 800;
    color: #fff;
    text-shadow: 5px 5px 0 #000;
    white-space: nowrap;
  }
  .pu-plate {
    max-width: 800px;
    box-sizing: border-box;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--board-font);
    font-size: 70px;
    font-weight: 800;
    padding: 8px 40px;
    border-radius: 20px;
    border: 6px solid #fff;
  }
  .pu-plate.unknown {
    min-width: 200px;
    text-align: center;
    color: #fff;
    background: rgba(0, 0, 0, 0.45);
    border-style: dashed;
  }
  .pu-plate.waiting {
    animation: pu-pulse 1.1s ease-in-out infinite;
  }
  @keyframes pu-pulse {
    50% {
      scale: 1.12;
      opacity: 0.6;
    }
  }
  .partner-card {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 50px;
  }
  .pc-cat {
    font-family: var(--board-font);
    font-size: 60px;
    font-weight: 800;
    /* (The theme's stage text, as a slide's: white on pink read poorly on Pastel.) */
    color: var(--stage-text, #fff);
    text-transform: uppercase;
    text-shadow: 4px 4px 0 var(--tile-shadow, #000);
  }
  /* (Smaller than the Daily Double's: it stays clear of "Ann is answering" in the middle of the top band.) */
  .private-badge {
    border-color: #8a6bd1;
    font-size: 32px;
    max-width: 600px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .partner-badge {
    border-color: rgba(255, 255, 255, 0.85);
    max-width: 1500px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Someone answering on a clue whose guessers buzz in: it stays clear of their plate in the middle of the top band, as
     .private-badge does, at its size (smaller words, so more of them show; the rest give way, …). */
  .partner-badge.beside {
    font-size: 32px;
    max-width: 600px;
  }
  /* With the racers' ✍ dots: the words give way (…), the dots stay whole at the end. */
  .partner-badge.raced {
    display: flex;
    align-items: center;
    gap: 18px;
  }
  .partner-badge.raced .pt-words {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .pt-race {
    flex: none;
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .dd-badge {
    position: absolute;
    top: 24px;
    left: 24px;
    padding: 10px 24px;
    font-family: var(--board-font);
    font-size: 40px;
    font-weight: 800;
    color: #fff;
    background: rgba(0, 0, 0, 0.7);
    border: 5px solid;
    border-radius: 16px;
    z-index: 15;
  }
  /* Their name as a filled chip in their color (colored text on the dark badge is hard to read). */
  .dd-name {
    padding: 0 14px;
    border-radius: 10px;
  }
  /* The Final's category slide. */
  .final-cat {
    position: absolute;
    inset: 0;
  }
  /*
   * The theme's score bar at the top: the Final's screens as with it at the foot, moved down under it (the category
   * slide's foot then goes under the stage's edge, as it went under the bar).
   */
  .final-screen.bar-top > .score-area {
    top: 0;
  }
  /* A wager's ✔ hangs under its plate there (above it, it would be cut off by the stage's top edge). */
  .final-screen.bar-top > .score-area :global(.tick) {
    top: auto;
    bottom: -46px;
  }
  .final-screen.bar-top > .final-cat {
    top: 230px;
    bottom: -230px;
  }
  .final-screen.bar-top > .final-label {
    translate: 0 230px;
  }
  .final-screen.bar-top > .final-sub {
    bottom: 20px;
  }
  .final-screen.bar-top > .reveal {
    top: 230px;
  }
  /* No score bar: the reveals have the whole stage, and "Make your wagers…" sits lower. */
  .final-screen.bar-hidden > .final-sub {
    bottom: 100px;
  }
  .final-screen.bar-hidden > .reveal {
    height: 1080px;
  }
  .final-label {
    position: absolute;
    top: 60px;
    width: 100%;
    text-align: center;
    font-family: var(--value-font);
    font-size: 80px;
    color: var(--value);
    text-shadow: 5px 5px 0 #000;
    z-index: 1;
  }
  .final-label.small {
    top: 24px;
    font-size: 54px;
  }
  .final-sub {
    position: absolute;
    /* Above the score bar. */
    bottom: 250px;
    width: 100%;
    text-align: center;
    font-size: 60px;
    color: var(--stage-text, #fff);
    font-family: var(--board-font);
  }
  .reveal {
    position: absolute;
    left: 0;
    top: 0;
    width: 1920px;
    height: 850px;
    /* Room for the round's label above the spotlight card. */
    padding-top: 110px;
    box-sizing: border-box;
    display: grid;
    place-items: center;
    background: radial-gradient(circle at 50% 40%, var(--tile-light), var(--tile) 55%, var(--tile-dark));
  }
  .spot {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 22px;
    padding: 40px 80px;
    border-radius: 30px;
    border: 8px solid var(--c);
    /* Dark enough for white words on any tile color (Pastel's pink too), compressed. */
    background: rgba(0, 0, 0, 0.78);
    color: #fff;
    font-family: var(--board-font);
    min-width: 900px;
  }
  /*
   * A Final with typed answers: a fixed width (names and answers coming and going don't resize it), the answer's room
   * (three lines at about 55px, what viewers wait for), and the rest smaller to pay for it, so the card keeps its height and
   * still fits above the scores (about 690 of the 740px).
   */
  .spot.typed {
    gap: 8px;
    padding: 24px 80px;
    width: 1500px;
  }
  .spot.typed .spot-name {
    max-width: 100%;
    font-size: 62px;
  }
  .spot.typed .spot-wager {
    font-size: 54px;
  }
  .spot.typed .spot-result,
  .spot.typed .spot-hold {
    font-size: 62px;
  }
  .spot.typed .spot-score {
    font-size: 84px;
  }
  .spot-answer {
    width: 100%;
    height: 185px;
    display: grid;
    place-items: center;
    font-size: 72px;
    font-weight: 800;
    line-height: 1.1;
    text-align: center;
    overflow: hidden;
  }
  .spot-answer .lines {
    white-space: pre-line;
  }
  /* A multiple choice's letter, in a circle before its words (it scales with them). */
  .pick-letter {
    display: inline-grid;
    place-items: center;
    width: 1.15em;
    height: 1.15em;
    margin-right: 0.2em;
    border-radius: 50%;
    font-weight: 900;
    vertical-align: middle;
  }
  .spot-name,
  .spot-size {
    max-width: 1700px;
    box-sizing: border-box;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 90px;
    font-weight: 900;
    padding: 6px 40px;
    border-radius: 18px;
  }
  .spot-head {
    display: grid;
    justify-items: center;
    max-width: 1700px;
  }
  .spot-head > * {
    grid-area: 1 / 1;
  }
  .spot-size {
    visibility: hidden;
  }
  .spot-size::after {
    content: attr(data-n);
  }
  .spot-wager {
    font-size: 64px;
  }
  .spot-wager b {
    color: var(--value-on-dark, var(--value));
  }
  .spot-result,
  .spot-hold {
    font-size: 90px;
    font-weight: 900;
    padding: 4px 30px;
    border-radius: 14px;
    /* (One line, "✘ WRONG · $0" too: the card keeps its height.) */
    white-space: nowrap;
  }
  .spot-hold {
    visibility: hidden;
  }
  .spot-result.right {
    background: var(--right, #1f9d55);
  }
  .spot-result.wrong {
    background: #c53030;
  }
  .spot-score {
    font-family: var(--value-font);
    font-size: 110px;
    font-weight: 900;
    text-shadow: 6px 6px 0 #000;
  }
  .end {
    display: flex;
    flex-direction: column;
    align-items: center;
    /* In the middle of the stage (a game of two leaves no empty bottom half). */
    justify-content: safe center;
    padding: calc(50px * var(--k)) 0;
    box-sizing: border-box;
    color: #fff;
    background: radial-gradient(circle at 50% 30%, var(--tile-light), var(--tile) 45%, var(--tile-dark));
  }
  .end h1 {
    position: relative;
    z-index: 6;
    font-family: var(--value-font);
    font-size: calc(110px * var(--k));
    line-height: 1.15;
    /* One line at full size, or two smaller ones: never more. */
    height: calc(160px * var(--k));
    width: 1840px;
    flex: none;
    display: flex;
    align-items: center;
    overflow: hidden;
    margin: 0 0 calc(40px * var(--k));
    text-align: center;
    color: var(--value);
    text-shadow: 6px 6px 0 #000;
  }
  .end h1 span {
    display: block;
    width: 100%;
  }
  .end ol {
    position: relative;
    z-index: 6;
    list-style: none;
    margin: 0;
    padding: 0;
    width: 1100px;
    display: flex;
    flex-direction: column;
    gap: calc(16px * var(--k));
  }
  .end li {
    display: flex;
    align-items: center;
    gap: 24px;
    font-size: calc(56px * var(--k));
    font-weight: 800;
    font-family: var(--board-font);
    background: rgba(0, 0, 0, 0.72);
    border-left: 14px solid var(--c);
    padding: calc(10px * var(--k)) 24px;
    border-radius: 10px;
  }
  .rank {
    width: 60px;
    color: var(--value-on-dark, var(--value));
  }
  .nm {
    padding: 2px 20px;
    border-radius: 8px;
    /* A long name stays on one line (the rows are measured as one line each), cut with "…". */
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* The score never wraps (a "−" above "$300"): the name gives way first. */
  .sc {
    margin-left: auto;
    flex: none;
    white-space: nowrap;
    font-family: var(--value-font);
  }
  .pops {
    position: absolute;
    left: 0;
    right: 0;
    padding: 0 24px;
    display: flex;
    flex-wrap: wrap-reverse;
    gap: 20px;
    justify-content: center;
    pointer-events: none;
    /* Over the clue's caption, the timer's band and the answering plate's. */
    z-index: 17;
  }
  .pops.on-bar {
    flex-wrap: wrap;
    align-items: flex-start;
  }
  /* Over its player's plate. */
  .pop.anchored {
    position: absolute;
    translate: calc(-50% + var(--nudge, 0px)) 0;
  }
  /* A long name gives way ("…"); the points always show. */
  .who {
    display: inline-block;
    max-width: 1400px;
    overflow: hidden;
    text-overflow: ellipsis;
    vertical-align: bottom;
  }
  .on-bar .pop.anchored {
    top: 0;
  }
  /*
   * Smaller on the score bar: the height of the plate's name strip (58px), laid over it and clear of the score under it
   * (still about as big as the name, to read on a scaled-down stream).
   */
  .on-bar .pop {
    font-size: 42px;
    line-height: 1.1;
    padding: 2px 22px;
    border-width: 4px;
  }
  /* Big enough to count on a scaled-down stream; level with the caption beside it. */
  .pips {
    position: absolute;
    left: 50%;
    bottom: 31px;
    transform: translateX(-50%);
    z-index: 15;
    display: flex;
    gap: 18px;
    padding: 12px 20px;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.55);
    pointer-events: none;
  }
  .pips span {
    width: 32px;
    height: 32px;
    box-sizing: border-box;
    border-radius: 50%;
    border: 4px solid #fff;
    opacity: 0.8;
  }
  .pips span.on {
    background: #fff;
    opacity: 1;
  }
  .pips b {
    color: #fff;
    font-size: 30px;
    line-height: 32px;
    font-weight: 700;
    padding: 0 6px;
    font-variant-numeric: tabular-nums;
  }
  .caption {
    position: absolute;
    left: 24px;
    bottom: 24px;
    z-index: 15;
    padding: 8px 22px;
    border-radius: 14px;
    background: rgba(0, 0, 0, 0.7);
    color: #fff;
    font-family: var(--board-font);
    font-size: 44px;
    font-weight: 800;
    text-transform: uppercase;
    pointer-events: none;
    max-width: 1500px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pop {
    max-width: 100%;
    box-sizing: border-box;
    white-space: nowrap;
    font-family: var(--value-font);
    font-size: 60px;
    font-weight: 800;
    padding: 10px 34px;
    border-radius: 16px;
    border: 5px solid #fff;
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.6);
  }
  /* The verdict, as the Final's CORRECT / WRONG stamp: green or red, white words, the name a chip in its colour. */
  .pop.right,
  .pop.wrong {
    color: #fff;
  }
  .pop.right {
    background: var(--right, #1f9d55);
  }
  .pop.wrong {
    background: #c53030;
  }
  .pop.right .who,
  .pop.wrong .who {
    /* (Its padding inside the width popFit gives it.) */
    box-sizing: border-box;
    padding: 0 0.25em;
    border-radius: 10px;
    box-shadow: inset 0 0 0 3px #fff;
  }
</style>
