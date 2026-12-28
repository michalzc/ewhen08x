---
id: EW-22
title: Document pinned foundry-dev docs and lock-update discipline
status: Done
assignee:
  - '@opencode'
created_date: '2026-12-27T19:44:57Z'
updated_date: '2026-12-28T16:56:44Z'
field_updated_at:
  status: '2026-12-28T16:56:44.212Z'
  assignee: '2026-12-28T16:56:11.289Z'
  content: '2026-12-28T16:56:44.213Z'
labels:
  - ready-for-agent
milestone: m-0
dependencies: []
modified_files:
  - CLAUDE.md
priority: medium
type: docs
ordinal: 25000
workflow_history:
  - at: '2026-12-27T19:44:59Z'
    status: To Do
  - at: '2026-12-28T16:56:11Z'
    from: To Do
    status: In Progress
  - at: '2026-12-28T16:56:44Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`../foundry-dev` and `foundry-dev-docs/` can expose APIs newer than the revision pinned in `flake.lock` (for example `allowedWorlds` and `section` were present in the local checkout but absent from the pin during EW-14). Nix validation also produced a stray "flake foundry-dev updated" lock-file commit that had to be reverted.

Retro 2026-12-27, candidate 3.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `CLAUDE.md` identifies `foundry-dev-docs/` and the `flake.lock` revision as authoritative, and notes that `../foundry-dev` may be ahead of the pin.
- [x] #2 `CLAUDE.md` tells agents to validate Nix changes with `nix eval --no-update-lock-file` and to update `flake.lock` only when adopting a foundry-dev change.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Document in CLAUDE.md that foundry-dev-docs/ and the flake.lock revision are authoritative and ../foundry-dev may be ahead.
2. Document nix eval --no-update-lock-file for validation and limiting flake.lock updates to adopting foundry-dev changes.
3. Revert the stray lock-file update on this branch, verify docs, and finalize EW-22.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Updated CLAUDE.md with the authoritative pin/docs guidance and Nix validation discipline; also pointed the archive reference at foundry-dev-docs/README.md. Reverted the stray foundry-dev lock update on this branch so flake.lock matches master. Verified nix eval --no-update-lock-file .#packages.x86_64-linux.start-dev.config.test.allowedWorlds --json (["ewhen-dev"], lock unchanged), npm test (72 passed), npm run lint.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Documented in CLAUDE.md that foundry-dev-docs/ and the foundry-dev revision pinned in flake.lock are authoritative, that ../foundry-dev may be ahead of the pin, that Nix changes are validated with nix eval --no-update-lock-file, and that flake.lock is updated only when adopting a foundry-dev change. Reverted the stray lock-file update on this branch. Verified Nix eval without lock updates, npm test (72 passed) and npm run lint.
<!-- SECTION:FINAL_SUMMARY:END -->
