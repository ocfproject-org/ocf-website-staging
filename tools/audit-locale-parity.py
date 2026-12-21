"""Report every production-layout staging route without a real locale counterpart.

This is a structural gate, not a substitute for translating copy or running
browser journeys. Experimental routes are not part of the public navigation.
"""
import argparse
from pathlib import Path
from lxml import html

HOOKS=("data-share-copy","data-preparation-mark","data-learn-query","data-learn-category",
       "data-learn-type","data-learn-entry","data-test-channel","data-test-stop")
def route_set(root,locale):
    bilingual={}
    for en in sorted(root.rglob("index.html")):
        rel=en.relative_to(root)
        if rel.parts[0] in {locale,"experiments"} or rel.parts[0].startswith("."):continue
        path="/"+(str(rel.parent)+"/" if rel.parent.parts else "")
        es=root/locale/rel
        bilingual[path]=(en,es)
    return bilingual

def audit(root,locale):
    counts={"paired":0,"missing":0,"hook_mismatch":0}
    for route,(en,localized) in route_set(root,locale).items():
        if not localized.exists():
            print("missing",route);counts["missing"]+=1;continue
        counts["paired"]+=1
        a,b=[html.document_fromstring(f.read_bytes(),parser=html.HTMLParser(encoding="utf-8")) for f in (en,localized)]
        differences=[]
        for hook in HOOKS:
            x,y=[len(d.xpath(f"//*[@{hook}]")) for d in (a,b)]
            if x!=y:differences.append(f"{hook}:{x}/{y}")
        for tag, token in (("main","docs-main"),("header","docs-header"),("article","docs-content")):
            query=f"//{tag}[contains(concat(' ',normalize-space(@class),' '),' {token} ')]"
            x,y=[len(d.xpath(query)) for d in (a,b)]
            if x!=y:differences.append(f"shared-shell/{token}:{x}/{y}")
        if differences:
            counts["hook_mismatch"]+=1
            print("hook mismatch",route,", ".join(differences))
    print(counts)
    return counts

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("root",type=Path);p.add_argument("locale")
    p.add_argument("--require-all",action="store_true");a=p.parse_args()
    c=audit(a.root,a.locale)
    if a.require_all and (c["missing"] or c["hook_mismatch"]): raise SystemExit(1)
