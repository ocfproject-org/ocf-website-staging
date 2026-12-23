"""Apply/check exact shared ES/PT-BR Preferences, backup and learned copy.

The 179 route inventory is complete for the pinned source. The standalone
Spanish stereo tool has no shared backup. No English or storage paths change.
"""
import argparse
from collections import Counter
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
PLAN = ROOT / "tools/locales/shared-preferences-runtime.json"
ASSETS = {
    "es/practice-assets/js/preferences-backup-es.js",
    "pt-br/practice-assets/js/preferences-backup-pt-br.js",
    "es/practice-assets/js/learned-es.js", "pt-br/assets/learned-ui.js",
    "es/assets/ui/editions.js", "pt-br/assets/download-editions.js",
    "pt-br/assets/docs.js", "pt-br/assets/listening-docs.js",
}


def project(root, plan, *, check=False):
    if plan["schema"] != 1 or set(plan["assets"]) != ASSETS:
        raise ValueError("Unexpected localized runtime inventory")
    routes = plan["routes"]
    if Counter(name.split("/")[0] for name in routes) != {"es": 89, "pt-br": 90}:
        raise ValueError("Unexpected shared backup route inventory")
    actual = {
        path.relative_to(root).as_posix()
        for locale in ("es", "pt-br")
        for path in (root / locale).rglob("index.html")
    }
    if actual != set(routes) | {"es/listening/stereo-check/index.html"}:
        raise ValueError("The reviewed localized route inventory changed")
    updates = {}
    for name, replacements in (plan["assets"] | routes).items():
        source = root / name
        if not source.is_file() or source.is_symlink():
            raise ValueError(f"Unexpected source path: {name}")
        actual = source.read_bytes()
        data = (subprocess.check_output(['git', '-C', root, 'show', f"{plan['base']}:{name}"])
                if check else actual)
        for edit in replacements:
            before, after = edit["before"].encode(), edit["after"].encode()
            count = edit["count"]
            if not before or not after or type(count) is not int or count < 1:
                raise ValueError(f"Invalid reviewed correction: {name}")
            if data.count(before) != count:
                raise ValueError(f"Precondition mismatch: {name}: {before[:80]!r}")
            data = data.replace(before, after)
        if check:
            if data != actual:
                raise ValueError(f"Reviewed runtime or route does not reproduce: {name}")
        else:
            updates[source] = data
    for source, data in updates.items():
        source.write_bytes(data)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    project(ROOT, json.loads(PLAN.read_bytes()), check=args.check)
