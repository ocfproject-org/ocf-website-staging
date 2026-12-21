# OCF website staging

This is a public, noindex test deployment. The live OCF website is [ocfproject.org](https://ocfproject.org/); this repository never deploys there.

The **Español** picker opens the provisional Spanish website. The current check covers all 59 function guides, affirmations, My Morning, and selected help and installation pages. English playback remains available; this does not publish translated recordings or transcripts. Switch back to English from the banner at the top of a page.

The English baseline, Spanish text revisions, and deployed scope are recorded in [staging-provenance.json](staging-provenance.json). This repository contains generated staging output, not the canonical source. Send corrections through the existing project repositories rather than editing generated pages directly.

## Spanish function pages

`tools/render-spanish-browse.py` projects canonical Spanish function text into the checked English static page structure. It reuses layout, navigation, search, filters, players, and the original release catalog. Function and command IDs carry the locale mapping; original recording IDs, URLs, checksums, and language are not translated. The script does not modify the English pages.

Run with Python 3.11 or later, PyYAML, and lxml against the English staging snapshot and the Core locale source revision recorded in provenance. The browser smoke test uses Playwright Core with Chrome and can target either a local project-path server or the public staging URL using `STAGE_URL`. This staging projection does not change the official site's build workflow, and some secondary controls still show English text.
