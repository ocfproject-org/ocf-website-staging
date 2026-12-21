"""Generate a Portuguese presentation-only copy of the pinned Smart Play client."""
from hashlib import sha256
import json
from pathlib import Path

SOURCE = "assets/js/smart-play/player.js"
PIN = "c450c632bca1ab9da03e32e0d1e1b861734fe6d7a179d079699c85f762c4815e"
LABELS = Path(__file__).with_name("locales") / "pt-BR-smart-play.json"


def project(english, localized, prefix):
    raw = (english / SOURCE).read_bytes()
    if sha256(raw).hexdigest() != PIN:
        raise ValueError("Reconcile Portuguese Smart Play copy with the current shared client")
    code = raw.decode("utf-8")
    for source, target in json.loads(LABELS.read_bytes()).items():
        choices = ("'" + source + "'", json.dumps(source, ensure_ascii=False))
        if not any(x in code for x in choices):
            raise ValueError(f"Smart Play label missing in shared source: {source}")
        for expr in choices:
            code = code.replace(expr, json.dumps(target, ensure_ascii=False))
    for old, new in (
        ("opts.find(o=>o.control===b.control)?.name||b.control", "catalog[b.control]?.[0]||b.control"),
        ("labeled(row.name,select)", "labeled(catalog[row.control]?.[0]||row.name,select)"),
    ):
        if code.count(old) != 1:
            raise ValueError("Shared Smart Play display binding changed")
        code = code.replace(old, new)
    (localized / "assets/smart-play-ui.js").write_text(code, encoding="utf-8")
    # Exactly one player on a localized shared-shell page. No worker, media,
    # region routing, checksum or application inputs are written or renamed.
    shared = f'{prefix}{SOURCE}?v={PIN[:16]}'
    practice = f'{prefix}pt-br/practice-assets/js/smart-play/player.js?v={PIN[:16]}'
    replacement = prefix + 'pt-br/assets/smart-play-ui.js'
    count = 0
    for page in localized.rglob("index.html"):
        body = page.read_text(encoding="utf-8")
        if 'data-ocf-smart-play' not in body:
            continue
        old = practice if page.parent.name in {'affirmations', 'my-morning'} else shared
        if body.count(old) != 1:
            raise ValueError(f"Unexpected Smart Play client in {page.relative_to(localized)}")
        page.write_text(body.replace(old, replacement, 1), encoding="utf-8")
        count += 1
    if not count:
        raise ValueError("No localized Smart Play entry points")
    return count
