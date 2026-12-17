# Working on this repo

Brainrot Games Maker: Svelte 5 and TypeScript, built by Vite into one self-contained file, `dist/index.html`.

- `src/editor/` the editor; `src/play/` hosting (the host panel and the stage); `src/audience/` the audience window;
  `src/lib/` the model, game flow and logic, with unit tests beside the code (`*.test.ts`).
- `buzzer/` the phone buzzer server (a Cloudflare Worker, with its own packages); `src-tauri/` the desktop app.
- `tools/shared-lists/` Shared Lists, a tool of its own: it compares accounts' anime and manga lists from MyAnimeList,
  Kitsu and AniList (what they share, each account's score and status, what the shared titles are). The same stack,
  with its own packages, page (`dist/index.html`) and desktop app (`src-tauri/`). The gate and CI check it, and each
  release has it, under the same version number: see "Shared Lists" below, and its `README.md`.
- `tests/e2e/` browser tests (`helpers.mjs`: the shared steps); `scripts/` the e2e shard runner, the gate, the
  version and changelog script.
- Specs: `docs/SPEC.md` (current), `docs/GAMES-MAKER-SPEC.md`. More in `docs/development.md`.

## Setup (once)

Node 22.18 or newer (`.nvmrc`). `npm ci && (cd buzzer && npm ci) && (cd tools/shared-lists && npm ci)` (the gate checks
all three). A browser for the e2e tests:
`npx playwright-core install --only-shell chromium` (add `--with-deps` on Linux), or set `CHROMIUM_PATH` to a
Chromium you have.

## Checks, fastest first (rough times)

- `npm run build`, 8 s. Every e2e file drives `dist/index.html` and refuses to run if it's older than `src/`, so
  rebuild after any change there (or set `APP_FILE` to test another file).
- `npm run check`, 25 s (svelte-check over `src/`). `npm test`, 30 s (Vitest: unit, runes, `buzzer/` rules and `scripts/`).
  `(cd buzzer && npm run check)`, 3 s.
- `node scripts/e2e-shard.mjs --check`, `node scripts/version.mjs check`: a second each. `npm run check:e2e`, 6 s:
  type-checks the e2e files marked `// @ts-check` (in CI and the gate; keep it clean).
- One e2e file or a few: `node scripts/e2e-shard.mjs <name> [<name>…] --quiet` (one line for a pass, the last 80
  lines for a fail), or `node tests/e2e/<name>.mjs` for every check's line; 5 s to about 3 min each (hostlayout is the
  slowest): give it a 5-minute command timeout, or run it in the background. `npm run test:quick` builds and runs
  `smoke.mjs`, about 100 s; the release waits only for this.
- Code is formatted with Prettier: run `npm run format` before committing (`npm run format:check` is in CI and the
  gate: 25–55 s the first time, about 3 s after, as it keeps Prettier's cache; CI checks without one; Markdown is left
  alone). Now and then a long call chain needs a second `npm run format`.
- `npm run gate`: the checks in order (version check, format check, svelte-check, e2e type check, unit tests, buzzer
  check, shard check, Shared Lists' packages, type check, unit tests and page build, build, then every e2e file, 3 at a
  time with quiet output), ending with a summary of what failed. It takes over 10 minutes: run it in the background.
- More e2e at once: `node scripts/e2e-shard.mjs <1–5|rest|buzzer|all> --jobs N --quiet`. A CI shard is 6–8 min; the
  whole suite is about 35 min one file after another. Never run all of it in the foreground.
- Fonts are handled: `helpers.mjs` points Chromium at `tests/e2e/fonts.conf` (CI's fonts, no Inter) unless
  `FONTCONFIG_FILE` is set, so layout checks measure the same here as on CI.

## Shared Lists (`tools/shared-lists/`)

Run these from its folder. At the top folder, `npm run gate` and CI's build job run the first line's three, and Prettier
covers it (`npm run format` and `format:check`); `npm run check`, `npm test` and `npm run build` there don't look at it.

- `npm test`, 1 s (Vitest, no network). `npm run check`, 3 s (svelte-check). `npm run build`, 1 s (`dist/index.html`).
- Each release has its `shared-lists-portable.exe` and `shared-lists.html` next to this app's files, and isn't published
  without them (`.github/workflows/build.yml`: the `shared-lists-windows` job builds the .exe; `shared-lists-rust` runs
  its Rust tests without holding the release up; `desktop.yml` builds it for pull requests). It is not on the GitHub
  Pages site. It checks for updates as this app does, with its own code (`src/lib/update.ts`, `sl.*` storage keys), and
  offers only releases whose notes have a "Shared Lists: " line. Its .exe is signed with this app's key
  (`shared-lists-portable.exe.sig`) and updates itself in place. Keep its artifacts named `shared-lists*`: the release
  job takes them by that name, and this app's by `brainrot-game-maker*`. This app's update finds its own files by their
  exact names (`ASSETS` in `src/lib/update.svelte.ts`), in every version released: never rename those. Its update finds
  its files by their exact names (`ASSETS` in its `src/lib/update.ts`): never rename those either.
- The release parsing and versions (`src/shared/release.ts`, `src/shared/semver.ts`) are shared with it by relative
  imports: keep them free of imports, and keep anything else it imports from the top folder in `src/shared/`, whose own
  `tsconfig.json` extends nothing. Shared Lists' Windows job installs only its own packages, and a build reads a file's
  nearest tsconfig: `src/lib`'s would need this app's (`tools/shared-lists/src/lib/shared.test.ts` checks it). A change
  to either is checked for Shared Lists by CI's build job (its check, tests
  and page build) and the gate, not by `desktop.yml`, whose `paths` don't list them. Its Rust `update.rs` is a copy of
  this app's on purpose (`docs/SHARED-LISTS-UPDATER-SPEC.md` 2.1).
- Its version is this app's: `scripts/version.mjs` sets and checks its five files too (`scripts/version-files.mjs`).
- Every change to Shared Lists that its users would notice gets a line in `CHANGELOG.md`, under the usual Added /
  Changed / Fixed, starting exactly `- Shared Lists: ` (not in bold). That includes a Tauri, WebView2 or crate bump that
  changes what its .exe does. **Its update offers a release only when the release's notes have such a line**: a change
  without one never reaches the copies already out there until a later release has one.
- `npm run test:live`, about 30 s: reads real accounts from the three sites, to see they still answer as the code
  reads them. The one check that uses the network, by design: never part of `npm test`, and not to be made so.
  The accounts are listed in its git-ignored `live-accounts.txt` (without it, two are read); save what it read with
  `LIVE_SAVE` to `live-save.json` only, git-ignored too, or outside the repository. The repository is public:
  in anything committed (tests, docs, commit messages), name no real account but VampiricWulf and KanashiiWolf; invent
  the others, and a Kitsu number far over the real ones (990000001).
- `npm run desktop:build`, about 1.5 minutes (several the first time): `src-tauri/target/release/Shared Lists.exe`
  (needs Rust).
  The exe holds the page as it was built: build it again after a change to `src/`. `cargo test` in `src-tauri/` for
  its Rust. Keep `@tauri-apps/api` and `@tauri-apps/plugin-http` on the same major.minor as the `tauri` and
  `tauri-plugin-http` crates in its `Cargo.lock`: `tauri build` refuses a mismatch. (`tauri-plugin-window-state`,
  which keeps the window's place and size, is Rust only: no npm package to keep in step, no capability.)
- MyAnimeList answers the desktop app only (it sends no CORS headers, so a browser refuses the page its answer): a
  check of MyAnimeList in a browser shows the "use the desktop app" message, which is right.
- Titles are matched across sites by the sites' ids, and by name only where no id can say (`src/lib/merge.ts`).
  Themes, studios, magazines and age ratings are Kitsu's for every title, so one set of names counts them all.
- The page: `App.svelte` (accounts, filters, tabs); `Overview.svelte` (every chart, or one alone as large as the
  window: the view's `focus`, with `Side.svelte`, the titles beside it: the view's `side`); the charts (`Bars`,
  `ByAccount`, `Columns`, `Matrix`, `Distribution`, `Scale`: each takes `focused`); `Titles.svelte` (the table).
  A chart's colour is `--c-<its id>` in `src/app.css`. A chart's bar or square gets its tip with `use:tip`
  (`src/lib/tip.svelte.ts`), not a `title`.
- The two score charts: `Distribution.svelte` (each account's scores and the distribution fitted to them:
  `src/lib/fit.ts`, on `stats.ts`) and `Scale.svelte` (z-scores and how two accounts agree: `src/lib/scale.ts`).
  What they are set to (accounts hidden, bars or curves put away, the two accounts picked) is in `ui`
  (`src/lib/ui.svelte.ts`), kept while the page is open and not saved. README: "How the scores are fitted".
- An account turned off (`AccountData.off`) is kept but not compared: the charts, the table and the CSV are made from
  `compared(lists)`, and ↻ Refresh all reads those accounts only.
- The layout is to hold from 360 px wide and 400 px tall (the desktop window's least is 480 by 400): after a change
  to it, look at a narrow window and a wide one.
- Until it has e2e files, the page is checked by a script of one's own: `dist/index.html` in the tests' Chromium,
  with every `http(s)` request refused (`context.route(/^https?:/, (r) => r.abort())`: a comparison that is opened
  asks Kitsu for details), given a made-up comparison through Open…'s file chooser or a `.json` dropped on the page
  (the file's shape: `src/lib/store.ts`). The Titles matched by name box is a `<dialog>`: it is gone a moment
  after it's closed, not at once, so wait for it.
- The exe can be driven the same way: start it with
  `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=<port>` and
  `WEBVIEW2_USER_DATA_FOLDER=<a temp folder>`, then `chromium.connectOverCDP`. Never without the second: the exe
  would open, and write over, the comparison the real app keeps (`%LOCALAPPDATA%\com.brainrotgames.sharedlists`).
  Closing it writes the window's place to `%APPDATA%\com.brainrotgames.sharedlists\.window-state.json`: delete what
  a run left there. Two things can't be checked that way, only by hand: Ctrl with + and − (keys sent through the
  port don't reach WebView2's own zoom), and a file dragged in from Explorer.
- In `src-tauri/tauri.conf.json`, `dragDropEnabled` is off so that the page is given dropped files (and its own
  drags), as in a browser; `zoomHotkeysEnabled` is on.
- Still to do: e2e files for it, written as `tests/e2e/`'s are (`helpers.mjs`, with the sites routed to fakes, and
  `api.github.com` too: no test contacts a real one).

## How features are designed here

Read this before proposing, specifying or asking about a feature. The decisions behind it are in the specs in `docs/`
(each records the owner's answers) and in the session memory's decision files: read the ones for the area first.

- **A toolkit, not a clone.** Hosts forge their own formats. A feature is a general, composable piece (a rule, a
  setting, a token, a button), never a one-off mode for one game.
- **Give every variant; the host chooses.** When a rule could reasonably go more than one way (who scores, who loses,
  who may buzz, what a miss costs), the app offers each as a setting. Don't ask the owner which single one to build.
- **Set in the editor, overruled live.** A game's rules are set per game, round or clue in the editor, and ⚖ Rules.
  While hosting, the host has the last word: they pick, overrule and undo. Nothing happens to players that the host
  didn't set or send.
- **Fold into what exists.** A new thing goes into the window, setting or concept that already holds its kind (partner
  clues, tokens, 👥 Players, ⚖ Rules, the Buttons list). No parallel feature, window or tab for one concept.
- **A new default that changes play is for new games.** Games already saved keep playing as they did.
- **No sideways scrolling and nothing cut off**, on the host panel, the editor or the phone page, at any supported size.
- **Asking the owner.** For a short request, first say what you take it to mean and what the app does today, and ask
  open questions about anything unclear. Offer choices only once the meaning is agreed, and only for what the points
  above don't already answer. Asked to work out what was meant, look through the app and report a best reading.

## Decided: don't change these

- No test contacts the real buzzer server, a live room or GitHub. Phone tests start a local `wrangler dev` with
  `startBuzzer()` from `tests/e2e/helpers.mjs`; test builds have no `VITE_BUZZER_URL`. GitHub's API is routed to a
  fake (see `tests/e2e/update.mjs`). An e2e file uses `helpers.mjs`'s `appFile()`, `failureShots()`, `launchChromium()`,
  `assert()`/`assertEq()`, `until()`, `sleep()` and `section()`, never copies of its own (the shard check enforces it;
  "Writing an e2e file" in `docs/development.md`).
- E2E: find big parts (stage, host panel, board, toasts…) with `helpers.mjs`'s hook helpers, not classes (not enforced).
- One window (no audience window, so the panel is on stream): the host panel never shows secrets, such as card words,
  file names, typed answers, picks, wagers and secret names (`docs/SPEC.md` §6.2, "Single window" and "The host
  panel's rules").
- The stage keeps its size. Boxes go over the tools row or beside the stage, never shrinking it (same section).
- Commits go straight to `main`, and every push is a release. Don't bump versions: `package.json`'s version is a floor
  and CI stamps the real one (`scripts/version.mjs`, "Versions and releases" in `docs/development.md`).

## Commits and CHANGELOG.md

- Commit titles: `Area: what changed, in plain words`, e.g. `Final: N shows the answer once the clock has run out`.
- Keep `CHANGELOG.md` up to date: every change that users would notice gets a line in plain words, under Added /
  Changed / Fixed / Removed, under the day it's pushed (Pacific time, PST/PDT). In practice:
  1. Commit the change (or the merge that brings it in) with its line under a heading written exactly `## Unreleased` at the top
     (add it if missing: the stamp removes it), then `### Fixed` (or Added / Changed / Removed).
  2. A commit can't hold its own hash, so once the hashes are known, add them to the line, e.g. `(abc1234)`.
  3. When you push, first run `node scripts/version.mjs stamp`. It moves the Unreleased lines under today's Pacific
     date, merging them into that day's sections if it has a heading already. Commit the hashes and the move together
     as `Changelog: …`, and push it with the rest.

  If a commit or merge lands with a title that doesn't say what it is, add it to the changelog's "Notes on the history"
  table instead of rewriting pushed history.
- `/gate` and `/changelog` (`.claude/commands/`) walk through the checks and the changelog steps.
