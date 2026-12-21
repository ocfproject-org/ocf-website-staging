from hashlib import sha256
from pathlib import Path
import unittest

from lxml import html

from site_chrome import audit, dictionary, project_chrome

ROOT = Path(__file__).resolve().parent.parent
LOCALE = "pt-BR"
LABELS = dictionary(ROOT / "tools" / "locales" / "pt-BR-site-chrome.tsv")


class SharedChromeTests(unittest.TestCase):
    def test_fixture_preserves_bindings_and_original_body(self):
        source = """
        <html lang="en-US"><body>
        <header class="site-header"><nav aria-label="Main navigation">
          <a href="/start/#intro"> Start Here </a></nav>
          <nav id="ocf-staging-language"><span>Existing selector</span></nav>
        </header>
        <main id="main"><h1>Preferences</h1><audio src="official-en.flac"></audio></main>
        <dialog id="preferences"><h2>Preferences</h2>
          <button data-preferences-close autofocus>Close preferences</button>
          <label for="format-filter">Audio format</label>
          <select id="format-filter"><option value="mp3">MP3</option></select>
        </dialog>
        <footer id="site-footer"><a href="/source">Canonical OCF source at 22e65458a575</a></footer>
        </body></html>"""
        doc = html.document_fromstring(source)
        original_main = html.tostring(doc.xpath("//main")[0])
        project_chrome(doc, LABELS, LOCALE)
        self.assertEqual(" Comece aqui ", doc.xpath("//header/nav/a")[0].text)
        self.assertEqual("/start/#intro", doc.xpath("//header/nav/a")[0].get("href"))
        self.assertEqual("Navegação principal", doc.xpath("//header/nav")[0].get("aria-label"))
        self.assertEqual("Existing selector", doc.xpath("//*[@id='ocf-staging-language']/span")[0].text)
        self.assertEqual("Preferências", doc.xpath("//dialog/h2")[0].text)
        self.assertEqual("Fechar preferências", doc.xpath("//*[@data-preferences-close]")[0].text)
        self.assertEqual("format-filter", doc.xpath("//dialog/label")[0].get("for"))
        self.assertEqual("mp3", doc.xpath("//dialog//option")[0].get("value"))
        self.assertEqual("Fonte canônica do OCF na revisão 22e65458a575", doc.xpath("//footer/a")[0].text)
        self.assertEqual(original_main, html.tostring(doc.xpath("//main")[0]))
        self.assertEqual("en-US", doc.get("lang"))

    def test_unknown_shell_label_is_not_accepted(self):
        doc = html.document_fromstring(
            '<header class="site-header"><button>New English control</button></header>'
        )
        with self.assertRaisesRegex(ValueError, "New English control"):
            project_chrome(doc, LABELS, LOCALE)

    def test_actual_stage_in_memory_leaves_live_locale_inputs_untouched(self):
        english, spanish, registry = ROOT / "index.html", ROOT / "es/index.html", ROOT / "tools/site-locales.json"
        def digests():
            return [sha256(f.read_bytes()).digest() for f in (english, spanish, registry)]
        before = digests()
        result = audit(ROOT, LOCALE, LABELS)
        self.assertGreaterEqual(result["pages"], 90)
        self.assertIn("functions/OCF-BOD-003/index.html", result["routes"])
        self.assertIn("learn/glossary/index.html", result["routes"])
        self.assertEqual(before, digests())


if __name__ == "__main__":
    unittest.main()
