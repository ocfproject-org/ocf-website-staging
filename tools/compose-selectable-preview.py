"""Compose three-language opt-in QA preview; never writes the Pages source tree."""
import argparse
from hashlib import sha256
from html import escape
import json
from pathlib import Path
import re
import shutil

MOUNT = "/ocf-website-staging/"
NAV = re.compile(rb'<nav\b[^>]*\bid="ocf-staging-language"[^>]*>.*?</nav>', re.S)
SCRIPT = re.compile(rb'<script\b[^>]*\bdata-locale-config=[^>]*></script>')
CSS = b'<link rel="stylesheet" href="' + MOUNT.encode() + b'locale-switch-preview.css?v=3">'
PROTECTED = ("catalog.json", "documentation-index.json", "source.json",
             "assets/data/smart-play/registry.json")


def remove_one(pattern, data, *, required=False):
    matches = list(pattern.finditer(data))
    if len(matches) > 1 or (required and not matches):
        raise ValueError(f"Unexpected count for {pattern.pattern!r}: {len(matches)}")
    if not matches:
        return data, None
    m, = matches
    return data[:m.start()] + data[m.end():], (m.start(), m[0])


def insert_picker(original, id, config, targets):
    opts = config["locales"][id]
    locales = config["locales"]
    target_info = {lid: {"home": MOUNT + (x["path"] + "/" if x["path"] else ""),
                         "browserBases": x["browserBases"]} for lid, x in locales.items()}
    attr = escape(json.dumps({"current": id, "fallback": config["default"],
                              "targets": targets, "locales": target_info},
                             ensure_ascii=False, separators=(",", ":")), quote=True)
    control = (
        f'<nav id="ocf-staging-language" aria-label="{opts["label"]}"><details>'
        f'<summary aria-label="{opts["label"]}">{id.split("-")[0].upper()}</summary>'
        f'<div class="ocf-language-panel"><form data-ocf-language-picker="" hidden>'
        f'<label><span>{opts["label"]}</span><select name="language">'
        f'<option value="auto">{opts["automatic"]}</option>'
        + "".join(f'<option value="{key}" lang="{key}">{x["name"]}</option>'
                  for key, x in locales.items())
        + f'</select></label><button type="submit">{opts["apply"]}</button></form><noscript>'
        + "".join(f'<a lang="{key}" href="{targets.get(key, target_info[key]["home"])}">{x["name"]}</a>'
                  for key, x in locales.items())
        + '</noscript></div></details></nav>').encode()
    script = f'<script src="{MOUNT}staging-language.js?v=1" data-locale-config="{attr}"></script>'.encode()
    body, nav_removed = remove_one(NAV, original)
    body, script_removed = remove_one(SCRIPT, body)
    header = body.index(b"</header>", body.index(b'<header class="site-header'))
    head = body.index(b"</head>")
    # Keep the language decision ahead of theme/paint, but after charset.
    charset, = re.finditer(rb'<meta charset="utf-8"[^>]*>', body[:head], re.I)
    changed = body[:header] + control + body[header:]
    changed = changed.replace(b"</head>", CSS + b"</head>", 1)
    changed = changed[:charset.end()] + script + changed[charset.end():]
    restored = changed.replace(script, b"", 1).replace(CSS, b"", 1).replace(control, b"", 1)
    for prior in (script_removed, nav_removed):
        if prior:
            pos, value = prior
            restored = restored[:pos] + value + restored[pos:]
    if restored != original:
        raise ValueError("Page bytes outside language controls changed")
    return changed


def assemble(stage, private, out):
    stage, private, out = (p.resolve() for p in (stage, private, out))
    if out.exists() or any(out.is_relative_to(p) for p in (stage, private)):
        raise ValueError("Output must be a new directory separate from source")
    config = json.loads((stage / "tools/site-locales.json").read_bytes())
    if config["default"] != "en-US" or list(config["locales"]) != ["en-US", "es"]:
        raise ValueError("Unexpected staging locale registry")
    private_locales = config["privateLocales"]
    if list(private_locales) != ["pt-BR"] or private_locales["pt-BR"]["browserBases"]:
        raise ValueError("Portuguese auto-selection requires exact pt-BR only")
    config["locales"].update(private_locales)
    receipt = json.loads((private / "preview-receipt.json").read_bytes())
    ports = {str(p.relative_to(private / "pt-br")).removesuffix("index.html") for p in (private / "pt-br").rglob("index.html")}
    if ports != {r.lstrip("/") for r in receipt["routes"]} or len(ports) != 90 or receipt["publicActivation"]:
        raise ValueError("Expected exact verified 90-route private candidate")
    try:
        shutil.copytree(stage, out, ignore=shutil.ignore_patterns(".git", ".github", "tools"))
        shutil.copytree(private / "pt-br", out / "pt-br")
        shutil.copyfile(stage / "tools/locale-switch-preview.css", out / "locale-switch-preview.css")
        (out / "robots.txt").write_text("User-agent: *\nDisallow: /\n", encoding="utf-8")
        inventory = {}
        for id, entry in config["locales"].items():
            prefix = entry["path"]
            folder = out / prefix
            for page in folder.rglob("index.html"):
                rel = page.relative_to(folder)
                if not prefix and rel.parts[0] in {"es", "pt-br"}:
                    continue
                if b'<header class="site-header' not in page.read_bytes():
                    continue
                route = rel.as_posix().removesuffix("index.html")
                inventory.setdefault(route, {})[id] = page
        if {r for r, pages in inventory.items() if "pt-BR" in pages} != ports - {"experiments/shared-clips-test/"} or any(
                "en-US" not in inventory[r] for r in ports - {"experiments/shared-clips-test/"}):
            raise ValueError("Portuguese routes without exact English template counterparts")
        for pages in inventory.values():
            targets = {id: MOUNT + p.relative_to(out).as_posix().removesuffix("index.html")
                       for id, p in pages.items()}
            for id, page in pages.items():
                page.write_bytes(insert_picker(page.read_bytes(), id, config, targets))
        for name in PROTECTED:
            if (out / name).read_bytes() != (stage / name).read_bytes():
                raise ValueError(f"App-facing contract changed: {name}")
        return {"routes": {id: sum(id in v for v in inventory.values()) for id in config["locales"]},
                "triple_routes": sum(len(v) == 3 for v in inventory.values()),
                "protected": {p: sha256((out / p).read_bytes()).hexdigest() for p in PROTECTED},
                "mount": MOUNT, "publicActivation": False}
    except Exception:
        shutil.rmtree(out)
        raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for flag in ("stage", "private", "out"):
        parser.add_argument("--" + flag, type=Path, required=True)
    print(json.dumps(assemble(**vars(parser.parse_args())), indent=2))
