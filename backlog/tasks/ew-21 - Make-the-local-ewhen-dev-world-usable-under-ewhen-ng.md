---
id: EW-21
title: Make the local ewhen-dev world usable under ewhen-ng
status: Done
assignee:
  - '@opencode'
created_date: '2026-12-27T19:44:56Z'
updated_date: '2026-12-27T22:53:56Z'
field_updated_at:
  status: '2026-12-27T22:53:56.753Z'
  assignee: '2026-12-27T22:50:41.644Z'
  content: '2026-12-27T22:53:56.753Z'
labels:
  - ready-for-agent
milestone: m-0
dependencies: []
modified_files:
  - foundryvtt-data/Data/worlds/ewhen-dev/world.json
priority: high
type: task
ordinal: 24000
workflow_history:
  - at: '2026-12-27T19:44:57Z'
    status: To Do
  - at: '2026-12-27T22:50:41Z'
    from: To Do
    status: In Progress
  - at: '2026-12-27T22:53:56Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The ignored local world `foundryvtt-data/Data/worlds/ewhen-dev/world.json` still declares system `ewhen`, while `flake.nix` configures `ewhen-ng`. `start-dev` refuses it with "World ewhen-dev does not match the configured development world.", so live verification in EW-14 needed an isolated `FOUNDRY_DATA_PATH` copy.

Repair or recreate the local dev world using the migration steps in `README.md`; if the mismatch is intentionally left in place, document the `FOUNDRY_DATA_PATH` fallback in `CLAUDE.md`.

Retro 2026-12-27, candidate 2.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The repository local `ewhen-dev` world loads on `ewhen-ng` after the README migration steps, with no system-mismatch refusal from `start-dev`.
- [x] #2 If the local world is intentionally left untouched, `CLAUDE.md` documents the mismatch and the `FOUNDRY_DATA_PATH` fallback.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Back up the ignored local ewhen-dev world directory.
2. Apply the README migration steps to world.json (system id and any packs) and verify the file.
3. Start Foundry from the repository dev data and confirm ewhen-dev loads on ewhen-ng with the smoke suite and settings migration.
4. Record verification evidence, finalize EW-21, and commit any tracked changes on a feature branch.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Backed up the local world to /tmp/opencode/ewhen-dev-backup-2026-12-27, then applied the README migration steps to foundryvtt-data/Data/worlds/ewhen-dev/world.json: changed system from ewhen to ewhen-ng. The world has no packs entries to migrate.
Started the repository dev data with start-dev --headless --join: no mismatch refusal, world ewhen-dev loaded on Foundry 14.371 with system ewhen-ng 2.0.0 as Gamemaster. start-dev test --suite=smoke --verbose and --json passed 13 of 13 checks (ready, generation 14, world ewhen-dev, system ewhen-ng, GM user and all default sheet registrations).
The original settings database contained no ewhen.allSettings record, so there were no old settings to copy. Removed the stale ignored foundryvtt-data/Data/systems/ewhen symlink that pointed at the ewhen-ng build and caused an invalid-system directory error. npm test: 27 passed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Migrated the ignored local ewhen-dev world to ewhen-ng by applying the README world.json migration (backup kept at /tmp/opencode/ewhen-dev-backup-2026-12-27; no world packs existed). Verified start-dev --headless --join loads ewhen-dev as ewhen-ng with no mismatch refusal and the smoke suite passes 13/13 checks. No old ewhen.allSettings record existed to copy; removed the stale ignored systems/ewhen symlink. AC #2 (left untouched fallback documentation) is not triggered because the world was repaired. npm test: 27 passed. No tracked source or docs changes besides the task record.
<!-- SECTION:FINAL_SUMMARY:END -->
