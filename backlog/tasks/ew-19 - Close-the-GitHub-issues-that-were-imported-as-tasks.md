---
id: EW-19
title: Close the GitHub issues that were imported as tasks
status: To Do
assignee: []
created_date: '2026-12-27T15:38:58Z'
labels:
  - ready-for-agent
dependencies: []
type: chore
ordinal: 22000
workflow_history:
  - at: '2026-12-27T15:38:59Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The 15 GitHub issues between #9 and #32 were imported as EW-1 to EW-12, but the originals are still open. Anyone who starts from GitHub can update or fix the wrong copy, and the two versions drift apart.

Each imported task links its issue, so `grep -l "issues/24$" backlog/tasks/*` finds the task for #24. On 2026-12-27 no open issue had changed since 2026-12-21, before the import.

The issues are public. Get the maintainer's go-ahead before commenting on them or closing them.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Each of the 15 issues is compared with its task, including comments, and anything missing is added to the task
- [ ] #2 Each issue is closed with a comment naming its EW task
- [ ] #3 docs/agents/issue-tracker.md no longer describes the GitHub copies as open
<!-- AC:END -->
