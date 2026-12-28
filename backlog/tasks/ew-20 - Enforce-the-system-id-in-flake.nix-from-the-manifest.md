---
id: EW-20
title: Enforce the system id in flake.nix from the manifest
status: Done
assignee:
  - '@implementer'
created_date: '2026-12-27T19:44:54Z'
updated_date: '2026-12-28T01:15:31Z'
field_updated_at:
  status: '2026-12-28T01:02:47.209Z'
  assignee: '2026-12-28T01:01:55.370Z'
  content: '2026-12-28T01:15:31.651Z'
labels:
  - ready-for-agent
milestone: m-0
dependencies: []
modified_files:
  - tools/system-id.test.mjs
  - tools/nix-source.mjs
  - tools/foundry-world.test.mjs
priority: high
type: task
ordinal: 23000
workflow_history:
  - at: '2026-12-27T19:44:56Z'
    status: To Do
  - at: '2026-12-28T01:01:55Z'
    from: To Do
    status: In Progress
  - at: '2026-12-28T01:02:47Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The system id is defined once in `src/system.json`, and `CLAUDE.md` says `tools/system-id.test.mjs` enforces it, but that test only scans `src/module/` and `public/templates/`. A review caught `ewhen-ng` hard-coded in `flake.nix` as the settings namespace even though `npm test` passed.

Retro 2026-12-27, candidate 1.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `tools/system-id.test.mjs` checks that `flake.nix` derives `packageId` and the settings namespace from `src/system.json` instead of hard-coding the manifest id.
- [x] #2 A hard-coded manifest id in `flake.nix` fails the check, and the current repository passes `npm test`.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Explore the existing static flake tests and current flake.nix (already derives systemId, packageId and settings from src/system.json).
Add a static flake system-id check in tools/system-id.test.mjs: find the binding that reads ./src/system.json via builtins.fromJSON/builtins.readFile and selects .id, then assert packageId references that binding and the test settings list contains "${binding}.allSettings".
Add mutation fixtures (hard-coded binding, packageId, settings namespace, wrong binding/source/field) and a differently-named binding fixture; keep existing tests unchanged and update the header comment.
Verify with npm test and npm run lint, finalize the ticket, commit, and merge the integration branch tip.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-28 implementation summary:
- Added a static flake check to tools/system-id.test.mjs (no Nix eval; CI has Node only). flakeSystemId finds the binding that reads ./src/system.json via builtins.fromJSON/builtins.readFile and selects .id (accepting any binding name, multiline formatting and parentheses), then asserts packageId references exactly that binding and the test settings list contains "${binding}.allSettings".
- Added mutation tests against copies of the real flake.nix that assert each mutation changes the text and fails with a clear message: hard-coded binding literal, hard-coded packageId, hard-coded settings namespace, wrong binding in packageId/settings, wrong manifest path and wrong field. Added a positive fixture with a differently named binding and multiline formatting.
- Updated the file header comment to mention flake.nix; flake.nix already complied and was left unchanged.
Verification: npm test (43 pass, 0 fail), npm run lint (js, templates, styles all pass).

Review fixes: extracted shared tools/nix-source.mjs (string-preserving Nix comment stripping with line structure plus multiline assignment/string/string-list extraction) used by foundry-world.test.mjs and system-id.test.mjs; flakeSystemId strips comments before all checks, rejects the literal manifest id in active code, requires exactly one manifest-derived binding not reassigned or shadowed, exactly one packageId referencing that binding and exactly one settings list whose entries all derive from that binding namespace and include ${name}.allSettings; negative tests mutate a self-contained VALID_FLAKE fixture (including shadowing, comments, hard-coded/mixed settings) while live-flake and alternate-binding multiline checks stay positive.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
tools/system-id.test.mjs now statically verifies that flake.nix derives the system id from src/system.json and uses that binding for packageId and the test settings namespace ("${binding}.allSettings"). Mutation tests prove hard-coded manifest ids, wrong bindings, wrong manifest paths and wrong fields fail, while the current flake and a differently named multiline fixture pass. flake.nix already complied and was unchanged. Verified with npm test (43 passing) and npm run lint.

Review fixes extracted shared Nix source helpers into tools/nix-source.mjs, hardened flake.nix checks to strip comments, reject active manifest-id literals, require one non-shadowed manifest binding plus binding-derived packageId and settings entries, and replaced exact live-flake mutations with self-contained fixture mutations.
<!-- SECTION:FINAL_SUMMARY:END -->
