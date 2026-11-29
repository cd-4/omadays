// The Mini: the crossword already takes letters, arrows, Backspace and Space
// (switch direction) from the keyboard. Tab, its next-clue key, belongs to
// the popup's tab strip, so Enter and Shift+Enter move between clues here.
// Logged out, the site shows a subscribe screen: L (or Enter) opens log-in.

function shown(selector) {
  var list = document.querySelectorAll(selector)
  for (var i = 0; i < list.length; i++) if (om.visible(list[i])) return list[i]
  return null
}

function button(pattern) {
  var list = document.querySelectorAll("button, [role='button']")
  for (var i = 0; i < list.length; i++) {
    if (om.visible(list[i]) && pattern.test(String(list[i].textContent || "").trim())) return list[i]
  }
  return null
}

function welcome() { return shown(".pz-moment") }
function board() { return shown("[class*='xwd__board'], [class*='xwd__cell']") }

// Every clue in reading order: Across then Down.
function clues() {
  return Array.prototype.filter.call(document.querySelectorAll("li[class*='xwd__clue--li']"), function (li) {
    return li.getBoundingClientRect().height > 0
  })
}

function stepClue(delta) {
  var list = clues()
  if (!list.length) return false
  var at = -1
  for (var i = 0; i < list.length; i++) if (/xwd__clue--selected/.test(list[i].className)) at = i
  // Skip clues whose answers are already filled in, unless all are.
  for (var n = 1; n <= list.length; n++) {
    var next = list[(at + delta * n + list.length * n) % list.length]
    if (!/xwd__clue--filled/.test(next.className) || n === list.length) return om.click(next)
  }
  return false
}

function update() {
  var root = document.getElementById("pz-game-root") || document.body
  if (!root) return  // before <body> exists
  if (/\b(congratulations|you solved|you did it)\b/i.test(String(root.innerText || ""))) om.done(true)
  if (board()) {
    om.hints("type letters · arrows move · Space direction · Enter next clue · Shift+Enter previous · Backspace delete")
  } else if (welcome()) {
    if (button(/^(Play|Continue|Resume)$/i)) om.hints("Enter play")
    else if (button(/^Log ?in$/i)) om.hints("The Mini needs an NYT Games subscription · L or Enter log in")
    else om.hints("")
  }
}

om.onKey(function (e) {
  if (om.typing(e) || e.altKey || e.metaKey) return false
  if (board() && !welcome()) {
    if (e.key === "Enter" && !e.ctrlKey) return stepClue(e.shiftKey ? -1 : 1)
    return false
  }
  if (welcome() && !e.ctrlKey) {
    if (e.key === "Enter" || e.key === " ") return om.click(button(/^(Play|Continue|Resume)$/i) || button(/^Log ?in$/i))
    if (e.key === "l" || e.key === "L") return om.click(button(/^Log ?in$/i))
  }
  return false
})

om.onShare = function () {
  var share = button(/^Share/i)
  if (share) om.click(share)
}

om.every(700, update)
om.adapterReady = true
