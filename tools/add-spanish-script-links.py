"""Link public canonical scripts, never label a translation as timed audio captions."""
from pathlib import Path
from urllib.parse import quote
from lxml import html,etree
import re,sys
PIN="7beb692e3345855e35010c0faf9e31162ed139df"
SOURCE="https://github.com/ocfproject-org/open-consciousness-functions/blob/"+PIN+"/"
paths={}
for path in Path(sys.argv[1]).read_text().splitlines():
    m=re.fullmatch(r"locales/es/(OCF-[A-Z]+-\d{3})-[^/]+\.yaml",path)
    if not m or m[1] in paths: raise ValueError(path)
    paths[m[1]]=path
assert len(paths)==59
for key,path in paths.items():
    f=Path("es/functions")/key/"index.html"
    d=html.document_fromstring(f.read_bytes(),parser=html.HTMLParser(encoding="utf-8"))
    nodes=d.xpath("//*[@id='listening']")
    assert len(nodes)==1
    if not d.xpath("//*[@id='guion-es']"):
        listening=nodes[0].getparent()
        box=html.Element("section",{"class":"guide-section","id":"guion-es","aria-labelledby":"guion-es-title"})
        etree.SubElement(box,"h2",id="guion-es-title").text="Guion en español para grabar tu propia voz"
        etree.SubElement(box,"p").text="El guion de esta práctica está disponible en español como borrador. El archivo de GitHub contiene el texto fuente y las referencias a las secciones compartidas de la sesión. Puedes usarlo para preparar tu propia grabación."
        link=etree.SubElement(box,"p")
        etree.SubElement(link,"a",href=SOURCE+quote(path,safe="/")).text="Abrir el guion fuente en español (YAML)"
        etree.SubElement(box,"p").text="El audio publicado y sus transcripciones sincronizadas están en inglés. Este guion no es una transcripción de esa grabación."
        listening.addprevious(box)
        f.write_bytes(html.tostring(d,encoding="utf-8",doctype="<!doctype html>")+b"\n")
