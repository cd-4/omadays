// --- NYT core (shared by the NYT adapters) ----------------------------------
// Text colors that read on the theme's tile fills, the site's own dark mode,
// and the way past the welcome "moment", the pre-game ad and onboarding.

var nyt = {}

nyt.contrast = function () {
  // --oma-on-<color>: whichever of the theme's background and foreground
  // reads better on that fill.
  function lum(hex) {
    var n = parseInt(String(hex).slice(1), 16)
    var c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) {
      v /= 255
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
    })
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
  function apply() {
    var t = om.theme, root = document.documentElement
    if (!root || !t) return
    ;["green", "yellow", "accent", "red", "blue", "magenta", "cyan", "orange", "muted", "lighter_background", "selection"].forEach(function (k) {
      if (!t[k]) return
      var on = ratio(t[k], t.background) >= ratio(t[k], t.foreground) ? t.background : t.foreground
      root.style.setProperty("--oma-on-" + k.replace(/_/g, "-"), on)
    })
  }
  var set = om.setTheme
  om.setTheme = function (theme) { set(theme); apply() }
  apply()
}

// The site's dark mode, so its dark-only rules (recolored in the CSS) apply
// rather than its light ones.
nyt.darkMode = function () {
  try { localStorage.setItem("nyt-wordle-darkmode", "true") } catch (e) {}
  function mark() {
    var root = document.documentElement, b = document.body
    if (!root) return
    if (root.getAttribute("data-mode") !== "dark") root.setAttribute("data-mode", "dark")
    if (!root.classList.contains("display-settings-enabled")) root.classList.add("display-settings-enabled")
    if (b) {
      if (!b.classList.contains("dark")) b.classList.add("dark")
      if (b.getAttribute("data-mode") !== "dark") b.setAttribute("data-mode", "dark")
    }
  }
  mark()
  om.every(500, mark)
}

nyt.clickVisible = function (selector) {
  var list = document.querySelectorAll(selector)
  for (var i = 0; i < list.length; i++) if (om.visible(list[i])) { om.click(list[i]); return true }
  return false
}

nyt.buttonByText = function (pattern, root) {
  var list = (root || document).querySelectorAll("button")
  for (var i = 0; i < list.length; i++) {
    if (om.visible(list[i]) && pattern.test(String(list[i].textContent || "").trim())) return list[i]
  }
  return null
}

// Play on the welcome screen (once per load, so "Back to puzzle" from the
// results doesn't loop), the ad's Continue button, and onboarding modals:
// the editor's note and how-to-play. Results and stats are left alone.
nyt.autoStart = function () {
  var started = false
  om.every(400, function () {
    if (!started && nyt.clickVisible('[data-testid="welcome-content"] button[data-testid="Play"], [data-testid="moment-btn-play"]')) started = true
    nyt.clickVisible('#intsl-skip button, [class*="Skip-module_skipButton"]')
    nyt.clickVisible('[data-testid="editor-welcome-note-primary-cta"]')
    var modals = document.querySelectorAll('dialog[open], [data-testid="modal-overlay"], [role="dialog"]')
    for (var i = 0; i < modals.length; i++) {
      var m = modals[i]
      var label = (m.id || "") + " " + (m.getAttribute("aria-label") || "") + " " + (m.className || "")
      var heading = m.querySelector("h1, h2")
      var onboarding = /welcome|help|howto|how-to|awareness|onboard|tutorial/i.test(label) ||
        !!m.querySelector('.help, [data-testid$="-help"], [class*="Help-module_wrapper"]') ||
        (heading && /^how to play/i.test(String(heading.textContent || "").trim()))
      if (!onboarding) continue
      var close = m.querySelector('button[aria-label="Close"], button[aria-label="close"], [data-testid="modal-close"], [data-testid="icon-close"]')
      if (close && om.visible(close)) om.click(close.closest("button") || close)
    }
  })
}

// Escape closes an open modal.
nyt.escapeCloses = function () {
  om.onKey(function (e) {
    if (e.key !== "Escape") return false
    var list = document.querySelectorAll('dialog[open] button[aria-label="Close"], [data-testid="modal-overlay"] button[aria-label="Close"], [role="dialog"] button[aria-label="Close"], [role="dialog"] button[aria-label="close"], [role="dialog"] [data-testid="modal-close"], [role="dialog"] [data-testid="icon-close"]')
    for (var i = 0; i < list.length; i++) {
      if (om.visible(list[i])) { om.click(list[i].closest("button") || list[i]); return true }
    }
    return false
  })
}

// Ctrl+Shift+C: the visible Share button, or the one in the stats/results
// view after opening it.
nyt.share = function (openResults) {
  om.onShare = function () {
    var b = nyt.buttonByText(/^share( your results)?$/i)
    if (b) { om.click(b); return }
    if (openResults && openResults()) setTimeout(function () {
      var again = nyt.buttonByText(/^share( your results)?$/i)
      if (again) om.click(again)
    }, 700)
  }
}

nyt.contrast()
nyt.darkMode()
om.ready(function () {
  nyt.autoStart()
  nyt.escapeCloses()
})

// --- end NYT core --------------------------------------------------------------
