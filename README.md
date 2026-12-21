# OCF website staging

This is a public, noindex test deployment. The live OCF website is [ocfproject.org](https://ocfproject.org/); this repository never deploys there.

The **Español** picker opens the provisional Spanish website. The current check covers all 59 function guides, affirmations, My Morning, and selected help and installation pages. English playback remains available; this does not publish translated recordings or transcripts. Switch back to English from the banner at the top of a page.

The English baseline, Spanish text revisions, and deployed scope are recorded in [staging-provenance.json](staging-provenance.json). This repository contains generated staging output, not the canonical source. Send corrections through the existing project repositories rather than editing generated pages directly.

## Spanish function pages

`tools/render-spanish-browse.py` projects canonical Spanish function text into the checked English static page structure. It reuses layout, navigation, search, filters, players, and the original release catalog. Function and command IDs carry the locale mapping; original recording IDs, URLs, checksums, and language are not translated. The script does not modify the English pages.

Run with Python 3.11 or later, PyYAML, and lxml against the English staging snapshot and the Core locale source revision recorded in provenance. The browser smoke test uses Playwright Core with Chrome and can target either a local project-path server or the public staging URL using `STAGE_URL`. This staging projection does not change the official site's build workflow, and some secondary controls still show English text.

## Language selection on staging

`tools/site-locales.json` is the single registry. A new entry supplies its stable BCP 47 locale tag, route prefix, native-language label, and explicit browser-language matching rule. Exact tags win; a base match is opt-in so a regional locale such as Brazilian Portuguese is not silently assumed for everyone with a different Portuguese locale. After generating the new locale with shared layouts, run `tools/render-language-routing.py` from this staging tree; it uses existing equivalent pages rather than guessing URLs. New locales should not be enabled in the registry before their matching homepage and routes exist.

The first visit to an English route uses the browser setting if that route has a translated equivalent. Every explicit Spanish URL stays Spanish. An explicit choice is saved in this site's local storage; **Browser default** removes that override. Direct links remain usable without JavaScript. For localized deep links, query strings and anchors survive when switching to an equivalent page. This is staging-only until layout/behavior parity passes on the official site's shared generator.

The Spanish website copy batch lives in `tools/locales/es-web-ui.tsv`. The staging tools apply it to shared layouts and generate localized player controls without rewriting original release metadata. Spanish guides link to the public Spanish script source separately; the published audio and edition-matched transcripts are still English. This staging website is not an app recording flow.

### Locale parity checks

The Spanish Learn pages reuse the real documentation shell, stable entry IDs,
search and filter hooks. `tools/render-shared-spanish-help.py` projects
existing translations onto that shell from the pre-port staging snapshot.
Run `tools/audit-locale-parity.py . es` to list missing routes and mismatched
interaction hooks. Use `--require-all` for a completion gate; the staging
build can deliberately retain untranslated routes while work continues.
The browser acceptance in `tools/test-spanish-help.cjs` checks search and
hash links, localized sharing, saved preparation across languages, and both
stereo channels. Matching structural counts alone does not prove translated
content or interaction parity.

### Brazilian Portuguese static shared chrome

The `pt-BR` translations in `tools/locales/pt-BR-site-chrome.tsv` cover
the shared header/navigation, footer, and static Preferences dialog. Run
`python tools/site_chrome.py .` and `python tools/test-site-chrome.py`
to audit the exact shared staging shell. The audit fails on new untranslated
shell labels and never writes a page, enables a locale, or changes the
existing English and Spanish outputs. A locale build can call
`project_chrome` on an isolated locale document and retain the existing DOM
hooks, links and settings.

This is a build input, not a Portuguese preview or rollout. The localized page
bodies, dynamic controls, equivalent routes, and browser acceptance must still
be integrated and checked before adding the locale to the picker. When added,
Brazilian Portuguese must match the exact `pt-BR` browser tag. This does not
authorize Portuguese from Portugal as a browser fallback or re-label the
official English recordings.

The private home-route rehearsal uses those same chrome translations and
the full Portuguese home text, including the exact pinned Portuguese function
names and Relax cue from Core `cd221c5d39d21a071419607753f546948287b13e`.
Run these commands against the generated staging tree from an isolated
checkout:

```sh
python tools/preview-pt-br-home.py --english-site . --output /tmp/ocf-pt-br-preview
node tools/test-pt-br-home.cjs . /tmp/ocf-pt-br-preview
```

The output is intentionally a home-only preview, not a standalone copy of the
site. The browser test serves it under the real staging path using the original
shared CSS, theme and other assets; untranslated destinations still lead to
their real English routes and are marked `hreflang="en-US"`. No picker
registration, automatic redirect, generated page in the repository, or
production publication occurs. Dynamic messages and the full set of localized
routes remain to be integrated.

### Private Portuguese home, guide, and affirmation route rehearsal

Use `tools/preview-pt-br-routes.py` with an isolated generated staging tree,
the clean Core commit pinned in the script, a read-only Git repository
containing the pinned Audio affirmation stage, and the exact `pt-BR.json`
Personal Function projection. Generate that projection with the App
`tool/project-private-personal-receipts.py` runner and its existing source
pins; do not publish the input pack or receipt. Run:

```sh
python tools/preview-pt-br-routes.py --english . --core /tmp/pinned-core \
  --audio /tmp/pinned-audio --receipt /tmp/pinned-projections/pt-BR.json \
  --out /tmp/ocf-pt-br-routes
node tools/test-pt-br-routes.cjs . /tmp/ocf-pt-br-routes
```

The receipt maps 73 equivalent routes: home, Browse, 59 function guides,
Affirmations, My Morning, five Learn pages, Quick Reference, Relationships, Historical Names, Function Chains, and its old compatibility route. The 17
chains preserve 69 ordered steps, 70 exact native cue occurrences, original
citations, and optional/conditional qualifiers. Search matches Portuguese
commands even when entered without accents. Quick Reference searches 59 functions and 74 exact pinned
Portuguese commands. It explicitly marks the Access to Energy closing cue as
provisional because it is present in the locale source but absent from the older
English comparison table. The 34 directed relationships carry the localized
canonical descriptions; all 32 original historical titles remain unchanged. The Learn pages preserve 154 Glossary entries,
118 FAQ and practical tips, 130 source records and 50 Miranon records by
stable ID on the existing documentation shell. A link audit checks staged
Learn paths and fragments without fetching or modifying external citations.
Chrome checks the accent-insensitive search, translated category/status labels,
and automatic opening of deep-linked results. Each guide uses its real static page layout, canonical title,
description and eligible cue IDs, and includes the complete untimed Portuguese
script as both on-page text and a TXT download. English audio identity and
timed transcript companions are unchanged. Browse uses Portuguese titles, commands, and category labels from the pinned
locale data, while release recordings retain their exact English identity and
links. Core guide recording controls and transcript labels are localized without
changing any audio ID, file URL, edition or subtitle language. Guide editorial
coverage includes 212 use examples, 34 relationships, 72 command scopes,
59 lifecycle summaries, 73 lifecycle descriptions and 13 site-specific
editorial passages, preserving the original linked sources. The exact 783-ID affirmation
display overlay preserves the canonical storage model and existing favorites.

This is neither a public language switch nor full site localization: the
remaining non-Learn pages and some secondary dynamic controls are not yet
localized. Those routes still lead to their real
English equivalents where present. Do not deploy the output or register the
locale from this receipt alone.

### Private three-language rehearsal

Generate the pinned private Portuguese routes with `tools/preview-pt-br-routes.py` first. Then run:

```sh
python3 tools/compose-selectable-preview.py --stage . --private /path/to/private-pt-br --out /path/to/new-selectable-preview
node tools/test-selectable-preview.cjs /path/to/new-selectable-preview
node tools/test-pt-br-smart-play.cjs /path/to/new-selectable-preview /path/to/new-selectable-preview
```

The report gives the shared-header route count and hashes of the app-facing
catalog, documentation index, source manifest, and Smart Play registry.
The selected layout uses the compact header CSS from Audio #124
(`393c362`), keeping all three languages on equivalent generated routes.
The browser negotiates exact Brazilian Portuguese only, with an explicit
picker choice taking precedence on subsequent visits to default routes.
The no-index Portuguese shared-clips experiment is intentionally outside
the shared header; the supplemental Spanish Stereo Check reflection is not
treated as an equivalent route.

This output is for loopback testing, not publication. Portuguese is listed
under the private registry, not the staging Pages locale registry. Do not
copy the generated files onto the Pages branch or production without
re-running the release gates against the intended artifact.
