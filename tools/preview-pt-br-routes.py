"""Compose actual staging-layout Portuguese routes without enabling the locale."""
import argparse
from functools import lru_cache
from hashlib import sha256
import importlib.util
import itertools
import json
from pathlib import Path
import re
import subprocess
import sys
import tarfile
import tempfile
from urllib.parse import unquote, urljoin, urlsplit, urlunsplit

import yaml
from lxml import etree, html

from site_chrome import dictionary, project_chrome
from pt_br_native_apps import translate_main, translate_native_apps
from pt_br_preparation import project as localize_preparation
from pt_br_listening import Listening, ROUTES as LISTENING_ROUTES, translate_stereo_runtime
from pt_br_smart_play import project as localize_smart_play
from pt_br_learned import project as localize_learned
import pt_br_browse
from pt_br_guide_supplements import Supplements
from pt_br_reference import ROUTES as REFERENCE_ROUTES, build_reference
import pt_br_downloads
from pt_br_project_pages import ROUTES as PROJECT_ROUTES, build_project_page
from pt_br_chains import ROUTES as CHAIN_ROUTES, build_chains, localize_runtime as localize_chains_runtime

TOOLS = Path(__file__).resolve().parent
LOCALE = "pt-BR"
CORE = "cd221c5d39d21a071419607753f546948287b13e"
AUDIO = "3a2951a282f305903ff48ffcb2b4a6a7cda74f70"
PACK = "8c1acffbe9c549af78a1ab8047bc539e67716534cd6057e1cba103df007ce920"
GUIDE_IDS = re.compile(r"OCF-[A-Z]+-\d{3}")
SECTIONS = {
    "body-comfort": "Conforto do corpo", "close": "Encerramento",
    "focus-ten": "Focus 10", "focus11-body": "Prática em Focus 11",
    "focus20-enter": "Entrada no Focus 20", "function-closer": "Encerramento da função",
    "function-opener": "Abertura da função", "guided-practice": "Prática guiada",
    "open": "Abertura", "relaxation": "Relaxamento", "resonant-tuning": "Sintonia ressonante",
    "return": "Retorno", "sleep20-body": "Prática de sono em Focus 20",
    "transmutation-box": "Caixa de Transmutação",
}
GUIDE_UI = {
    "How to use this function": "Como usar esta função",
    "Primary activation": "Ativação principal",
    "Secondary command": "Comando secundário",
    "Activation steps": "Passos de ativação",
    "Use and duration": "Uso e duração",
    "Listen and download": "Ouvir e baixar",
    "Explore related practices": "Explorar práticas relacionadas",
    "Help improve this guide": "Ajude a melhorar este guia",
}
PREFIX = "/ocf-website-staging/"
CUE_BOX = "guia-transcricao-pt-br"
TRANSCRIPT_HEADING = "Transcrição da sessão em português do Brasil"
LEARN_ROUTES = {
    "learn/": ("learn", 0, "Aprenda"),
    "learn/glossary/": ("learn/glossary", 154, "Glossário completo"),
    "learn/faq/": ("learn/faq", 118, "Perguntas frequentes sobre as práticas"),
    "learn/sources/": ("learn/sources", 130, "Diretório de fontes"),
    "learn/history/miranon/": ("learn/history/miranon", 50, "Apêndice histórico de Miranon"),
}
TRANSCRIPT_NOTE = "Texto provisório, sem marcações de tempo. As gravações oficiais e suas transcrições sincronizadas continuam em inglês."


def module(path):
    spec = importlib.util.spec_from_file_location(path.stem, path)
    result = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(result)
    return result


def git(repo, *args):
    return subprocess.check_output(["git", "-C", repo, *args])


def one(doc, xpath):
    node, = doc.xpath(xpath)
    return node


def title(row, field):
    value = row[field]["text"]
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"Missing canonical {field}")
    return value


def commands(row):
    return [c for c in [row["activation"], *row.get("secondary_commands", [])]
            if c.get("spoken_cue") and c.get("control", {}).get("documentation", {}).get("visible", True)]


def core_rows(core):
    result = {}
    for locale in ("en-US", LOCALE):
        rows = {}
        for f in sorted((core / "locales" / locale).glob("OCF-*.yaml")):
            item = yaml.safe_load(f.read_text(encoding="utf-8"))
            fid = item["function_id"]
            if not GUIDE_IDS.fullmatch(fid) or fid in rows or item["locale"] != locale:
                raise ValueError(f"Invalid canonical function row {f}")
            rows[fid] = (item, f.name)
        if len(rows) != 59:
            raise ValueError(f"Expected 59 canonical guides for {locale}")
        result[locale] = rows
    if result["en-US"].keys() != result[LOCALE].keys():
        raise ValueError("Canonical function IDs differ")
    return result


def document(raw):
    return html.document_fromstring(raw, parser=html.HTMLParser(encoding="utf-8"))


def encode(doc):
    return html.tostring(doc, encoding="utf-8", doctype="<!doctype html>") + b"\n"


def shell(doc, route, routes, *, rebasing, practice=False):
    doc.set("lang", LOCALE)
    doc.set("data-ocf-private-preview", "pt-br-route-rehearsal")
    for node in doc.xpath("//*[@id='ocf-staging-language']|//script[@data-locale-config]|//meta[@property='og:url']|//meta[@name='robots']"):
        node.getparent().remove(node)
    etree.SubElement(one(doc, "//head"), "meta", name="robots", content="noindex,nofollow,noarchive")
    base = "/pt-br/" + route if rebasing != "english" else "/" + route
    for node in doc.xpath("//*[@href or @src or @data-transcript-src or @data-learned-src]"):
        for attr in ("href", "src", "data-transcript-src", "data-learned-src"):
            value = node.get(attr)
            if not value or value.startswith(("#", "?", "//")) or urlsplit(value).scheme:
                continue
            resolved = urlsplit(urljoin(base, value))
            address = resolved.path.removeprefix(PREFIX).lstrip("/")
            if address == "index.html":
                address = ""
            elif address.endswith("/index.html"):
                address = address.removesuffix("index.html")
            if attr == "href" and node.tag == "a" and address in routes:
                address = "pt-br/" + address
                node.set("hreflang", LOCALE)
            elif attr == "href" and node.tag == "a" and not address.startswith("pt-br/"):
                node.set("hreflang", "en-US")
            if practice and address.startswith("pt-br/practice-assets/"):
                tail = address.removeprefix("pt-br/practice-assets/")
                if not tail.startswith("js/"):
                    address = "assets/" + tail
            node.set(attr, urlunsplit(("", "", PREFIX + address, resolved.query, resolved.fragment)))
    return doc


def render_guide(source, en, localized, route, transcript, routes, out, supplements):
    item, filename = localized
    fid = item["function_id"]
    original = document(source)
    def recording_identity(tree):
        return [
            (tuple(node.get(key) for key in (
                "data-learned-recording", "data-session-locale", "data-session-title",
                "data-session-edition", "data-format-sources", "src",
            )), tuple(node.xpath("./source/@src")))
            for node in tree.xpath("//audio[@data-session-locale]")
        ]
    official = recording_identity(original)
    doc = shell(original, route, routes, rebasing="english")
    project_chrome(doc, dictionary(TOOLS / "locales" / "pt-BR-site-chrome.tsv"), LOCALE)
    name = title(item, "title")
    description = title(item, "description")
    one(doc, "//title").text = name + " — OCF"
    for n in doc.xpath("//meta[@name='description' or @property='og:description']"):
        n.set("content", description)
    for n in doc.xpath("//meta[@property='og:title']"):
        n.set("content", name + " — OCF")
    one(doc, "//h1").text = name
    one(doc, "//*[@id='overview']").text = description
    one(doc, "//nav[contains(@class,'breadcrumbs')]/span").text = name
    for n in doc.xpath("//main//*[self::h2 or self::h3 or self::h4]"):
        if n.text in GUIDE_UI:
            n.text = GUIDE_UI[n.text]
    source_ids = {title(c, "spoken_cue").strip().casefold(): c["command_id"] for c in commands(en[0])}
    target = {c["command_id"]: c for c in commands(item)}
    for block in doc.xpath("//section[contains(concat(' ',normalize-space(@class),' '),' command-block ')]"):
        cue = one(block, "./p[@class='spoken-cue']/strong")
        command = target[source_ids[cue.text_content().strip().casefold()]]
        cue.text = title(command, "spoken_cue")
        heading = one(block, "./h4")
        for n in block.xpath("./p[not(@class)]|./ol|./p[@class='not-specified']"):
            n.getparent().remove(n)
        for field in ("usage", "explanation"):
            if field in command:
                node = html.Element("p")
                node.text = title(command, field)
                heading.addprevious(node)
        procedure = command.get("control", {}).get("procedure", {})
        if procedure.get("status", "documented" if command.get("procedure_steps") else "") == "documented":
            previous = None
            steps = etree.SubElement(block, "ol")
            for step in command.get("procedure_steps", []):
                value = (step["operation"], title(step, "instruction"))
                if previous != value:
                    etree.SubElement(steps, "li").text = value[1]
                previous = value
        else:
            etree.SubElement(block, "p", attrib={"class": "not-specified"}).text = "Não há passos de ativação publicados para este comando."
    supplements.apply(doc, item)
    pt_br_browse.project_recordings(doc)
    pt_br_browse.use_runtime(doc, PREFIX)
    if recording_identity(doc) != official:
        raise ValueError(f"Published English recording identity changed: {fid}")
    if transcript["title"] != name or transcript["status"] != "ready-for-text-preview":
        raise ValueError(f"Transcript identity mismatch: {fid}")
    anchor = one(doc, "//*[@id='overview']")
    box = etree.Element("section", id=CUE_BOX)
    anchor.addnext(box)
    etree.SubElement(box, "h2").text = TRANSCRIPT_HEADING
    etree.SubElement(box, "p").text = TRANSCRIPT_NOTE
    file = f"{fid}-pt-BR.txt"
    etree.SubElement(box, "a", href=PREFIX + "pt-br/transcriptions/" + file, download=file).text = "Baixar transcrição em texto"
    etree.SubElement(box, "a", href=f"https://github.com/ocfproject-org/open-consciousness-functions/blob/{CORE}/locales/{LOCALE}/{filename}").text = "Consultar a fonte canônica"
    fold = etree.SubElement(box, "details")
    etree.SubElement(fold, "summary").text = "Ler a transcrição completa"
    lines = [name, TRANSCRIPT_HEADING, "", TRANSCRIPT_NOTE, ""]
    for section, group in itertools.groupby(transcript["events"], key=lambda e: e["section"]):
        heading = SECTIONS[section]
        etree.SubElement(fold, "h3").text = heading
        lines.extend((heading, ""))
        for event in group:
            text = event["text"]
            if event["locale"] != LOCALE or sha256(text.encode()).hexdigest() != event["revision"]:
                raise ValueError(f"Foreign or changed script event in {fid}")
            etree.SubElement(fold, "p", attrib={"data-prompt-key": event["key"]}).text = text
            lines.extend((text, ""))
    (out / "pt-br/transcriptions" / file).write_text("\n".join(lines), encoding="utf-8")
    return encode(doc)


def render_learn(repo, english, rendered, routes):
    """Port exact Portuguese entries into the current documentation shell."""
    # The subprocess imports only the previously verified Audio snapshot.
    projection = subprocess.check_output(
        [sys.executable, "-c",
         "import json; from pt_br_learn_projection import compile_learn; "
         "from preview_pt_br_install import DATA, DRAFTS; "
         "_, counts, copy, _, draw = compile_learn(DATA, DRAFTS); "
         "print(json.dumps([counts, copy, draw()], ensure_ascii=False))"],
        cwd=repo / "scripts", text=True,
    )
    counts, copy, pages = json.loads(projection)
    common = dictionary(TOOLS / "locales/pt-BR-site-chrome.tsv")
    local = rendered / "pt-br"
    asset = local / "assets/knowledge-base.js"
    asset.parent.mkdir()
    runtime = (english / "assets/js/knowledge-base.js").read_text(encoding="utf-8")
    status = 'visible + (visible === 1 ? " entry" : " entries")'
    if runtime.count(status) != 1:
        raise ValueError("Shared knowledge search status changed")
    labels = [json.dumps(" " + copy[key], ensure_ascii=False)
              for key in ("preview.count-one", "preview.count-many")]
    asset.write_text(runtime.replace(status, f"visible + (visible === 1 ? {labels[0]} : {labels[1]})"), encoding="utf-8")
    route_counts = {}
    hooks = ("data-learn-directory", "data-learn-controls", "data-learn-query",
             "data-learn-category", "data-learn-type", "data-learn-entry")
    article = "//main//article[contains(@class,'docs-content')]"
    entry_ids = ".//*[contains(concat(' ',normalize-space(@class),' '),' learn-row ')]/@id"
    for route, (key, expected, page_title) in LEARN_ROUTES.items():
        doc = document((english / route / "index.html").read_bytes())
        target = one(doc, article)
        hook_counts = {hook: len(target.xpath(f".//*[@{hook}]")) for hook in hooks}
        original_ids = target.xpath(entry_ids)
        if hook_counts["data-learn-entry"] != expected:
            raise ValueError(f"English Learn inventory changed: {route}")
        project_chrome(doc, common, LOCALE)
        for old in list(target):
            target.remove(old)
        target.text = None
        fragment = html.fragment_fromstring(pages[key], create_parent=True)
        if fragment.text and fragment.text.strip():
            raise ValueError(f"Unexpected text outside Learn fragment: {route}")
        for child in list(fragment):
            target.append(child)
        localized_ids = target.xpath(entry_ids)
        if localized_ids != original_ids or any(
            len(target.xpath(f".//*[@{hook}]")) != value for hook, value in hook_counts.items()
        ):
            raise ValueError(f"Portuguese Learn hook or anchor mismatch: {route}")
        if route == "learn/faq/":
            categories = {option.get("value"):option.text_content() for option in
                          target.xpath(".//*[@data-learn-category]/option[@value]")}
            for badge in target.xpath(".//*[@data-learn-entry]/summary/small"):
                row = badge.getparent().getparent().getparent()
                category = row.get("data-category")
                if category not in categories:
                    raise ValueError("Untranslated FAQ category")
                badge.text = categories[category]
        for node in doc.xpath("//nav[contains(@class,'breadcrumbs')]//a"):
            if node.text_content().strip() == "Home":
                node.text = "Início"
        for node in doc.xpath("//nav[contains(@class,'breadcrumbs')]//span"):
            node.text = page_title
        one(doc, "//title").text = page_title + " — OCF"
        intro = target.find(".//p")
        if intro is None:
            raise ValueError(f"Missing Portuguese Learn intro: {route}")
        for n in doc.xpath("//meta[@name='description' or @property='og:description']"):
            n.set("content", intro.text_content())
        for n in doc.xpath("//meta[@property='og:title']"):
            n.set("content", page_title + " — OCF")
        # Retarget only exact local site pages already present in the checked
        # locale map. Preserve citations, external URLs and unknown routes.
        for anchor in target.xpath(".//a[@href]"):
            parts = urlsplit(anchor.get("href"))
            if parts.netloc == "ocfproject.org" and parts.path.lstrip("/") in routes:
                anchor.set("href", urlunsplit(("", "", PREFIX + "pt-br/" + parts.path.lstrip("/"), parts.query, parts.fragment)))
                anchor.set("hreflang", LOCALE)
        doc = shell(doc, route, routes, rebasing="english")
        script = one(doc, "//script[contains(@src,'knowledge-base.js')]")
        script.set("src", PREFIX + "pt-br/assets/knowledge-base.js")
        output = local / route / "index.html"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(encode(doc))
        route_counts[route] = expected
    return {"canonical_counts":counts, "route_entries":route_counts}


def audit_staged_links(english, rendered, routes):
    """Verify local page targets and fragments without contacting citations."""
    @lru_cache
    def ids(path):
        return set(document(path.read_bytes()).xpath("//@id"))

    checked = 0
    for route in routes:
        base = PREFIX + "pt-br/" + route
        page = rendered / "pt-br" / route / "index.html"
        for href in document(page.read_bytes()).xpath("//main//a/@href"):
            url = urlsplit(urljoin(base, href))
            if url.netloc or not url.path.startswith(PREFIX):
                continue
            relative = url.path.removeprefix(PREFIX)
            root = rendered if relative.startswith("pt-br/") else english
            target = root / relative
            if target.is_dir():
                target /= "index.html"
            if not target.is_file() or (
                url.fragment and target.suffix == ".html" and unquote(url.fragment) not in ids(target)
            ):
                raise ValueError(f"Broken locale target in {route}: {href}")
            checked += 1
    return checked


def build(english, core, audio, receipt, out):
    if out.exists() or any(out.resolve().is_relative_to(p.resolve()) for p in (english, core, audio)):
        raise ValueError("Need new scratch output outside all inputs")
    if git(core, "rev-parse", "HEAD").decode().strip() != CORE or git(core, "status", "--porcelain"):
        raise ValueError("Need exact clean Core source")
    raw = receipt.read_bytes()
    if sha256(raw).hexdigest() != PACK:
        raise ValueError("Exact Portuguese script pack required")
    scripts = json.loads(raw)
    if scripts["locale"] != LOCALE or scripts["core_revision"] != CORE or scripts["official_audio_available"] or scripts["production_authorized"]:
        raise ValueError("Wrong locale script provenance")
    rows = core_rows(core)
    transcripts = {row["id"]:row for row in scripts["functions"]}
    guide_ids = rows[LOCALE].keys()
    if transcripts.keys() != guide_ids:
        raise ValueError("Missing transcript routes")
    guide_routes = {f"functions/{fid}/" for fid in guide_ids}
    routes = {"", "functions/", "affirmations/", "my-morning/", "native-apps/", "start/", "preparation-learning/", *guide_routes, *LEARN_ROUTES, *REFERENCE_ROUTES, *CHAIN_ROUTES, *PROJECT_ROUTES, *LISTENING_ROUTES, pt_br_downloads.ROUTE}
    with tempfile.TemporaryDirectory(prefix=".ocf-pt-br-compose-", dir=out.parent) as temp:
        work = Path(temp)
        repo = work / "audio"
        repo.mkdir()
        archive = work / "audio.tar"
        archive.write_bytes(git(audio, "archive", AUDIO, "docs", "scripts", "site"))
        with tarfile.open(archive) as tar:
            tar.extractall(repo, filter="data")
        rendered = work / "preview"
        local = rendered / "pt-br"
        (local / "transcriptions").mkdir(parents=True)
        stage = module(repo / "scripts/pt_br_affirmation_preview.py")
        stage.install(repo, local, english)
        # The pinned affirmation code keeps canonical data for stable local
        # favorites and uses a separate exact 783-ID overlay for display/search.
        canonical = english / "assets/js/affirmations-data.js"
        if canonical.read_bytes() != (local / "practice-assets/js/affirmations-data.js").read_bytes():
            raise ValueError("Affirmation authority drifted from the exact English site")
        for route in ("affirmations/", "my-morning/"):
            page = local / route / "index.html"
            page.write_bytes(encode(shell(document(page.read_bytes()), route, routes, rebasing="locale", practice=True)))
        home = module(TOOLS / "preview-pt-br-home.py")
        (local / "index.html").write_bytes(encode(shell(document(home.render((english / "index.html").read_bytes())), "", routes, rebasing="locale")))
        route = "native-apps/"
        install = document((english / route / "index.html").read_bytes())
        project_chrome(install, dictionary(TOOLS / "locales" / "pt-BR-site-chrome.tsv"), LOCALE)
        translate_native_apps(install, TOOLS / "locales" / "pt-BR-native-apps.tsv")
        page = local / route / "index.html"
        page.parent.mkdir(parents=True)
        page.write_bytes(encode(shell(install, route, routes, rebasing="english")))
        route = "start/"
        start = document((english / route / "index.html").read_bytes())
        project_chrome(start, dictionary(TOOLS / "locales" / "pt-BR-site-chrome.tsv"), LOCALE)
        labels = dictionary(TOOLS / "locales" / "pt-BR-start.tsv")
        for displayed in ("Relax", "Focus", "Imprint", "Recall", "Think Fast"):
            match, = [fid for fid, (row, _) in rows["en-US"].items()
                      if title(row, "title") == displayed]
            labels[f"{displayed} — {match}"] = f"{title(rows[LOCALE][match][0], 'title')} — {match}"
        translate_main(start, labels)
        one(start, "//title").text = "Comece aqui — OCF"
        for node in start.xpath("//meta[@property='og:title']"):
            node.set("content", "Comece aqui — OCF")
        for node in start.xpath("//meta[@name='description' or @property='og:description']"):
            node.set("content", "Aprenda a se preparar, escolha uma função e comece a ouvir os áudios guiados do OCF.")
        page = local / route / "index.html"
        page.parent.mkdir(parents=True)
        page.write_bytes(encode(shell(start, route, routes, rebasing="english")))
        route = "preparation-learning/"
        prep = shell(document((english / route / "index.html").read_bytes()), route, routes, rebasing="english")
        project_chrome(prep, dictionary(TOOLS / "locales" / "pt-BR-site-chrome.tsv"), LOCALE)
        preparation = localize_preparation(prep, TOOLS, core, local, PREFIX)
        pt_br_browse.use_runtime(prep, PREFIX)
        page = local / route / "index.html"
        page.parent.mkdir(parents=True)
        page.write_bytes(encode(prep))
        learn = render_learn(repo, english, rendered, routes)
        listening = Listening()
        translate_stereo_runtime(english, local / "assets/listening-docs.js")
        for route in LISTENING_ROUTES:
            doc = document((english / route / "index.html").read_bytes())
            project_chrome(doc, dictionary(TOOLS / "locales" / "pt-BR-site-chrome.tsv"), LOCALE)
            listening.project(doc, route)
            doc = shell(doc, route, routes, rebasing="english")
            if route == "listening/":
                script = one(doc, "//script[contains(@src,'/docs.js')]")
                script.set("src", PREFIX + "pt-br/assets/listening-docs.js")
            path = local / route / "index.html"
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(encode(doc))
        index = pt_br_browse.project_index((english / "documentation-index.json").read_bytes(),
                                           rows[LOCALE], commands, title)
        (local / "documentation-index.json").write_text(json.dumps(index, ensure_ascii=False) + "\n", encoding="utf-8")
        browse = shell(document((english / "functions/index.html").read_bytes()),
                       "functions/", routes, rebasing="english")
        project_chrome(browse, dictionary(TOOLS / "locales/pt-BR-site-chrome.tsv"), LOCALE)
        pt_br_browse.render_browse(browse, index)
        pt_br_browse.project_runtime(english, local / "assets")
        pt_br_browse.use_runtime(browse, PREFIX, browse=True)
        (local / "functions").mkdir()
        (local / "functions/index.html").write_bytes(encode(browse))
        reference = {}
        for route in REFERENCE_ROUTES:
            page = shell(document((english / route / "index.html").read_bytes()),
                         route, routes, rebasing="english")
            project_chrome(page, dictionary(TOOLS / "locales/pt-BR-site-chrome.tsv"), LOCALE)
            reference.update(build_reference(page, route, rows, commands))
            pt_br_browse.use_runtime(page, PREFIX)
            destination = local / route / "index.html"
            destination.parent.mkdir()
            destination.write_bytes(encode(page))
        chains = {}
        for route in CHAIN_ROUTES:
            page = shell(document((english / route / "index.html").read_bytes()),
                         route, routes, rebasing="english")
            project_chrome(page, dictionary(TOOLS / "locales/pt-BR-site-chrome.tsv"), LOCALE)
            chains.update(build_chains(page, route, rows))
            pt_br_browse.use_runtime(page, PREFIX)
            if route == "function-chains/":
                script = one(page, "//script[contains(@src,'/chains.js')]")
                script.set("src", PREFIX + "pt-br/assets/chains.js")
                localize_chains_runtime(english, local / "assets/chains.js")
            destination = local / route / "index.html"
            destination.parent.mkdir()
            destination.write_bytes(encode(page))
        affirmation_strings = json.loads((repo / "docs/localization/affirmations-drafts/pt-BR.json").read_bytes())["entries"]
        for route in PROJECT_ROUTES:
            page = shell(document((english / route / "index.html").read_bytes()),
                         route, routes, rebasing="english")
            project_chrome(page, dictionary(TOOLS / "locales/pt-BR-site-chrome.tsv"), LOCALE)
            build_project_page(page, route, rows, affirmation_strings)
            pt_br_browse.use_runtime(page, PREFIX)
            destination = local / route / "index.html"
            destination.parent.mkdir(parents=True)
            destination.write_bytes(encode(page))

        route = pt_br_downloads.ROUTE
        page = shell(document((english / route / "index.html").read_bytes()),
                     route, routes, rebasing="english")
        project_chrome(page, dictionary(TOOLS / "locales/pt-BR-site-chrome.tsv"), LOCALE)
        downloads = pt_br_downloads.render(page, index)
        pt_br_browse.use_runtime(page, PREFIX)
        pt_br_downloads.runtime(english, local / "assets")
        one(page, "//script[contains(@src,'/editions.js')]").set("src", PREFIX + "pt-br/assets/download-editions.js")
        destination = local / route / "index.html"
        destination.parent.mkdir()
        destination.write_bytes(encode(page))
        supplements = Supplements(rows)
        events = set()
        total = 0
        for fid, transcript in transcripts.items():
            route = f"functions/{fid}/"
            page = local / route / "index.html"
            page.parent.mkdir(parents=True)
            page.write_bytes(render_guide((english / route / "index.html").read_bytes(), rows["en-US"][fid], rows[LOCALE][fid], route, transcript, routes, rendered, supplements))
            events.update(e["key"] for e in transcript["events"])
            total += len(transcript["events"])
        if (total, len(events)) != (2556, 235):
            raise ValueError("Transcript projection is incomplete")
        learn["staging_links_and_fragments"] = audit_staged_links(english, rendered, LEARN_ROUTES)
        reference["staging_links_and_fragments"] = audit_staged_links(english, rendered, REFERENCE_ROUTES)
        chains["staging_links_and_fragments"] = audit_staged_links(english, rendered, CHAIN_ROUTES)
        downloads["staging_links_and_fragments"] = audit_staged_links(english, rendered, (pt_br_downloads.ROUTE,))
        project_link_count = audit_staged_links(english, rendered, PROJECT_ROUTES)
        smart_play_pages = localize_smart_play(english, local, PREFIX)
        learned_pages = localize_learned(english, local, PREFIX, {fid: title(row, "title") for fid, (row, _) in rows[LOCALE].items()})
        (rendered / "robots.txt").write_text("User-agent: *\nDisallow: /\n", encoding="utf-8")
        report = {"site": "private route composition", "publicActivation": False,
                  "locale": LOCALE, "core": CORE, "audio_affirmations": AUDIO,
                  "routes": {"/" + route: "/pt-br/" + route for route in sorted(routes)},
                  "script_events": total, "script_keys": len(events), "learn": learn, "guide_supplements": supplements.receipt(), "reference": reference, "chains": chains, "downloads": downloads, "project_page_links_and_fragments": project_link_count, "listening": listening.receipt(), "preparation": preparation, "smart_play_pages": smart_play_pages, "learned_pages": learned_pages}
        (rendered / "preview-receipt.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        rendered.rename(out)
    return report


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    for option in ("english", "core", "audio", "receipt", "out"):
        p.add_argument(f"--{option}", type=Path, required=True)
    a = p.parse_args()
    result = build(a.english, a.core, a.audio, a.receipt, a.out)
    print(f"{len(result['routes'])} equivalent routes; {result['script_events']} exact transcript events; locale not enabled")
