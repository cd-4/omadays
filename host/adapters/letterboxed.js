// Letter Boxed: the page takes letters, Enter and Backspace from the keyboard
// once the game is open. This opens it from the welcome screen, and adds keys
// for clearing the word and starting over. Logged out, the site shows a
// subscribe screen instead: L (or Enter) opens the NYT log-in page.

function shown(selector) {
  var list = document.querySelectorAll(selector)
  for (var i = 0; i < list.length; i++) if (om.visible(list[i])) return list[i]
  return null
}

function welcome() { return shown(".pz-moment__welcome, .pz-moment") }

function button(pattern) {
  var list = document.querySelectorAll("button, [role='button']")
  for (var i = 0; i < list.length; i++) {
    if (om.visible(list[i]) && pattern.test(String(list[i].textContent || "").trim())) return list[i]
  }
  return null
}

function update() {
  var root = document.getElementById("pz-game-root") || document.body
  if (!root) return  // before <body> exists
  if (/\b(you solved|solved it|congratulations)\b/i.test(String(root.innerText || ""))) om.done(true)
  if (welcome()) {
    var play = button(/^(Play|Continue|Resume)$/i)
    if (play) { om.hints("Enter play"); return }
    om.hints(button(/^Log ?in$/i) ? "Letter Boxed needs an NYT Games subscription · L or Enter log in" : "")
    return
  }
  om.hints("type letters · Enter submit · Backspace delete · Ctrl+Backspace clear word · Ctrl+Shift+Backspace restart")
}

om.onKey(function (e) {
  if (om.typing(e)) return false
  if (welcome()) {
    if (e.ctrlKey || e.altKey || e.metaKey) return false
    if (e.key === "Enter" || e.key === " ") return om.click(button(/^(Play|Continue|Resume)$/i) || button(/^Log ?in$/i))
    if (e.key === "l" || e.key === "L") return om.click(button(/^Log ?in$/i))
    return false
  }
  if (e.ctrlKey && e.shiftKey && e.key === "Backspace") return om.click(button(/^Restart$/i))
  if (e.ctrlKey && e.key === "Backspace") {
    var del = button(/^Delete$/i)
    for (var i = 0; del && i < 20; i++) om.click(del)
    return !!del
  }
  return false
})

om.onShare = function () {
  var share = button(/^Share/i)
  if (share) om.click(share)
}

om.every(700, update)
om.adapterReady = true
