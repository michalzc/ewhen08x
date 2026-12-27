---
id: EW-14
title: Run read-only Everywhen smoke checks through start-dev test
status: Done
assignee:
  - '@opencode'
created_date: '2026-12-27T00:13:50Z'
updated_date: '2026-12-27T19:01:29Z'
field_updated_at:
  status: '2026-12-27T19:01:29.006Z'
  assignee: '2026-12-27T18:58:49.409Z'
  content: '2026-12-27T19:01:29.006Z'
labels:
  - ready-for-agent
milestone: m-0
dependencies: []
modified_files:
  - tests/foundry/smoke.mjs
  - tools/foundry-smoke.test.mjs
  - flake.nix
  - CLAUDE.md
  - .claude/skills/run-foundry/SKILL.md
ordinal: 17000
workflow_history:
  - at: '2026-12-27T00:13:51Z'
    status: To Do
  - at: '2026-12-27T18:58:49Z'
    from: To Do
    status: In Progress
  - at: '2026-12-27T19:01:29Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## What to build

Introduce a first registered suite for checking the joined development session without creating fixtures.

Workspace .::doc-1 (December 2026 tooling review)
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A named smoke run reports readiness, system identity and expected sheet registrations in text and JSON.
- [x] #2 A missing registration fails clearly and both successful and failing checks leave documents, settings and windows unchanged.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Write failing Node tests in tools/foundry-smoke.test.mjs for session identity, sheet registrations and read-only behavior.
2. Implement tests/foundry/smoke.mjs read-only suite with clear checks and notes.
3. Register the suite in flake.nix under development.test with settings comparison and update CLAUDE.md and the run-foundry skill docs.
4. Run lint, tests, build check and Nix evaluation; record evidence, finalize EW-14 and commit.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented the read-only smoke suite at tests/foundry/smoke.mjs: it imports SYSTEM_ID, checks readiness, Foundry 14 generation, world ewhen-dev, system id ewhen-ng, GM user, and default sheet registrations/classes for actor types character/vehicle and item types career/trait/power/armor/weapon/equipment, and records session and registration notes.
Added tools/foundry-smoke.test.mjs covering a healthy session, session identity mismatches, missing registrations for every type, missing registries, non-default/wrong-class/wrong-id registrations, and read-only frozen-state snapshots showing documents, settings and windows stay unchanged on passing and failing runs.
Registered development.test in flake.nix with suites.smoke = tests/foundry/smoke.mjs, default = [smoke], and settings = [ewhen-ng.allSettings]. Documented start-dev test --suite=smoke (text/--verbose and --json) in CLAUDE.md and .claude/skills/run-foundry/SKILL.md.
Verification: npm test (21 tests pass, 5 new), npm run lint, npm run build:check, nix eval .#packages.x86_64-linux.start-dev.config.test (shows suites.smoke/default/settings), and esbuild bundling of tests/foundry/smoke.mjs.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added the first registered read-only browser suite, smoke (tests/foundry/smoke.mjs), to start-dev test via flake.nix development.test with settings comparison for ewhen-ng.allSettings. The suite checks session readiness, Foundry generation 14, world ewhen-dev, system ewhen-ng, GM user and default actor/item sheet registrations and classes using globalThis.game/CONFIG, reporting identity checks and notes in text (--verbose) and JSON. Node tests in tools/foundry-smoke.test.mjs cover healthy and mismatched sessions, every registration failure mode, and confirm passing and failing runs leave fake documents/settings/windows unchanged. Docs updated in CLAUDE.md and .claude/skills/run-foundry/SKILL.md. Verified with npm run lint, npm test (21 passes), npm run build:check, Nix config evaluation and esbuild bundling; no live Foundry session was started in this worktree.
<!-- SECTION:FINAL_SUMMARY:END -->
