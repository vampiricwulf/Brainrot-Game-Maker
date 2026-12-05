<!--
  📺 On stream's settings, what viewers see beyond the game: the “Starting soon” card's words and countdown, the cover
  card's words, the captions on clue screens, the join code's corner, reduce motion. Each change is kept with the game
  (setStream: in the game played and, as one step, in the editor's copy), as GameRules' are, and counts at once (the
  cover's words change on stream while it's up). Before the game it's the pre-game page's 📺 On stream fold, whose first
  line in one window (`pregame`) is 📺 Show the Starting soon card (the card on the stage, for viewers); during it
  (`during`), the foot of the ⚖ Rules window, without the “Starting soon” card (a pre-game screen). Reduce motion is
  this computer's setting (as in ⚙ Settings), not the game's: never a step, so the game screen's Ctrl+Z says so (`onpref`).
-->
<script lang="ts">
  import { app } from '../lib/app.svelte';
  import { prefs, savePrefs } from '../lib/prefs.svelte';
  import { STREAM_MOVES_HINT, streamMovesThoughAsked } from '../lib/motion.svelte';
  import { cardLabel, type SetStream, type StreamSettings } from './streamset';

  let {
    stream,
    setStream,
    rpg = false,
    phones = false,
    dual = false,
    soonMinutes = $bindable(5),
    soonLeft = 0,
    during = false,
    focusWords = false,
    pregame,
    showBtn = $bindable(null),
    onpref,
  }: {
    /** The game's 📺 On stream settings (`settings.stream`, or {}). */
    stream: StreamSettings;
    setStream: SetStream;
    /** The game has RPG rounds: the screen's name caption shows. */
    rpg?: boolean;
    /** Phone buzzers are on: the join code's corner shows. */
    phones?: boolean;
    /** There's an audience window (the cards show there; in one window, on the join screen). */
    dual?: boolean;
    /** Minutes the “Starting soon” card counts down from. */
    soonMinutes?: number;
    /** Seconds left on the “Starting soon” countdown (while there's one). */
    soonLeft?: number;
    /** During the game (⚖ Rules' foot): no “Starting soon” card, its countdown or its words. */
    during?: boolean;
    /** Opened from ⬛'s right-click › ✎ The card's words…: the keys go to the card's words. */
    focusWords?: boolean;
    /** Before the game, in one window: 📺 Show the Starting soon card (`show`: the card on the stage, for viewers). */
    pregame?: { show: () => void };
    /** Its button (the keys come back to it from the card). */
    showBtn?: HTMLButtonElement | null;
    /** One of this computer's settings changed here (Reduce motion on stream): in what words. */
    onpref?: (what: string) => void;
  } = $props();

  /** The ⬛ Be right back card's words, with the keys when they were asked for (focusWords). */
  function wordsFocus(el: HTMLInputElement): void {
    if (!focusWords) return;
    // (After the window is placed: before the window's own focus.)
    queueMicrotask(() => {
      if (!el.isConnected) return;
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'center' });
      el.select();
    });
  }
</script>

<div class="stream-opts">
  {#if !during && pregame}
    <!-- 📺 The Starting soon card on the stage, for viewers (one window: they see this page). -->
    <div class="row show-soon small" data-join-line>
      <button
        class="small"
        bind:this={showBtn}
        onclick={pregame.show}
        title="Viewers see the Starting soon card in the stage's place, as with an audience window (Esc comes back)">📺 Show the Starting soon card</button
      >
      <span class="muted">{phones ? 'The QR code and room code to join, the countdown, who’s playing' : 'The countdown, who’s playing'}</span>
    </div>
  {/if}
  {#if !during}
    <label class="field">
      “Starting soon” card
      <input
        value={stream.soonText ?? ''}
        placeholder="Starting soon…"
        onchange={(e) => setStream('soonText', e.currentTarget.value.trim() || undefined, cardLabel('Starting soon', e.currentTarget.value))}
      />
    </label>
    <div class="field" role="group" aria-labelledby="pregame-soon">
      <span id="pregame-soon">Countdown on the “Starting soon” card</span>
      <div class="row">
        {#if app.live.soonAt}
          <span class="small soon-left" role="timer"
            >{soonLeft ? `Starting in ${Math.floor(soonLeft / 60)}:${String(soonLeft % 60).padStart(2, '0')}` : 'Starting now!'}</span
          >
          <button onclick={() => (app.live.soonAt = undefined)} aria-label="Stop countdown">■ Stop</button>
        {:else}
          <label class="check small">
            <input type="number" min="1" max="120" class="mins" bind:value={soonMinutes} aria-label="Countdown minutes" /> min
          </label>
          <button disabled={!soonMinutes || soonMinutes < 0} onclick={() => (app.live.soonAt = Date.now() + soonMinutes * 60_000)}>▶ Start countdown</button>
        {/if}
      </div>
      {#if !dual}<span class="hint small"
          >The card and its countdown show in the 📺 audience window (in one window: 📺 Show the Starting soon card, just above).</span
        >{/if}
    </div>
  {/if}
  <label class="field">
    ⬛ Be right back card (K)
    <input
      value={stream.coverText ?? ''}
      placeholder="Be right back"
      use:wordsFocus
      data-cover-words
      onchange={(e) => setStream('coverText', e.currentTarget.value.trim() || undefined, cardLabel('Be right back', e.currentTarget.value))}
    />
  </label>
  <span class="hint">The theme's banner picture shows on {during ? 'the card' : 'both cards'}, when there is one.</span>
  <label class="check">
    <input
      type="checkbox"
      checked={!!stream.clueCaption}
      onchange={(e) =>
        setStream('clueCaption', e.currentTarget.checked || undefined, `Category and value caption on clues ${e.currentTarget.checked ? 'on' : 'off'}`)}
    />
    Show the category and value on clue screens (“MEMES · $400”)
  </label>
  <label class="check">
    <input
      type="checkbox"
      checked={!!stream.questionOnAnswer}
      onchange={(e) =>
        setStream('questionOnAnswer', e.currentTarget.checked || undefined, `Question above the answer ${e.currentTarget.checked ? 'on' : 'off'}`)}
    />
    Show the question above the answer (in a band over the answer slide, which is drawn a little smaller)
  </label>
  {#if rpg}
    <label class="check">
      <input
        type="checkbox"
        checked={!!stream.placeCaption}
        onchange={(e) =>
          setStream('placeCaption', e.currentTarget.checked || undefined, `Screen name caption in RPG rounds ${e.currentTarget.checked ? 'on' : 'off'}`)}
      />
      Show the screen's name in RPG rounds
    </label>
  {/if}
  {#if phones}
    <label class="check">
      <input
        type="checkbox"
        checked={!stream.hideJoinCode}
        onchange={(e) =>
          setStream(
            'hideJoinCode',
            e.currentTarget.checked ? undefined : true,
            `Join code in a corner of the stream ${e.currentTarget.checked ? 'on' : 'off'}`,
          )}
      />
      Show the phone buzzers' join code in a corner during the game (and on the cover card), while the room is open
    </label>
  {/if}
  <label class="check" title={app.playerOnly ? 'Kept on this computer' : 'The same as ⚙ Settings › Reduce motion on stream (kept on this computer)'}>
    <input
      type="checkbox"
      bind:checked={prefs.reduceMotion}
      onchange={() => {
        savePrefs();
        onpref?.(`Reduce motion on stream ${prefs.reduceMotion ? 'on' : 'off'}`);
      }}
    />
    Reduce motion on stream (no pop-ins, fly-ins or confetti)
  </label>
  {#if streamMovesThoughAsked()}<p class="muted small" data-os-motion>{STREAM_MOVES_HINT}</p>{/if}
</div>

<style>
  .stream-opts {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .stream-opts > .field > input {
    max-width: 360px;
  }
  .stream-opts > div.field {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .stream-opts > div.field > span {
    color: var(--muted);
    font-size: 12px;
  }
  .mins {
    width: 70px;
  }
</style>
