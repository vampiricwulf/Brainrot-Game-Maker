# Saving and updating

[← Back to the README](../README.md)

## Saving

**💾 Save** (`Ctrl+S`) writes a `.brainrot` file: the game plus all its pictures, videos and sounds. A dot after the
name (**💾 Save •**) means the game has changes that aren't in a file yet.

The editor also keeps your game as you go:

- **In a browser**, the header says **✓ Kept in this browser**. Saving makes a download.
- **In the desktop app**, the header says **✓ Autosaved**. Saves go in a **BrainrotSaves** folder next to the `.exe`
  (or in `Documents\BrainrotSaves` if the app can't write there, for example in Program Files).

## Opening a game

**📂 Open…** (`Ctrl+O`) shows:

- **Recent games**: the last 8 games you replaced with New or Open…, with their undo history.
- **Your saves (BrainrotSaves)** in the desktop app, newest first. **📂 Saves folder** shows the folder.
- **Browse for a game file…** at the bottom. It opens `.brainrot`, `.json` and exported HTML files, and the desktop
  app's `.bak` backups.

Use `↑` / `↓` and `Enter` to pick a game. Right-click a game (or press `Shift+F10`) for its menu: **▶ Open**,
**📁 Show in folder** and **🗑 Delete from Recent games…**.

You can also drop a game file on the editor to open it. A `.brainrot-theme` file opens on the 🎨 Theme page.

If the game you have open has unsaved changes, New and Open… ask first: **Open anyway** (or **Start new anyway**) at
the left, or **Cancel** and **Save first** at the right. Going on anyway keeps the old game in Recent games, so it isn't lost. A note under the header
offers **↶ Reopen previous game** until you change the new game.

Only one browser tab can edit at a time. Another tab waits and offers **Edit here** once the first one closes.
Taking over while the first tab plays a game, shows its audience window, or has a drawing or an edit not put in the
game yet (a 🖌 Drawpad drawing not inserted, image edits or a trim not applied) asks first, since that tab stops it or
throws it away. Closing or reloading the tab, or the desktop app's window, with such a drawing or edit asks first too.

Old Jeopardy Builder games (`.jbr` packs and exported HTML files) still open.

## Sharing a play-only copy

**⋯ → ⬇ Export as a web page… (play-only)** makes a single HTML file that plays the game without this app, with
everything inside. It shows the answers, so keep it to yourself.

- Every file on the 🖼 Media page goes in, used or not. **🗑 Delete unused** leaves out the ones nothing uses.
- A game over about 375 MB is too big for one HTML file. Save a `.brainrot` instead.
- **{ } Export JSON** saves the game as text only, without its media, for editing by hand.

## Pictures, videos and sounds

Add files on the **🖼 Media** page: drop them there, or use **＋ Add files…**.

- If this browser can't play a video or sound, the app offers **🔄 Convert** right away. `Ctrl+Z` puts the old file
  back.
- **Replace everywhere…** on a file's card swaps it in every place it's used.
- **used 3× ▾** lists where a file is used. Click one to go there.
- Right-click a card (or long-press it) for more: rename, delete, make smaller and so on.

## Settings

**⋯ → ⚙ Settings** has these options:

| Setting | What it does |
|---|---|
| **Save replaces the game's last save** | Keeps the two saves before it as `.bak` / `.bak2`. Off makes `Game (2)`, `Game (3)`… instead. Desktop app; on by default. |
| **Autosave** | Saves every few minutes. Default: every 5 minutes, keeping the last 3. Desktop app. |
| **Undo** | How many changes `Ctrl+Z` and the 🕘 History tab remember (300 by default, 20 to 2000). Lowering it forgets the oldest ones at once, and says how many. |
| **Reduce motion on stream** | Viewers get no pop-ins, fly-ins or confetti: things just appear. Off by default, even when your computer asks for less motion (the stage is what viewers see): then a line under it, and under the same box in ▶ Play's 📺 On stream, says the stage still moves until you tick it. |
| **Check for a newer version when the app starts, and every hour while it's open** | See [Updating](#updating). |
| **Buzzer server** | Where phone buzzer rooms are made. Press **Test** to check it. See [Set up your own buzzer server](buzzer-server.md). |

**Back to the defaults…**, at the bottom, asks first, then puts every setting back, including the buzzer server. It
can't be undone.

## Updating

When a newer version is out, the editor says so. It checks GitHub each time it starts and then every hour while it's
open, and **ℹ About** can check any time. ℹ About also shows which version you have. A version found while you're
working waits for a pause before its notice shows (another page or round, or a few seconds without a click or a key),
so the editor doesn't move under your hands; ℹ About shows it at once.

- **Desktop app:** click **⬆ Update to …**. It downloads the new version, saves your game and restarts. If a game is
  being played, it waits: click **⟳ Restart into …** when you're ready.
- **HTML file:** download the new file and save it in place of the old one (same name and folder), then open it. Your
  games carry over, because they're kept in the browser, not in the file.
- **Online** (vampiricwulf.github.io/Brainrot-Game-Maker): click **⟳ Reload for …**. The site is updated with every
  release, so reloading the page gets the new version (it can take a few minutes to show).

The notice's **✕** hides it until the next version comes out.

### Games with hidden values in an older version

An older version of the app doesn't know a tile's hidden value (🙈 Hidden in play). Update before you host a game that
uses it.

- It keeps the tick when it saves the game, but **shows the real value**: in the caption, on the phones and in the panel,
  and on the board where the tile has no words of its own.
- A show in progress that's resumed there forgets which values you showed with 👁 Show value. Back in this version they're
  hidden again, unless points were given for the tile.
