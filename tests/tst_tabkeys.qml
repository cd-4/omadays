import QtQuick
import QtTest
import QtWebEngine
import "../host"

// Tab and Shift+Tab with a web page focused, the way the popup is used: each
// press must move exactly one game, forward or back. The page script mirrors
// what adapters/common.js does with Tab.
// Run: QT_QPA_PLATFORM=offscreen QSG_RHI_BACKEND=opengl /usr/lib/qt6/bin/qmltestrunner -input tests/tst_tabkeys.qml
Item {
  id: top
  width: 400
  height: 300

  property int position: 0
  property int stars: 0

  TabKeys {
    id: keys
    onStep: function(delta) { top.position += delta }
    onFavorite: top.stars++
  }

  WebEngineView {
    id: web
    anchors.fill: parent
    url: "data:text/html,<input autofocus><script>" +
      "addEventListener('keydown',function(e){if(e.key==='Tab'){e.preventDefault();" +
      "console.log('__omadays__ '+JSON.stringify({type:'tab',delta:e.shiftKey?-1:1}))}" +
      "if(e.key==='*'){e.preventDefault();console.log('__omadays__ '+JSON.stringify({type:'favorite'}))}},true)</script>"
    onJavaScriptConsoleMessage: function(level, message) {
      if (message.indexOf("__omadays__ ") !== 0) return
      var msg = JSON.parse(message.slice(12))
      if (msg.type === "favorite") keys.favoriteFromPage()
      else keys.fromPage(msg.delta)
    }
  }

  TestCase {
    name: "TabKeys"
    when: windowShown

    function init() {
      tryCompare(web, "loading", false, 15000)
      web.forceActiveFocus()
      wait(300)
      top.position = 0
      top.stars = 0
    }

    function test_tab_moves_forward_once() {
      keyClick(Qt.Key_Tab)
      wait(300)
      compare(top.position, 1)
    }

    function test_shift_tab_moves_back_once() {
      keyClick(Qt.Key_Backtab, Qt.ShiftModifier)
      wait(300)
      compare(top.position, -1)
    }

    function test_presses_in_a_row() {
      keyClick(Qt.Key_Tab); wait(200)
      keyClick(Qt.Key_Tab); wait(200)
      keyClick(Qt.Key_Backtab, Qt.ShiftModifier); wait(200)
      compare(top.position, 1)
    }

    function test_star_toggles_once() {
      keyClick(Qt.Key_Asterisk, Qt.ShiftModifier)
      wait(300)
      compare(top.stars, 1)
      compare(top.position, 0)
    }

    function test_one_press_through_both_paths_counts_once() {
      keys.fromPage(-1)
      keys.request(-1)
      compare(top.position, -1)
    }
  }
}
