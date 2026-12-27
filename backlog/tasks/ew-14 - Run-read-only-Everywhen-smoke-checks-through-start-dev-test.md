---
id: EW-14
title: Run read-only Everywhen smoke checks through start-dev test
status: To Do
assignee: []
created_date: '2026-12-27T00:13:50Z'
updated_date: '2026-12-27T00:20:34Z'
field_updated_at:
  content: '2026-12-27T00:20:34.720Z'
labels:
  - ready-for-agent
milestone: m-0
dependencies: []
ordinal: 17000
workflow_history:
  - at: '2026-12-27T00:13:51Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## What to build

Introduce a first registered suite for checking the joined development session without creating fixtures.

Workspace .::doc-1 (December 2026 tooling review)
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A named smoke run reports readiness, system identity and expected sheet registrations in text and JSON.
- [ ] #2 A missing registration fails clearly and both successful and failing checks leave documents, settings and windows unchanged.
<!-- AC:END -->
