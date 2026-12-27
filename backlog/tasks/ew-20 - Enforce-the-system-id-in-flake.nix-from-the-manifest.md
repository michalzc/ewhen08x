---
id: EW-20
title: Enforce the system id in flake.nix from the manifest
status: To Do
assignee: []
created_date: '2026-12-27T19:44:54Z'
updated_date: '2026-12-27T19:45:09Z'
field_updated_at:
  content: '2026-12-27T19:45:09.832Z'
labels:
  - ready-for-agent
milestone: m-0
dependencies: []
priority: high
type: task
ordinal: 23000
workflow_history:
  - at: '2026-12-27T19:44:56Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The system id is defined once in `src/system.json`, and `CLAUDE.md` says `tools/system-id.test.mjs` enforces it, but that test only scans `src/module/` and `public/templates/`. A review caught `ewhen-ng` hard-coded in `flake.nix` as the settings namespace even though `npm test` passed.

Retro 2026-12-27, candidate 1.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `tools/system-id.test.mjs` checks that `flake.nix` derives `packageId` and the settings namespace from `src/system.json` instead of hard-coding the manifest id.
- [ ] #2 A hard-coded manifest id in `flake.nix` fails the check, and the current repository passes `npm test`.
<!-- AC:END -->
