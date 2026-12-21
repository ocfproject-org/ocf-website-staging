"""Stage Spanish over the verified English static layout; do not publish to production."""
import argparse
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit
from lxml import html, etree
from guide_recording_ui import localize_guide_recording_controls
from guide_technical_ui import localize_guidance
from guide_examples_ui import apply as apply_examples
import yaml

PREFIX = "/ocf-website-staging/"
ID = re.compile(r"OCF-[A-Z]+-[0-9]{3}")
UI = dict(line.split("|", 1) for line in """Browse & Listen|Explorar y escuchar
Find a guide, then choose how to listen|Encuentra una guía y elige cómo escuchar
Search all 59 function guides by title, current cue, category, or purpose. Each recording retains its original release files.|Busca las 59 guías por título, comando, categoría o propósito. Las grabaciones conservan el idioma y los archivos originales.
Complete Preparation Learning before using any OCF function. Only people who have already learned the official Human Plus preparation track may skip it.|Completa el aprendizaje de preparación antes de usar una función de OCF. Puedes omitirlo si ya aprendiste la preparación oficial de Human Plus.
Open Preparation Learning|Abrir el aprendizaje de preparación
I completed OCF Preparation Learning|Completé el aprendizaje de preparación de OCF
I completed official Human Plus preparation|Completé la preparación oficial de Human Plus
Published editions and all function guides|Ediciones publicadas y todas las guías
Find a practice|Encuentra una práctica
Function guides remain available independently of audio.|Las guías también se pueden consultar sin audio.
Search title, ID, description, current cue, category, or use|Buscar por título, ID, descripción, comando, categoría o uso
Search functions, cues, categories, or uses|Buscar funciones, comandos, categorías o usos
Category|Categoría
All categories|Todas las categorías
Audio availability|Disponibilidad de audio
All documentation|Todas las guías
With audio|Con audio
Documentation only|Solo guía
All languages|Todos los idiomas
Voice|Voz
All voices|Todas las voces
Clear filters|Borrar filtros
Published audio|Audio publicado
sessions in your selected edition|sesiones en la edición seleccionada
Search by practice and category. Open a function guide to read, listen, or download its original edition.|Busca por práctica y categoría. Abre una guía para leerla, escuchar o descargar la edición original.
All releases|Todas las ediciones
Published editions and direct download links are listed below.|A continuación se muestran las ediciones y sus enlaces de descarga.
No functions match these filters.|Ninguna función coincide con estos filtros.
Save download list|Guardar lista de descargas
Save MP3 playlist|Guardar lista de reproducción MP3
Clear selected files|Borrar selección de archivos
Published recording available|Grabación original disponible en inglés
Function guide · no recording in the current release|Guía disponible · sin grabación en esta edición
Read instructions|Leer instrucciones
Home|Inicio
Menu|Menú
Preferences|Preferencias
Audio preferences|Preferencias de audio
My library|Mi biblioteca
Sort personal states|Ordenar por estado personal
All items|Todos los elementos
Original order|Orden original
How to use this function|Cómo usar esta función
Primary activation|Activación principal
Secondary command|Comando secundario
Activation steps|Pasos de activación
Listen and download|Escuchar y descargar
Choose an edition. The written instructions are available whether or not you use audio. Release downloads open the original files; some browsers may use the server filename, so rename it locally if needed. This page does not buffer audio.|Elige una edición. Las instrucciones están disponibles con o sin audio. Las grabaciones y transcripciones conservan su idioma original: inglés. Las descargas abren los archivos originales.
Explore related practices|Explorar prácticas relacionadas
Use and duration|Uso y duración
Help improve this guide|Ayuda a mejorar esta guía
Function change history|Historial de cambios de la función
Sources and versions|Fuentes y versiones
Affirmations|Afirmaciones
My Morning|Mi mañana
Listening Guide|Guía de escucha
Install OCF apps|Instala las aplicaciones de OCF
Get involved|Participa
Learn|Aprende
Downloads|Descargas
Start here|Empieza aquí""".splitlines())
CATEGORIES = {"body":"Cuerpo","body-and-health":"Cuerpo y salud","foundation":"Fundamentos","emotion":"Emociones","cognition":"Cognición","sensory":"Sentidos","sleep":"Sueño","exploration":"Exploración","emergency":"Emergencias","interpersonal":"Interpersonal","automation":"Automatización","communication":"Comunicación","experimental":"Experimental","lifestyle":"Estilo de vida","performance":"Rendimiento","preparation-learning":"Aprendizaje de preparación"}
def one(doc, xpath):
    nodes=doc.xpath(xpath)
    if len(nodes)!=1: raise ValueError(f"Expected one {xpath}; got {len(nodes)}")
    return nodes[0]

def phrase(text):
    if not text: return text
    stripped=text.strip()
    translated=UI.get(stripped)
    if not translated: return text
    return text[:len(text)-len(text.lstrip())]+translated+text[len(text.rstrip()):]

def commands(item):
    return [c for c in [item["activation"],*item.get("secondary_commands",[])] if c.get("spoken_cue") and c.get("control",{}).get("documentation",{}).get("visible",True)]

def msg(item,key):
    val=item[key]["text"]
    if not isinstance(val,str) or not val.strip(): raise ValueError(f"Invalid locale text {key}")
    return val

def local_shell(root, filename):
    original=filename.parent.as_posix()+"/"
    doc=html.document_fromstring((root/filename).read_bytes(),parser=html.HTMLParser(encoding="utf-8"))
    doc.set("lang","es")
    for node in doc.iter():
        if not isinstance(node.tag,str): continue
        for attr in ("src","href","data-transcript-src","data-learned-src","data-search-src","data-source-src"):
            href=node.get(attr)
            if not href or href.startswith(("#","//","/")) or urlsplit(href).scheme: continue
            resolved=urljoin(PREFIX+original,href)
            target=urlsplit(resolved).path.removeprefix(PREFIX)
            # Reuse the same assets and original media; select the localized page
            # only for a route with an actual Spanish equivalent.
            candidate=root/"es"/target
            if attr=="href" and node.tag=="a" and (candidate/"index.html").is_file():
                resolved=PREFIX+"es/"+resolved.removeprefix(PREFIX)
            node.set(attr,resolved)
        if node.tag not in {"script","style"}: node.text=phrase(node.text)
        node.tail=phrase(node.tail)
        for attr in ("aria-label","placeholder","title"):
            if attr in node.attrib: node.set(attr,phrase(node.get(attr)))
    nav=one(doc,"//*[@id='ocf-staging-language']")
    nav.set("aria-label","Idioma")
    one(nav,"./span").text="Sitio de pruebas · Traducción provisional"
    for link in nav.xpath("./a"):
        if link.get("lang")=="es": link.set("aria-current","page")
        else: link.attrib.pop("aria-current",None)
    for script in doc.xpath("//script[@src]"):
        if "/assets/js/docs.js?" in script.get("src"):
            script.set("src",PREFIX+"es/practice-assets/js/docs-es.js?v=shared-layout-1")
    return doc

def write(doc, path):
    target=html.tostring(doc,encoding="utf-8",doctype="<!doctype html>",method="html")
    if b'noindex' not in target: raise ValueError(f"missing noindex on {path}")
    path.write_bytes(target+b"\n")

def browser_bundle(root):
    """Compile a Spanish browser bundle from the same English interaction code."""
    code=(root/"assets/js/app.js").read_text()
    changes=(
      ("fetch('../browse-catalog.json')","fetch('../../browse-catalog.json')"),
      ("fetch('../source.json')","fetch('../../source.json')"),
      ("title: session.title || fn.title,","title: session.title || fn.title, guideTitle: documentation.byId?.[fn.function_id]?.title || (fn.function_id ? fn.title : 'Aprendizaje de preparación'),"),
      (" : '../preparation-learning/',"," : '../../preparation-learning/',"),
      ("const page = el('a', item.title);","const page = el('a', item.guideTitle || item.title);"),
      ("Spoken cue:","Comando hablado:"),
      ("Published recording available","Grabación original en inglés"),
      ("No recording in the verified catalog","Sin grabación en el catálogo verificado"),
      ("Artwork unavailable","Portada no disponible"),
      ("const guideLabel = `Open ${item.title} guide`;","const guideLabel = `Abrir la guía de ${item.guideTitle || item.title}`;"),
      ("'Show player'","'Mostrar reproductor'"),
      ("} recordings`","} grabaciones`"),
      ("No exact match; showing close title or cue matches. ","No hay coincidencias exactas; se muestran resultados similares. "),
      ("${visible.size} matching session ${visible.size === 1 ? 'edition' : 'editions'}","${visible.size} ${visible.size === 1 ? 'edición coincidente' : 'ediciones coincidentes'}"),
      ("No session editions match these filters","Ninguna edición coincide con estos filtros"),
    )
    for source,result in changes:
        count=code.count(source)
        if count==0: raise ValueError(f"Shared browse runtime changed: {source}")
        code=code.replace(source,result)
    (root/"es/browse.js").write_text(code)


def render(root, core):
    rows={}
    for f in sorted((core/"locales/es").glob("OCF-*.yaml")):
        item=yaml.safe_load(f.read_text())
        key=item["function_id"]
        assert ID.fullmatch(key) and item["locale"]=="es" and key not in rows
        rows[key]=item
    assert len(rows)==59
    english={item["function_id"]:item for f in (core/"locales/en-US").glob("OCF-*.yaml") for item in [yaml.safe_load(f.read_text())]}
    assert rows.keys()==english.keys()
    index=json.loads((root/"documentation-index.json").read_text())
    assert {r["function_id"] for r in index["functions"]}==rows.keys()
    projected={}
    for row in index["functions"]:
        item=rows[row["function_id"]]
        row["title"],row["description"]=msg(item,"title"),msg(item,"description")
        row["primary_category_label"]=CATEGORIES.get(row["primary_category"],row["primary_category_label"])
        row["cues"]=[msg(c,"spoken_cue") for c in commands(item)]
        row["search_terms"]=[row["title"],row["description"],*row["cues"]]
        projected[row["function_id"]]=row
    (root/"es/documentation-index.json").write_text(json.dumps(index,ensure_ascii=False,separators=(",",":"))+"\n")
    out=local_shell(root,Path("functions/index.html"))
    one(out,"//title").text="Explorar y escuchar — OCF"
    cards=out.xpath("//*[@data-function-card]")
    assert len(cards)==59 and {c.get("data-learned-id") for c in cards}==rows.keys()
    for card in cards:
        key=card.get("data-learned-id"); row=projected[key]
        one(card,"./h2/a").text=row["title"]
        card.xpath("./p")[1].text=row["description"]
        card.xpath("./p")[0].text=f"{row['primary_category_label']} · {key}"
        card.set("data-search"," ".join([key,row["title"],row["description"],*row["cues"]]).casefold())
    for opt in out.xpath("//*[@id='category-filter']/option[@value]"):
        if opt.get("value") in CATEGORIES: opt.text=CATEGORIES[opt.get("value")]
    for group in out.xpath("//*[@data-domain-group]"):
        cat=group.get("data-domain-group")
        if cat in CATEGORIES: one(group,"./h2").text=CATEGORIES[cat]
    one(out,"//script[contains(@src,'/assets/js/app.js?')]").set("src",PREFIX+"es/browse.js?v=shared-layout-1")
    write(out,root/"es/functions/index.html")
    browser_bundle(root)
    technical_copy=json.loads((root/"tools/locales/es-guide-technical.json").read_bytes())
    for key,item in rows.items():
        filename=Path("functions")/key/"index.html"
        doc=local_shell(root,filename)
        title=msg(item,"title")
        one(doc,"//title").text=title+" — OCF"
        one(doc,"//h1").text=title
        one(doc,"//*[@id='overview']").text=msg(item,"description")
        one(doc,"//nav[contains(@class,'breadcrumbs')]/span").text=title
        blocks=doc.xpath("//section[contains(concat(' ',normalize-space(@class),' '),' command-block ')]")
        source_ids={msg(c,"spoken_cue").strip().casefold():c["command_id"] for c in commands(english[key])}
        localized={c["command_id"]:c for c in commands(item)}
        for block in blocks:
            cue=one(block,"./p[@class='spoken-cue']/strong").text_content().strip().casefold()
            if cue not in source_ids or source_ids[cue] not in localized:
                raise ValueError(f"No canonical locale command for {key}: {cue}")
            c=localized[source_ids[cue]]
            one(block,"./p[@class='spoken-cue']/strong").text=msg(c,"spoken_cue")
            notes=block.xpath("./p[not(@class)]")
            for node in notes: node.getparent().remove(node)
            heading=one(block,"./h4")
            for field in ("usage","explanation"):
                if field in c:
                    node=html.Element("p");node.text=msg(c,field);heading.addprevious(node)
            for node in block.xpath("./ol|./p[@class='not-specified']"): node.getparent().remove(node)
            if c.get("control",{}).get("procedure",{}).get("status","documented" if c.get("procedure_steps") else "")=="documented":
                ol=html.Element("ol");steps=[]
                for step in c.get("procedure_steps",[]):
                    value=(step["operation"],msg(step,"instruction"))
                    if not steps or steps[-1]!=value: steps.append(value)
                for _,value in steps: etree.SubElement(ol,"li").text=value
                block.append(ol)
            else:
                node=html.Element("p",{"class":"not-specified"});node.text="No hay pasos de activación publicados para este comando.";block.append(node)
        localize_guide_recording_controls(doc)
        localize_guidance(doc,item,technical_copy)
        write(doc,root/"es"/filename)

if __name__=="__main__":
    arg=argparse.ArgumentParser();arg.add_argument("root",type=Path);arg.add_argument("core",type=Path)
    options=arg.parse_args();render(options.root,options.core)
    apply_examples(options.root,options.core)
