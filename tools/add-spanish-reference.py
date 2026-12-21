"""Use exact shared static layouts for four additional Spanish reference routes."""
from pathlib import Path
import re, json
from lxml import html, etree
from render_spanish_browse_import import load_shared
ROOT=Path(".")
P="/ocf-website-staging/"
shared=load_shared(ROOT)
index={r["function_id"]:r for r in json.loads((ROOT/"es/documentation-index.json").read_text())["functions"]}
for route,title in {"preparation-learning":"Aprendizaje de preparación","quick-reference":"Referencia rápida","about":"Acerca de OCF","downloads":"Descargas"}.items():
    filename=Path(route)/"index.html"
    out=shared.local_shell(ROOT,filename)
    shared.one(out,"//title").text=title+" — OCF"
    shared.one(out,"//h1").text=title
    for link in out.xpath("//main//a[@href]"):
        m=re.search(r"/functions/(OCF-[A-Z]+-\d{3})/",link.get("href"))
        if m and link.getparent().tag in {"h2","h3","td","strong"}:
            link.text=index[m[1]]["title"]
    if route=="quick-reference":
        for row in out.xpath("//tr[.//a[contains(@href,'/functions/OCF-')]]"):
            link=row.xpath(".//a[contains(@href,'/functions/OCF-')]")[0]
            key=re.search(r"/functions/(OCF-[A-Z]+-\d{3})/",link.get("href"))[1]
            ref=index[key]; cols=row.xpath("./td")
            if len(cols)>=4:
                area=cols[1]; area.clear()
                for cue in ref["cues"]:
                    etree.SubElement(area,"span",{"class":"spoken-cue"}).text=cue
                    etree.SubElement(area,"br")
                cols[2].text=ref["description"]
            for attr in ("data-search","data-title","data-cues","data-description"):
                if attr not in row.attrib: continue
                value={"data-search":" ".join([key,ref["title"],ref["description"],*ref["cues"]]),"data-title":ref["title"],"data-cues":json.dumps(ref["cues"],ensure_ascii=False),"data-description":ref["description"]}[attr]
                row.set(attr,value)
    if route=="downloads":
        for card in out.xpath("//*[@data-download-card]"):
            key=card.get("data-function-id"); ref=index.get(key)
            if ref:
                card.set("data-download-title",ref["title"]);card.set("data-download-cues",json.dumps(ref["cues"],ensure_ascii=False))
                card.set("data-download-search"," ".join([key,ref["title"],ref["description"],*ref["cues"]]))
                for para in card.xpath(".//p[@class='spoken-cue']"): para.text="Comando hablado: "+" · ".join(ref["cues"])
    if route in {"downloads","preparation-learning"}:
        main=shared.one(out,"//main")
        note=html.Element("p",{"class":"preparation-note"});note.text="Las grabaciones y las transcripciones publicadas están en inglés."
        headings=main.xpath(".//h1"); headings[0].addnext(note)
    target=ROOT/"es"/filename
    target.parent.mkdir(parents=True,exist_ok=True)
    shared.write(out,target)
