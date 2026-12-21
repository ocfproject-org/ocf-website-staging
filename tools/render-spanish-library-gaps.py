"""Repair Spanish visitor paths while retaining exact original recordings."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit, urlunsplit

from lxml import etree, html
import yaml

MOUNT = "/ocf-website-staging/"
PREP_SHA = "9bb005252ea4d4cfb17bc733727c8f7e16451d9712909f075cec47048daa5431"


def load(path):
    return html.document_fromstring(path.read_bytes(), parser=html.HTMLParser(encoding="utf-8"))


def save(path, doc):
    path.write_bytes(html.tostring(doc, encoding="utf-8", doctype="<!doctype html>") + b"\n")


def one(doc, xp):
    value, = doc.xpath(xp)
    return value


def identity(doc):
    return (
        sorted(doc.xpath("//main//a[starts-with(@href,'https:')]/@href")),
        sorted(doc.xpath("//main//code/text()")),
        sorted(doc.xpath("//main//audio/@data-session-locale")),
        sorted(doc.xpath("//main//audio/@data-format-sources")),
        sorted(doc.xpath("//main//*[@data-transcript-src]/@data-transcript-src")),
    )


def translate_links(site, locale):
    paths = list(locale.rglob("index.html"))
    indexed = {"/" + f.relative_to(locale).as_posix().removesuffix("index.html"): load(f)
               for f in paths}
    valid_ids = {r: set(d.xpath("//*[@id]/@id")) for r, d in indexed.items()}
    changed = Counter()
    for route, page in indexed.items():
        count = 0
        for link in page.xpath("//a[@href and not(ancestor::*[@id='ocf-staging-language'])]"):
            old = urlsplit(link.get("href"))
            if old.scheme or old.netloc or not old.path.startswith(MOUNT) or "download" in link.attrib:
                continue
            term = "/" + old.path.removeprefix(MOUNT)
            if term not in indexed or not (site / term.lstrip("/") / "index.html").is_file():
                continue
            visible = " ".join(link.text_content().split())
            if link.get("lang", "").lower().startswith("en") or re.search(r"\b(?:en inglés|English version|read in English)\b", visible, re.I):
                continue
            if old.fragment and unquote(old.fragment) not in valid_ids[term]:
                continue
            link.set("href", urlunsplit(("", "", MOUNT + "es" + term, old.query, old.fragment)))
            link.set("hreflang", "es")
            changed[term] += 1
            count += 1
        if count:
            save(locale / route.lstrip("/") / "index.html", page)
    return dict(changed)


def replace_once(s, a, b):
    if s.count(a) != 1:
        raise ValueError(f"Unexpected upstream literal: {a}")
    return s.replace(a, b, 1)


def static_copy(doc, pairs):
    for item in doc.xpath("//main//*[not(self::code or self::script or self::pre)]"):
        for field in ("text", "tail"):
            value = getattr(item, field)
            if value and value.strip() in pairs:
                key = value.strip()
                setattr(item, field, value[:len(value)-len(value.lstrip())] + pairs[key] + value[len(value.rstrip()):])


def add_visible_prep_home(locale):
    path = locale / "index.html"
    page = load(path)
    path_panel = one(page, "//main//*[@class='home-paths']")
    p = etree.SubElement(path_panel,"p")
    etree.SubElement(p, "a", {"class":"text-link", "href":MOUNT + "es/preparation-learning/#guion-es",
                              "hreflang":"es"}).text = "Leer el guion del aprendizaje de preparación"
    save(path, page)


def finish_copy(locale):
    path = locale / "preparation-learning/index.html"
    page = load(path)
    static_copy(page, {"/ Preparation Learning":"/ Aprendizaje de preparación",
                       "Browse the 59 function guides":"Explorar las 59 guías de funciones"})
    for el in page.xpath("//main//*[@class='download-specification']"):
        el.text = el.text.replace(" channels", " canales")
    save(path, page)
    path = locale / "downloads/index.html"
    page = load(path)
    static_copy(page, {
        "What changed in edition 0.3.0":"Qué cambió en la edición 0.3.0",
        "What changed in edition 0.2.0":"Qué cambió en la edición 0.2.0",
        "Adds Energy Ball to the audio library alongside the function guide.":"Añade la Esfera de energía a la biblioteca de audio, además de la guía de la función.",
        "Read the published release notes":"Leer las notas publicadas de la edición",
        "Publishes audio edition 0.2.0: all 58 canonical functions plus Preparation Learning, narrated by Mike — Original Voice in en-US.":"Publica la edición de audio 0.2.0: las 58 funciones canónicas y el Aprendizaje de preparación, con la narración en inglés (en-US) de Mike — Original Voice.",
        "Paired source release:":"Versión asociada del código fuente:",
        ", coordination commit c79421aee896c49e7da8e52c9171aa5568274291.":", revisión de coordinación c79421aee896c49e7da8e52c9171aa5568274291.",
    })
    one(page, "//*[@id='download-results']").set("aria-label","Descargas de sesiones individuales")
    for script in page.xpath("//script[contains(@src,'/docs-es.js') or contains(@src,'/editions.js')]"):
        script.set("src", script.get("src").split("?")[0] + "?v=es-library-2")
    save(path, page)


def emit_prep(locale, transcript, event_file):
    data = transcript.read_bytes()
    events = json.loads(event_file.read_bytes())
    if sha256(data).hexdigest() != PREP_SHA or len(events) != 52 or ("\n\n".join(events) + "\n").encode() != data:
        raise ValueError("Expected exact complete pinned Spanish Preparation transcript")
    path = locale / "preparation-learning/index.html"
    page = load(path)
    before = identity(page)
    note = one(page, "//main//*[@class='preparation-note']")
    note.text = "Las grabaciones publicadas y sus subtítulos sincronizados están en inglés. El texto completo de la sesión está disponible en español."
    section = etree.Element("section", {"class":"guide-section", "id":"guion-es", "aria-labelledby":"guion-es-title"})
    listen = one(page, "//main//*[@id='listen']")
    listen.addprevious(section)
    etree.SubElement(section, "h2", id="guion-es-title").text = "Guion del aprendizaje de preparación en español"
    etree.SubElement(section, "p").text = ("Traducción provisional del guion completo de la sesión, sin marcas de tiempo. "
        "Puedes leerlo o usarlo para grabar la preparación con tu propia voz. No es la transcripción de la grabación en inglés.")
    p = etree.SubElement(section, "p")
    fname = "preparation-learning-es.txt"
    etree.SubElement(p, "a", href=MOUNT + "es/transcriptions/" + fname, download=fname).text = "Descargar el guion en español (TXT)"
    details = etree.SubElement(section, "details")
    etree.SubElement(details, "summary").text = "Leer el guion completo"
    body = etree.SubElement(details, "div", {"class":"locale-script-text"})
    for event in events:
        etree.SubElement(body, "p").text = event
    if identity(page) != before:
        raise ValueError("Preparation publication identity changed")
    (locale / "transcriptions" / fname).write_bytes(data)
    save(path, page)


def emit_command(locale, core):
    source, = (core / "locales/es").glob("OCF-FND-001-*.yaml")
    item = yaml.safe_load(source.read_text())
    command, = [row for row in item["secondary_commands"] if row["command_id"] == "OCF-CMD-FND-001-ACCESS-CLOSE"]
    if command["role"] != "access-close" or command["control"]["designation"] != "special" or not command["control"]["documentation"]["visible"]:
        raise ValueError("Canonical Access close role changed")
    path = locale / "functions/OCF-FND-001/index.html"
    page = load(path)
    before = identity(page)
    block = etree.Element("section", {"class":"command-block", "id":command["command_id"],
                                     "data-command-role":command["role"]})
    etree.SubElement(block, "h3").text = command["label"]["text"]
    cue = etree.SubElement(block, "p", {"class":"spoken-cue"})
    etree.SubElement(cue, "strong").text = command["spoken_cue"]["text"]
    etree.SubElement(block, "p").text = command["usage"]["text"]
    one(page, "//main//*[@id='cues']/following-sibling::section[@class='command-block']").addnext(block)
    if identity(page) != before:
        raise ValueError("Guide publication identity changed")
    save(path, page)


def emit_downloads(locale):
    path = locale / "downloads/index.html"
    page = load(path)
    before = identity(page)
    index = {r["function_id"]:r for r in json.loads((locale / "documentation-index.json").read_bytes())["functions"]}
    cards = page.xpath("//*[@data-download-card]")
    if Counter(c.get("data-edition") for c in cards) != {"0.3.0":60, "0.2.0":59, "0.1.0":59}:
        raise ValueError("Edition inventory changed")
    one(page, "//main//*[@class='preparation-note']").text = ("Las grabaciones oficiales están en inglés. Los comandos en español "
       "remiten a las guías traducidas; no son los que se oyen en esas grabaciones.")
    for card in cards:
        fid = card.get("data-function-id")
        if fid == "preparation-learning":
            title = "Aprendizaje de preparación"
        else:
            row = index[fid]
            title = row["title"]
            cues = row["cues"]
            one(card, "./header/p[@class='download-cues']").text = "Comandos en español: " + " · ".join(cues)
            card.set("data-download-cues", json.dumps([*cues, *json.loads(card.get("data-download-cues"))], ensure_ascii=False))
            card.set("data-download-search", " ".join([*row["search_terms"], row["primary_category_label"], card.get("data-download-search")]))
        card.set("data-download-title", title)
        one(card, "./header/h2/a").text = title
        action = one(card, ".//*[@class='download-card-actions']")
        action.set("aria-label", f"Descargas de la grabación en inglés: {title}")
        for n in action.xpath(".//a[@download]"):
            fmt = n.getparent().get("data-format-content").upper()
            n.text = f"Descargar {fmt}"
            n.set("aria-label", f"Descargar {fmt} de {title} en inglés, edición {card.get('data-edition')}")
        issue = one(card, ".//*[@class='recording-issue-link']")
        issue.set("aria-label", f"Comunicar en GitHub un problema con {title} en inglés, edición {card.get('data-edition')}")
        for n in action.xpath(".//*[@class='download-file-specification']"):
            n.text = n.text.replace(" channels", " canales")
    if identity(page) != before:
        raise ValueError("Downloads release identities changed")
    save(path, page)

    docs = locale / "practice-assets/js/docs-es.js"
    js = docs.read_text()
    js = replace_once(js, ".normalize('NFKC')", r".normalize('NFKD').replace(/\p{M}/gu, '')")
    js = replace_once(js, r".replace(/^plus\s+/, '')", r".replace(/^(?:plus|activa)\s+/, '')")
    js = replace_once(js, "of ${matches.length} sessions · ${format.toUpperCase()} · Edition ${edition}",
                      'de ${matches.length} ${matches.length === 1 ? "sesión" : "sesiones"} · ${format.toUpperCase()} · Edición ${edition}')
    js = replace_once(js, "No direct matches; showing close title or cue matches.", "No hay coincidencias exactas; se muestran títulos o comandos similares.")
    js = replace_once(js, "No matching downloads.", "No se encontraron descargas.")
    docs.write_text(js)
    editions = locale / "assets/ui/editions.js"
    js = editions.read_text()
    js = replace_once(js, "`Latest (${latest})`", "`Más reciente (${latest})`")
    js = replace_once(js, "`Edition ${version}`", "`Edición ${version}`")
    editions.write_text(js)
    browse = locale / "browse.js"
    browse.write_text(replace_once(browse.read_text(), "'../../preparation-learning/'", "'../preparation-learning/'"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("site", "core", "transcript", "events"):
        parser.add_argument(key, type=Path)
    args = parser.parse_args()
    es = args.site / "es"
    print(json.dumps(translate_links(args.site, es), ensure_ascii=False))
    emit_prep(es, args.transcript, args.events)
    emit_command(es, args.core)
    emit_downloads(es)
    add_visible_prep_home(es)
    finish_copy(es)
