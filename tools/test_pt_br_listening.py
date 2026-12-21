"""Check strict copy coverage and unchanged Listening links, hooks and code."""
from pathlib import Path
import unittest
from lxml import html

from pt_br_listening import Listening, ROUTES
from site_chrome import dictionary, project_chrome


ROOT = Path(__file__).resolve().parents[1]


class ListeningTests(unittest.TestCase):
    def test_six_guides_complete_without_mutating_controls_or_vendor_links(self):
        renderer = Listening()
        for route, expected in ROUTES.items():
            with self.subTest(route=route):
                page = html.parse(str(ROOT / route / "index.html"), html.HTMLParser(encoding="utf-8"))
                baseline = page.xpath("//main//@id|//main//@href|//main//code/text()")
                handlers = [(e.tag, tuple((a, v) for a, v in e.attrib.items() if a.startswith("data-")))
                            for e in page.xpath("//main//*") if any(a.startswith("data-") for a in e.attrib)]
                project_chrome(page, dictionary(ROOT / "tools/locales/pt-BR-site-chrome.tsv"), "pt-BR")
                renderer.project(page, route)
                self.assertEqual(page.xpath("//h1")[0].text_content(), expected)
                self.assertEqual(page.xpath("//main//@id|//main//@href|//main//code/text()"), baseline)
                self.assertEqual([(e.tag, tuple((a, v) for a, v in e.attrib.items() if a.startswith("data-")))
                                  for e in page.xpath("//main//*") if any(a.startswith("data-") for a in e.attrib)], handlers)
        self.assertEqual(renderer.receipt(), {"routes": 6, "strings": 267})

    def test_new_english_text_fails_projection(self):
        doc = html.parse(str(ROOT / "listening/index.html"), html.HTMLParser(encoding="utf-8"))
        doc.xpath("//h1")[0].text = "New untranslated text"
        with self.assertRaisesRegex(ValueError, "New untranslated text"):
            Listening().project(doc, "listening/")


if __name__ == "__main__":
    unittest.main()
