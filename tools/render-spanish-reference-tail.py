"""Render three reference routes from shared markup and canonical locale data."""
import argparse
import json
from pathlib import Path
import re
from lxml import html
import yaml
from render_spanish_browse_import import load_shared
root=Path(".")
shared=load_shared(root)
ui=dict(line.split("\t",1) for line in (root/"tools/locales/es-reference-ui.tsv").read_text().splitlines())

def span(s):
 if not s:return s
 k=" ".join(s.split())
 result=ui.get(k)
 return s if result is None else s[:len(s)-len(s.lstrip())]+result+s[len(s.rstrip()):]

def function_id(path):
 m=re.search(r"/functions/(OCF-[A-Z]+-\d{3})/",path)
 if not m: raise ValueError(path)
 return m[1]

def render(core):
 titles={r["function_id"]:r["title"] for r in json.loads((root/"es/documentation-index.json").read_text())["functions"]}
 pairs={}
 for p in (core/"locales/es").glob("OCF-*.yaml"):
  item=yaml.safe_load(p.read_text())
  for rels in item.get("relationships",{}).values():
   if not isinstance(rels,list):continue
   for rel in rels:
    if not rel.get("function_id"):continue
    key=(item["function_id"],rel["function_id"])
    assert key not in pairs,key
    pairs[key]=(rel.get("description") or {}).get("text")
 for route in ("changelog","historical-names","relationships"):
  f=Path(route)/"index.html"
  d=shared.local_shell(root,f)
  for n in d.iter():
   if not isinstance(n.tag,str):continue
   if n.tag not in {"script","style","code"} and n.get("class")!="historical-name-text":n.text=span(n.text)
   n.tail=span(n.tail)
  main=shared.one(d,"//main//article[contains(@class,'docs-content')]")
  if route=="changelog":
   for n in main.xpath("./p/text()[normalize-space()='The']"):
    n.getparent().text=n.getparent().text.replace("The","La",1)
   for n in main.xpath("./p/text()[normalize-space()='Use']"):
    n.getparent().text=n.getparent().text.replace("Use","Usa",1)
   for n in main.xpath("./p/a/following-sibling::text()[normalize-space()='in the']"):
    n.getparent().tail=" en el "
  if route=="historical-names":
   for row in main.xpath(".//*[@data-historical-name-entry]"):
    key=row.get("data-function-id")
    link=shared.one(row,"./h2/a")
    link.text=titles[key]
    term=shared.one(row,".//*[@class='historical-name-text']")
    term.set("lang","en")
  if route=="relationships":
   total=0;used=set()
   en_categories={"Body":"Cuerpo","Cognition":"Cognición","Emotion":"Emociones","Experimental":"Experimental","Foundation":"Fundamentos","Lifestyle":"Estilo de vida","Performance":"Rendimiento","Sensory":"Sentidos","Sleep":"Sueño","Communication":"Comunicación"}
   for group in main.xpath(".//section[contains(@class,'relationship-group')]"):
    group_title=shared.one(group,"./h2")
    group_title.text=en_categories[group_title.text_content()]
    for card in group.xpath(".//article[contains(@class,'relationship-card')]"):
     left,right=card.xpath("./h3/a")
     key=tuple(function_id(a.get("href")) for a in (left,right))
     assert key not in used and pairs.get(key),key
     used.add(key)
     left.text,right.text=map(titles.__getitem__,key)
     shared.one(card,"./p[@class='eyebrow']").text="Desde "+key[0]
     shared.one(card,"./p[not(@class)]").text=pairs[key]
     total+=1
   assert total==34
  shared.one(d,"//title").text=shared.one(main,".//h1").text_content()+" — OCF"
  target=root/"es"/f;target.parent.mkdir(parents=True,exist_ok=True)
  shared.write(d,target)

if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("core",type=Path);render(p.parse_args().core)
