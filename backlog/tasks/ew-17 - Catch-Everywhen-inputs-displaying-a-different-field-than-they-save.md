---
id: EW-17
title: Catch Everywhen inputs displaying a different field than they save
status: To Do
assignee: []
created_date: '2026-12-27T00:13:55Z'
updated_date: '2026-12-27T00:20:34Z'
field_updated_at:
  content: '2026-12-27T00:20:34.766Z'
labels:
  - ready-for-agent
milestone: m-0
dependencies: []
ordinal: 20000
workflow_history:
  - at: '2026-12-27T00:13:57Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## What to build

Adapt the OpenQuest lint rule for fixed system fields while retaining legacy dialog support.

Workspace .::doc-1 (December 2026 tooling review)
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A mismatched simple field binding fails template lint with location and field names.
- [ ] #2 Matching bindings, dynamic names and dialog-only fields pass fixtures and current templates lint cleanly.
<!-- AC:END -->
