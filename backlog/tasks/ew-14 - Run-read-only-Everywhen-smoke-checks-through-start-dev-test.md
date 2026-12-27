---
id: EW-14
title: Run read-only Everywhen smoke checks through start-dev test
status: Done
assignee:
  - '@opencode'
created_date: '2026-12-27T00:13:50Z'
updated_date: '2026-12-27T19:07:40Z'
field_updated_at:
  status: '2026-12-27T19:01:29.006Z'
  assignee: '2026-12-27T18:58:49.409Z'
  content: '2026-12-27T19:07:40.665Z'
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

Live verification 2026-12-27, Foundry 14.371, ewhen-dev, headless Chromium, foundry-dev 789d21a. The repository foundryvtt-data/Data/worlds/ewhen-dev/world.json still names system `ewhen` (pre-rename), so start-dev refused with "World ewhen-dev does not match the configured development world."; the run used FOUNDRY_DATA_PATH=/tmp/opencode/ewhen-live-data (copied license/config, fresh ewhen-dev world on ewhen-ng), leaving repository data untouched.
start-dev test --suite=smoke --verbose: exit 0, PASSED smoke: 13 of 13 checks, full session/registration notes. --json: exit 0, status passed, cleanup [], errors []. CDP snapshot before/after all collection ids, tokens, ewhen-ng.allSettings and open windows was identical.
Controlled failure: deleted CONFIG.Actor.sheetClasses.character["ewhen-ng.EWActorSheet"] via CDP; --json and --verbose both exited 1 with failed check "actor sheet character registers ewhen-ng.EWActorSheet as default: missing registration ewhen-ng.EWActorSheet for actor type character" (12 of 13 passed, registrations.actor.character null, cleanup []), snapshot unchanged. start-dev reload restored the registration; rerun --suite=smoke --verbose exited 0 with 13 of 13 and cleanup []. Session stopped cleanly; no state/socket/ports left; flake.lock stayed at 789d21a.
Review fixes: flake.nix derives systemId from src/system.json for packageId and settings; checkRegistration returns the registration note from one lookup; session refusal tests are table-driven with a fixture helper; smoke tests share a single-failure assertion helper.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added the first registered read-only browser suite, smoke (tests/foundry/smoke.mjs), to start-dev test via flake.nix development.test with settings comparison for ewhen-ng.allSettings. The suite checks session readiness, Foundry generation 14, world ewhen-dev, system ewhen-ng, GM user and default actor/item sheet registrations and classes using globalThis.game/CONFIG, reporting identity checks and notes in text (--verbose) and JSON. Node tests in tools/foundry-smoke.test.mjs cover healthy and mismatched sessions, every registration failure mode, and confirm passing and failing runs leave fake documents/settings/windows unchanged. Docs updated in CLAUDE.md and .claude/skills/run-foundry/SKILL.md. Verified with npm run lint, npm test (21 passes), npm run build:check, Nix config evaluation and esbuild bundling; no live Foundry session was started in this worktree.

Live verification recorded 2026-12-27: smoke suite passed in text and JSON (13/13 checks, cleanup [], identical before/after document/settings/window snapshots) and a CDP-injected missing character sheet registration failed clearly in both formats (12/13, same snapshot, exit 1) then passed again after reload. Review fixes removed hard-coded namespace, duplication in registration lookup and test assertions.
<!-- SECTION:FINAL_SUMMARY:END -->
