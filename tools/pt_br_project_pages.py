"""Translate complete project pages without forking their structural layout."""
import re

from pt_br_browse import element_copy, labels
from pt_br_reference import present
from pt_br_chains import all_commands

ROUTES = ("how-it-works/", "privacy/", "about/", "get-involved/", "changelog/", "glossary/", "experiments/shared-clips-test/")


def build_project_page(doc, route, rows, affirmation_strings):
    copy = labels("project-pages") | labels("community-pages")
    if route != "changelog/":
        copy["Android app privacy policy"] = "Política de privacidade do aplicativo Android"
    source = rows["en-US"]
    localized = rows["pt-BR"]
    if route == "how-it-works/":
        for fid in ("OCF-FND-004", "OCF-FND-002", "OCF-PRF-002"):
            old, new = source[fid][0], localized[fid][0]
            copy[present(old["activation"], "spoken_cue")] = present(new["activation"], "spoken_cue")
        copy[present(source["OCF-FND-004"][0], "title")] = present(localized["OCF-FND-004"][0], "title")
    if route == "changelog/":
        quote_key = ': “I am happy, healthy, wealthy, and abundant in all things in all ways!!”'
        copy[quote_key] = ': “' + affirmation_strings["public:p-639146321c5e181db5f6"] + '”'
    if route == "glossary/":
        copy |= labels("legacy-glossary")
        for fid in ("OCF-EMO-001", "OCF-EMO-002"):
            original, translated = source[fid][0], localized[fid][0]
            for id, cue in all_commands(original).items():
                copy[cue] = all_commands(translated)[id]
        energy = all_commands(localized["OCF-EXP-007"][0])
        energy_key = ("Imagine or sense a ball around yourself or a chosen space. You can rehearse expanding it, "
                      "giving it qualities you choose, and drawing it back within. The dedicated Energy Ball session "
                      "teaches the exercise and its Plus Inflate and Plus Deflate cues. Monroe’s related practice is "
                      "called REBAL, short for Resonant Energy Balloon.")
        copy[energy_key] = ("Imagine ou perceba uma esfera ao redor de si ou de um espaço escolhido. Você pode "
                            "praticar expandi-la, dar a ela as qualidades que escolher e recolhê-la. A sessão Esfera "
                            "de Energia ensina o exercício e os comandos "
                            f"“{energy['OCF-CMD-EXP-007-PRIMARY']}” e “{energy['OCF-CMD-EXP-007-DEFLATE']}”. "
                            "A prática relacionada de Monroe se chama REBAL, sigla de Resonant Energy Balloon.")
        main, = doc.xpath("//main")
        for link in main.xpath(".//a[starts-with(@href,'https://') and starts-with(normalize-space(text()),'Monroe Institute:')]"):
            link.set("lang", "en-US")
    main, = doc.xpath("//main")
    for element in main.xpath(".//text()|.//@aria-label|.//@title|.//@alt"):
        node = element.getparent()
        if node.tag in {"script", "style", "code", "time"}:
            continue
        text = " ".join(str(element).split())
        unchanged = re.fullmatch(r"[·,.]|audio-[\d.a-]+|Human Plus|Robert Monroe|feedback|ocfproject|org|at|dot|\[at\]|\[dot\]|C1", text)
        if node.tag == "a" and node.get("lang") == "en-US" and text.startswith("Monroe Institute: "):
            unchanged = True
        if text and text not in copy and not unchanged:
            raise ValueError(f"{route} untranslated string: {text}")
    element_copy(main, copy)
    if route == "changelog/":
        for lead, ending in (("teste dos canais estéreo esquerdo e direito", "O "),
                             ("guia Esfera de Energia", "O ")):
            node, = main.xpath(f".//li[a[normalize-space(.)='{lead}']]")
            if (node.text or "").strip() != "A política":
                raise ValueError(f"Changelog article no longer matches reviewed source: {lead}")
            node.text = ending
    title, = doc.xpath("//title")
    title.text = copy[title.text]
    for tag in doc.xpath("//meta[@property='og:title']"):
        tag.set("content", title.text)
    for tag in doc.xpath("//meta[@name='description' or @property='og:description']"):
        tag.set("content", copy[tag.get("content")])
