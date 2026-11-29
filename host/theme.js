.pragma library

// The Omarchy palette, read from the current theme's colors.toml. Only flat
// `key = "#rrggbb"` lines are used; anything else in the file is ignored, and
// a missing or malformed key keeps its fallback so the popup always has a
// complete, valid palette to inject into pages.
var keys = [
  "accent", "selection", "muted",
  "background", "dark_background", "darker_background", "lighter_background",
  "foreground", "dark_foreground", "light_foreground", "bright_foreground",
  "red", "yellow", "orange", "green", "cyan", "blue", "magenta"
]

function fallback() {
  return {
    mode: "dark",
    accent: "#7aa2f7", selection: "#2e3c64", muted: "#565f89",
    background: "#1a1b26", dark_background: "#16161e", darker_background: "#101014",
    lighter_background: "#24283b",
    foreground: "#c0caf5", dark_foreground: "#565f89", light_foreground: "#a9b1d6",
    bright_foreground: "#c0caf5",
    red: "#f7768e", yellow: "#e0af68", orange: "#ff9e64", green: "#9ece6a",
    cyan: "#7dcfff", blue: "#7aa2f7", magenta: "#bb9af7"
  }
}

function parse(text) {
  var palette = fallback()
  var lines = String(text || "").split("\n")
  for (var i = 0; i < lines.length && i < 500; i++) {
    var m = /^\s*([a-z_]+)\s*=\s*"([^"]*)"\s*(#.*)?$/.exec(lines[i])
    if (!m) continue
    var key = m[1], value = m[2]
    if (key === "mode" && (value === "dark" || value === "light")) palette.mode = value
    else if (keys.indexOf(key) !== -1 && /^#[0-9a-fA-F]{6}$/.test(value)) palette[key] = value.toLowerCase()
  }
  return palette
}

// The palette as a JSON string that is safe to splice into a script source:
// every value has been validated above, so only the keys and hex strings in
// it can appear.
function serialize(palette, fontFamily) {
  var out = { mode: palette.mode === "light" ? "light" : "dark" }
  for (var i = 0; i < keys.length; i++) out[keys[i]] = palette[keys[i]]
  out.font = /^[A-Za-z0-9 _.\-]{1,80}$/.test(fontFamily) ? fontFamily : "monospace"
  return JSON.stringify(out)
}

function alpha(hex, a) {
  var n = parseInt(String(hex).slice(1), 16)
  return Qt.rgba(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a)
}
