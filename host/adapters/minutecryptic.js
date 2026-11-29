// Minute Cryptic: one cryptic clue a day.
//
// The site already takes typed letters, Backspace and Enter (check). This
// adapter skips the landing page and the beginner prompts, and adds:
//
//   ?           open the hints sheet
//   in a sheet  ←↑↓→ move between its buttons, Enter/Space press, Esc close

function dialog() {
  var list = document.querySelectorAll('[role=dialog][aria-modal=true]')
  for (var i = list.length - 1; i >= 0; i--) {
    if (list[i].getAttribute("aria-hidden") !== "true" && list[i].querySelector("button") && sheetVisible(list[i])) return list[i]
  }
  return null
}

function sheetVisible(d) {
  var buttons = d.querySelectorAll("button")
  for (var i = 0; i < buttons.length; i++) if (om.visible(buttons[i])) return true
  return false
}

function button(label, root) {
  var b = (root || document).querySelector('button[aria-label="' + label + '"]')
  return b && om.visible(b) ? b : null
}

function buttonText(root, re) {
  var list = (root || document).querySelectorAll("button")
  for (var i = 0; i < list.length; i++) {
    if (om.visible(list[i]) && re.test(String(list[i].getAttribute("aria-label") || list[i].textContent).trim())) return list[i]
  }
  return null
}

function onPuzzle() {
  return !!document.querySelector('[role=group][aria-label="Puzzle answer"]')
}

// Buttons in an open sheet, for the arrow-key cursor.
var cursor = om.cursor({
  items: function () {
    var d = dialog()
    return d ? d.querySelectorAll("button, a[href]") : []
  },
  enabled: function () { return !!dialog() },
  whileTyping: false
})

om.onKey(function (e) {
  if (e.ctrlKey || e.altKey || e.metaKey) return false
  var d = dialog()
  if (d) {
    if (e.key === "Escape") {
      var close = button("Close", d) || buttonText(d, /^close$/i)
      if (close) om.click(close)
      return true
    }
    if (e.key === "Enter" && !cursor.current) { cursor.first(); return true }
    return false
  }
  if (!onPuzzle()) {
    if (e.key === "Enter") {
      var play = button("play")
      if (play) { om.click(play); return true }
    }
    return false
  }
  // Enter, letters and Backspace are the site's own keys.
  if (e.key === "?") {
    var hints = button("hints")
    if (hints) { om.click(hints); setTimeout(function () { cursor.first() }, 250) }
    return true
  }
  return false
})

// The landing page leads to today's clue; beginner prompts are answered
// "I know what I'm doing" or closed.
var plays = 0
om.every(500, function () {
  var d = dialog()
  if (d && /New to cryptics/i.test(d.textContent)) {
    var skip = buttonText(d, /know what i.m doing/i) || button("Close", d)
    if (skip) { om.click(skip); return }
  }
  if (!d && !onPuzzle() && location.pathname === "/" && plays < 3) {
    var play = button("play")
    if (play) { plays++; om.click(play) }
  }
  if (!d) cursor.reset()
  om.done(solved())
  om.hints(d
    ? "←↑↓→ choose  ·  Enter/Space press  ·  Esc close"
    : onPuzzle() ? "type the answer  ·  Enter check  ·  ? hints  ·  ←→ move" : "Enter play")
})

function solved() {
  var boxes = document.querySelectorAll('[role=group][aria-label="Puzzle answer"] button[aria-label]')
  if (!boxes.length) return false
  for (var i = 0; i < boxes.length; i++) {
    if (!/correct|solved/i.test(boxes[i].getAttribute("aria-label")) &&
        !/bg-mc-green/.test(boxes[i].className)) return false
  }
  return true
}

om.onShare = function () {
  var b = buttonText(document, /^share/i)
  if (b) om.click(b)
}

om.ready(function () { om.adapterReady = true })
