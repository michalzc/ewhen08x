---
id: EW-15
title: Verify cleanup of interactive Everywhen smoke checks
status: To Do
assignee: []
created_date: '2026-12-27T00:13:51Z'
updated_date: '2026-12-27T16:34:41Z'
field_updated_at:
  content: '2026-12-27T00:20:34.737Z'
  labels: '2026-12-27T16:34:41.709Z'
labels: []
milestone: m-0
dependencies:
  - EW-13
  - EW-14
ordinal: 18000
workflow_history:
  - at: '2026-12-27T00:13:53Z'
    status: To Do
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
- [ ] #1 Exercise sheets, dialogs and chat with disposable data and report known failures separately from unexpected regressions.
- [ ] #2 Success and forced failure restore settings, remove fixtures and close V1 windows. A world override outside ewhen-dev is refused.
<!-- AC:END -->
