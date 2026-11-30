# Omadays

Today's puzzles in one keyboard-driven Omarchy popup: the NYT games (Wordle,
Connections, Strands, the Mini, Letter Boxed, Spelling Bee), UNTRAVL, Minute
Cryptic, Krillion, 1 to 100 and Daily Tens.

Every tab is the game's **official page**, so you play the same puzzle as
everyone else, keep your logins and streaks, and get each site's own share
text. Omadays recolors each page to your Omarchy theme and font, hides the
site chrome, ads and onboarding, and adds keyboard controls wherever a game
was mouse-only.

## Keys

| Key | Action |
| --- | --- |
| Super + Ctrl + G | Show or hide the popup |
| Tab / Shift + Tab | Next / previous game |
| * | Star the current game; starred games head the list |
| Alt + 1…0, Alt + - | Jump to a game (by its place in the list) |
| Ctrl + Shift + C | Share today's result (copies the site's share text) |
| Ctrl + R | Reload the game |
| Alt + Home / Alt + Left | Game's start page / back |

Each game's own keys are shown in the popup's footer. Mouse-only games get an
arrow-key cursor (arrows move, Space or Enter presses).

The games are listed on the left. A ✓ marks a puzzle you've finished today,
and a red ✗ one you've lost (Wordle, Connections). Stars are kept in
`~/.config/omadays/settings.ini`.

## How it works

- `BarWidget.qml`: the bar icon; click to show or hide, right-click to close.
- `Service.qml`: IPC (`omarchy-shell omadays toggle|show|hide|quit`).
- `bin/omadays`: starts the popup or toggles its special workspace.
- `host/Main.qml`: the popup, a separate `qml6` process with QtWebEngine, so
  Chromium never runs inside the Omarchy shell. One web profile is kept for
  all games, in `~/.local/share/QtProject/Qml Runtime/QtWebEngine/omadays/`.
- `host/adapters/`: per-game CSS (theme) and JS (keys, skipping splash
  screens, the ✓ and share). `common.*` is shared by all games, `nyt.*` by the
  NYT ones. The palette comes from the current theme's `colors.toml` and
  follows theme switches live.
- `host/blocklist.txt`: ad, tracker and analytics hosts the popup never
  contacts. Games you haven't looked at for 5 minutes are frozen and then
  unloaded (they reload, with your progress, when you return), which keeps
  the popup near 300 MiB instead of 2–3 GiB.

Links to other sites open in your default browser. Pages are untrusted: they
can only send the popup a few validated messages (switch tab, mark done,
footer hints, shown as plain text).

The Mini and Letter Boxed need an NYT Games subscription; log in from their
tab (L or Enter).

## Setup

The window rule and key live in your Hyprland config:

```lua
-- ~/.config/hypr/hyprland.lua
o.window({ class = "^org\\.qt-project\\.qml6$", title = "^Omadays$" }, { float = true, center = true, size = { 1180, 860 }, workspace = "special:omadays" })
-- ~/.config/hypr/bindings.lua
o.bind("SUPER + CTRL + G", "Omadays", { ipc = "omadays.toggle" })
```

## Tests

```bash
QT_QPA_PLATFORM=offscreen /usr/lib/qt6/bin/qmltestrunner -input tests/tst_host.qml
QT_QPA_PLATFORM=offscreen QSG_RHI_BACKEND=opengl /usr/lib/qt6/bin/qmltestrunner -input tests/tst_tabkeys.qml
tests/probe.sh wordle tests/out      # load one game offscreen, save a screenshot
```

Probes use an off-the-record profile and never touch your real progress.
`tests/measure.sh` tours every game and reports load times, requests and
memory.

## Adding a game

See [CONTRIBUTING.md](CONTRIBUTING.md).
