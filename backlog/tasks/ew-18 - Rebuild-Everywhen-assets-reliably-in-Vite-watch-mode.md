---
id: EW-18
title: Rebuild Everywhen assets reliably in Vite watch mode
status: Done
assignee: []
created_date: '2026-12-27T00:13:59Z'
updated_date: '2026-12-28T11:37:59Z'
field_updated_at:
  status: '2026-12-28T11:35:34.076Z'
  content: '2026-12-28T11:37:59.214Z'
labels:
  - ready-for-agent
milestone: m-0
dependencies: []
ordinal: 21000
workflow_history:
  - at: '2026-12-27T00:14:01Z'
    status: To Do
  - at: '2026-12-28T11:33:30Z'
    from: To Do
    status: In Progress
  - at: '2026-12-28T11:35:34Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## What to build

Verify JSON catalogs, legacy template.json and public templates using temporary project inputs. New catalogs must reach the running build without editing another file.

Workspace .::doc-1 (December 2026 tooling review)
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Watch tests cover creation, rename, deletion and atomic entry replacement. Output reflects changes without stale assets.
- [x] #2 A deliberately failed build recovers on the next valid edit without restarting the watcher or affecting live output.
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implementation:
- tools/vite-plugin-system-meta.mjs resolves src/lang from config.root, watches public/, src/lang/ and every manifest/catalog, and reads/validates all assets in buildStart before Vite's emptyOutDir runs; generateBundle only emits the prepared assets, so failures leave live output untouched and the next valid edit recovers.
- tools/vite-plugin-system-meta.test.mjs adds a temporary watch-project fixture with log-driven build/failure waits and tests catalog creation/edit/rename/deletion/atomic replacement (JSON catalogs, template.json, system.json), public template creation/edit/rename/deletion/atomic replacement and code-entry replacement, and failed-build recovery without restarting the watcher.

Review fixes: removed the missing-lang-directory fallback to preserve existing build failure behavior and tested it; deduplicated asset reading and test helpers.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Made Vite watch rebuilds reliable for Everywhen assets. The system-meta plugin now watches the language directory, resolves inputs from config.root, and validates/reads assets in buildStart before output is cleaned, so new catalogs trigger rebuilds and failed builds preserve live output. Added temporary-project watch tests covering JSON catalogs, legacy template.json, system.json, public templates, atomic replacements, renames, deletions, stale output removal, failed builds and recovery. Verified with npm test (71 passed), npm run lint and npm run build:check.

Review fixes: restored the build failure on a missing src/lang directory (the ENOENT fallback was removed) and added a regression test; extracted asset preparation and shared the watch-test snapshot/atomic-replacement helpers. Verified with npm test (72 passed), npm run lint and npm run build:check.
<!-- SECTION:FINAL_SUMMARY:END -->
