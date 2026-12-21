"""Compile presentation-only Smart Play labels; never rewrite media or settings IDs."""
import json
from pathlib import Path
import re

ROOT = Path(".")
LOCALE = "es"
SOURCE = ROOT/"assets/js/smart-play/player.js"
COPY = ROOT/f"tools/locales/{LOCALE}-smart-play-ui.json"
TARGET = ROOT/f"{LOCALE}/assets/ui/smart-player.js"
PREFIX = "/ocf-website-staging/"


def render():
    copy = json.loads(COPY.read_bytes())
    code = SOURCE.read_text()
    for source, target in copy.items():
        if source == target:
            continue
        # Source text is replaced only as an entire JavaScript literal.
        patterns = ("'"+source+"'", json.dumps(source,ensure_ascii=False))
        found=0
        for pattern in patterns:
            found += code.count(pattern)
            code=code.replace(pattern,json.dumps(target,ensure_ascii=False))
        if not found:
            raise ValueError(f"Smart Play label changed: {source}")
    code=code.replace("opts.find(o=>o.control===b.control)?.name||b.control",
                      "catalog[b.control]?.[0]||b.control")
    code=code.replace("labeled(row.name,select)", "labeled(catalog[row.control]?.[0]||row.name,select)")
    TARGET.write_text(code)
    counts = {"en": 0, "es": 0}
    for path in ROOT.rglob("index.html"):
        body = path.read_text()
        if "data-ocf-smart-play" not in body:
            continue
        locale = LOCALE if path.parts[0] == LOCALE else "en"
        body, n = re.subn(
            r'src="[^"]*smart-play/bootstrap\.js\?v=[a-z0-9-]+"',
            'src="'+PREFIX+'assets/js/smart-play/bootstrap.js?v=scope-1"', body,
        )
        if not n:
            raise ValueError(f"Missing Smart Play loader: {path}")
        body = re.sub(
            r'(ocf-smart-worker\.mjs)\?v=[a-z0-9-]+',r'\1?v=scope-1',body,
        )
        if locale == LOCALE:
            body, n = re.subn(
                r'src="[^"]*(?:smart-play/player\.js|assets/ui/smart-player\.js)\?v=[a-z0-9-]+"',
                'src="'+PREFIX+f'{LOCALE}/assets/ui/smart-player.js?v=es-ui-1"', body,
            )
            if not n:
                raise ValueError(f"Missing Smart Play UI script: {path}")
        path.write_text(body)
        counts[locale]+=1
    print(counts)


if __name__ == "__main__":
    render()
