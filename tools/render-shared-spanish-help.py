"""Use existing semantic Spanish content in the same OCF documentation shell."""
import copy,json,re
from pathlib import Path
from lxml import html,etree
from render_spanish_browse_import import load_shared

ROOT=Path(".")
P="/ocf-website-staging/"
SITE="https://ocfproject-org.github.io"
shared=load_shared(ROOT)
ui={line.split("\t",1)[0]:line.split("\t",1)[1] for n in ("es-web-ui.tsv","es-start-ui.tsv")
    for line in (ROOT/"tools/locales"/n).read_text().splitlines() if line}

def translate(s):
    if not s:return s
    k=" ".join(s.split())
    value=ui.get(k)
    if value is None:return s
    return s[:len(s)-len(s.lstrip())]+value+s[len(s.rstrip()):]

def parse(p):return html.document_fromstring(p.read_bytes(),parser=html.HTMLParser(encoding="utf-8"))
def read_node_text(d,k):return {el.get("id"):el.text_content() for el in d.xpath(k) if el.get("id")}
def render(path, localized_fragment=True):
    f=Path(path)/"index.html"
    english=parse(f)
    old=parse(ROOT/"es"/f)
    d=shared.local_shell(ROOT,f)
    shared.one(d,"//title").text=shared.one(old,"//title").text
    target=shared.one(d,"//main//article[contains(@class,'docs-content')]")
    opening=shared.one(old,"//main//*[@id='main']")
    if path=="listening":
        stereo=copy.deepcopy(shared.one(target,".//*[@id='stereo-test']"))
        first=shared.one(target,".//*[@id='preparation-learning-first']")
        prep=copy.deepcopy(first.getnext())
        learned=copy.deepcopy(first.getnext().getnext())
    if localized_fragment:
        for node in list(target):target.remove(node)
        for node in opening:
            if not isinstance(node.tag,str):continue
            if node.tag=="p" and (node.text or "").startswith(("Vista previa local en español","El prefijo de los comandos de OCF en español")):continue
            target.append(copy.deepcopy(node))
        if path=="listening":
            shared.one(target,".//*[@id='stereo-test']").getparent().replace(shared.one(target,".//*[@id='stereo-test']"),stereo)
            local_prep=shared.one(target,".//*[@id='project-overview']")
            local_project=shared.one(target,".//*[@id='preparation-learning-first']")
            local_prep.set("id","preparation-learning-first")
            local_project.set("id","project-overview")
            overview_para=local_project.getnext()
            local_prep.addprevious(local_project)
            local_prep.addprevious(overview_para)
            local_prep.getparent().remove(local_prep.getnext())
            local_prep.addnext(learned)
            local_prep.addnext(prep)
            for nav in target.xpath("./nav"): nav.getparent().remove(nav)
        # Existing localized knowledge documents have the same static entry
        # and filtering hooks; the localized script is the same search logic.
        if path.startswith("learn"):
            en_ids={e.get("id") for e in english.xpath("//*[@data-learn-entry]//*[@id]")}
            es_ids={e.get("id") for e in target.xpath(".//*[@data-learn-entry]//*[@id]")}
            assert en_ids==es_ids,(path,len(en_ids),len(es_ids))
            for script in d.xpath("//script[@src]"):
                if 'knowledge-base.js' in script.get("src"):script.set("src",P+"es/assets/knowledge-base.js")
    else:
        data=json.loads((ROOT/"es/documentation-index.json").read_text())
        titles={v["function_id"]:v["title"] for v in data["functions"]}
        for a in target.xpath(".//a[@href]"):
            m=re.search(r"/functions/(OCF-[A-Z]+-\d{3})/",a.get("href"))
            if m and m[1] in titles and m[1] in (a.text or ""):
                a.text=titles[m[1]]+" — "+m[1]
    headlines=read_node_text(target,".//h1|.//h2|.//h3|.//h4")
    for node in d.iter():
        if not isinstance(node.tag,str):continue
        if node.tag not in {"script","style","code","pre","time"}:node.text=translate(node.text)
        node.tail=translate(node.tail)
        for k in ("aria-label","placeholder","title"):
            if k in node.attrib:node.set(k,translate(node.get(k)))
        if node.tag=="a" and any("toc" in p.get("class","") for p in node.iterancestors()):
            href=node.get("href","")
            if href.startswith("#") and href[1:] in headlines:node.text=headlines[href[1:]]
    for script in d.xpath("//script[@src]"):
        href=script.get("src")
        for name in ("playback-controls","editions"):
            if f"/assets/js/{name}.js?" in href:script.set("src",P+f"es/assets/ui/{name}.js?v=es-ui-1")
        if "/assets/js/learned.js?" in href:script.set("src",P+"es/practice-assets/js/learned-es.js?v=shared-help-1")
    for hook in ("data-share-copy","data-preparation-mark","data-learn-query","data-learn-category","data-learn-type","data-learn-entry"):
        assert len(d.xpath(f"//*[@{hook}]"))==len(english.xpath(f"//*[@{hook}]")),(path,hook)
    shared.write(d,ROOT/"es"/f)

if __name__=="__main__":
    for route in ("learn","learn/glossary","learn/faq","learn/sources","learn/history/miranon","how-it-works","listening","listening/android","listening/ios","listening/linux","listening/macos","listening/windows","get-involved","privacy","native-apps"):
        render(route)
    render("start",False)
