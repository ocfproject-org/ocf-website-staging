"""Brazilian Portuguese display bindings over the existing Browse/player code."""
from hashlib import sha256
import json
from pathlib import Path
import re

from site_chrome import dictionary

HERE = Path(__file__).resolve().parent
CATEGORIES = {
    "automation": "Automação", "body": "Corpo", "cognition": "Cognição",
    "communication": "Comunicação", "emergency": "Emergência", "emotion": "Emoção",
    "experimental": "Experimental", "foundation": "Fundamentos", "lifestyle": "Estilo de vida",
    "performance": "Desempenho", "sensory": "Sensorial", "sleep": "Sono",
    "preparation-learning": "Aprendizado da Preparação",
}
SOURCE_PINS = {
    "app.js": "fc0a2fa4b12f3b64961ac5913269b9c6cb429071a87c16d6b936d8d4c952f8a0",
    "docs.js": "e8b288758c17161e2797f9443babbaa35abaae7d0f28f613d4b36ca6ef2995f0",
    "playback-controls.js": "f8f0a24b601f92457d564a37fcb0d8b62e85ae77c41ecd5da9765434e6ffc136",
}
RECORDING_PATTERNS = (
    (r"Artwork for (.+)", r"Capa de \1"),
    (r"Copy suggested filename for (FLAC|MP3)", r"Copiar o nome sugerido para \1"),
    (r"Report an issue with (.+), edition (.+) \(opens GitHub\)", r"Comunicar um problema com \1, edição \2 (abre o GitHub)"),
    (r"Download transcript text for (.+), edition (\S+), (\S+)", r"Baixar o texto da transcrição de \1, edição \2, \3"),
    (r"Download timed subtitles for (.+), edition (\S+), (\S+)", r"Baixar legendas sincronizadas de \1, edição \2, \3"),
    (r"Original release asset, (TXT|VTT) for (.+), edition (\S+), (\S+)", r"Arquivo original \1 de \2, edição \3, \4"),
    (r"Read transcript — edition (\S+) \(en-US\)", r"Ler a transcrição em inglês — edição \1"),
    (r"Listen to (.+), en-US, edition (.+)", r"Ouvir \1 em inglês, edição \2"),
)


def labels(name):
    return dictionary(HERE / "locales" / f"pt-BR-{name}.tsv")


def translate(value, copy, patterns=()):
    key = " ".join(value.split())
    target = copy.get(key)
    if target is None:
        for pattern, substitution in patterns:
            match = re.fullmatch(pattern, key)
            if match:
                target = match.expand(substitution)
                break
    if target is None:
        return value
    return value[:len(value)-len(value.lstrip())] + target + value[len(value.rstrip()):]


def element_copy(root, copy, patterns=(), *, guide=False, skip_cards=False):
    for node in root.iter():
        if not isinstance(node.tag, str):
            continue
        if skip_cards and any(n.get("data-function-card") is not None for n in (node,*node.iterancestors())):
            continue
        if node.tag not in {"script","style","code","time"}:
            if node.text:
                node.text = translate(node.text, copy, patterns)
            if node is not root and node.tail:
                node.tail = translate(node.tail, copy, patterns)
        for attr in ("aria-label","alt","label","title","placeholder"):
            if attr in node.attrib:
                node.set(attr, translate(node.get(attr), copy, patterns))
        if guide and node.get("class") == "download-specification" and node.text:
            node.text = re.sub(r"\b(\d+) channels\b", r"\1 canais", node.text)
        if guide and node.get("data-transcript-src") is not None:
            node.set("data-transcript-language", "en-US")


def project_recordings(doc):
    copy = labels("browse") | labels("recording-ui")
    for card in doc.xpath("//article[contains(concat(' ',normalize-space(@class),' '),' edition-card ')]"):
        audio, = card.xpath("./audio[@data-session-locale]")
        if audio.get("data-session-locale") != "en-US":
            raise ValueError("Recheck locale attribution for this recording")
        for h3 in card.xpath("./div[@class='edition-heading']//h3"):
            h3.set("lang", "en-US")
        element_copy(card, copy, RECORDING_PATTERNS, guide=True)
    listening = doc.xpath("//*[@id='listening']")
    for anchor in listening:
        if anchor.getnext() is not None:
            element_copy(anchor.getnext(), copy, RECORDING_PATTERNS)


def project_index(source, core, commands, title):
    index = json.loads(source)
    ids = {row["function_id"] for row in index["functions"]}
    if len(ids) != 59 or ids != core.keys():
        raise ValueError("Public documentation index changed")
    for row in index["functions"]:
        item = core[row["function_id"]][0]
        row["title"], row["description"] = title(item,"title"), title(item,"description")
        row["cues"] = [title(command,"spoken_cue") for command in commands(item)]
        row["primary_category_label"] = CATEGORIES[row["primary_category"]]
        row["search_terms"] = [row["title"],row["description"],*row["cues"]]
    return index


def project_runtime(english, asset_dir):
    """Compile just Portuguese display bindings against the exact shared JS."""
    copy = labels("browse") | labels("recording-ui")
    literals = re.compile(r"'([^'\n]*)'")
    for name, expected in SOURCE_PINS.items():
        raw = (english / "assets/js" / name).read_bytes()
        if sha256(raw).hexdigest() != expected:
            raise ValueError(f"Reconcile display-only bindings after shared {name} changed")
        text = raw.decode()
        if name == "app.js":
            # First replace whole templates; stored field values remain unchanged.
            for source, target in labels("browse-runtime").items():
                old = "`" + source + "`"
                if old not in text:
                    raise ValueError(f"Missing Browse message template: {source}")
                text = text.replace(old, "`" + target + "`")
            text = text.replace("title: session.title || fn.title,", "title: session.title || fn.title, guideTitle: documentation.byId?.[fn.function_id]?.title,")
            text = text.replace("el('a', item.title)", "el('a', item.guideTitle || item.title)")
            text = text.replace("downloadTitle:item.title", "downloadTitle:item.guideTitle || item.title")
            text = text.replace("fetch('../browse-catalog.json')", "fetch('../../browse-catalog.json')")
            text = text.replace("fetch('../source.json')", "fetch('../../source.json')")
            text = text.replace("'../preparation-learning/'", "'../../preparation-learning/'")
            text = text.replace("downloadActionName('Select'", "downloadActionName('Selecionar'").replace("downloadActionName('Download'", "downloadActionName('Baixar'")
        if name == "docs.js":
            text = text.replace("${shown === 1 ? 'function' : 'functions'}",
                                "${shown === 1 ? 'função' : 'funções'}")
            text = text.replace(".normalize('NFKC')", r".normalize('NFKD').replace(/\p{M}/gu, '')")
            text = text.replace(r".replace(/^plus\s+/, '')", r".replace(/^(?:plus|ative)\s+/, '')")
        def binding(match):
            value = match[1]
            translated = translate(value, copy)
            return match[0] if translated == value else "'" + translated.replace("'", "\\'") + "'"
        text = literals.sub(binding,text)
        (asset_dir / name).write_text(text, encoding="utf-8")


def use_runtime(doc, prefix, *, browse=False):
    permitted = set(SOURCE_PINS) if browse else {"docs.js","playback-controls.js"}
    for script in doc.xpath("//script[@src]"):
        name = script.get("src").split("?")[0].rsplit("/",1)[-1]
        if name in permitted:
            script.set("src",prefix + "pt-br/assets/" + name)


def render_browse(doc, projected):
    common = labels("site-chrome")
    copy = common | labels("home") | labels("browse")
    for root in doc.xpath("//main"):
        element_copy(root, copy, skip_cards=True)
    cards = doc.xpath("//*[@data-function-card]")
    by_id = {row["function_id"]:row for row in projected["functions"]}
    if len(cards) != len(by_id) or {card.get("data-learned-id") for card in cards} != by_id.keys():
        raise ValueError("Static Browse catalog changed")
    for card in cards:
        fid = card.get("data-learned-id")
        row = by_id[fid]
        (heading,) = card.xpath("./h2/a")
        heading.text = row["title"]
        paragraphs = card.xpath("./p")
        paragraphs[0].text = f"{row['primary_category_label']} · {fid}"
        paragraphs[1].text = row["description"]
        card.set("data-search"," ".join([fid,row["title"],row["description"],*row["cues"]]).casefold())
        element_copy(card,copy)
    for group in doc.xpath("//*[@data-domain-group]"):
        (heading,) = group.xpath("./h2")
        heading.text = CATEGORIES[group.get("data-domain-group")]
    for option in doc.xpath("//*[@id='category-filter']/option[@value]"):
        if option.get("value") in CATEGORIES:
            option.text = CATEGORIES[option.get("value")]
    (title,) = doc.xpath("//title")
    title.text = "Explorar e ouvir — OCF"
    for meta in doc.xpath("//meta[@name='description' or @property='og:description']"):
        meta.set("content", copy["Search all 59 function guides by title, current cue, category, or purpose. Each recording retains its original release files."])
    for meta in doc.xpath("//meta[@property='og:title']"):
        meta.set("content", title.text)
