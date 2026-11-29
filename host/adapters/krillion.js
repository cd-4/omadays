// Krillion (krillion.io): seven prompts, 25 seconds each, one typed answer
// per prompt. The answer box is a form, so Enter already submits it, and
// the site already takes Enter for the next prompt. The adapter adds Enter to
// begin the dive (never started on its own: it starts the clock), keeps the
// answer box focused while a prompt is open, and puts the menus and the
// results screen under an arrow-key cursor.
var Q = function (s) { return document.querySelector(s) }

function phase() {
  var root = Q(".ds-root")
  return root ? String(root.getAttribute("data-phase") || "") : ""
}

function answerBox() {
  var input = Q("input.ds-input")
  return input && om.visible(input) ? input : null
}

function openDialog() {
  var d = Q("dialog[open]")
  if (d) return d
  var list = document.querySelectorAll("[role='dialog']")
  for (var i = 0; i < list.length; i++) if (om.visible(list[i])) return list[i]
  return null
}

function done() {
  var d = Q(".ds-done")
  return d && om.visible(d) ? d : null
}

function shareButton() {
  var scope = done() || document
  var list = scope.querySelectorAll("button, a")
  for (var i = 0; i < list.length; i++) {
    if (om.visible(list[i]) && /share|copy/i.test(list[i].textContent + " " + (list[i].getAttribute("aria-label") || ""))) return list[i]
  }
  return null
}

om.onShare = function () { var b = shareButton(); if (b) om.click(b) }

var cursor = om.cursor({
  // Never while answering: the arrows belong to the answer box then.
  enabled: function () { return !answerBox() || !!openDialog() },
  items: function () {
    var d = openDialog()
    if (d) return d.querySelectorAll("button, a[href], summary, input[type=checkbox], [role=switch]")
    var scope = done() || Q(".ds-intro") || document
    var list = Array.prototype.slice.call(scope.querySelectorAll("button, a[href], summary"))
    return list.concat(Array.prototype.slice.call(document.querySelectorAll(
      "[class*='SiteMenu-module'][class*='trigger'], [class*='SettingsControl-module'][class*='trigger'], [class*='CharacterControl-module'][class*='trigger'], .ds-mute")))
  }
})

om.every(250, function () {
  var input = answerBox()
  if (input && !openDialog() && document.activeElement !== input) input.focus({ preventScroll: true })

  if (done()) om.done(true)

  // A dialog opened: the cursor starts again inside it.
  var dialog = openDialog()
  if (dialog && cursor.current && !dialog.contains(cursor.current)) cursor.reset()

  var p = phase()
  if (openDialog()) om.hints("←→↑↓ move  ·  Enter choose  ·  Esc close")
  else if (input) om.hints("type an answer  ·  Enter dive  ·  rarer answers sink deeper")
  else if (done()) om.hints("Ctrl+Shift+C share  ·  ←→↑↓ move  ·  Enter choose")
  else if (p === "intro") om.hints("Enter begin the dive (starts the clock)  ·  ←→↑↓ menu and links")
  else if (p === "feedback") om.hints("Enter next prompt")
  else om.hints("")
})

om.onKey(function (e) {
  if (e.ctrlKey || e.altKey || e.metaKey) return false
  if (e.key === "Escape") {
    var d = openDialog()
    if (!d) return false
    var close = d.querySelector("[aria-label*='Close' i], [class*='close']")
    if (close) return om.click(close)
    if (d.close) { d.close(); return true }
    return false
  }
  if (om.typing(e) || openDialog()) return false

  if (e.key === "Enter" && !cursor.current && phase() === "intro") {
    var begin = Q(".ds-begin-btn")
    if (begin && om.visible(begin)) return om.click(begin)
  }

  // Typing while the answer box lost focus puts the letter in it.
  if (e.key.length === 1) {
    var input = answerBox()
    if (input) input.focus({ preventScroll: true })
  }
  return false
})

om.adapterReady = true
