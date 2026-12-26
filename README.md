# OCF website staging

This is a public, noindex test deployment. The live OCF website is [ocfproject.org](https://ocfproject.org/); this repository never deploys there.

The **Español** picker opens the provisional Spanish website. The current check covers all 59 function guides, affirmations, My Morning, and selected help and installation pages. English playback remains available; this does not publish translated recordings or transcripts. Switch back to English from the banner at the top of a page.

The English baseline, Spanish text revisions, and deployed scope are recorded in [staging-provenance.json](staging-provenance.json). This repository preserves the English/Spanish QA snapshot; it is not the current production locale inventory or installer guide. The live website now offers English, Spanish, Brazilian Portuguese and French. Translations are provisional text; original recordings keep their language.

This repository contains generated staging output, not the canonical source. Use the [official website and current app install guide](https://ocfproject.org/native-apps/) for current availability, the [website source repository](https://github.com/ocfproject-org/open-consciousness-functions-audio) for deployment and presentation changes, and the [translation contributor guide](https://github.com/ocfproject-org/open-consciousness-functions-audio/blob/main/docs/localization/README.md) for word/phrase corrections. For authoritative function text and cues, see the [core OCF repository](https://github.com/ocfproject-org/open-consciousness-functions). Do not hand-edit generated staging pages or treat their older links as release authority.

## Spanish function pages

`tools/render-spanish-browse.py` projects canonical Spanish function text into the checked English static page structure. It reuses layout, navigation, search, filters, players, and the original release catalog. Function and command IDs carry the locale mapping; original recording IDs, URLs, checksums, and language are not translated. The script does not modify the English pages.

Run with Python 3.11 or later, PyYAML, and lxml against the English staging snapshot and the Core locale source revision recorded in provenance. The browser smoke test uses Playwright Core with Chrome and can target either a local project-path server or the public staging URL using `STAGE_URL`. This staging projection does not change the official site's build workflow, and some secondary controls still show English text.

## Language selection on staging

`tools/site-locales.json` is the single registry. A new entry supplies its stable BCP 47 locale tag, route prefix, native-language label, and explicit browser-language matching rule. Exact tags win; a base match is opt-in so a regional locale such as Brazilian Portuguese is not silently assumed for everyone with a different Portuguese locale. After generating the new locale with shared layouts, run `tools/render-language-routing.py` from this staging tree; it uses existing equivalent pages rather than guessing URLs. New locales should not be enabled in the registry before their matching homepage and routes exist.

The first visit to an English route uses the browser setting if that route has a translated equivalent. Every explicit Spanish URL stays Spanish. An explicit choice is saved in this site's local storage; **Browser default** removes that override. Direct links remain usable without JavaScript. For localized deep links, query strings and anchors survive when switching to an equivalent page. These tools describe this preserved staging snapshot. The current official site uses its own verified shared generator and locale-admission gates.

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
