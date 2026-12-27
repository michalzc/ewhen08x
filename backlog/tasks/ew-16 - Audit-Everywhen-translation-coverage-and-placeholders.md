---
id: EW-16
title: Audit Everywhen translation coverage and placeholders
status: To Do
assignee: []
created_date: '2026-12-27T00:13:53Z'
updated_date: '2026-12-27T00:20:34Z'
field_updated_at:
  content: '2026-12-27T00:20:34.752Z'
labels:
  - ready-for-agent
milestone: m-0
dependencies: []
ordinal: 19000
workflow_history:
  - at: '2026-12-27T00:13:55Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## What to build

Compare EW JSON catalogs using English as the reference. Baseline the reported 37 English-only and two French-only keys after rechecking current sources.

Workspace .::doc-1 (December 2026 tooling review)
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 An offline report lists coverage, missing and extra keys and placeholder differences per language.
- [ ] #2 Existing intentional fallback is allowed. A new gap or incompatible placeholder fails with the offending key and a corrected fixture passes.
<!-- AC:END -->
