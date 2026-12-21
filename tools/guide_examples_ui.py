"""Render localized examples and related practice text by canonical function identity."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
from lxml import html
import yaml

ORIGINAL_TITLES = (
    "Are you meant to use the tapes forever?",
    "Can't tell the difference between focus 10 and 12",
    "Has Anyone Else Had Negative Experiences with the Gateway Experience or Encounters with Interdimensional Beings?",
    "How is Focus 10 is different from Focus 12? What makes YOU think you've passed from 10 to 12?",
    "Monroe Institute — Tips for Strengthening, Expanding, and Using Your Biofield with the REBAL",
    "What is Phasing and how can I do it?",
    "What is the issue people seem to have with the Gateway Tapes.",
    "MUST READ FAQ F10: Why You're Not Reaching Focus 10 And How To Do It",
    "“It Came to Me in a Program” Tapping the Muse with Hemi-Sync® and SAM",
)
SCOPES = {"permanent": "permanente", "persistent": "persistente", "temporary": "temporal", "conditional": "condicional"}


def normalize(s):
    return " ".join((s or "").split())


def content(row):
    return row.get("text") if isinstance(row, dict) else row


def function_rows(core, locale):
    return {row["function_id"]: row for p in (core/"locales"/locale).glob("OCF-*.yaml")
            if (row := yaml.safe_load(p.read_bytes()))}


def sources(english, spanish):
    result = {}
    for key, es in spanish.items():
        en = english[key]
        pairs = {}
        a, b = en.get("common_uses", []), es.get("common_uses", [])
        assert len(a) == len(b), key
        for old, new in zip(a, b):
            if isinstance(old,dict) and isinstance(new,dict):
                assert old.get("semantic_id") == new.get("semantic_id"), key
            s, t = normalize(content(old)), normalize(content(new))
            assert s and t, key
            pairs[s] = t
        relations = {}
        for field, old_rows in (en.get("relationships") or {}).items():
            new_rows = (es.get("relationships") or {}).get(field, [])
            by_id = {r.get("function_id"):r for r in new_rows if isinstance(r,dict)}
            for old in old_rows if isinstance(old_rows,list) else ():
                if not isinstance(old,dict) or old.get("function_id") not in by_id:
                    continue
                new = by_id[old["function_id"]]
                left = normalize(content(old.get("description")))
                right = normalize(content(new.get("description")))
                if left and right:
                    relations[left] = right
        result[key] = pairs, relations
    return result


INLINE_COPY = {
    "Optional:": "Opcional:",
    "Access to Energy": "Acceso a la energía",
    "Energy Ball": "Esfera de energía",
    "Travel:": "Viajes:",
    "Healing intention:": "Intención de recuperación:",
    "Feeling protected:": "Sensación de protección:",
    "REBAL practice tips by Allyn Evans": "Consejos de Allyn Evans para practicar REBAL",
}


def replace_text(node, translated, inline_copy=None):
    inline_copy = INLINE_COPY if inline_copy is None else inline_copy
    remaining = translated
    last = None
    for child in node:
        inline = normalize(child.text_content())
        if not inline:
            raise ValueError("Unexpected empty inline element")
        localized = inline_copy.get(inline, inline)
        if localized != inline:
            if len(child):
                raise ValueError("Nested inline localization needs a structural rule")
            child.text = localized
        before, found, remaining = remaining.partition(localized)
        if not found:
            raise ValueError(f"Cannot preserve linked inline text {inline!r} while translating")
        if last is None:
            node.text = before
        else:
            last.tail = before
        last = child
    if last is None:
        node.text = translated
    else:
        last.tail = remaining


def apply_guide(doc, pairs, relations, stats, editorial):
    section = doc.xpath("//details[@class='discovery-details'][summary='Ejemplos de uso habitual']")
    if section:
        examples, = section
        known = set(pairs.values()) | set(editorial.values())
        for node in examples.xpath("./ul/li"):
            text = normalize(node.text_content())
            if text not in known:
                localized = pairs.get(text) or editorial.get(sha256(text.encode()).hexdigest()[:12])
                assert localized, text
                replace_text(node,localized)
            stats["examples"]+=1
    for node in doc.xpath("//main//*[self::p or self::li]"):
        text = normalize(node.text_content())
        if text in relations:
            replace_text(node,relations[text])
            stats["related"]+=1
    for node in doc.xpath("//p[@class='scope-note']"):
        m=re.fullmatch(r"Command scope: (\w+)",normalize(node.text_content()))
        if m:
            node.text="Alcance del comando: "+SCOPES[m[1]]
            stats["scopes"]+=1


def apply(root,core):
    table=sources(function_rows(core,"en-US"),function_rows(core,"es"))
    copy=dict(line.split("\t",1) for line in (root/"tools/locales/es-editorial-residue.tsv").read_text().splitlines())
    stats=Counter()
    for path in sorted((root/"es").rglob("index.html")):
        initial=path.read_bytes()
        doc=html.document_fromstring(initial,parser=html.HTMLParser(encoding="utf-8"))
        if path.parent.name in table:
            apply_guide(doc,*table[path.parent.name],stats,copy)
        for node in doc.xpath("//main//*[self::p or self::li or self::summary or self::h3]"):
            text=normalize(node.text_content())
            key=sha256(text.encode()).hexdigest()[:12]
            if key in copy:
                replace_text(node,copy[key])
                stats["editorial"]+=1
        for a in doc.xpath("//main//a[not(@lang)]"):
            if normalize(a.text_content()) in ORIGINAL_TITLES:
                a.set("lang","en")
                stats["source_titles"]+=1
        after=html.tostring(doc,encoding="utf-8",doctype="<!doctype html>")+b"\n"
        if initial!=after:
            path.write_bytes(after)
    index_path=root/"es/documentation-index.json"
    index=json.loads(index_path.read_bytes())
    for row in index["functions"]:
        pairs,_=table[row["function_id"]]
        if "examples" in row:
            row["examples"]=[pairs.get(normalize(v),v) for v in row["examples"]]
    index_path.write_text(json.dumps(index,ensure_ascii=False,separators=(",",":"))+"\n")
    print(dict(stats))


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("core",type=Path)
    apply(Path("."),p.parse_args().core)
