"""Preserve source chain order, modes, link targets and immutable historical citations."""
from pathlib import Path
import json,re,sys
from urllib.parse import urlsplit
from lxml import html
import yaml
from render_spanish_browse_import import load_shared
ROOT=Path(".")
P="/ocf-website-staging/"
shared=load_shared(ROOT)
ui={line.split("\t",1)[0]:line.split("\t",1)[1] for n in ("es-web-ui.tsv","es-chain-ui.tsv")
 for line in (ROOT/"tools/locales"/n).read_text().splitlines() if line}
def tr(s):
 if not s:return s
 key=" ".join(s.split());v=ui.get(key)
 if v is None and key.startswith("Learn or use each step in "):
  name=key.removeprefix("Learn or use each step in ");v="Aprender o usar cada paso de "+ui[name]
 return s if v is None else s[:len(s)-len(s.lstrip())]+v+s[len(s.rstrip()):]
def tagged(f,c):
 return {x["command_id"]:x["spoken_cue"]["text"] for x in [f["activation"],*(f.get("secondary_commands") or [])] if x.get("spoken_cue")}
def function_id(url):
 return re.search(r"/(OCF-[A-Z]+-\d{3})/",url)[1]
def render(core):
 bylang={}
 for lang in ("en-US","es"):
  bylang[lang]={y["function_id"]:y for p in (core/"locales"/lang).glob("OCF-*.yaml") for y in [yaml.safe_load(p.read_text())]}
 es={k:v["title"]["text"] for k,v in bylang["es"].items()}
 cues={k:{v.casefold():tagged(bylang["es"][k],k)[id] for id,v in tagged(row,k).items()
          if id in tagged(bylang["es"][k],k)} for k,row in bylang["en-US"].items()}
 doc=shared.local_shell(ROOT,Path("function-chains/index.html"))
 main=shared.one(doc,"//article[contains(@class,'docs-content')]")
 chains={}
 count=0; steps=0
 for section in main.xpath(".//*[contains(concat(' ',normalize-space(@class),' '),' chain-original ')]"):
  name=shared.one(section,"./h2")
  seq=[function_id(a.get("href")) for a in section.xpath("./ol/li/a[1]")]
  steps+=len(seq)
  chains[name.get("id")]=" → ".join(es[k] for k in seq)
  shared.one(section,"./p[1]").text=chains[name.get("id")]
  for cue in section.xpath('.//*[@class="chain-spoken-cue"]'):
   link=cue.getprevious()
   assert link is not None and link.tag=='a'
   key=function_id(link.get("href"))
   source=cue.text_content().strip().strip("()").casefold()
   assert source in cues[key],(key,source)
   cue.text="("+cues[key][source]+")"
   link.text=es[key]
   if cue.tail and cue.tail.strip():
    assert tr(cue.tail)!=cue.tail,(key,cue.tail)
   count+=1
 for group in main.xpath(".//select[@id='chain-goal']/option"):
  group.set("value",group.get("value",group.text_content()))
 for card in main.xpath(".//*[@data-chain-card]"):
  title=shared.one(card,"./h4/a")
  chain=title.get("href").removeprefix("#")
  shared.one(card,"./p").text=chains[chain]
  card.set("data-chain-search",ui[title.text_content()]+" "+chains[chain])
  shared.one(card,"./a").set("aria-label","Ver los pasos: "+ui[title.text_content()])
 for group in main.xpath(".//*[@class='chain-step-links']"):
  links=group.xpath("./a");key=function_id(links[0].get("href"))
  shared.one(group,"./span").text=es[key]
  links[0].set("aria-label","Escuchar el audio original en inglés: "+es[key])
  links[1].set("aria-label","Abrir la guía: "+es[key])
 assert len(chains)==17 and count==70 and steps==69,(len(chains),count,steps)
 for route,d in (("function-chains",doc),("practice-chains",shared.local_shell(ROOT,Path("practice-chains/index.html")))):
  for n in d.iter():
   if not isinstance(n.tag,str):continue
   if n.tag not in {"script","style","code"}:n.text=tr(n.text)
   n.tail=tr(n.tail)
  if route=="practice-chains":
   shared.one(d,"//*[@id='chains-new-link']").set("href",P+"es/function-chains/")
  for f in d.xpath("//script[@src]"):
   href=f.get("src")
   if "/assets/js/chains.js?" in href:f.set("src",P+"es/assets/chains-es.js")
   if "/assets/js/learned.js?" in href:f.set("src",P+"es/practice-assets/js/learned-es.js?v=shared-help-1")
  shared.one(d,"//title").text="Cadenas de funciones — OCF"
  out=ROOT/"es"/route/"index.html";out.parent.mkdir(parents=True,exist_ok=True)
  shared.write(d,out)
 source=(ROOT/"assets/js/chains.js").read_text()
 source=source.replace("${count} of ${cards.length} chains${count ? '' : ' — No matching chains. Clear the filters to explore all chains.'}","${count} de ${cards.length} cadenas${count ? '' : ' — No hay coincidencias. Borra los filtros para explorar todas las cadenas.'}")
 (ROOT/"es/assets/chains-es.js").write_text(source)
 print("17 chains, 69 steps, 70 exact native cues; original order preserved")
if __name__=="__main__":render(Path(sys.argv[1]))
