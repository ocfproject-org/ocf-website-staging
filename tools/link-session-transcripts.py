"""Expose published localized script sections in both guide navigations."""
import argparse
import json
from pathlib import Path
from lxml import etree, html


def link_transcript(doc, copy):
    ready = doc.xpath("//*[@id='guion-es'][.//details[contains(@class,'localized-session-transcript')]]")
    if not ready:
        return False
    box, = ready
    heading, = box.xpath("./h2")
    navs = doc.xpath("//details[contains(@class,'mobile-toc')]//ul | //aside//ul[li/a[@href='#listening']]")
    assert len(navs) == 2
    for nav in navs:
        if not nav.xpath("./li/a[@href='#guion-es']"):
            listening, = nav.xpath("./li[a[@href='#listening']]")
            entry = etree.Element("li", {"class": listening.get("class")})
            etree.SubElement(entry, "a", href="#guion-es").text = heading.text_content()
            listening.addprevious(entry)
    if not box.xpath("./p[@class='personal-function-howto']"):
        intro, = box.xpath("./h2/following-sibling::p[1]")
        note = etree.Element("p", {"class": "personal-function-howto"})
        etree.SubElement(note, "a", href=copy["recording_guide_url"]).text = copy["recording_guide"]
        intro.addnext(note)
    return True


def main(root, locale):
    config = json.loads((root / "tools/site-locales.json").read_text())
    assert locale != config["default"]
    copy = json.loads((root / f"tools/locales/{locale}-transcript-ui.json").read_text())
    count = 0
    for path in sorted((root / config["locales"][locale]["path"] / "functions").glob("OCF-*/index.html")):
        doc = html.document_fromstring(path.read_bytes(), parser=html.HTMLParser(encoding="utf-8"))
        if link_transcript(doc, copy):
            path.write_bytes(html.tostring(doc, encoding="utf-8", doctype="<!doctype html>") + b"\n")
            count += 1
    print(f"{locale}: linked {count} available transcripts from both navigation layouts")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("root", type=Path)
    parser.add_argument("locale")
    args = parser.parse_args()
    main(args.root, args.locale)
