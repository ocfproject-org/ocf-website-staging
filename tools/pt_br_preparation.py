"""Translate a standalone preparation page and append its exact provisional script."""
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
import sys

from lxml import etree
from pt_br_native_apps import translate_main
from site_chrome import dictionary

TRANSCRIPT_SHA = "1622be7a467e6bb44d1ce2e86928a2effc4642bbf5b3540358443c4ea7628709"
FILENAME = "preparation-learning-pt-BR.txt"
CORE = "cd221c5d39d21a071419607753f546948287b13e"


def localize_metadata(value):
    if re.fullmatch(r"(?:audio-[-.\w]+|[0-9a-f]{7,64}|SHA-256 [0-9a-f]{64})", value):
        return value
    if re.fullmatch(r"(?:FLAC|MP3) · .+ Hz · 2 channels · .+", value):
        return value.replace("2 channels", "2 canais")
    if match := re.fullmatch(r"en-US · Mike — Original Voice · edition ([\d.]+)", value):
        return f"en-US · Mike — voz original · edição {match[1]}"
    if match := re.fullmatch(r"Listen to Preparation Learning, en-US, edition ([\d.]+)", value):
        return f"Ouvir a sessão de preparação em inglês, edição {match[1]}"
    if match := re.fullmatch(r"Report an issue with Preparation Learning, en-US, Mike — Original Voice, edition ([\d.]+) \(opens GitHub\)", value):
        return f"Relatar um problema na sessão de preparação, en-US, Mike — voz original, edição {match[1]} (abre o GitHub)"
    if match := re.fullmatch(r"Read transcript — edition ([\d.]+) \(en-US\)", value):
        return f"Ler a transcrição em inglês — edição {match[1]}"
    if match := re.fullmatch(r"(Download transcript text|Download timed subtitles|Original release asset, (?:TXT|VTT)) for Preparation Learning, edition ([\d.]+), en-US", value):
        action = match[1].replace("Download transcript text", "Baixar a transcrição em texto").replace("Download timed subtitles", "Baixar legendas sincronizadas").replace("Original release asset", "Arquivo original do lançamento")
        return f"{action} da sessão de preparação, edição {match[2]}, em inglês"
    return None


def project(doc, tools, core, local, prefix):
    labels = dictionary(tools / "locales" / "pt-BR-preparation.tsv")
    for element in doc.xpath("//main//*|//main"):
        if not isinstance(element.tag, str):
            continue
        raw_values = [] if element.tag in {"code", "pre", "script", "style"} else [element.text, element.get("aria-label")]
        if element.tag != "main":
            raw_values.append(element.tail)
        for raw in raw_values:
            key = " ".join((raw or "").split())
            if key and key not in labels and (localized := localize_metadata(key)) is not None:
                labels[key] = localized
    # Keep the exact media certificates, source references, hrefs, and stable controls untouched.
    main = translate_main(doc, labels)
    title, = doc.xpath("//title")
    title.text = "Sessão de preparação — OCF"
    for node in doc.xpath("//meta[@property='og:title']"):
        node.set("content", title.text)
    for node in doc.xpath("//meta[@name='description' or @property='og:description']"):
        node.set("content", "Aprenda a se preparar para as funções do OCF. Ouça a gravação em inglês ou leia o roteiro provisório em português.")
    target = local / "transcriptions" / FILENAME
    env = {**os.environ, "PYTHONPATH": str(core / "scripts"), "PYTHONDONTWRITEBYTECODE": "1"}
    output = subprocess.check_output([os.environ.get("OCF_CORE_PYTHON", sys.executable), str(tools / "pt_br_preparation_text.py"), str(target)], env=env, text=True)
    texts = json.loads(output.splitlines()[-1])
    raw = target.read_bytes()
    if sha256(raw).hexdigest() != TRANSCRIPT_SHA:
        raise ValueError("The complete Portuguese preparation transcript digest changed")
    if len(texts) != 52 or ("\n\n".join(texts) + "\n").encode() != raw:
        raise ValueError("Expected all 52 exact preparation lines")
    heading, = main.xpath(".//h1")
    section = etree.Element("section", id="preparacao-roteiro-pt-br")
    heading.getparent().addnext(section)
    etree.SubElement(section, "h2").text = "Roteiro da sessão de preparação em português do Brasil"
    etree.SubElement(section, "p").text = "Texto provisório, sem marcações de tempo. As gravações oficiais e suas transcrições sincronizadas continuam em inglês."
    link = etree.SubElement(section, "a", href=prefix + "pt-br/transcriptions/" + FILENAME, download=FILENAME)
    link.text = "Baixar o roteiro em português (TXT)"
    origin = etree.SubElement(section, "a", href=f"https://github.com/ocfproject-org/open-consciousness-functions/blob/{CORE}/locales/pt-BR/preparation-learning-002.yaml")
    origin.text = "Consultar a fonte canônica"
    details = etree.SubElement(section, "details")
    etree.SubElement(details, "summary").text = "Ler o roteiro completo"
    for text in texts:
        etree.SubElement(details, "p").text = text
    return {"lines": len(texts), "sha256": TRANSCRIPT_SHA}
