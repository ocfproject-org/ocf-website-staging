"""Check every generated guide against its independent English recording metadata."""
from collections import Counter
from pathlib import Path
import re

from lxml import html
from guide_recording_ui import CARD

ROOT = Path(".")
totals = Counter()


def parse(path):
    return html.document_fromstring(path.read_bytes(), parser=html.HTMLParser(encoding="utf-8"))


def metadata(card):
    keys = ("id", "src", "href", "download", "srclang", "data-copy",
            "data-format-sources", "data-session-title", "data-session-locale",
            "data-session-edition", "data-learned-recording")
    return [(node.tag, key, node.get(key).rsplit("/", 1)[-1] if key in {"src", "href"}
             else node.get(key)) for node in card.iter() for key in keys if node.get(key) is not None]


for guide in sorted((ROOT / "es/functions").glob("OCF-*/index.html")):
    stage = parse(guide)
    cards = stage.xpath(CARD)
    english = parse(ROOT / guide.relative_to("es")).xpath(CARD)
    assert len(english) == len(cards), guide
    totals["guides"] += 1
    for card, reference in zip(cards, english):
        assert metadata(card) == metadata(reference), guide
        assert card.get("lang") is None and card.xpath("ancestor::html[@lang='es']"), guide
        audio, = card.xpath("./audio[@data-session-locale='en-US']")
        assert audio.xpath(".//track[@srclang='en-US'][@label='Subtítulos sincronizados']"), guide
        assert card.xpath(".//h3[@lang='en-US']"), guide
        assert card.xpath(".//pre[@data-transcript-language='en-US'][not(@lang)]"), guide
        for node in card.xpath(".//*[@aria-label or @alt or @label]"):
            for key in ("aria-label", "alt", "label"):
                value = node.get(key, "")
                assert not re.match(
                    r"Artwork for|Copy suggested filename|Report an issue|Download transcript|"
                    r"Download timed subtitles|Original release asset|Timed transcript", value
                ), (guide, value)
        copy = card.xpath(".//button[contains(@class,'copy-filename')][starts-with(@aria-label,'Copiar el nombre sugerido para ')]")
        reports = card.xpath(".//a[contains(@class,'recording-issue-link')][starts-with(@aria-label,'Comunicar un problema con ')]")
        links = card.xpath(".//a[starts-with(@aria-label,'Descargar el texto de la transcripción de ') or starts-with(@aria-label,'Descargar los subtítulos sincronizados de ') or starts-with(@aria-label,'Archivo original ')]")
        assert len(copy) == 2 and len(reports) == 1 and len(links) == 4, guide
        for node in copy + reports + links + [audio]:
            assert node.xpath("ancestor::*[@lang][1]")[0].get("lang") == "es", guide
        totals.update(cards=1, copy=len(copy), reports=len(reports), links=len(links))
assert totals == dict(guides=59, cards=175, copy=350, reports=175, links=700), totals
print(dict(totals))
