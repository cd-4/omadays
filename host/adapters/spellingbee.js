// Spelling Bee: the page already takes letters, Enter and Backspace from the
// keyboard. This skips the welcome screen, closes the badge popover and the
// subscribe banner, and adds keys for the buttons that had none.

om.hints("type letters · Enter submit · Backspace delete · Space shuffle · Ctrl+Backspace clear · ? ranks · / words")

function cell(selector) {
  var el = document.querySelector(selector)
  return om.visible(el) ? el : null
}

var closedNote = false, closedBadges = false

function inGame() { return !!cell(".sb-hive") }

function clearWord() {
  // Delete one letter at a time until the input is empty (bounded).
  for (var i = 0; i < 20; i++) {
    var content = document.querySelector(".sb-hive-input-content:not(.sb-hive-hidden-input *)")
    if (!content || !content.textContent.trim() || content.querySelector(".sb-hive-input-placeholder")) break
    om.click(cell(".hive-action__delete"))
  }
}

om.onKey(function (e) {
  if (e.ctrlKey && e.key === "Backspace" && inGame()) { clearWord(); return true }
  if (e.ctrlKey || e.altKey || e.metaKey || om.typing(e)) return false
  if (!inGame()) {
    // Enter or Space on the welcome screen starts the game.
    if (e.key === "Enter" || e.key === " ") return om.clickText(".pz-moment__button, [class*='_momentButton_']", /^(Play|Continue|Resume)$/i)
    return false
  }
  if (document.querySelector(".sb-modal-wrapper .sb-modal-frame, [role='dialog']") && e.key !== "Escape") return false
  if (e.key === " ") return om.click(cell(".hive-action__shuffle"))
  if (e.key === "?") return om.click(cell(".sb-progress-button"))
  if (e.key === "/") return om.click(cell(".sb-wordlist-heading-wrap"))
  return false
})

om.onShare = function () {
  // Sharing lives in the rankings modal on the site.
  om.click(cell(".sb-progress-button"))
  setTimeout(function () {
    om.clickText("button, [role='button']", /^Share/i)
  }, 400)
}

om.every(700, function () {
  // Welcome screen: start playing (a logged-in solver sees "Continue").
  if (!inGame()) {
    om.clickText(".pz-moment__button.primary, [class*='_momentButton_'][class*='_primary_']", /^(Play|Continue|Resume)$/i)
    return
  }
  var close = cell(".conversion-banner__close")
  if (close) om.click(close)
  // The editor's welcome note and the "badges need an account" popover both
  // open on their own over the hive; close them once.
  var note = document.querySelector(".sb-modal-frame.editorWelcomeNote .sb-modal-close")
  if (note && !closedNote) { closedNote = true; om.click(note) }
  if (!closedBadges && document.querySelector(".sb-tooltip-trigger[data-state='open']")) {
    var x = document.querySelector("[role='dialog'] [class*='Popover-module_popover__close']")
    if (x) { closedBadges = true; om.click(x) }
  }
  var rank = document.querySelector(".sb-progress-rank")
  if (rank) om.done(/^(Genius|Queen Bee)$/i.test(rank.textContent.trim()))
})

om.adapterReady = true
