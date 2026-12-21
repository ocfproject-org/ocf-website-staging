"""Protect disclosure and checked download URLs in the source-derived install page."""
import importlib.util
from pathlib import Path
import unittest
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("preview", ROOT / "tools" / "preview-pt-br-routes.py")
preview = importlib.util.module_from_spec(spec)
spec.loader.exec_module(preview)


class NativeAppsLocaleTest(unittest.TestCase):
    def setUp(self):
        path = ROOT / "native-apps" / "index.html"
        self.raw = path.read_bytes()
        self.baseline = preview.document(self.raw)
        self.labels = ROOT / "tools" / "locales" / "pt-BR-native-apps.tsv"

    def test_same_actions_and_localized_instructions(self):
        doc = preview.document(self.raw)
        preview.project_chrome(doc, preview.dictionary(ROOT / "tools" / "locales" / "pt-BR-site-chrome.tsv"), preview.LOCALE)
        preview.translate_native_apps(doc, self.labels)
        translated = preview.shell(doc, "native-apps/", {"", "native-apps/"}, rebasing="english")
        self.assertEqual(translated.get("lang"), "pt-BR")
        self.assertEqual(translated.xpath("//main//h1")[0].text_content(), "Instale os aplicativos do OCF")
        external = lambda elem: [u for u in elem.xpath("//main//a/@href") if urlsplit(u).netloc]
        self.assertGreaterEqual(len(external(self.baseline)), 10)
        self.assertEqual(external(translated), external(self.baseline))
        self.assertEqual(translated.xpath("//main//@id"), self.baseline.xpath("//main//@id"))
        self.assertEqual(translated.xpath("//main//code/text()"), self.baseline.xpath("//main//code/text()"))
        text = translated.xpath("//main")[0].text_content()
        for phrase in ("Não desinstale", "sete dias", "aparelho Apple físico", "soma de verificação SHA-256"):
            self.assertIn(phrase, text)
        self.assertNotIn("Download the signed Android APK", text)

    def test_unknown_english_segment_rejects_projection(self):
        self.baseline.xpath("//main//h1")[0].text = "Changed source"
        with self.assertRaisesRegex(ValueError, "text drift"):
            preview.translate_native_apps(self.baseline, self.labels)


if __name__ == "__main__":
    unittest.main()
