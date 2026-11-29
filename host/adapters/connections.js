// --- Connections --------------------------------------------------------------
// Arrows move a cursor over the cards, Space selects one; Enter submits,
// Shift+S shuffles, Shift+D deselects all. Typing the start of a word jumps
// the cursor to the first card that begins with it.

om.ready(function () {
  om.hints("Arrows or type a word · Space select · Enter submit · Shift+S shuffle · Shift+D deselect")

  function cards() { return document.querySelectorAll('[data-testid="card-label"]') }
  function playing() { return !!document.querySelector('[data-testid="submit-btn"]') && cards().length > 0 }

  var cursor = om.cursor({
    items: cards,
    activateKeys: [" "],
    enabled: playing
  })

  var typed = "", typedAt = 0
  om.onKey(function (e) {
    if (!playing() || om.typing(e) || e.ctrlKey || e.altKey || e.metaKey) return false
    if (e.key === "Enter") return nyt.clickVisible('[data-testid="submit-btn"]:not(:disabled)') || true
    if (e.shiftKey && (e.key === "S" || e.key === "s")) return nyt.clickVisible('[data-testid="shuffle-btn"]') || true
    if (e.shiftKey && (e.key === "D" || e.key === "d")) return nyt.clickVisible('[data-testid="deselect-btn"]:not(:disabled)') || true
    if (e.shiftKey || e.key.length !== 1 || !/[a-z]/i.test(e.key)) return false
    var now = Date.now()
    typed = (now - typedAt < 900 ? typed : "") + e.key.toUpperCase()
    typedAt = now
    var list = Array.prototype.filter.call(cards(), om.visible)
    var match = list.filter(function (c) { return String(c.textContent || "").trim().toUpperCase().indexOf(typed) === 0 })
    if (match.length) cursor.set(match[0])
    return true
  })

  // Put the cursor on the board once it appears.
  om.every(500, function () {
    if (playing() && !cursor.current) cursor.first()
    var over = !!document.querySelector('[class*="Congrats-module"]') ||
      document.querySelectorAll('[class*="SolvedCategory-module_solvedCategory"]').length >= 4 ||
      /0 mistakes remaining/i.test(String((document.querySelector('[data-testid="mistake-count"]') || {}).textContent || ""))
    om.done(over)
  })

  nyt.share(function () {
    var b = nyt.buttonByText(/^view results$/i)
    if (b) { om.click(b); return true }
    return nyt.clickVisible("#stats-button")
  })
  om.adapterReady = true
})
