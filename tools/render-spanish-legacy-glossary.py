"""Translate the complete historic short Glossary/FAQ page with original anchors."""
import argparse
from pathlib import Path
from collections import defaultdict
import yaml
from render_spanish_browse_import import load_shared

root=Path(".")
shared=load_shared(root)
parser=argparse.ArgumentParser();parser.add_argument("core",type=Path); a=parser.parse_args()
def cmds(record):
 return {c["command_id"]:c["spoken_cue"]["text"] for c in [record["activation"],*(record.get("secondary_commands") or [])] if c.get("spoken_cue")}
catalog={}
for loc in ("en-US","es"):
 catalog[loc]={d["function_id"]:cmds(d) for p in (a.core/"locales"/loc).glob("OCF-*.yaml") for d in [yaml.safe_load(p.read_text())]}
mapping=defaultdict(set)
for fid, commands in catalog["en-US"].items():
 localized=catalog["es"][fid]
 for id,spoken in commands.items():
  if id in localized:mapping[spoken].add(localized[id])
def canonical(spoken):
 found=mapping[spoken]
 assert len(found)==1,(spoken,found)
 return next(iter(found))
defs={line.split("\t",1)[0]:line.split("\t",1)[1] for line in (root/"tools/locales/es-legacy-glossary.tsv").read_text().splitlines() if line}
defs.update({k:canonical(k) for k in ("Plus Let Go","Plus Offload")})
for key,value in list(defs.items()):
 if "{inflate}" in value:
  es=catalog["es"]["OCF-EXP-007"]
  en=catalog["en-US"]["OCF-EXP-007"]
  lookup={text:es[i] for i,text in en.items() if i in es}
  defs[key]=value.format(inflate=lookup["Plus Inflate"],deflate=lookup["Plus Deflate"])
d=shared.local_shell(root,Path("glossary/index.html"))
body=shared.one(d,"//main//article")
def local(text):
 if not text:return text
 key=" ".join(text.split())
 value=defs.get(key)
 if not value:return text
 return text[:len(text)-len(text.lstrip())]+value+text[len(text.rstrip()):]
for n in body.iter():
 if not isinstance(n.tag,str):continue
 n.text=local(n.text);n.tail=local(n.tail)
shared.one(d,"//title").text="Glosario y preguntas frecuentes — OCF"
f=root/"es/glossary/index.html";f.parent.mkdir(parents=True,exist_ok=True)
shared.write(d,f)
