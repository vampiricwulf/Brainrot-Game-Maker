<!-- Pick a screen of a world: its map, then the screen. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { app } from '../../lib/app.svelte';
  import { objectSeen } from '../../lib/hidden';
  import type { Screen, ScreenRef, World, WorldMap } from '../../lib/model';
  import { mapSaid, screenSaid, UNSEEN_SCREEN } from '../../lib/rpg';

  let {
    world,
    value,
    onchange,
    label = 'Leads to',
    none = '— choose —',
    hide = false,
  }: {
    world: World;
    value: ScreenRef | undefined;
    onchange: (ref: ScreenRef | undefined) => void;
    label?: string;
    /** The empty choice (e.g. what happens when none is chosen). */
    none?: string;
    /**
     * In a show in one window (on stream): a screen the party hasn't stood on is “? (not visited) 2” (its place on its
     * map), a map viewers aren't shown “Map 2”, as the host panel says them.
     */
    hide?: boolean;
  } = $props();
  /** The show's record of this world (none in the editor: every name is said). */
  const st = $derived(hide ? app.session?.worlds?.[world.id] : undefined);
  const screenName = (m: WorldMap, s: Screen): string => {
    const said = screenSaid(st, m, s, hide);
    return said === UNSEEN_SCREEN && s.name !== UNSEEN_SCREEN ? `${said} ${m.screens.indexOf(s) + 1}` : said;
  };
  const mapName = (m: WorldMap): string => (hide ? mapSaid(objectSeen(app.session ?? {}, world.id), st, world, m, true) : m.name);
  const map = $derived(world.maps.find((m) => m.id === value?.map) ?? world.maps[0]);
  // A screen (or map) deleted since says so (not a blank box).
  const screen = $derived(map?.screens.find((s) => s.id === value?.screen));
  let mapSel = $state<HTMLSelectElement>();
  let screenSel = $state<HTMLSelectElement>();
  /** Tell what was picked; a choice not taken (none, or a map with no screens) goes back to what it is. */
  function pick(ref: ScreenRef | undefined): void {
    onchange(ref);
    void tick().then(() => {
      if (mapSel) mapSel.value = map?.id ?? '';
      if (screenSel) screenSel.value = screen?.id ?? value?.screen ?? '';
    });
  }
</script>

<div class="sp">
  {#if label}<span class="muted small">{label}</span>{/if}
  <select
    aria-label={label ? `${label}: map` : 'Map'}
    value={map?.id ?? ''}
    bind:this={mapSel}
    onchange={(e) => {
      const m = world.maps.find((x) => x.id === e.currentTarget.value);
      pick(m?.screens[0] ? { map: m.id, screen: m.screens[0].id } : undefined);
    }}
  >
    {#each world.maps as m (m.id)}<option value={m.id}>{mapName(m)}</option>{/each}
  </select>
  <select
    aria-label={label ? `${label}: screen` : 'Screen'}
    value={screen?.id ?? value?.screen ?? ''}
    bind:this={screenSel}
    onchange={(e) => map && pick(e.currentTarget.value ? { map: map.id, screen: e.currentTarget.value } : undefined)}
  >
    <option value="">{none}</option>
    {#if value && !screen}<option value={value.screen}>⚠ Deleted screen — pick another</option>{/if}
    {#each map?.screens ?? [] as s (s.id)}<option value={s.id}>{map ? screenName(map, s) : s.name}</option>{/each}
  </select>
</div>

<style>
  .sp {
    display: flex;
    gap: 4px;
    align-items: center;
    flex-wrap: wrap;
  }
  select {
    max-width: 150px;
  }
</style>
