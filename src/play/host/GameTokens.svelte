<!--
  🏦 The game: one line with the game's and opponents' tokens (a 🏦 Pot, The Boss: HP), each − value ＋ (and ▾, or a
  right-click, for 👁 Show on the plates), its text, Yes/no or tags for a stat. At the top of 👥 Players, and at the top
  of the 🏦 Bank's box on the tools row (docs/TOKEN-BANK-SPEC.md C.4). Every change is one undoable step. In one window
  (the panel's on stream) a 🔒 token is "🔒 Token 2" with its value •••, as on a player's card, its − and ＋ working
  unseen, and its steps say "a token changed". A 🔒 token's 🔒 is a button: it asks under the line to reveal it to
  viewers (masked in one window), 👁 Reveal or Not yet.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { toast } from '../../lib/app.svelte';
  import { GAME_OWNER, type Game, type Session } from '../../lib/model';
  import { counterName, gameFields, statValue } from '../../lib/toolset';
  import { liveGame, maskedTokenLabel } from '../../lib/tokens';
  import { panelViewer, statSeenBy } from '../../lib/visibility';
  import { menuOf, showMenu } from '../../lib/menustate.svelte';
  import { bumpStat, counterHeading, revealAsk, setStatNow, showItems, showNow } from '../rpg/hostops';
  import InlineAsk from './InlineAsk.svelte';

  let {
    game,
    session,
    hide = false,
    lead = '🏦 The game',
  }: {
    game: Game;
    session: Session;
    /** One window: what's here is on stream (host-only values as •••). */
    hide?: boolean;
    /** The line's own name, before its tokens ('' for none). */
    lead?: string;
  } = $props();

  const viewer = $derived(panelViewer(hide));
  /** The tokens and stats as the show has them (made up during it, shown or hidden on the plates). */
  const live = $derived(liveGame(game, session));
  const counters = $derived(gameFields(live));
  /**
   * A token's name here: in one window a 🔒 one is "🔒 Token 2" (numbered as on the players' cards), its name kept off
   * stream as its value is.
   */
  const label = (f: (typeof counters)[number], name = f.name) => maskedTokenLabel(live, f, viewer, name);

  /**
   * A game token's menu (right-click, or its ▾): 👁 Show on the plates / Hide from the plates, even for a 🔒 one (a reveal
   * later). None with "Nothing but the score".
   */
  function gameMenu(e: MouseEvent, f: (typeof counters)[number], from?: HTMLElement): void {
    const extras = f.type === 'number' ? showItems(game, session, f.id) : [];
    if (extras.length) showMenu(e, menuOf({ heading: label(f, counterHeading(f)), extras }), from);
  }

  /** A 🔒 game token's 🔒 as a button (hostops revealAsk): what it asks, or null where it's plain. */
  const reveal = (f: (typeof counters)[number]) => revealAsk(game, session, f, GAME_OWNER, hide);
  /** The game token whose 🔒 was clicked: the ask under the line, while it can still be revealed. */
  let revealing = $state<string | null>(null);
  const revealF = $derived(revealing ? counters.find((f) => f.id === revealing) : undefined);
  const revealing1 = $derived(revealF && reveal(revealF));
  $effect(() => {
    if (revealing && !revealing1) revealing = null;
  });

  function bump(f: (typeof counters)[number], d: number): void {
    const said = bumpStat(game, session, GAME_OWNER, f, d, viewer);
    if (said) toast(said);
  }
</script>

{#if counters.length}
  <div class="row game" role="group" aria-label="The game's tokens" data-game-counters>
    {#if lead}<span class="lead">{lead}</span>{/if}
    {#each counters as f (f.id)}
      {@const seen = statSeenBy(f, viewer, GAME_OWNER)}
      {@const nm = label(f, counterName(f))}
      {@const v = statValue(live, session, GAME_OWNER, f)}
      {@const rv = reveal(f)}
      <span class="c" data-game-counter={f.id} role="group" aria-label={nm} oncontextmenu={(e) => gameMenu(e, f)}>
        <!-- (Masked, "🔒 Token 2": its 🔒 first, as a button where it can be revealed; else after its name.) -->
        {#if rv && !seen}{@render lock(f.id, rv.label)}{/if}
        <span class="k" title={seen ? nm : `${nm}: host only (viewers don’t see it)`}
          >{seen ? counterHeading(f) : rv ? nm.replace(/^🔒 /, '') : nm}{seen && !rv && !statSeenBy(f, panelViewer(true), GAME_OWNER) ? ' 🔒' : ''}</span
        >
        {#if rv && seen}{@render lock(f.id, rv.label)}{/if}
        {#if f.type === 'number'}
          <button class="tiny" onclick={() => bump(f, -1)} aria-label="{nm} minus 1">−</button>
          {#if seen}
            <input
              class="sn"
              type="number"
              value={v}
              aria-label={nm}
              title={f.max === undefined ? undefined : `Up to ${f.max}`}
              onchange={(e) => {
                if (e.currentTarget.value.trim()) {
                  const said = setStatNow(game, session, GAME_OWNER, f, e.currentTarget.value, viewer);
                  if (said) toast(said);
                }
                e.currentTarget.value = String(statValue(live, session, GAME_OWNER, f));
              }}
              onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
          {:else}
            <span class="hid" title="Host only: viewers see this window">•••</span>
          {/if}
          <button class="tiny" onclick={() => bump(f, 1)} aria-label="{nm} plus 1">＋</button>
          {#if showItems(game, session, f.id).length}
            <button
              class="tiny more"
              aria-label="{nm}: more"
              title="Show on the plates / Hide from the plates (or right-click it)"
              onclick={(e) => gameMenu(e, f, e.currentTarget)}>▾</button
            >
          {/if}
        {:else if !seen}
          <span class="hid" title="Host only: viewers see this window">•••</span>
        {:else if f.type === 'checkbox'}
          <input type="checkbox" checked={!!v} onchange={(e) => setStatNow(game, session, GAME_OWNER, f, e.currentTarget.checked)} aria-label={nm} />
        {:else}
          <input
            class="txt"
            value={Array.isArray(v) ? v.join(', ') : String(v)}
            aria-label={nm}
            onchange={(e) =>
              setStatNow(
                game,
                session,
                GAME_OWNER,
                f,
                f.type === 'tags'
                  ? e.currentTarget.value
                      .split(',')
                      .map((t) => t.trim())
                      .filter(Boolean)
                  : e.currentTarget.value,
              )}
          />
        {/if}
      </span>
    {/each}
  </div>
  {#if revealF && revealing1}
    {@const id = revealF.id}
    <div class="ask">
      <!-- (Not yet has the keys, as the app's asks do.) -->
      <InlineAsk
        text={revealing1.text}
        ok="👁 Reveal"
        cancel="Not yet"
        onok={() => {
          // (Read before closing the ask: `id` is worked out again from `revealing`, gone once it's null.)
          const at = id;
          revealing = null;
          showNow(game, session, at, true);
          // (The 🔒 that asked goes with the ask: the keys go to the chip's ▾ (shown now, so it has Hide from the
          // plates), else its first control, never to the page. Not − first: a held Enter would take one off.)
          void tick().then(() => {
            const c = document.querySelector(`[data-game-counter="${CSS.escape(at)}"]`);
            (c?.querySelector<HTMLElement>('.more') ?? c?.querySelector<HTMLElement>(':is(button, input)'))?.focus({ preventScroll: true });
          });
        }}
        oncancel={() => (revealing = null)}
      />
    </div>
  {/if}
{/if}
{#snippet lock(id: string, what: string)}
  <!-- A 🔒 token's 🔒: asks to reveal it to viewers (named masked in one window). -->
  <button class="tiny lock" title="Reveal to viewers…" aria-label="{what}: reveal to viewers…" onclick={() => (revealing = id)}>🔒</button>
{/snippet}

<style>
  .row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 6px;
  }
  .lead {
    font-weight: 700;
  }
  .c {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 1px 6px;
    border: 1px solid var(--border);
    border-radius: 999px;
  }
  .k {
    margin-right: 2px;
  }
  .hid {
    min-width: 24px;
    text-align: center;
    opacity: 0.7;
  }
  .sn {
    width: 56px;
    padding: 1px 3px;
    appearance: textfield;
  }
  .sn::-webkit-inner-spin-button {
    display: none;
  }
  .txt {
    width: 120px;
    padding: 1px 4px;
  }
  .tiny {
    font-size: 12px;
    padding: 1px 6px;
  }
  /* The ask to reveal a 🔒 token: its own line under 🏦 The game. */
  .ask {
    flex-basis: 100%;
  }
  .c .lock {
    padding: 1px 3px;
  }
  /* A touch screen: a 🔒 to reveal is 32px to tap. */
  @media (hover: none) {
    .c .lock {
      min-width: 32px;
      min-height: 32px;
    }
  }
</style>
