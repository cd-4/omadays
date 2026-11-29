#!/bin/bash
# Load one game offscreen in the real popup and save what it looks like.
#   tests/probe.sh <game-id> <out-dir> [wait-ms] [after-ms]
# Writes <id>.png, <id>.html, <id>.json, and if <out-dir>/<id>.steps.js exists,
# runs it in the page and writes <id>-after.png and <id>-after.json.
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
game=$1; out=$(mkdir -p "$2" && cd "$2" && pwd); wait=${3:-7000}; after=${4:-2500}
theme="${XDG_STATE_HOME:-$HOME/.local/state}/omarchy/current/theme"
rm -f "$out/$game".{png,html,json,log} "$out/$game"-after.{png,json} "$out/$game-steps.txt"
QT_QPA_PLATFORM=offscreen QSG_RHI_BACKEND=opengl QML_XHR_ALLOW_FILE_READ=1 QML_XHR_ALLOW_FILE_WRITE=1 \
  QT_FORCE_STDERR_LOGGING=1 QTWEBENGINE_CHROMIUM_FLAGS="--blink-settings=preferredColorScheme=0" \
  timeout 90 qml6 "$here/host/Main.qml" -- --plugin-dir="$here" --theme-dir="$theme" \
  --font="JetBrainsMono Nerd Font" --game="$game" --probe="$out" --probe-wait="$wait" --probe-after="$after" \
  2>"$out/$game.log" || echo "exit $? (see $out/$game.log)"
ls "$out" | grep "^$game" | tr '\n' ' '; echo
