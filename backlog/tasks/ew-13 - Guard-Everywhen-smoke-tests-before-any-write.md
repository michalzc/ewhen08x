---
id: EW-13
title: Guard Everywhen smoke tests before any write
status: Done
assignee:
  - '@implementer'
created_date: '2026-12-27T00:13:48Z'
updated_date: '2026-12-27T19:00:33Z'
field_updated_at:
  status: '2026-12-27T19:00:33.135Z'
  assignee: '2026-12-27T18:59:14.409Z'
  content: '2026-12-27T19:00:33.077Z'
labels:
  - ready-for-agent
milestone: m-0
dependencies: []
modified_files:
  - .claude/skills/run-foundry/smoke.js
  - tools/foundry-session.test.mjs
ordinal: 16000
workflow_history:
  - at: '2026-12-27T00:13:49Z'
    status: To Do
  - at: '2026-12-27T18:59:14Z'
    from: To Do
    status: In Progress
  - at: '2026-12-27T19:00:33Z'
    checked: {ac: [1, 2]}
  - at: '2026-12-27T19:00:33Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## What to build

The existing interactive script checks readiness alone. Protect manual execution even outside the shared runner.

Workspace .::doc-1 (December 2026 tooling review)
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Before mutation require ready Foundry 14, ewhen-dev, ewhen-ng and GM. A mismatch reports the reason.
- [x] #2 Negative tests demonstrate zero document or settings writes and the intended session passes the guard.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add a Node test that evaluates the real smoke.js expression in node:vm with a fake page, fake timers and refusal/side-effect assertions.
2. Add the session guard immediately after the readiness wait in smoke.js, before console/window side effects or writes.
3. Run npm test and npm run lint, verify ACs, finalize the ticket and commit.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Added the session guard immediately after the readiness wait in smoke.js, before overriding console.error, adding window listeners, reading settings or writing documents. Refuses with reason plus actual/expected values for not-ready, wrong Foundry generation, wrong world, wrong system and non-GM. Added tools/foundry-session.test.mjs evaluating the real smoke.js source in node:vm with a fake page and fake timers, covering all five refusals with zero side effects and the intended session reaching the first settings read.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Guarded .claude/skills/run-foundry/smoke.js right after the readiness wait: refuses before any console/listener/settings/document side effect unless the page is ready Foundry 14 in ewhen-dev with system ewhen-ng as a GM, reporting the reason and actual/expected values; not-ready also returns ready:false. Added tools/foundry-session.test.mjs which evaluates the actual smoke.js expression in node:vm with a fake page and fake timers: all five refusal cases leave console, window listeners, settings, Foundry documents and DOM untouched, and the intended session reaches the first settings read sentinel. npm test (22 pass) and npm run lint pass.
<!-- SECTION:FINAL_SUMMARY:END -->
