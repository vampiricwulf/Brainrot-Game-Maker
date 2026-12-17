# Development

[← Back to the README](../README.md)

The app is built with Svelte 5, TypeScript and Vite, bundled into a single HTML file. The desktop app uses
[Tauri](https://tauri.app) (`src-tauri/`).

## Setup

You need Node 22.18 or newer (`scripts/version.mjs` imports a `.ts` file, which Node runs as is from 22.18; CI uses
Node 22). Then, from the repo root:

```sh
npm ci                 # the app's packages
(cd buzzer && npm ci)  # the buzzer server's packages (the phone e2e tests run it)
(cd tools/shared-lists && npm ci)   # Shared Lists' packages (the gate checks it)
npx playwright-core install --only-shell chromium   # the e2e tests' browser (add --with-deps on Linux for its libraries)
```

Instead of installing a browser you can point the tests at a Chromium or Chrome you have, with `CHROMIUM_PATH` (below).
The desktop apps (this one's and Shared Lists') also need Rust and the [Tauri prerequisites](https://tauri.app/start/prerequisites/).

## Commands

Run these from the repo root. The times are rough.

```sh
npm run gate           # CI's checks in one command (all but the desktop apps' builds and Rust tests): the build
                       # job's checks, stopping at the first failure, then every end-to-end file three at a time
                       # (--quiet); prints each step's time.
                       # npm run gate -- --jobs 4, or --e2e 3 (one shard) / --e2e none (no end-to-end files)
                       # The steps before the end-to-end files take about a minute and a half.
npm run dev            # dev server
npm run build          # → dist/index.html (one self-contained file), about 8 s
npm run check          # type-check (svelte-check; a warning fails it too), about 25 s
npm run check:e2e      # type-check the e2e files marked // @ts-check (tests/e2e/tsconfig.json), about 6 s; CI and the gate run it
npm run format         # format the code with Prettier, about 25 s
npm run format:check   # only check it, 25 to 55 s the first time, then about 3 s: it keeps Prettier's cache (a new one
                       # when Prettier, its Svelte plugin or .prettierrc change; scripts/format.mjs). CI checks without it
npm test               # unit tests (Vitest: src/, buzzer/ and scripts/), about 30 s
(cd buzzer && npm run check)   # type-check the buzzer Worker and phone page (CI runs it; the root check doesn't)
npm run test:quick     # the quick end-to-end test (tests/e2e/smoke.mjs), about 100 s; CI waits for it before releasing
node tests/e2e/goon.mjs        # one end-to-end file (build first), every check's line: 5 s to about 3 min (hostlayout
                               # is the slowest; give it a 5-minute command timeout, or run it in the background)
node scripts/e2e-shard.mjs goon hostlayout --quiet   # the files named (goon, goon.mjs or tests/e2e/goon.mjs), with
                               # --quiet (a line for a pass, the last 80 lines for a fail) and --jobs as for a shard
node scripts/e2e-shard.mjs 3   # one CI shard (1–5 or rest; scripts/e2e-shard.mjs lists them), 6–8 min each
npm run test:e2e       # the whole end-to-end suite, one file after another, going on past a failure: about 35 min
                       # (CI runs it in six shards alongside the release)
node scripts/e2e-shard.mjs all --jobs 3   # the same, three files at a time (any shard or buzzer takes --jobs too),
                                          # about a third of the time: shard 5 took 1m48s, against 5m11s one at a time
node scripts/e2e-shard.mjs 5 --quiet      # a passing file is one line; a failing one shows its last 80 lines
                                          # (E2E_QUIET=1 does the same; CI keeps the whole output)
npm run test:buzzer    # only the phone-buzzer end-to-end files (they start a local buzzer server)
npm run screenshots    # regenerate docs/screenshots (build first)
npm run desktop:dev    # the desktop app around the dev server (it starts npm run dev; needs Rust + Tauri prerequisites)
npm run desktop:build  # Windows app (needs Rust + Tauri prerequisites)
(cd src-tauri && cargo test)   # the desktop app's Rust tests; no build needed (CI runs them too; needs Rust + Tauri prerequisites)

# Shared Lists (tools/shared-lists/), from its own folder: the gate and CI run the first three; the top folder's
# npm run check, npm test and npm run build don't look at it
npm run check          # type-check, about 3 s
npm test               # unit tests, about 1 s, no network (npm run test:live reads real accounts: see its README)
npm run build          # → its dist/index.html, about 1 s
npm run desktop:build  # its Windows app, 1.5 minutes or more; (cd src-tauri && cargo test) for its Rust tests
```

### End-to-end tests

Each `tests/e2e/*.mjs` file is a plain Node script that drives the built app, `dist/index.html`, in headless Chromium
(through `playwright-core`), opened from disk as a user would. Build first: a file refuses to run against a
`dist/index.html` older than the sources it's built from, so it never quietly tests an old build (set `APP_FILE` to
test another file). Shared steps are in `tests/e2e/helpers.mjs`, including `startBuzzer()`, which runs the buzzer
server locally under `wrangler dev` for the phone tests. No test may reach the real buzzer server or GitHub.

Files can run side by side (`--jobs N` on `scripts/e2e-shard.mjs`): a server a test starts later gets its port from
`freePort()` in `tests/e2e/helpers.mjs`, which claims it for that test's process (a file in the temp folder,
`brainrot-e2e-ports/`), so two tests never get the same one. Temporary state goes in a temp folder of the test's own;
what a test saves to look at afterwards or to open again (exported games, saved files, screenshots) goes in the repo's
`test-results/` through `resultsPath()` in `helpers.mjs`, which finds it wherever the file is run from (the shard check
refuses a `'test-results/…'` path written out, which would be relative to the current folder).
With `--jobs` above 1, or `--quiet`, each file's output is held back and printed when it ends.

#### Writing an e2e file

Start from a file like it and keep to `tests/e2e/helpers.mjs` for the common steps; `node scripts/e2e-shard.mjs
--check` (the build job runs it) refuses a file with its own copy of these:

- `appFile()` for the app to open, and `failureShots(name, browser)` in the `catch`, so a failure leaves its pictures
  where CI keeps them.
- `launchChromium(opts)` to start the browser (never `chromium.launch` or `CHROMIUM_PATH` by hand).
- `assert(cond, msg)`: prints `  ✓ msg`, or throws `Assertion failed: msg`. Put what was seen into `msg`, or use
  `assertEq(actual, expected, msg)`, which says both values when they differ. End with one `… passed.` line.
- `until(cond, { timeout, every, what })` to wait for something: the truthy value, or `false` after `timeout` (15 s;
  check it with `assert(await until(…), '…')`), or a `never: <what>` failure when `what` is given. A file whose waits
  all want other defaults sets them once: `const until = untilWith({ timeout: 20_000, every: 100 })`. `sleep(ms)` for a
  plain pause.
- `section(title)` to print a section's heading (`---------- title ----------`).
- `startBuzzer(prefix, { vars })` for a buzzer server (its `base` and `port`, `stop()`, `restart()`).

Finding the app's big parts: the most-used structural parts carry a valueless `data-*` hook beside their class, and
`helpers.mjs` has a helper for each that finds it by the hook, so a restyle that renames a class doesn't break the
tests. Each takes where to look (a page, a locator or a frame) and `locator()`'s options, and they nest:
`boardTilesIn(boardIn(stageBoxIn(page)))`, `statusLineIn(host, { hasText: 'Answer hidden' })`,
`playerRowsIn(page).nth(2).locator('.sel')`.

| Helper | Hook | Was |
|---|---|---|
| `stageBoxIn` | `data-stage-box` | `.stage-box` |
| `hostPanelIn` | `data-host-panel` | `.panel` |
| `statusLineIn` | `data-host-status` | `.panel .status` |
| `playerRowsIn` | `data-player-row` | `.panel .p` |
| `awardRowIn` | `data-award-row` | `.panel .award` |
| `toolsRowIn` | `data-tools-row` | `.panel .toolsrow` |
| `rpgBoxIn` | `data-rpg-box` | `.mode-host.rpgbox` (an adventure's box) |
| `confirmStrip` | `data-confirm-strip` | `.panel .confirm` |
| `boardIn` | `data-board` | `.board` |
| `boardTilesIn` | `data-board-tile` | `.board .tile` |
| `toastsIn` | `data-toast` | `.toast` |
| `finalControlsIn` | `data-final-controls` | `.fj` |
| `roundNavIn` | `data-round-nav` | `.rn` |
| `roundTabsIn` | `data-round-tab` | `nav > button.round-tab` (the editor's) |
| `statusBarIn` | `data-status-bar` | `.status-bar` |
| `inspectorIn` | `data-inspector` | `.insp` |

New code uses the helpers; older selectors move over as they're touched (the shard check doesn't enforce it). A hook
goes on every element the "Was" selector finds, so the two find the same things (the editor's own `.tile`s, outside a
`.board`, have none), and it never carries a value: no card words, answers, picks or names. The classes stay for the
CSS. Child selectors (`.play > .panel`, `.rn > button`), a class plus its state (`.panel.side`, `.round-tab.active`) and
selectors inside `page.evaluate()` stay as classes, though inside one the hook works too (`[data-host-status]`). A new
hook is worth it only for a part many tests find; for the rest, a role, label or text (`getByRole`, `getByText`) is
better than a class.

The tools row's 🤫 Cards has a helper of its own, `cardsTool(page)`: its `button` (`[data-cards-tool]`, the count in
`data-cards-out-count`), its `dialog` (named Cards), `openSend()` (opens the box if it's shut, and returns it) and
`openOutNow()` (opens it and unfolds Out now, and returns the list, `[data-cards-out]`). Both open only what's shut: a
second click on the button would close the box.

Type-checking: `npm run check:e2e` (CI and `npm run gate` run it) checks every e2e file that starts with `// @ts-check` against `helpers.mjs`'s
JSDoc types and Playwright's (not strict; `tests/e2e/window.d.ts` allows the tests' own `window.__…` hooks). Inside a
`page.evaluate()` callback an element is a plain `Element`, so a property of one kind of element needs a JSDoc cast,
e.g. `/** @type {HTMLInputElement} */ (el).value` (a cast is only a comment and brackets, so the callback still runs
in the page; a helper it calls must be defined inside it). Give a new file `// @ts-check` and keep the check clean.
Not checked yet (each has errors to fix first, mostly such casts): a11y, board, boardedit, boardgame, buzzerroom,
convert, datasafety, dealcaptain, desktop, editorfeatures, editorfixes, editormedia, goon, history, hosting,
hostlayout, links, lists, mediafixtures, partner, partnersend, partnerteams, phonecards, phonecopies, playcopies,
pregame, remotebuzz, rounds, rpg, save, slideeditor, smoke, spyfall, stagemedia, stream, themes, update, videoedit
and worldfixes. To see one's errors: `npx tsc -p tests/e2e/tsconfig.json --checkJs`, which checks every file.

Fonts: some layout checks measure rows and buttons, and assume CI's fonts, which have no Inter. `tests/e2e/helpers.mjs`,
which every file imports, points Chromium at `tests/e2e/fonts.conf` (this machine's fonts minus Inter) unless
`FONTCONFIG_FILE` is already set.

### Environment variables

| Variable | Read by | What it does |
|---|---|---|
| `CHROMIUM_PATH` | e2e tests, `scripts/screenshots.mjs` | The browser to run. Unset: `/opt/pw-browsers/chromium` if it exists, else the one `npx playwright-core install` put in place. |
| `APP_FILE` | e2e tests | The app file to test, instead of `dist/index.html`. |
| `SCREENSHOTS` | e2e tests | A folder for the pictures some files take as they go (`smoke.mjs`: one per step). CI sets it to `test-results/screenshots`; a failing run leaves its pictures and traces in `test-results/`, which CI keeps. `scripts/e2e-shard.mjs` deletes a file's own failure pictures and trace (`<name>-failure.png`, `<name>-<page>-failure.png`, `<name>-trace.zip`) just before it runs that file, so the ones there are from its latest run; exports and other files' pictures stay. |
| `SHOTS`, `PASS_SHOTS` | other e2e files | The same, for the files that read these names instead (`PASS_SHOTS`: `pass.mjs`). |
| `FONTCONFIG_FILE` | Chromium | The fonts the tests use; unset, `tests/e2e/fonts.conf`. |
| `E2E_QUIET` | `scripts/e2e-shard.mjs` | `1`: as `--quiet` (a passing file prints one line; a failing one, its last 80 lines). |
| `VITE_BUZZER_URL` | `npm run build` | The buzzer server built in for phone buzzers (blank: none built in). For a local one, `http://localhost:8787` from `cd buzzer && npx wrangler dev`. CI builds the release with the `BUZZER_URL` repository variable. |
| `BRAINROT_RELEASE` | `npm run build` | `1`: a published release, which checks for newer versions when it starts. Only CI's release build sets it. |
| `GITHUB_SHA` | `npm run build` | The commit shown in ℹ About (unset: the checkout's own). |
| `BRAINROT_UPDATE_PUBKEY` | `npm run desktop:build` (compiled into the Rust app) | The public key desktop updates must be signed with (see below). Unset: the app offers the download instead of updating itself. |
| `SHARED_LISTS_RELEASE` | `npm run build` in `tools/shared-lists` (and its `desktop:build`) | `1`: a published release, which checks for newer versions when it starts. Only CI's release builds set it. |
| `SHARED_LISTS_UPDATE_PUBKEY` | `npm run desktop:build` in `tools/shared-lists` (compiled into its Rust app) | The public key its updates must be signed with: the same as `BRAINROT_UPDATE_PUBKEY`. Unset or blank: it offers the download instead of updating itself. |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | the buzzer deploy, `buzzer/measure-files.mjs` | See [`buzzer/README.md`](../buzzer/README.md). |

## Where things are

| Path | What's there |
|---|---|
| `src/App.svelte`, `src/main.ts` | The app's start: the first screen, then the editor or play |
| `src/PlayerHome.svelte` | The start screen of an exported, play-only game file |
| `src/lib/` | Model (`model.ts`), game flow and scoring (`session.ts`), tools, media, saving, partner clues and cards (`partner.ts`), tiles placed at random (`placement.ts`: one rule under Daily Doubles and partner clues), RPG (`rpg.ts`) and board game (`boardgame.ts`) logic, and the phone protocol (`buzzproto.ts`) |
| `src/lib/shrink/` | 🗜 Smaller copies of files for phones, and 🔄 Convert |
| `src/lib/slide/`, `src/lib/rpg/`, `src/lib/boardgame/` | Components the editor and play share (media players, avatars, board spaces) |
| `src/editor/` | The editor: `slide/` the slide editor, `tools/` the wheel, dice and deal editors, `rpg/` and `boardgame/` those rounds' editors |
| `src/play/` | Hosting: `Play.svelte` (play state and keys), `HostPanel.svelte` (the panel's layout), the stage and the audience view |
| `src/play/host/` | The host panel's boxes, `goon.ts` (the blue button and the check before going on), `verbs.ts` (every host button's words and keys), and parts of `Play.svelte`'s script, each made by a `create…()` that Play calls once with its own state as getters and setters: `phones.svelte.ts` (phone buzzers), `pregame.svelte.ts` (the pre-game screen), `partner.svelte.ts` (partner clues), `midgame.svelte.ts` (players mid-game, a board game's moves) |
| `src/play/tools/`, `src/play/rpg/`, `src/play/boardgame/` | The wheel, dice and roll-off on screen; RPG and board game play |
| `src/audience/` | The audience and scores windows, and the 🪟 card window |
| `src/test/` | Vitest's environment for `*.svelte.test.ts` files |
| `src-tauri/` | The desktop app |
| `buzzer/` | The buzzer server: a Cloudflare Worker (`src/`) and the phone page (`phone/`), with its own packages. [`buzzer/README.md`](../buzzer/README.md#local-development) says how to run one locally |
| `tests/e2e/` | Browser tests (`helpers.mjs`: the shared steps) |
| `tools/shared-lists/` | Shared Lists, a tool of its own that compares accounts' anime and manga lists: its own packages, page and desktop app. [Its README](../tools/shared-lists/README.md) says how it's used and worked on |
| `scripts/` | The gate (`gate.mjs`, `npm run gate`), the e2e shard list and runner (`e2e-shard.mjs`), the version and changelog script (`version.mjs`, with the files that carry the version in `version-files.mjs`), the build's version, commit and date shown in ℹ About (`build-info.mjs`, read by `vite.config.ts`) and the screenshot script (`screenshots.mjs`) |

Unit tests sit next to the code they test (`*.test.ts`).

The app, the buzzer server and the phone page are three versions that can each be older than the others: a host runs
an older app, a self-hosted server isn't deployed again, a phone keeps a page open from before a deploy. So a new
phone field follows the same pattern (`buzzer/README.md` lists each one): the room names a feature in
`welcome.features` (`ROOM_FEATURES` in `src/lib/buzzproto.ts`), and the app sends the new field only to a room that
lists it, while it keeps sending the old field to every room until the old one is retired; the room's `phoneView`
works the new field out from the old ones when a host doesn't send it; and a phone page says its `PHONE_PAGE` with
each `join`, so the room can keep giving an older page the fields it reads (bump `PHONE_PAGE` when the page starts
reading a new field). Add a unit test in `buzzer/src/room.test.ts` for each pair: an old host with a new room, and an
old page with a new room. Retiring an old field to a room that lists the new one waits until a release with the room's
side has been out a week and the server deployed with it, so pages from before have reloaded: the old verdict fields
wait on `OLD_VERDICTS_TO_RESULTS_ROOMS` in `src/lib/buzz.ts` (true until then; false stops them going to a room that
lists `'results'`, while rooms without it keep getting them).

Code is formatted with [Prettier](https://prettier.io/) (and prettier-plugin-svelte for the components): run
`npm run format` before you commit, and `npm run format:check` says whether anything is left (`npm run gate` runs it;
CI runs the same check without its cache). Prettier now and then lays out a long call chain (`a.locator(…).evaluateAll(…)`) differently on a second
run, so if `npm run format:check` still finds a file after `npm run format`, run `npm run format` once more.
`.prettierrc` holds the settings, matched to the code as it was: single quotes, 160 columns (comments are
still wrapped by hand at about 120), and `htmlWhitespaceSensitivity: "strict"`, so Prettier never adds or takes away a
space between elements, which would change the text on screen. `.prettierignore` leaves out Markdown, lockfiles, build
output and the two pages whose markup is used as written (`index.html` and `buzzer/phone/index.html`). `.editorconfig`
tells editors to save files as UTF-8 with LF line ends, a final newline, no spaces at line ends (except in Markdown)
and 2-space indents (4 in the Rust and Cargo files, which Prettier doesn't format).

The whole code was reformatted in one commit, listed in `.git-blame-ignore-revs`. So that `git blame` looks past it
to the commit that really wrote each line, run once in your clone:

```sh
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

(GitHub's blame view reads the file by itself.)

The specs:

- [`SPEC.md`](SPEC.md): the Jeopardy modes, the editor, play, the host panel's rules and the audience view. Current.
- [`GAMES-MAKER-SPEC.md`](GAMES-MAKER-SPEC.md): round modes, the RPG and the board game. Built; kept for how and why.
- [`PARTNER-CLUES-SPEC.md`](PARTNER-CLUES-SPEC.md): 🤝 partner clues, 🤫 cards on phones and 🎭 Deal. Built; its
  line references are historical, and SPEC.md wins where they differ.

## Versions and releases

Versions follow [Semantic Versioning](https://semver.org). CI releases every push to `main` as `vX.Y.Z`
(`.github/workflows/build.yml`). `scripts/version.mjs` picks the number from the last release and the `CHANGELOG.md`
lines the push adds:

| Changelog lines added | Version step |
|---|---|
| Only under **Fixed** | patch (1.4.2 → 1.4.3) |
| Anything under **Added**, **Changed** or **Removed** | minor (1.4.2 → 1.5.0) |
| A line marked **Breaking** (for example, saves older versions can't open) | major (1.4.2 → 2.0.0) |

A push that adds no changelog lines is still released, as a patch whose notes say "Behind-the-scenes changes only", so
a missing line means the wrong version and empty release notes.

The release notes are the changelog lines added since the last release. The same push also puts the release file up as the GitHub Pages site
(https://vampiricwulf.github.io/Brainrot-Game-Maker/, the `site` job uploads it and the `pages` job deploys it); Pages must be on in the repository's
Settings, Pages, with Source "GitHub Actions".

Each release has six files, and CI publishes nothing while one of them is missing (but the two `.sig` files, which need
the signing key below):

| File | What it is |
|---|---|
| `brainrot-game-maker.html` | The app in one file |
| `brainrot-game-maker-portable.exe`, `brainrot-game-maker-portable.exe.sig` | The desktop app and its signature, for updates in place |
| `shared-lists.html` | Shared Lists (`tools/shared-lists/`) in one file. It isn't on the Pages site |
| `shared-lists-portable.exe`, `shared-lists-portable.exe.sig` | Shared Lists' desktop app and its signature (the same key), for its updates in place |

The app's update check finds its own files by their exact names (`ASSETS` in `src/lib/update.svelte.ts`), as every
version released so far does: the other files never matter to it, and its own can't be renamed. Shared Lists does the
same with its own (`ASSETS` in `tools/shared-lists/src/lib/update.ts`).

- `package.json`'s version is a floor. To make a deliberate jump, set it by hand: `node scripts/version.mjs set 2.0.0`.
- `node scripts/version.mjs check` makes sure `package.json`, `package-lock.json`, `src-tauri/tauri.conf.json`,
  `Cargo.toml` and `Cargo.lock` agree, and Shared Lists' own five with them: it has the release's number too.
- `node scripts/version.mjs stamp` moves the lines under **Unreleased** in `CHANGELOG.md` under today's heading in
  Pacific time (it works the date out, whatever the computer's clock zone is), merging them into that day's sections if
  it has a heading already. It does nothing when Unreleased is empty or missing, and stops with an error on a heading
  that's nearly it (`## [Unreleased]`, `### Unreleased`…). `stamp 2026-11-22` uses that date instead.

### Writing changelog lines

Every change people who make or host games would notice gets a line in `CHANGELOG.md`:

- in **Added**, **Changed**, **Fixed** or **Removed**, which also picks the version step above (only Fixed: a patch);
- in plain words, with the commit hashes (a change to Shared Lists starts "Shared Lists: ");
- under the heading for the day it's pushed (Pacific time, PST/PDT).

In practice that takes three steps:

1. Commit the change (or the merge that brings it in) with its line under **Unreleased** at the top. That's a heading
   written exactly `## Unreleased` above the newest day's heading (add it if it isn't there: the stamp removes it), then
   the section, then the line:

   ```markdown
   ## Unreleased

   ### Fixed

   - The line, in plain words
   ```
2. A commit can't hold its own hash, so once the hashes are known, add them to the line, e.g. `(abc1234)`.
3. When you push, first run `node scripts/version.mjs stamp`. It moves the Unreleased lines under today's Pacific date,
   merging them into that day's sections if it has a heading already. Commit the hashes and the move together as
   `Changelog: …`, and push it with the rest.

When a commit or merge lands with a title that doesn't say what it is, add it to the changelog's "Notes on the history"
table instead of rewriting pushed history. The same rule is in `CLAUDE.md` and at the top of `CHANGELOG.md`.

### Signing the desktop app's updates

The desktop app only installs updates signed with the project's key. To set this up once:

1. Generate a key (from any folder) and pick a password:

   ```sh
   npx @tauri-apps/cli signer generate -w ~/.tauri/brainrot-update.key
   ```

   Keep the key file private and backed up. Without it, installed copies can't update themselves any more.
2. In the repository's **Settings › Secrets and variables › Actions**, add:
   - secret `UPDATE_SIGNING_KEY`: the key file's contents
   - secret `UPDATE_SIGNING_KEY_PASSWORD`: its password
   - variable `UPDATE_PUBKEY`: the public key it printed (also in `brainrot-update.key.pub`)

Without them, CI still releases, but unsigned, and the desktop app offers the download instead of updating itself.

Shared Lists' .exe is signed with the same key in its own job (`shared-lists-windows`), and its public key is built in
as `SHARED_LISTS_UPDATE_PUBKEY`. A release with no change to Shared Lists isn't offered to it.
