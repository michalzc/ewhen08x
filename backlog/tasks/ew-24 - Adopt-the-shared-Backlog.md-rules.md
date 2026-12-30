---
id: EW-24
title: Adopt the shared Backlog.md rules
status: To Do
assignee: []
created_date: '2026-12-30T20:47:25Z'
labels: []
milestone: m-1
dependencies: []
type: docs
ordinal: 27000
workflow_history:
  - at: '2026-12-30T20:47:26Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
This project describes Backlog.md in full in its own docs. `AGENTS.md` holds only the Backlog.md block, so agents that do not read `CLAUDE.md` miss the project guidance. EW-12 has no triage label, so lists filtered by label do not show it.

Shared rules: Workspace .::doc-3 (`../foundry-projects-workspace/backlog/docs/`).

## Blocked by

- foundry-dev::FD-17 (adopt a revision containing this change).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `flake.lock` pins a `foundry-dev` revision that contains `docs/backlog.md`, and `foundry-dev-docs/backlog.md` exists in the development shell
- [ ] #2 `docs/agents/issue-tracker.md` and `docs/agents/triage-labels.md` point to `foundry-dev-docs/backlog.md`, with a GitHub link for checkouts without the shell, and keep only local differences
- [ ] #3 `AGENTS.md` holds the project guidance and the only Backlog.md block; `CLAUDE.md` contains `@AGENTS.md` and anything specific to Claude
- [ ] #4 EW-12 has a triage label
- [ ] #5 No Done task has a triage label
- [ ] #6 The milestone "Development Tooling Consolidation — 2026-12" is archived first, then its Done tasks
<!-- AC:END -->
