"""Project localized browser metadata and public category labels, never stored data."""
import json
from pathlib import Path
import re

from lxml import html

ROOT = Path(__file__).resolve().parent.parent
TEXT = "Affirmations — OCF", "My Morning — OCF"


def replace_once(data, old, new):
    if data.count(old) != 1:
        raise ValueError(f"Expected reviewed runtime source once: {old}")
    return data.replace(old, new, 1)


def pages(home, copy, locale):
    for route, old, title, description in zip(("affirmations", "my-morning"), TEXT, copy["titles"], copy["descriptions"], strict=True):
        file = home / route / "index.html"
        doc = html.document_fromstring(file.read_bytes(), parser=html.HTMLParser(encoding="utf-8"))
        title_node, = doc.xpath("//title")
        if title_node.text != old:
            raise ValueError(f"{locale}/{route}: metadata changed")
        title_node.text = title
        meta, = doc.xpath("//meta[@property='og:title']")
        meta.set("content", title)
        for node in doc.xpath("//meta[@name='description' or @property='og:description']"):
            node.set("content", description)
        for node in doc.xpath("//script[contains(@src,'-preview-affirmations.js') or contains(@src, 'affirmations-" + locale + ".js')]"):
            node.set("src", node.get("src").split("?")[0] + "?v=locale-categories-1")
        file.write_bytes(html.tostring(doc, encoding="utf-8", doctype="<!doctype html>") + b"\n")


def runtime(home, copy, locale):
    assets = home / "practice-assets/js"
    model = (assets / "affirmations-data.js").read_text()
    ids = re.findall(r"^\s+\['([a-z-]+)', '", model, re.M)
    if list(copy["categories"]) != ids:
        raise ValueError(f"{locale}: canonical category keys/order changed")
    bundle = assets / f"{locale}-preview-affirmations.js"
    action, old = bundle.read_text().split("=", 1)
    pack = json.loads(old.rstrip().removesuffix(";"))
    if "categories" in pack or len(pack["lines"]) != 783:
        raise ValueError(f"{locale}: reviewed pack baseline does not match")
    pack["categories"] = copy["categories"]
    bundle.write_text(action + "=" + json.dumps(pack, ensure_ascii=False, separators=(",", ":")) + ";\n")
    f = assets / f"affirmations-{locale}.js"
    script = f.read_text()
    script = replace_once(script, "  let displayLines=data.lines;", """  let displayLines=data.lines;
  let categories=data.categories;
  if (pack!==undefined) {
    const keys=Object.keys(data.categories);
    if (!pack.categories || Object.keys(pack.categories).length!==keys.length ||
        keys.some(key=>!Object.hasOwn(pack.categories,key) ||
          typeof pack.categories[key]!=='string' || !pack.categories[key].trim()))
      throw Error('Invalid affirmation category display labels.');
    categories=pack.categories;
  }""")
    script = script.replace("Object.entries(data.categories)", "Object.entries(categories)").replace("data.categories[item.category]", "categories[item.category]")
    script = replace_once(script, "    const add=root.querySelector('[data-affirmation-add]');", """    // The URL may select an existing public category ID only. Never write
    // private search text, lines, favorites or draft state to a URL.
    const categoryFromUrl=()=>{
      const slug=new URLSearchParams(location.search).get('category');
      if(category) category.value=slug && Object.hasOwn(data.categories,slug) ? slug : '';
    };
    const add=root.querySelector('[data-affirmation-add]');""")
    script = replace_once(script, "    const favoriteLabel=", "    categoryFromUrl();\n    const favoriteLabel=")
    script = replace_once(script, "if(dialog.open)close();render();});window.addEventListener('pageshow'",
                          "if(dialog.open)close();categoryFromUrl();visible=PAGE;render();});window.addEventListener('pageshow'")
    for english, localized in copy["messages"].items():
        if "${" in english:
            script = replace_once(script, "`" + english + "`", "`" + localized + "`")
        else:
            script = replace_once(script, "'" + english + "'", "'" + localized.replace("'", "\\'") + "'")
    f.write_text(script)


if __name__ == "__main__":
    values = json.loads((ROOT / "tools/locales/affirmation-display.json").read_bytes())
    for locale, copy in values.items():
        runtime(ROOT / locale, copy, locale)
        pages(ROOT / locale, copy, locale)
