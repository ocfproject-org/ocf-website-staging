"""Localize recording controls independently of the recording's language."""
from pathlib import Path
import re

from lxml import html

BASE = "/ocf-website-staging/"
CARD = "//article[contains(concat(' ',normalize-space(@class),' '),' edition-card ')]"
PLACEHOLDER = (
    "Open the download link below to read this edition-matched transcript. "
    "With JavaScript enabled, it also loads here when expanded."
)
LABELS = (
    (r"Artwork for (.+)", r"Portada de \1"),
    (r"Copy suggested filename for (FLAC|MP3)", r"Copiar el nombre sugerido para \1"),
    (r"Report an issue with (.+), edition (.+) \(opens GitHub\)",
     r"Comunicar un problema con \1, edición \2 (abre GitHub)"),
    (r"Download transcript text for (.+), edition (\S+), (\S+)",
     r"Descargar el texto de la transcripción de \1, edición \2, \3"),
    (r"Download timed subtitles for (.+), edition (\S+), (\S+)",
     r"Descargar los subtítulos sincronizados de \1, edición \2, \3"),
    (r"Original release asset, (TXT|VTT) for (.+), edition (\S+), (\S+)",
     r"Archivo original \1 de \2, edición \3, \4"),
    (r"Timed transcript", "Subtítulos sincronizados"),
)


def localize_guide_recording_controls(doc):
    cards = doc.xpath(CARD)
    for card in cards:
        audio, = card.xpath("./audio[@data-session-locale]")
        locale = audio.get("data-session-locale")
        card.attrib.pop("lang", None)
        for heading in card.xpath("./div[@class='edition-heading']//h3"):
            heading.set("lang", locale)
        for node in card.iter():
            if not isinstance(node.tag, str):
                continue
            for attribute in ("aria-label", "alt", "label"):
                value = node.get(attribute)
                if not value:
                    continue
                for pattern, translated in LABELS:
                    match = re.fullmatch(pattern, value)
                    if match:
                        node.set(attribute, match.expand(translated))
                        break
            if node.get("class") == "download-specification" and node.text:
                node.text = re.sub(r"\b(\d+) channels\b", r"\1 canales", node.text)
            if node.get("data-transcript-src") is not None:
                node.set("data-transcript-language", locale)
                if node.text == PLACEHOLDER:
                    node.text = (
                        "Abre el enlace de descarga para leer la transcripción de esta edición. "
                        "Si JavaScript está habilitado, también se carga aquí al expandirla."
                    )
    for script in doc.xpath("//script[contains(@src,'/es/practice-assets/js/docs-es.js?')]"):
        script.set("src", BASE + "es/practice-assets/js/docs-es.js?v=guide-recordings-3")
    return len(cards)


def apply_existing(root):
    count = 0
    for guide in sorted((root / "es/functions").glob("OCF-*/index.html")):
        doc = html.document_fromstring(guide.read_bytes(), parser=html.HTMLParser(encoding="utf-8"))
        count += localize_guide_recording_controls(doc)
        guide.write_bytes(html.tostring(doc, encoding="utf-8", doctype="<!doctype html>") + b"\n")
    return count


if __name__ == "__main__":
    print(f"{apply_existing(Path('.'))} Spanish guide recording cards")
