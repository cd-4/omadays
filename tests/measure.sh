#!/bin/bash
# Measure the popup the way it is used: open every game in turn in one
# process, then sit idle. Prints each page's load time, requests, bytes and
# third-party hosts, and the memory (PSS) of the whole process tree: the qml6
# popup plus its QtWebEngineProcess helpers.
#
#   tests/measure.sh <out-dir> [ms-per-tab] [idle-ms] [discard-after-ms]
#
# Runs offscreen with an off-the-record profile (cold cache, no saved logins),
# so runs are comparable and never touch real progress.
set -uo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
out=$(mkdir -p "$1" && cd "$1" && pwd); step=${2:-12000}; idle=${3:-60000}; discard=${4:-}
theme="${XDG_STATE_HOME:-$HOME/.local/state}/omarchy/current/theme"
rm -f "$out"/tour.json "$out"/tour.idle "$out"/memory.tsv

# Flags the launcher would pass (the lean branch adds its own; see bin/omadays).
flags=$("$here/bin/omadays" flags 2>/dev/null || echo "--blink-settings=preferredColorScheme=0")

QT_QPA_PLATFORM=offscreen QSG_RHI_BACKEND=opengl QML_XHR_ALLOW_FILE_READ=1 QML_XHR_ALLOW_FILE_WRITE=1 \
  QTWEBENGINE_CHROMIUM_FLAGS="$flags" \
  qml6 "$here/host/Main.qml" -- --plugin-dir="$here" --theme-dir="$theme" \
  --font="JetBrainsMono Nerd Font" --probe="$out" --probe-tour="$step" --probe-idle="$idle" ${discard:+--discard-after="$discard"} \
  >"$out/measure.log" 2>&1 &
pid=$!

# PSS in MiB of a process and all its descendants.
tree_pss() {
  local pids=$1 all=$1 next
  while [[ -n $pids ]]; do
    next=$(for p in $pids; do cat /proc/$p/task/*/children 2>/dev/null; done | tr '\n' ' ')
    all="$all $next"; pids=$(echo $next)
  done
  for p in $all; do awk '/^Pss:/ {print $2}' /proc/$p/smaps_rollup 2>/dev/null; done | awk '{s+=$1} END {printf "%d", s/1024}'
}

start=$(date +%s%N)
while kill -0 $pid 2>/dev/null; do
  printf "%d\t%s\t%s\n" $(( ($(date +%s%N) - start) / 1000000 )) "$(tree_pss $pid)" "$([[ -f $out/tour.idle ]] && echo idle || echo tour)" >> "$out/memory.tsv"
  sleep 1
done

[[ -f $out/tour.json ]] || { echo "no tour.json; see $out/measure.log"; exit 1; }
jq -r 'to_entries[] | [.key, .value.load, .value.requests, (.value.bytes/1024|floor), ([.value.hosts|keys[]]|length)] | @tsv' "$out/tour.json" |
  awk 'BEGIN {printf "%-14s %8s %9s %9s %6s\n", "game", "load ms", "requests", "KiB", "hosts"}
       {printf "%-14s %8s %9s %9s %6s\n", $1, $2, $3, $4, $5}'
# Idle memory is the median of the idle samples, which leaves out the last
# few taken while the process shuts down.
awk -F'\t' '$3=="tour" && $2>tp {tp=$2} $3=="idle" {v[n++]=$2} END {asort(v); printf "memory: peak while touring %d MiB, idle (median) %d MiB\n", tp, v[int((n+1)/2)]}' "$out/memory.tsv"
