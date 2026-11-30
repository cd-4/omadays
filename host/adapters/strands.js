// --- Strands -------------------------------------------------------------------
// Two ways to play from the keyboard:
//   Type a word: its path is found on the board and outlined as you type
//   (Up/Down pick another path when there is more than one); Enter traces
//   it on the board and submits it, Backspace edits, Escape clears.
//   Or walk the board: arrows move a cursor, Space taps a letter onto the
//   path, Enter submits the path.
// Shift+H asks for a hint.

om.ready(function () {
  // Strands is always 6 letters wide and 8 tall. The count is fixed rather
  // than read from the page, which briefly holds only part of the board
  // while a tap animates.
  var COLS = 6, ROWS = 8
  om.hints("Type a word · Up/Down other path · Enter submit · or Arrows + Space · Shift+H hint")

  function letters() {
    var list = Array.prototype.slice.call(document.querySelectorAll('[data-testid^="strands-letter-"]'))
    list.sort(function (a, b) { return index(a) - index(b) })
    return list
  }
  function index(el) { return Number(String(el.getAttribute("data-testid")).slice(15)) }
  // Found letters carry an inline background (theme words and the spangram
  // each in their own color); so do the letters of the path being tapped,
  // which are still free.
  function used(el) {
    return /background/.test(el.getAttribute("style") || "") && el.getAttribute("aria-pressed") !== "true"
  }
  function pressed() { return letters().filter(function (el) { return el.getAttribute("aria-pressed") === "true" }) }
  function playing() { return letters().length > 0 }

  // Every path that spells `word` through unused letters, at most 24.
  function paths(word) {
    var list = letters(), out = []
    if (!word) return out
    var grid = {}
    list.forEach(function (el) { grid[index(el)] = el })
    function walk(path, k) {
      if (out.length >= 24) return
      if (k === word.length) { out.push(path.slice()); return }
      var last = path[path.length - 1]
      var r = Math.floor(last / COLS), c = last % COLS
      for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue
        var rr = r + dr, cc = c + dc
        if (cc < 0 || cc >= COLS || rr < 0) continue
        var n = rr * COLS + cc, el = grid[n]
        if (!el || used(el) || path.indexOf(n) !== -1) continue
        if (String(el.textContent || "").trim().toUpperCase() !== word[k]) continue
        path.push(n); walk(path, k + 1); path.pop()
      }
    }
    list.forEach(function (el) {
      if (!used(el) && String(el.textContent || "").trim().toUpperCase() === word[0]) walk([index(el)], 1)
    })
    return out
  }

  // The typed word's path is drawn as lines between its letters, like the
  // site's own line for a tapped path. The overlay sits outside the board
  // (the site re-renders the board and must not find foreign nodes in it),
  // so each segment runs from letter edge to letter edge and never covers a
  // letter. It is redrawn on every tick to follow scrolling and resizing.
  var SVG = "http://www.w3.org/2000/svg", overlay = null
  function drawPath(path) {
    if (!overlay || !document.contains(overlay)) {
      overlay = document.createElementNS(SVG, "svg")
      overlay.setAttribute("data-om-strands-line", "")
      document.body.appendChild(overlay)
    }
    var boxes = []
    path.forEach(function (n) {
      var el = document.querySelector('[data-testid="strands-letter-' + n + '"]')
      if (el) boxes.push(el.getBoundingClientRect())
    })
    var segments = []
    for (var i = 1; i < boxes.length; i++) {
      var a = boxes[i - 1], b = boxes[i]
      var ax = a.left + a.width / 2, ay = a.top + a.height / 2
      var bx = b.left + b.width / 2, by = b.top + b.height / 2
      var dx = bx - ax, dy = by - ay, len = Math.sqrt(dx * dx + dy * dy)
      if (!len) continue
      var ux = dx / len, uy = dy / len
      // Distance from a letter's center to its edge along the segment.
      var ea = Math.min(a.width / 2 / (Math.abs(ux) || 1e-9), a.height / 2 / (Math.abs(uy) || 1e-9))
      var eb = Math.min(b.width / 2 / (Math.abs(ux) || 1e-9), b.height / 2 / (Math.abs(uy) || 1e-9))
      if (ea + eb >= len) continue
      segments.push([ax + ux * ea, ay + uy * ea, bx - ux * eb, by - uy * eb])
    }
    while (overlay.childNodes.length > segments.length) overlay.removeChild(overlay.lastChild)
    while (overlay.childNodes.length < segments.length) overlay.appendChild(document.createElementNS(SVG, "line"))
    segments.forEach(function (sg, k) {
      var line = overlay.childNodes[k]
      line.setAttribute("x1", sg[0]); line.setAttribute("y1", sg[1])
      line.setAttribute("x2", sg[2]); line.setAttribute("y2", sg[3])
    })
  }

  var typed = "", options = [], choice = 0
  function show() {
    letters().forEach(function (el) { el.removeAttribute("data-om-path") })
    options = paths(typed)
    if (choice >= options.length) choice = 0
    var path = options[choice] || []
    drawPath(path)
    var grid = letters()
    path.forEach(function (n, i) {
      var el = grid.filter(function (x) { return index(x) === n })[0]
      if (el) el.setAttribute("data-om-path", i === path.length - 1 ? "last" : "on")
    })
    om.hints(typed
      ? typed + (options.length ? (options.length > 1 ? "  (path " + (choice + 1) + "/" + options.length + ", Up/Down)" : "") + " · Enter submit · Esc clear" : "  (not on the board)")
      : "Type a word · Up/Down other path · Enter submit · or Arrows + Space · Shift+H hint")
  }

  // Taps run one at a time, by letter number: the board re-renders its
  // buttons after each tap and drops taps that arrive together.
  var queue = [], running = false
  function tap(el) { queue.push(typeof el === "number" ? el : index(el)); if (!running) drain() }
  function drain() {
    if (!queue.length) { running = false; return }
    running = true
    var el = document.querySelector('[data-testid="strands-letter-' + queue.shift() + '"]')
    // A plain click only: the board also acts on pointer events, so the
    // full pointer sequence counted every word twice and ended the game at
    // half the words.
    if (el) el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }))
    setTimeout(drain, 90)
  }

  // Tapping the first letter of the path cuts it back to that letter, and
  // tapping a lone letter again clears it.
  function clearPath() {
    var p = pressed()
    if (!p.length) return
    if (p.length > 1) tap(p[0])
    tap(p[0])
  }

  function submitTyped() {
    var path = options[choice]
    if (!path) return
    clearPath()
    path.forEach(function (n) { tap(n) })
    tap(path[path.length - 1])
    typed = ""; choice = 0
    setTimeout(show, 90 * (path.length + 4))
  }

  // The board cursor is a letter number, not an element: the board replaces
  // its buttons after every tap. The mark is put back on each tick.
  var at = -1
  function paint() {
    drawPath(typed ? options[choice] || [] : [])
    letters().forEach(function (el) {
      var on = index(el) === at && !typed
      if (on && !el.hasAttribute("data-om-cursor")) el.setAttribute("data-om-cursor", "")
      if (!on && el.hasAttribute("data-om-cursor")) el.removeAttribute("data-om-cursor")
    })
  }
  function moveCursor(dr, dc) {
    if (at < 0) at = 0
    else {
      var r = Math.floor(at / COLS) + dr, c = at % COLS + dc
      r = Math.max(0, Math.min(ROWS - 1, r)); c = Math.max(0, Math.min(COLS - 1, c))
      at = r * COLS + c
    }
    paint()
  }
  var cursor = { reset: function () { paint() } }
  var lastTapped = -1

  om.onKey(function (e) {
    if (!playing() || om.typing(e) || e.ctrlKey || e.altKey || e.metaKey) return false
    if (e.shiftKey && (e.key === "H" || e.key === "h")) {
      nyt.clickVisible('[data-testid="hint-button"], [class*="hint-module_lightbulb"]')
      return true
    }
    if (e.key.length === 1 && /[a-z]/i.test(e.key) && !e.shiftKey) {
      typed += e.key.toUpperCase(); choice = 0; cursor.reset(); show(); return true
    }
    if (typed) {
      if (e.key === "Backspace") { typed = typed.slice(0, -1); show(); return true }
      if (e.key === "Escape") { typed = ""; show(); return true }
      if (e.key === "ArrowDown" || e.key === "ArrowRight") { if (options.length) choice = (choice + 1) % options.length; show(); return true }
      if (e.key === "ArrowUp" || e.key === "ArrowLeft") { if (options.length) choice = (choice - 1 + options.length) % options.length; show(); return true }
      if (e.key === "Enter") { submitTyped(); return true }
      return false
    }
    // Walking the board: arrows move, Space taps, Enter submits the tapped
    // path by tapping its last letter again, Backspace clears it.
    if (e.key === "ArrowLeft") { moveCursor(0, -1); return true }
    if (e.key === "ArrowRight") { moveCursor(0, 1); return true }
    if (e.key === "ArrowUp") { moveCursor(-1, 0); return true }
    if (e.key === "ArrowDown") { moveCursor(1, 0); return true }
    if (e.key === " ") {
      var here = document.querySelector('[data-testid="strands-letter-' + at + '"]')
      if (here && !used(here)) { tap(at); lastTapped = at }
      return true
    }
    if (e.key === "Enter") {
      var p = pressed()
      var ids = p.map(index)
      if (p.length) { tap(ids.indexOf(lastTapped) !== -1 ? lastTapped : ids[ids.length - 1]); return true }
      return false
    }
    if (e.key === "Backspace" || e.key === "Escape") {
      if (pressed().length) { clearPath(); return true }
      return false
    }
    return false
  })

  om.every(200, paint)

  om.every(700, function () {
    var counter = document.querySelector('[data-testid="strands-found-counter"]')
    var m = counter && /(\d+)\s+of\s+(\d+)/.exec(counter.textContent || "")
    om.done(!!(m && Number(m[1]) > 0 && m[1] === m[2]) || !!document.querySelector('[class*="styles-module_resultsButton"]'))
  })

  nyt.share(function () {
    return nyt.clickVisible('[class*="styles-module_resultsButton"]') || nyt.clickVisible("#stats-button")
  })
  om.adapterReady = true
})
