import QtQuick
import Quickshell
import Quickshell.Io

// IPC for scripts and keybindings:
//   omarchy-shell omadays toggle | show | hide | quit
// Each forwards to bin/omadays, which owns the popup window.
Item {
  id: root

  property var shell: null
  property var manifest: null

  readonly property string launcher: Qt.resolvedUrl("bin/omadays").toString().replace(/^file:\/\//, "")

  function run(action) {
    Quickshell.execDetached([root.launcher, action])
  }

  IpcHandler {
    target: "omadays"
    function toggle(): void { root.run("toggle") }
    function show(): void { root.run("show") }
    function hide(): void { root.run("hide") }
    function quit(): void { root.run("quit") }
  }
}
