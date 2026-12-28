---
id: EW-16
title: Audit Everywhen translation coverage and placeholders
status: Done
assignee:
  - '@implementer'
created_date: '2026-12-27T00:13:53Z'
updated_date: '2026-12-28T01:15:31Z'
field_updated_at:
  status: '2026-12-28T01:04:14.601Z'
  assignee: '2026-12-28T01:01:59.527Z'
  content: '2026-12-28T01:15:31.650Z'
labels:
  - ready-for-agent
milestone: m-0
dependencies: []
modified_files:
  - tools/translations.mjs
  - tools/translations-baseline.json
  - tools/check-translations.mjs
  - tools/translations.test.mjs
  - package.json
  - docs/linting.md
  - tools/test-process.mjs
  - tools/vite-plugin-system-meta.test.mjs
ordinal: 19000
workflow_history:
  - at: '2026-12-27T00:13:55Z'
    status: To Do
  - at: '2026-12-28T01:01:59Z'
    from: To Do
    status: In Progress
  - at: '2026-12-28T01:04:14Z'
    from: In Progress
    status: Done
    checked: {ac: [1, 2]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## What to build

Compare EW JSON catalogs using English as the reference. Baseline the reported 37 English-only and two French-only keys after rechecking current sources.

Workspace .::doc-1 (December 2026 tooling review)
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 An offline report lists coverage, missing and extra keys and placeholder differences per language.
- [x] #2 Existing intentional fallback is allowed. A new gap or incompatible placeholder fails with the offending key and a corrected fixture passes.
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Recheck current src/lang/en.json and src/lang/fr.json catalogs and baseline (299/264 keys, 262 shared = 87.6%, 37 missing, 2 extra, no placeholders).
2. TDD: add tools/translations.test.mjs with real-catalog and fixture tests (baselined fallback allowed, new gap/extra fails naming key, placeholder mismatch fails naming key and order-only passes).
3. Add tools/translations.mjs exporting pure auditTranslations(catalogs, baseline) with per-language coverage, missing, extra, placeholder differences, baselined allowances and stale-baseline info.
4. Add tools/translations-baseline.json with verified 37 missing and 2 extra French keys.
5. Add tools/check-translations.mjs CLI report reading src/system.json languages and baseline, printing coverage/missing/extra/placeholders per language and exiting non-zero on errors; add npm script check:translations and document in docs/linting.md.
6. Verify with npm test, npm run lint, npm run check:translations; finalize backlog task and commit; merge integration branch.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Implementation:
- Verified src/lang/en.json (299 keys) and src/lang/fr.json (264 keys): 262 shared = 87.6% coverage, 37 English-only keys, 2 French-only keys, no placeholders in current values.
- Added pure auditTranslations(catalogs, baseline) in tools/translations.mjs: per-language coverage, sorted missing/extra keys, {placeholder} differences (Foundry /\{[^}]+\}/g, order-insensitive), baselined-missing/extra allowances, errors naming language+key, informational stale-baseline entries.
- Added tools/translations-baseline.json with the rechecked 37 missing and 2 extra French keys.
- Added tools/check-translations.mjs reading src/system.json languages and the baseline, printing all four categories per language, exiting non-zero on errors; added npm run check:translations and docs/linting.md section.
- Added tools/translations.test.mjs (node:test) covering real catalogs, baselined fallback/extra, new gap/extra failures and corrections, placeholder mismatch/order-only, stale baseline, CLI success/failure.
Verification:
- npm test: 49 tests passed, 0 failed.
- npm run lint: JS templates styles passed with 0 warnings.
- npm run check:translations: exit 0; fr coverage 262/299 (87.6%), missing keys 37 (baselined), extra keys 2 (baselined), placeholder differences 0.

Review fixes: nested catalogs flatten recursively to dotted keys and non-string leaves are rejected; stale baseline entries are errors in both the audit and CLI; audit returns per-key {key, baselined} entries with one shared missing/extra classification helper and one shared placeholder comparison formatter (placeholderTokens no longer exported); real-catalog tests now assert baseline/audit invariants, allow translation improvements, and exact report/output checks use controlled fixtures; child-process test helper tools/test-process.mjs awaits close and removes NODE_TEST_CONTEXT once for translations and vite build tests; docs/linting.md updated.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added an offline translation audit with baseline for Everywhen NG catalogs: tools/translations.mjs provides pure per-language coverage/missing/extra/placeholder reporting with baselined allowances and stale-baseline info; tools/check-translations.mjs CLI plus npm run check:translations print the per-language report and fail on unbaselined gaps/extras or placeholder mismatches; tools/translations-baseline.json records the verified 37 French missing and 2 French extra keys; tools/translations.test.mjs covers real catalogs (299/264, 262/299 = 87.6%, no errors), fixture failures/corrections and CLI behavior; docs/linting.md documents the check. Verified with npm test (49 passed), npm run lint (clean), npm run check:translations (exit 0, all four categories reported).

Review fixes flattened nested catalogs, rejected non-string leaves, made stale baseline entries errors, returned baseline classification from the audit, extracted shared classification/placeholder-format helpers and the close-awaiting child-process test helper, and replaced frozen real-catalog assertions with invariants; npm test (68 pass), npm run lint, npm run check:translations (exit 0, no stale entries) and npm run build:check pass.
<!-- SECTION:FINAL_SUMMARY:END -->
