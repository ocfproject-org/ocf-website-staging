"""Apply source-bound Portuguese install guidance without altering download targets."""
from site_chrome import dictionary


def translate_main(doc, labels):
    missing = set()
    used = set()

    def translate(value):
        key = " ".join(value.split())
        if not key:
            return value
        if key not in labels:
            missing.add(key)
            return value
        used.add(key)
        return value[:len(value) - len(value.lstrip())] + labels[key] + value[len(value.rstrip()):]

    main, = doc.xpath("//main")
    for node in main.iter():
        if not isinstance(node.tag, str):
            continue
        if node.tag not in {"code", "pre", "script", "style"}:
            if node.text:
                node.text = translate(node.text)
            if node.get("aria-label"):
                node.set("aria-label", translate(node.get("aria-label")))
        if node is not main and node.tail:
            node.tail = translate(node.tail)
    if missing or labels.keys() - used:
        raise ValueError(f"Portuguese page text drift: missing={sorted(missing)}, stale={sorted(labels.keys() - used)}")

    return main


def translate_native_apps(doc, labels_path):
    main = translate_main(doc, dictionary(labels_path))
    heading, = main.xpath(".//h1")
    name = heading.text_content()
    title, = doc.xpath("//title")
    title.text = name + " — OCF"
    for node in doc.xpath("//meta[@property='og:title']"):
        node.set("content", title.text)
    for node in doc.xpath("//meta[@name='description' or @property='og:description']"):
        node.set("content", "Baixe e instale as versões de prévia do OCF. Veja os requisitos e preserve seus dados ao atualizar.")
    return doc
