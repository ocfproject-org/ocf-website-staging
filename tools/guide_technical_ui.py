"""Project technical lifecycle copy owned by the localized function source."""
import argparse
import json
from pathlib import Path
import re

from lxml import html
import yaml

SOURCE_LABELS = {
    "Learned capability / readiness": "capability",
    "Lasting baseline / retained effect": "baseline",
    "Individual invocation / application": "application",
    "Conditional response episode": "episode",
}


def localize_guidance(doc, row, copy):
    behavior, = doc.xpath("//*[@id='behavior']/parent::*")
    paragraph, = behavior.xpath(".//div[@class='technical-popover']/p")
    function_id = row["function_id"]
    lifecycle = row.get("lifecycle") or {}
    old = re.fullmatch(
        r"Activation: (\w+)\. Persistence described by the practice: (\w+)\.", paragraph.text
    )
    if old:
        assert (old[1], old[2]) == (lifecycle["activation"], lifecycle["persistence"]), function_id
    paragraph.text = copy["template"].format(
        activation=copy["activation"][lifecycle["activation"]],
        persistence=copy["persistence"][lifecycle["persistence"]],
    )
    scope_ids = {**SOURCE_LABELS, **{label: key for key, label in copy["label"].items()}}
    scopes = lifecycle.get("scopes") or {}
    seen = set()
    for element in behavior.xpath("./following-sibling::ul[1]/li[strong]"):
        strong, = element.xpath("./strong")
        key = scope_ids.get(strong.text)
        if key is None:
            continue
        assert key not in seen and key in scopes, (function_id, key)
        seen.add(key)
        scope = scopes[key]
        source = re.fullmatch(r" — (\w+): (.+)", strong.tail or "", flags=re.S)
        assert source, (function_id, key)
        assert source[1] in (scope["persistence"],copy["persistence"][scope["persistence"]])
        described = row.get("metadata_entries", {}).get(scope.get("description_key"))
        fallback = copy["unprojected_scope_text"].get(function_id, {}).get(key)
        assert described or fallback, (function_id, key)
        exact = described["text"] if described else fallback
        assert exact
        strong.text = copy["label"][key]
        strong.tail = f" — {copy['persistence'][scope['persistence']]}: {exact}"
    assert seen == set(scopes), (function_id, seen, set(scopes))
    return len(seen)


def apply(root, core):
    rows = {row["function_id"]: row for p in (core/"locales/es").glob("OCF-*.yaml")
            if (row := yaml.safe_load(p.read_bytes()))}
    copy = json.loads((root/"tools/locales/es-guide-technical.json").read_bytes())
    guides = sorted((root/"es/functions").glob("OCF-*/index.html"))
    assert len(guides) == len(rows) == 59
    total = 0
    for guide in guides:
        doc = html.document_fromstring(guide.read_bytes(), parser=html.HTMLParser(encoding="utf-8"))
        total += localize_guidance(doc, rows[guide.parent.name], copy)
        guide.write_bytes(html.tostring(doc, encoding="utf-8", doctype="<!doctype html>") + b"\n")
    assert total == 73, total
    print(f"{len(guides)} Spanish technical summaries and {total} canonical scope entries")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("core", type=Path)
    apply(Path("."), p.parse_args().core)
