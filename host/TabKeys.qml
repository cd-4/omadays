import QtQuick

// Tab and Shift+Tab move between games, and * stars the current one,
// whatever has focus.
//
// A key press can reach the popup two ways. The shortcuts below see it when
// the popup has it first (Shift+Tab usually arrives here as Backtab). A
// focused web page sees it first for plain Tab; the page script
// (adapters/common.js) then forwards it, and the host calls fromPage(). One
// press can come through both, so a second step in the same direction within
// `window` ms is dropped (for *, a second star would undo the first).
Item {
  id: root

  signal step(int delta)
  signal favorite()

  property int window: 100
  property var last: ({ delta: 0, at: 0 })

  function request(delta) {
    var now = Date.now()
    if (last.delta === delta && now - last.at < window) return
    last = { delta: delta, at: now }
    if (delta === 0) root.favorite()
    else root.step(delta)
  }

  // `delta` 0 stands for *.
  function favoriteFromPage() { request(0) }

  function fromPage(delta) {
    if (delta === 1 || delta === -1) request(delta)
  }

  Shortcut {
    sequences: ["Tab", "Ctrl+Tab"]
    context: Qt.ApplicationShortcut
    onActivated: root.request(1)
    onActivatedAmbiguously: root.request(1)
  }

  Shortcut {
    sequences: ["Shift+Tab", "Ctrl+Shift+Tab", "Backtab", "Ctrl+Backtab"]
    context: Qt.ApplicationShortcut
    onActivated: root.request(-1)
    onActivatedAmbiguously: root.request(-1)
  }

  Shortcut {
    sequences: ["*", "Shift+*"]
    context: Qt.ApplicationShortcut
    onActivated: root.request(0)
    onActivatedAmbiguously: root.request(0)
  }
}
