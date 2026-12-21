"""Translate complete project pages without forking their structural layout."""
import re

from pt_br_browse import element_copy, labels
from pt_br_reference import present

ROUTES = ("how-it-works/", "privacy/")


def build_project_page(doc, route, rows):
    copy = labels("project-pages")
    source = rows["en-US"]
    localized = rows["pt-BR"]
    if route == "how-it-works/":
        for fid in ("OCF-FND-004", "OCF-FND-002", "OCF-PRF-002"):
            old, new = source[fid][0], localized[fid][0]
            copy[present(old["activation"], "spoken_cue")] = present(new["activation"], "spoken_cue")
        copy[present(source["OCF-FND-004"][0], "title")] = present(localized["OCF-FND-004"][0], "title")
    main, = doc.xpath("//main")
    for element in main.xpath(".//text()|.//@aria-label|.//@title|.//@alt"):
        node = element.getparent()
        if node.tag in {"script", "style", "code", "time"}:
            continue
        text = " ".join(str(element).split())
        if text and text not in copy and not re.fullmatch(r"[·,.]", text):
            raise ValueError(f"{route} untranslated string: {text}")
    element_copy(main, copy)
    title, = doc.xpath("//title")
    title.text = copy[title.text]
    for tag in doc.xpath("//meta[@property='og:title']"):
        tag.set("content", title.text)
    for tag in doc.xpath("//meta[@name='description' or @property='og:description']"):
        tag.set("content", copy[tag.get("content")])
