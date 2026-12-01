# Contributing to Omadays

Thanks for helping. Most contributions are a new daily game, so most of this
guide is about that. Fixes to existing adapters (a site changed its markup,
a color is off, a key doesn't work) follow the same steps from step 3.

## How a game works

Every tab is the game's **official page**, loaded in the popup's web view.
Omadays doesn't fetch or re-host puzzles; it changes how the page looks and
how you control it. Each game has:

- an entry in [`host/games.js`](host/games.js): its name, URL and the sites
  it may navigate within;
- an **adapter** in [`host/adapters/`](host/adapters/): `<adapter>.css`
  recolors the page to the Omarchy theme, and `<adapter>.js` adds keyboard
  controls, skips splash screens and reports progress.

Before the adapter, every page gets [`common.css`](host/adapters/common.css)
and [`common.js`](host/adapters/common.js), and NYT games also get
[`nyt.css`](host/adapters/nyt.css) and [`nyt.js`](host/adapters/nyt.js).

## Adding a game

### 1. Check that it fits

- It's a **daily** puzzle that everyone plays on the same day.
- It's **free to play in a browser** without an app. A login wall is fine if
  the game is still playable with a free account.
- It can be made fully **keyboard-playable** (see step 4).

### 2. Register it

Add an entry to `list` in `host/games.js`, in the position you want its tab:

```js
{ id: "mygame", group: "", shared: "", name: "My Game", adapter: "mygame",
  url: "https://mygame.example/",
  hosts: ["mygame.example"] },
```

| Field | Meaning |
| --- | --- |
| `id` | Unique, lowercase, letters and digits. Used for probe output names. |
| `group` | A short label shown before the game's name in the list, like `NYT`. Empty for none. |
| `shared` | An extra adapter layer injected before the game's own, like `nyt`. Empty for none. |
| `name` | The name in the list. Use the game's own name. |
| `adapter` | The base name of the adapter files in `host/adapters/`. Usually the same as `id`. |
| `url` | The page the tab opens. Must be `https://`. |
| `hosts` | Domains the tab may navigate within; subdomains included. Links anywhere else open in the default browser. |

If the new site loads ad or tracking hosts, add them to `host/blocklist.txt`
(one domain per line, subdomains included), then check the game still loads
with `tests/probe.sh`. Never block a host the game, its login or its assets
need.

Alt + 1…0 and Alt + - jump to the first eleven games in the list (starred
games come first); later games are reached with Tab.

Then create `host/adapters/mygame.css` and `host/adapters/mygame.js`.

### 3. Theme it (`mygame.css`)

Recolor the page with the `--om-*` variables `common.js` sets on `<html>`
from the current Omarchy theme. Each has an `-rgb` twin for `rgba()`:

| Variable | Use |
| --- | --- |
| `--om-background`, `--om-dark-background`, `--om-darker-background`, `--om-lighter-background` | Page, panels, wells, tiles |
| `--om-foreground`, `--om-light-foreground`, `--om-dark-foreground`, `--om-bright-foreground` | Text, from strong to faint |
| `--om-accent`, `--om-selection`, `--om-muted` | Highlights, selected items, borders |
| `--om-red`, `--om-yellow`, `--om-orange`, `--om-green`, `--om-cyan`, `--om-blue`, `--om-magenta` | States and categories |
| `--om-font` | The theme's monospace font (already applied to all text) |
| `--oma-on-<color>` | Text on a `<color>` fill: whichever of the theme's light or dark text contrasts better. Set for `green`, `yellow`, `accent`, `red`, `blue`, `magenta`, `cyan`, `orange`, `muted`, `lighter-background` and `selection`. |

Keep game states consistent with the other games:

- correct, solved, found: `--om-green`
- present, partial, spangram: `--om-yellow`
- wrong, lives, errors: `--om-red`
- absent, unused: `--om-lighter-background` or `--om-muted`
- selected: `--om-selection` fill or `--om-accent`

Exception: when a color *is* the clue, keep the game's own. Wordle's green
and yellow tiles are what players compare and share, so its adapter keeps
`#6aaa64` and `#c9b458` (with white letters) instead of the theme's colors.
Theme everything around the clues, not the clues themselves.

Put text on a colored fill in its `--oma-on-<color>`, never a fixed black
or white: a theme's yellow can be light in one theme and dark in another.

Guidelines:

- Prefer overriding the site's own CSS variables over chasing class names;
  it survives redesigns better. Generated class names (`Tile-module_tile__x7f`)
  should be matched by prefix: `[class*="Tile-module_tile"]`.
- Square corners and flat fills, no shadows or gradients, so every game reads
  like the same app.
- Hide ads, subscribe and app-download prompts, cookie banners and site
  headers that duplicate the popup's own chrome.
- It must work with both dark and light themes (`html[data-om-mode="light"]`).
  Watch for text the site leaves at its default black, and for white logos or
  icons: both vanish in one of the two modes. Probe in a light theme too (see
  step 5).

### 4. Make it keyboard-playable (`mygame.js`)

The adapter runs inside the page, before the site's own scripts, with `om`
(`window.__omadays`) in scope:

| Call | Does |
| --- | --- |
| `om.ready(fn)` | Run `fn` once the DOM exists. |
| `om.every(ms, fn)` | A guarded interval; errors are recorded, not thrown. |
| `om.onKey(fn)` | A keydown handler that runs before the site's. Return `true` when you used the key. |
| `om.cursor({ items, enabled, activate, activateKeys, whileTyping, vim })` | Arrow keys move a visible cursor between the elements `items()` returns; Enter or Space clicks. With `vim: true`, h/j/k/l move too. For click-only interfaces. |
| `om.click(el)` | A full pointer, mouse and click sequence, for frameworks that ignore a bare `click()`. |
| `om.press(key, opts)` | A synthetic keydown and keyup the site receives and adapters skip. |
| `om.clickText(selector, /pattern/)` | Click the first visible match whose text matches. |
| `om.visible(el)`, `om.typing(event)` | Helpers. |
| `om.hints("…")` | The key hints shown in the popup's footer. |
| `om.done(true)` | Puts a ✓ by the game: today's puzzle is finished. `om.done("lost")` puts a red ✗ instead, for a game that can be lost. |
| `om.onShare = fn` | What Ctrl + Shift + C does: usually click the site's Share button. |
| `om.adapterReady = true` | Set once setup is done (the probe checks it). |

Requirements:

- **Everything playable from the keyboard.** If the site already takes typing
  and Enter, leave those to it. Give every mouse-only control a key, or put
  it under `om.cursor()`.
- **Skip what's in the way:** splash screens, Play buttons, how-to-play and
  onboarding modals, ad interstitials. Leave results and stats alone.
- **Don't use Tab, Shift + Tab, *, Alt + digits, Ctrl + R or Ctrl + Shift + C.**
  The popup owns them.
- **Call `om.hints()`** with a short line of the game's keys, separated by ` · `.
- **Call `om.done(true)`** when the results screen appears or the puzzle is
  solved, `om.done("lost")` if the game was lost, and `om.done(false)` if it
  isn't over.
- **Never start a timed round by itself.** Wait for the player to press a key.
- **Treat the page as untrusted.** The host only accepts the messages
  `om.send` already builds, and shows hint text as plain text. Don't add new
  ways for page content to reach the host.

Sites re-render. Look elements up when a key is pressed rather than keeping
references, and expect a selector to match nothing for a moment.

### 5. Test it

Load the game offscreen in the real popup and look at it:

```bash
tests/probe.sh mygame tests/out          # saves mygame.png, .html, .json
```

`mygame.json` should show `"ready": true` and `"errors": []`. Open
`mygame.png` and check the theme. `mygame.html` is the live DOM, the best
place to find selectors.

To test keys, write `tests/out/mygame.steps.js`, which runs in the page after
it settles. Dispatch events on `window`, not with `om.press`:

```js
(function () {
  function key(k, shift) {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: k, shiftKey: !!shift, bubbles: true }))
  }
  key("ArrowRight"); key(" "); key("Enter")
  return "sent"
})()
```

Then `tests/probe.sh mygame tests/out 7000 3000` also saves
`mygame-after.png` and `mygame-after.json`, taken 3 seconds after the steps.

To check a light theme, point the probe at one:

```bash
mkdir -p /tmp/light/omarchy/current/theme
cp /usr/share/omarchy/themes/flexoki-light/colors.toml /tmp/light/omarchy/current/theme/
XDG_STATE_HOME=/tmp/light tests/probe.sh mygame tests/out
```

Probes use an off-the-record profile, so they never touch your real progress.
Don't finish a real puzzle in a probe, and never log in from one.

Run the unit tests before sending a change:

```bash
QT_QPA_PLATFORM=offscreen /usr/lib/qt6/bin/qmltestrunner -input tests/tst_host.qml
QT_QPA_PLATFORM=offscreen QSG_RHI_BACKEND=opengl /usr/lib/qt6/bin/qmltestrunner -input tests/tst_tabkeys.qml
```

`tst_host.qml` checks that every game's `url` is on its own `hosts`, so a new
entry is covered automatically.

### 6. Try it for real

Copy or link your checkout to `~/.config/omarchy/plugins/cd-4.omadays`, then
`bin/omadays quit` (or right-click the bar icon) and open it again with
Super + Ctrl + G. The host and adapters are read when the popup starts, so
there's no shell restart for adapter changes.

## Sending a change

- One game per pull request.
- Include a screenshot of the new tab (dark theme is enough) and the keys you
  added.
- Mention anything you couldn't verify, such as a results screen you didn't
  reach.
- Keep comments in the adapter about *why* (which site behavior a rule works
  around); sites change, and that's what the next person needs.
