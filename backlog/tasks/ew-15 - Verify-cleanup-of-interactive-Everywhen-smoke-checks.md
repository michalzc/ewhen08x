---
id: EW-15
title: Verify cleanup of interactive Everywhen smoke checks
status: Done
assignee:
  - '@opencode'
created_date: '2026-12-27T00:13:51Z'
updated_date: '2026-12-27T23:41:13Z'
field_updated_at:
  status: '2026-12-27T23:36:44.505Z'
  assignee: '2026-12-27T23:30:32.174Z'
  labels: '2026-12-27T16:34:41.709Z'
  content: '2026-12-27T23:41:13.310Z'
labels: []
milestone: m-0
dependencies:
  - EW-13
  - EW-14
modified_files:
  - tests/foundry/interactive.mjs
  - tests/foundry/cleanup.mjs
  - tools/foundry-cleanup.test.mjs
  - tools/foundry-interactive.test.mjs
  - tools/foundry-session.test.mjs
  - tools/foundry-world.test.mjs
  - flake.nix
  - CLAUDE.md
  - .claude/skills/run-foundry/SKILL.md
  - eslint.config.js
  - .claude/skills/run-foundry/smoke.js
  - tests/foundry/session.mjs
ordinal: 18000
workflow_history:
  - at: '2026-12-27T00:13:53Z'
    status: To Do
  - at: '2026-12-27T23:30:32Z'
    from: To Do
    status: In Progress
  - at: '2026-12-27T23:36:44Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## What to build

Bring existing interactive checks under the shared runner with explicit world restrictions and project cleanup.

Workspace .::doc-1 (December 2026 tooling review)

## Blocked by

- foundry-dev::FD-2 (adopt a revision containing this change).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Exercise sheets, dialogs and chat with disposable data and report known failures separately from unexpected regressions.
- [x] #2 Success and forced failure restore settings, remove fixtures and close V1 windows. A world override outside ewhen-dev is refused.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Port existing interactive smoke.js checks into tests/foundry/interactive.mjs using the shared runner context (sections, check, defer, skip) with a session guard, known EW-3/#11 failures reported separately, and cleanup that restores settings, removes fixtures/messages and closes V1/V2 windows even after a forced failure.
2. Register the interactive suite and allowedWorlds = [ "ewhen-dev" ] in flake.nix; update default and documentation/skill references.
3. Add Node tests for session guard, known-failure reporting, cleanup on success and forced failure (including recoverable cleanup errors), and the world restriction config.
4. Run lint, tests, build check and Nix config evaluation; live-verify the interactive suite, forced failure cleanup and world-override refusal; finalize and commit on a feature branch.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-28 implementation summary:
- Replaced the manual run-foundry smoke.js with tests/foundry/interactive.mjs, registered as the `interactive` suite in flake.nix. Kept the read-only `smoke` suite and made `start-dev test` default to [ "smoke" "interactive" ]; set development.test.allowedWorlds = [ "ewhen-dev" ]. Foundry-dev is already pinned at f257dfe, which contains FD-2 (allowedWorlds).
- Ported all interactive checks (sheets, item sheets, armor modifiers, roll/resource dialogs, chat tooltip/legendize, settings menu and combat across six initiative modes). Known #11 / EW-3 single-PC reroll failures are reported through `skip` (6 skipped entries) instead of failing checks; if the reroll succeeds the entry becomes a passing check. Unexpected errors fail the section with its context.
- Added tests/foundry/cleanup.mjs and registered defers so cleanup closes new V1/V2 windows before deleting tracked fixtures, removes chat messages, restores ewhen-ng.allSettings and verifies restoration. Cleanup failures name the recoverable document id/name/world. Session guard still refuses wrong readiness, Foundry generation, world, system or non-GM before reads/writes (tests rewritten in tools/foundry-session.test.mjs).
- Added tools/foundry-cleanup.test.mjs, tools/foundry-interactive.test.mjs and tools/foundry-world.test.mjs. Updated CLAUDE.md, .claude/skills/run-foundry/SKILL.md and removed the now-unused .claude/skills script ESLint override.
Verification:
- npm test: 37 passed. npm run lint passed. npm run build:check passed. nix eval --no-update-lock-file .#packages.x86_64-linux.start-dev.config.test --json shows allowedWorlds ["ewhen-dev"], suites smoke/interactive, default ["smoke","interactive"], settings ["ewhen-ng.allSettings"].
- Live 2026-12-28, Foundry 14.371, headless Chromium, flake-built start-dev, temp data copy /tmp/opencode/ewhen-interactive-live (repo foundryvtt-data untouched). start-dev test --suite=smoke --json: exit 0, 13/13 checks, errors [], cleanup []. start-dev test --suite=interactive --json: exit 0, 53 checks all passing, 6 known #11 rerollPC skipped, errors [], cleanup [].
- Forced failure: via CDP patched CONFIG.Combat.documentClass.prototype.nextRound to throw "forced interactive smoke failure", then ran start-dev test --suite=interactive --json. Exit 1; failed check `combat: section completed` with detail and section context; errors [], cleanup [], and a before/after CDP snapshot of V1/V2 windows, allSettings, actors, scenes, combats, messages and tokens was identical. Patched method restored afterwards.
- World override: ran a copied temp world as FOUNDRY_WORLD=other-world; start-dev test --suite=interactive --json exited 1 with `The session's world other-world is not in development.test.allowedWorlds: ewhen-dev.` and `No suite was run.`; suite status not-run. Sessions stopped cleanly.

Review fixes:
- Standards: rerollPcInitiative now catches around awaited rollInitiative and rethrows any non-known rejection (including falsy values); shared session expectations live in tests/foundry/session.mjs for both smoke and interactive; section failure closes only suite-created dialogs via cleanup.closeDialogs; hero preconditions use a heroSection helper; renamed combatantKeys; simplified cleanup/world test fixtures.
- Spec: cleanup removes only chat messages authored by the current user (message.isAuthor === true), so another user's message stays for the runner to report; runSection preserves pre-existing dialogs; restoreSettings preserves whether ewhen-ng.allSettings was stored, deleting a newly created Setting document when the record did not exist before, and verifies both value and record presence.
- Re-verification 2026-12-28 on a fresh temp copy of foundryvtt-data: smoke before reported {ewhen.allSettings:false, ewhen-ng.allSettings:false}; interactive exit 0 with 53 checks, 6 known #11 skips, errors [] and cleanup []; smoke after still reported both records false (no persistent Setting record created). Forced nextRound failure exited 1 with failed check `combat: section completed`, errors [], cleanup [], and full CDP snapshot identical before/after including settingsStored false -> false. Other-world override still exited 1 with suite status not-run. npm test: 40 pass; npm run lint and npm run build:check pass; Nix config evaluation unchanged.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Ported the interactive Everywhen smoke checks from .claude/skills/run-foundry/smoke.js to the registered tests/foundry/interactive.mjs suite, with the read-only smoke suite kept and both suites restricted to ewhen-dev via development.test.allowedWorlds. The suite covers sheets, item sheets, armor, roll and resource dialogs, chat, settings and combat using disposable fixtures; known #11/EW-3 single-PC reroll failures are reported as skipped separately from failed checks, and cleanup restores settings, removes fixtures/messages and closes V1/V2 windows on success and forced failure. Added Node tests for cleanup, known-failure reporting, session guard and flake world restriction; updated CLAUDE.md and the run-foundry skill and removed the obsolete script. Verified with npm test (37 pass), lint, build:check, Nix config eval, and live Foundry runs for success (53 checks, 6 skipped, cleanup []), forced failure (state identical before/after) and an other-world refusal before suite loading.

Review fixes make cleanup delete only suite-authored messages, close only suite-created dialogs, and preserve absent ewhen-ng.allSettings records by deleting the temporary Setting document; Node tests now cover these cases (40 pass) and live re-verification confirmed the absent-record and forced-failure state equality.
<!-- SECTION:FINAL_SUMMARY:END -->
