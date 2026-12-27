---
id: EW-21
title: Make the local ewhen-dev world usable under ewhen-ng
status: To Do
assignee: []
created_date: '2026-12-27T19:44:56Z'
labels:
  - ready-for-agent
milestone: m-0
dependencies: []
priority: high
type: task
ordinal: 24000
workflow_history:
  - at: '2026-12-27T19:44:57Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The ignored local world `foundryvtt-data/Data/worlds/ewhen-dev/world.json` still declares system `ewhen`, while `flake.nix` configures `ewhen-ng`. `start-dev` refuses it with "World ewhen-dev does not match the configured development world.", so live verification in EW-14 needed an isolated `FOUNDRY_DATA_PATH` copy.

Repair or recreate the local dev world using the migration steps in `README.md`; if the mismatch is intentionally left in place, document the `FOUNDRY_DATA_PATH` fallback in `CLAUDE.md`.

Retro 2026-12-27, candidate 2.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The repository local `ewhen-dev` world loads on `ewhen-ng` after the README migration steps, with no system-mismatch refusal from `start-dev`.
- [ ] #2 If the local world is intentionally left untouched, `CLAUDE.md` documents the mismatch and the `FOUNDRY_DATA_PATH` fallback.
<!-- AC:END -->
