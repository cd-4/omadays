import QtCore
import QtQuick
import QtQuick.Window
import QtWebEngine
import "games.js" as Games
import "theme.js" as Theme

// The Omadays popup. It runs in its own process (bin/omadays starts it with
// qml6) so the Chromium engine behind the game pages never shares a process
// with the Omarchy shell. Each game is its official page, loaded the first
// time it is shown and kept alive after, with an adapter injected that
// recolors it to the Omarchy theme and gives it keyboard controls.
//
// Arguments after `--`: --plugin-dir=, --theme-dir=, --font=, --lang=,
// --game=<id> (first tab), and for tests --probe=<out dir>.
Window {
  id: root

  title: "Omadays"
  width: 1180
  height: 860
  minimumWidth: 640
  minimumHeight: 480
  visible: false
  color: pal.background

  property var pal: Theme.fallback()
  property string paletteText: ""
  property string paletteJson: Theme.serialize(pal, fontFamily)
  property var opened: ({})
  property double lastExternal: 0
  property var done: ({})
  property var hints: ({})
  property int current: 0
  // Starred games, by id; they head the list. Kept in
  // ~/.config/omadays/settings.ini.
  property var favorites: ({})
  // Game indices in list order: starred games first, each part in catalog
  // order. Tab, Shift+Tab and Alt+1…0 follow it.
  readonly property var order: {
    var fav = [], rest = []
    for (var i = 0; i < Games.list.length; i++) (favorites[Games.list[i].id] ? fav : rest).push(i)
    return fav.concat(rest)
  }
  readonly property int favoriteCount: {
    var n = 0
    for (var i = 0; i < Games.list.length; i++) if (favorites[Games.list[i].id]) n++
    return n
  }
  property var strings: ({})
  property var fallbackStrings: ({})

  readonly property var args: parseArgs(Qt.application.arguments)
  readonly property string pluginDir: args["plugin-dir"] || ""
  readonly property string themeDir: args["theme-dir"] || ""
  readonly property string fontFamily: args["font"] || "monospace"
  readonly property string probeDir: args["probe"] || ""
  // A tab out of sight this long is discarded: its page and renderer are
  // freed, and it reloads when shown again (progress is in the site's own
  // storage). --discard-after=<ms> overrides it; 0 never discards.
  readonly property int discardAfter: args["discard-after"] !== undefined ? Number(args["discard-after"]) : 5 * 60 * 1000
  readonly property var game: Games.list[current]

  readonly property color fg: pal.foreground
  readonly property color dim: Theme.alpha(pal.foreground, 0.55)
  readonly property color line: Theme.alpha(pal.foreground, 0.14)

  function parseArgs(list) {
    var out = {}
    var after = false
    for (var i = 0; i < list.length; i++) {
      var a = String(list[i])
      if (a === "--") { after = true; continue }
      if (!after) continue
      var m = /^--([a-z\-]+)=(.*)$/.exec(a)
      if (m) out[m[1]] = m[2]
    }
    return out
  }

  // --- strings ---------------------------------------------------------------

  // Translations are flat JSON catalogs in ../i18n, the same files the shell
  // side reads. A language without a catalog, or a key missing from one,
  // falls back to the base language and then to English.
  // Hands a link from a game page to the default browser: web addresses only,
  // and at most one a second, so a page cannot flood the desktop with tabs.
  function openExternal(url) {
    if (!Games.external(url)) return
    var now = Date.now()
    if (now - lastExternal < 1000) return
    lastExternal = now
    Qt.openUrlExternally(url)
  }

  function t(key) {
    var s = strings[key]
    if (typeof s !== "string") s = fallbackStrings[key]
    return typeof s === "string" ? s : key
  }

  function loadCatalog(code, done) {
    readFile(pluginDir + "/i18n/" + code + ".json", function(text) {
      var data = {}
      try { data = text ? JSON.parse(text) : {} } catch (e) { data = {} }
      done(data && typeof data === "object" ? data : {})
    })
  }

  function loadStrings() {
    var lang = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(args["lang"] || "") ? args["lang"] : "en"
    loadCatalog("en", function(en) {
      root.fallbackStrings = en
      if (lang === "en") return
      loadCatalog(lang.split("-")[0], function(base) {
        loadCatalog(lang, function(exact) {
          var merged = {}
          for (var k in base) merged[k] = base[k]
          for (var j in exact) merged[j] = exact[j]
          root.strings = merged
        })
      })
    })
  }

  // --- files -----------------------------------------------------------------

  function readFile(path, done) {
    var xhr = new XMLHttpRequest()
    xhr.onreadystatechange = function() {
      if (xhr.readyState === XMLHttpRequest.DONE) done(xhr.status === 200 || xhr.status === 0 ? String(xhr.responseText || "") : "")
    }
    xhr.open("GET", "file://" + path)
    xhr.send()
  }

  function writeFile(path, text) {
    var xhr = new XMLHttpRequest()
    xhr.open("PUT", "file://" + path)
    xhr.send(text)
  }

  // --- theme -----------------------------------------------------------------

  // colors.toml is re-read every two seconds; a theme switch replaces it, and
  // every open page is recolored in place without a reload.
  function loadTheme() {
    if (!themeDir) return
    readFile(themeDir + "/colors.toml", function(text) {
      if (!text || text === root.paletteText) return
      root.paletteText = text
      root.pal = Theme.parse(text)
      root.paletteJson = Theme.serialize(root.pal, root.fontFamily)
      for (var i = 0; i < views.count; i++) {
        var view = views.itemAt(i).view
        if (view) view.runJavaScript("window.__omadays && window.__omadays.setTheme(" + root.paletteJson + ")")
      }
    })
  }

  Timer {
    interval: 2000
    running: true
    repeat: true
    onTriggered: root.loadTheme()
  }

  // --- adapters --------------------------------------------------------------

  property string commonJs: ""
  property string commonCss: ""
  property var adapterJs: ({})
  property var adapterCss: ({})
  property int pendingFiles: 0
  property bool adaptersReady: false

  function loadAdapters() {
    var dir = pluginDir + "/host/adapters/"
    var names = ["common"]
    for (var i = 0; i < Games.list.length; i++) {
      var g = Games.list[i]
      if (names.indexOf(g.adapter) === -1) names.push(g.adapter)
      if (g.shared && names.indexOf(g.shared) === -1) names.push(g.shared)
    }
    root.pendingFiles = names.length * 2
    names.forEach(function(name) {
      readFile(dir + name + ".js", function(text) {
        if (name === "common") root.commonJs = text
        else { var js = Object.assign({}, root.adapterJs); js[name] = text; root.adapterJs = js }
        root.fileLoaded()
      })
      readFile(dir + name + ".css", function(text) {
        if (name === "common") root.commonCss = text
        else { var css = Object.assign({}, root.adapterCss); css[name] = text; root.adapterCss = css }
        root.fileLoaded()
      })
    })
  }

  function fileLoaded() {
    root.pendingFiles--
    if (root.probeDir && root.pendingFiles === 0) console.warn("omadays adapters ready")
    if (root.pendingFiles === 0) {
      root.adaptersReady = true
      root.open(root.current)
    }
  }

  // The injected source: the palette and the game's CSS as data, then the
  // shared helpers, then the game's adapter. JSON.stringify keeps the CSS a
  // string literal whatever it contains.
  function scriptFor(game) {
    return "(function(){\n" +
      "var OMADAYS_BOOT = { game: " + JSON.stringify(game.id) +
      ", theme: " + root.paletteJson +
      ", css: " + JSON.stringify(root.commonCss + "\n" + (game.shared ? root.adapterCss[game.shared] || "" : "") +
        "\n" + (root.adapterCss[game.adapter] || "")) + " };\n" +
      root.commonJs + "\n" +
      "if (window.__omadays && window.__omadays.game === " + JSON.stringify(game.id) + ") {\n" +
      "var om = window.__omadays;\ntry {\n" + (game.shared ? root.adapterJs[game.shared] || "" : "") + "\n" +
      (root.adapterJs[game.adapter] || "") +
      "\n} catch (e) { om.fail('adapter', e) }\n}\n" +
      "})();"
  }

  // --- tabs ------------------------------------------------------------------

  function open(index) {
    if (index < 0 || index >= Games.list.length) return
    root.current = index
    if (!root.adaptersReady) return
    if (!root.opened[index]) {
      var o = Object.assign({}, root.opened)
      o[index] = true
      root.opened = o
    }
    Qt.callLater(function() {
      var item = views.itemAt(index)
      if (item && item.view) item.view.forceActiveFocus()
    })
  }

  function step(delta) {
    var n = root.order.length
    var at = root.order.indexOf(root.current)
    open(root.order[(at + delta + n) % n])
  }

  function toggleFavorite() {
    var id = root.game.id
    var f = Object.assign({}, root.favorites)
    if (f[id]) delete f[id]
    else f[id] = true
    root.favorites = f
    if (!root.probeDir) prefs.favorites = Object.keys(f).join(",")
  }

  Settings {
    id: prefs
    location: StandardPaths.writableLocation(StandardPaths.GenericConfigLocation) + "/omadays/settings.ini"
    category: "omadays"
    property string favorites: ""
    Component.onCompleted: {
      var f = {}
      String(favorites).split(",").forEach(function(id) { if (Games.indexOf(id) >= 0) f[id] = true })
      root.favorites = f
    }
  }

  function currentView() {
    var item = views.itemAt(root.current)
    return item ? item.view : null
  }

  // Messages from a page arrive as console lines starting with this marker.
  // The page is untrusted, so only these few shapes are acted on.
  function onPageMessage(index, text) {
    var msg
    try { msg = JSON.parse(text) } catch (e) { return }
    if (!msg || typeof msg !== "object") return
    if (index !== root.current && msg.type !== "done" && msg.type !== "hints") return
    if (msg.type === "favorite") {
      tabKeys.favoriteFromPage()
    } else if (msg.type === "tab") {
      if (msg.delta === 1 || msg.delta === -1) tabKeys.fromPage(msg.delta)
      else if (typeof msg.index === "number" && msg.index >= 0 && msg.index < Games.list.length) root.open(Math.floor(msg.index))
    } else if (msg.type === "done") {
      var d = Object.assign({}, root.done)
      d[index] = msg.value === "lost" ? "lost" : msg.value === true
      root.done = d
    } else if (msg.type === "hints") {
      var h = Object.assign({}, root.hints)
      h[index] = String(msg.text || "").slice(0, 160)
      root.hints = h
    } else if (msg.type === "reload") {
      var view = views.itemAt(index).view
      if (view) view.reload()
    }
  }

  TabKeys {
    id: tabKeys
    onStep: function(delta) { root.step(delta) }
    onFavorite: root.toggleFavorite()
  }
  Shortcut { sequence: "Ctrl+R"; context: Qt.ApplicationShortcut; onActivated: { var v = root.currentView(); if (v) v.reload() } }
  Shortcut { sequence: "Alt+Home"; context: Qt.ApplicationShortcut; onActivated: { var v = root.currentView(); if (v) v.url = root.game.url } }
  Shortcut { sequence: "Alt+Left"; context: Qt.ApplicationShortcut; onActivated: { var v = root.currentView(); if (v && v.canGoBack) v.goBack() } }
  Shortcut {
    sequence: "Ctrl+Shift+C"
    context: Qt.ApplicationShortcut
    onActivated: { var v = root.currentView(); if (v) v.runJavaScript("window.__omadays && window.__omadays.share()") }
  }
  Repeater {
    model: Math.min(10, Games.list.length)
    delegate: Item {
      required property int index
      Shortcut {
        sequence: "Alt+" + ((index + 1) % 10)
        context: Qt.ApplicationShortcut
        onActivated: root.open(root.order[index])
      }
    }
  }
  Shortcut { sequence: "Alt+-"; context: Qt.ApplicationShortcut; enabled: Games.list.length > 10; onActivated: root.open(root.order[10]) }

  // --- engine ----------------------------------------------------------------

  // One profile for every game, stored on disk, so logins, streaks and
  // today's progress survive closing the popup.
  WebEngineProfilePrototype {
    id: profilePrototype
    storageName: "omadays"
    persistentCookiesPolicy: WebEngineProfile.ForcePersistentCookies
    httpCacheType: WebEngineProfile.DiskHttpCache
  }

  // Probes (tests) never touch the real profile: nothing they do is saved.
  WebEngineProfilePrototype {
    id: probePrototype
    storageName: ""
  }

  property var gameProfile: null

  // --- layout ----------------------------------------------------------------

  Rectangle {
    id: sidebar
    anchors { left: parent.left; top: parent.top; bottom: footer.top }
    width: 210
    color: root.pal.dark_background

    Text {
      id: brand
      anchors { left: parent.left; leftMargin: 16; top: parent.top; topMargin: 14 }
      textFormat: Text.PlainText
      text: "omadays"
      color: root.pal.accent
      font.family: root.fontFamily
      font.pixelSize: 14
      font.bold: true
    }

    ListView {
      id: tabs
      anchors { left: parent.left; right: parent.right; top: brand.bottom; topMargin: 12; bottom: parent.bottom; bottomMargin: 8 }
      clip: true
      boundsBehavior: Flickable.StopAtBounds
      currentIndex: root.order.indexOf(root.current)
      highlightFollowsCurrentItem: false
      model: root.order.length
      onCurrentIndexChanged: positionViewAtIndex(currentIndex, ListView.Contain)

      delegate: Item {
        id: tab
        required property int index
        readonly property int gameIndex: root.order[index]
        readonly property var g: Games.list[gameIndex]
        readonly property bool selected: gameIndex === root.current
        readonly property bool starred: root.favorites[g.id] === true
        readonly property var result: root.done[gameIndex]
        width: tabs.width
        height: 32 + (gap.visible ? 9 : 0)

        // A rule between the starred games and the rest.
        Rectangle {
          id: gap
          visible: tab.index === root.favoriteCount && root.favoriteCount > 0
          anchors { left: parent.left; leftMargin: 16; right: parent.right; rightMargin: 16; top: parent.top; topMargin: 4 }
          height: 1
          color: root.line
        }

        Rectangle {
          anchors { left: parent.left; leftMargin: 8; right: parent.right; rightMargin: 8; bottom: parent.bottom; top: parent.top; topMargin: gap.visible ? 9 : 0 }
          color: tab.selected ? Theme.alpha(root.pal.foreground, 0.14) : (hover.hovered ? Theme.alpha(root.pal.foreground, 0.06) : "transparent")
          border.width: tab.selected ? 1 : 0
          border.color: Theme.alpha(root.pal.foreground, 0.3)

          Text {
            id: star
            anchors { left: parent.left; leftMargin: 8; verticalCenter: parent.verticalCenter }
            width: 12
            textFormat: Text.PlainText
            text: tab.starred ? "★" : ""
            color: root.pal.yellow
            font.family: root.fontFamily
            font.pixelSize: 12
          }
          Text {
            id: group
            anchors { left: star.right; leftMargin: 6; verticalCenter: parent.verticalCenter }
            width: 28
            textFormat: Text.PlainText
            text: tab.g.group
            color: root.pal.accent
            font.family: root.fontFamily
            font.pixelSize: 10
            font.bold: true
          }
          Text {
            anchors { left: group.right; right: mark.left; rightMargin: 6; verticalCenter: parent.verticalCenter }
            textFormat: Text.PlainText
            elide: Text.ElideRight
            text: tab.g.name
            color: tab.selected ? root.fg : root.dim
            font.family: root.fontFamily
            font.pixelSize: 13
          }
          Text {
            // ✓ for a finished puzzle, ✗ for a failed one.
            id: mark
            anchors { right: parent.right; rightMargin: 10; verticalCenter: parent.verticalCenter }
            textFormat: Text.PlainText
            text: tab.result === "lost" ? "✗" : (tab.result === true ? "✓" : "")
            color: tab.result === "lost" ? root.pal.red : root.pal.green
            font.family: root.fontFamily
            font.pixelSize: 13
          }
        }

        HoverHandler { id: hover }
        TapHandler { onTapped: root.open(tab.gameIndex) }
      }
    }

    Rectangle {
      anchors { right: parent.right; top: parent.top; bottom: parent.bottom }
      width: 1
      color: root.line
    }
  }

  Item {
    id: stage
    anchors { left: sidebar.right; right: parent.right; top: parent.top; bottom: footer.top }

    Repeater {
      id: views
      model: Games.list.length

      delegate: Item {
        id: slot
        required property int index
        readonly property var g: Games.list[index]
        readonly property var view: loader.item
        anchors.fill: parent
        visible: index === root.current

        // Out of sight, a tab is frozen at once (no scripts, timers or
        // network), and discarded after root.discardAfter. Shown again, it
        // wakes up, or reloads if it was discarded.
        onVisibleChanged: {
          var v = loader.item
          if (!v) return
          if (visible) {
            rest.stop()
            v.lifecycleState = WebEngineView.LifecycleState.Active
          } else {
            v.lifecycleState = WebEngineView.LifecycleState.Frozen
            if (root.discardAfter > 0) rest.restart()
          }
        }

        Timer {
          id: rest
          interval: Math.max(1000, root.discardAfter)
          onTriggered: {
            if (!slot.visible && loader.item) loader.item.lifecycleState = WebEngineView.LifecycleState.Discarded
          }
        }

        Loader {
          id: loader
          anchors.fill: parent
          active: root.gameProfile !== null && root.opened[slot.index] === true
          sourceComponent: WebEngineView {
            id: web
            profile: root.gameProfile
            backgroundColor: root.pal.background
            settings.javascriptCanAccessClipboard: true
            settings.javascriptCanPaste: false
            settings.javascriptCanOpenWindows: true
            settings.localStorageEnabled: true
            settings.focusOnNavigationEnabled: true
            settings.playbackRequiresUserGesture: true
            settings.pdfViewerEnabled: false
            settings.pluginsEnabled: false
            settings.showScrollBars: true

            Component.onCompleted: {
              var s = WebEngine.script()
              s.name = "omadays-" + slot.g.id
              s.sourceCode = root.scriptFor(slot.g)
              s.injectionPoint = WebEngineScript.DocumentCreation
              s.worldId = WebEngineScript.MainWorld
              s.runsOnSubFrames = false
              userScripts.insert(s)
              url = slot.g.url
            }

            onJavaScriptConsoleMessage: function(level, message, lineNumber, sourceID) {
              var text = String(message)
              if (text.indexOf("__omadays__ ") === 0) root.onPageMessage(slot.index, text.slice(12))
            }

            // A link to another site opens in the default browser; the
            // game's own pages (and sign-in on them) stay in the tab.
            onNavigationRequested: function(request) {
              if (!request.isMainFrame) return
              if (request.navigationType === WebEngineNavigationRequest.LinkClickedNavigation
                  && !Games.allows(slot.g, request.url)) {
                request.reject()
                root.openExternal(request.url)
              }
            }

            // Only a click may send a popup to the browser; a script calling
            // window.open on its own is dropped.
            onNewWindowRequested: function(request) {
              if (Games.allows(slot.g, request.requestedUrl)) web.url = request.requestedUrl
              else if (request.userInitiated) root.openExternal(request.requestedUrl)
            }

            onPermissionRequested: function(permission) { permission.deny() }
            onContextMenuRequested: function(request) { request.accepted = true }
            onLoadingChanged: function(info) {
              if (root.probeDir) console.warn("omadays load", slot.g.id, info.status, info.errorString)
              if (root.probeDir && !root.tourStep && slot.index === root.current && info.status === WebEngineView.LoadSucceededStatus) probe.restart()
            }
          }
        }

        Rectangle {
          anchors { left: parent.left; top: parent.top }
          height: 2
          visible: loader.item && loader.item.loading
          width: loader.item ? parent.width * loader.item.loadProgress / 100 : 0
          color: root.pal.accent
        }
      }
    }
  }

  Rectangle {
    id: footer
    anchors { left: parent.left; right: parent.right; bottom: parent.bottom }
    height: 30
    color: root.pal.dark_background

    Rectangle {
      anchors { left: parent.left; right: parent.right; top: parent.top }
      height: 1
      color: root.line
    }

    Text {
      anchors { left: parent.left; leftMargin: 16; right: keys.left; rightMargin: 16; verticalCenter: parent.verticalCenter }
      textFormat: Text.PlainText
      elide: Text.ElideRight
      text: root.hints[root.current] || ""
      color: root.dim
      font.family: root.fontFamily
      font.pixelSize: 12
    }

    Text {
      id: keys
      anchors { right: parent.right; rightMargin: 16; verticalCenter: parent.verticalCenter }
      textFormat: Text.PlainText
      text: root.t("host.keys")
      color: root.dim
      font.family: root.fontFamily
      font.pixelSize: 12
    }
  }

  // --- probe (tests) ---------------------------------------------------------

  // With --probe=<dir>, the popup loads --game, waits for it to settle, then
  // saves <id>.png, <id>.html (the live DOM) and <id>.json (what the adapter
  // reports) to that directory, runs <dir>/<id>.steps.js if present, saves
  // <id>-after.png, and quits.
  Timer {
    id: probe
    interval: Number(root.args["probe-wait"] || 6000)
    onTriggered: root.runProbe()
  }

  function runProbe() {
    var view = root.currentView()
    var id = root.game.id
    var out = root.probeDir + "/" + id
    view.runJavaScript("(function(){var o=window.__omadays;return JSON.stringify({adapter:!!o,ready:o?o.adapterReady:false,errors:o?o.errors:[],hints:o?o.hintText:'',done:o?o.isDone:false,title:document.title,url:location.href})})()", function(state) {
      root.writeFile(out + ".json", String(state))
      view.runJavaScript("document.documentElement.outerHTML", function(html) {
        root.writeFile(out + ".html", String(html))
        root.contentItem.grabToImage(function(result) {
          result.saveToFile(out + ".png")
          root.readFile(out + ".steps.js", function(steps) {
            if (!steps) { Qt.quit(); return }
            view.runJavaScript(steps, function(r) {
              root.writeFile(out + "-steps.txt", String(r))
              after.start()
            })
          })
        })
      })
    })
  }

  Timer {
    id: after
    interval: Number(root.args["probe-after"] || 2500)
    onTriggered: {
      var view = root.currentView()
      var out = root.probeDir + "/" + root.game.id
      view.runJavaScript("(function(){var o=window.__omadays;return JSON.stringify({errors:o?o.errors:[],hints:o?o.hintText:'',done:o?o.isDone:false})})()", function(state) {
        root.writeFile(out + "-after.json", String(state))
        root.contentItem.grabToImage(function(result) { result.saveToFile(out + "-after.png"); Qt.quit() })
      })
    }
  }

  // With --probe=<dir> --probe-tour=<ms>, every tab is opened in turn, as a
  // player would, and shown for <ms>. Each page's load stats go to
  // <dir>/tour.json; then the popup idles on the last tab for --probe-idle
  // ms (so a memory sampler can watch idle tabs) and quits.
  readonly property int tourStep: Number(args["probe-tour"] || 0)
  property int tourIndex: -1
  property var tourStats: ({})

  readonly property string statsJs: "(function(){" +
    "var n=performance.getEntriesByType('navigation')[0]||{};" +
    "var r=performance.getEntriesByType('resource');var hosts={};var bytes=n.transferSize||0;" +
    "r.forEach(function(e){try{var h=new URL(e.name).hostname;hosts[h]=(hosts[h]||0)+1}catch(x){}bytes+=e.transferSize||0});" +
    "return JSON.stringify({load:Math.round(n.loadEventEnd||0),dcl:Math.round(n.domContentLoadedEventEnd||0)," +
    "requests:r.length+1,bytes:bytes,hosts:hosts})})()"

  Timer {
    id: tour
    interval: root.tourStep
    onTriggered: root.tourNext()
  }

  Timer {
    id: tourIdle
    interval: Number(root.args["probe-idle"] || 0)
    onTriggered: Qt.quit()
  }

  function tourNext() {
    var view = root.currentView()
    var finish = function() {
      if (root.tourIndex + 1 < Games.list.length) {
        root.tourIndex++
        root.open(root.tourIndex)
        tour.restart()
      } else {
        root.writeFile(root.probeDir + "/tour.json", JSON.stringify(root.tourStats, null, 1))
        root.writeFile(root.probeDir + "/tour.idle", String(Date.now()))
        tourIdle.start()
      }
    }
    if (root.tourIndex < 0 || !view) { finish(); return }
    var id = root.game.id
    view.runJavaScript(root.statsJs, function(json) {
      var stats = Object.assign({}, root.tourStats)
      try { stats[id] = JSON.parse(json) } catch (e) { stats[id] = { error: String(json) } }
      root.tourStats = stats
      finish()
    })
  }

  Component.onCompleted: {
    Qt.application.name = "omadays"
    Qt.application.organization = "cd-4"
    root.gameProfile = root.probeDir ? probePrototype.instance() : profilePrototype.instance()
    root.gameProfile.httpUserAgent = String(root.gameProfile.httpUserAgent).replace(/ ?QtWebEngine\/[^ ]+/, "")
    var start = Games.indexOf(root.args["game"] || "")
    root.current = start >= 0 ? start : 0
    loadStrings()
    loadTheme()
    loadAdapters()
    root.visible = true
    if (root.probeDir && root.tourStep > 0) tour.restart()
  }
}
