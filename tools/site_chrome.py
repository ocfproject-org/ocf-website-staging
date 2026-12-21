"""Project static shared chrome onto an existing locale page, without publishing it.

This intentionally does not generate routes, enable a locale, translate page
bodies or touch runtime strings. Call after building the locale's shared shell
and before generating its language routing. The command audits an existing
source tree in memory; it cannot write a partially translated site.
"""
import argparse
from collections import Counter
import json
from pathlib import Path
import re

from lxml import html

ROOT_SELECTOR = (
    "//header[contains(concat(' ',normalize-space(@class),' '),' site-header ')]"
    "|//footer[@id='site-footer']|//dialog[@id='preferences']"
)
ATTRIBUTES = ("aria-label", "title", "placeholder")


def dictionary(path):
    result = {}
    for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line:
            continue
        source, target = line.split("\t")
        if not source or not target or source in result:
            raise ValueError(f"{path}:{number}: blank or duplicate chrome label")
        result[source] = target
    return result


def _ignored(element):
    return any(
        not isinstance(node.tag, str)
        or node.tag in {"script", "style", "code", "pre"}
        or node.get("id") == "ocf-staging-language"
        for node in (element, *element.iterancestors())
    )


def project_chrome(document, labels, locale):
    """Translate only known labels while retaining tree, controls, and IDs.

    Unknown source labels fail the projection; a caller must discard the
    temporary locale document and add translations rather than ship fallback.
    """
    found = Counter()
    missing = set()

    def translate(value):
        key = " ".join(value.split())
        if not key:
            return value
        if key in labels:
            target = labels[key]
        elif locale == "pt-BR" and (
            pinned := re.fullmatch(r"Canonical OCF source at ([a-f0-9]{12})", key)
        ):
            target = f"Fonte canônica do OCF na revisão {pinned[1]}"
        else:
            missing.add(key)
            return value
        found[key] += 1
        leading = len(value) - len(value.lstrip())
        return value[:leading] + target + value[len(value.rstrip()):]

    for root in document.xpath(ROOT_SELECTOR):
        for element in root.iter():
            if _ignored(element):
                continue
            if element.text:
                element.text = translate(element.text)
            if element is not root and element.tail:
                element.tail = translate(element.tail)
            for key in ATTRIBUTES:
                if key in element.attrib:
                    element.set(key, translate(element.attrib[key]))
    if missing:
        raise ValueError(f"{locale} missing shared chrome labels: {sorted(missing)}")
    return found


def audit(source, locale, labels):
    counters = Counter()
    paths = []
    for page in sorted(source.rglob("index.html")):
        relative = page.relative_to(source)
        if relative.parts[0] in {"tools", "es", "pt-br"}:
            continue
        document = html.document_fromstring(
            page.read_bytes(), parser=html.HTMLParser(encoding="utf-8")
        )
        try:
            counts = project_chrome(document, labels, locale)
        except ValueError as error:
            raise ValueError(f"{relative}: {error}") from error
        if counts:
            paths.append(relative.as_posix())
            counters.update(counts)
    if not paths:
        raise ValueError("No shared website chrome found")
    return {
        "locale": locale,
        "mode": "in-memory static chrome audit; not deployable",
        "pages": len(paths),
        "routes": paths,
        "distinct_labels": len(counters),
        "label_occurrences": sum(counters.values()),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--locale", default="pt-BR", choices=("pt-BR",))
    args = parser.parse_args()
    labels = dictionary(
        Path(__file__).parent / "locales" / f"{args.locale}-site-chrome.tsv"
    )
    print(json.dumps(audit(args.source, args.locale, labels), ensure_ascii=False, indent=2))
