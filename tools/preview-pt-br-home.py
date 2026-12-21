"""Render a local-only Brazilian Portuguese home on the exact shared layout."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from urllib.parse import urlsplit

from lxml import html

from site_chrome import dictionary, project_chrome

TOOLS = Path(__file__).resolve().parent
LOCALE = "pt-BR"
CORE_SOURCE = "cd221c5d39d21a071419607753f546948287b13e"


def render(english):
    parser = html.HTMLParser(encoding="utf-8")
    doc = html.document_fromstring(english, parser=parser)
    if doc.get("lang") != "en-US":
        raise ValueError("Expected the unchanged English home shell")
    common = dictionary(TOOLS / "locales" / "pt-BR-site-chrome.tsv")
    body = dictionary(TOOLS / "locales" / "pt-BR-home.tsv")
    if set(common) & set(body):
        raise ValueError("Duplicate label ownership between static chrome and home")
    project_chrome(doc, common, LOCALE)
    labels = {**common, **body}
    used = set()

    def translate(value):
        key = " ".join(value.split())
        if not key:
            return value
        if key not in labels:
            raise ValueError(f"{LOCALE} missing home label: {key!r}")
        used.add(key)
        leading = len(value) - len(value.lstrip())
        return value[:leading] + labels[key] + value[len(value.rstrip()):]

    for root in doc.xpath("//main|//title|//meta[@name='description' or @property='og:title' or @property='og:description']"):
        for node in root.iter():
            if not isinstance(node.tag, str) or node.tag in {"script", "style", "code", "pre"}:
                continue
            for attribute in ("aria-label", "title", "placeholder", "content"):
                if attribute in node.attrib:
                    node.set(attribute, translate(node.get(attribute)))
            if node.text:
                node.text = translate(node.text)
            if node is not root and node.tail:
                node.tail = translate(node.tail)
    if set(body) != used & set(body):
        raise ValueError(f"Unused home labels: {sorted(set(body) - used)}")

    # Existing equivalent destination routes have not been built yet. Keep all
    # real English destinations usable; do not add this home to any picker or
    # auto-routing until the remaining locale routes exist and pass acceptance.
    for node in doc.xpath("//*[@id='ocf-staging-language']|//script[@data-locale-config]|//meta[@property='og:url']"):
        node.getparent().remove(node)
    for node in doc.xpath("//*[@href or @src]"):
        for attr in ("href", "src"):
            original = node.get(attr)
            if not original or original.startswith(("#", "/", "?")):
                continue
            parsed = urlsplit(original)
            if not parsed.scheme and not parsed.netloc:
                node.set(attr, "../" + original)
                if node.tag == "a":
                    node.set("hreflang", "en-US")
    robots, = doc.xpath("//meta[@name='robots']")
    robots.set("content", "noindex,nofollow,noarchive")
    doc.set("lang", LOCALE)
    doc.set("data-ocf-private-preview", "pt-br-home")
    return html.tostring(doc, encoding="utf-8", doctype="<!doctype html>") + b"\n"


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--english-site", type=Path, required=True)
    p.add_argument("--output", type=Path, required=True)
    args = p.parse_args()
    if args.output.exists() or args.output.resolve().is_relative_to(args.english_site.resolve()):
        raise ValueError("Expected a new isolated output directory outside the input site")
    source = (args.english_site / "index.html").read_bytes()
    candidate = render(source)
    folder = args.output / "pt-br"
    folder.mkdir(parents=True)
    (folder / "index.html").write_bytes(candidate)
    (args.output / "robots.txt").write_text("User-agent: *\nDisallow: /\n", encoding="utf-8")
    print(json.dumps({
        "mode": "private home composition only; do not deploy",
        "path": "/pt-br/",
        "english_sha256": sha256(source).hexdigest(),
        "core_terms_revision": CORE_SOURCE,
        "preview_sha256": sha256(candidate).hexdigest(),
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
