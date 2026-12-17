<!--
  🤝 A partner clue's part of the host panel (partner-clues spec §6.10): PARTNER UP! (who picked it, the partner by the
  wheel or by hand, ⇄ Swap), then 📤 Hand out the cards (who gets each card: 📤 Send to their phones, ✓ seen, ↻ Send again,
  📤 Send changes, ↩ Take back, ⇡ Get it ready, or 📋 copying it to them, or 🪟 showing it in the card window open for
  one of them when no phone gets cards), and ✔ Got it / ✘ Missed with what each gives (then, with steal on a miss, who
  steals it: the others buzz in, or the host picks one). Nothing goes to a phone or the buzzer server but by those
  presses, and never more cards than the room takes (↩ Take one back first). In one window this panel is on stream: it
  names a card (its name is the host's, "Card 2" when it has none) and counts what's on it, never says it, nor names a
  card's pictures (a file name is often the answer), uploads included. The cards themselves are in the editor's 🤫 Card tabs, and the two-window host column.
  With the guesser typing their guess on their phone, the guesses are in the one ✍ answers box (AnswersHost), over the
  foot: in one window who is in, still typing or with no phone, the words only while the answer is up.
  The box holds every action of it, once, beside the choices it's an alternative to: its first line says what's next,
  🎡 Spin for a partner comes in front of the players to choose from by hand (↻ Spin again in its place after), and its
  bottom row, always in view, has ✔ Got it / ✘ Missed, then at its right end, while the cards are handed out, 📋 for the
  cards copied by hand and 📤 Send and start or ⏱️ Start the countdown, where nothing takes its place when it goes. The blue
  button is the show's next step only (Show question ▶, Next ▶ with the wheel up, 👁 Reveal answer…: goon.ts); pressed
  with something left here, the check offers it, and the action due now wears the ring.
-->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { keyNote } from '../../lib/touch.svelte';
  import { app, toast } from '../../lib/app.svelte';
  import { textOn } from '../../lib/colors';
  import { overlayDoneAt, toolOverlay } from '../../lib/live';
  import {
    cardSlides,
    clueCardName,
    clueCardWords,
    formatPoints,
    PARTNER_GAMES,
    type CardTo,
    type Clue,
    type ClueCard,
    type Game,
    type Id,
    type PartnerState,
    type Session,
    wholePoints,
  } from '../../lib/model';
  import {
    cardCopyText,
    cardRecipients,
    cardSends,
    cardSummary,
    countItems,
    describer,
    goesToLabel,
    lowerWord,
    markCopied,
    markReady,
    marksText,
    pairOnly,
    partnerCandidates,
    partnerPickStep,
    partnerRoles,
    partnerRules,
    noLoss,
    partnerShares,
    partnerVerdict,
    partWho,
    partWordOf,
    partWords,
    recipientsText,
    resetRecipients,
    sameTeam,
    sendAgain,
    sendCards,
    sendChanges,
    sendState,
    sentSeats,
    sentTo,
    setDescriber,
    setPartner,
    setPartnerPicker,
    setRecipients,
    HIDDEN_WORTH,
    sharesText,
    swapParts,
    toKey,
    toName,
    wasCopied,
    cycleSide,
    partSides,
    manyVerb,
    partNames,
    sideIds,
    sideOf,
    partnerChoiceLabel,
    sideMoveLabel,
    sidesOn,
    sidesText,
    raceVerb,
    partHeading,
    rivalIds,
    rivalPart,
    rivalsOn,
    raceOn,
    guessOn,
    guessersNow,
    guessMates,
    wrongCost,
    buzzVerb,
    signed,
  } from '../../lib/partner';
  import { cardItems, cardLinks, cardWords, phoneCard } from '../../lib/phonecard';
  import { clueNameSeen, nameList, partnerBuzz, partnerSteal, questionNext, stealersLeft } from '../../lib/session';
  import { buzzerOn, remote, roomHasAnswers, roomHasCards, roomHasFiles, roomMembers } from '../../lib/remote.svelte';
  import { cardFileCounts, filesCounted, phoneCan, retryFiles, unputGone } from '../../lib/cardfiles.svelte';
  import { buzzOpensShut, cardsFullText, partnerAnswerId, roomCardsFull, sendOf, teamsOn } from '../../lib/buzz';
  import { cardWindow } from '../../lib/cardwindow.svelte';
  import { cardsOut, sendCard, wireId } from '../../lib/sentcards';
  import { missesFreeNow } from '../../lib/rules';
  import { dropMenu } from '../../lib/menustate.svelte';
  import { announce } from '../../lib/announce';
  import { copyText } from '../standings';
  import { canCopyPicture, copyCardPicture } from './cardcopy';
  import { leftLine, pctText, slowKinds, slowLine } from './cardrow';
  import AnswersHost from './AnswersHost.svelte';
  import ShrinkButton from './ShrinkButton.svelte';
  import StepButton from './StepButton.svelte';
  import { hostConfirm, offerExposed, offerMenu, panelGuard, step as nextStep, type NextAction } from './slots.svelte';
  import { stepItem, type StageItem } from './stagemenu';
  import { FLOW, VERBS } from './verbs';

  let {
    game,
    session,
    clue,
    dual = false,
    value,
    worthHidden = false,
    marks,
    onspin,
    onclock,
    onjudge,
    onwrong = () => {},
    ontakeback,
    oncardtakeback = () => {},
    onmemberspin,
    selected = [],
    onpick = () => {},
    clockSecs = 30,
    ring = null,
    answerPhones = [],
    allPassed = false,
  }: {
    game: Game;
    session: Session;
    /** The partner clue that's open. */
    clue: Clue;
    /** An audience window is open: viewers don't see this window. */
    dual?: boolean;
    /** 🎡 Spin for a partner (W): the partner wheel, spun. */
    onspin: () => void;
    /** ⏱️ Start the countdown: the countdown starts. */
    onclock: () => void;
    /** What the shares are of: the Amount box (the tile's value, unless the host changed it). */
    value: number;
    /** One window, and that's the tile's value, hidden in play: the shares say "+?" and "−?" (goon.ts GoCtx.worthHidden). */
    worthHidden?: boolean;
    /** Each player's mark on the clue since it opened (clueMarks): who's scored already. */
    marks: Record<Id, { right: boolean; delta: number }>;
    /** ✔ Got it (true) or ✘ Missed: both of the two in one step (each for themselves: `winner`, who of the others got it). */
    onjudge: (got: boolean, winner?: Id) => void;
    /** ✘ Wrong guess: the guesser answering guessed wrong (the guessers buzz in, or a race: partnerWrong). */
    onwrong?: (id: Id) => void;
    /** ↩ Take back: the card goes from every phone it was sent to. */
    ontakeback: (card: Id) => void;
    /** ↩ Take back a card shown in the 🪟 card window (no phone gets cards): it's one of the cards out. */
    oncardtakeback?: (id: Id) => void;
    /** 🎡 Spin for the describer (teams, the picker's own team playing it): the member wheel, spun. */
    onmemberspin: () => void;
    /** The players picked by hand (1–9, a click): in a steal, who's answering it. */
    selected?: Id[];
    /** A steal's chip: that player answers it (picked, as with their number). */
    onpick?: (id: Id) => void;
    /** What ⏱️ Start the countdown counts down from (its words say it): a paused countdown's time left, else its seconds. */
    clockSecs?: number;
    /** The action due now ('partnerspin', 'describerspin', 'handout', 'partnermissed'): its button wears the ring (goon.ts ringOf). */
    ring?: string | null;
    /** The players (or teams) with a phone connected now, as every ✍ answers box counts them. */
    answerPhones?: string[];
    /** Every guesser left has passed (the buzz row's "Everyone passed"): the foot says so first. */
    allPassed?: boolean;
  } = $props();

  // (Mounted only while there's one; a stand-in for the moment it goes, before this part does.)
  const s = $derived<PartnerState>(session.partner ?? { clue: clue.id, stage: 'pick', giver: 'partner' });
  const rules = $derived(partnerRules(clue));
  const words = $derived(partWords(rules));
  const roles = $derived(partnerRoles(s));
  const cards = $derived(cardSlides(clue));
  /** A question asks in the panel's strip, never in a box over the stage (in one window viewers see both). */
  const ask = hostConfirm();
  /** With no cards, Show question ▶ starts the countdown: when it starts by itself (⚖ Game rules) and the clue has one. */
  const autoClock = $derived(game.settings.timerAutoStart && (clue.timerSeconds ?? game.settings.defaultTimerSeconds ?? 0) > 0);
  const byId = $derived(Object.fromEntries(session.players.map((p) => [p.id, p])));
  const picker = $derived(s.pickerId ? byId[s.pickerId] : undefined);
  const partner = $derived(s.partnerId ? byId[s.partnerId] : undefined);
  const candidates = $derived(partnerCandidates(session, s));
  /** Phone buzzer teams: each row is a team, and the words say so ("Which team picked it?"). */
  const noun = $derived(buzzerOn(game.settings) && teamsOn(game.settings) ? 'team' : 'player');
  /** The tile on a card's copied words, as viewers may hear it (its value not while it's hidden). */
  const where = $derived(session.currentClue ? clueNameSeen(game, session, session.currentClue) : '');
  const name = (id: Id | undefined) => (id ? (byId[id]?.name ?? '?') : '?');

  // The partner wheel on screen (under the scores too), and whether it's still spinning: the chips wait for it to land,
  // so they never show the partner before the wheel does.
  let now = $state(Date.now());
  onMount(() => {
    const t = setInterval(() => (now = Date.now()), 200);
    return () => clearInterval(t);
  });
  const wheel = $derived.by(() => {
    const o = toolOverlay(app.live);
    return o?.kind === 'wheel' && o.partnerFor === s.clue ? o : null;
  });
  const spinning = $derived(!!wheel && now < overlayDoneAt(wheel));

  /**
   * The panel's one click guard, for the box's buttons too: the rest of a double-click that redrew the box (who picked it,
   * the partner chosen, the question going up) is dropped, so it never lands on what appeared under the pointer (the
   * wheel's button where the names were). `redraw`: the click puts something else in its place (who picked it: the
   * partner row comes where the names were), so a click on that spot waits a second too (a slow double-click).
   */
  const guard = panelGuard();
  const guarded =
    (control: string, run: () => void, redraw = false) =>
    (e: MouseEvent) => {
      if (guard.press(`partner:${control}`, e.detail, { x: e.clientX, y: e.clientY, redraw }) === 'go') run();
    };
  // The question going up (Enter, the blue button, the check): the box's 📤 Send and start waits a second after it too.
  let stageWas = untrack(() => s.stage);
  $effect(() => {
    const stage = s.stage;
    untrack(() => {
      if (stage === 'distribute' && stageWas === 'pick') guard.stepped();
      stageWas = stage;
    });
  });

  function choosePicker(id: Id): void {
    setPartnerPicker(session, s, id);
    announce(`${name(id)} picked it`);
  }
  function choosePartner(id: Id): void {
    if (spinning) return toast('Still spinning: wait for it to land');
    const old = s.partnerId;
    // (Sent cards that follow the partner's part: they don't move by themselves.)
    const was = sentCards().filter(({ card }) => sendState(session, s, card) === 'sent');
    if (!setPartner(session, s, id, 'host')) return toast(`${name(id)} picked it: tick “${name(id)} can be on the wheel” to make it Solo`);
    announce(id === s.pickerId ? `${name(id)} plays it alone` : `${name(id)} is ${name(s.pickerId)}’s partner`);
    const moved = was.filter(({ card }) => old && sentSeats(session, s, card.id).includes(old) && sendState(session, s, card) === 'changed');
    if (!moved.length || !old) return;
    const which = moved.map(({ card, n }) => clueCardWords(card, n - 1)).join(' and ');
    void ask(`${name(old)} already has ${which}: take it back and send it to ${name(id)}?`, {
      ok: '📤 Send changes',
      cancel: `Leave it with ${name(old)}`,
    }).then((yes) => {
      if (!yes || session.partner !== s) return;
      // (Never more cards than the buzzer room takes.)
      const go = (t: Session) => moved.forEach(({ card }) => sendChanges(t, t.partner!, card));
      if (roomCardsFull(game, session, go)) return toast(cardsFullText(game, session, go), 4000);
      for (const { card } of moved) sendChanges(session, s, card);
      announce(`${moved.map(({ card, n }) => clueCardWords(card, n - 1, true)).join(' and ')} sent to ${name(id)}`);
    });
  }
  /** Sides: a player's chip puts them on a side, moves them on, or takes them off (cycleSide). */
  function chooseSide(id: Id): void {
    if (spinning) return toast('Still spinning: wait for it to land');
    const to = cycleSide(session, s, id);
    if (to === false) return;
    announce(to ? `${name(id)} is on ${to === 'picker' ? `${name(s.pickerId)}’s side` : 'the other side'}` : `${name(id)} isn’t playing it`);
  }
  function pickerMenu(e: MouseEvent): void {
    dropMenu(e, [
      { heading: noun === 'team' ? 'Which team picked it?' : 'Who picked it?' },
      ...session.players.map((p) => ({ label: p.name, disabled: p.id === s.pickerId, onclick: () => choosePicker(p.id) })),
    ]);
  }
  function partnerMenu(e: MouseEvent): void {
    dropMenu(e, [
      { heading: `${name(s.pickerId)}’s partner` },
      ...candidates.map((p) => ({
        label: p.id === s.pickerId ? `${p.name} (Solo)` : p.name,
        disabled: p.id === s.partnerId,
        onclick: () => choosePartner(p.id),
      })),
    ]);
  }
  function includePicker(on: boolean): void {
    if (on) s.includePicker = true;
    else {
      delete s.includePicker;
      // (Solo needs them on it.)
      if (s.partnerId && s.partnerId === s.pickerId) {
        delete s.partnerId;
        delete s.how;
        delete s.member;
      }
    }
    pairOnly(session, s);
  }
  /** The game's icon and verbs ("🗣️", "describes", "guesses"). */
  const G = $derived(PARTNER_GAMES[rules.game]);
  /**
   * Who plays which part, in words: "Bob describes · Ann guesses". Before the pair is known, who plays it then: "The
   * partner describes · Ann guesses", "The partner describes · the picker guesses" (⇄ Swap: "the picker describes…").
   */
  const partsSaid = $derived.by(() => {
    const m = noun === 'team' ? describer(s) : undefined;
    if (m) return `${m.name} ${G.verb} · ${name(s.pickerId)} ${G.guessVerb}`;
    // (Teams, the picker's own team: who on it describes is still to choose.)
    if (roles.solo && sameTeamOn && people.length > 1) return `Someone on ${name(s.pickerId)} ${G.verb} · the rest of ${name(s.pickerId)} ${G.guessVerb}`;
    if (roles.solo) return `${name(roles.guesser)} plays it alone (Solo)`;
    // (A race: nobody describes, "⚔ A race: Ann vs everyone else".)
    if (raceOn(s)) return `⚔ A race: ${sidesText(session, s)}`;
    // (Sides: everyone on each, "Bob, Cat & Dan describe · Ann guesses".)
    // (Each for themselves: "Ann draws · everyone races to guess". The guessers buzz in: "… buzz to guess".)
    if (sidesOn(s) && s.partnerId) {
      const n = partNames(session, s);
      const verb = (part: 'giver' | 'guesser', many: boolean) =>
        part === 'guesser' && guessOn(s)
          ? buzzVerb(many, G)
          : n.race === part
            ? raceVerb(G, part, many)
            : manyVerb(part === 'giver' ? G.verb : G.guessVerb, many);
      return `${n.giver ?? '?'} ${verb('giver', !!n.givers)} · ${n.guesser ?? '?'} ${verb('guesser', !!n.guessers)}`;
    }
    const who = (role: 'giver' | 'guesser') => partWho({ ...rules, giver: s.giver }, role);
    const giver = roles.giver ? name(roles.giver) : who('giver') === 'the partner' ? 'The partner' : 'The picker';
    return `${giver} ${G.verb} · ${roles.guesser ? name(roles.guesser) : who('guesser')} ${guessOn(s) ? buzzVerb(false, G) : G.guessVerb}`;
  });
  async function swap(): Promise<void> {
    if (verdict.judged) return;
    if (raceOn(s)) return void toast('A race has no parts to swap', 2500);
    // A card that follows a part went out already: they keep what they saw, and nothing moves until 📤 Send changes.
    const sent = sentCards().filter(
      ({ card }) => !s.deal?.[card.id] && (card.to === 'giver' || card.to === 'guesser') && sendState(session, s, card) === 'sent',
    );
    if (sent.length) {
      const { card, n } = sent[0];
      // (Saw: their phone showed it. Has: it went to them, unopened as far as the room knows.)
      const seen = seenBy(card);
      const sentNow = sentSeats(session, s, card.id);
      const who = nameList(sentNow.map(name));
      const part = `the ${lowerWord(words[card.to as 'giver' | 'guesser'])}’s`;
      const did =
        seen.length && seen.length === sentNow.length
          ? 'already saw'
          : seen.length
            ? `already ${sentNow.length > 1 ? 'have' : 'has'} (${nameList(seen.map(name))} saw it)`
            : sentNow.length > 1
              ? 'already have'
              : 'already has';
      const yes = await ask(
        `${who} ${did} ${clueCardWords(card, n - 1)} (${part}). Swap anyway? They keep it; 📤 Send changes gives it to whoever plays that part now.`,
        { ok: '⇄ Swap', cancel: 'Don’t swap' },
      );
      if (!yes || session.partner !== s || verdict.judged) return;
    }
    swapParts(s);
    announce(partsSaid);
  }

  // ---------- Judging ----------

  const sym = $derived(game.settings.currencySymbol);
  /** Both of the two have a mark on the clue: judged (an Undo opens it all again). */
  const verdict = $derived(partnerVerdict(s, marks));
  /** Enter and Shift+Enter judge (nobody picked) once the clock runs: the buttons show their keys then. */
  const judgeKeys = $derived(s.stage === 'live' && !verdict.judged);
  /** What the shares are worked out on: hidden, only their signs are said (partner.ts signed). */
  const worth = $derived(worthHidden ? HIDDEN_WORTH : value);
  /** What ✔ Got it and ✘ Missed give now: to whoever of the two isn't scored yet (a miss nothing, if misses cost nothing). */
  const gotShares = $derived(partnerShares(worth, rules, s, true, marks));
  /**
   * Each for themselves (PartnerRules.rivals): the others still to be marked, each one the host can press as the one who
   * got it, and what ✔ gives then: "winner +$400 · Ann +$200" (names, points and parts only: never a guess's words).
   */
  /** The guessers buzz in, or a race (partner-clues spec §25.9): one guesser answers at a time, each their own guess. */
  const guess = $derived(guessOn(s) && !roles.solo);
  /**
   * Who got it must be said: each for themselves, and (the guessers buzzing in) a race, or only whoever answered scores.
   * The chips at the foot are then who can still get it.
   */
  const rivals = $derived(!roles.solo && (rivalsOn(s) || (guess && (raceOn(s) || !!rules.answererOnly))));
  /** Who can get it: each for themselves, the others; else the guessers (a race: both sides, the picker's first). */
  const getters = $derived(rivalsOn(s) ? rivalIds(s) : guessersNow(s));
  const rivalsOpen = $derived(rivals ? getters.filter((id) => !marks[id]) : []);
  /** One of them is marked right already (a ✔ on their score chip): a plain ✔ Got it finishes it, the rest 0. */
  const rivalWon = $derived(rivals && getters.some((id) => marks[id]?.right));
  const winnerShares = $derived.by(() => {
    if (!rivals) return '';
    if (raceOn(s)) {
      const pts = (x: number) => wholePoints((worth * x) / 100) || 0;
      const lose = pts(rules.got.giver);
      const who = rules.answererOnly ? 'whoever answers' : rules.sideScore === 'split' ? 'the side that gets it, split' : 'the side that gets it';
      return `${who} ${signed(pts(rules.got.guesser), sym, worthHidden)}${lose ? ` · the other side ${signed(lose, sym, worthHidden)}` : ''}`;
    }
    const all = partnerShares(worth, rules, s, true, marks, rivalsOn(s) ? getters : getters.slice(0, 1));
    const first = all.find((x) => getters.includes(x.id));
    // (The winner first: "winner +$400 · Ann +$200".)
    const shown = [...(first ? [first] : []), ...all.filter((x) => !getters.includes(x.id))];
    return sharesText(shown, (id) => (id === first?.id ? 'winner' : name(id)), sym, worthHidden);
  });
  /** One guesser picked who has no mark, the countdown running: they're answering (a buzz, or their number). */
  const answering = $derived(
    guess && s.stage === 'live' && !verdict.judged && selected.length === 1 && guessersNow(s).includes(selected[0]) && !marks[selected[0]] ? selected[0] : null,
  );
  /** The guessers buzz in on their phones (partnerBuzz, phone buzzers on): who may buzz and who can't. */
  const pb = $derived(buzzerOn(game.settings) && !roles.solo ? partnerBuzz(session) : null);
  /** ⚖ Buzzers open on the host's key (or a tile with no answer step): U opens them, not the countdown. */
  const onU = $derived(game.settings.buzzArm === 'host' || buzzOpensShut(clue));
  /** Who the buzzers are open for (or open for as the countdown starts): the guessers not locked out. */
  const buzzFor = $derived.by(() => {
    if (!pb) return '';
    const b = app.live.buzz;
    const locked = b && b.phase !== 'lobby' ? b.lockedOut : [];
    return nameList([...pb.can, ...pb.wrong].filter((id) => !locked.includes(id)).map(name));
  });
  /**
   * The foot's first words with nobody answering, on a clue whose guessers buzz in: where the buzzers are ("Buzzers open
   * for Bob, Cat & Dan:", "U opens the buzzers:", "Buzzers open with the countdown:"), or "Everyone passed:".
   */
  const buzzWords = $derived.by(() => {
    // (The answer on screen closes the buzzers, as on any clue: nothing to say about them.)
    if (!pb || verdict.judged || answering || session.revealed) return '';
    if (pb.live && allPassed) return 'Everyone passed:';
    if (!pb.live) return onU ? 'U opens the buzzers:' : 'Buzzers open with the countdown:';
    return app.live.buzz?.phase === 'armed' && buzzFor ? `Buzzers open for ${buzzFor}:` : 'U opens the buzzers:';
  });
  /** What ✔ gives with `id` answering: "Cat +$200 · Ann +$400". */
  const answerShares = (id: Id) => sharesText(partnerShares(worth, rules, s, true, marks, [id]), name, sym, worthHidden);
  /** What ✘ Wrong guess costs: "Cat −$200", with the guessers losing together "Cat, Bob & Dan −$200 each". */
  function wrongShares(id: Id): string {
    const cost = wrongCost(worth, rules, s, id);
    if (!cost) return 'no points';
    const mates = rules.together ? guessMates(s, id) : [];
    return `${nameList([id, ...mates].map(name))} ${signed(-cost, sym, worthHidden)}${mates.length ? ' each' : ''}`;
  }
  const missShares = $derived(partnerShares(worth, noLoss(rules, missesFreeNow(game, session)), s, false, marks));
  /**
   * Steal on a miss (partner-clues spec §8.3): ✘ Missed let the others answer it, the two locked out. Who can still steal
   * it (not one of the two, nor one who missed the steal), and who did.
   */
  const steal = $derived(partnerSteal(session));
  const stealers = $derived(steal ? session.players.filter((p) => !steal.out.includes(p.id)) : []);
  /** Who can still steal it: the others, but not one who missed the steal (none left: only 👁 Reveal answer goes on, or ▦ Done on a tile with no answer step). */
  const stealLeft = $derived(steal ? stealersLeft(session.players, steal, marks) : []);
  /** " · Bob already scored": one of the two scored by hand first (the buttons leave them as they are). */
  const already = $derived(
    s.partnerId && !verdict.judged
      ? [...new Set([s.pickerId, s.partnerId])]
          .filter((id): id is Id => !!id && !!marks[id])
          .map((id) => ` · ${name(id)} already scored`)
          .join('')
      : '',
  );

  // ---------- The cards ----------

  const recipients = (card: ClueCard): CardTo[] => cardRecipients(session, s, card);
  /** Teams, while one person on the picker's team describes to the rest of it (spec §10.2): that person. */
  const member = $derived(noun === 'team' ? describer(s) : undefined);
  /** A player's chip as a recipient: the whole seat, or (the picker's team, while one of them describes) the rest of it. */
  const seatTo = (id: Id): CardTo => (member && id === s.pickerId ? { seat: id, except: [member.id] } : { seat: id });
  /** The describer's own chip. */
  const memberTo = $derived<CardTo | null>(member && s.pickerId ? { seat: s.pickerId, member } : null);
  const has = (to: CardTo[], t: CardTo) => to.some((x) => toKey(x) === toKey(t));
  /** Every player but the two (with sides, but everyone on either). */
  const others = $derived.by(() => {
    const on = new Set([s.pickerId, s.partnerId, ...(sidesOn(s) ? [...sideIds(s).picker, ...sideIds(s).partner] : [])]);
    return session.players.map((p) => p.id).filter((id) => !on.has(id));
  });
  /** A part's word for a player's chip ("describer"), while they play it. */
  const partOf = (id: Id): string => (s.partnerId ? partWordOf(rules, s, seatTo(id)) : '');
  function toggle(card: ClueCard, t: CardTo): void {
    const to = recipients(card);
    setRecipients(session, s, card, has(to, t) ? to.filter((x) => toKey(x) !== toKey(t)) : [...to, t]);
  }
  function everyoneElse(card: ClueCard): void {
    const to = recipients(card);
    const rest = others.map(seatTo);
    const all = rest.length > 0 && rest.every((t) => has(to, t));
    setRecipients(session, s, card, all ? to.filter((t) => !has(rest, t)) : [...to, ...rest.filter((t) => !has(to, t))]);
  }

  // ---------- Phones (partner-clues spec §6.5, §13) ----------

  /** A buzzer room is open for this game. */
  const room = $derived(buzzerOn(game.settings) && !!remote.code && remote.status !== 'off' && remote.status !== 'error');
  /** Its phones get the cards the host sends (else the host copies them: 📋). */
  const cardsOn = $derived(room && roomHasCards());
  /** It takes card files from this computer now. */
  const filesOn = $derived(cardsOn && roomHasFiles());
  /** An older buzzer server: no cards on phones, the host copies them. */
  const older = $derived(room && remote.status === 'online' && !roomHasCards());

  // ---------- One person describing to their own team (spec §10.2) ----------

  /**
   * Teams, a room that takes cards, and the picker's own team plays it (the wheel landed on it, or ☑ Partner from the
   * same team): one person on it describes to the rest, chosen by the member wheel (or a chip).
   */
  const sameTeamOn = $derived(noun === 'team' && cardsOn && !!s.pickerId && s.partnerId === s.pickerId);
  /** The people on the picker's team with a phone here. */
  const people = $derived(s.pickerId && noun === 'team' && cardsOn ? roomMembers(s.pickerId) : []);
  /** The describer is still on the team in this room (a new room, a kick or a move: their id means nobody now). */
  const memberHere = $derived(!member || remote.phones.some((p) => p.member === member.id && p.seatId === s.pickerId));
  /** "nobody to describe to" (the other games: "nobody to play it with"). */
  const nobodyTo = $derived(rules.game === 'describe' ? 'nobody to describe to' : 'nobody to play it with');
  function chooseMember(id: string): void {
    if (spinning) return toast('Still spinning: wait for it to land');
    const m = people.find((x) => x.id === id);
    if (!m) return;
    setDescriber(s, m);
    announce(`${m.name} is the ${lowerWord(words.giver)} for ${name(s.pickerId)}`);
  }
  function setSameTeam(on: boolean): void {
    sameTeam(s, on);
    announce(on ? `${name(s.pickerId)} plays it: one of them is the ${lowerWord(words.giver)}` : `${name(s.pickerId)} needs a partner team`);
  }

  /** The players (teams) with a phone in the room now. */
  const phones = $derived(new Set(app.live.phones ?? []));
  const hasPhone = (id: Id) => phones.has(id);
  /** The cards with what's out of them, numbered. */
  const sentCards = (): { card: ClueCard; n: number }[] => cards.flatMap((card, i) => (cardSends(session, s, card.id).length ? [{ card, n: i + 1 }] : []));
  /** What a phone gets for each card, and how far its files are. */
  const can = $derived(phoneCan(session));
  const phoneOf = (card: ClueCard) => phoneCard(game, card, filesOn ? can : { ...can, files: null });
  const lefts = (card: ClueCard) => (cardsOn ? phoneOf(card).left : []);
  /** The phones here now that a card was sent to but that are late for it (a new phone for the seat), by seat. */
  function lateFor(card: ClueCard): { seat: Id; by?: string }[] {
    const ids = new Set(cardSends(session, s, card.id).map((x) => wireId(x)));
    const out: { seat: Id; by?: string }[] = [];
    for (const l of remote.cardsLate)
      if (ids.has(sendOf(l.id)) && !l.id.endsWith('~t') && !out.some((x) => x.seat === l.seatId && x.by === l.by)) out.push({ seat: l.seatId, by: l.by });
    return out;
  }
  /** The players who saw a card (its sends still out), by seat: not one whose phone now is late for it. */
  function seenBy(card: ClueCard): Id[] {
    const seen = session.remote?.cardsSeen ?? {};
    const late = new Set(lateFor(card).map((l) => l.seat));
    const seats = new Set(cardSends(session, s, card.id).flatMap((x) => (Array.isArray(seen[wireId(x)]) ? seen[wireId(x)] : []).map((w) => w.split('/')[0])));
    return session.players.map((p) => p.id).filter((id) => seats.has(id) && !late.has(id));
  }
  /** Who a card shown in the card window went to (names only). */
  const sentToTextOf = (to: CardTo[]) => to.map((t) => name(t.seat)).join(', ');
  /** "Card 1 sent to Bob", or "Card “Clue tip” sent to Bob" (names only, never what's on it). */
  const sentText = (card: ClueCard, n: number) => `${clueCardWords(card, n - 1, true)} sent to ${recipientsText(session, s, rules, card)}`;

  /** 📤 Send for this card, made on a copy of the session (roomCardsFull's `go`: a send can be one card per part). */
  const sendGo = (card: ClueCard) => (t: Session) => sendCards(t, t.partner!, [card]);
  /** Sending this card now would take the buzzer room past the cards it takes. */
  const sendFull = (card: ClueCard): boolean => roomCardsFull(game, session, sendGo(card));
  /** 📤 Send: this card to its players' phones now (the countdown doesn't start). */
  function sendOne(card: ClueCard, n: number): void {
    if (!cardsOn) return;
    if (sendFull(card)) return toast(cardsFullText(game, session, sendGo(card)), 4000);
    if (!sendCards(session, s, [card]).length) return toast(`Choose who gets ${clueCardWords(card, n - 1)} first`);
    announce(sentText(card, n));
  }
  /**
   * No phone gets cards, and the 🪟 card window is open for one of a card's players (their whole seat): what of the
   * card is in it (a card out, until the tile closes), or the seat 🪟 Show would put it there for.
   */
  const inWindow = (card: ClueCard) =>
    // (Not its 🤝 sends, which are kept with the cards out too: only the one 🪟 Show put there, which ↩ takes back alone.)
    cardsOut(game, session).find((c) => !c.partner && 'clue' in c.content && c.content.clue === clue.id && c.content.card === card.id);
  const windowSeat = (to: CardTo[]): Id | null =>
    !cardsOn && cardWindow.open && cardWindow.seat && to.some((t) => t.seat === cardWindow.seat) ? cardWindow.seat : null;
  /**
   * 🪟 Show: the card in the card window, for its player alone, until the tile closes (the same path as a tile's card).
   * No phone gets cards then, so the buzzer room's limit doesn't apply.
   */
  function showInWindow(card: ClueCard, n: number, seat: Id): void {
    const c = sendCard(game, session, { to: [{ seat }], content: { clue: clue.id, card: card.id }, until: 'tile' });
    if (!c) return toast(`${clueCardWords(card, n - 1, true)} can’t be shown now`);
    announce(`${clueCardWords(card, n - 1, true)} shown in the 🪟 card window to ${name(seat)}`);
  }
  /** ↻ Send again: under a new id, so a phone that came late (a new phone for the seat) gets it too. */
  function again(card: ClueCard, n: number): void {
    retryFiles(game, session, [card]);
    if (sendAgain(session, s, card))
      announce(
        `${clueCardWords(card, n - 1, true)} sent again to ${sentTo(session, s, card.id)
          .map((t) => toName(session, t))
          .join(', ')}`,
      );
  }
  /** 📤 Send changes for this card, made on a copy of the session. */
  const changesGo = (card: ClueCard) => (t: Session) => sendChanges(t, t.partner!, card);
  /** 📤 Send changes would take the buzzer room past the cards it takes. */
  const changesFull = (card: ClueCard): boolean => roomCardsFull(game, session, changesGo(card));
  /** 📤 Send changes: to whoever was added, and taken back from whoever was taken off. */
  function changes(card: ClueCard, n: number): void {
    if (changesFull(card)) return toast(cardsFullText(game, session, changesGo(card)), 4000);
    sendChanges(session, s, card);
    announce(cardSends(session, s, card.id).length ? sentText(card, n) : `${clueCardWords(card, n - 1, true)} taken back`);
  }
  /** The cards not sent yet: their files are what ⇡ Get it ready puts in the room. */
  const unsent = $derived(cards.filter((c) => !cardSends(session, s, c.id).length));
  /** Those with someone to go to, when phones get cards: what 📤 Send and start sends. */
  const unsentToGo = $derived(cardsOn ? unsent.filter((c) => cardRecipients(session, s, c).length) : []);
  /** 📤 Send and start's send, made on a copy of the session. */
  const sendAll = (t: Session) => sendCards(t, t.partner!, unsentToGo);
  /** 📤 Send and start (the main button, until the clock runs or the answer shows) won't fit in the buzzer room. */
  const allFull = $derived(s.stage === 'distribute' && !verdict.judged && !session.revealed && unsentToGo.length > 0 && roomCardsFull(game, session, sendAll));
  /**
   * What the buzzer room has no room for now (its send, for cardsFullText), said under the list, not only in tooltips:
   * 📤 Send and start's, else the first row whose 📤 Send or 📤 Send changes is off for it.
   */
  const fullGo = $derived.by((): ((t: Session) => void) | null => {
    if (!cardsOn || verdict.judged || s.stage === 'pick') return null;
    if (allFull) return sendAll;
    for (const card of cards) {
      const st = sendState(session, s, card);
      if (st === 'unsent' && recipients(card).length && sendFull(card)) return sendGo(card);
      if (st === 'changed' && changesFull(card)) return changesGo(card);
    }
    return null;
  });
  /** ⇡ Get it ready now: the files of the cards not sent yet go up to the buzzer room (no phone gets them until they're sent). */
  function getReady(): void {
    retryFiles(game, session, unsent);
    // (One the room let go of since it went up, after a ↩ Take back or 10 unused minutes, goes up again.)
    unputGone(game, session, unsent);
    markReady(
      s,
      unsent.map((c) => c.id),
    );
    announce('Getting the cards’ files ready');
  }

  /** The files from this computer of the cards not sent yet, counted: what goes up, what's up, what's on its way. */
  const files = $derived(cardsOn ? filesCounted(game, session, unsent) : { files: 0, up: 0, going: 0, failed: 0 });
  /** Items counted by kind: "1 picture", "2 pictures and 1 video". */
  const fileKinds = (pick: (c: ClueCard) => ReturnType<typeof phoneCard>['items']) => countItems(unsent.flatMap((c) => pick(c).map((i) => i.kind)));
  /**
   * The line about those files (counted, never named), and whether ⇡ is offered. (A card's row says how its own go, and
   * what of it won't reach the phones.) A server not taking files: said here before the question, on the rows after.
   */
  const filesLine = $derived.by((): { text: string; ready: boolean } | null => {
    if (!cardsOn) return null;
    if (!filesOn) {
      const off = s.stage === 'pick' ? unsent.flatMap((c) => lefts(c).filter((l) => l.why === 'nofiles')) : [];
      return off.length
        ? {
            text: `🖼️ ${countItems(off.map((l) => l.kind))} from this computer won’t reach the phones: this buzzer server isn’t taking files right now (📋 Copy picture)`,
            ready: false,
          }
        : null;
    }
    if (!files.files) return null;
    const items = (c: ClueCard) => phoneCard(game, c, can).items.filter((i) => i.file);
    if (files.up >= files.files - files.failed)
      return files.up
        ? {
            text: `🖼️ ${fileKinds((c) => items(c).filter((i) => 'file' in i.goes))} ready in the buzzer room (no phone gets ${files.up === 1 ? 'it' : 'them'} until you send)`,
            ready: false,
          }
        : null;
    if (files.going)
      return { text: `⇡ getting ${Math.min(files.files, files.up + 1)} of ${files.files - files.failed} ready${pctText(files.progress)}…`, ready: false };
    const waiting = (c: ClueCard) => items(c).filter((i) => !i.why && 'pending' in i.goes);
    // (Named by the cards they're on: "its card" when one card has them all.)
    const withFiles = unsent.filter((c) => waiting(c).length > 0);
    const left = files.files - files.up - files.failed;
    const whose = withFiles.length === 1 ? (left === 1 ? 'its card' : 'their card') : 'their cards';
    return { text: `🖼️ ${fileKinds(waiting)} ${left === 1 ? 'goes' : 'go'} up when you send ${whose}`, ready: true };
  });

  /**
   * How the cards reach their players (never what's on them): "📱 Bob: phone here", "📵 Cat has no phone here: you'll
   * copy the card to them (📋)", or how this buzzer server stands.
   */
  const readiness = $derived.by((): string => {
    if (!room) return '📋 You’ll copy the cards to them (no phone buzzers in this game).';
    if (older) return 'This buzzer server is older: copy the cards to them (📋).';
    if (!cardsOn) return '📋 You’ll copy the cards to them.';
    if (!s.partnerId) return '📱 Phones get the cards when you send them.';
    const to = session.players.map((p) => p.id).filter((id) => cards.some((c) => cardRecipients(session, s, c).some((t) => t.seat === id)));
    if (!to.length) return '📱 Phones get the cards when you send them.';
    return to.map((id) => (hasPhone(id) ? `📱 ${name(id)}: phone here` : `📵 ${name(id)} has no phone here: you’ll copy the card to them (📋)`)).join(' · ');
  });

  /**
   * PARTNER UP!'s cards, folded to one line: how many, and how they'll reach their players (names only, never what's on
   * them). `problem`: something to see before the question (a player a card goes to with no phone here, an older buzzer
   * server, files that won't reach the phones): the fold opens by itself then.
   */
  const cardsGist = $derived.by((): { text: string; problem: boolean } => {
    // ("1 card · 📋 you’ll copy it": the line says how many just before.)
    const them = cards.length === 1 ? 'it' : 'them';
    if (!room || (!cardsOn && !older)) return { text: `📋 you’ll copy ${them}`, problem: false };
    if (older) return { text: `📋 you’ll copy ${them} (an older buzzer server)`, problem: true };
    const to = s.partnerId ? session.players.map((p) => p.id).filter((id) => cards.some((c) => cardRecipients(session, s, c).some((t) => t.seat === id))) : [];
    const none = to.filter((id) => !hasPhone(id));
    if (none.length) return { text: `📵 ${nameList(none.map(name))} ${none.length === 1 ? 'has' : 'have'} no phone here: you’ll copy theirs`, problem: true };
    if (filesLine && !filesOn) return { text: `📱 phones get ${them}, not all ${cards.length === 1 ? 'its' : 'their'} files`, problem: true };
    return { text: `📱 phones get ${them} when you send`, problem: false };
  });
  const CARDS_KEY = 'jb.partnerCardsOpen';
  /**
   * Whether the host last left the fold open (this computer remembers), and on this clue (null: not yet), opened by itself
   * once there was something to see, and left so until the host closes it.
   */
  let cardsKept = $state(readCardsKept());
  let cardsHere = $state<boolean | null>(null);
  function readCardsKept(): boolean {
    try {
      return localStorage.getItem(CARDS_KEY) === '1';
    } catch {
      return false;
    }
  }
  $effect(() => {
    if (cardsGist.problem) untrack(() => (cardsHere ??= true));
  });
  const cardsOpen = $derived(cardsHere ?? cardsKept);
  function setCardsOpen(open: boolean): void {
    if (open === cardsOpen) return;
    cardsHere = open;
    // (Closed over something to see: this clue only.)
    if (cardsGist.problem && !open) return;
    cardsKept = open;
    try {
      localStorage.setItem(CARDS_KEY, open ? '1' : '0');
    } catch {
      // Storage may be off (private mode): it starts closed next time.
    }
  }

  /**
   * A card's row, after the chips: how it stands on the phones (sent, seen, uploading), and a recipient whose phone now
   * is late for it (a new phone for the seat: "Bob's new phone hasn't got it: ↻ Send again").
   */
  function rowState(card: ClueCard): { text: string; warn?: boolean } | null {
    const st = sendState(session, s, card);
    if (st === 'unsent') return null;
    if (st === 'edited') return { text: 'changed in the editor: off the phones until ↻ Send again', warn: true };
    const seen = seenBy(card);
    const late = lateFor(card);
    const f = cardFileCounts(game, session, card);
    const out = [
      st === 'changed'
        ? 'changed, not sent yet'
        : seen.length
          ? `✓ seen${seen.length < sentSeats(session, s, card.id).length ? ` by ${seen.map(name).join(', ')}` : ''}`
          : 'sent',
    ];
    if (filesOn && f.going) out.push(`uploading ${Math.min(f.files, f.up + 1)} of ${f.files - f.failed}${pctText(f.progress)}…`);
    if (late.length) {
      const whose = late.map((l) => (l.by ? `${l.by}’s phone (${name(l.seat)})` : `${name(l.seat)}’s new phone`));
      out.push(`${nameList(whose)} ${late.length > 1 ? 'haven’t' : 'hasn’t'} got it: ↻ Send again`);
    }
    return { text: out.join(' · '), ...(late.length ? { warn: true } : {}) };
  }
  /** What of a card won't reach the phones, counted ("🖼️ 1 video won't reach the phones (too big for the buzzer server)"). */
  const leftOf = (card: ClueCard): string => leftLine(lefts(card));
  /** What of it goes but is big for phones on mobile data, counted ("📶 1 video is big: …"). */
  const slowOf = (card: ClueCard): string => (cardsOn ? slowLine(slowKinds(phoneOf(card).items)) : '');

  /**
   * The guesses typed on phones (PartnerRules.typeGuess), in the one ✍ answers box: who guesses now (after ⇄ Swap, the
   * new guesser; sides and each for themselves, every guesser), from the question on (never during PARTNER UP!), with
   * phone buzzers in a room that takes answers (or this play's guesses already in), as a ✍ tile's box shows.
   */
  const guessSeats = $derived.by(() => {
    if (!rules.typeGuess || s.stage === 'pick' || !buzzerOn(game.settings)) return [];
    const seats = (sidesOn(s) ? partSides(s).guessers : roles.guesser ? [roles.guesser] : []).filter((id) => session.players.some((p) => p.id === id));
    return seats.length && ((room && roomHasAnswers()) || session.remote?.answers?.id === partnerAnswerId(s)) ? seats : [];
  });
  /**
   * Each for themselves: the racers judged already, whose phone box has closed (as partnerAnswerAsk closes it) while
   * the others race on.
   */
  const guessClosed = $derived(rivalsOn(s) ? guessSeats.filter((id) => !!marks[id]) : []);
  /** This play's guesses (a tile played again starts with none). */
  const guessed = $derived(session.remote?.answers?.id === partnerAnswerId(s) ? session.remote.answers.seats : {});

  /** 📋 Copy words: the card's words and links, named for who they're for. Nothing of it shows on screen. */
  function copyWords(card: ClueCard, n: number): void {
    const to = recipients(card).map((t) => toName(session, t));
    copiedFor(card);
    void copyText(cardCopyText(game, card, n, where, to), `${clueCardWords(card, n - 1, true)}’s words copied: paste them to ${to.join(', ') || 'them'}`);
  }

  /** 📋 Copy picture: the card's first picture (or GIF, as a still), to paste into a DM. */
  function copyPicture(card: ClueCard, n: number): Promise<void> {
    copiedFor(card);
    return copyCardPicture(
      game,
      card,
      clueCardWords(card, n - 1, true),
      recipients(card)
        .map((t) => toName(session, t))
        .join(', ') || 'them',
    );
  }

  /**
   * Each 📋 press is noted, with who the card was for then: its 📋 shows ✓ (given to someone else since, it doesn't), and
   * once each card to copy is copied, a click on the stage starts the clock.
   */
  function copiedFor(card: ClueCard): void {
    if (session.partner)
      markCopied(
        session.partner,
        card.id,
        recipients(card).map((t) => t.seat),
      );
  }
  const copied = (card: ClueCard): boolean =>
    wasCopied(
      s,
      card.id,
      recipients(card).map((t) => t.seat),
    );
  /** A 📋's tooltip, saying so once it was pressed. */
  const copyTip = (card: ClueCard, tip: string): string => (copied(card) ? `✓ Copied (a click copies it again) · ${tip}` : tip);

  // One window: the status line's ⚠ Viewers see this chip says what viewers can read here.
  offerExposed(
    () =>
      `⚠ Viewers can see this window: they can read a card’s name here, never what’s on it${app.playerOnly ? '' : ' (check the cards in the editor’s 🤫 Card tabs)'}.`,
  );

  // ---------- The steps: in the box, and the main button's ----------

  /** PARTNER UP!'s step now (partnerPickStep: the status line goes by the same one). */
  const pickStepIs = $derived(s.stage === 'pick' ? partnerPickStep(session, s, people.length) : null);
  /** Nobody else is on the wheel (and Solo isn't ticked). */
  const nobodyText = $derived(
    sidesOn(s)
      ? `Nobody left for the other side: press a player to put them on it, or ${VERBS.putBack.label} · ⇧Esc`
      : `Nobody to partner with: tick “${name(s.pickerId)} can be on the wheel” to play it Solo, or ${VERBS.putBack.label} · ⇧Esc`,
  );
  /**
   * PARTNER UP!'s spin, in its box (never the blue button's: that's Show question ▶): who on the team describes (teams,
   * the picker's own team playing it, with anyone to describe to), else the partner; none once the pair is set.
   */
  const pickStep = $derived.by((): NextAction | null => {
    const step = pickStepIs;
    if (!step || step === 'show') return null;
    if (step === 'describer')
      return nextStep(VERBS.describerSpin, onmemberspin, {
        title: spinning ? 'Still spinning' : `W: the wheel spins over the people on ${name(s.pickerId)} with a phone here`,
        disabled: spinning,
      });
    const why =
      step === 'picker'
        ? `${noun === 'team' ? 'Which team' : 'Who'} picked it? Press their number first (1–${Math.min(9, session.players.length) || 9})`
        : step === 'nobody'
          ? nobodyText
          : spinning
            ? 'Still spinning'
            : '';
    return nextStep(VERBS.partnerSpin, onspin, why ? { title: why, disabled: true } : { disabled: false });
  });
  /** The countdown is running (T, or the status line's ⏱️ Start): with cards still to send, only they're left to go. */
  const clockRuns = $derived(!!app.live.timer && app.live.timer.startedAt !== null && !app.live.timer.expired);
  /** What a click on 📤 Send and start (or ⏱️ Start the countdown) says within a second of the question going up. */
  const handSoon = $derived(`The question just went up: click again to ${unsentToGo.length ? 'send the cards' : 'start the countdown'}`);
  /**
   * The cards handed out (until the clock runs, it's judged, or the answer shows): 📤 Send and start when phones get cards
   * not sent yet, else ⏱️ Start the countdown: Enter's too (⏎). A click within a second of the question waits, as Enter does.
   */
  /**
   * The guessers buzz in on phones: when the buzzers open, for 📤 Send and start's tooltip ("…the countdown starts and
   * the buzzers open for Bob, Cat & Dan"; on the host's key "…the countdown starts; U opens the buzzers").
   */
  const opensWith = $derived(!pb || pb.live ? '' : onU ? '; U opens the buzzers' : ` and the buzzers open for ${buzzFor}`);
  const handStep = $derived.by((): NextAction | null => {
    if (s.stage !== 'distribute' || verdict.judged || session.revealed) return null;
    // (Never more cards than the buzzer room takes: ↩ Take one back first. The clock started by T: the cards only.)
    if (unsentToGo.length)
      return nextStep(
        clockRuns ? VERBS.sendCards : VERBS.sendAndStart,
        onclock,
        allFull
          ? { title: cardsFullText(game, session, sendAll), disabled: true }
          : { disabled: false, final: handSoon, ...(opensWith && !clockRuns ? { title: `${VERBS.sendAndStart.title}${opensWith}` } : {}) },
      );
    return nextStep(VERBS.startClock(clockSecs), onclock, {
      title: `${cardsOn ? 'Enter: the countdown starts' : 'Enter: the countdown starts (copy the cards to their players first)'}${opensWith}`,
      final: handSoon,
    });
  });
  /**
   * The partner's wheel again, in 🎡 Spin for a partner's place once the partner is chosen (by it or by hand): its landing
   * replaces the choice. W spins it, unless W is for who describes now. Not there while the picker's own team plays it:
   * the describer's row has its own ↻ Spin again (one in sight), and this one would give the clue to another team.
   */
  const againStep = $derived.by((): NextAction => {
    const verb = s.how === 'only' ? VERBS.spinAnyway : VERBS.spinAgain;
    const w = !(pickStepIs === 'describer' || wheel?.members);
    return nextStep(verb, onspin, {
      title: spinning ? 'Still spinning' : `${w ? 'W: the' : 'The'} wheel spins again (its landing replaces your choice)`,
      disabled: spinning,
      ...(w ? {} : { key: undefined }),
    });
  });
  /** The describer's wheel again (teams), in 🎡 Spin for the describer's place: W spins it while it's up. */
  const memberAgain = $derived(
    nextStep(VERBS.spinAgain, onmemberspin, {
      title: spinning ? 'Still spinning' : `The wheel of the people on ${name(s.pickerId)} spins again (its landing replaces your choice)`,
      disabled: spinning,
      ...(wheel?.members ? {} : { key: undefined }),
    }),
  );
  /**
   * While the cards are handed out, those to copy by hand (no phone gets cards, or one goes to a player without a phone
   * here): their 📋 is at the box's foot, beside the step, in view (their rows leave it out until the clock runs).
   */
  const toCopy = $derived(
    handStep ? cards.flatMap((card, i) => (recipients(card).length && (!cardsOn || recipients(card).some((t) => !hasPhone(t.seat))) ? [{ card, i }] : [])) : [],
  );
  /** What the blue button has next once it's judged: its next question slide, its answer, or the board. */
  const thenLabel = $derived({ slide: VERBS.nextSlide, answer: VERBS.reveal, board: VERBS.done }[questionNext(session, game, clue)].label);
  /**
   * The box's first line: what to do next, in plain words, as the moment goes on. While the cards are handed out it
   * shows `short` (the foot's buttons say the rest), the whole of it in its tooltip: so it reads whole on a laptop.
   */
  const nextLine = $derived.by((): { text: string; short?: string; warn?: boolean } | null => {
    if (s.stage === 'pick') {
      if (pickStepIs === 'picker') return { text: `${noun === 'team' ? 'Which team' : 'Who'} picked it?`, warn: true };
      if (pickStepIs === 'nobody') return { text: nobodyText, warn: true };
      if (pickStepIs === 'describer') return { text: `Next: ${VERBS.describerSpin.label}, or choose one` };
      // (The pair set: the next step is the show's, the blue button's.)
      if (pickStepIs === 'show')
        return {
          text: `${rivalsOn(s) || raceOn(s) ? 'Ready' : 'Pair set'}: ${FLOW.showQuestion.label} (the blue button${keyNote('N', ', or ')}) puts the question up`,
        };
      return { text: `Next: ${VERBS.partnerSpin.label}, or choose one` };
    }
    if (steal && !steal.by && stealLeft.length && !session.revealed) return { text: 'Next: who steals it?' };
    if (verdict.judged || steal) {
      // (A sheet or the scores put up over it: the blue button puts that away first, so this says so too.)
      const o = app.live.overlay?.kind;
      const away = o === 'sheet' ? 'the sheet' : o === 'scoreboard' ? 'the standings' : '';
      return {
        text: away
          ? `Next: Next ▶ puts ${away} away (the blue button${keyNote('N', ', or ')}), then ${thenLabel}`
          : `Next: ${thenLabel} (the blue button${keyNote('N', ', or ')})`,
      };
    }
    if (handStep) {
      if (unsentToGo.length && clockRuns)
        return toCopy.length
          ? { text: `Countdown running: 📋 copy cards for ${noun}s without a phone, then 📤 Send the cards`, short: 'Countdown running: 📋 Copy, then 📤 Send' }
          : { text: 'Countdown running: 📤 Send the cards' };
      if (unsentToGo.length)
        return toCopy.length
          ? { text: `Next: 📋 copy cards for ${noun}s without a phone, then 📤 Send and start`, short: 'Next: 📋 Copy, then 📤 Send' }
          : { text: 'Next: 📤 Send and start' };
      // (Each 📋 pressed: the clock is next, and a click on the stage starts it.)
      if (toCopy.length && !toCopy.every(({ card }) => copied(card)))
        return { text: `Next: 📋 copy each card to its ${noun}, then ⏱️ Start the countdown`, short: 'Next: 📋 Copy, then ⏱️ Start' };
      return toCopy.length
        ? { text: 'Next: ⏱️ Start the countdown (the cards are copied)', short: 'Next: ⏱️ Start the countdown' }
        : { text: 'Next: ⏱️ Start the countdown' };
    }
    // (The verdict due: ✔ Got it and ✘ Missed an equal pair at the foot, neither blue, the keys where they were.)
    // (Each for themselves: the foot has the others' chips, not a ✔ Got it, until one is marked.)
    if (answering) return { text: `${name(answering)} is answering: ✔ got it (Enter) or ✘ wrong guess (Shift+Enter)` };
    // (Teams, one of the picker's own team describing to the rest: the room locks out by seat, so that play is marked by
    // hand: partnerBuzz is null.)
    if (guessOn(s) && describer(s) && buzzerOn(game.settings)) return { text: 'Your team’s describer shares its buzzer: mark who got it' };
    if (rivals && !rivalWon) return { text: `${app.live.timer?.expired ? 'Time’s up: who' : 'Who'} got it first? Click them (✘ Missed if nobody)` };
    return { text: app.live.timer?.expired ? 'Time’s up: did they get it?' : 'Did they get it? ✔ Got it or ✘ Missed' };
  });

  // The stage's menu: the box's steps as they are here (who picked it, the wheel, the partner, the question; the cards'
  // step and the verdict), then ⇄ Swap. Names and parts only: never a card's words.
  offerMenu('partner', () => {
    if (!session.partner) return [];
    const out: StageItem[] = [];
    const swapItem: StageItem[] = raceOn(s) ? [] : [{ label: '⇄ Swap', disabled: roles.solo || verdict.judged, onclick: () => void swap() }];
    if (s.stage === 'pick') {
      if (!picker)
        return session.players.map((p, i) => ({
          id: `picker:${p.id}`,
          label: `★ ${p.name} picked it`,
          keys: i < 9 ? String(i + 1) : undefined,
          onclick: () => choosePicker(p.id),
        }));
      // (As in the box: the wheel first, then the people on the team to describe, while the team plays it.)
      if (sidesOn(s)) {
        // Sides: the wheel while it's wanted, then each player as their chip does.
        if (pickStep && s.sides !== 'everyone') out.push(stepItem(pickStep, 'spin'));
        for (const p of session.players) {
          if (p.id === s.pickerId) continue;
          const n = session.players.indexOf(p) + 1;
          out.push({
            id: `side:${p.id}`,
            label: sideMoveLabel(s, p.id, p.name, name(s.pickerId)),
            // (Their number while it does this: not while the wheel turns.)
            keys: n && n <= 9 && !spinning ? String(n) : undefined,
            disabled: spinning,
            onclick: () => chooseSide(p.id),
          });
        }
        out.push(...swapItem);
        return out;
      }
      if (!s.partnerId && pickStep) out.push(stepItem(pickStep, 'spin'));
      else if (candidates.length && !sameTeamOn) out.push(stepItem(againStep, 'spin'));
      if (sameTeamOn && people.length > 1) out.push(stepItem(member || !pickStep ? memberAgain : pickStep, 'describer'));
      for (const p of candidates) {
        const n = session.players.indexOf(p) + 1;
        out.push({
          id: `partner:${p.id}`,
          label: partnerChoiceLabel(p.name, p.id === s.pickerId),
          // (Their number while it does this: not while the wheel turns, nor for the partner already.)
          keys: n && n <= 9 && !spinning && s.partnerId !== p.id ? String(n) : undefined,
          disabled: spinning || s.partnerId === p.id,
          onclick: () => choosePartner(p.id),
        });
      }
      out.push(...swapItem);
      return out;
    }
    if (handStep) out.push(stepItem(handStep, 'hand'));
    const off = verdict.judged || !!steal;
    // (Someone answering: ✔ they got it, ✘ they guessed wrong.)
    const a = answering;
    if (a && !(rivalsOn(s) && rivalPart(s) === 'giver'))
      out.push({ id: `got:${a}`, label: `✔ ${name(a)} got it`, disabled: off, onclick: () => onjudge(true, a) });
    if (a) out.push({ id: `wrong:${a}`, label: `✘ ${name(a)} guessed wrong`, disabled: off, onclick: () => onwrong(a) });
    // (Each for themselves: ✔ for each of the others who can still get it, by name.)
    if (rivals && !(a && !(rivalsOn(s) && rivalPart(s) === 'giver')))
      for (const id of rivalsOpen) out.push({ id: `got:${id}`, label: `✔ ${name(id)} got it`, disabled: off, onclick: () => onjudge(true, id) });
    if ((!rivals || rivalWon) && !a)
      out.push({ id: 'got', label: VERBS.gotIt.label, keys: judgeKeys ? 'Enter' : undefined, disabled: off, onclick: () => onjudge(true) });
    out.push(
      { id: 'missed', label: VERBS.missed.label, keys: judgeKeys ? 'Shift+Enter' : undefined, disabled: off, onclick: () => onjudge(false) },
      ...swapItem,
    );
    return out;
  });
</script>

{#snippet chip(id: Id, on: boolean, label: string, onclick: (e: MouseEvent) => void, disabled = false, title = '', key = 0, nophone = false)}
  {@const p = byId[id]}
  <button
    class="chip"
    style:border-color={p?.color}
    style:background={on ? p?.color : undefined}
    style:color={on ? textOn(p?.color ?? '#888') : undefined}
    aria-pressed={on}
    aria-label={label}
    {disabled}
    title={title || undefined}
    data-player-id={id}
    {onclick}
  >
    {#if key && key <= 9}<span class="key">{key}</span>{/if}{p?.name}{#if on}&nbsp;✓{/if}{#if partOf(id)}<span class="part">{partOf(id)}</span
      >{/if}{#if nophone}<span class="part" aria-hidden="true">📵</span>{/if}
  </button>
{/snippet}

<!-- Teams: one person on the picker's team (the describer, spec §10.2), in the team's colour. -->
{#snippet personChip(text: string, on: boolean, label: string, onclick: (e: MouseEvent) => void, disabled = false, part = '', title = '')}
  {@const c = picker?.color ?? '#888'}
  <button
    class="chip"
    style:border-color={c}
    style:background={on ? c : undefined}
    style:color={on ? textOn(c) : undefined}
    aria-pressed={on}
    aria-label={label}
    {disabled}
    title={title || undefined}
    data-player-id={s.pickerId}
    {onclick}
  >
    {text}{#if on}&nbsp;✓{/if}{#if part}<span class="part">{part}</span>{/if}
  </button>
{/snippet}

{#snippet filesRow()}
  {#if filesLine}
    <div class="row small" data-partner-files>
      <span class:warn={!filesOn}>{filesLine.text}</span>
      {#if filesLine.ready}
        <button
          class="small"
          onclick={getReady}
          title="Puts the cards’ pictures and videos in the buzzer room now, so sending is instant. No phone gets them until you send their card."
          >⇡ Get it ready now</button
        >
      {/if}
    </div>
  {/if}
{/snippet}

<!-- The box's first line: what to do next, in plain words. -->
{#snippet firstLine()}
  {#if nextLine}<span class="next-line" class:warn={nextLine.warn} class:short={!!nextLine.short} title={nextLine.text} data-partner-next
      >{nextLine.short ?? nextLine.text}</span
    >{/if}
{/snippet}

{#snippet parts()}
  {@const partsText = `${roles.solo && !(sameTeamOn && (member || people.length > 1)) ? '🎯' : G.icon} ${partsSaid.replace(' · ', ' · 🎯 ')}`}
  <span class="parts" data-partner-parts title={partsText}>{partsText}</span>
  {#if !raceOn(s)}<button
      class="small ghost"
      onclick={swap}
      disabled={roles.solo || verdict.judged}
      title={roles.solo
        ? 'Solo: one player plays both parts'
        : verdict.judged
          ? 'It’s judged: undo that first (Ctrl+Z) to change the parts'
          : rivalsOn(s)
            ? `Turn the parts round: ${name(s.pickerId)} becomes the ${lowerWord(words[s.giver === 'picker' ? 'guesser' : 'giver'])}, and the others each the ${lowerWord(words[rivalPart(s) === 'giver' ? 'guesser' : 'giver'])}, each for themselves`
            : `Turn the parts round: the ${lowerWord(words.giver)} becomes the ${lowerWord(words.guesser)} (the cards that follow a part go with it, and so do the points)`}
      >⇄ Swap</button
    >{/if}
{/snippet}

<div class="partner" data-partner-panel>
  {#if s.stage === 'pick'}
    <div class="row">
      <b>🤝 Partner clue!</b>
      {#if picker}
        <span>{picker.name} picked it.</span>
        <button
          class="ghost small"
          aria-haspopup="menu"
          onclick={pickerMenu}
          disabled={!!wheel}
          title={wheel ? 'Close the wheel first' : VERBS.pickerChange.title}>{VERBS.pickerChange.label}</button
        >
      {/if}
      {@render firstLine()}
    </div>
    {#if !picker}
      <div class="row">
        {#each session.players as p, i (p.id)}
          {@render chip(
            p.id,
            false,
            `${p.name} picked it`,
            guarded(`pick:${p.id}`, () => choosePicker(p.id), true),
            false,
            i < 9 ? `Key ${i + 1}` : '',
            i + 1,
          )}
        {/each}
      </div>
    {:else}
      {#if sidesOn(s)}
        <!-- Sides (several to a part): the wheel picks partners until there are enough (partners picked); each player's
             chip puts them on a side or takes them off (teams: neither, the other side, the picker's side, neither). -->
        <div class="row" data-partner-sides>
          {#if pickStep && s.sides !== 'everyone'}<StepButton step={pickStep} ring={ring === 'partnerspin'} />{/if}
          <span class="muted"
            >{s.sides === 'teams'
              ? 'Make the teams (each press: the other side, then theirs, then out):'
              : s.sides === 'everyone'
                ? s.rivals
                  ? 'Each for themselves (press to leave one out):'
                  : 'Against everyone (press to leave one out):'
                : `${s.rivals ? (rivalPart(s) === 'guesser' ? 'Racers' : 'Each for themselves') : 'Partners'} (${sideIds(s).partner.length} of ${s.sideCount ?? 2}), or choose:`}</span
          >
          {#each session.players as p, i (p.id)}
            {#if p.id !== picker.id}
              {@const where = sideOf(s, p.id)}
              {@render chip(
                p.id,
                !!where,
                `${p.name}: ${where === 'picker' ? `on ${picker.name}’s side` : where === 'partner' ? 'on the other side' : 'not playing it'}`,
                guarded(`side:${p.id}`, () => chooseSide(p.id)),
                spinning,
                spinning
                  ? 'Still spinning'
                  : `${i < 9 ? `Key ${i + 1}: ` : ''}${where === 'picker' ? `on ${picker.name}’s side` : where === 'partner' ? 'on the other side' : 'not playing it'}`,
                i + 1,
              )}
            {/if}
          {/each}
        </div>
        <div class="row small" data-partner-sides-line><span>{sidesText(session, s)}{raceOn(s) ? ' · a race: nobody describes' : ''}</span></div>
      {:else}
        <!-- The partner: the wheel first, in front of the players it's an alternative to (↻ Spin again in its place once
           there's a partner), then the players to choose from by hand. -->
        <div class="row" data-partner-row>
          <span class="muted">Partner:</span>
          {#if !s.partnerId && pickStep}
            <StepButton step={pickStep} ring={ring === 'partnerspin'} />
          {:else if candidates.length && !sameTeamOn}
            <StepButton step={againStep} />
          {/if}
          <span class="muted">or choose:</span>
          {#each session.players as p, i (p.id)}
            {@const off = p.id === picker.id && !s.includePicker}
            {@render chip(
              p.id,
              s.partnerId === p.id,
              `${p.name} is the partner`,
              guarded(`partner:${p.id}`, () => choosePartner(p.id)),
              spinning || off,
              off
                ? `${p.name} picked it: tick “${p.name} can be on the wheel” to make it Solo`
                : spinning
                  ? 'Still spinning'
                  : i < 9
                    ? `Key ${i + 1}: overrule the wheel`
                    : '',
              i + 1,
            )}
          {/each}
          <label
            class="check small"
            title={wheel
              ? 'Close the wheel first (✎ Edit wheel puts them on it for one spin)'
              : 'Put the player who picked it on the partner wheel too: if it lands on them, they play it alone (Solo)'}
          >
            <input type="checkbox" checked={!!s.includePicker} disabled={!!wheel} onchange={(e) => includePicker(e.currentTarget.checked)} />
            {picker.name} can be on the wheel <span class="muted">(alone if it lands on them)</span>
          </label>
        </div>
      {/if}
      {#if noun === 'team' && cardsOn && !sidesOn(s)}
        <!-- Teams: the picker's own team plays it, one of them describing to the rest (spec §10.2): the describer's wheel
             first, in front of the people to choose from. -->
        <div class="row" data-partner-same>
          <label
            class="check small"
            title={wheel
              ? 'Close the wheel first'
              : `${picker.name} plays it: one person on it is the ${lowerWord(words.giver)} for the rest, chosen by a wheel of the people on it (one award to the team)`}
          >
            <input type="checkbox" checked={sameTeamOn} disabled={!!wheel} onchange={(e) => setSameTeam(e.currentTarget.checked)} />
            Partner from the same team
          </label>
          {#if sameTeamOn && people.length > 1}
            <span class="muted small">Who {G.verb}:</span>
            <StepButton step={member || !pickStep ? memberAgain : pickStep} ring={!member && !!pickStep && ring === 'describerspin'} />
            <span class="muted small">or choose:</span>
            {#each people as m (m.id)}
              {@render personChip(
                m.name,
                member?.id === m.id,
                `${m.name} is the ${lowerWord(words.giver)}`,
                guarded(`member:${m.id}`, () => chooseMember(m.id)),
                spinning,
                '',
                spinning ? 'Still spinning' : `${m.name} is the ${lowerWord(words.giver)} for the rest of ${picker.name}`,
              )}
            {/each}
            {#if member && !memberHere}<span class="warn small">{member.name} isn’t on {picker.name} here any more: choose again</span>{/if}
          {:else if sameTeamOn}
            <span class="warn small" data-partner-nobody
              >{picker.name} has {people.length ? 'one phone' : 'no phone'} here: {nobodyTo} (it plays Solo; untick to play team against team)</span
            >
          {/if}
        </div>
      {/if}
    {/if}
    <div class="row">
      {@render parts()}
      {#if !cards.length}
        <!-- (On the same line: one line less in the box, which a laptop's panel needs.) -->
        <span class="muted small" data-partner-cards
          >🤫 No cards on this clue: {autoClock ? 'the question starts the countdown' : 'start the countdown yourself (T) once the question is up'}.</span
        >
      {/if}
    </div>
    {#if cards.length}
      <!-- The cards, who each goes to, how they reach them and their files: one quiet line, open on a click (or by itself
           when there's something to see first), remembered on this computer. -->
      <details class="cardsfold" bind:open={() => cardsOpen, setCardsOpen} data-partner-cards-fold>
        <summary class="muted small" class:warn={cardsGist.problem}>🤫 {cards.length} card{cards.length === 1 ? '' : 's'} · {cardsGist.text}</summary>
        <div class="row small" data-partner-cards>
          {#each cards as card, i (card.id)}{i ? ' · ' : ''}{clueCardName(card, i)} → {recipientsText(session, s, rules, card)}{/each}
        </div>
        <span class="muted small" data-partner-readiness>{readiness}</span>
        {@render filesRow()}
      </details>
    {/if}
  {:else}
    <div class="row">
      {#if cards.length && !verdict.judged}
        <!-- (How to hand them out is its tooltip: in one window, a row less keeps the judge row in view with six cards.) -->
        <b
          title={cardsOn
            ? `📤 Send each card to its ${noun}s’ phones (📋 copy it to anyone without one). The points follow the parts, not the cards.`
            : `📋 Copy each card to its ${noun}s (paste it in a DM): phones only show who plays. The points follow the parts, not the cards.`}
          >{VERBS.handOut.label}</b
        >
      {:else}
        <b>🤝 Partner clue</b>
      {/if}
      {@render firstLine()}
      {@render parts()}
      <!-- (Sides are set on PARTNER UP!: once the question is up, who plays it stays.) -->
      {#if !sidesOn(s)}<button
          class="ghost small"
          aria-haspopup="menu"
          onclick={partnerMenu}
          disabled={verdict.judged}
          title={verdict.judged ? 'It’s judged: undo that first (Ctrl+Z) to choose another partner' : VERBS.partnerChange.title}
          >{VERBS.partnerChange.label}</button
        >{/if}
    </div>
    {#if verdict.judged}
      <!-- Judged: the list closes to one line a card (who it went to, and seen). An Undo opens it again. -->
      {#each cards as card, i (card.id)}
        {@const out = cardSends(session, s, card.id).length > 0}
        <div class="row small" data-card={i + 1}>
          {clueCardName(card, i)} → {out
            ? sentTo(session, s, card.id)
                .map((t) => toName(session, t))
                .join(', ')
            : recipientsText(session, s, rules, card)}{#if out && seenBy(card).length}{' '}✓ seen{/if}
          {#if out}<button
              class="ghost small"
              onclick={() => ontakeback(card.id)}
              aria-label="Take {clueCardWords(card, i)} back"
              title="Takes it off the phones it went to">↩ Take back</button
            >{/if}
        </div>
      {/each}
    {:else if cards.length}
      <!-- (Three rows show; more scroll, so the judge row stays in view with up to six cards.) -->
      <div class="cardlist">
        {#each cards as card, i (card.id)}
          {@const n = i + 1}
          {@const w = clueCardWords(card, i)}
          {@const W = clueCardWords(card, i, true)}
          {@const nm = clueCardName(card, i)}
          {@const to = recipients(card)}
          {@const changed = !!s.deal?.[card.id]}
          {@const pics = cardItems(game, card).some((it) => it.kind === 'picture' || it.kind === 'gif')}
          {@const copyable = !!cardWords(card) || cardLinks(game, card).length > 0}
          {@const st = cardsOn ? sendState(session, s, card) : 'unsent'}
          {@const state = cardsOn ? rowState(card) : null}
          {@const left = cardsOn ? leftOf(card) : ''}
          {@const slow = slowOf(card)}
          <!-- (📋 when a player it goes to has no phone here, or the room can't put cards on phones.) -->
          {@const copying = !cardsOn || to.some((t) => !hasPhone(t.seat))}
          <!-- (While the cards are handed out, its 📋 at the box's foot is the one: the row leaves it out, so no card has
               two. Its words there, else its picture.) -->
          {@const atFoot = !toCopy.some((x) => x.card.id === card.id) ? null : copyable ? 'words' : pics && canCopyPicture ? 'picture' : null}
          {@const sentNow = st === 'unsent' ? [] : sentSeats(session, s, card.id)}
          {@const seenNow = st === 'unsent' ? [] : seenBy(card)}
          <!-- One row a card: what's on it (counted), who gets it, how it stands on their phones, and its buttons. Its
               state is in its name, and each chip's, for a screen reader. -->
          <div
            class="row card"
            data-card={n}
            role="group"
            aria-label={`${W}: ${state ? state.text : cardsOn ? 'not sent' : recipientsText(session, s, rules, card)}`}
          >
            <b class="cname" title={nm}>{nm}</b>
            <span class="muted small">· {cardSummary(game, card)}</span>
            <span aria-hidden="true">→</span>
            {#if memberTo && member}
              {@render personChip(
                member.name,
                has(to, memberTo),
                `${W} to ${member.name}${seenNow.includes(memberTo.seat) && sentTo(session, s, card.id).some((t) => t.member?.id === member.id) ? ', seen' : sentTo(session, s, card.id).some((t) => t.member?.id === member.id) ? ', sent' : ''}`,
                () => toggle(card, memberTo),
                false,
                lowerWord(words.giver),
                `Only ${member.name}’s phone gets it`,
              )}
            {/if}
            {#each session.players as p (p.id)}
              {@const nophone = cardsOn && !hasPhone(p.id)}
              {@const t = seatTo(p.id)}
              {@const how = seenNow.includes(p.id) ? ', seen' : sentNow.includes(p.id) ? ', sent' : ''}
              {@render chip(
                p.id,
                has(to, t),
                `${W} to ${t.except ? `the rest of ${p.name}` : p.name}${nophone ? ' (no phone here)' : ''}${how}`,
                () => toggle(card, t),
                false,
                nophone
                  ? `${p.name} has no phone here: copy the card to ${noun === 'team' ? 'the team' : 'them'} (📋), or show it in the 🪟 card window`
                  : t.except
                    ? `Every phone on ${p.name} but ${member?.name ?? 'the describer'}’s gets it`
                    : noun === 'team'
                      ? `Every phone on ${p.name} gets it (everyone on the team sees it)`
                      : '',
                0,
                nophone,
              )}
            {/each}
            {#if others.length}
              <button
                class="chip ghost"
                aria-pressed={others.every((id) => has(to, seatTo(id)))}
                onclick={() => everyoneElse(card)}
                aria-label="{W} to everyone else">Everyone else</button
              >
            {/if}
            <button class="chip ghost" aria-pressed={!to.length} onclick={() => setRecipients(session, s, card, [])} aria-label="{W} to nobody">Nobody</button>
            {#if !to.length}<span class="muted small">nobody yet</span>{/if}
            {#if changed}
              <span class="muted small">(changed)</span>
              <button
                class="ghost small"
                onclick={() => resetRecipients(s, card.id)}
                title="Back to who it goes to by default: {goesToLabel(rules, card.to, false)}"
                aria-label="{W}: back to {goesToLabel(rules, card.to, false)}">↺</button
              >
            {/if}
            {#if state}<span class="small" class:warn={state.warn} data-card-state>{state.text}</span>{/if}
            <span class="spacer"></span>
            {#if cardsOn}
              {#if st === 'unsent'}
                {@const full = to.length > 0 && sendFull(card)}
                <button
                  class="small"
                  onclick={() => sendOne(card, n)}
                  disabled={!to.length || full}
                  aria-label="Send {w}"
                  title={full
                    ? cardsFullText(game, session, sendGo(card))
                    : to.length
                      ? `Sends it to ${to.map((t) => toName(session, t)).join(', ')} now (the countdown doesn’t start)`
                      : 'Choose who gets it first'}>📤 Send</button
                >
              {:else}
                {#if st === 'changed'}
                  {@const full = changesFull(card)}
                  <button
                    class="small"
                    onclick={() => changes(card, n)}
                    disabled={full}
                    aria-label="Send {w}’s changes"
                    title={full ? cardsFullText(game, session, changesGo(card)) : 'Sends it to whoever you added, and takes it back from whoever you took off'}
                    >📤 Send changes</button
                  >
                {:else}
                  <button
                    class="small"
                    onclick={() => again(card, n)}
                    aria-label="Send {w} again"
                    title="Sends it again under a new id: a phone that came late (a player on a new phone) gets it too, with what’s on the card now"
                    >↻ Send again</button
                  >
                {/if}
                <button class="ghost small" onclick={() => ontakeback(card.id)} aria-label="Take {w} back" title="Takes it off every phone it went to"
                  >↩ Take back</button
                >
              {/if}
            {:else if inWindow(card)}
              {@const shown = inWindow(card)!}
              <span class="small" data-card-state>· in the 🪟 card window ({sentToTextOf(shown.to)})</span>
              <button class="ghost small" onclick={() => oncardtakeback(shown.id)} aria-label="Take {w} back" title="Takes it out of the 🪟 card window"
                >↩ Take back</button
              >
            {:else if windowSeat(to)}
              {@const seat = windowSeat(to)!}
              <button
                class="small"
                onclick={() => showInWindow(card, n, seat)}
                aria-label="Show {w} to {name(seat)}"
                title="Shows it in the 🪟 card window, to {name(seat)} alone, until the tile closes">🪟 Show {name(seat)}</button
              >
            {/if}
            {#if copying && !atFoot}
              {@const done = !!to.length && copyable && copied(card)}
              <button
                class="small"
                class:copied={done}
                data-copied={done || undefined}
                onclick={() => copyWords(card, n)}
                disabled={!to.length || !copyable}
                title={!to.length
                  ? 'Choose who gets it first'
                  : copyable
                    ? copyTip(card, `Copies “For ${to.map((t) => toName(session, t)).join(', ')} only…” with the card’s words and links, to paste in a DM`)
                    : 'This card has no words or links: 📋 Copy picture'}>📋 Copy words</button
              >
            {/if}
            {#if pics && canCopyPicture && (copying || !!left) && atFoot !== 'picture'}
              {@const done = !!to.length && !copyable && copied(card)}
              <button
                class="small"
                class:copied={done}
                data-copied={done || undefined}
                onclick={() => copyPicture(card, n)}
                disabled={!to.length}
                title={to.length ? copyTip(card, 'Copies the card’s picture, to paste in a DM') : 'Choose who gets it first'}>📋 Copy picture</button
              >
            {/if}
          </div>
          <!-- (🗜 Make smaller: the files of it that are big, or too big for the buzzer server, made smaller for phones.) -->
          {#if left}<div class="small warn left"><span data-card-left={n}>{left}</span><ShrinkButton {game} items={phoneOf(card).items} which="big" /></div
            >{/if}
          {#if slow}<div class="small muted"><span data-card-slow={n}>{slow}</span><ShrinkButton {game} items={phoneOf(card).items} which="slow" /></div>{/if}
        {/each}
      </div>
      {#if fullGo}<div class="small warn" data-cards-full>{cardsFullText(game, session, fullGo)}</div>{/if}
    {/if}
    {#if cards.length && !verdict.judged}
      {#if older}<span class="muted small" data-partner-readiness>{readiness}</span>{/if}
      {@render filesRow()}
    {/if}
    <!-- The guesses typed on phones: the ✍ answers box every typed answer has (who is in, still typing, or with no phone;
         the words in one window only while the answer is up, hidden again with it), headed in the guesser's word. No
         ✔ / ✘ on its rows: the verdict is the foot's. -->
    {#if guessSeats.length}
      <div data-partner-answers>
        <AnswersHost
          {session}
          {dual}
          players={guessSeats}
          asGiven
          answers={guessed}
          title="✍ {partHeading(rules, 'guesser', guessSeats.length > 1)}"
          phones={answerPhones}
          teams={buzzerOn(game.settings) && teamsOn(game.settings)}
          open={!session.revealed && !verdict.judged}
          closed={guessClosed}
          answerUp={!!session.revealed}
          wordsUp={!!session.revealed}
          neverLocks
        />
      </div>
    {/if}
    <!-- The box's foot, in view as the rows above scroll: ✔ Got it / ✘ Missed, quiet until the clock runs, with what each
         gives (a click judges while handing out the cards too; the keys wait for the countdown), and while the cards are
         handed out, the next step at its right end (📋 for the cards to copy by hand, then 📤 Send and start or ⏱️ Start
         the countdown): when it goes, nothing moves into its place, so a second click there never judges. Judged, the line
         reads the marks; an Undo brings the buttons back. (Clicked, they go off: partnerJudge, in partner.svelte.ts, gives the keys to the
         main button.) A steal's row takes its place, its marks first: the players list above keeps its room, the
         stealers' quick buttons in view. -->
    {#if !steal}
      <div class="row judge foot" class:oneline={!!answering && !(rivalsOn(s) && rivalPart(s) === 'giver')} data-partner-judge data-partner-foot>
        {#if answering && !(rivalsOn(s) && rivalPart(s) === 'giver')}
          <!-- The guessers buzz in: one is answering (their buzz, or their number): ✔ they got it, ✘ a wrong guess (theirs
               alone), or ✘ Missed for nobody getting it. Names and points only. -->
          <span class="small" data-partner-answering>{name(answering)} is answering:</span>
          <button class="good" onclick={guarded(`got:${answering}`, () => onjudge(true, answering!))} data-judge-right title="{name(answering)} got it (Enter)"
            >✔ {name(answering)} got it{' '}<kbd aria-hidden="true">⏎</kbd></button
          >
          <span class="small shares" data-judge-got>{answerShares(answering)}</span>
          <button
            class="bad"
            onclick={guarded(`wrong:${answering}`, () => onwrong(answering!))}
            data-judge-wrong
            title="{name(answering)} guessed wrong: only they lose it, and they can’t guess again (Shift+Enter)"
            >✘ Wrong guess{' '}<kbd aria-hidden="true">⇧⏎</kbd></button
          >
          <span class="small shares" data-judge-wrong-shares>{wrongShares(answering)}</span>
        {:else if rivals && !verdict.judged}
          <!-- Each for themselves (or a race, or only whoever answered scores): who got it (a press, or their number and
               Enter): they alone score. In a race, the picker's side first, then the other side. -->
          {#if buzzWords}<span class="small buzzwords" data-partner-buzzers title={buzzWords}>{buzzWords}</span>{/if}
          {#if answering}
            <span class="small" data-partner-answering>{name(answering)} is answering:</span>
            <span class="small" data-partner-who>whose clue got it?</span>
          {:else}
            <span class="small" data-partner-who>Who got it?</span>
          {/if}
          {#each rivalsOpen as id, k (id)}
            {@const i = session.players.findIndex((p) => p.id === id)}
            {#if raceOn(s) && k > 0 && sideIds(s).partner.includes(id) && !sideIds(s).partner.includes(rivalsOpen[k - 1])}<span class="small muted">vs</span
              >{/if}
            {@render chip(
              id,
              selected.includes(id),
              `${name(id)} got it`,
              guarded(`got:${id}`, () => onjudge(true, id)),
              false,
              guess
                ? `${i >= 0 && i < 9 ? `Key ${i + 1}, then Enter: ` : ''}${name(id)} got it · Shift+Enter: ${name(id)} guessed wrong`
                : `${i >= 0 && i < 9 ? `Key ${i + 1}, then Enter: ` : ''}${name(id)} got it (the rest of them 0)`,
              i + 1,
            )}
          {/each}
          <span class="small shares" data-judge-got>{winnerShares}</span>
          {#if answering}
            <button
              class="bad"
              onclick={guarded(`wrong:${answering}`, () => onwrong(answering!))}
              data-judge-wrong
              title="{name(answering)} guessed wrong (Shift+Enter)">✘ Wrong guess{' '}<kbd aria-hidden="true">⇧⏎</kbd></button
            >
            <span class="small shares" data-judge-wrong-shares>{wrongShares(answering)}</span>
          {/if}
          {#if rivalWon}
            <button
              class="good"
              onclick={guarded('got', () => onjudge(true))}
              title="{nameList(getters.filter((id) => marks[id]?.right).map(name))} got it: the rest of them 0 (Enter)">✔ Got it</button
            >
          {/if}
        {:else}
          {#if buzzWords}<span class="small buzzwords" data-partner-buzzers title={buzzWords}>{buzzWords}</span>{/if}
          <button
            class:good={!handStep}
            class:ghost={!!handStep}
            onclick={guarded('got', () => onjudge(true))}
            disabled={verdict.judged}
            title={verdict.judged ? 'Judged: Ctrl+Z takes it back' : judgeKeys ? 'Enter (nobody picked)' : 'Scores both now (Enter starts the countdown first)'}
            >✔ Got it{#if judgeKeys}{' '}<kbd aria-hidden="true">⏎</kbd>{/if}</button
          >
          {#if !verdict.judged}<span class="small shares" data-judge-got>{sharesText(gotShares, name, sym, worthHidden)}{already}</span>{/if}
        {/if}
        <!-- (Every guesser passed: it wears the ring, the check's next step.) -->
        <button
          class:bad={!handStep && !answering}
          class:ghost={!!handStep || !!answering}
          class:ring={ring === 'partnermissed' && !answering}
          data-partner-missed
          onclick={guarded('missed', () => onjudge(false))}
          disabled={verdict.judged}
          title={verdict.judged
            ? 'Judged: Ctrl+Z takes it back'
            : answering
              ? 'Nobody got it: everyone not judged yet gets their missed share (pick nobody, then Shift+Enter)'
              : judgeKeys
                ? 'Shift+Enter (nobody picked)'
                : 'Scores both now'}
          >✘ Missed{#if judgeKeys && !answering}{' '}<kbd aria-hidden="true">⇧⏎</kbd>{/if}</button
        >
        {#if verdict.judged}
          <span class="small" data-judged>Judged: {marksText(s, marks, name, sym)}</span>
        {:else if !answering}
          <span class="small shares" data-judge-missed>{sharesText(missShares, name, sym, worthHidden)}{already}</span>
        {/if}
        {#if handStep}
          <span class="end">
            {#each toCopy as { card, i } (card.id)}
              {@const W = clueCardWords(card, i, true)}
              {@const done = copied(card)}
              {#if cardWords(card) || cardLinks(game, card).length}
                <button
                  class="small"
                  class:copied={done}
                  data-copied={done || undefined}
                  onclick={() => copyWords(card, i + 1)}
                  aria-label="Copy {W}’s words{done ? ' (copied)' : ''}"
                  title={copyTip(
                    card,
                    `Copies “For ${recipients(card)
                      .map((t) => toName(session, t))
                      .join(', ')} only…” with the card’s words and links, to paste in a DM`,
                  )}>📋 {toCopy.length > 1 ? clueCardName(card, i) : 'Copy words'}</button
                >
              {:else if canCopyPicture && cardItems(game, card).some((it) => it.kind === 'picture' || it.kind === 'gif')}
                <button
                  class="small"
                  class:copied={done}
                  data-copied={done || undefined}
                  onclick={() => copyPicture(card, i + 1)}
                  aria-label="Copy {W}’s picture{done ? ' (copied)' : ''}"
                  title={copyTip(card, 'Copies the card’s picture, to paste in a DM')}>📋 {toCopy.length > 1 ? clueCardName(card, i) : 'Copy picture'}</button
                >
              {/if}
            {/each}
            <StepButton step={handStep} ring={ring === 'handout'} />
          </span>
        {/if}
      </div>
    {:else}
      <!-- Steal on a miss: the others answer it as any clue (the buzzers open for them; the host can pick who). Each
           steal is its own step, as any award; an Undo of ✘ Missed closes the steal. -->
      <div class="row small steal foot" data-partner-steal data-partner-foot>
        <span data-judged>Judged: {marksText(s, marks, name, sym)} ·</span>
        {#if steal.by}
          <b>🔔 {name(steal.by)} stole it</b>
        {:else if session.revealed}
          <span class="muted">🔔 Nobody stole it</span>
        {:else if !stealLeft.length}
          <span class="muted">🔔 Nobody stole it: everyone missed ({thenLabel})</span>
        {:else}
          <b>🔔 Steal!</b>
          <span>{buzzerOn(game.settings) ? 'The others can buzz in, or choose who:' : 'Who steals it?'}</span>
          {#each stealers as p (p.id)}
            {@const missed = !!marks[p.id] && !marks[p.id].right}
            {@const i = session.players.indexOf(p)}
            {@render chip(
              p.id,
              selected.includes(p.id),
              `${p.name} steals it`,
              () => onpick(p.id),
              missed,
              missed ? `${p.name} missed the steal` : i < 9 ? `Key ${i + 1}: ${p.name} answers it` : `${p.name} answers it`,
              i + 1,
            )}
          {/each}
          {@const pts = worthHidden ? '?' : formatPoints(value, sym)}
          <span class="muted">Enter: right +{pts} · Shift+Enter: wrong −{pts}</span>
        {/if}
      </div>
    {/if}
  {/if}
</div>

<style>
  .partner {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    border: 1px solid #2bb673;
    border-radius: 8px;
    background: rgba(43, 182, 115, 0.1);
  }
  .cardlist {
    display: flex;
    flex-direction: column;
    gap: 6px;
    /* (Three rows, and a sliver of the next to show there are more.) */
    max-height: 100px;
    overflow-y: auto;
  }
  .card {
    padding-top: 4px;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
  }
  /* (A long name is cut: the tooltip has it whole.) */
  .cname {
    max-width: 22ch;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chip {
    border-width: 2px;
    padding: 2px 8px;
    font-size: 12px;
  }
  .chip.ghost {
    border-style: dashed;
  }
  .key {
    font-size: 12px;
    opacity: 0.7;
    margin-right: 4px;
  }
  .part {
    margin-left: 4px;
    font-size: 12px;
    opacity: 0.8;
  }
  .small {
    font-size: 12px;
  }
  .warn {
    color: var(--warn);
  }
  /* The box's foot (its next step, ✔ / ✘, a steal), set off from the rows above it. */
  .foot {
    padding-top: 4px;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
  }
  /* What to do next: the box's first line. One line, cut short (the whole line is in its tooltip), taking the row's room
     left: its row stays one line, a row less for the card rows under it (in one window on a laptop they scroll above
     the foot, which says "▾ more" while they go on). */
  .next-line {
    font-weight: 600;
    flex: 1000 1 0;
    min-width: 0;
    max-width: max-content;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  /* (A warning wraps instead: it says how to go on.) */
  .next-line.warn {
    flex: 1 1 auto;
    white-space: normal;
  }
  /* While the cards are handed out it's short, and kept whole: on a laptop who plays which part gives way instead, cut
     short (the names are on the chips, and the whole line in its tooltip). (On a phone the row wraps: it keeps a line.) */
  .next-line.short {
    flex: none;
  }
  @media (min-width: 601px) {
    .row:has(> .next-line.short) > .parts {
      flex: 1 1 0;
      max-width: max-content;
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
  }
  /* The foot's next step, at its right end: when it goes, nothing takes its place. */
  .end {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-left: auto;
  }
  /* (A card's name on its 📋, cut short.) */
  /* A card 📋 copied (for who gets it now): a ✓ after its words, never in place of them. */
  .copied::after {
    content: ' ✓';
    color: var(--good);
  }
  .end button {
    max-width: 22ch;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .steal {
    padding-top: 4px;
  }
  /* PARTNER UP!'s cards, folded: one quiet line, its rows under it when open. */
  .cardsfold > summary {
    cursor: pointer;
    width: fit-content;
  }
  .cardsfold[open] {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .shares {
    margin-right: 8px;
  }
  /* A clue whose guessers buzz in, someone answering (✔ they got it, ✘ Wrong guess, ✘ Missed): the foot keeps one line on a laptop,
     the shares' words giving way (…), never wrapping to a second line. (On a phone the row wraps.) */
  @media (min-width: 601px) {
    .foot.oneline {
      flex-wrap: nowrap;
    }
    .foot.oneline > * {
      flex: none;
    }
    .foot.oneline > .shares {
      flex: 0 1 auto;
      min-width: 2ch;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
  }
  /* Where the buzzers are (a clue whose guessers buzz in): the names give way (…), whole in its tooltip. */
  .buzzwords {
    max-width: 28ch;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
</style>
