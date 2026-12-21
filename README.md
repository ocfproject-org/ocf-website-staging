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

For paired sections whose existing IDs differ by language, add the route and
stable semantic section key to `tools/locale-sections.json`. List exact existing
anchors and an explicit valid fallback for a locale without that section. Run
`python3 tools/render-language-sections.py` after generating route configs and
`python3 tools/render-language-sections.py --check` to verify the projection.
Existing links and shared anchors remain valid. To exercise interactive browser
routing, set `STAGE_URL` to the projected staging root and run
`node tools/test-language-sections.cjs` with Playwright available.
