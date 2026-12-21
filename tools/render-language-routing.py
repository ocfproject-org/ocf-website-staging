"""Build staging-only language controls and routes from one locale registry."""
from pathlib import Path
import json
from lxml import html, etree
from render_spanish_browse_import import load_shared
import re

ROOT=Path(".")
PREFIX="/ocf-website-staging/"
CONFIG=json.loads((ROOT/"tools/site-locales.json").read_text())
DEFAULT=CONFIG["default"]
LOCALES=CONFIG["locales"]
shared=load_shared(ROOT)
HOME=dict(line.split("|",1) for line in """Guided audio for focus,|Audio guiado para concentrarte,
relaxation and rest.|relajarte y descansar.
Each OCF function is a practice you learn by following a guided recording. It teaches you the steps and a short phrase, called a cue, you can think silently when you want to use the practice again.|Cada función de OCF es una práctica que aprendes con una grabación guiada. Te enseña los pasos y una frase breve, llamada comando, que puedes repetir mentalmente para volver a usarla.
Start Here|Empieza aquí
59 FUNCTION GUIDES ·|59 GUÍAS DE FUNCIONES ·
PUBLISHED SESSIONS|SESIONES PUBLICADAS
What’s an OCF function?|¿Qué es una función de OCF?
Take|Toma
as an example. Once you’ve learned it,|como ejemplo. Una vez aprendida la práctica,
works like a human hotkey. Use it as taught and give yourself a moment to settle. You don’t have to replay the recording or repeat the guided exercise.|funciona como un atajo. Úsalo como indica la guía y date un momento para relajarte. No necesitas reproducir la grabación ni repetir el ejercicio guiado.
How the stereo audio works|Cómo funciona el audio estéreo
What’s in a session|Qué incluye una sesión
Glossary and FAQ|Glosario y preguntas frecuentes
Available now|Disponible ahora
Functions|Funciones
Choose a function with a purpose that fits what you want to explore.|Elige una función cuyo propósito encaje con lo que quieres explorar.
Explore the function library|Explora la biblioteca de funciones
Planned|En proyecto
Guided meditations and series|Meditaciones guiadas y series
The project is growing beyond functions, with standalone guided meditations and connected series planned. These are future paths, not recordings currently listed in this library.|Además de las funciones, están previstas meditaciones guiadas independientes y series. Son propuestas futuras, no grabaciones disponibles en esta biblioteca.
Help shape what comes next|Ayuda a decidir qué viene después
First steps|Primeros pasos
Check your audio, then learn the preparation|Comprueba el audio y aprende la preparación
Choose your next practice|Elige tu próxima práctica
First time listening? Use the stereo test in the|¿Es la primera vez que escuchas? Usa la prueba estéreo en la
After Preparation Learning, these practices are optional starting choices—not additional prerequisites:|Después de aprender la preparación, estas prácticas son opciones para empezar, no requisitos:
Preparation learned.|Preparación aprendida.
Review Preparation Learning|Repasar el aprendizaje de preparación
Preparation instructions, the exception, and choosing a first practice.|Instrucciones de preparación, la excepción y cómo elegir tu primera práctica.
Search practices, compare categories, and open available recordings.|Busca prácticas, compara categorías y abre las grabaciones disponibles.
Also available:|También disponible:
Quick Reference for current cues|Referencia rápida de comandos actuales
Detailed Listening Guide|Guía detallada de escucha
Explore all 59 guides|Explora las 59 guías
Browse by category|Explorar por categoría
Open Browse & Listen|Abrir Explorar y escuchar
Quick Reference|Referencia rápida
Individual downloads|Descargas individuales
Open-source and independent|De código abierto e independiente
Read the source, suggest improvements, help translate, or share what would make the project more useful to you.|Consulta el código, propón mejoras, ayuda a traducir o cuéntanos cómo hacer el proyecto más útil para ti.
About OCF|Acerca de OCF
Get involved and send feedback|Participa y envía comentarios""".splitlines())
def parse(path): return html.document_fromstring(path.read_bytes(),parser=html.HTMLParser(encoding="utf-8"))
def write(d,p): p.write_bytes(html.tostring(d,encoding="utf-8",doctype="<!doctype html>",method="html")+b"\n")
def txt(s):
    if not s: return s
    t=s.strip()
    return s.replace(t,HOME[t],1) if t in HOME else s

def home():
    d=shared.local_shell(ROOT,Path("index.html"))
    shared.one(d,"//title").text="Open Consciousness Functions — Audio guiado y guías de práctica"
    guide_index=json.loads((ROOT/"es/documentation-index.json").read_text())
    functions={x["function_id"]:x for x in guide_index["functions"]}
    main=shared.one(d,"//main")
    for node in main.iter():
        if not isinstance(node.tag,str) or node.tag in {"script","style"}: continue
        node.text=txt(node.text);node.tail=txt(node.tail)
    for a in main.xpath(".//a[@href]"):
        href=a.get("href")
        match=re.search(r"/functions/(OCF-[A-Z]+-\d{3})/",href)
        if match: a.text=functions[match[1]]["title"]
        if 'category-link' in a.get("class",""): a.text=shared.CATEGORIES.get(href.split("category=")[-1],a.text)
    shared.one(main,".//section[@class='home-introduction']/p[1]/strong").text=functions["OCF-FND-004"]["cues"][0]
    write(d,ROOT/"es/index.html")

def pages():
    result={}
    for path in sorted(ROOT.rglob("index.html")):
        if any(x.startswith(".") for x in path.parts): continue
        parts=path.parent.parts
        current=next((lid for lid,x in LOCALES.items() if x["path"] and parts[:1]==(x["path"],)),DEFAULT)
        rel=parts if current==DEFAULT else parts[1:]
        result.setdefault(rel,{})[current]=path
    return result

def routes():
    config={lid:{"browserBases":x["browserBases"],"home":PREFIX+(x["path"]+"/" if x["path"] else "")} for lid,x in LOCALES.items()}
    for rel,versions in pages().items():
        targets={id:PREFIX+(p.parent.as_posix()+"/" if p.parent.parts else "") for id,p in versions.items()}
        for id,p in versions.items():
            d=parse(p)
            nav=d.xpath("//*[@id='ocf-staging-language']")
            if not nav: continue
            nav=nav[0]
            opts=LOCALES[id]
            nav.set("aria-label",opts["label"])
            for elem in nav.xpath("./a|./form|./noscript"): nav.remove(elem)
            for child in nav:
                if child.tag=="span" and child.tail: child.tail=" "
            widget=etree.SubElement(nav,"form",{"data-ocf-language-picker":"","hidden":"hidden"})
            label=etree.SubElement(widget,"label")
            etree.SubElement(label,"span").text=opts["label"]
            select=etree.SubElement(label,"select",{"name":"language"})
            etree.SubElement(select,"option",{"value":"auto"}).text=opts["automatic"]
            for lid,x in LOCALES.items():
                n=etree.SubElement(select,"option",{"value":lid,"lang":lid});n.text=x["name"]
            etree.SubElement(widget,"button",{"type":"submit"}).text=opts["apply"]
            fall=etree.SubElement(nav,"noscript")
            for lid,x in LOCALES.items(): etree.SubElement(fall,"a",{"href":targets.get(lid,config[lid]["home"]),"lang":lid}).text=x["name"]
            head=shared.one(d,"//head")
            script=etree.Element("script",{"src":PREFIX+"staging-language.js?v=1","data-locale-config":json.dumps({"current":id,"fallback":DEFAULT,"targets":targets,"locales":config},separators=(",",":"))})
            for old in head.xpath("./script[@data-locale-config]"): head.remove(old)
            head.insert(1,script)
            write(d,p)

if __name__=="__main__":
    home()
    routes()
