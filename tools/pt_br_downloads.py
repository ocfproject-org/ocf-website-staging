"""Localize Downloads search and presentation without changing recording identity."""
from collections import Counter
from hashlib import sha256
import json

from lxml import etree

from pt_br_browse import element_copy, labels
from pt_br_reference import one

ROUTE = "downloads/"
CARDS = Counter({"0.3.0": 60, "0.2.0": 59, "0.1.0": 59})
EDITIONS_SHA = "0cef35539f1c848d945f3902916a8b81cc5985bdc23ca54df9896f13a912b004"
SEARCH_OLD = 'of ${matches.length} sessions · ${format.toUpperCase()} · Edition ${edition}${matches.length ? (ranked.fuzzy ? \' — No direct matches; showing close title or cue matches.\' : \'\') : \' — No matching downloads.\'}'
SEARCH_NEW = 'de ${matches.length} ${matches.length === 1 ? "sessão" : "sessões"} · ${format.toUpperCase()} · Edição ${edition}${matches.length ? (ranked.fuzzy ? \' — Nenhuma correspondência exata; mostrando títulos ou comandos semelhantes.\' : \'\') : \' — Nenhum download encontrado.\'}'


def replace_exact(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Shared Downloads runtime changed: {old}")
    return text.replace(old, new)


def fingerprint(card):
    return (card.get("data-edition"), card.get("data-function-id"), card.get("data-format-session"),
            tuple(card.xpath(".//a[starts-with(@href,'https://')]/@href")),
            tuple(card.xpath(".//code/text()")), tuple(card.xpath(".//dd/text()")))


def render(doc, index):
    main = one(doc, "//main")
    copy = labels("downloads")
    by_id = {row["function_id"]: row for row in index["functions"]}
    cards = main.xpath(".//*[@data-download-card]")
    if Counter(card.get("data-edition") for card in cards) != CARDS:
        raise ValueError("Downloads edition inventory changed; reconcile the staging input")
    before = [fingerprint(card) for card in cards]
    element_copy(main, copy)
    for card in cards:
        fid = card.get("data-function-id")
        source_title = card.get("data-download-title")
        source_cues = json.loads(card.get("data-download-cues", "[]"))
        if fid == "preparation-learning":
            title, cues, description, category = copy["Preparation Learning"], [], "", ""
        else:
            row = by_id[fid]
            title, cues, description, category = (row[key] for key in
                ("title", "cues", "description", "primary_category_label"))
        one(card, "./header/h2/a").text = title
        card.set("data-download-title", title)
        card.set("data-download-cues", json.dumps([*cues, *source_cues], ensure_ascii=False))
        card.set("data-download-search", " ".join([title, fid, description, category, *cues, card.get("data-download-search")]))
        for node in card.xpath(".//*[@class='download-cues']"):
            node.text = "Comandos em português: " + " · ".join(cues)
        panel = one(card, ".//*[@class='download-card-actions']")
        panel.set("aria-label", "Arquivos de áudio em inglês para " + title)
        for link in panel.xpath(".//a[@download]"):
            fmt = link.getparent().get("data-format-content").upper()
            link.set("aria-label", f"Baixar {fmt} de {title} em inglês, edição {card.get('data-edition')}")
        issue = one(card, ".//*[@class='recording-issue-link']")
        issue.set("aria-label", f"Relatar no GitHub um problema na gravação em inglês de {title}, edição {card.get('data-edition')}")
        for spec in panel.xpath(".//*[@class='download-file-specification']"):
            spec.text = spec.text.replace(" channels", " canais")
        if not source_title:
            raise ValueError("Download card is missing its exact recording title")
    if [fingerprint(card) for card in cards] != before:
        raise ValueError("Published download identity changed")
    note = etree.Element("p")
    note.text = ("As gravações oficiais disponíveis nesta página estão em inglês. "
                 "Os comandos em português servem como referência para os guias traduzidos e não são os comandos falados no áudio.")
    one(main, ".//*[@data-download-intro]").addnext(note)
    title = one(doc, "//title")
    title.text = copy[title.text]
    for node in doc.xpath("//meta[@property='og:title']"):
        node.set("content", title.text)
    for node in doc.xpath("//meta[@name='description' or @property='og:description']"):
        node.set("content", copy[node.get("content")])
    return {"cards": dict(CARDS), "flac_mp3_links": sum(len(card.xpath(".//a[@download]")) for card in cards)}


def runtime(english, assets):
    docs = assets / "docs.js"
    docs.write_text(replace_exact(docs.read_text(encoding="utf-8"), SEARCH_OLD, SEARCH_NEW), encoding="utf-8")
    raw = (english / "assets/js/editions.js").read_bytes()
    if sha256(raw).hexdigest() != EDITIONS_SHA:
        raise ValueError("Reconcile localized edition labels with updated source")
    edition = raw.decode()
    for before, after in [("'Latest' : 'Edition'", "'Mais recente' : 'Edição'"),
                          ('`Latest (${latest})`', '`Mais recente (${latest})`'),
                          ('`Edition ${version}`', '`Edição ${version}`')]:
        edition = replace_exact(edition, before, after)
    (assets / "download-editions.js").write_text(edition, encoding="utf-8")
