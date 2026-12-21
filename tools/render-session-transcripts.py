"""Render readable untimed staging text from a verified canonical script projection.

Only localized text and stable function IDs leave build scratch. Never ship the
app receipt itself, a private test pack, or subtitle claims without matching audio.
"""
import argparse
import hashlib
import itertools
import json
from pathlib import Path
import re
from lxml import html, etree

STAGING_PINS = {
    "es": "226804ccf1533dc7b7bfce2c1514a7c7b8b3092bebda9a6ebd54843b3cbe11af",
    "pt-BR": "8c1acffbe9c549af78a1ab8047bc539e67716534cd6057e1cba103df007ce920",
}
CORE = "cd221c5d39d21a071419607753f546948287b13e"
PREFIX = "/ocf-website-staging/"

def sha(b):
    return hashlib.sha256(b).hexdigest()

def render(root, receipt, locale):
    config=json.loads((root/"tools/site-locales.json").read_text())
    assert locale in config["locales"] and locale!=config["default"], "locale is not enabled on staging"
    base=root/config["locales"][locale]["path"]
    copy=json.loads((root/f"tools/locales/{locale}-transcript-ui.json").read_text())
    raw=receipt.read_bytes()
    assert sha(raw)==STAGING_PINS[locale]
    pack=json.loads(raw)
    assert pack["schema"]=="ocf-app-personal-script-draft/v1" and pack["core_revision"]==CORE
    assert pack["locale"]==locale and pack["status"]=="provisional"
    assert not pack["production_authorized"] and not pack["official_audio_available"]
    assert len(pack["functions"])==59
    rows={row["id"]:row for row in pack["functions"]}
    assert len(rows)==59
    guides={p.parent.name for p in (base/"functions").glob("OCF-*/index.html")}
    assert guides==rows.keys()
    out=base/"transcriptions"
    out.mkdir(exist_ok=True)
    events=set(); occurrences=0
    for key,row in rows.items():
        assert re.fullmatch(r"OCF-[A-Z]+-\d{3}",key) and row["status"]=="ready-for-text-preview"
        title=row["title"]
        source_file=base/"functions"/key/"index.html"
        doc=html.document_fromstring(source_file.read_bytes(),parser=html.HTMLParser(encoding="utf-8"))
        box,=doc.xpath("//*[@id='guion-es']")
        src,=box.xpath(".//a[@href]")
        source=src.get("href")
        assert source.startswith("https://github.com/ocfproject-org/open-consciousness-functions/blob/")
        for child in list(box): box.remove(child)
        etree.SubElement(box,"h2",id="guion-es-title").text=copy["heading"]
        etree.SubElement(box,"p").text=copy["intro"]+" "+copy["audio"]
        file=f"{key}-{locale}.txt"
        download=etree.SubElement(box,"p")
        etree.SubElement(download,"a",href=PREFIX+config["locales"][locale]["path"]+"/transcriptions/"+file,download=file).text=copy["download"]
        etree.SubElement(download,"a",href=source,**{"class":"transcript-source"}).text=copy["source"]
        details=etree.SubElement(box,"details",**{"class":"localized-session-transcript"})
        etree.SubElement(details,"summary").text=copy["read"]
        lines=[title,copy["heading"],"",copy["intro"],copy["audio"]]
        rendered=[]
        for section, group in itertools.groupby(row["events"],key=lambda event:event["section"]):
            heading=copy["sections"][section]
            etree.SubElement(details,"h3").text=heading
            lines.extend(("",heading,""))
            for event in group:
                text=event["text"]
                assert event["locale"]==locale and sha(text.encode())==event["revision"]
                assert "{{" not in text and "}}" not in text
                etree.SubElement(details,"p",**{"data-prompt-key":event["key"]}).text=text
                lines.extend((text,""))
                rendered.append(text)
                events.add(event["key"])
                occurrences+=1
        assert rendered==[event["text"] for event in row["events"]]
        (out/file).write_text("\n".join(lines).rstrip()+"\n",encoding="utf-8")
        source_file.write_bytes(html.tostring(doc,encoding="utf-8",doctype="<!doctype html>")+b"\n")
    assert occurrences==2556 and len(events)==235
    print(f"{locale}: 59 untimed web and text transcripts, {occurrences} exact spoken prompts, {len(events)} stable prompt keys")
if __name__=="__main__":
    arg=argparse.ArgumentParser()
    arg.add_argument("root",type=Path);arg.add_argument("receipt",type=Path);arg.add_argument("locale")
    o=arg.parse_args();render(o.root,o.receipt,o.locale)
