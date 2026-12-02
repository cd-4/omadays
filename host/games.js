.pragma library

// Every tab in the popup, in tab order. `adapter` names the files in
// adapters/ (<adapter>.css and <adapter>.js) that theme the official page and
// add the keyboard controls it lacks. `shared` names an extra adapter layer
// injected before the game's own (nyt.css/nyt.js hold what every NYT game
// needs). `hosts` lists the sites the tab may navigate within; any other link
// opens in the default browser.
var list = [
  { id: "wordle", group: "NYT", shared: "nyt", name: "Wordle", adapter: "wordle",
    url: "https://www.nytimes.com/games/wordle/index.html",
    hosts: ["nytimes.com"] },
  { id: "connections", group: "NYT", shared: "nyt", name: "Connections", adapter: "connections",
    url: "https://www.nytimes.com/games/connections",
    hosts: ["nytimes.com"] },
  { id: "strands", group: "NYT", shared: "nyt", name: "Strands", adapter: "strands",
    url: "https://www.nytimes.com/games/strands",
    hosts: ["nytimes.com"] },
  { id: "mini", group: "NYT", shared: "nyt", name: "Mini", adapter: "mini",
    url: "https://www.nytimes.com/crosswords/game/mini",
    hosts: ["nytimes.com"] },
  { id: "letterboxed", group: "NYT", shared: "nyt", name: "Letter Boxed", adapter: "letterboxed",
    url: "https://www.nytimes.com/puzzles/letter-boxed",
    hosts: ["nytimes.com"] },
  { id: "spellingbee", group: "NYT", shared: "nyt", name: "Spelling Bee", adapter: "spellingbee",
    url: "https://www.nytimes.com/puzzles/spelling-bee",
    hosts: ["nytimes.com"] },
  { id: "untravl", group: "", shared: "", name: "UNTRAVL", adapter: "untravl",
    url: "https://www.motivick.com/puzzles/untravl",
    hosts: ["motivick.com"] },
  { id: "minutecryptic", group: "", shared: "", name: "Minute Cryptic", adapter: "minutecryptic",
    url: "https://www.minutecryptic.com/",
    hosts: ["minutecryptic.com"] },
  { id: "krillion", group: "", shared: "", name: "Krillion", adapter: "krillion",
    url: "https://krillion.io/",
    hosts: ["krillion.io"] },
  { id: "1to100", group: "", shared: "", name: "1 to 100", adapter: "1to100",
    url: "https://www.play1to100.com/",
    hosts: ["play1to100.com"] },
  { id: "dailytens", group: "", shared: "", name: "Daily Tens", adapter: "dailytens",
    url: "https://dailytens.com/",
    hosts: ["dailytens.com"] }
]

function indexOf(id) {
  for (var i = 0; i < list.length; i++) if (list[i].id === id) return i
  return -1
}

// True when `url` is a web address that may go to the default browser. Every
// other scheme (file:, mailto:, steam:, ...) would reach whatever app is
// registered for it, so a game page never gets to open one.
function external(url) {
  return /^https?:\/\/[^\/\s?#]+/i.test(String(url || ""))
}

// True when `url` is on one of the game's own sites (or a subdomain of one).
function allows(game, url) {
  var match = /^https:\/\/([^\/:?#]+)/i.exec(String(url || ""))
  if (!match) return false
  var host = match[1].toLowerCase()
  for (var i = 0; i < game.hosts.length; i++) {
    var h = game.hosts[i]
    if (host === h || host.slice(-(h.length + 1)) === "." + h) return true
  }
  return false
}
