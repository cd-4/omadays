// UNTRAVL: chain the scrambled words from the start word to the end word.
//
// The site moves words only by dragging (react-native-gesture-handler Pan on
// pointer events; a drop lands on whichever zone is under the pointer). This
// adapter adds a keyboard model on top and performs each move by replaying a
// pointer drag from one zone's center to another's:
//
//   arrows/hjkl move the cursor over the chain slots and the word bank
//   Space       pick up the word under the cursor; Space again drops it on
//               the slot or bank spot under the cursor (swapping if taken)
//   Shift+Space add the word under the cursor to the held group (or take it
//               out); Shift+J/K move and grab as they go
//   R           reverse the held group's order
//               A held group drops into consecutive slots from the cursor
//               down, in the order shown by the numbers on its words.
//   Enter       drop (while holding), otherwise Check Answers
//   Backspace   send the word in a chain slot back to the bank
//   Esc         put the held words down without moving them
//   C           Clear Board

var BLUE = "rgb(90, 159, 225)"

// Every drop zone, chain slots and bank alike: the gray 176px cells.
function zones() {
  var list = document.querySelectorAll('body div[style*="background-color: rgb(31, 31, 31)"]')
  // The footer panel shares the color; the zones are the word-sized cells.
  return Array.prototype.filter.call(list, function (z) {
    if (!om.visible(z)) return false
    var r = z.getBoundingClientRect()
    return r.height < 60 && r.width < 320
  })
}

function wordIn(zone) {
  return String(zone.textContent || "").replace(/\s+/g, " ").trim()
}

function center(el) {
  var r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

// The chain is the left column, the bank the right one.
function column(zone) {
  var all = zones()
  if (!all.length) return 0
  var xs = all.map(function (z) { return center(z).x })
  var mid = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2
  return center(zone).x <= mid ? 0 : 1
}

function pointer(type, el, p, buttons) {
  var init = { bubbles: true, cancelable: true, composed: true, view: window,
    clientX: p.x, clientY: p.y, screenX: p.x, screenY: p.y, pageX: p.x, pageY: p.y,
    button: 0, buttons: buttons, pointerId: 7, pointerType: "mouse", isPrimary: true,
    width: 1, height: 1, pressure: buttons ? 0.5 : 0 }
  el.dispatchEvent(new PointerEvent(type, init))
}

// Drag the word in `from` onto `to`, in one synchronous burst: down, a
// run of moves (past the gesture's activation distance, ending over `to`),
// up. Doing it synchronously keeps it independent of timer throttling and
// means no key can arrive halfway through.
var busy = false
function drag(from, to) {
  var a = center(from), b = center(to)
  var target = document.elementFromPoint(a.x, a.y) || from
  // The gesture handler captures the pointer on the element it lands on. A
  // synthetic pointer has no capture to take, and the real call would throw
  // and abort the gesture, so capture is stubbed on that element meanwhile.
  var captured = false
  target.setPointerCapture = function () { captured = true }
  target.releasePointerCapture = function () { captured = false }
  target.hasPointerCapture = function () { return captured }
  busy = true
  try {
    pointer("pointerdown", target, a, 1)
    var steps = 10
    for (var i = 1; i <= steps; i++) {
      var t = i / steps
      pointer("pointermove", target, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, 1)
    }
    pointer("pointermove", target, b, 1)
    pointer("pointerup", target, b, 0)
  } finally {
    delete target.setPointerCapture
    delete target.releasePointerCapture
    delete target.hasPointerCapture
    busy = false
  }
}

// The held words, in drop order. Words, not elements: React replaces the
// zone elements whenever a word moves. Each held word is marked with its
// place in the group.
var held = []
function zoneOf(word) {
  var list = zones()
  for (var i = 0; i < list.length; i++) if (wordIn(list[i]) === word) return list[i]
  return null
}
function paintHeld() {
  held = held.filter(function (w) { return !!zoneOf(w) })
  zones().forEach(function (z) {
    var k = held.indexOf(wordIn(z))
    var want = k < 0 ? null : (held.length > 1 ? String(k + 1) : "")
    if (want === null) { if (z.hasAttribute("data-om-untravl-picked")) z.removeAttribute("data-om-untravl-picked") }
    else if (z.getAttribute("data-om-untravl-picked") !== want) z.setAttribute("data-om-untravl-picked", want)
    // The order number is shown before the word itself, on its text element.
    var text = z.querySelector('div[dir="auto"]')
    if (text) {
      if (want) { if (text.getAttribute("data-om-order") !== want) text.setAttribute("data-om-order", want) }
      else if (text.hasAttribute("data-om-order")) text.removeAttribute("data-om-order")
    }
  })
  updateHints()
}
function setHeld(words) { held = words; paintHeld() }
function toggleHeld(zone) {
  var w = zone && wordIn(zone)
  if (!w) return
  var k = held.indexOf(w)
  if (k >= 0) held.splice(k, 1)
  else held.push(w)
  paintHeld()
}
function grab(zone) {
  var w = zone && wordIn(zone)
  if (w && held.indexOf(w) < 0) { held.push(w); paintHeld() }
}

// Drop the held words into consecutive slots of the cursor's column, from
// the cursor down (moved up if the group would run past the last slot).
// One drag per word, each retried until the board shows it landed.
var moving = false
function columnSlots(col) {
  return zones().filter(function (z) { return column(z) === col })
    .sort(function (a, b) { return center(a).y - center(b).y })
}
function dropHeld(at) {
  var words = held.slice()
  setHeld([])
  if (!at || !words.length) return
  var col = column(at)
  var slots = columnSlots(col)
  var start = Math.max(0, Math.min(slots.indexOf(at), slots.length - words.length))
  moving = true
  var i = 0, tries = 0
  function target(k) { return columnSlots(col)[start + k] || null }
  function next() {
    if (i >= words.length) { moving = false; recover(); return }
    var to = target(i), from = zoneOf(words[i])
    if (!to || !from) { i++; tries = 0; setTimeout(next, 0); return }
    if (from === to || wordIn(to) === words[i]) { i++; tries = 0; setTimeout(next, 0); return }
    // The site ignores a drag while the last drop is still settling, so a
    // move that hasn't landed is tried again, a few times at most.
    if (tries++ >= 5) { i++; tries = 0; setTimeout(next, 0); return }
    drag(from, to)
    setTimeout(next, 350)
  }
  next()
}

function buttonWithText(re) {
  var texts = document.querySelectorAll("body div[dir=auto]")
  for (var i = 0; i < texts.length; i++) {
    if (om.visible(texts[i]) && re.test(String(texts[i].textContent).trim())) {
      var el = texts[i]
      while (el && el !== document.body && el.getAttribute("tabindex") !== "0") el = el.parentElement
      return el && el !== document.body ? el : texts[i]
    }
  }
  return null
}

// Every UNTRAVL sheet (welcome, How To Play, results) closes with the
// anticon "close" glyph.
var CLOSE_GLYPH = ""
function closeIcon() {
  var icons = document.querySelectorAll('body div[dir=auto][style*="font-family: anticon"]')
  for (var i = 0; i < icons.length; i++) {
    if (icons[i].textContent === CLOSE_GLYPH && om.visible(icons[i])) {
      var el = icons[i]
      while (el && el !== document.body && el.getAttribute("tabindex") !== "0") el = el.parentElement
      return el && el !== document.body ? el : icons[i]
    }
  }
  return null
}

function modalOpen() {
  return !!buttonWithText(/^Let's play$/i) || !!closeIcon()
}

function onboarding() {
  return !!buttonWithText(/^Let's play$/i) || !!headingVisible(/^How To Play$/i)
}

function headingVisible(re) {
  var texts = document.querySelectorAll("body div[dir=auto]")
  for (var i = 0; i < texts.length; i++) if (om.visible(texts[i]) && re.test(String(texts[i].textContent).trim())) return texts[i]
  return null
}

// React replaces zone elements as words move; keep the cursor on the cell
// at the same place on screen.
var lastPoint = null
function recover() {
  var list = zones()
  if (cursor.current && list.indexOf(cursor.current) >= 0) lastPoint = center(cursor.current)
  else if (list.length && !modalOpen() && !busy) {
    var best = list[0], bestD = Infinity
    if (lastPoint) list.forEach(function (z) {
      var c = center(z), d = Math.abs(c.x - lastPoint.x) + Math.abs(c.y - lastPoint.y)
      if (d < bestD) { bestD = d; best = z }
    })
    cursor.set(best)
  }
}

// Keys pressed while a drag is still being replayed would act on stale
// positions; they are dropped.
om.onKey(function (e) {
  if (!busy && !modalOpen()) recover()
  return (busy || moving) && !e.ctrlKey && !e.altKey && !e.metaKey && /^(Arrow| |Enter|Backspace|[hjklHJKLrR]$)/.test(e.key)
})

var cursor = om.cursor({
  items: zones,
  vim: true,
  enabled: function () { return !modalOpen() },
  activateKeys: [" "],
  activate: function (zone, e) {
    if (e.shiftKey) { toggleHeld(zone); return }
    if (!held.length) {
      if (wordIn(zone)) setHeld([wordIn(zone)])
      return
    }
    if (held.length === 1 && held[0] === wordIn(zone)) { setHeld([]); return }
    dropHeld(zone)
  }
})

om.onKey(function (e) {
  if (e.ctrlKey || e.altKey || e.metaKey || om.typing(e)) return false
  if (modalOpen()) {
    if (e.key === "Enter" || e.key === " " || e.key === "Escape") { dismiss(); return true }
    if (/^(Arrow|[hjkl]$)/.test(e.key)) return true
    return false
  }
  if (e.key === "Escape" && held.length) { setHeld([]); return true }
  // Shift+J/K move the cursor and grab as they go.
  if (e.shiftKey && /^[JK]$/.test(e.key)) {
    if (!cursor.current) return true
    grab(cursor.current)
    var down = e.key === "J"
    var col = column(cursor.current), from = center(cursor.current)
    var next = zones().filter(function (z) {
      return column(z) === col && (down ? center(z).y > from.y + 4 : center(z).y < from.y - 4)
    }).sort(function (a, b) { return down ? center(a).y - center(b).y : center(b).y - center(a).y })[0]
    if (next) { cursor.set(next); grab(next) }
    return true
  }
  if ((e.key === "r" || e.key === "R") && held.length) { held.reverse(); paintHeld(); return true }
  if (e.key === "Enter") {
    if (held.length && cursor.current) {
      dropHeld(cursor.current)
      return true
    }
    var check = buttonWithText(/^(Check Answers|Show Score)$/)
    if (check) { om.click(check); check.blur() }
    return true
  }
  if (e.key === "Backspace" && cursor.current && column(cursor.current) === 0 && wordIn(cursor.current)) {
    var empty = zones().filter(function (z) { return column(z) === 1 && !wordIn(z) })[0]
    if (empty) drag(cursor.current, empty)
    return true
  }
  if ((e.key === "c" || e.key === "C") && !e.shiftKey) {
    var clear = buttonWithText(/^Clear Board$/)
    if (clear) { om.click(clear); clear.blur() }
    return true
  }
  return false
})

// The "new PUZZL" welcome card and the How To Play sheet open on a first
// visit and are closed automatically; a results sheet waits for a key.
function dismiss() {
  var b = buttonWithText(/^Let's play$/i)
  if (b) { om.click(b); return true }
  var close = closeIcon()
  if (close) { om.click(close); return true }
  return false
}

var lastHints = ""
function updateHints() {
  var text = held.length > 1
    ? "Holding " + held.length + "  ·  hjkl choose a spot  ·  Space/Enter drop  ·  Shift+Space add/remove  ·  R reverse  ·  Esc cancel"
    : held.length
      ? "hjkl choose a spot  ·  Space/Enter drop  ·  Shift+Space or Shift+J/K grab more  ·  Esc cancel"
      : "hjkl/arrows move  ·  Space pick up  ·  Shift+Space grab several  ·  Enter check  ·  Backspace unplace  ·  C clear"
  if (text !== lastHints) { lastHints = text; om.hints(text) }
}

var dismissals = 0
om.every(700, function () {
  if (dismissals < 12 && onboarding()) { if (dismiss()) dismissals++ }
  paintHeld()
  recover()
  om.done(!!headingVisible(/^(Nice work!|Congratulations!)$/))
})

om.onShare = function () {
  var b = buttonWithText(/^Share/i) || buttonWithText(/^Show Score$/)
  if (b) om.click(b)
}

updateHints()
om.ready(function () { om.adapterReady = true })
