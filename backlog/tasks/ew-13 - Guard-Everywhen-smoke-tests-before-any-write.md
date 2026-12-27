---
id: EW-13
title: Guard Everywhen smoke tests before any write
status: To Do
assignee: []
created_date: '2026-12-27T00:13:48Z'
updated_date: '2026-12-27T00:20:34Z'
field_updated_at:
  content: '2026-12-27T00:20:34.703Z'
labels:
  - ready-for-agent
milestone: m-0
dependencies: []
ordinal: 16000
workflow_history:
  - at: '2026-12-27T00:13:49Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## What to build

The existing interactive script checks readiness alone. Protect manual execution even outside the shared runner.

Workspace .::doc-1 (December 2026 tooling review)
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Before mutation require ready Foundry 14, ewhen-dev, ewhen-ng and GM. A mismatch reports the reason.
- [ ] #2 Negative tests demonstrate zero document or settings writes and the intended session passes the guard.
<!-- AC:END -->
