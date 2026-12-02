import QtQuick
import QtTest
import "../host/theme.js" as Theme
import "../host/games.js" as Games

// Run: QT_QPA_PLATFORM=offscreen /usr/lib/qt6/bin/qmltestrunner -input tests/tst_host.qml
TestCase {
  name: "OmadaysHost"

  function test_parse_reads_palette() {
    var p = Theme.parse('mode = "light"\naccent = "#FAA968"\nbackground = "#05182e" # comment\n')
    compare(p.mode, "light")
    compare(p.accent, "#faa968")
    compare(p.background, "#05182e")
  }

  function test_parse_rejects_bad_values() {
    var p = Theme.parse('accent = "red; } body { display:none"\nforeground = "#12345"\nmode = "sepia"\nevil = "#000000"\n')
    compare(p.accent, Theme.fallback().accent)
    compare(p.foreground, Theme.fallback().foreground)
    compare(p.mode, "dark")
    verify(p.evil === undefined)
  }

  function test_serialize_plain() {
    var json = Theme.serialize(Theme.parse('accent = "#ffffff"'), 'x"});alert(1);//')
    var data = JSON.parse(json)
    compare(data.font, "monospace")
    compare(data.accent, "#ffffff")
    verify(json.indexOf("alert") === -1)
  }

  function test_allows_only_game_hosts() {
    var nyt = Games.list[Games.indexOf("wordle")]
    verify(Games.allows(nyt, "https://www.nytimes.com/games/wordle/index.html"))
    verify(Games.allows(nyt, "https://myaccount.nytimes.com/auth/login"))
    verify(!Games.allows(nyt, "https://nytimes.com.evil.example/"))
    verify(!Games.allows(nyt, "https://evilnytimes.com/"))
    verify(!Games.allows(nyt, "http://www.nytimes.com/"))
    verify(!Games.allows(nyt, "javascript:alert(1)"))
  }

  function test_external_only_web_addresses() {
    verify(Games.external("https://example.com/page"))
    verify(Games.external("http://example.com"))
    verify(!Games.external("file:///etc/passwd"))
    verify(!Games.external("mailto:someone@example.com"))
    verify(!Games.external("steam://run/1"))
    verify(!Games.external("javascript:alert(1)"))
    verify(!Games.external("https:///nohost"))
    verify(!Games.external(""))
  }

  function test_every_game_has_https_url_on_its_hosts() {
    compare(Games.list.length, 11)
    for (var i = 0; i < Games.list.length; i++)
      verify(Games.allows(Games.list[i], Games.list[i].url), Games.list[i].id)
  }
}
