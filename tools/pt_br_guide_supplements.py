"""Source-bound guide supplements; do not retitle original citations or recordings."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re

from guide_examples_ui import ORIGINAL_TITLES, normalize, replace_text, sources
from guide_technical_ui import localize_guidance
from pt_br_browse import element_copy, labels

TOOLS = Path(__file__).resolve().parent
SCOPES = {"permanent":"permanente", "persistent":"persistente",
          "temporary":"temporário", "conditional":"condicional"}
INLINE = {
    "Optional:":"Opcional:", "Access to Energy":"Acesso à Energia",
    "Energy Ball":"Esfera de Energia", "Travel:":"Viagens:",
    "Healing intention:":"Intenção de recuperação:", "Feeling protected:":"Sensação de proteção:",
    "REBAL practice tips by Allyn Evans":"Dicas de Allyn Evans para a prática de REBAL",
}


class Supplements:
    def __init__(self, rows):
        english = {fid: row[0] for fid, row in rows["en-US"].items()}
        portuguese = {fid: row[0] for fid, row in rows["pt-BR"].items()}
        self.localized_titles = {fid: row["title"]["text"] for fid, row in portuguese.items()}
        self.pairs = sources(english, portuguese)
        self.copy = labels("guide-labels")
        self.editorial = labels("guide-editorial")
        energy = portuguese["OCF-EXP-007"]
        self.editorial["f1ac9763b581"] = self.editorial["f1ac9763b581"].format(
            inflate=energy["activation"]["spoken_cue"]["text"],
            deflate=energy["secondary_commands"][0]["spoken_cue"]["text"],
        )
        self.tech = json.loads((TOOLS / "locales/pt-BR-guide-technical.json").read_bytes())
        self.stats = Counter()
        self.applied = set()

    def apply(self, doc, item):
        fid = item["function_id"]
        pairs, relations = self.pairs[fid]
        # Resolve complete mixed inline text first; retain link nodes and URLs.
        used_examples = set()
        sections = doc.xpath("//details[@class='discovery-details'][summary='Common-use examples']")
        for section in sections:
            for example in section.xpath("./ul/li"):
                source = normalize(example.text_content())
                key = sha256(source.encode()).hexdigest()[:12]
                localized = pairs.get(source) or self.editorial.get(key)
                if not localized:
                    raise ValueError(f"{fid} missing Portuguese use example: {source}")
                replace_text(example, localized, INLINE)
                if key in self.editorial:
                    self.applied.add(key)
                self.stats["examples"] += 1
                used_examples.add(example)
        for node in doc.xpath("//main//*[self::p or self::li]"):
            if node in used_examples:
                continue
            source = normalize(node.text_content())
            key = sha256(source.encode()).hexdigest()[:12]
            if key in self.editorial:
                replace_text(node, self.editorial[key], INLINE)
                self.applied.add(key)
            elif source in relations:
                replace_text(node, relations[source], INLINE)
                self.stats["relationships"] += 1
        for node in doc.xpath("//p[@class='scope-note']"):
            match = re.fullmatch(r"Command scope: (\w+)",normalize(node.text_content()))
            if match:
                node.text = "Escopo do comando: " + SCOPES[match[1]]
                self.stats["command_scopes"] += 1
        self.stats["lifecycle_scopes"] += localize_guidance(doc, item, self.tech)
        self.stats["lifecycle_summaries"] += 1
        for root in doc.xpath("//main|//nav[contains(@class,'breadcrumbs')]"):
            element_copy(root, self.copy, (
                (r"Edition (\d+\.\d+\.\d+)", r"Edição \1"),
                (r"(en-US · .+ · )edition (\d+\.\d+\.\d+)", r"\1edição \2"),
                (r"View source changes for (.+)", r"Ver alterações na fonte de \1"),
                (r"locale resource at pinned commit ([a-f0-9]{12})", r"Arquivo original na revisão \1"),
                (r"Canonical OCF source at ([a-f0-9]{12})", r"Fonte canônica do OCF na revisão \1"),
            ))
        for link in doc.xpath("//main//a[@href]"):
            if link.text_content() in ORIGINAL_TITLES:
                link.set("lang", "en-US")
                continue
            m = re.search(r"/functions/(OCF-[A-Z]+-\d{3})/", link.get("href"))
            if m and m[1] in self.localized_titles and link.text_content() == m[1]:
                link.text = self.localized_titles[m[1]] + " — " + m[1]

    def receipt(self):
        if self.applied != self.editorial.keys():
            raise ValueError(f"Missing Portuguese guide editorial bindings: {sorted(self.editorial.keys() - self.applied)}")
        expected = {"examples":212,"relationships":34,"command_scopes":72,
                    "lifecycle_summaries":59,"lifecycle_scopes":73}
        if self.stats != expected:
            raise ValueError(f"Guide supplement coverage mismatch: {self.stats}")
        return {**self.stats, "editorial":len(self.applied)}
