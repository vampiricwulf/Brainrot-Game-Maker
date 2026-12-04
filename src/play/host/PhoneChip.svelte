<!--
  Host panel: "📱 3/4", the phones joined. Click for the room: the code and the link, who's asking to join, a line of
  who needs you ("Bob 📵 lost 0:40", or Everyone’s in: a name opens their row in 👥 Players, where their phone's buttons
  are), 🔔 Test the buzzers on the board between clues, who may join (new players can ask, 🔒 Lock seats), whether
  players pick their color on their phone, and when the buzzers open. It lists no players. A
  room started again mid-game, with phones not back in it ("· 2 not back"): 📺 Show the new code (`onshowcode`); else, while
  someone new can still join, 📺 Show the join code (`onshowjoin`, for a latecomer), and the join code's corner on the
  stream on or off (📺 On stream's own setting, `setStream`). It
  drops from the chip, always whole in the window and over everything else (see anchored.ts). In a single window it
  stays in the host panel (which grows for it), scrolling if it must, so it doesn't cover the stage viewers see; with an
  audience window it may go over the stage's preview. There, on stream, a join code hidden from the stream is "••••"
  (joincode.ts), and 📋 Copy link still copies the link.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { GameSettings, Session } from '../../lib/model';
  import { FULL_SHOWN_MS, remote, roomLink } from '../../lib/remote.svelte';
  import { anchored } from '../../lib/anchored';
  import { audience } from '../../lib/sync.svelte';
  import { copyText } from '../standings';
  import RoomAsks from '../RoomAsks.svelte';
  import RoomAttention from '../RoomAttention.svelte';
  import LockHint from '../LockHint.svelte';
  import { playerName } from '../../lib/session';
  import type { SetBuzzSetting } from '../BuzzerOptions.svelte';
  import { joinCodeMasked, MASKED_CODE } from './joincode';
  import { app } from '../../lib/app.svelte';
  import type { SetStream } from '../streamset';

  let {
    session,
    settings,
    onrules,
    max,
    onstart,
    onadd,
    onreject,
    ongive,
    onlock,
    onset,
    lockHint = false,
    onpick,
    notBack = [],
    newCodeShown = false,
    onshowcode,
    joinCodeShown = false,
    onshowjoin,
    setStream,
    lockedWaiting,
    buzztest,
  }: {
    session: Session;
    settings: GameSettings;
    /** ⚖ Rules ›: the ⚖ Rules window, with "Open the buzzers" ringed (the list closes). */
    onrules: () => void;
    max: number;
    onstart: () => void;
    onadd: (conn: string, name: string) => void;
    onreject: (conn: string) => void;
    /** Give the person asking to join a seat (a 📵 lost player's, or one no phone has). */
    ongive: (conn: string, seatId: string) => void;
    onlock: (on: boolean) => void;
    /** ▸ Buzzer options' settings that are safe mid-show (new players can ask, saved with the game). */
    onset: SetBuzzSetting;
    /** 🔒 Lock seats is worth a hint by its box (phonesheet.ts lockSeatsHint): the game has holder-only tokens. */
    lockHint?: boolean;
    /** A name in the needs-attention line: the pop-up closes, and 👥 Players opens at their row. */
    onpick: (id: string) => void;
    /** A room started again mid-game: the players (teams) whose phone isn't in it yet, by id. */
    notBack?: string[];
    /** 📺 Show the new code is up (the cover, with the new code on it). */
    newCodeShown?: boolean;
    /** 📺 Show the new code (true), or take it down (false). */
    onshowcode?: (on: boolean) => void;
    /** 📺 Show the join code is up (the cover, with the room's code, QR and link on it). */
    joinCodeShown?: boolean;
    /** 📺 Show the join code (true), or take it down (false). */
    onshowjoin?: (on: boolean) => void;
    /** 📺 On stream's settings (the join code's corner), as ⚖ Rules' 📺 On stream sets them. */
    setStream?: SetStream;
    /** A freed seat waiting on 🔒 Lock seats, by name, until the seats open or a phone takes it: the label says "· Ann waiting, seats 🔒". */
    lockedWaiting?: string;
    /** 🔔 Test the buzzers, on the board between clues (no clue open, no tool up): after the needs-attention line. */
    buzztest?: Snippet;
  } = $props();
  /** A room started again mid-game, its phones not all back: the code to show is the new one (one button, two names). */
  const newMode = $derived(!!onshowcode && (notBack.length > 0 || newCodeShown));
  /** Someone new can still join (the room open, not 🔒 locked or full): the badge's own test (phonewords.ts roomClosed). */
  const canJoin = $derived(remote.status === 'online' && !!app.live.room && !app.live.room.closed);

  let open = $state(false);
  let chip = $state<HTMLButtonElement>();
  /** Closed (✕ or Esc): the keys go back to the 📱 chip, if they were in the list. */
  function close(): void {
    const inside = !!document.activeElement?.closest('[aria-label="Phone buzzers"]');
    open = false;
    if (inside) chip?.focus();
  }

  function toggle(): void {
    open = !open;
  }
  const joined = $derived(session.players.filter((p) => remote.phones.some((ph) => ph.seatId === p.id && ph.connected)).length);
  /** Teams: the people (phones) on a team. */
  const people = $derived(remote.phones.filter((ph) => ph.member && ph.connected && session.players.some((p) => p.id === ph.seatId)).length);
  const asking = $derived(remote.phones.filter((p) => !p.seatId && p.pendingName && p.connected && !remote.answered.includes(p.conn)).length);
  const trouble = $derived(remote.status === 'reconnecting' || remote.status === 'error');
  let now = $state(Date.now());
  $effect(() => {
    const id = setInterval(() => (now = Date.now()), 10_000);
    return () => clearInterval(id);
  });
  const full = $derived(!!remote.fullAt && now - remote.fullAt < FULL_SHOWN_MS);
  /** One window, the join code hidden from the stream: "••••" in place of the code (joincode.ts). */
  const masked = $derived(joinCodeMasked(settings, audience.open));
  // Out of reach: the room's last list of phones is stale, so no count (it would say they're all there).
  const label = $derived(
    remote.status === 'off'
      ? '📱 Phones off'
      : remote.status === 'connecting'
        ? '📱 Starting…'
        : remote.status === 'reconnecting'
          ? '📱 ⚠ Phones not connected'
          : remote.status === 'error'
            ? '📱 ⚠ Room lost'
            : `📱 ${settings.buzzTeams ? `${people} ${people === 1 ? 'person' : 'people'} · ` : ''}${joined}/${session.players.length}${settings.buzzTeams ? ' teams' : ''}${asking ? ` · ${asking} asking` : ''}${full ? ' · room full' : ''}${notBack.length && onshowcode ? ` · ${notBack.length} not back` : ''}${lockedWaiting ? ` · ${lockedWaiting} waiting, seats 🔒` : ''}`,
  );
</script>

<svelte:window onkeydowncapture={(e) => open && e.key === 'Escape' && (e.stopImmediatePropagation(), close())} />

<span class="wrap">
  <button
    class="small chip"
    class:warn={trouble}
    class:ask={asking > 0 || (!!onshowcode && notBack.length > 0) || !!lockedWaiting}
    aria-expanded={open}
    aria-controls="phone-pop"
    bind:this={chip}
    onclick={toggle}
    title={remote.status === 'error'
      ? remote.error || 'The buzzer room was lost: start a new one'
      : trouble
        ? 'The buzzer room isn’t reachable right now: phones can’t buzz'
        : remote.status === 'off'
          ? 'No buzzer room: click to start one'
          : 'Phone buzzers: who has joined'}>{label}</button
  >
  {#if open}
    <div
      class="pop"
      id="phone-pop"
      role="region"
      aria-label="Phone buzzers"
      data-quiet
      use:anchored={{ anchor: chip, align: 'end', gap: 6, within: audience.open ? null : '.panel' }}
    >
      {#if remote.status === 'off'}
        <p class="muted small">No buzzer room is running.</p>
        <button class="small" onclick={onstart}>▶ Start the room</button>
      {:else}
        <div class="row">
          <!-- (Not the code or link of a room that turned this window away: it has ended, or is another window's.) -->
          {#if remote.status !== 'error'}
            <!-- (In one window, with the join code hidden from the stream, the pop-up is on stream too: no code, and no
                 peek, which would put it there. 📋 Copy link is the way to get it.) -->
            {#if masked}
              <b class="code masked" data-code-masked title="The join code is hidden from the stream: 📋 Copy link copies the link">{MASKED_CODE}</b>
            {:else}
              <b class="code selectable whole">{remote.code}</b>
            {/if}
            <button class="small" onclick={() => copyText(roomLink(), 'Join link copied')}>📋 Copy link</button>
          {/if}
          {#if onshowjoin && !newMode && (canJoin || joinCodeShown)}
            <button
              class="small"
              aria-pressed={joinCodeShown}
              data-show-join-code
              onclick={() => onshowjoin(!joinCodeShown)}
              title="Covers the stage (⬛ Be right back) with “📱 Join on your phone”, the QR code, the code and the link, even with the join code hidden from the stream, for a latecomer. The game waits under it. Esc takes it down, and the code comes off once nobody new can join."
              >📺 Show the join code</button
            >
          {/if}
          <span class="spacer"></span>
          <button class="ghost small" onclick={close} aria-label="Close Phone buzzers">✕</button>
        </div>
        {#if setStream && remote.status !== 'error'}
          <!-- (📺 On stream's own setting, the same step as there: one state.) -->
          <label
            class="check small"
            data-join-corner
            title="The join code in a corner of the stream during the game (and on the cover card), while the room is open"
          >
            Join code on stream:
            <input
              type="checkbox"
              checked={!settings.stream?.hideJoinCode}
              onchange={(e) =>
                setStream(
                  'hideJoinCode',
                  e.currentTarget.checked ? undefined : true,
                  `Join code in a corner of the stream ${e.currentTarget.checked ? 'on' : 'off'}`,
                )}
            />
            in a corner
          </label>
        {/if}
        {#if remote.status === 'reconnecting'}
          <p class="warn small" role="status">⚠ Reconnecting to the buzzer room… phones can’t buzz until it’s back.</p>
        {:else if remote.status === 'error'}
          <p class="warn small selectable" role="alert">⚠ {remote.error || 'Lost the buzzer room'}</p>
          <button class="small" onclick={onstart}>Start a new room</button>
        {/if}
        {#if onshowcode && (notBack.length || newCodeShown)}
          <!-- A room started again mid-game: the phones not back ask for the new code, from the stream. -->
          <div class="newcode" data-not-back>
            <p class="small">
              {notBack.length
                ? `New room: ${notBack.map((id) => playerName(session, id)).join(', ')} ${notBack.length === 1 ? 'isn’t' : 'aren’t'} back yet. Their phones ask for the new code.`
                : 'Every phone is back in the new room.'}
            </p>
            <button
              class="small"
              aria-pressed={newCodeShown}
              onclick={() => onshowcode(!newCodeShown)}
              title="Covers the stage (⬛ Be right back) with the new code and link on it, even with the join code hidden from the stream. The game waits under it (the countdown, media, the buzzers). Esc takes it down, and it comes down by itself once every phone is back."
              >📺 Show the new code</button
            >
          </div>
        {/if}
        <!-- Who's asking to join, then who needs you (a name: their row in 👥 Players). -->
        <RoomAsks {session} {max} {onadd} {onreject} {ongive} teams={!!settings.buzzTeams}>
          {#snippet after()}<RoomAttention
              {session}
              teams={!!settings.buzzTeams}
              {notBack}
              onpick={(id) => {
                open = false;
                onpick(id);
              }}
            />{/snippet}
        </RoomAsks>
        {@render buzztest?.()}
        <!-- Who may join: new players asking (saved with the game), and 🔒 Lock seats (tonight's room only). -->
        <div class="joins">
          {#if !settings.buzzTeams}
            <label
              class="check small"
              title="Saved with the game. Someone with the link who isn’t on the list types a name and asks; you ✔ Add or ✕ No. 🔒 Lock seats stops the asks for tonight without changing this."
            >
              <input
                type="checkbox"
                checked={!!settings.phoneJoin}
                onchange={(e) => onset('phoneJoin', e.currentTarget.checked || undefined, 'New players from their phone')}
              />
              New players can ask to join from their phone (you ✔ Add them)
            </label>
            <!-- (▸ Buzzer options' colors tick, safe mid-show: saved with the game, as there.) -->
            <label class="check small" title="Saved with the game. From the colors no other player has (not one the stage's chroma key would take out).">
              <input
                type="checkbox"
                checked={!settings.phoneColorsOff}
                onchange={(e) => onset('phoneColorsOff', e.currentTarget.checked ? undefined : true, 'Players pick their color on their phone')}
              />
              Players can pick their color on their phone
            </label>
          {/if}
          {#if session.remote}
            <label class="check small" title="For tonight’s room only, not saved. While on, nobody new can ask to join, whatever ▸ Buzzer options says.">
              <input type="checkbox" checked={!!session.remote.locked} onchange={(e) => onlock(e.currentTarget.checked)} />
              🔒 Lock seats (tonight): no new phones, no switching seats; {settings.buzzTeams ? 'people already on a team' : 'players already in'} can come back
            </label>
            {#if lockHint && !session.remote.locked}
              <LockHint onlock={() => onlock(true)} />
            {/if}
          {/if}
        </div>
      {/if}
      <p class="small muted arm" data-buzz-arm-gist>
        {settings.buzzArm === 'host' ? 'Buzzers open on U' : 'Buzzers open with the clue'} ·
        <button
          class="link"
          title="When the buzzers open is set in ⚖ Rules › Countdown"
          onclick={() => {
            open = false;
            onrules();
          }}>⚖ Rules ›</button
        >
      </p>
    </div>
  {/if}
</span>

<style>
  .wrap {
    position: relative;
    display: inline-flex;
  }
  .chip.warn {
    border-color: var(--warn);
    color: var(--warn);
  }
  .chip.ask {
    border-color: var(--accent);
  }
  /* Placed by anchored.ts (fixed to the window, over everything). */
  .pop {
    width: 360px;
    max-height: 60vh;
    overflow: auto;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
  .spacer {
    flex: 1;
  }
  .code {
    font-size: 18px;
    letter-spacing: 0.1em;
  }
  p {
    margin: 0;
  }
  .small {
    font-size: 12px;
  }
  .warn {
    color: var(--warn);
  }
  .link {
    padding: 0;
    border: none;
    background: none;
    color: var(--accent);
    font-size: inherit;
    text-decoration: underline;
  }
  .joins {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .check {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .newcode {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    padding: 6px 8px;
    border: 1px solid var(--accent);
    border-radius: 6px;
  }
</style>
