---
id: EW-22
title: Document pinned foundry-dev docs and lock-update discipline
status: To Do
assignee: []
created_date: '2026-12-27T19:44:57Z'
labels:
  - ready-for-agent
milestone: m-0
dependencies: []
priority: medium
type: docs
ordinal: 25000
workflow_history:
  - at: '2026-12-27T19:44:59Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`../foundry-dev` and `foundry-dev-docs/` can expose APIs newer than the revision pinned in `flake.lock` (for example `allowedWorlds` and `section` were present in the local checkout but absent from the pin during EW-14). Nix validation also produced a stray "flake foundry-dev updated" lock-file commit that had to be reverted.

Retro 2026-12-27, candidate 3.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `CLAUDE.md` identifies `foundry-dev-docs/` and the `flake.lock` revision as authoritative, and notes that `../foundry-dev` may be ahead of the pin.
- [ ] #2 `CLAUDE.md` tells agents to validate Nix changes with `nix eval --no-update-lock-file` and to update `flake.lock` only when adopting a foundry-dev change.
<!-- AC:END -->
