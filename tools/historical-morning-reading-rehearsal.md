# Historical readings: private My Morning stage rehearsal

This is source-only. It adds no Pages workflow or live localized pack.
The current staging main (9f8b49b5…) and Audio #129 (5ff8ad42…) are read by exact Git object.
First run the existing locale routine renderer against its admitted fixture as normal.
Then, with those Git objects available, build the independent overlay:

```sh
node tools/historical-morning-reading-overlay.mjs WEBSITE_GIT AUDIO_GIT NEW_OVERLAY_DIRECTORY
```

The output must contain exactly two localized My Morning HTML files and two localized
My Morning JS files, all under es or pt-br; no English, shared runtime, app endpoint or
backup schema paths. The HTML changes only its localized script cache-buster.
Apply those four files only to a disposable copy of the exact admitted EN/ES/PT-BR
artifact and serve it on 127.0.0.1. Do not publish or enable this copy.

## Browser acceptance at phone and desktop width

1. Open each locale directly, then by switching from English. With historical commands hidden, existing choices and personal cues remain unchanged.
2. Enable historical commands. All 65 choices remain available with the localized title and cue, explicitly labelled provisional. Search by either original English or localized words; the same stable command must match. Focus and accessible status still work.
3. Choose Attention/Focus and check the choice detail exposes the exact English original. Add it to the routine; the reading list and editor show the translated display, and keyboard-toggle provenance shows the English original and existing historical source links. Saved the same ID and English cue, never a translated copy.
4. Add a separate personal cue. Switch ES → pt-BR → EN, reload, and export/restore the backup into a clean context. Same saved historical ID and English text, personal text, order, and app-compatible schema. Only presentation follows locale. English route, JS, and shared state must hash identically to baseline.
5. Reject a changed source blob, missing historical ID, or shifted renderer anchor. At runtime, an exact original cue mismatch drops the overlay rather than substituting a different historical phrase. Ensure no new requests for audio or remote pack data.

Do not reuse a Pages receipt for a different complete artifact. Before considering
any publication, a separate explicit staging/admission review must pin the actual
four-path difference, untouched app endpoints and exact complete-tree digest after
the other admitted overlays.
