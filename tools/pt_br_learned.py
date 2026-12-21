"""Project display copy into the exact shared learned client; never touch record identity."""
from hashlib import sha256
import json
from pathlib import Path

SOURCE = "assets/js/learned.js"
PIN = "10798d6a54dcc2089b5186fd207a9548c44260f79c69ac99acd7aa850ad61e9d"
LABELS = Path(__file__).with_name("locales") / "pt-BR-learned.json"
TEMPLATES = (
    (" (recording edition ${r.edition})", " (edição da gravação ${r.edition})"),
    (", ${r.locale}, voice ${r.voice}", ", ${r.locale}, voz ${r.voice}"),
    ("Website guide ${current.guide.commit.slice(0,7)}", "Guia do site ${current.guide.commit.slice(0,7)}"),
    ("Recording source ${recording.source_commit.slice(0,7)}", "Fonte da gravação ${recording.source_commit.slice(0,7)}"),
    ("Frozen recording snapshot ${recording.render_source.snapshot_sha256}", "Registro congelado da gravação ${recording.render_source.snapshot_sha256}"),
    ("Mark learned: ${current.title}", "Marcar como aprendido: ${displayTitle(id,data)}"),
    ("Saved items: ${data.subjects[id].title}", "Itens salvos: ${displayTitle(id,data)}"),
    ("${labels[kind]} ${on?'added':'removed'} for ${data.subjects[id].title}.",
     "${on?'Marcação adicionada':'Marcação removida'}: ${labels[kind]} — ${displayTitle(id,data)}."),
    ("${labels[kind]}: ${data.subjects[id].title}", "${labels[kind]}: ${displayTitle(id,data)}"),
    ("${labels[kind]} — saved in this browser", "${labels[kind]} — salvo neste navegador"),
    ("${data.subjects[record.subject].title} —", "${displayTitle(record.subject,data)} —"),
    ("Saved ${record.markedAt.slice(0, 10)}.", "Salvo em ${record.markedAt.slice(0, 10)}."),
    ("Saved website guide ${record.guide.commit.slice(0, 7)}", "Guia do site salvo ${record.guide.commit.slice(0, 7)}"),
    ("Tracked public-guide fingerprint: ${record.guide.fingerprint}", "Identificador do guia público acompanhado: ${record.guide.fingerprint}"),
    ("Recording source ${r.source_commit.slice(0, 7)}", "Fonte da gravação ${r.source_commit.slice(0, 7)}"),
    ("Recording master SHA-256:", "SHA-256 da gravação-mestre:"),
    ("Frozen render snapshot:", "Registro congelado da renderização:"),
    ("Published release notes for ${current.tag}", "Notas de lançamento publicadas de ${current.tag}"),
    ("Saved: ${before[key]", "Salvo: ${before[key]"),
    ("Current: ${after[key]", "Atual: ${after[key]"),
    ("} learned functions · ${", "} funções aprendidas · ${"),
    ("} favorites · ${", "} favoritos · ${"),
    ("} to do · ${", "} para fazer · ${"),
    ("} custom affirmations · ${", "} afirmações personalizadas · ${"),
    ("} My Morning favorites`", "} favoritos da Minha manhã`"),
    ("Saved items unavailable: ${error.message}", "Itens salvos indisponíveis: ${error.message}"),
    ("The ${affirmations.MAX_CUSTOM} custom-line limit is reached. Back up and remove a line first.",
     "O limite de ${affirmations.MAX_CUSTOM} frases personalizadas foi atingido. Faça um backup e remova uma frase primeiro."),
    ("Import interrupted after adding ${result.learned} learned versions, ${result.flags} personal marks, ${result.custom} custom lines and ${result.favorites} My Morning favorites and ${result.routine} routine cues. These are additions already made, not a complete import.",
     "Importação interrompida após adicionar ${result.learned} versões aprendidas, ${result.flags} marcações pessoais, ${result.custom} frases personalizadas, ${result.favorites} favoritos da Minha manhã e ${result.routine} frases da rotina. Essas adições já foram feitas, mas a importação está incompleta."),
    ("Existing unrelated records were not deleted. Review current data before retrying.",
     "Os demais registros existentes não foram excluídos. Confira os dados atuais antes de tentar novamente."),
    ("${additions.length} new learned versions; ${candidate.records.length-additions.length} already saved; ${candidate.flags.length} Favorite/To Do marks to merge. Existing states and versions are retained. Imported snapshots are unverified personal claims.",
     "${additions.length} novas versões aprendidas, ${candidate.records.length-additions.length} já salvas e ${candidate.flags.length} marcações de Favorito ou Para fazer para combinar. Os estados e as versões atuais são mantidos. Os registros importados são relatos pessoais não verificados."),
    ("${incomingAffirmations.custom.length} custom affirmations and ${incomingAffirmations.favorites.length} My Morning favorites to merge. Conflicting custom lines are kept as separate copies; no existing lines are replaced. Older backups leave affirmations unchanged.",
     "${incomingAffirmations.custom.length} afirmações personalizadas e ${incomingAffirmations.favorites.length} favoritos da Minha manhã para combinar. Frases em conflito são mantidas em cópias separadas; nenhuma frase existente é substituída. Backups mais antigos não alteram afirmações."),
    ("${candidate.routine?.length||0} routine cues to merge. Existing order is kept; new cues are appended in backup order. Older backups leave the routine unchanged. Imported guide text is not independently verified.",
     "${candidate.routine?.length||0} frases da rotina para combinar. A ordem atual é mantida, e as novas frases são acrescentadas na ordem do backup. Backups mais antigos não alteram a rotina. O texto dos guias importados não foi verificado de forma independente."),
    ("${count} learned versions imported; personal marks merged. ${result.custom} custom lines and ${result.favorites} My Morning favorites and ${result.routine} routine cues added.",
     "${count} versões aprendidas importadas; marcações pessoais combinadas. Foram adicionadas ${result.custom} frases personalizadas, ${result.favorites} favoritos da Minha manhã e ${result.routine} frases da rotina."),
)


def project(english, localized, prefix, titles):
    raw = (english / SOURCE).read_bytes()
    if sha256(raw).hexdigest() != PIN:
        raise ValueError("Reconcile Portuguese learned UI with the current shared client")
    if len(titles) != 59 or any(not name for name in titles.values()):
        raise ValueError("Learned display requires 59 exact Portuguese guide titles")
    code = raw.decode("utf-8")
    for old, new in TEMPLATES:
        if code.count(old) != 1:
            raise ValueError(f"Unexpected learned runtime template: {old}")
        code = code.replace(old, new, 1)
    for source, target in json.loads(LABELS.read_bytes()).items():
        choices = ("'" + source + "'", json.dumps(source, ensure_ascii=False))
        if not any(x in code for x in choices):
            raise ValueError(f"Learned runtime label missing: {source}")
        for pattern in choices:
            code = code.replace(pattern, json.dumps(target, ensure_ascii=False))
    titles = dict(titles, **{"preparation:ocf": "Aprendizado da Preparação",
                            "preparation:human-plus": "Preparação oficial do Human Plus"})
    marker = "  const panel = document.querySelector('[data-learned-src]');"
    if code.count(marker) != 1:
        raise ValueError("Shared learned dialog entry point changed")
    code = code.replace(marker, "  const displayTitles = " + json.dumps(titles, ensure_ascii=False) +
                        ";\n  const displayTitle = (id,data) => displayTitles[id] || data.subjects[id].title;\n" +
                        marker, 1)
    (localized / "assets/learned-ui.js").write_text(code, encoding="utf-8")
    shared = f'{prefix}{SOURCE}?v={PIN[:16]}'
    practice = f'{prefix}pt-br/practice-assets/js/learned-pt-br.js?v={PIN[:16]}'
    edited = 0
    for page in localized.rglob("index.html"):
        body = page.read_text(encoding="utf-8")
        if "data-learned-src" not in body:
            continue
        old = practice if page.parent.name in {'affirmations','my-morning'} else shared
        if body.count(old) != 1:
            raise ValueError(f"Unexpected learned client in {page.relative_to(localized)}")
        page.write_text(body.replace(old, prefix + "pt-br/assets/learned-ui.js", 1), encoding="utf-8")
        edited += 1
    if not edited:
        raise ValueError("No localized learned entry points")
    return edited
