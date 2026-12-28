---
id: EW-17
title: Catch Everywhen inputs displaying a different field than they save
status: Done
assignee:
  - '@implementer'
created_date: '2026-12-27T00:13:55Z'
updated_date: '2026-12-28T01:15:31Z'
field_updated_at:
  status: '2026-12-28T01:03:31.105Z'
  assignee: '2026-12-28T01:01:57.681Z'
  content: '2026-12-28T01:15:31.652Z'
labels:
  - ready-for-agent
milestone: m-0
dependencies: []
modified_files:
  - tools/eslint-handlebars.mjs
  - tools/eslint-handlebars.test.mjs
  - eslint.config.js
  - docs/linting.md
ordinal: 20000
workflow_history:
  - at: '2026-12-27T00:13:57Z'
    status: To Do
  - at: '2026-12-28T01:01:57Z'
    from: To Do
    status: In Progress
  - at: '2026-12-28T01:03:31Z'
    checked: {ac: [1, 2]}
  - at: '2026-12-28T01:03:31Z'
    from: In Progress
    status: Done
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## What to build

Adapt the OpenQuest lint rule for fixed system fields while retaining legacy dialog support.

Workspace .::doc-1 (December 2026 tooling review)
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A mismatched simple field binding fails template lint with location and field names.
- [x] #2 Matching bindings, dynamic names and dialog-only fields pass fixtures and current templates lint cleanly.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Write failing integration tests in tools/eslint-handlebars.test.mjs using ESLint API and the real repo config (mismatch with location/field names first, then matching/nested, dynamic names, dialog/id-only, non-system, checkbox/static/helper values, current templates).
2. Implement handlebars/input-shows-named-field in tools/eslint-handlebars.mjs ported from OpenQuest: scan <input> tags, inspect fixed system.* names with simple {{path}} values, skip dynamic names containing {{ anywhere, skip legacy dialog/id-only/non-system names and non-simple values, compare normalized full paths (strip optional leading system.), report at <input location naming saved field and shown value/field.
3. Enable the rule in eslint.config.js template block.
4. Document the rule and exemptions in docs/linting.md.
5. Run npm test and npm run lint (including lint:templates), confirm mismatch fails through real config, verify current templates clean.
6. Finalize EW-17 (ACs, notes, final summary, modified files, Done), commit, merge integration branch tip, re-verify and report.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implemented handlebars/input-shows-named-field in tools/eslint-handlebars.mjs (ported from OpenQuest; scans only <input> tags, skips dynamic names containing {{ anywhere, non-system names and non-simple values, compares normalized full paths with optional leading system. stripped, and reports at the <input location with saved name, shown value and expected field). Enabled the rule as an error in eslint.config.js template block. Added tools/eslint-handlebars.test.mjs with 8 node:test cases using the real ESLint config via ESLint.lintText/lintFiles, and documented the rule and exemptions in docs/linting.md. Verified: node --test tools/eslint-handlebars.test.mjs -> 8/8 pass (mismatch reports line 2 column 3 and both field names; all current templates lint with 0 messages); npm test -> 48/48 pass; npm run lint -> lint:js, lint:templates and lint:styles all pass with 0 warnings.

Review fixes: rule now traverses the @html-eslint parser AST for input Tag nodes and reads exact name/value attributes (data-name/data-value, spacing around =, quoted > and HTML comments handled); comparison reverted to final path-segment matching so this./@root/actor.system paths and context-relative {{#with}} bindings pass, docs/linting.md updated and the sibling-full-path claim/test removed; regression fixtures cover all parser edge cases with current templates linting clean.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added the handlebars/input-shows-named-field template lint rule to catch inputs whose fixed system.* name and simple {{path}} value refer to different fields, with legacy dialog support retained. Implemented and enabled the rule, added real-config ESLint integration tests covering mismatches, location reporting, matching/nested and dynamic names, legacy/non-simple inputs and all current templates, and documented it in docs/linting.md. Verified with npm test (48 pass, including 8 new tests) and npm run lint (all scripts pass, including lint:templates).

Review fixes moved the rule to @html-eslint parser AST attribute reads and last-path-segment comparison with regression fixtures for data-* attributes, spacing, quoted angle brackets, comments, hyphen paths, equivalent-root paths and context-relative bindings; docs/linting.md updated and current templates lint clean.
<!-- SECTION:FINAL_SUMMARY:END -->
