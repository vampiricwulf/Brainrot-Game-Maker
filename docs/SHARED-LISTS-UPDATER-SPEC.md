# Shared Lists checks for updates and updates itself, as Brainrot does: the build spec

**Status:** revision 2 (2026-12-12), after a review of revision 1. **Built** (2026-12-12): all four build steps, each in its own commit (e8b50c7, 0309786, 893ea4b, baa47b7). Still to do by hand: the self-update check in section 3, "After the change is released", once the first signed release is out. As written,
every claim was read from the code in `main` at `7dc7ac5a`, and the layout figures in 2.5 were measured on the built page
by that review. Each line number comes with a function's name or the words on that line, so **find the
place by those**, not by the number. Paths are relative to the repository's top folder. `tools/shared-lists/` is written
`SL/`.

**The request** (the owner, 2026-12-12): "Give Shared Lists an updater system like Brainrot". That means:

- It checks GitHub's newest release when it starts and every hour, and a setting turns that off.
- A notice gives the new version and what changed in it.
- The desktop app updates itself in place once the signature checks out. It is signed with **the same key** as
  Brainrot's releases, with the same secrets (`UPDATE_SIGNING_KEY`, `UPDATE_SIGNING_KEY_PASSWORD`) and variable
  (`UPDATE_PUBKEY`). That they exist on GitHub can't be read from the code and wasn't queried: without them the build
  posts its "Not signed" notice and the app offers the download instead (2.8).
- The HTML page offers the new file to download.
- An About-like place has a manual check.

Shared Lists finds its own files in the shared release by their exact names: `shared-lists-portable.exe`, its new
`shared-lists-portable.exe.sig`, and `shared-lists.html`.

**The rules every part keeps.**

- No test contacts GitHub or any real site. Shared Lists' `npm test` stays off the network. `npm run test:live` stays the
  only check that uses it, and nothing here is added to it. (It also runs `src/**/*.test.ts`, by `vite.config.ts`'s
  `include`, so it runs the new update tests too: they stay faked there, and `askGitHub` has no default `fetch`, 2.3.)
- The repository is public. In anything committed, name no real account but VampiricWulf and KanashiiWolf.
- Shared Lists' artifacts keep their `shared-lists*` names. Brainrot's update keeps finding only its own files: its
  `ASSETS` and their lookup in `src/lib/update.svelte.ts` stay byte for byte as they are.
- `@tauri-apps/api` and `@tauri-apps/plugin-http` stay on the major.minor of Shared Lists' `Cargo.lock` (tauri 2.12,
  tauri-plugin-http 2.7). **No npm package is added or changed.**
- MyAnimeList still answers the desktop app only. Nothing here touches how the lists are read.
- Never bump a version. `package.json`'s version is a floor, and CI stamps the real one.

---

## 1. Today

### 1.1 Brainrot's updater (the model to follow)

- **The check** is in `src/lib/update.svelte.ts`.
  - `REPO` (:10) is `'vampiricwulf/Brainrot-Game-Maker'`.
  - `ASSETS` (:14) holds the three exact names.
  - The storage keys are `jb.update` and `jb.updateSkip` (:16-17). The test switch `jb.updateCheck` is in
    `checksOnItsOwn` (:137-139).
  - `releaseFrom` (:66-79) refuses drafts and prereleases, strips the tag's `v`, and maps asset names to their links.
  - `settle` (:81-84) uses `isNewer` from `src/lib/semver.ts:47-51`.
  - `lastHeard` and `toApi` (:87-105) let a start with no connection fall back on the cache.
  - `checkForUpdate` (:112-134) and `askGitHub` (:141-160) word the errors: 404 means no release (`releases/latest`
    answers 404 when there is none), 403 or 429 means "GitHub is busy", and a `TypeError` means "Couldn't reach GitHub
    (offline?)".
  - `recheckHourly` (:173-204) asks again every hour, quietly. A newer version it finds waits for a pause
    (`holdForAPause`, `watchHands`, `atAPause`, :210-284).
  - `skipVersion` (:307-314) handles Not now.
- **The UI.**
  - `src/editor/UpdateControls.svelte`: ⬆ Update, ⟳ Restart into, ⬇ Download, ⟳ Reload, the steps after a download,
    What's new ↗, and the notice's ✕.
  - `src/editor/AboutDialog.svelte:92-113`: the Updates row and Check for updates. `checkedWhen` is at :46-51.
  - The notice: `src/editor/Editor.svelte:1468-1474`.
  - The setting: `prefs.checkUpdates` (`src/lib/prefs.svelte.ts:20-21`, true at :44), with its checkbox in ⚙ Settings.
- **The bridge to Rust** is `src/lib/desktop.svelte.ts:357-370`: `canSelfUpdate`, `installUpdate` and
  `restartIntoUpdate`. The last one saves everything, then calls `restart_app`.
- **Rust** is `src-tauri/src/update.rs`.
  - `PUBLIC_KEY = option_env!("BRAINROT_UPDATE_PUBKEY")` (:14).
  - `verify` (:29-34) checks with minisign-verify. Its error names Brainrot.
  - `replace_exe` (:44-89) writes `.new`, moves the running exe aside to `.old`, then renames `.new` into place.
  - `clean_up_after_update` (:92-106).
  - `download` (:108-137) caps the file at 200 MB. Its URL guard only asks for `https://github.com/` and
    `/releases/download/`.
  - `install` (:141-160) uses `crate::saves::plain_error`.
  - The three tests are at :162-198.
- **`src-tauri/src/main.rs`.**
  - `restart_app` (:266-271) calls `app.request_restart()`.
  - `can_self_update` (:728-732) is `PUBLIC_KEY.is_some()`. A key set but blank still counts as a key there: a bug of
    Brainrot's, filed under "Not in this build".
  - `install_update` (:734-739).
  - `.setup` calls `update::clean_up_after_update()` first (:1108).
- **CI** (`.github/workflows/build.yml`).
  - The `windows` job builds with `BRAINROT_RELEASE: '1'` and `BRAINROT_UPDATE_PUBKEY: ${{ vars.UPDATE_PUBKEY }}`.
  - Its step "Sign the .exe for in-place updates" (:298-310) runs `npx tauri signer sign` with
    `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, taken from the secrets `UPDATE_SIGNING_KEY`
    and `UPDATE_SIGNING_KEY_PASSWORD`. With no secret it posts a notice and skips signing.
  - It uploads `out/*.exe` and `out/*.sig` (globs, with upload-artifact's default for no files).
- **Tests.**
  - `tests/e2e/update.mjs` routes `https://api.github.com/**` to a fake. Its fake release lists Shared Lists' files
    first (:20-29).
  - `tests/e2e/desktop.mjs` fakes the Tauri side. Its fake release is at :279-293.
  - `UpdateControls.svelte` (:26-28) takes the links as `release.files[ASSETS.*]`, by exact name, and `releaseFrom` and
    `toApi` are used nowhere outside `update.svelte.ts`: moving them (2.1) changes no caller.

### 1.2 Shared Lists

- **No version anywhere on the page.**
  - `SL/vite.config.ts` is 18 lines with no `define`, and there is no `SL/src/*.d.ts`.
  - CI stamps its five version files before both of its builds: build.yml's "Stamp the version" in `build` (:72-73),
    before "Shared Lists, the page" (:87-89), and in `shared-lists-windows` (:340-341), before `npx tauri build`.
  - Neither build passes a release flag.
- **The page** is `SL/src/App.svelte`.
  - `.app` is a flex column with a 10px gap. `.main` is `flex:1; min-height:0`, so any new row takes its height from
    the charts and the table.
  - The header `.top` runs from about :490 to :540: `h1`, then the accounts fold button, `.age`, `.doing` or the
    `.tag` line, then `.actions` (↻ Refresh all, Open…, Save…, Export CSV), pushed right by `margin-left:auto`.
  - The one `toast` (`say()`, about :140-146) closes itself after 5 or 9 s.
  - Options (about :645-679) exists only once there are lists.
  - `go()` (about :373-377) hands a link to `openUrl` in the desktop app.
  - The comparison is kept 500 ms after a change (the `$effect` at about :108-113, `keep()` in `SL/src/lib/store.ts`
    about :166-173).
  - `keys()` (about :391-407) runs Ctrl+O, Ctrl+S and `/`, and does nothing while `showMatches`.
  - `dropped()` (about :473-480) opens a dropped `.json` unless `showMatches`.
  - **Its styles are its own, not Brainrot's.** `SL/src/app.css` styles every `button` and `button.primary`, and has
    the colours (`--raised`, `--accent`, `--muted`, `--warn`, `--bad`…) and `.seg.small`. It has no `small`, `ghost`,
    `muted`, `bad` (outside `.toast.bad`) or `sr-only` class. `.icon`, `.link` and `.changed` (a 7px `--warn` dot,
    inline) are scoped to `App.svelte` (about :863, :1008, :1095).
  - `.top` is a wrapping flex row with `gap: 6px 12px` (about :789). A `@media (max-height: 520px)` rule (about :1169)
    tightens `.app` for short windows.
- **Storage.** It uses no localStorage. The one IndexedDB key is `shared-lists.state`. Settings saved with the
  comparison go into the user's `.json` file, so an update setting must not live there.
- **Its one dialog** is `SL/src/Matches.svelte`: `showModal()` in an `$effect`, `onclose`, a click on the backdrop
  closes it, and its CSS is at about :84-98.
- **Rust** is `SL/src-tauri/src/main.rs`.
  - `SITES` and `allowed()` (about :10-15) let `open_url` open MyAnimeList, Kitsu and AniList only, so it refuses
    GitHub today.
  - The commands are `open_url` and `save_file`. There is no `.setup()`, no restart and no update code.
  - Its tests are `a_saved_files_name_is_only_a_name` and `only_the_list_sites_pages_open`.
- **Cargo.**
  - `SL/src-tauri/Cargo.toml` has tauri 2, `tauri-plugin-http = "~2.7"` (no features), rfd and window-state.
  - It has no `minisign-verify`. `base64 0.22.1` is in its `Cargo.lock`, but only indirectly. CI runs
    `cargo test --locked`.
- **Capabilities.** `SL/src-tauri/capabilities/default.json` lets the plugin's JS fetch reach `https://myanimelist.net/*`
  only. `tauri.conf.json` has `csp: null`.
- **CI.**
  - `shared-lists-windows` (build.yml :318-355): its comment says "It isn't signed, and doesn't update itself". It
    uploads only `out/shared-lists-portable.exe`.
  - The release job's file check (:422-431) asks for four files and leaves out the `.sig`.
  - The release notes say of Shared Lists' .exe: "It doesn’t update itself: download it again for a newer one." (:449).
- **Docs that say "no updater".**
  - `CLAUDE.md`, the Shared Lists section: "isn't signed and has no update check".
  - `docs/development.md`, the release files table (about :251-263): "not signed, and it doesn't update itself".
  - `SL/README.md` :11: "Neither updates itself: download the newer file". Also :102-103, and :117-119 (the
    capability).

### 1.3 The problem a plain copy would have

**Every push to `main` is a release, and Shared Lists gets that release's number.** A plain "is the newest release newer
than me?" check would offer Shared Lists an update on nearly every push, even with nothing in it changed, and "What's new"
would open a page of Brainrot's notes.

Shared Lists' own changelog lines start "Shared Lists: ", and they reach each release's notes as `- Shared Lists: …`
lines under `### Added`, `### Changed` or `### Fixed`: `releaseNotes` in `src/lib/semver.ts` (:137-150) writes the
notes from the changelog's lines. **This spec uses those lines:** Shared Lists offers a release only when it, or a
release in between, has a line for Shared Lists, and it shows those lines as what's new (2.3).

**That line is the only signal.** Nothing else tells Shared Lists that a release changed it: not the commits, not the
files, not its .exe's bytes. A change to Shared Lists that ships without a "Shared Lists: " line (a fix nobody wrote a
line for, or a Tauri, WebView2 or crate bump in its .exe) is never offered to copies already out there; they get it only
with the next release that does have a line. The habit is thin today: `CHANGELOG.md` has one such line (:155), while
`git log -- tools/shared-lists` lists six commits. So this build makes the line a hard rule, in `CLAUDE.md` and in the
`/changelog` steps (section 4), and `changesIn` also takes the line when it is written in bold (2.3).

---

## 2. What changes

### 2.1 Shared code, and what is copied (decided)

**TypeScript: shared.**

> **Changed after the build (2026-12-13):** both shared files live in `src/shared/` (with `release.test.ts` and
> `semver.test.ts`), beside a `tsconfig.json` of their own that extends nothing. In `src/lib/` the nearest tsconfig
> extends `@tsconfig/svelte`, a package of the main app, so Shared Lists' Windows job, which installs only its own
> packages, failed to build them. Read `src/lib/semver.ts` and `src/lib/release.ts` below as `src/shared/…`.

- **`src/lib/semver.ts`, as it is.** Shared Lists imports `isNewer` from it by a relative path. It is plain TypeScript
  with no imports, and `scripts/version.mjs` already runs it under Node, so nothing about it changes.
- **New `src/lib/release.ts`** at the top folder: the release parsing, moved out of Brainrot's `update.svelte.ts`
  unchanged and imported by both apps.
  - `export interface Release` (as today).
  - `export function releaseFrom(json: unknown, fallbackPage: string): Release | null`. It is today's body, with
    `RELEASES_PAGE` replaced by the parameter.
  - `export function toApi(r: Release): unknown` (as today).
  - **No imports at all.** Never a bare import (`svelte`, a package): it would resolve from the top folder's
    `node_modules` inside Shared Lists' build. Say so in a comment at its top, with why.
- **In Brainrot's `src/lib/update.svelte.ts`:**
  - `import { releaseFrom as parseRelease, toApi, type Release } from './release';`
  - `export type { Release };` keeps `UpdateControls.svelte`'s import working. (Both forms are valid under
    `verbatimModuleSyntax`.)
  - `const releaseFrom = (json: unknown) => parseRelease(json, RELEASES_PAGE);`
  - Nothing else changes: not the keys, not `ASSETS`, not the behaviour. `update.mjs` and `desktop.mjs` show that it
    behaves as before.
- **Why not share more.** Shared Lists keeps its own small `update.svelte.ts` and its own UI. A `.svelte.ts` or a
  component shared across the two packages would bundle the top folder's Svelte runtime beside Shared Lists' own.
  Brainrot's `update.svelte.ts` is pinned by two e2e files and by the `jb.updateSkip` key in users' storage, so making it
  generic is not worth the risk.
- **Vite's dev server serves files outside the project only from its allow list.** Add
  `server: { fs: { allow: ['.', '../../src/lib'] } }` to `SL/vite.config.ts`. Then check that `npm run dev` there loads
  the page with no "outside of Vite serving allow list" error. The build and Vitest don't need it.

**Rust: a faithful copy, with a note (decided).** `SL/src-tauri/src/update.rs` is a copy of `src-tauri/src/update.rs`
with Shared Lists' own key variable, wording, URL guard and file-name check (2.6). Why it is not a shared path crate or
`#[path]` module:

- Brainrot's self-update is its riskiest code. A broken updater can't be fixed by an update, and a change made for
  Shared Lists would ship in Brainrot too.
- Shared Lists adds a check Brainrot doesn't have: the signed file's name. A shared module would put that check in
  Brainrot as well, which would be a new way to break every copy of it in the field.
- A path crate changes Brainrot's `Cargo.lock`, `desktop.yml`'s `paths`, both Rust jobs and their rust-cache workspaces.

The copy's top comment says where it came from:
`// A copy of src-tauri/src/update.rs (Brainrot's), kept apart on purpose: see docs/SHARED-LISTS-UPDATER-SPEC.md 2.1. A fix to one: weigh it for the other.`
Brainrot's `update.rs` gets the matching line: `// Shared Lists has a copy (tools/shared-lists/src-tauri/src/update.rs): a fix here, weigh it there.`

### 2.2 Version and release flag (Shared Lists' build)

`SL/vite.config.ts`:

```ts
import { readFileSync } from 'node:fs';
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
// …in the config:
define: {
  __APP_VERSION__: JSON.stringify(pkg.version),
  // A published release (CI sets it): only then does it check for updates on its own.
  __RELEASE__: JSON.stringify(process.env.SHARED_LISTS_RELEASE === '1'),
},
```

The new `SL/src/build-info.d.ts` has `declare const __APP_VERSION__: string;` and `declare const __RELEASE__: boolean;`.
`SL/tsconfig.json` already includes `src/**/*.ts`.

`SL/tsconfig.json` limits `types` to `["svelte", "vite/client"]` and includes `vite.config.ts`. `process.env` and
`node:fs` there type-check only because Vite's own types pull in Node's (`@types/node` is in its `node_modules`). Don't
add `node` to `types`: `npm run check` (`--fail-on-warnings`) says whether it is needed.

The env names are Shared Lists' own: **`SHARED_LISTS_RELEASE`** and **`SHARED_LISTS_UPDATE_PUBKEY`**. They are never
Brainrot's `BRAINROT_*`, so neither app's build can pick up the other's by accident.

### 2.3 The check (`SL/src/lib/update.ts`, plain TS, tested in Node)

All the logic is in a plain `.ts` file that takes `fetch`, storage and the current version as arguments. Shared Lists'
Vitest runs in Node with no runes, so the `$state` file around it stays thin (2.4).

```ts
import { isNewer } from '../../../../src/lib/semver';
import { releaseFrom, toApi, type Release } from '../../../../src/lib/release';

export const REPO = 'vampiricwulf/Brainrot-Game-Maker';
export const RELEASES = `https://github.com/${REPO}/releases`;
/** How many recent releases it reads: about a week of pushes (each push to main is a release, 2-4 a day). */
export const PER_PAGE = 15;
/** Recent releases, newest first: each one's notes say whether it changed Shared Lists. */
export const API = `https://api.github.com/repos/${REPO}/releases?per_page=${PER_PAGE}`;
/** Shared Lists' files in each release, by their exact names (build.yml). Never rename them. */
export const ASSETS = { html: 'shared-lists.html', exe: 'shared-lists-portable.exe', sig: 'shared-lists-portable.exe.sig' };
/** Its own keys: never Brainrot's jb.* (two HTML files opened from file:// can share one storage). */
export const KEYS = { cache: 'sl.update', skip: 'sl.updateSkip', off: 'sl.checkUpdates', test: 'sl.updateCheck' };

export interface Change { version: string; section: string; text: string }
export interface Found {
  /** The newest published release (null: none). */
  latest: Release | null;
  /** Shared Lists' lines in the releases newer than this copy, newest release first. */
  changes: Change[];
  /** Every release since this copy was in the list (false: more came out than it holds). */
  complete: boolean;
}
```

**Functions** (all exported and unit-tested):

- **`changesIn(body)`** returns `{ section, text }[]`.
  - It reads the notes line by line and follows `### <Section>` headings.
  - A line that matches `/^- (?:\*\*|__)?Shared Lists:(?:\*\*|__)?\s+/` starts a change: `- Shared Lists: ` as the
    changelog writes it, or with the label in bold. Lines after it that start with white space continue it, joined by a
    space.
  - It stops at a line `**Downloads**`.
  - From the text it strips the commit hashes with the regex `entryKey` already uses in `src/lib/semver.ts` (about
    :107): `/\(\s*(?:[0-9a-f]{7,40}[,;\s]*)+\)/g`, anywhere in the line, `,` or `;` between them. Real lines end
    `(…).`, with a full stop after the hashes (`CHANGELOG.md` :141, :155), so a pattern tied to the line's end would miss
    them. Then every `` ` `` and `**`, then white space before `.`, `,`, `;` or `:` (`/\s+([.,;:])/g` to `$1`), and
    runs of white space become one space. So `X (abc1234).` gives `X.`.
  - Lines for Brainrot are ignored.
- **`found(list, current)`.**
  - `list` is GitHub's array. Each item goes through `releaseFrom(item, RELEASES)`, and the nulls (drafts and
    prereleases) are dropped.
  - `latest` is the release with the highest version by `isNewer`, not simply the first item.
  - `changes` takes every release with `isNewer(r.version, current)`, from the highest version down, and maps
    `changesIn(r.notes)` with `version: r.version`.
  - `complete` is true when some listed release is not newer than `current`, or the list is shorter than `PER_PAGE`.
  - An empty array (no release published) gives `{ latest: null, changes: [], complete: true }`.
  - A body that isn't an array throws `"GitHub's answer couldn't be read: try again in a while"`.
- **`offers(f, current)`** is true when `f.latest` is newer than `current` **and** either `f.changes.length > 0` or
  `!f.complete`. When the list can't reach back to this copy, it offers the newest release: it can't tell what changed.
- **`offerKey(f)`** is `f.changes[0]?.version ?? f.latest?.version ?? ''`: **the newest release with a Shared Lists
  line**, or, when the list can't reach back and holds none, the newest release. Not now, the live region and the hourly
  check's "is this new?" all go by this key (2.4, 2.5), never by `f.latest.version`. Why: every push is a release, and
  most change only Brainrot. Keyed on `latest`, Not now on N would last only until the next Brainrot-only release N+1:
  `changes` still holds N's lines there, so `offers` stays true, the notice would come back with the same lines, and the
  screen reader would hear it again, on every push. Keyed on `offerKey`, it comes back only when a newer release changes
  Shared Lists. (A copy too far behind for the list to reach back, with no line in it, still has `latest` as its key;
  it is rare, and its Not now lasts a push.)
- **`askGitHub(fetchFn, store, current, now)`** returns a `Found` and keeps it in the cache.
  - `fetchFn: typeof fetch` is **required, with no default** to the global `fetch`. Shared Lists' Vitest runs in Node
    22, which has `fetch`, so a default would let a test that forgot to pass one reach api.github.com. Only
    `update.svelte.ts` passes the real `fetch`.
  - It calls `fetchFn(API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' })`.
  - No release at all is `200 []` from the list (handled by `found`). The list answers 404 only when the repository
    itself is missing, so a 404 is an error like any other: `GitHub answered 404`.
  - 403 or 429 throws `GitHub is busy: try again in a while`. Any other status that isn't OK throws
    `GitHub answered <n>`.
  - JSON that can't be read throws `GitHub's answer couldn't be read: try again in a while`.
  - On success it writes `store.setItem(KEYS.cache, JSON.stringify({ at: now, latest, changes, complete }))`, inside a
    try.
  - `store` is `Pick<Storage, 'getItem' | 'setItem'>`.
- **`lastHeard(store)`** returns `{ at, found }` or null.
  - It parses the cache with the same care as Brainrot's: `latest` goes back through `releaseFrom(toApi(…), RELEASES)`,
    and only `changes` items with three string fields are kept.
  - Anything malformed gives null.
- **`networkError(err)`** gives `err.message` for an `Error` that isn't a `TypeError`. Anything else gives
  `Couldn't reach GitHub (offline?)`.
- **`pick(release)`** returns `{ html, exe, sig }`, the links for `ASSETS`' exact names (each may be undefined). Nothing
  else in a release is ever looked at. Brainrot's files, which come in the same release, never count.

Why the list and not `releases/latest`: only the list lets a copy two or more releases behind see a Shared Lists change
made in a release in between. It is one request either way, as often as Brainrot's (at start-up, then hourly). It is
bigger: each release comes with its notes and about ten asset objects, so 30 a page would be a few hundred KB an hour.
`PER_PAGE` is 15, about a week of releases. A copy older than that, with no line in its 15, is offered the newest
release (`complete` is false), which is the safe side.

### 2.4 The state (`SL/src/lib/update.svelte.ts`)

```ts
export const update = $state<{
  status: 'idle' | 'checking' | 'current' | 'available' | 'failed' | 'installing';
  found: Found | null;
  error: string;          // the last check's failure, worded
  failed: string;         // why ⬆ Update failed: said in the notice and ⓘ About until the next try
  skipped: string;        // KEYS.skip: the offerKey (2.3) that Not now put away
  checkedAt: number;
  installed: string;      // the version already put in place (only the restart is left)
  downloading: string;    // the page: the version whose download was just opened (its steps show in ⓘ About)
  said: string;           // the offerKey the live region last spoke for
  held: Found | null;     // found by the hourly check, waiting for the hands to be still
  auto: boolean;          // the setting: KEYS.off is not 'off'
}>(…);
```

- **`settle(f)`** sets `found`, and sets `status` to `'available'` if `offers(f, __APP_VERSION__)`, else `'current'`.
- **`checksOnItsOwn()`** is `update.auto && (__RELEASE__ || localStorage[KEYS.test] === 'on')`.
- **`checkForUpdate(manual = false)`** is Brainrot's `checkForUpdate` with Shared Lists' functions:
  - It never overlaps a check or an install, and it takes `held` first.
  - When asking fails: a start-up check falls back on `lastHeard`. Otherwise a version already offered stays
    `'available'`. Otherwise the status is `'failed'`.
- **`recheckHourly()`** follows Brainrot's: a one-minute interval that asks once an hour has gone by since any check.
  - It is quiet, and a failure changes nothing on screen.
  - An update under way (`downloading` or `installed` is the offered version) is left alone.
  - A version already known is only ever replaced by a newer one.
  - **New** means a new `offerKey` (2.3): offered now, and its key is not the one already offered. Such a `Found` goes
    to `holdUntilStill` and doesn't show at once.
  - The same key with a newer `latest` (a Brainrot-only release on top of the one already offered) calls `settle(f)` at
    once: the notice, if it shows, changes its version in place, and a Not now'd one stays hidden.
  - When nothing is offered, it calls `settle(f)`, which can only put a notice away.
- **`holdUntilStill(f)`** is a smaller form of Brainrot's hold for a pause.
  - It sets `held = f` and shows it (`settle(takeHeld())`) once the page has had **4 s** with no `pointerdown`,
    `keydown`, `wheel` or `dragstart`, and no pointer held down.
  - The listeners are added once by `recheckHourly()`, on capture, as Brainrot's are, and are cleared by
    `pointerup`/`pointercancel`/`dragend`/`blur`.
  - Why: the notice is a row under the header (2.5), so appearing pushes the charts down. It mustn't do that under a
    click. The start-up check shows at once, because nothing is under anyone's hands yet.
- **`settleHeld()`** is for ⓘ About acting on the held version: the same as Brainrot's.
- **`skipVersion(key)`** writes `KEYS.skip`, inside a try. Not now passes `offerKey(update.found)`.
- **`setAuto(on)`** writes `KEYS.off`: `'off'`, or removes the key. Turning it on calls `checkForUpdate()`.
- **The Tauri calls** live here, each with `const { invoke } = await import('@tauri-apps/api/core')`, as `store.ts` does:
  - `canSelfUpdate()`, which gives `inTauri() && invoke<boolean>('can_self_update')`, false on any error.
  - `installUpdate(exeUrl, signatureUrl)`.
  - `restartApp()`.
- **What screen readers hear** is the page's own live region (2.5), once per `offerKey`, and never for a key Not now
  put away: `Shared Lists <N> is out. The notice under the header says how to get it.` (`<N>` is `latest`'s version.) It
  fills when the notice first shows for a key that isn't `said`, then sets `said`. A Brainrot-only release on top changes
  the notice's version but says nothing.

### 2.5 The UI: the notice row, ⓘ About, and its setting

**Where things go at 360×400.** The header can't take another wide thing: `.actions` already wraps there. Shared Lists
has no About place today. And every pixel of a new row comes out of `.main`, the charts and the table.

**What revision 1's layout would have cost** (measured by the review on the built page in the tests' headless Chromium,
with a notice and a 28px ⓘ put in as revision 1 described them, at 13px, the page's own button styles):

| Window | The notice | `.main` before → after |
|---|---|---|
| 360×400, 3 accounts | 64px (two lines); 101px with the download steps | 170 → 100px; 63px with the steps |
| 360×400, empty screen | 64px | 180 → 106px |
| 480×400, 3 accounts | 76px | 208 → 126px |

And the 28px ⓘ took 40px from the h1's row (its width and the header's 12px gap): the accounts button had fit beside the
h1 up to about 183px wide, and then only up to about 143px. `▸ 3 accounts ●●●` (141px) just fits; `2 of 3 accounts`, or
`1 couldn’t be read`, goes to a row of its own, about 38px more. **So this revision keeps the notice to one line at every
size, puts the page's download steps in ⓘ About, and sets ⓘ beside the h1 without the header's gap.**

- **An ⓘ button right after the `h1`**, in the header on both the empty and the filled screen.
  - The `h1` and ⓘ go in a `<span class="brand">` (inline-flex, `gap: 2px`, `flex: none`), so ⓘ doesn't take the
    header's 12px gap. The `h1` keeps its own styles.
  - ⓘ is `class="icon about"` (App's `.icon`: no border, no background, `--muted`), with `padding: 1px 5px`: about 22px
    wide, about 24px with the gap, not 40. It has `aria-label="About Shared Lists"` and
    `title="The version, updates (and whether it checks for them on its own), the source"`.
  - While a version is offered (`status === 'available'`, Not now'd or not), it carries a warning dot like the Options
    button's (`.changed`), but positioned absolutely at its top-right corner (`.about { position: relative }`), so its
    width never changes. The title gains ` (a newer version is out)`: no version number, so it doesn't change with every
    push. The dot is quiet (no announcement), and it stays after Not now: it is how a Not now'd version is found again.
  - The hand-run check (section 3) measures where the accounts button wraps, with and without ⓘ. A label that wrapped
    before ⓘ may wrap after; one that fit before should still fit at 360.
- **The notice is a row right after `</header>`**, before `section.accounts`: `<div class="notice" data-test="update-notice">`.
  - It shows while a version is offered (`'available'` or `'installing'`) and `offerKey(update.found) !==
    update.skipped` (2.3).
  - **It is one line at every size, never wrapped:** `display: flex; flex-wrap: nowrap; align-items: center; gap: 8px;
    flex: none`, padding 4px 10px, the `--raised` background, a 1px `--accent` border, radius 8px, font 13px. Its
    buttons are `flex: none; white-space: nowrap` with `padding: 2px 8px`.
  - **Under `max-width: 520px` or `max-height: 520px`:** padding 3px 8px and font 12px, and the short words (below).
    The long parts are `<span class="long">`, hidden by that media rule: no width measured in script.
  - Its words are a `<span class="words">` with `min-width: 0; overflow: hidden; text-overflow: ellipsis;
    white-space: nowrap`, and a `title` with the whole sentence, so if they still don't fit they're cut, never wrapped.
  - So it is one button row tall, about 28px (12px text, 2px button padding, 3px row padding, borders), where revision 1
    measured 64-76px. The hand-run check fails it if the notice is ever taller than one line.
  - The toast stays as it is: the notice is never a toast, because toasts close themselves.
- **A live region for screen readers.** `<span class="sr-only" aria-live="polite" data-test="update-said">` sits in
  `.app`.
  - It is positioned absolutely, so it takes no flex gap.
  - It is filled once per `offerKey`, as 2.4 says, and never for a key Not now put away.
  - Add `.sr-only` to `SL/src/app.css`: it isn't there. The usual clip-rect pattern.

**The notice's parts, in order:**

1. The words: `⬆ <span class="long">Shared Lists </span><N> is out<span class="long"> (this is <C>)</span>.`, so
   `⬆ Shared Lists <N> is out (this is <C>).` in full and `⬆ <N> is out.` short.
   - If `update.failed` is set, the words take the `--bad` colour and their `title` ends with that text. The failure
     itself is said in the toast (`say(msg, true)`, as now) and stays in ⓘ About: a second line would make the notice
     two lines tall.
2. The controls (`<UpdateControls notice …/>`, below). In the notice their labels' versions are `.long` spans:
   `⬆ Update<span class="long"> to <N></span>`, and the same for `⟳ Restart into <N>` and `⬇ Download <N>`.
3. `What’s new`: a button styled as a link (the notice's own `.link`: no border, no background, `--accent`, underlined)
   that opens ⓘ About scrolled to its "What's new" list, with `title="What changed in Shared Lists since this version"`.
4. `✕`: `aria-label="Not now"` and `title="Hide until a release changes Shared Lists again"`. It calls
   `skipVersion(offerKey(update.found))`. It is always Not now: the page's steps are in ⓘ About, not here.

**`SL/src/UpdateControls.svelte`.**

- **Props:** `{ release: Release; notice?: boolean; busy: boolean; saveNow: () => Promise<void>; say: (text: string, bad?: boolean) => void; go: (e: MouseEvent, url: string) => void; showSteps: () => void }`.
- `busy` is App's `working || !!filling`. `saveNow` keeps the comparison right away (below). `say` and `go` are App's.
  `showSteps` opens ⓘ About on its Updates row (`showAbout = 'updates'`; in About itself it does nothing more).
- It takes the links with `pick(release)`.
- **Its styles are its own** (scoped in the component). Brainrot's `small`, `ghost`, `muted` and `bad` classes don't
  exist in Shared Lists (1.2): it uses `app.css`'s plain `button` and `button.primary` (⬆ Update is `primary`), and an
  `<a>` that downloads is styled as a button here. A failure's colour is `var(--bad)`, muted text `var(--muted)`.
- **The branches:**

| Copy | Button | Its title |
|---|---|---|
| Desktop, `canSelfUpdate()`, exe and sig in the release | `⬆ Update to <N>`; while it runs `Updating…` (disabled); once in place `⟳ Restart into <N>` | `Downloads it, checks it’s the real thing, keeps the comparison and restarts the app`; once in place `Keeps the comparison and restarts into the new version` |
| Desktop that can't update itself (no key built in: a PR or local build) | `⬇ Download <N>`, an `<a>` to the exe's link (else `release.page`), opened through `go` | `Put the downloaded .exe in place of this one` |
| The page | `⬇ Download <N>`, `<a href={html ?? release.page} target="_blank" rel="noreferrer">`; on click `downloading = N`, then `showSteps()`: the steps show in ⓘ About, and the focus goes to their Done | `Save it in place of this file (same name and folder) and open that: the comparison kept here comes along` |

- **The page's steps** (`<p class="steps" data-test="update-steps">`) show **in ⓘ About only**, in place of the
  controls, while `update.downloading` is the offered version. Never in the notice: at 360 wide they made it 101px
  tall. After them, a `Done` button clears `downloading`. They read:
  `Downloading <N> in a new tab. Then save it over your old Shared Lists file (same name, same folder) and open it. The comparison kept here comes along.`
  If the release has no `shared-lists.html`, they read:
  `<N>’s page is open in a new tab: download shared-lists.html there. Then save it over your old Shared Lists file (same name, same folder) and open it. The comparison kept here comes along.`
- **`install()` (desktop):**
  1. `settleHeld(release)`, then `status = 'installing'`, then `failed = ''`.
  2. Unless `installed === N`: `await installUpdate(exe, sig)`, then `installed = N`.
  3. If `busy` (lists or details being read): `status = 'available'`, then
     `say('Version <N> is ready: ⟳ Restart into it once the lists are read.')`, and stop there.
  4. Otherwise `await saveNow()` and `await restartApp()`.
  5. **On error:** `status = 'available'`, then `failed = msg`, then `say(msg, true)`. `msg` is the Rust error's text,
     or `The update didn’t install.` when it has none. When the exe was already in place, `msg` is
     `Version <N> is in place, but Shared Lists didn’t restart (<why>). Press Restart again, or close the app and open it.`

**`saveNow` in App.svelte:**
`async function saveNow() { if (ready) await keep(toSaved(lists, decisions, details, $state.snapshot(ui.view))); }`.
The 500 ms `$effect` stays as it is. A restart through `request_restart()` is a normal exit, so window-state saves the
window's place too.

**`SL/src/About.svelte`**, a `<dialog>` built as `Matches.svelte` is: `showModal()` in an `$effect`, `onclose={close}`,
a click on the backdrop closes it, Esc closes it, `width: min(560px, calc(100vw - 24px))`, and
`max-height: calc(100vh - 24px); overflow: auto`, so at 400 tall it scrolls. Its styles are its own, scoped (as
`UpdateControls`'). Its parts, in order:

- **Header:** `<h2>About Shared Lists</h2>` and `✕` with `aria-label="Close"` and `title="Close (Esc)"`.
- **A `<dl>`:**
  - **Version:** `<C> (Windows desktop app)` or `<C> (single HTML file)`. A build without `__RELEASE__` adds
    `, a test build`.
  - **Updates:**
    - A `role="status"` span with one of these:
      - `Checking…`
      - `Version <N> is out.`
      - `✓ This is the newest version.`
      - `✓ Nothing new for Shared Lists: the releases since this one changed Brainrot Games Maker only.` This shows when
        `status === 'current'` and `found.latest` is newer than `C`.
      - `<error>.`
      - `Not checked on its own (the box below is off).`
      - `Not checked on its own (a test build).`
    - A muted `<error>.` beside `available` or `current`, as in Brainrot.
    - A muted `(checked <time>)` after it. `<time>` uses Brainrot's `checkedWhen`: a time today, else the date.
    - If `update.failed` is set, it shows in its own span, coloured `var(--bad)`.
    - Then, when a version is offered (`newest` is `held ?? found.latest`): the page's steps while
      `downloading === newest.version`, else `<UpdateControls release={newest} …/>`. Otherwise the link
      `Latest release ↗` to `${RELEASES}/latest`.
    - This row is `id="updates"`.
    - Then the button `Check for updates`, which calls `checkForUpdate(true)`. It is disabled while checking or
      installing.
  - **On its own:** `<label><input type="checkbox" checked={update.auto} onchange={…setAuto} /> Check for updates when it starts, then every hour</label>`.
    This is the setting, kept on this computer, not in the comparison or its file.
  - **What’s new**, shown when a version is offered:
    - The `id="whats-new"` heading `What’s new in Shared Lists since <C>`.
    - A `<ul>` of `found.changes`, each `<li>` reading `<span class="muted"><version> · <section></span> <text>`.
    - When `!found.complete`, a last line: `More releases came out before these: their notes are on GitHub ↗`, linking
      to `RELEASES`.
    - Then `The release on GitHub ↗`, linking to `found.latest.page`.
  - **Source:** `GitHub: vampiricwulf/Brainrot-Game-Maker ↗`, linking to
    `https://github.com/vampiricwulf/Brainrot-Game-Maker/tree/main/tools/shared-lists`.
- **Links** are `<a target="_blank" rel="noreferrer">`, whose `onclick` is App's `go` (passed as a prop). In the desktop
  app that hands them to the browser. `open_url` must allow them (2.6).
- **Opening it.** App has `let showAbout = $state<false | 'top' | 'updates' | 'whats-new'>(false)`. On mount,
  `'updates'` and `'whats-new'` scroll `#updates` or `#whats-new` into view; with the steps showing, the focus goes to
  their Done.
- **While it is open, nothing under it acts**, as with `showMatches`:
  - `keys()` leaves Ctrl+O, Ctrl+S and `/` alone.
  - `dropped()` doesn't open a dropped file: its check becomes `!showMatches && !showAbout`. (Today only `showMatches`
    is checked there, so a file dropped while About was open would open a comparison under the modal.) The drop overlay
    doesn't show either.

**Started from App.svelte's `onMount`, after `kept()`:** `void checkForUpdate(); recheckHourly();`.

### 2.6 The desktop app (Rust)

**`SL/src-tauri/Cargo.toml`:**

```toml
# In-place updates: a new version's signature is checked (minisign, as `tauri signer` makes it).
minisign-verify = "0.2.5"
base64 = "0.22"
```

Add it with `cargo add minisign-verify@0.2.5` (in `SL/src-tauri/`). `"0.2.5"` still lets Cargo pick a newer 0.2.x, and
this spec relies on 0.2.5's `trusted_comment()`. So check the lock: if it took a newer one, either
`cargo update -p minisign-verify --precise 0.2.5` (Brainrot's lock has 0.2.5), or keep the newer one once the tests that
read the trusted comment (section 3) pass with it. `base64 0.22.1` is already there. Commit the lock, then check
`cargo test --locked`. **No new plugin and no capability.** `SL/src-tauri/build.rs` is a plain `tauri_build::build()` with no command list,
so the app's own commands are allowed without one: `open_url` and `save_file` already work that way, with only
`core:default` and `http:default`. The check is the page's own `fetch`, because GitHub's API
sends `Access-Control-Allow-Origin: *` and the CSP is null. The download is Rust's `tauri_plugin_http::reqwest`, which
capabilities don't limit. `capabilities/default.json` stays as it is.

**`SL/src-tauri/src/update.rs`**, copied from Brainrot's with these differences:

- `pub const PUBLIC_KEY: Option<&str> = option_env!("SHARED_LISTS_UPDATE_PUBKEY");`, plus
  `pub fn key() -> Option<&'static str> { PUBLIC_KEY.filter(|k| !k.trim().is_empty()) }`. CI passes the variable even
  when it is blank, and a blank key means no key.
- `pub const EXE: &str = "shared-lists-portable.exe";`
- **`fn release_file(url: &str, name: &str) -> bool`** is the URL guard, in place of Brainrot's.
  - The ASCII-lowercased URL must start with
    `https://github.com/vampiricwulf/brainrot-game-maker/releases/download/`. It is lowercased because GitHub may write
    the owner with capitals.
  - It must have no `?`, `#`, white space or control characters.
  - It must be shorter than 500 characters.
  - It must end with `/` + `name`, compared exactly.
  - `download(client, url, name)` refuses anything else with `Updates only come from Shared Lists’ own files in the project’s GitHub releases.`
- **`verify(bytes, signature, key, name)`** checks the signature as Brainrot's does, then the signed file's name.
  - minisign-verify 0.2.5's `Signature::trusted_comment()` (its lib.rs about :277) returns the trusted comment, and it
    is covered by the signature (`PublicKey::verify` adds it to the signed message, about :338-341).
  - `tauri signer` writes it as `timestamp:<n>\tfile:<name>` (seen in Shared Lists' own `@tauri-apps/cli` binary):
    Brainrot's test signature reads `timestamp:1790888655\tfile:hello.bin`.
  - Take the part after `file:` and keep its last piece after any `/` or `\`. It must equal `name`.
  - So a Brainrot .exe, signed with the same key, can never be installed as Shared Lists, even if a link is mixed up.
- **Errors**, in Shared Lists' words:
  - Bad signature: `The download isn’t signed by the project’s key: it wasn’t installed.`
  - Wrong name: `The download is signed, but as another file, not Shared Lists’ .exe: it wasn’t installed.`
  - Unreadable signature: `The update’s signature isn’t readable.`
  - Unreadable key: `This app’s update key isn’t readable.`
  - No key: `This copy of Shared Lists can’t update itself: download the new version instead.`
  - Not a Windows program: `The download isn’t a Windows program: it wasn’t installed.`
  - Too big: `The download is far bigger than the app: it wasn’t installed.`
  - The download's failure: `The download failed (<why>). Check the connection and try again.`, with Brainrot's three
    whys.
  - `replace_exe`'s messages as Brainrot's, with "the app" for the app's name.
  - `Couldn’t find where this app is (<why>). Download the new version instead.`
- **`plain_error`** is copied into this file with its `FILE_IN_USE`, from `src-tauri/src/saves.rs:78-96`. There is no
  `crate::saves` here.
- The user agent is `Shared Lists updater`. The 20 s and 45 s timeouts and the 200 MB cap are as Brainrot's.
- `install(exe_url, signature_url)`:
  1. `key()?`.
  2. Download the exe with `release_file(…, EXE)`, then the sig with `release_file(…, "shared-lists-portable.exe.sig")`.
  3. `verify(&exe, &sig, key, EXE)`.
  4. Check the `MZ` header.
  5. `replace_exe(current_exe)`.
- `replace_exe`, `beside` and `clean_up_after_update` are as Brainrot's.

**`SL/src-tauri/src/main.rs`:**

- `mod update;`
- These commands:
  ```rust
  /// This build can update itself in place (it carries the key releases are signed with).
  #[tauri::command]
  fn can_self_update() -> bool { update::key().is_some() }
  /// Download a release's .exe, check its signature and name, and put it in place of this one (update.rs).
  #[tauri::command]
  async fn install_update(exe_url: String, signature_url: String) -> Result<(), String> { update::install(&exe_url, &signature_url).await }
  /// Restart (into the update): the normal exit, so the window's place is kept.
  #[tauri::command]
  async fn restart_app(app: tauri::AppHandle) { app.request_restart(); }
  ```
- Add the three to `generate_handler!`, and add `.setup(|_| { update::clean_up_after_update(); Ok(()) })`.
- **`allowed()`** also takes the project's GitHub pages: the releases page, a release's page, a download, the source and
  the issues.
  - Add `const PROJECT: &str = "https://github.com/vampiricwulf/brainrot-game-maker/";` and compare it with the
    lowercased URL. The other rules stay: under 500 characters, no white space, control characters or `"`.
  - `open_url`'s refusal becomes `Not a page of MyAnimeList, Kitsu, AniList or the project’s GitHub`.

### 2.7 The page (`shared-lists.html`)

It never updates itself, because a page can't replace its own file. It checks, says so, and offers `shared-lists.html`
to download, with the steps (2.5). Shared Lists isn't on the Pages site, so there is no ⟳ Reload branch. A browser copy
uses the page's `fetch` to GitHub's API, which works from `file://`.

### 2.8 CI and the release (`.github/workflows/build.yml`)

Every change here is additive.

- **`build`, step "Shared Lists, the page"** gains:
  ```yaml
  env:
    # A published release: it checks for newer ones when it starts.
    SHARED_LISTS_RELEASE: '1'
  ```
  It runs after "Stamp the version", so the page carries the release's number. It also runs on pull requests, as
  Brainrot's `BRAINROT_RELEASE` already does: harmless, as that page is never published.
- **`shared-lists-windows`:**
  - Its comment's last sentence becomes:
    `It's signed with the app's key (the same secrets) and updates itself: shared-lists-portable.exe.sig.`
  - `npx tauri build` gains:
    ```yaml
    env:
      SHARED_LISTS_RELEASE: '1'
      # The public half of the key releases are signed with (the app's: one key for both). Blank: it offers the download.
      SHARED_LISTS_UPDATE_PUBKEY: ${{ vars.UPDATE_PUBKEY }}
    ```
    `beforeBuildCommand` builds the page in the same process, so the flag reaches Vite, and Cargo sees the key.
  - A new step after "Collect the .exe":
    ```yaml
    - name: Sign the .exe for in-place updates
      shell: bash
      working-directory: tools/shared-lists
      env:
        TAURI_SIGNING_PRIVATE_KEY: ${{ secrets.UPDATE_SIGNING_KEY }}
        TAURI_SIGNING_PRIVATE_KEY_PASSWORD: ${{ secrets.UPDATE_SIGNING_KEY_PASSWORD }}
      run: |
        if [ -z "$TAURI_SIGNING_PRIVATE_KEY" ]; then
          echo "::notice title=Not signed::Shared Lists' .exe isn't signed: add the UPDATE_SIGNING_KEY secret (and UPDATE_PUBKEY variable) for in-place updates"
          exit 0
        fi
        npx tauri signer sign ../../out/shared-lists-portable.exe
        ls ../../out
    ```
    It runs from `tools/shared-lists` because that job installs only that folder's packages, whose `@tauri-apps/cli`
    has `tauri signer`.
  - The upload's `path` becomes the one glob `out/shared-lists-portable.exe*`, which takes the .exe and, when it was
    signed, the `.sig`. `if-no-files-found: error` stays: it still fails when the .exe is missing. Two literal paths
    would make the `.sig` line match nothing on a run without the secret, and whether upload-artifact then fails with
    `error` wasn't confirmed; one glob has no such question. (Brainrot's job uses globs too: `out/*.exe`, `out/*.sig`.)
    The artifact keeps its name, `shared-lists-windows`, so the release job's `shared-lists*` pattern still takes it,
    and its `out/*` upload takes the `.sig`.
  - The job doesn't run on pull requests (`if: github.event_name != 'pull_request'`), where the secrets are missing.
- **`release`:**
  - The file check keeps its four names. Its comment becomes `(The .sig files aren't asked for: there are none without the UPDATE_SIGNING_KEY secret.)`
  - In the notes, the Shared Lists .exe line becomes:
    `- \`shared-lists-portable.exe\`: Windows desktop app, no install needed (uses WebView2 too). It reads all three sites. It updates itself: ⬆ Update in its notice, or in ⓘ About, when a release changes it.`
  - The html line gains at its end: ` It says when a newer one is out.`
  - The title stays `Brainrot Games Maker $VERSION`.
- **`desktop.yml`:** no change. Its PR build has no key, so it offers the download path. Its `paths` don't list
  `src/lib/semver.ts`, `src/lib/release.ts` or `tools/shared-lists/src/**`, so a pull request that changes only those
  doesn't build the exe. A change there that breaks Shared Lists is still caught on pull requests by build.yml's `build`
  job, which runs Shared Lists' check, test and page build, and by the gate. `CLAUDE.md` says so (section 4).
- **Brainrot's update keeps finding only its own files.** Its exact-name lookup can't take
  `shared-lists-portable.exe.sig` for `brainrot-game-maker-portable.exe.sig`. The two e2e fakes get the new name
  (section 3) to show it.

---

## 3. Tests (GitHub faked everywhere: no network)

**`src/lib/release.test.ts`** (top folder, `npm test`):

- `releaseFrom` maps the tag (with and without `v`), the page, the notes and every asset.
- It refuses a draft, a prerelease, a missing tag and a non-object.
- It falls back to the page it is given.
- `toApi` then `releaseFrom` gives back the same release.

**`SL/src/lib/update.test.ts`** (Shared Lists' `npm test`, Node, a fake `fetch` and a `Map`-backed store):

- **`changesIn`:**
  - It takes `- Shared Lists: X (abc1234)` under `### Fixed` as `{ section: 'Fixed', text: 'X' }`.
  - It takes `- Shared Lists: X (abc1234).` as `X.`: the hashes go even with a full stop after them.
  - It strips `(569eefca, 7217631f, 39113098)` and `(abc1234; def5678)`, and keeps a parenthesis that isn't hashes,
    such as `(Windows, no install)`.
  - It takes `- **Shared Lists:** X` as `X`.
  - It joins an indented continuation line.
  - It strips backticks and `**`.
  - It ignores Brainrot's lines and everything after `**Downloads**`. The Downloads bullets that name
    `shared-lists-portable.exe` are not taken.
- **`found` and `offers`.** Use made-up versions, with the current version at 1.8.0:
  - The newest release, 1.9.0, has only Brainrot lines, and 1.8.0 is in the list. Nothing is offered: `complete` is
    true and `changes` is empty.
  - 1.9.0 has none, but 1.8.5 has a Shared Lists line. 1.9.0 is offered, with 1.8.5's line.
  - Fifteen releases (`PER_PAGE`), all newer, none with a line. It is offered (`complete` is false). Fourteen, all
    newer, none with a line: `complete` is true and nothing is offered.
  - A draft or prerelease that is newer is never `latest`.
  - The order isn't trusted: an older release listed first doesn't win.
  - This copy is the newest. Nothing is offered.
  - An empty list: `latest` is null, nothing is offered.
- **`offerKey`, and Not now across pushes** (the reason for the key):
  - 1.9.0 has a Shared Lists line. Its key is `1.9.0`.
  - Then 1.9.1 comes out with only Brainrot lines. `latest` is 1.9.1, `offers` is still true, and the key is still
    `1.9.0`: with `1.9.0` skipped, the notice stays hidden.
  - Then 1.9.2 has a Shared Lists line. The key is `1.9.2`: the notice is back.
  - Fifteen releases, all newer, none with a line: the key is `latest`'s version.
- **`askGitHub`:**
  - It asks `API` with `cache: 'no-store'`, and `API` has `per_page=15`.
  - It has no default `fetch`: called without one, it throws (the test passes `undefined` on purpose, with a cast) and
    nothing reaches the network.
  - `200 []` means no release. A 404 throws `GitHub answered 404`.
  - 403 and 429 throw `GitHub is busy: try again in a while`, and 500 throws `GitHub answered 500`.
  - Bad JSON throws `GitHub's answer couldn't be read: try again in a while`.
  - A success writes `sl.update`, and nothing under `jb.*`.
- **`networkError`:** a `TypeError` gives `Couldn't reach GitHub (offline?)`.
- **`lastHeard`:**
  - What `askGitHub` kept reads back.
  - Junk, a missing `at` and a bad `changes` item give null, or drop that item.
- **`pick`:** in a release that lists Brainrot's three files first, it returns only Shared Lists' links. With no `.sig`,
  `sig` is undefined.

**Rust** (`cargo test` in `SL/src-tauri/`, and CI's `shared-lists-rust`):

- `a_signed_download_passes_and_anything_else_is_refused`: Brainrot's test key and `HELLO_SIGNATURE`, copied. Named
  `hello.bin` it passes, and `hellO` fails.
- `a_download_signed_as_another_file_is_refused`: the same signature, checked against `shared-lists-portable.exe`, is
  refused with the wrong-name error.
- `a_signature_from_this_folders_tauri_signer_passes`: shows the trusted comment's format from the same CLI version CI
  signs with. Make it once, outside the repository:
  1. `npx tauri signer generate --ci -p test -w <scratch>/sl-test.key` (run in `SL/`).
  2. Write `MZ test` to `<scratch>/shared-lists-portable.exe`.
  3. `npx tauri signer sign -f <scratch>/sl-test.key -p test <scratch>/shared-lists-portable.exe`.
  4. Put the `.pub`'s text and the `.sig`'s text in the test as constants. **Never commit the private test key.**

  `verify(b"MZ test", SIG, KEY, EXE)` passes.
- `replace_keeps_the_old_file_aside` and `unreadable_keys_and_signatures_are_refused`, copied.
- `only_the_projects_release_files_download`:
  - These pass: `https://github.com/vampiricwulf/Brainrot-Game-Maker/releases/download/v1.2.3/shared-lists-portable.exe`,
    the same with `VampiricWulf`, and the `.sig` with its name.
  - These are refused: `brainrot-game-maker-portable.exe`, another repository, `http://`, `…/shared-lists-portable.exe.evil`,
    a `?` or `#`, and a space.
- `a_blank_key_is_no_key`: `PUBLIC_KEY.filter`'s rule, written as a small pure function and tested with `Some("  ")`.
- `only_the_list_sites_pages_open` gains the project's releases, a release's page, its issues page, and the capitalised
  owner. It refuses `https://github.com/someone-else/x` and `https://github.com.example.com/vampiricwulf/brainrot-game-maker/`.

**Brainrot's e2e** (it has to show its update still takes only its own files):

- `tests/e2e/update.mjs`, in the fake release's asset list (:20-29): add `'shared-lists-portable.exe.sig'` beside
  Shared Lists' other two.
- `tests/e2e/desktop.mjs`, in the fake `latest.assets` (about :287): the same.

**Shared Lists' page, checked by hand** with a script of one's own (CLAUDE.md: "Until it has e2e files…"). It is not
committed.

- **Setup:**
  - Run `dist/index.html` in the tests' Chromium.
  - Register `context.route(/^https?:/, (r) => r.abort())` first, then
    `context.route('https://api.github.com/**', fake)`, which Playwright matches first.
  - The fake answers a made-up list with `access-control-allow-origin: *`. Its notes have
    `- Shared Lists: A made-up change (abc1234)` and its assets include Brainrot's files.
  - `addInitScript(() => localStorage.setItem('sl.updateCheck', 'on'))`.
  - Stub `window.open` or catch the popup, so nothing is opened for real.
- **Check, at 360×400, 480×400 and 1280×800, with no lists and with a made-up comparison (Open…) of 3 accounts:**
  - The notice is one line: its height is no more than one button row, about 28px, and never wraps. Measure `.main`
    with and without it (revision 1's figures are in 2.5): it loses only the notice's height and the row gap.
  - The notice's words and buttons, with nothing overlapping; at 360 the short words, at 1280 the long ones.
  - With ⓘ, where the accounts button wraps: `▸ 3 accounts ●●●` stays beside the h1 at 360, and a longer label wraps
    only if it wrapped before ⓘ too (measure both).
  - The ⓘ dot, and ⓘ's width not changing with it.
  - What's new opens ⓘ About on the list. About scrolls at 360×400.
  - ⬇ Download's `href` is the fake's `shared-lists.html` link, never Brainrot's.
  - ⬇ Download opens ⓘ About on the steps, the focus on Done; Done puts them away. The notice doesn't change height.
  - With About open, a `.json` dropped on the page isn't opened.
  - Not now hides the notice, and it stays hidden after a reload, and after a newer list whose new releases have only
    Brainrot lines. A newer list with a Shared Lists line brings it back, and the live region speaks once.
  - With the box off, no request is made.
  - A start with the route aborting falls back on `sl.update`.
  - A list whose newest release has only Brainrot lines shows no notice, and ⓘ About says
    `✓ Nothing new for Shared Lists: …`.
  - The hourly check, with `page.clock`: a newer list shows its notice only after 4 s without a key or click.
- **The desktop exe, driven over CDP** as CLAUDE.md says (`WEBVIEW2_USER_DATA_FOLDER` set to a temp folder, and the
  window-state file deleted afterwards):
  - A local build has no key, so ⬇ Download shows.
  - What's new and the links open, with no `open_url` refusal in a toast.
- **After the change is released, by hand:** the self-update path can only be run against a real release. The first
  keyed release can update to the next one that has a Shared Lists line. Then check that ⬆ Update restarts as the new
  version with the comparison kept, and that `Shared Lists.exe.old` is gone after the next start.

---

## 4. Docs

- **`CLAUDE.md`, the Shared Lists section.**
  - "It is not on the GitHub Pages site, isn't signed and has no update check." becomes:
    "It is not on the GitHub Pages site. It checks for updates as this app does, with its own code
    (`src/lib/update.ts`, `sl.*` storage keys), and offers only releases whose notes have a "Shared Lists: " line. Its
    .exe is signed with this app's key (`shared-lists-portable.exe.sig`) and updates itself in place. Its update finds
    its files by their exact names (`ASSETS` in its `src/lib/update.ts`): never rename those either."
  - A new point: "The release parsing (`src/lib/release.ts`) and `src/lib/semver.ts` at the top folder are shared with
    it by relative imports: keep both free of imports. A change to either is checked for Shared Lists by CI's build job
    (its check, tests and page build) and the gate, not by `desktop.yml`, whose `paths` don't list them. Its Rust
    `update.rs` is a copy of this app's on purpose (docs/SHARED-LISTS-UPDATER-SPEC.md 2.1)."
  - The point "Its lines in `CHANGELOG.md` go under the usual Added / Changed / Fixed, each starting "Shared Lists: ""
    becomes a hard rule: "Every change to Shared Lists that its users would notice gets a line in `CHANGELOG.md`,
    under the usual Added / Changed / Fixed, starting exactly `- Shared Lists: ` (not in bold). That includes a Tauri,
    WebView2 or crate bump that changes what its .exe does. **Its update offers a release only when the release's notes
    have such a line**: a change without one never reaches the copies already out there until a later release has one."
  - In "Still to do": e2e files must also route `api.github.com` to a fake.
- **`.claude/commands/changelog.md`**, step 1, gains: "A change to Shared Lists (`tools/shared-lists/`) that its users
  would notice needs a line starting exactly `- Shared Lists: `: its updater offers a release by those lines only. Look
  at `git log -- tools/shared-lists` for the commits not pushed yet."
- **`docs/development.md`.**
  - "Each release has five files" becomes six, and "(but the `.sig`" becomes "(but the two `.sig` files".
  - The table row becomes `shared-lists-portable.exe`, `shared-lists-portable.exe.sig` | "Shared Lists' desktop app and
    its signature (the same key), for its updates in place".
  - The paragraph on `ASSETS` gains "Shared Lists does the same with its own (`ASSETS` in
    `tools/shared-lists/src/lib/update.ts`)".
  - "Signing the desktop app's updates" gains: "Shared Lists' .exe is signed with the same key in its own job
    (`shared-lists-windows`), and its public key is built in as `SHARED_LISTS_UPDATE_PUBKEY`. A release with no change to
    Shared Lists isn't offered to it."
  - The environment variable table (about :158-168) gains two rows after `BRAINROT_UPDATE_PUBKEY`:
    - `SHARED_LISTS_RELEASE` | `npm run build` in `tools/shared-lists` (and its `desktop:build`) | "`1`: a published
      release, which checks for newer versions when it starts. Only CI's release builds set it."
    - `SHARED_LISTS_UPDATE_PUBKEY` | `npm run desktop:build` in `tools/shared-lists` (compiled into its Rust app) | "The
      public key its updates must be signed with: the same as `BRAINROT_UPDATE_PUBKEY`. Unset or blank: it offers the
      download instead of updating itself."
- **`SL/README.md`.**
  - :11 becomes: "Both are in every release. Each says when a release with changes to it is out (ⓘ About can turn
    that off). The desktop app updates itself; the page offers the new file to download."
  - :102-103 gains: "CI signs the .exe with the app's update key."
  - The `src/lib` list gains `update.ts` (which release is offered, from GitHub's list: plain, tested) and
    `update.svelte.ts` (when it asks, held until the hands are still).
  - The `src-tauri/` point gains: "`update.rs` (a copy of the app's): downloads a release's .exe, checks its signature
    and name, and puts it in place. The update check is the page's own fetch (GitHub's API answers web pages) and the
    download is Rust's: neither needs a capability."
- **`build.yml`'s comments**, as in 2.8.

## 5. Changelog lines

Under `## Unreleased`:

- `### Added`: `Shared Lists: it says when a newer version with changes to it is out, under the header, with what changed (it checks when it starts and every hour; ⓘ About can turn that off). The desktop app updates itself in place: ⬆ Update checks the download is signed by the project, keeps the comparison and restarts. The page offers the new file to download.`
- `### Added`: `Shared Lists: ⓘ About, beside its name: the version, Check for updates and what’s new.`

Brainrot's move of the release parsing into `release.ts` changes nothing anyone sees, so it gets no line.

---

## Build steps

Each step is one commit to `main`. A step that has a changelog line commits it under `## Unreleased`. After each step,
run the fast checks:

- At the top folder: `npm run build`, `npm run check`, `npm test`, `npm run check:e2e`, `npm run format`.
- In `tools/shared-lists`: `npm test`, `npm run check`, `npm run build`.
- For a Rust step: `cargo test` in its `src-tauri/`.

Run `npm run gate` once at the end, in the background. Never push, stamp or bump.

1. **The shared release parsing.**
   - Create `src/lib/release.ts` and `src/lib/release.test.ts`. Brainrot's `update.svelte.ts` imports them, with no
     change in behaviour.
   - Run `node scripts/e2e-shard.mjs update desktop --quiet`.
   - Title: `Update: the release parsing in a file of its own, to share with Shared Lists`.
2. **Shared Lists' Rust.**
   - Make the test signature with this folder's `tauri signer` first (section 3).
   - `update.rs` (the copy, with the file-name check, the URL guard, `key()` and `plain_error`), the three commands,
     `.setup`, `allowed()`'s GitHub prefix, Cargo.toml, Cargo.lock, and the tests.
   - Run `cargo test` and `cargo test --locked`.
   - Run `npm run desktop:build`: it builds with no key.
   - Title: `Shared Lists: the desktop app can put a signed new version in place of itself`.
3. **Shared Lists' page.**
   - `vite.config.ts` (`define`, `server.fs.allow`) and `build-info.d.ts`.
   - `update.ts` and `update.test.ts`, then `update.svelte.ts`.
   - `UpdateControls.svelte`, `About.svelte` (each with its own styles), `.sr-only` in `app.css`, and App.svelte's
     ⓘ in `.brand`, the one-line notice, the live region, `saveNow`, `showAbout` (in `keys()` and `dropped()`) and the
     start-up calls.
   - Check that `npm run dev` loads the page through the allow list.
   - Run the hand-run page check (section 3) at 360×400, 480×400 and 1280×800. Rebuild the exe, then drive it over CDP.
   - Commit both changelog lines.
   - Title: `Shared Lists: says when a newer version is out and updates to it, with ⓘ About`.
4. **CI, the e2e fakes and the docs.**
   - build.yml (2.8): the page's flag, the job's env, the signing step, the `.sig` upload, the release's comment and
     notes.
   - `update.mjs` and `desktop.mjs` get `shared-lists-portable.exe.sig`. Run
     `node scripts/e2e-shard.mjs update desktop --quiet`.
   - `CLAUDE.md`, `.claude/commands/changelog.md`, `docs/development.md` (with its two new variable rows),
     `SL/README.md`, and the note in Brainrot's `update.rs`.
   - Title: `Shared Lists: its .exe is signed with the app's key, and the release says it updates itself`.
5. **The gate**, `npm run gate`, in the background. Fix what it finds, each fix in its own commit.

**Not in this build**, to file:

- **Brainrot's blank-key bug.** Its `can_self_update` (`src-tauri/src/main.rs` :728-732) is `PUBLIC_KEY.is_some()`. With
  the `UPDATE_PUBKEY` variable unset, Actions passes `${{ vars.UPDATE_PUBKEY }}` as an empty string, `option_env!` gives
  `Some("")`, and ⬆ Update shows, then fails with "key isn't readable". The fix is Shared Lists' `key()` rule (a blank key
  is no key), but it is a change to Brainrot's update code and goes in a commit of its own.

- Brainrot's own URL guard (`update.rs` :109) takes any GitHub release download, and its signature check doesn't look at
  the file's name. With one key for both apps, a mixed-up link could install Shared Lists as Brainrot. Fixing it is a
  change to Brainrot's riskiest code and needs a decision of its own. Shared Lists' copy does both checks from the start.
- Shared Lists' e2e files (CLAUDE.md "Still to do"). Once they exist, the hand-run update check above becomes one of
  them, with `api.github.com` routed to a fake.
- Copies of Shared Lists released before this change have no key and no check. They can never update themselves: their
  users download the first release with this change by hand once. Its release notes say Shared Lists now updates itself
  (2.8).
