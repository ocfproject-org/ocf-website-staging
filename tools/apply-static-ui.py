"""Apply locale UI strings to existing static pages, preserving audio/source metadata."""
from collections import Counter
from pathlib import Path
import re
from lxml import html

ROOT=Path(".")
LANG="es"
PAIRS=dict(line.split("\t",1) for line in (ROOT/"tools/locales/es-web-ui.tsv").read_text().splitlines() if line)
STATS=Counter()
def tr(value):
    if not value: return value
    key=" ".join(value.split())
    target=PAIRS.get(key)
    if target is None:
        for pattern,repl in (
            (r"Edition (\d+\.\d+\.\d+)",r"Edición \1"),
            (r"Read transcript — edition ([^ ]+) \(en-US\)",r"Leer la transcripción en inglés — edición \1"),
            (r"((?:en-US|English) · [^·]+ · )edition (.+)",r"\1edición \2"),
            (r"Canonical OCF source at ([0-9a-f]{12})",r"Fuente canónica de OCF en \1"),
            (r"locale resource at pinned commit ([0-9a-f]{12})",r"Archivo original en inglés, revisión \1"),
            (r"View source changes for (.+)",r"Ver cambios en el archivo original de \1"),
            (r"((?:Listen to|Download|Select)) (.+), edition (\S+)",None),
        ):
            match=re.fullmatch(pattern,key)
            if match:
                if repl is None:
                    verbs={"Listen to":"Escuchar","Download":"Descargar","Select":"Seleccionar"}
                    target=f"{verbs[match[1]]} {match[2]}, edición {match[3]}"
                else: target=match.expand(repl)
                break
    if target is None:return value
    STATS[key]+=1
    start=len(value)-len(value.lstrip())
    return value[:start]+target+value[len(value.rstrip()):]

ASSETS = {
    'playback-controls.js': {"' of '": "' de '", "Press Space to play or pause.": "Pulsa Espacio para reproducir o pausar."},
    'share.js': {},
    'editions.js': {},
}
def localize_runtime():
    dest=ROOT/"es/assets/ui"; dest.mkdir(parents=True,exist_ok=True)
    for name,extra in ASSETS.items():
        source=(ROOT/"assets/js"/name).read_text()
        for key,value in PAIRS.items():
            if "'" not in key and "'" not in value: source=source.replace("'"+key+"'","'"+value+"'")
        for key,value in extra.items(): source=source.replace(key,value)
        (dest/name).write_text(source)

def static():
    for f in sorted((ROOT/LANG).rglob("index.html")):
        d=html.document_fromstring(f.read_bytes(),parser=html.HTMLParser(encoding="utf-8"))
        for n in d.iter():
            if not isinstance(n.tag,str): continue
            if n.tag not in {"script","style","code","time","pre"}: n.text=tr(n.text)
            n.tail=tr(n.tail)
            for a in ("aria-label","placeholder","title"):
                if a in n.attrib: n.set(a,tr(n.get(a)))
        for script in d.xpath("//script[@src]"):
            name=script.get("src").split("?")[0].rsplit("/",1)[-1]
            if name in ASSETS: script.set("src","/ocf-website-staging/es/assets/ui/"+name+"?v=es-ui-1")
        f.write_bytes(html.tostring(d,encoding="utf-8",doctype="<!doctype html>")+b"\n")

def dynamic():
    f=ROOT/LANG/"browse.js"
    s=f.read_text()
    for key,target in PAIRS.items():
        # Translate complete JS user-visible literals without touching IDs,
        # release URL strings, recordings or hidden internal fields.
        if "'" not in key and "'" not in target: s=s.replace("'"+key+"'","'"+target+"'")
    swaps=[
      ("' Hide session details until I reveal them'","' Ocultar los detalles de la sesión hasta que los muestre'"),
      ("`Player format: ${player.dataset.sessionFormat.toUpperCase()}`","`Formato de reproducción: ${player.dataset.sessionFormat.toUpperCase()}`"),
      ("`Listen to ${item.title}, ${item.locale}, ${item.voice}, edition ${item.edition}`","`Escuchar ${item.title}, ${item.locale}, ${item.voice}, edición ${item.edition}`"),
      ("`Listen to ${current.title}, ${current.locale}, ${current.voice}, edition ${current.edition}`","`Escuchar ${current.title}, ${current.locale}, ${current.voice}, edición ${current.edition}`"),
      ("`Show player for ${item.title}, ${item.locale}, ${item.voice}, edition ${item.edition}`","`Mostrar el reproductor de ${item.title}, ${item.locale}, ${item.voice}, edición ${item.edition}`"),
      ("`Select ${format}`","`Seleccionar ${format}`"),
      ("` Select ${format}`","` Seleccionar ${format}`"),
      ("`Download ${format}`","`Descargar ${format}`"),
      ("`${format} file details`","`Detalles del archivo ${format}`"),
      ("'Release filename: '","'Nombre del archivo publicado: '"),
      ("`Collections and companion files — v${release.version}`","`Colecciones y archivos complementarios — v${release.version}`"),
      ("`Report an issue with ${session.title}, ${session.locale}, ${session.voice}, edition ${session.edition} (opens GitHub)`","`Comunicar un problema con ${session.title}, ${session.locale}, ${session.voice}, edición ${session.edition} (abre GitHub)`"),
      ("`Edition ${current.edition}`","`Edición ${current.edition}`"),
      ("' (hidden by filters)'","' (oculto por los filtros)'"),
      ("'edition remains' : 'editions remain'","'edición sigue' : 'ediciones siguen'"),
      (" nonmatching "," sin coincidencia "),
      (" available below"," disponible más abajo"),
    ]
    for a,b in swaps: s=s.replace(a,b)
    f.write_text(s)
if __name__=="__main__":
    localize_runtime()
    static()
    dynamic()
    print(f"{sum(STATS.values())} static UI text/attribute occurrences across {len(STATS)} distinct source strings")
