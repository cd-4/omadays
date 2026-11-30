// --- Connections --------------------------------------------------------------
// Each card shows a key, a to p in reading order; pressing it selects or
// deselects that card. Arrows and Space work too. Enter submits, Shift+S
// shuffles, Shift+D deselects all.

om.ready(function () {
  var HINTS = "a–p select a card · Enter submit · Shift+S shuffle · Shift+D deselect · or Arrows + Space"
  om.hints(HINTS)
  var KEYS = "abcdefghijklmnop"

  function cards() { return document.querySelectorAll('[data-testid="card-label"]') }
  function playing() { return !!document.querySelector('[data-testid="submit-btn"]') && cards().length > 0 }

  var cursor = om.cursor({
    items: cards,
    activateKeys: [" "],
    enabled: playing
  })

  // Cards in reading order, top to bottom and left to right.
  function board() {
    var list = Array.prototype.filter.call(cards(), om.visible)
    list.sort(function (a, b) {
      var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect()
      return Math.abs(ra.top - rb.top) > 4 ? ra.top - rb.top : ra.left - rb.left
    })
    return list
  }

  // The site re-renders cards on shuffle and when a group is solved, so the
  // labels are put back on every tick and before every key.
  function label() {
    var list = board()
    Array.prototype.forEach.call(cards(), function (c) {
      var k = list.indexOf(c)
      var want = k >= 0 && k < KEYS.length ? KEYS[k] : null
      if (want === null) c.removeAttribute("data-om-key")
      else if (c.getAttribute("data-om-key") !== want) c.setAttribute("data-om-key", want)
    })
    return list
  }

  om.onKey(function (e) {
    if (!playing() || om.typing(e) || e.ctrlKey || e.altKey || e.metaKey) return false
    if (e.key === "Enter") return nyt.clickVisible('[data-testid="submit-btn"]:not(:disabled)') || true
    if (e.shiftKey && (e.key === "S" || e.key === "s")) return nyt.clickVisible('[data-testid="shuffle-btn"]') || true
    if (e.shiftKey && (e.key === "D" || e.key === "d")) return nyt.clickVisible('[data-testid="deselect-btn"]:not(:disabled)') || true
    if (e.shiftKey || e.key.length !== 1) return false
    var k = KEYS.indexOf(e.key.toLowerCase())
    if (k < 0) return /[a-z]/i.test(e.key)
    var card = label()[k]
    if (card) { om.click(card); cursor.set(card) }
    return true
  })

  // Mistakes left, from the site's screen-reader line ("2 mistakes remaining
  // out of 4"). It is remembered because the line can go once the game ends;
  // a game that ends with none left was lost.
  var left = null
  // Put the cursor on the board once it appears.
  om.every(500, function () {
    var count = /(\d+)\s+mistakes?\s+remaining/i.exec(String((document.querySelector('[data-testid="mistake-count"]') || {}).textContent || ""))
    if (count) left = Number(count[1])
    if (playing()) label()
    if (playing() && !cursor.current) cursor.first()
    var over = !!document.querySelector('[class*="Congrats-module"]') ||
      document.querySelectorAll('[class*="SolvedCategory-module_solvedCategory"]').length >= 4 ||
      left === 0
    om.done(over ? (left === 0 ? "lost" : true) : false)
  })

  nyt.share(function () {
    var b = nyt.buttonByText(/^view results$/i)
    if (b) { om.click(b); return true }
    return nyt.clickVisible("#stats-button")
  })
  om.adapterReady = true
})
