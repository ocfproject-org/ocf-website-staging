"""Source-bound Quick Reference, relationship edges, and historical names."""
from collections import Counter
import re

from lxml import etree

from pt_br_browse import CATEGORIES, element_copy, labels

ROUTES = ("quick-reference/", "relationships/", "historical-names/")
FID = re.compile(r"/functions/(OCF-[A-Z]+-\d{3})/")


def one(node, xpath):
    match, = node.xpath(xpath)
    return match


def present(item, field):
    value = item[field]["text"]
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"Missing canonical {field}")
    return value


def build_reference(doc, route, rows, commands):
    english = {fid:row[0] for fid,row in rows["en-US"].items()}
    pt = {fid:row[0] for fid,row in rows["pt-BR"].items()}
    main = one(doc, "//main")
    copy = labels("site-chrome") | labels("home") | labels("browse") | labels("reference-ui")
    totals = Counter()
    source_cues = {tr.get("data-learned-id"): [leaf.text_content() for leaf in tr.xpath("./td[1]/ul/li/strong")]
                   for tr in main.xpath(".//*[@data-reference-row]")}
    originals = [(node,node.text) for node in main.xpath(".//*[@class='historical-name-text']")]
    element_copy(main, copy)
    for node, source in originals:
        node.text = source
    for breadcrumb in doc.xpath("//nav[contains(@class,'breadcrumbs')]"):
        element_copy(breadcrumb, copy)
    if route == "quick-reference/":
        seen = set()
        heading = one(main, ".//h1")
        note = etree.Element("p")
        note.text = "Comandos em português do Brasil, em tradução provisória. As gravações oficiais continuam em inglês e usam os comandos ensinados na edição original."
        heading.addnext(note)
        for tr in main.xpath(".//*[@data-reference-row]"):
            fid = tr.get("data-learned-id")
            if fid in seen or fid not in pt:
                raise ValueError(f"Duplicate or unknown reference entry: {fid}")
            seen.add(fid)
            row = pt[fid]
            name, desc = present(row,"title"), present(row,"description")
            one(tr,"./th/a").text = name
            category = one(tr,"./th/span[@class='category-chip']")
            category.text = CATEGORIES[tr.get("data-category").split()[0]]
            one(tr,"./td[2]").text = desc
            command_by_spoken = {present(c,"spoken_cue").casefold():c["command_id"] for c in commands(english[fid])}
            commands_pt = {c["command_id"]:c for c in commands(row)}
            resolved = set()
            for leaf, source_cue in zip(tr.xpath("./td[1]/ul/li/strong"), source_cues[fid], strict=True):
                ident = command_by_spoken[source_cue.casefold()]
                if ident in resolved:
                    raise ValueError(f"Duplicate reference command: {ident}")
                resolved.add(ident)
                leaf.text = present(commands_pt[ident],"spoken_cue")
                totals["quick_reference_cues"] += 1
            missing = commands_pt.keys() - resolved
            if fid == "OCF-FND-001" and missing == {"OCF-CMD-FND-001-ACCESS-CLOSE"}:
                # The pinned locale includes the documented closing command
                # omitted by the older English public Quick Reference.
                item = etree.SubElement(one(tr,"./td[1]/ul"), "li")
                role = etree.SubElement(item,"span",attrib={"class":"cue-role"})
                role.text = "Fechamento (prévia)"
                role.tail = " "
                cite = etree.SubElement(item,"strong")
                cite.text = present(commands_pt[next(iter(missing))],"spoken_cue")
                cite.tail = " · "
                link = etree.SubElement(item,"a",
                    href="../functions/OCF-FND-001/#guia-transcricao-pt-br")
                link.text = "Ver a transcrição em português"
                totals["quick_reference_cues"] += 1
            elif missing:
                raise ValueError(f"Incomplete localized command coverage: {fid}: {sorted(missing)}")
            uses = [value.get("text", "") if isinstance(value,dict) else value
                    for value in row.get("common_uses",[])]
            tr.set("data-search", " ".join((fid,name,desc,*uses,*(present(c,"spoken_cue") for c in commands_pt.values()))))
            totals["quick_reference_rows"] += 1
        for option in main.xpath(".//*[@data-reference-category]/option[@value]"):
            if option.get("value") in CATEGORIES:
                option.text = CATEGORIES[option.get("value")]
        for cell in main.xpath(".//*[@data-label]"):
            old = cell.get("data-label")
            if old in copy:
                cell.set("data-label",copy[old])
        if seen != pt.keys() or totals != {"quick_reference_rows":59,"quick_reference_cues":74}:
            raise ValueError(f"Reference inventory mismatch: {totals}")
    elif route == "relationships/":
        pairs = {}
        for source, row in pt.items():
            for group in row.get("relationships",{}).values():
                if not isinstance(group,list):
                    continue
                for entry in group:
                    if not entry.get("function_id"):
                        continue
                    edge = (source,entry["function_id"])
                    if edge in pairs:
                        raise ValueError(f"Duplicate relationship edge: {edge}")
                    pairs[edge] = present(entry,"description")
        used = set()
        for card in main.xpath(".//article[contains(@class,'relationship-card')]"):
            left,right = card.xpath("./h3/a")
            link_ids = tuple(FID.search(a.get("href")).group(1) for a in (left,right))
            if link_ids in used:
                raise ValueError(f"Duplicate public relationship: {link_ids}")
            used.add(link_ids)
            left.text,right.text = (present(pt[fid],"title") for fid in link_ids)
            one(card,"./p[@class='eyebrow']").text = "A partir de " + link_ids[0]
            one(card,"./p[not(@class)]").text = pairs[link_ids]
        if len(used) != 34:
            raise ValueError(f"Relationships inventory changed: {len(used)}")
        totals["relationship_edges"] = len(used)
    elif route == "historical-names/":
        for row in main.xpath(".//*[@data-historical-name-entry]"):
            one(row,"./h2/a").text = present(pt[row.get("data-function-id")],"title")
            for historical in row.xpath(".//*[@class='historical-name-text']"):
                historical.set("lang","en-US")
                totals["historical_original_names"] += 1
            totals["historical_entries"] += 1
        if totals["historical_entries"] != 32:
            raise ValueError(f"Historical source inventory changed: {totals}")
    else:
        raise ValueError(f"Unsupported reference route: {route}")
    heading = one(main,".//h1").text_content()
    one(doc,"//title").text = heading + " — OCF"
    for meta in doc.xpath("//meta[@property='og:title']"):
        meta.set("content",heading + " — OCF")
    intro = one(main, ".//article[contains(@class,'docs-content')]")
    opening = intro.xpath("./p[not(@class)]")
    if opening:
        for meta in doc.xpath("//meta[@name='description' or @property='og:description']"):
            meta.set("content", opening[0].text_content())
    return totals
