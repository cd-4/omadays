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
//   Enter       drop (while holding a word), otherwise Check Answers
//   Backspace   send the word in a chain slot back to the bank
//   Esc         put the held word down without moving it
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

var picked = null
function setPicked(zone) {
  if (picked) picked.removeAttribute("data-om-untravl-picked")
  picked = zone
  if (zone) zone.setAttribute("data-om-untravl-picked", "")
  updateHints()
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
  return busy && !e.ctrlKey && !e.altKey && !e.metaKey && /^(Arrow| |Enter|Backspace|[hjkl]$)/.test(e.key)
})

var cursor = om.cursor({
  items: zones,
  vim: true,
  enabled: function () { return !modalOpen() },
  activateKeys: [" "],
  activate: function (zone) {
    if (!picked) {
      if (wordIn(zone)) setPicked(zone)
      return
    }
    if (picked === zone) { setPicked(null); return }
    var from = picked
    setPicked(null)
    drag(from, zone)
  }
})

om.onKey(function (e) {
  if (e.ctrlKey || e.altKey || e.metaKey || om.typing(e)) return false
  if (modalOpen()) {
    if (e.key === "Enter" || e.key === " " || e.key === "Escape") { dismiss(); return true }
    if (/^(Arrow|[hjkl]$)/.test(e.key)) return true
    return false
  }
  if (e.key === "Escape" && picked) { setPicked(null); return true }
  if (e.key === "Enter") {
    if (picked && cursor.current && cursor.current !== picked) {
      var from = picked, to = cursor.current
      setPicked(null)
      drag(from, to)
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

function updateHints() {
  om.hints(picked
    ? "hjkl/arrows choose a spot  ·  Space/Enter drop  ·  Esc cancel"
    : "hjkl/arrows move  ·  Space pick up  ·  Enter check  ·  Backspace unplace  ·  C clear")
}

var dismissals = 0
om.every(700, function () {
  if (dismissals < 12 && onboarding()) { if (dismiss()) dismissals++ }
  if (picked && !document.contains(picked)) setPicked(null)
  recover()
  om.done(!!headingVisible(/^(Nice work!|Congratulations!)$/))
})

om.onShare = function () {
  var b = buttonWithText(/^Share/i) || buttonWithText(/^Show Score$/)
  if (b) om.click(b)
}

updateHints()
om.ready(function () { om.adapterReady = true })
