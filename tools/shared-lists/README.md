# Shared Lists

Compares the anime and manga lists of several accounts on MyAnimeList, Kitsu and AniList: which titles they have in
common, each account's score and status for them, the average, and what the shared titles are (genres, themes,
studios, magazines, years). A tool of its own, apart from Brainrot Games Maker, with its own packages, but checked,
numbered and released with it.

Svelte 5 and TypeScript, built by Vite into one self-contained file, `dist/index.html`, which Tauri wraps as a desktop
app.

Both are in every [release](../../../../releases/latest). Each says when a release with changes to it is out (ⓘ About
can turn that off). The desktop app updates itself; the page offers the new file to download.

- **The desktop app** (`shared-lists-portable.exe`, for Windows, no install) reads all three sites.
- **The page** (`shared-lists.html`, opened in a browser) reads Kitsu and AniList. MyAnimeList sends no CORS headers,
  so a browser refuses a page its answer; the page says so when a MyAnimeList account is added.

## Using it

1. Add accounts: paste profile links (several at once is fine), or pick the site and type a name. Lists must be public.
   Once a comparison is made, **▸ N accounts** beside the name folds the accounts away, and lays them out again to
   add, refresh or remove one. A comparison that is opened starts with them folded.
   Untick an account's box to leave it out of the comparison without removing it: its titles aren't counted and it
   has no column, but it stays, with its list as last read, and a tick brings it back. **↻ Refresh all** reads only
   the accounts that are on (an account's own ↻ reads it either way). An account's ✕ takes it out; the message that
   says so has an **Undo** for a few seconds. Beside the accounts' button, "read 3 weeks ago" says how old the oldest
   list compared is, once it is a day old. An account's **⋮⋮** drags it among the others (or ← and → with the keys
   on it): the table's columns and the grid of accounts follow the accounts' order.
2. **Overview** draws what the accounts share: how many lists each title is on, who shares with whom (and how alike
   they score), how each account scores and how two agree on their own scales, and the shared titles' genres, themes,
   demographics, studios, magazines, formats and years. Every bar is a filter: click it, and every chart and the
   table follow. The filters that are on show as chips.
   - **One chart alone**: a chart's **⤢**, or its name in the row over the charts, shows it by itself, as large as
     the window, with every value it has (in as many columns as fit), ordered by titles, by average or by name.
     **By account** turns it into a table: a row a value, a column an account, each square how many of that account's
     titles have it and how that account scores them. The grid of accounts and the years grow with the window too.
     **All charts**, or Esc, goes back; ← and → go to the chart before and after. The chart in focus is saved with
     the comparison.
   - Beside a chart shown alone are the **titles** the filters leave (under it in a narrow window), so a click on
     a bar shows at once which titles those are. A title opens to each account's score and status, and to its row
     in the table. **Titles N** in the row of charts hides and shows them.
   - **Score distribution** is how each account scores: its scores counted (the bars) and the distribution that
     fits them best (the curve), every account on one plot, each in its own colour. **Bars** and **Curves** put
     either away. The accounts under the plot are its legend and its switches: click one to hide it or show it
     (Shift-click: it alone), point at one to bring it to the front. Beside each is the distribution chosen, its
     parameters and how well it fits; alone, also how far behind the others were. See "How the scores are fitted".
   - **On their own scales** measures each score from its account's own usual: a 7 from an account that gives 6 on
     average is praise, and from one that gives 8 it isn't. A square is how far two accounts agree on what both
     scored; click it for their titles, each where the one puts it (under, at or over its usual) and where the other
     does, as a plot and as a list (furthest apart first, or closest). See "Scores on an account's own scale".
   - A chart with something picked has a **Clear N** of its own, for its filters only.
   - Pointing at a bar, a year or a square shows what it counts, account by account (with the keys on it too; under
     a finger, when held).
   - Each chart has a colour of its own, which its bars, its name and its filter chips share. Scores are coloured
     from red (low) to green (high), in the charts and in the table.
3. **Titles** is the table: a row a title, a column an account. Click a heading to sort; click a row for its details.
   Each tab is found where it was left.
   Under an account's name, "either / has it / hasn’t" asks for what that account has, or what it's missing.
4. **Options** (beside the filters) has what is seldom changed: which of a title's names show, and which statuses
   count as on a list.
5. Keys: `/` goes to the search; Ctrl+S saves and Ctrl+O opens (⌘ on a Mac). In the desktop app, Ctrl with + and −
   (or the mouse's wheel) makes everything larger or smaller.
6. **Save…** writes the accounts, their lists as last read and the view to a `.json` file; **Open…** reads one back,
   and so does dropping the file on the window. The comparison it replaces comes back with the message's **Undo**.
   **Export CSV** writes the titles shown as a spreadsheet. **↻ Refresh all** reads every account afresh.

A title counts as on a list when its status is Current, Completed, On hold or Dropped. Planned is off to begin with
(a title someone means to watch isn't one they know): "Counts as on a list", under Options, changes that.

## How titles are matched across sites

By the sites' own ids, not by name, so "Attack on Titan" on one account and "Shingeki no Kyojin" on another are one
row. Kitsu lists each title's MyAnimeList and AniList ids; AniList lists its MyAnimeList id.

Names are compared only for what ids can't settle (mostly Korean and Chinese comics a site has no MyAnimeList id
for): the same name with a start within a year and a like format is taken as the same title and marked **≈**; a near
name is only suggested. "Matched by name" lists them, each answerable "Same" or "Different"; the answers are saved.

## How the scores are fitted

Score distribution counts each account's scores among the titles the filters leave (whoever else has the title: "on
at least" and the accounts picked don't apply), and fits five distributions to them: Gaussian, Student's t,
skew-normal, beta (stretched over the scale, end to end) and gamma.

- Scores come in steps (whole numbers, halves, tenths, or stars: 1, 3, 5, 7, 9) and stop at 10. So a distribution is
  fitted to what it expects of each score that can be given: its area from half a step under the score to half a step
  over, with what lies beyond the scale's ends counted at the lowest and the highest score. The parameters are those
  that make the scores seen the likeliest (maximum likelihood).
- The one chosen has the lowest AICc: Akaike's criterion, which charges for each parameter, with its correction for
  small samples. So the Gaussian wins unless a third parameter (Student's t's tails, the skew-normal's lean) earns its
  place. Alone, the chart says how far behind each of the others was (under 2 is nearly as good).
- "fits", "close" and "rough" say how well the chosen one does, by a chi-square test: "fits" when the scores differ
  from it no more than chance would (p of 0.05 or more); with more than that, "close" for a small difference and
  "rough" for a larger one (Cohen's w of 0.3 or more). "untested": too few scores to test. A rough or untested
  curve is drawn dashed. Point at the word for the numbers.
- The curve drawn passes through what the distribution expects of each bar, so the two compare as they stand. Heights
  are shares of the account's scores for each point of score: a bar half a point wide is twice as tall for the same
  share. An account that scores in tenths has five scores to a bar.
- No curve is fitted to fewer than 10 scores, to scores that are all the same, or to only two different scores: the
  bars are drawn, and the account says why. A bar taller than the plot (an account with every score the same, among
  accounts with a curve) is cut off at the top, where its height is written.

## Scores on an account's own scale

On their own scales turns each score into a z-score: how far it is from its account's mean score, in that account's
standard deviations. 0 is the account's usual; within half a standard deviation either way still counts as its
usual, beyond that as over or under it.

- An account's mean and standard deviation are taken from everything it has scored, whatever the filters: the scale
  is the account's. The filters choose which titles two accounts are compared on. An account with fewer than 5
  scores, or with every score the same, has no scale, and is compared with nobody.
- **Agreement** between two accounts is the correlation of their z-scores for the titles both scored, taken about
  each account's own usual: 100% when every title is as far over or under the one's usual as the other's, 0% when
  one says nothing of the other, below 0 when what one puts over its usual the other puts under. It needs 5 titles
  both scored. "Who with whom" measures alike from the middle of what the two share instead (Pearson's r), so it
  can't tell that the titles two accounts share are one's favourites and the other's least liked; this can.
- Beside it: how many titles both put the same way (under, at or over their own usual), and how far apart their
  z-scores are on average.

## Where the data comes from

| Site        | What is asked                                                                | Notes                                         |
| ----------- | ---------------------------------------------------------------------------- | --------------------------------------------- |
| Kitsu       | Its public API, `kitsu.app/api/edge`                                         | No key. 500 titles a request.                 |
| AniList     | Its public API, `graphql.anilist.co`                                         | No key. 30 requests a minute.                 |
| MyAnimeList | What its own list pages load, `myanimelist.net/animelist/<name>/load.json`   | No key, undocumented; 300 titles a request.   |

Genres come from every site that has the title. Themes, studios, magazines and age ratings are Kitsu's, for every
title: a title on no Kitsu list is looked up on Kitsu by its MyAnimeList or AniList id, so one set of names counts
them all. No account is signed in to; nothing is sent anywhere but those requests.

If MyAnimeList changes `load.json`, its official API (`api.myanimelist.net/v2`, which needs a registered client id)
is the way back: `fetchMal` in `src/lib/sources.ts` is the one place that reads it.

## Working on it

Node 22.18 or newer. From this folder:

- `npm ci`, once.
- `npm run dev`: the page at http://localhost:5174 (Kitsu and AniList only, being a browser).
- `npm run build`: `dist/index.html`.
- `npm test`: the unit tests (Vitest), no network. `npm run check`: svelte-check.
- `npm run test:live`: also reads real accounts from the three sites, to see they still answer as expected. The
  accounts are the profile links listed in `live-accounts.txt` in this folder, one a line (a `#` starts a line to leave
  out). Git ignores that file: the repository is public, so nobody else's account is to be named in it, in a test or
  in these docs (invent names there). Without the file it reads two, and says how to add more (an AniList one too).
  With `LIVE_SAVE` set to a file's path, it saves the comparison there, to open in the app. That file names the
  accounts and holds their lists: use `live-save.json`, in this folder, which Git ignores too, or a path outside the
  repository.
- `npm run desktop:dev`: the desktop app, live. `npm run desktop:build`: `src-tauri/target/release/Shared Lists.exe`
  (Rust and the WebView2 runtime needed; several minutes the first time).

The repository's gate (`npm run gate` at the top folder) and CI run the type check, the unit tests and the page's build.
CI also runs the Rust tests and builds the desktop app, as the release's `shared-lists-portable.exe`. CI signs the .exe
with the app's update key. The version is the release's: `scripts/version.mjs` at the top folder sets it in this
folder's files too.

The code is formatted by the repository's Prettier (`npm run format` at the top folder covers this one too).

- `src/lib/sources.ts`: reading the three sites. `merge.ts`: one row a title. `view.ts`: filters, order and the
  charts' numbers. `charts.ts`: the charts' names, colours and orders. `fit.ts`: which distribution an account's
  scores follow, on `stats.ts`'s mathematics (no package: the tails of the five distributions and a simplex
  search, each checked against values known). `scale.ts`: z-scores, and how two accounts agree. `store.ts`: the
  saved file. `update.ts`: which release is offered, from GitHub's list (plain, tested), and `update.svelte.ts`:
  when it asks, held until the hands are still. Tests beside each (`*.test.ts`).
- `src/App.svelte` (accounts, filters, tabs), `Overview.svelte` (the charts together, or one alone: the view's
  `focus`), `Bars`, `ByAccount`, `Columns`, `Matrix`, `Distribution`, `Scale` (the charts, plain HTML and CSS,
  each bar a button, but for `Distribution`'s plot, which is an SVG; each takes `focused` and draws itself for the
  whole window), `Titles.svelte` (the table), `Matches.svelte` (titles matched by
  name), `About.svelte` (ⓘ About) and `UpdateControls.svelte` (⬆ Update, ⬇ Download). A chart's colour is `--c-<its id>` in `src/app.css`.
- `Side.svelte` (the titles beside a chart), `Tip.svelte` and `lib/tip.svelte.ts` (the charts' tips: `use:tip`).
- The layout is checked from 360 px wide and 400 px tall up (the desktop window's least is 480 by 400). The window
  opens where it was closed, at the size it had (`tauri-plugin-window-state`). Its own handling of dropped files is
  off (`dragDropEnabled` in `tauri.conf.json`), so the page is given them, as in a browser.
- `src-tauri/`: the desktop app. Its native fetch is allowed to reach MyAnimeList only
  (`capabilities/default.json`). `update.rs` (a copy of the app's): downloads a release's .exe, checks its signature
  and name, and puts it in place. The update check is the page's own fetch (GitHub's API answers web pages) and the
  download is Rust's: neither needs a capability.
