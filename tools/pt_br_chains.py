"""Display all canonical original chain steps and select their locale cues by ID."""
from hashlib import sha256
import re

from lxml import etree

from pt_br_browse import element_copy, labels
from pt_br_reference import one, present

ROUTES = ("function-chains/", "practice-chains/")
PIN = "7b11960f16ea49ae9f3f7829e2daef03743c53caefe9682230e339604039350f"
FUNCTION = re.compile(r"/functions/(OCF-[A-Z]+-\d{3})/")


def fid(href):
    result = FUNCTION.search(href or "")
    if not result:
        raise ValueError(f"Missing canonical function ID in {href}")
    return result[1]


def all_commands(item):
    return {row["command_id"]:present(row,"spoken_cue")
            for row in [item["activation"],*item.get("secondary_commands",[])] if row.get("spoken_cue")}


def build_chains(doc, route, rows):
    english = {key:item[0] for key,item in rows["en-US"].items()}
    portuguese = {key:item[0] for key,item in rows["pt-BR"].items()}
    main = one(doc, "//main")
    ui = labels("site-chrome") | labels("home") | labels("browse") | labels("chain-ui")
    counts = {}
    if route == "function-chains/":
        names = {key: present(item,"title") for key,item in portuguese.items()}
        sequences = {}
        steps = occurrences = 0
        cues_by_chain = {}
        for block in main.xpath(".//*[contains(concat(' ',normalize-space(@class),' '),' chain-original ')]"):
            h2 = one(block,"./h2")
            key = h2.get("id")
            source_steps = [fid(link.get("href")) for link in block.xpath("./ol/li/a[1]")]
            steps += len(source_steps)
            summary = one(block,"./p[1]")
            old = summary.text_content().split(" → ")
            localized = []
            for function, source_phrase in zip(source_steps,old,strict=True):
                english_title = present(english[function],"title")
                qualifier = source_phrase.removeprefix(english_title)
                suffix = {"":"", " when needed":" quando necessário", " (optional)":" (opcional)"}
                if qualifier not in suffix:
                    raise ValueError(f"Unmapped chain qualifier: {source_phrase}")
                localized.append(names[function]+suffix[qualifier])
            sequence = " → ".join(localized)
            if not key or key in sequences:
                raise ValueError(f"Duplicate/unknown chain ID: {key}")
            sequences[key] = sequence
            summary.text = sequence
            terms = []
            for cue in block.xpath('.//*[@class="chain-spoken-cue"]'):
                link = cue.getprevious()
                function = fid(link.get("href"))
                source = cue.text_content().strip().strip("()").casefold()
                en = {line.casefold():ident for ident,line in all_commands(english[function]).items()}
                expected = all_commands(portuguese[function])[en[source]]
                cue.text = "(" + expected + ")"
                terms.append(expected)
                link.text = names[function]
                if (cue.tail or "").strip() and " ".join(cue.tail.split()) not in ui:
                    raise ValueError(f"Untranslated source chain step: {cue.tail}")
                occurrences += 1
            cues_by_chain[key] = terms
        for group in main.xpath(".//select[@id='chain-goal']/option"):
            group.set("value", group.get("value",group.text_content()))
        for card in main.xpath(".//*[@data-chain-card]"):
            heading = one(card,"./h4/a")
            reference = heading.get("href").removeprefix("#")
            sequence = sequences[reference]
            label = ui[heading.text_content()]
            one(card,"./p").text = sequence
            card.set("data-chain-search", " ".join([label,sequence,*cues_by_chain[reference]]))
            one(card,"./a").set("aria-label","Ver etapas: "+label)
        for group in main.xpath(".//*[@class='chain-step-links']"):
            audio,guide = group.xpath("./a")
            name = names[fid(audio.get("href"))]
            one(group,"./span").text = name
            audio.set("aria-label","Aprender com a gravação original em inglês: "+name)
            guide.set("aria-label","Abrir o guia: "+name)
        for link in main.xpath(".//a[@href]"):
            target = link.get("href")
            if target.startswith("https://"):
                link.set("lang","en-US")
            if FUNCTION.search(target) and link.text_content() == present(english[fid(target)],"title"):
                link.text = names[fid(target)]
        for field in main.xpath(".//*[starts-with(@aria-label,'Learn or use each step in ')]"):
            key = field.get("aria-label").removeprefix("Learn or use each step in ")
            field.set("aria-label","Aprender ou usar cada etapa de "+ui[key])
        counts = {"chains":len(sequences), "steps":steps, "cue_occurrences":occurrences}
        if counts != {"chains":17,"steps":69,"cue_occurrences":70}:
            raise ValueError(f"Incomplete public chain inventory: {counts}")
        note = etree.Element("p")
        one(main,".//h1").addnext(note)
        note.text = "Os comandos abaixo pertencem à tradução provisória em português do Brasil. As gravações oficiais continuam em inglês e usam os comandos ensinados na edição original."
    element_copy(main,ui)
    title=one(doc,"//title")
    title.text = "Sequências de funções — OCF"
    for tag in doc.xpath("//meta[@property='og:title']"):
        tag.set("content",title.text)
    for tag in doc.xpath("//meta[@name='description' or @property='og:description']"):
        tag.set("content","Sequências de funções: guias do OCF e gravações publicadas e verificadas.")
    return counts


def localize_runtime(english, target):
    source = (english / "assets/js/chains.js").read_bytes()
    if sha256(source).hexdigest()!=PIN:
        raise ValueError("Review translated labels after shared chain runtime changes")
    script = source.decode()
    before = "${count} of ${cards.length} chains${count ? '' : ' — No matching chains. Clear the filters to explore all chains.'}"
    after = "${count} de ${cards.length} sequências${count ? '' : ' — Nenhuma sequência encontrada. Limpe os filtros para explorar todas.'}"
    if script.count(before) != 1:
        raise ValueError("Missing English chain count template")
    script = script.replace(before,after).replace(".normalize('NFKC')",r".normalize('NFKD').replace(/\p{M}/gu, '')")
    target.write_text(script, encoding="utf-8")
