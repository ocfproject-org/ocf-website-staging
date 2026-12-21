"""Localize the My Morning routine presentation, never its saved cue authority."""
import json
from pathlib import Path
import re

from lxml import html

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "assets/js/morning.js"
MAP = ROOT / "tools/locales/morning-routine-display.tsv"
FIXED = {
    "es": {
        "snapshot": "Versión personal. No se ha verificado por separado el texto importado ni su equivalencia con el comando de la grabación.",
        "language": "Los comandos guardados conservan su idioma original. Consulta la guía traducida para ver el comando de esa edición.",
        "heading": ("guía", "Printed: ", "Impreso: ", "OCF guide cue.", "Comando de la guía de OCF."),
        "count": "opciones de comandos disponibles. Elige una.",
        "moved": "Movido a la posición ${target+1} y guardado.",
        "button": "comando",
        "error": "No se pudo guardar la rutina. Vuelve a cargar los datos guardados e inténtalo de nuevo.",
    },
    "pt-br": {
        "snapshot": "Versão pessoal. O texto importado e a equivalência com o comando da gravação não foram verificados separadamente.",
        "language": "Os comandos salvos mantêm o idioma original. Consulte o guia traduzido para ver o comando daquela edição.",
        "heading": ("guia", "Printed: ", "Impresso: ", "OCF guide cue.", "Comando do guia do OCF."),
        "count": "opções de comandos disponíveis. Escolha uma.",
        "moved": "Movido para a posição ${target+1} e salvo.",
        "button": "comando",
        "error": "Não foi possível salvar a rotina. Recarregue os dados salvos e tente de novo.",
    },
}


def literal(value):
    return json.dumps(value, ensure_ascii=False)


def render(locale, messages):
    base = SOURCE.read_text()
    home = ROOT / locale
    data = json.loads((home / "documentation-index.json").read_bytes())
    titles = {r["function_id"]: r["title"] for r in data["functions"]}
    if len(titles) != 59 or any(not v for v in titles.values()):
        raise ValueError("Locale guide title inventory is incomplete")
    fixed = FIXED[locale]

    def exact(old, new, count=1):
        nonlocal base
        if base.count(old) != count:
            raise ValueError(f"Reviewed routine runtime changed: {old}")
        base = base.replace(old, new)

    def local(match):
        old = match[1]
        return literal(messages[old]) if old in messages and old not in {"mode", "activation"} else match[0]

    base = re.sub(r"'([^'\n]*)'", local, base)
    # Only labels are hydrated; the verified guide snapshots, historical cue
    # phrases, original names/source references, and store model remain intact.
    exact("const model=window.ocfMorningState;", "const model=window.ocfMorningState;\nconst l10n=" +
          json.dumps(messages, ensure_ascii=False, separators=(",", ":")) +
          ";\nconst guideTitles=" + json.dumps(titles, ensure_ascii=False, separators=(",", ":")) +
          ";\nconst display=value=>l10n[value]||value;\nconst warning=value=>value&&display(value);\n" +
          "const failure=error=>l10n[error.message]||" + literal(fixed["error"]) + ";")
    exact("function describe(row,parent){", "const guideTitle=subject=>guideTitles[subject]||store.subjects[subject].title;\n function describe(row,parent){")
    exact("store.subjects[row.subject].title", "guideTitle(row.subject)", 3)
    for before, after, count in (
        ("${entry.roleLabel}", "${display(entry.roleLabel)}", 3),
        ("${entry.evidenceLabel}", "${display(entry.evidenceLabel)}", 3),
        ("${model.historical[row.command].roleLabel}", "${display(model.historical[row.command].roleLabel)}", 1),
        ("${model.historical[row.command].evidenceLabel}", "${display(model.historical[row.command].evidenceLabel)}", 1),
        ("Original Human Plus · ${entry.title}", "Human Plus original · ${entry.title}", 1),
        ("Original Human Plus · ${display(model.historical", "Human Plus original · ${display(model.historical", 1),
        ("Original Human Plus; ${display(entry.roleLabel)}", "Human Plus original; ${display(entry.roleLabel)}", 1),
        (" · guide ${row.guide.commit.slice(0,8)}", " · " + fixed["heading"][0] + " ${row.guide.commit.slice(0,8)}", 1),
        (fixed["heading"][1], fixed["heading"][2], 1),
        (fixed["heading"][3], fixed["heading"][4], 1),
        ("Personal snapshot; imported text is not independently verified. Recording cue equivalence is not verified.", fixed["snapshot"], 1),
        ("${c.role}; ${row.command};", "${display(c.role)}; ${row.command};", 1),
        ("${count} available cue choices. Choose one explicitly.", "${count} " + fixed["count"], 1),
        ("Moved to position ${target+1} and saved.", fixed["moved"], 1),
        ("${name}: cue ${index+1}", "${name}: " + fixed["button"] + " ${index+1}", 1),
        ("Edit custom cue ${index+1}", messages["Edit custom cue"] + " ${index+1}", 1),
        ("Remove cue ${index+1}", messages["Remove"] + " " + fixed["button"] + " ${index+1}", 1),
        ("[text,store.warning]", "[text,warning(store.warning)]", 1),
        ("node('p',e.message,body)", "node('p',failure(e),body)", 1),
        ("+e.message+' '+store.warning", "+failure(e)+' '+warning(store.warning)", 1),
        ("+store.warning;editorStatus.focus()", "+warning(store.warning);editorStatus.focus()", 1),
    ):
        exact(before, after, count)
    exact("  const records=await store.read();", "  node('p'," + literal(fixed["language"]) + ",body);\n  const records=await store.read();")
    (home / "practice-assets/js" / f"morning-{locale}.js").write_text(base)
    f = home / "my-morning/index.html"
    doc = html.document_fromstring(f.read_bytes(), parser=html.HTMLParser(encoding="utf-8"))
    script, = doc.xpath(f"//script[contains(@src,'morning-{locale}.js')]")
    script.set("src", script.get("src").split("?")[0] + "?v=locale-routine-1")
    f.write_bytes(html.tostring(doc, encoding="utf-8", doctype="<!doctype html>") + b"\n")


if __name__ == "__main__":
    rows = [line.split("\t") for line in MAP.read_text().splitlines()]
    for i, language in enumerate(("es", "pt-br"), 1):
        render(language, {row[0]: row[i] for row in rows})
