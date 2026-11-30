// Shared by every game page. Runs at document creation in the page's own
// world, before the site's scripts. OMADAYS_BOOT (set by the host) holds the
// game id, the palette and the CSS to inject.
//
// It gives each adapter a small kit on window.__omadays:
//   om.setTheme(palette)   recolor (the host calls this on a theme switch)
//   om.send(msg)           message the host: {type:"tab"|"favorite"|"done"|"hints"}
//   om.hints(text)         the key hints shown in the popup's footer
//   om.done(state)         mark today's puzzle in the tab strip: true when it
//                          is finished (a ✓), "lost" when it was failed (a ✗)
//   om.click(el)           a full pointer + mouse + click sequence
//   om.press(key, opts)    a synthetic keydown/keyup on the active element
//   om.visible(el)         on screen and not hidden
//   om.cursor(options)     arrow-key navigation over clickable elements
//   om.onKey(fn)           a keydown handler that runs before the site's
//   om.every(ms, fn)       a guarded interval
//   om.onShare             set by an adapter: what Ctrl+Shift+C does
(function () {
  if (window.__omadays) return
  var boot = OMADAYS_BOOT
  var om = {
    game: boot.game,
    theme: boot.theme,
    errors: [],
    adapterReady: false,
    isDone: false,
    hintText: "",
    onShare: null
  }
  window.__omadays = om

  var log = console.log.bind(console)

  // Keep every resource timing (the default buffer stops at 250), so the
  // popup's load stats count all of a page's requests.
  try { performance.setResourceTimingBufferSize(5000) } catch (e) {}

  om.send = function (msg) {
    try { log("__omadays__ " + JSON.stringify(msg)) } catch (e) {}
  }

  om.fail = function (where, e) {
    var text = where + ": " + (e && e.message ? e.message : String(e))
    if (om.errors.length < 20) om.errors.push(text)
  }

  om.guard = function (where, fn) {
    return function () {
      try { return fn.apply(this, arguments) } catch (e) { om.fail(where, e) }
    }
  }

  om.hints = function (text) {
    text = String(text || "")
    if (text === om.hintText) return
    om.hintText = text
    om.send({ type: "hints", text: text })
  }

  om.done = function (value) {
    value = value === "lost" ? "lost" : value === true
    if (value === om.isDone) return
    om.isDone = value
    om.send({ type: "done", value: value })
  }

  om.share = function () {
    if (typeof om.onShare === "function") om.guard("share", om.onShare)()
  }

  // --- theme -----------------------------------------------------------------

  function hexToRgb(hex) {
    var n = parseInt(hex.slice(1), 16)
    return ((n >> 16) & 255) + ", " + ((n >> 8) & 255) + ", " + (n & 255)
  }

  // --oma-on-<color>: whichever of the theme's background and foreground
  // reads better on that fill, so text on colored fills stays legible in
  // light and dark themes alike.
  function lum(hex) {
    var n = parseInt(String(hex).slice(1), 16)
    var c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) {
      v /= 255
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
    })
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }

  om.setTheme = function (theme) {
    om.theme = theme
    var root = document.documentElement
    if (!root) return
    ;["green", "yellow", "accent", "red", "blue", "magenta", "cyan", "orange", "muted", "lighter_background", "selection"].forEach(function (k) {
      if (!/^#[0-9a-f]{6}$/i.test(theme[k] || "") || !theme.background || !theme.foreground) return
      var on = ratio(theme[k], theme.background) >= ratio(theme[k], theme.foreground) ? theme.background : theme.foreground
      root.style.setProperty("--oma-on-" + k.replace(/_/g, "-"), on)
    })
    var keys = Object.keys(theme)
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i], value = theme[key]
      if (key === "font") root.style.setProperty("--om-font", '"' + value + '", monospace')
      else if (key === "mode") root.setAttribute("data-om-mode", value)
      else if (/^#[0-9a-f]{6}$/i.test(value)) {
        var name = "--om-" + key.replace(/_/g, "-")
        root.style.setProperty(name, value)
        root.style.setProperty(name + "-rgb", hexToRgb(value))
      }
    }
  }

  // The site may rebuild <head>; the style element is put back whenever it
  // goes missing, and kept last so it wins ties with the site's own sheets.
  function ensureStyle() {
    var parent = document.head || document.documentElement
    if (!parent) return
    var el = document.getElementById("omadays-style")
    if (!el) {
      el = document.createElement("style")
      el.id = "omadays-style"
      el.textContent = boot.css
    }
    if (el.parentNode !== parent || parent.lastElementChild !== el) parent.appendChild(el)
  }

  om.setTheme(om.theme)
  ensureStyle()
  new MutationObserver(om.guard("style", function () {
    if (document.documentElement && !document.documentElement.style.getPropertyValue("--om-background")) om.setTheme(om.theme)
    ensureStyle()
  })).observe(document, { childList: true, subtree: true })

  // --- events ----------------------------------------------------------------

  om.visible = function (el) {
    if (!el || !el.getBoundingClientRect) return false
    var r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) return false
    if (r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return false
    var s = getComputedStyle(el)
    return s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05
  }

  om.click = function (el) {
    if (!el) return false
    var r = el.getBoundingClientRect()
    var o = { bubbles: true, cancelable: true, composed: true, view: window,
      clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0, buttons: 1,
      pointerId: 1, pointerType: "mouse", isPrimary: true }
    el.dispatchEvent(new PointerEvent("pointerover", o))
    el.dispatchEvent(new PointerEvent("pointerdown", o))
    el.dispatchEvent(new MouseEvent("mousedown", o))
    if (el.focus) try { el.focus({ preventScroll: true }) } catch (e) {}
    o.buttons = 0
    el.dispatchEvent(new PointerEvent("pointerup", o))
    el.dispatchEvent(new MouseEvent("mouseup", o))
    el.dispatchEvent(new MouseEvent("click", o))
    return true
  }

  om.press = function (key, opts) {
    opts = opts || {}
    var target = opts.target || document.activeElement || document.body
    var init = { key: key, code: opts.code || (key.length === 1 ? "Key" + key.toUpperCase() : key),
      bubbles: true, cancelable: true, composed: true, shiftKey: !!opts.shift }
    if (key === "Enter") init.keyCode = 13
    else if (key === "Backspace") init.keyCode = 8
    else if (key.length === 1) init.keyCode = key.toUpperCase().charCodeAt(0)
    init.which = init.keyCode
    var down = new KeyboardEvent("keydown", init), up = new KeyboardEvent("keyup", init)
    down.__omadaysSynthetic = true
    up.__omadaysSynthetic = true
    target.dispatchEvent(down)
    target.dispatchEvent(up)
  }

  om.every = function (ms, fn) {
    var g = om.guard("every", fn)
    return setInterval(g, ms)
  }

  om.typing = function (e) {
    var t = e && e.target
    if (!t) return false
    if (t.isContentEditable) return true
    var tag = String(t.tagName || "").toLowerCase()
    if (tag === "textarea" || tag === "select") return true
    return tag === "input" && !/^(button|checkbox|radio|submit|reset|range|color)$/i.test(t.type || "")
  }

  // Adapter key handlers run first, in the capture phase on window, so they
  // see keys before the site does. A handler returns true when it used the
  // key; the event is then stopped.
  var handlers = []
  om.onKey = function (fn) { handlers.push(om.guard("key", fn)) }

  window.addEventListener("keydown", function (e) {
    // Keys an adapter sends with om.press go straight to the site.
    if (e.__omadaysSynthetic) return
    // Tab moves between games, never through the page. The host normally
    // takes it first; this covers a page that grabs it.
    // * stars the game, so it heads the list.
    if (e.key === "*" && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault(); e.stopImmediatePropagation()
      om.send({ type: "favorite" })
      return
    }
    if (e.key === "Tab" && !e.altKey && !e.metaKey) {
      e.preventDefault(); e.stopImmediatePropagation()
      om.send({ type: "tab", delta: e.shiftKey ? -1 : 1 })
      return
    }
    for (var i = 0; i < handlers.length; i++) {
      if (handlers[i](e) === true) {
        e.preventDefault(); e.stopImmediatePropagation()
        return
      }
    }
  }, true)

  // --- keyboard cursor -------------------------------------------------------

  // Arrow keys move a visible cursor between the clickable elements that
  // `items()` returns, choosing the nearest one in the pressed direction;
  // Enter or Space clicks it (unless `activateKeys` says otherwise). For pages
  // that can only be played with a mouse.
  om.cursor = function (options) {
    var state = { el: null }
    var keys = options.activateKeys || [" ", "Enter"]

    function items() {
      var list = []
      try { list = Array.prototype.filter.call(options.items(), om.visible) } catch (e) { om.fail("cursor", e) }
      return list
    }

    function mark(el) {
      if (state.el && state.el !== el) state.el.removeAttribute("data-om-cursor")
      state.el = el
      if (el) {
        el.setAttribute("data-om-cursor", "")
        if (el.scrollIntoView) el.scrollIntoView({ block: "nearest", inline: "nearest" })
      }
    }

    function center(el) {
      var r = el.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    }

    function move(dx, dy) {
      var list = items()
      if (!list.length) return false
      if (!state.el || list.indexOf(state.el) === -1) { mark(list[0]); return true }
      var from = center(state.el)
      var best = null, bestScore = Infinity
      for (var i = 0; i < list.length; i++) {
        var el = list[i]
        if (el === state.el) continue
        var c = center(el)
        var ax = c.x - from.x, ay = c.y - from.y
        var along = dx ? ax * dx : ay * dy
        if (along < 4) continue
        var across = dx ? Math.abs(ay) : Math.abs(ax)
        var score = along + across * 2.5
        if (score < bestScore) { bestScore = score; best = el }
      }
      if (best) mark(best)
      return true
    }

    om.onKey(function (e) {
      if (options.enabled && !options.enabled()) { mark(null); return false }
      if (om.typing(e) && !options.whileTyping) return false
      // The marked element left the page or the list (a dialog opened, the
      // site re-rendered): drop the stale outline.
      if (state.el && items().indexOf(state.el) === -1) mark(null)
      if (e.ctrlKey || e.altKey || e.metaKey) return false
      // With `vim: true`, h j k l move like the arrows.
      if (options.vim && !e.shiftKey) {
        switch (e.key) {
          case "h": return move(-1, 0)
          case "j": return move(0, 1)
          case "k": return move(0, -1)
          case "l": return move(1, 0)
        }
      }
      switch (e.key) {
        case "ArrowLeft": return move(-1, 0)
        case "ArrowRight": return move(1, 0)
        case "ArrowUp": return move(0, -1)
        case "ArrowDown": return move(0, 1)
      }
      if (keys.indexOf(e.key) !== -1 && state.el && items().indexOf(state.el) !== -1) {
        var el = state.el
        if (options.activate) options.activate(el, e)
        else om.click(el)
        return true
      }
      return false
    })

    return {
      get current() { return state.el },
      set: mark,
      reset: function () { mark(null) },
      first: function () { var l = items(); mark(l.length ? l[0] : null) }
    }
  }

  // Click the first visible element matching `selector` whose text matches
  // `pattern` (a RegExp), if there is one.
  om.clickText = function (selector, pattern) {
    var list = document.querySelectorAll(selector)
    for (var i = 0; i < list.length; i++) {
      if (om.visible(list[i]) && pattern.test(String(list[i].textContent || "").trim())) return om.click(list[i])
    }
    return false
  }

  om.ready = function (fn) {
    var g = om.guard("ready", fn)
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", g)
    else g()
  }
})()
