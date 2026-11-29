import QtQuick
import Quickshell
import qs.Ui
import qs.Commons as Commons

// The bar icon: a click shows or hides the Omadays popup, the same as
// Super + Ctrl + G. The popup itself is a separate window (see host/).
BarWidget {
  id: root
  moduleName: "cd-4.omadays"

  readonly property string launcher: Qt.resolvedUrl("bin/omadays").toString().replace(/^file:\/\//, "")

  implicitWidth: button.implicitWidth
  implicitHeight: button.implicitHeight

  Commons.Translations { id: strings; directory: Qt.resolvedUrl("i18n") }

  BarIconButton {
    id: button
    anchors.fill: parent
    bar: root.bar
    // nf-md-puzzle
    text: "󰐱"
    tooltipText: strings.t("bar.tooltip")
    onPressed: function(buttonCode) {
      Quickshell.execDetached([root.launcher, buttonCode === Qt.RightButton ? "quit" : "toggle"])
    }
  }
}
