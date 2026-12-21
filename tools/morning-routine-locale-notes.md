# Localized My Morning routine editor

The editor translates its visible menus, command group/role labels, input
prompts, saved/moved/removed messages, validation, confirmation, reload and
unreadable-data warnings in Spanish and Brazilian Portuguese. It uses each
locale's existing guide titles for discovery, and keeps the translated
guide link local. Historical Human Plus titles, wording, printed commands,
reference URLs, and the canonical saved cue snapshots are not translated
or rewritten. Current saved guide snapshots continue to use the locale of
their source; the editor explains this distinction. English, app-facing
indexes, validation schemas and local storage identities are unchanged.

To regenerate from the committed shared English implementation, run
`python3 tools/render-localized-morning-routine.py`. The visible translations
are in `tools/locales/morning-routine-display.tsv`. The renderer checks
expected runtime bindings; if an upstream UI string changes, review it rather
than trying to replace already-translated runtime code.

With Playwright Core and Chromium available, run both
`node tools/test-localized-affirmation-labels.cjs .` and
`node tools/test-localized-morning-routine.cjs .`. The tests use loopback and
disposable storage only. They check both themes, actual locale user entry,
AA-visible names, canonical snapshots, custom edit/cancel, ordering, saved
reload, two-tab stale recovery, and a corrupt value that must not be reset
or overwritten implicitly.

## Separate existing English deep-link defect (not changed here)

In a normal browser, open
`https://ocfproject.org/affirmations/?category=gratitude`. On the existing
live English site, JavaScript redirects to
`https://ocfproject.org/affirmations/functions/?category=gratitude` and shows
404. Plain `/affirmations/` and its category dropdown work normally. This
is caused by the legacy home-route query helper in `assets/js/docs.js`
classifying the one-segment English `/affirmations/` route as the homepage.
No localization work in this branch modifies the English helper, route,
or its behavior. Spanish and Brazilian Portuguese accept existing public
category IDs in their URLs; they do not write personal content to the URL.
