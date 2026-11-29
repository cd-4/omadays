// 1 to 100 (play1to100.com): five questions, each answered with a number
// from 1 to 100 on a slider. The adapter turns the slider into keys: arrows
// nudge it, Page Up/Down jump by ten, and typing digits sets it directly.
// Enter locks the answer in and moves to the next question. Everywhere else
// (home, results, leaderboards) the arrows move a cursor over the buttons.
var Q = function (s) { return document.querySelector(s) }
var digits = ""
var digitTimer = 0

function screen(id) {
  var el = Q("#screen-" + id)
  return !!(el && el.classList.contains("active"))
}

function slider() { return Q("#slider") }

function guess() {
  var s = slider()
  return s ? Number(s.value) || 50 : 50
}

function setGuess(n) {
  var s = slider()
  if (!s) return false
  n = Math.max(1, Math.min(100, Math.round(n)))
  var set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set
  set.call(s, String(n))
  s.dispatchEvent(new Event("input", { bubbles: true }))
  s.dispatchEvent(new Event("change", { bubbles: true }))
  var shown = Q("#guessNumber")
  if (shown && shown.textContent !== String(n)) shown.textContent = String(n)
  return true
}

function typeDigit(d) {
  clearTimeout(digitTimer)
  digits = (digits + d).replace(/^0+/, "")
  if (Number(digits) > 100 || digits.length > 3) digits = d === "0" ? "" : d
  if (digits) setGuess(Number(digits))
  digitTimer = setTimeout(function () { digits = "" }, 1400)
  return true
}

// A dialog on top of everything: the app nag, share gate, rules, menus.
function topDialog() {
  var list = document.querySelectorAll("#appDownloadPrompt, .share-gate, .modal-backdrop, .menu-dropdown.open, .menu-dropdown[aria-hidden='false']")
  for (var i = list.length - 1; i >= 0; i--) if (!list[i].hidden && om.visible(list[i])) return list[i]
  return null
}

function closeTop() {
  var d = topDialog()
  if (d) {
    var close = d.querySelector(".share-gate-close, .modal-close, [aria-label*='Close' i], .close-btn")
    if (close) return om.click(close)
    if (d.classList.contains("modal-backdrop")) return om.click(d)
  }
  var menu = Q("#menuDropdown")
  if (menu && om.visible(menu)) return om.click(Q("#menuBtn"))
  var back = Array.prototype.filter.call(document.querySelectorAll(".screen.active .back-btn"), om.visible)[0]
  if (back) return om.click(back)
  return false
}

om.onShare = function () {
  var gate = Q("#bonusResultsPopup")
  if (gate && !gate.hidden && om.visible(gate)) return om.click(Q("#bonusResultsShare"))
  om.click(Q("#copyBtn"))
}

var cursor = om.cursor({
  enabled: function () { return !screen("game") },
  items: function () {
    var scope = topDialog() || Q(".screen.active") || document
    var list = Array.prototype.slice.call(scope.querySelectorAll("button:not([disabled]), a[href], .result-stat"))
    if (!topDialog()) list = list.concat(Array.prototype.slice.call(document.querySelectorAll(".topbar button")))
    return list
  }
})

om.every(300, function () {
  // The "play in the app" nag on every visit.
  var nag = Q("#appDownloadPrompt")
  if (nag && !nag.hidden) om.click(Q("#appDownloadContinue"))

  var finished = screen("final")
  if (finished) om.done(true)

  if (topDialog()) om.hints("←→↑↓ move  ·  Enter choose  ·  Esc close")
  else if (screen("home")) om.hints("Enter start  ·  ? rules")
  else if (screen("game")) om.hints("type a number or ←→ ±1  ·  PgUp/PgDn ±10  ·  Enter lock in")
  else if (screen("reveal")) om.hints("Enter next question")
  else if (finished) om.hints("Ctrl+Shift+C share  ·  ←→↑↓ move  ·  Enter choose")
  else om.hints("←→↑↓ move  ·  Enter choose  ·  Esc back")
})

om.onKey(function (e) {
  if (om.typing(e)) return e.key === "Escape" ? closeTop() : false
  if (e.ctrlKey || e.altKey || e.metaKey) return false

  if (e.key === "Escape") return closeTop()
  if (e.key === "?") { cursor.reset(); return om.click(Q("#rulesTab")) }
  if (topDialog()) return false

  if (screen("home") && e.key === "Enter" && !cursor.current) return om.click(Q("#startBtn"))

  if (screen("game")) {
    if (/^[0-9]$/.test(e.key)) return typeDigit(e.key)
    switch (e.key) {
      case "ArrowLeft": case "ArrowDown": case "-": return setGuess(guess() - 1)
      case "ArrowRight": case "ArrowUp": case "+": case "=": return setGuess(guess() + 1)
      case "PageDown": return setGuess(guess() - 10)
      case "PageUp": return setGuess(guess() + 10)
      case "Home": return setGuess(1)
      case "End": return setGuess(100)
      case "Backspace":
        digits = digits.slice(0, -1)
        if (digits) setGuess(Number(digits))
        return true
      case "Enter": case " ":
        digits = ""
        return om.click(Q("#submitBtn"))
    }
    return false
  }

  if (screen("reveal") && (e.key === "Enter" || e.key === " ") && !cursor.current) return om.click(Q("#nextBtn"))
  return false
})

om.adapterReady = true
