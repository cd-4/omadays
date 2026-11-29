// Daily Tens (dailytens.com): name today's top ten. Typing goes to the guess
// box, which the site already submits with Enter and completes with ↑/↓.
// The adapter skips the welcome and how-to-play screens, keeps the guess box
// focused, and gives the click-only buttons keys.
var Q = function (s) { return document.querySelector(s) }
var startedWelcome = false
var closedHowTo = false

function modalCard() {
  var cards = document.querySelectorAll(".modal-backdrop .modal-card, .crash-card, .results-card")
  for (var i = 0; i < cards.length; i++) if (om.visible(cards[i])) return cards[i]
  return null
}

function overlay() {
  var o = Q(".all-answers-overlay")
  return o && om.visible(o) ? o : null
}

function closeTop() {
  var card = modalCard()
  if (card) {
    var close = card.querySelector(".modal-close, [aria-label='Close' i]")
    if (close) return om.click(close)
    var backdrop = card.closest(".modal-backdrop")
    if (backdrop) return om.click(backdrop)
  }
  var o = overlay()
  if (o) {
    var buttons = o.querySelectorAll("button, [role=button], a")
    for (var i = 0; i < buttons.length; i++) {
      var label = (buttons[i].getAttribute("aria-label") || "") + " " + buttons[i].textContent
      if (/close|back|done|×|✕/i.test(label)) return om.click(buttons[i])
    }
  }
  var menu = Q(".header-menu-list")
  if (menu && om.visible(menu)) return om.click(Q("[aria-label='More options']"))
  return false
}

function shareButton() {
  var list = document.querySelectorAll(".results-card button, .modal-card button")
  for (var i = 0; i < list.length; i++) {
    if (om.visible(list[i]) && /share|copy/i.test(list[i].textContent + " " + (list[i].getAttribute("aria-label") || ""))) return list[i]
  }
  return null
}

om.onShare = function () { var b = shareButton(); if (b) om.click(b) }

om.every(300, function () {
  // The welcome screen is only a Play button.
  var play = Q(".welcome .playButton")
  if (play && om.visible(play) && !startedWelcome) { startedWelcome = true; om.click(play) }

  var card = modalCard()
  // How to play opens on a first visit; it is also behind Ctrl+? later.
  if (card && card.classList.contains("InstrContainer") && !closedHowTo) {
    closedHowTo = true
    var go = card.querySelector(".modal-actions .btn-primary")
    if (go) om.click(go)
  }

  var results = Q(".results-card")
  om.done(!!(results && om.visible(results)) || om.isDone)

  var input = Q("#textinput")
  var idle = !document.activeElement || document.activeElement === document.body
  if (input && !input.disabled && om.visible(input) && !card && !overlay() && idle) input.focus({ preventScroll: true })

  if (results && om.visible(results)) om.hints("Ctrl+Shift+C share  ·  Esc close")
  else if (overlay()) om.hints("Esc back to the game")
  else om.hints("type + Enter guess  ·  ↑↓ suggestions  ·  Ctrl+I info  ·  Ctrl+L all answers  ·  Esc close")
})

om.onKey(function (e) {
  if (e.key === "Escape") return closeTop()

  if (e.ctrlKey && !e.altKey && !e.metaKey) {
    var k = e.key.toLowerCase()
    if (k === "i") return om.click(Q("[aria-label='Question info']"))
    if (k === "l") return om.click(Q("#allAnswers")) || om.click(Q(".bank-hint"))
    if (e.key === "?" || (k === "/" && e.shiftKey)) {
      // How to play lives in the "More options" menu.
      om.click(Q("[aria-label='More options']"))
      setTimeout(function () { om.clickText(".header-menu-item", /how to play/i) }, 60)
      return true
    }
    return false
  }

  // Enter on a dialog's main button (results, info) when not typing a guess.
  if (e.key === "Enter" && !om.typing(e)) {
    var card = modalCard()
    var main = card && card.querySelector(".btn-primary, .modal-actions button")
    if (main) return om.click(main)
  }

  // A letter typed while the box is not focused goes into it.
  if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey && !om.typing(e) && !modalCard() && !overlay()) {
    var input = Q("#textinput")
    if (input && om.visible(input)) input.focus({ preventScroll: true })
  }
  return false
})

om.adapterReady = true
