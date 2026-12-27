---
id: EW-10
title: >-
  Replace the legacy loose comparisons covered by the file-wide eqeqeq
  suppressions
status: To Do
assignee: []
created_date: '2026-12-26T23:22:03Z'
labels:
  - needs-triage
dependencies: []
references:
  - https://github.com/michalzc/ewhen08x/issues/29
type: enhancement
ordinal: 13000
workflow_history:
  - at: '2026-12-26T23:22:05Z'
    status: To Do
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Migrated from GitHub issue #29 (opened 2026-12-16).

## Problem

Six source files start with `/* eslint-disable eqeqeq -- legacy loose comparisons ... */`:

- `src/module/ewhen.js`
- `src/module/sheets/actor/EWActorSheet.js`
- `src/module/roll/EWRoll.js`
- `src/module/combat/EWCombat.js`
- `src/module/actor/EWActor.js`
- `src/module/interaction/EWDialogHelper.js`

The suppression was deferred because changing `==` to `===` can change behavior, and that couldn't be checked before the v14 port. #17 is done, so it can be checked in Foundry now.

## Proposal

Replace each loose comparison with a strict one, keeping the behavior: where the operands can differ in type (form values are strings, settings may be numbers), convert explicitly. Remove the file-wide suppression from each file once it is clean, and update `docs/linting.md` ("Legacy `eqeqeq`").

## Notes

- Check the affected rolls, sheets and combat in Foundry; the `run-foundry` project skill's smoke run covers them.
- Can be done one file per PR.
<!-- SECTION:DESCRIPTION:END -->
