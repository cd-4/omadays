// --- Wordle -------------------------------------------------------------------
// Already a keyboard game: letters, Enter and Backspace go to the site
// untouched. This reports when today's board is solved, or lost.

om.ready(function () {
  om.hints("Type a word · Enter guess · Backspace delete · Esc close · Ctrl+Shift+C share")

  om.every(800, function () {
    var rows = document.querySelectorAll('[class*="Row-module_row"]')
    if (!rows.length) return
    var finished = false, won = false
    for (var i = 0; i < rows.length; i++) {
      var tiles = rows[i].querySelectorAll('[data-testid="tile"]')
      if (tiles.length !== 5) continue
      var states = Array.prototype.map.call(tiles, function (t) { return t.getAttribute("data-state") })
      if (states.every(function (s) { return s === "correct" })) finished = won = true
      if (i === rows.length - 1 && states.every(function (s) { return s === "correct" || s === "present" || s === "absent" })) finished = true
    }
    // Six guesses without the word is a loss.
    om.done(won || (finished ? "lost" : false))
  })

  nyt.share(function () { return nyt.clickVisible("#stats-button") })
  om.adapterReady = true
})
