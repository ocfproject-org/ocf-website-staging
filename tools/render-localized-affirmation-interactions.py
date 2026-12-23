"""Apply or check the reviewed ES/PT-BR practice interaction correction.

Run after render-localized-affirmation-labels.py and the admitted Morning
projection, on the exact reviewed pre-correction files. No English, data,
catalog, link destination or release changes.
"""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PLAN = ROOT / "tools/locales/affirmation-interactions.json"
LOCALES = ("es", "pt-br")
EXPECTED = {
    f"{locale}/{view}/index.html"
    for locale in LOCALES for view in ("affirmations", "my-morning")
} | {
    f"{locale}/practice-assets/js/affirmations-{locale}.js"
    for locale in LOCALES
}


def project(root, plan, *, check=False):
    if plan["schema"] != 1 or set(plan["files"]) != EXPECTED:
        raise ValueError("The exact six localized practice paths are required")
    updates = {}
    for name, replacements in plan["files"].items():
        source = root / name
        if not source.is_file() or source.is_symlink():
            raise ValueError(f"Unexpected source path: {name}")
        original = source.read_bytes()
        data = original
        for edit in replacements:
            before, after = edit["before"].encode(), edit["after"].encode()
            expected = edit["count"]
            if not before or not after or not isinstance(expected, int) or expected < 1:
                raise ValueError(f"Invalid correction: {name}")
            if check:
                if before in data or data.count(after) < expected:
                    raise ValueError(f"Correction absent or stale: {name}")
            else:
                if data.count(before) != expected:
                    raise ValueError(f"Precondition mismatch: {name}")
                data = data.replace(before, after)
        if not check:
            updates[source] = data
    # Validate every reviewed input before writing any result.
    for source, data in updates.items():
        source.write_bytes(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    project(ROOT, json.loads(PLAN.read_bytes()), check=args.check)


if __name__ == "__main__":
    main()
