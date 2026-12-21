"""Project Listening and device guidance using the untouched shared English shell."""
from hashlib import sha256
import json
from pathlib import Path

from site_chrome import dictionary

ROUTES = {
    "listening/": "Guia de escuta",
    "listening/android/": "Configurações de áudio no Android",
    "listening/ios/": "Configurações de áudio no iPhone e iPad",
    "listening/linux/": "Configurações de áudio no Linux",
    "listening/macos/": "Configurações de áudio no macOS",
    "listening/windows/": "Configurações de áudio no Windows",
}
ATTRIBUTES = ("aria-label", "title", "placeholder", "alt", "label")
SKIP = {"code", "pre", "script", "style"}
STEREO_SOURCE_SHA = "e8b288758c17161e2797f9443babbaa35abaae7d0f28f613d4b36ca6ef2995f0"
STEREO_LABELS = {
    "Test stopped.": "Teste interrompido.",
    "This browser does not support the interactive audio test. Use the device setup guides below.":
        "Este navegador não oferece suporte ao teste interativo de áudio. Consulte os guias de configuração abaixo.",
    "Preparing test…": "Preparando o teste…",
    "Both tones played. You can run the test again any time.":
        "Os dois tons foram reproduzidos. Você pode repetir o teste quando quiser.",
    "Test finished. Choose a channel to play again.":
        "Teste concluído. Escolha um canal para ouvir novamente.",
    "The audio test could not start. Check your browser audio permissions and try again.":
        "Não foi possível iniciar o teste de áudio. Verifique as permissões de áudio do navegador e tente novamente.",
}


class Listening:
    def __init__(self):
        self.copy = dictionary(Path(__file__).with_name("locales") / "pt-BR-listening.tsv")
        self.used = set()

    def project(self, doc, route):
        missing = set()

        def translate(value):
            key = " ".join(value.split())
            if not key:
                return value
            if key not in self.copy:
                missing.add(key)
                return value
            self.used.add(key)
            return value[:len(value) - len(value.lstrip())] + self.copy[key] + value[len(value.rstrip()):]

        (main,) = doc.xpath("//main")
        for node in main.iter():
            if not isinstance(node.tag, str):
                continue
            if node.tag not in SKIP and not any(n.tag in SKIP for n in node.iterancestors()):
                if node.text:
                    node.text = translate(node.text)
                for attr in ATTRIBUTES:
                    if node.get(attr):
                        node.set(attr, translate(node.get(attr)))
            if node is not main and node.tail:
                node.tail = translate(node.tail)
        if missing:
            raise ValueError(f"Missing Portuguese Listening strings in {route}: {sorted(missing)}")
        (title,) = doc.xpath("//title")
        title.text = ROUTES[route] + " — OCF"
        for node in doc.xpath("//meta[@property='og:title']"):
            node.set("content", title.text)
        for node in doc.xpath("//meta[@name='description' or @property='og:description']"):
            node.set("content", f"{ROUTES[route]}: reprodução estéreo, acessibilidade e preferências de áudio do OCF.")
        for node in doc.xpath("//nav[contains(@class,'breadcrumbs')]//a"):
            if node.text_content().strip() == "Home":
                node.text = "Início"
            elif node.text_content().strip() == "Listening Guide":
                node.text = ROUTES["listening/"]
        for node in doc.xpath("//nav[contains(@class,'breadcrumbs')]/span"):
            node.text = ROUTES[route]

    def receipt(self):
        if remaining := self.copy.keys() - self.used:
            raise ValueError(f"Stale Portuguese Listening strings: {sorted(remaining)}")
        return {"routes": len(ROUTES), "strings": len(self.used)}


def translate_stereo_runtime(english, target):
    raw = (english / "assets/js/docs.js").read_bytes()
    if sha256(raw).hexdigest() != STEREO_SOURCE_SHA:
        raise ValueError("Reconcile stereo label bindings after shared docs.js changed")
    code = raw.decode()
    for source, translated in STEREO_LABELS.items():
        old = "'" + source + "'"
        if code.count(old) != 1:
            raise ValueError(f"Stereo source label drift: {source}")
        code = code.replace(old, json.dumps(translated, ensure_ascii=False))
    old = "Playing ${channel === 0 ? 'left' : 'right'} channel only."
    if code.count(old) != 1:
        raise ValueError("Stereo channel status changed")
    code = code.replace(old, "Reproduzindo apenas o canal ${channel === 0 ? 'esquerdo' : 'direito'}.")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(code, encoding="utf-8")
