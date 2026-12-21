"""Enable share controls on staging without copying search, hash, or user state."""
from pathlib import Path
from lxml import html

prefix="/ocf-website-staging/"
root=Path(".")
source=(root/"assets/js/share.js").read_text()
source=source.replace("url.origin !== 'https://ocfproject.org'","(url.origin !== location.origin || !url.pathname.startsWith('/ocf-website-staging/'))")
source=source.replace("""  const canonical = document.querySelector('link[rel="canonical"]');
  const url = canonical && publicURL(canonical.getAttribute('href'));""","""  const path = panel?.dataset.stagingSharePath;
  const url = path && publicURL(new URL(path, location.origin).href);
  const spanish = document.documentElement.lang === 'es';""")
source=source.replace("'Automatic copying is unavailable. Copy the page link below.'","spanish ? 'No se puede copiar automáticamente. Copia el enlace que aparece abajo.' : 'Automatic copying is unavailable. Copy the page link below.'")
source=source.replace("'Link copied.'","spanish ? 'Enlace copiado.' : 'Link copied.'")
assert "stagingSharePath" in source
(root/"staging-share.js").write_text(source)
for file in root.rglob("index.html"):
    data=file.read_bytes()
    if b'data-page-share' not in data:continue
    d=html.document_fromstring(data,parser=html.HTMLParser(encoding="utf-8"))
    nodes=d.xpath("//*[@data-page-share]")
    if not nodes:continue
    assert len(nodes)==1
    nodes[0].set("data-staging-share-path",prefix+(file.parent.as_posix()+"/" if file.parent.parts else ""))
    scripts=[s for s in d.xpath("//script[@src]") if "/share.js" in s.get("src") or "/staging-share.js" in s.get("src")]
    # Relative assets/js/share.js and Spanish practice-assets/js/share.js
    # also match the full '/share.js' suffix.
    assert len(scripts)==1,file
    scripts[0].set("src",prefix+"staging-share.js?v=1")
    file.write_bytes(html.tostring(d,encoding="utf-8",doctype="<!doctype html>")+b"\n")
