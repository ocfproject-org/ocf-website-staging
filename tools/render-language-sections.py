"""Validate registered same-page sections and embed them into existing route configs."""

from html import escape, unescape
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parent.parent
REGISTRY = ROOT / "tools/locale-sections.json"
PREFIX = "/ocf-website-staging/"
SCRIPT = re.compile(r"<script\b[^>]*\bdata-locale-config=(?P<q>['\"])(?P<data>.*?)(?P=q)[^>]*>")
ID = re.compile(r"[a-z][a-z0-9-]*")


class Anchors(HTMLParser):
    def __init__(self, page):
        super().__init__()
        self.ids = []
        self.feed(page)

    def handle_starttag(self, tag, attrs):
        self.ids.extend(value for key, value in attrs if key == "id")


def read(path):
    source = path.read_bytes().decode("utf-8")
    matches = list(SCRIPT.finditer(source))
    if len(matches) != 1:
        raise ValueError(f"{path}: expected exactly one locale route config")
    return source, matches[0], json.loads(unescape(matches[0]["data"]))


def project():
    for route, sections in json.loads(REGISTRY.read_text(encoding="utf-8")).items():
        if not sections or not ID.fullmatch(route):
            raise ValueError(f"Invalid registered route {route!r}")
        _, _, baseline = read(ROOT / route / "index.html")
        pages = {}
        for locale, target in baseline["targets"].items():
            url = urlsplit(target)
            if url.netloc or url.query or url.fragment or not url.path.startswith(PREFIX):
                raise ValueError(f"{route}/{locale}: target must be a local staging route")
            tail = url.path.removeprefix(PREFIX)
            if ".." in Path(tail).parts or Path(tail).name != route:
                raise ValueError(f"{route}/{locale}: target does not match registered route")
            path = ROOT / tail / "index.html"
            text, script, config = read(path)
            if config["current"] != locale or config["targets"] != baseline["targets"]:
                raise ValueError(f"{route}/{locale}: route identity does not match")
            pages[locale] = (path, text, script, config, Anchors(text).ids)
        used = set()
        for name, section in sections.items():
            anchors = section["anchors"]
            fallbacks = section["fallbacks"]
            if len(anchors) < 2 or anchors.keys() & fallbacks.keys():
                raise ValueError(f"{name}: need distinct exact targets and non-source fallbacks")
            if anchors.keys() | fallbacks.keys() != pages.keys():
                raise ValueError(f"{name}: each equivalent locale needs a target or fallback")
            for locale, anchor in (anchors | fallbacks).items():
                if not ID.fullmatch(anchor) or pages[locale][4].count(anchor) != 1:
                    raise ValueError(f"{name}: expected exactly one #{anchor} in {locale}")
            for item in anchors.items():
                if item in used:
                    raise ValueError(f"{name}: ambiguous source section for {item}")
                used.add(item)
        for path, text, script, config, _ in pages.values():
            config["sections"] = sections
            data = escape(json.dumps(config, separators=(",", ":")), quote=True)
            tag = script[0]
            start, end = script.span("data")
            offset = script.start()
            updated = tag[: start - offset] + data + tag[end - offset :]
            updated = re.sub(r"(?<=/staging-language\.js\?v=)[12](?=\")", "2", updated)
            yield path, text, text[: script.start()] + updated + text[script.end() :]


if __name__ == "__main__":
    for path, original, generated in project():
        if "--check" in sys.argv:
            if original != generated:
                raise SystemExit(f"Stale generated section routing: {path.relative_to(ROOT)}")
        elif original != generated:
            path.write_bytes(generated.encode("utf-8"))
