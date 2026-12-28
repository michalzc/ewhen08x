# Linting and tests

`npm run lint` runs the three checks below, and `npm test` runs the `tools/*.test.mjs` suite. CI (`.github/workflows/ci.yml`) runs
`npm ci`, `npm run lint`, `npm test` and `npm run build` on Node 24, on every pull request to `master` and every push to
`master`. The configs are copies of flexible-d6's, adapted to this repo; they are not shared through a package, so
each repo can change its rules on its own. The reference is the checkout at `../flexible-d6` (the GitHub copy is
outdated).

| Script | Checks | Config |
| --- | --- | --- |
| `npm run lint:js` | `**/*.{js,mjs}`: sources, `tools/` and the config files | `eslint.config.js` |
| `npm run lint:templates` | `{src,public}/**/*.{hbs,handlebars,html}` | `eslint.config.js`, `tools/eslint-handlebars.mjs` |
| `npm run lint:styles` | `src/**/*.css` | `stylelint.config.js` |
| `npm run lint:fix` | autofixes JavaScript and templates, then checks styles | |
| `npm test` | `tools/*.test.mjs` with `node --test` | |
| `npm run check:translations` | Translation catalog coverage, keys and placeholders | `tools/translations.mjs` |

Every lint script runs with `--max-warnings 0`: a warning fails like an error.

## JavaScript rules

- `@eslint/js` recommended rules, including `no-undef` and `no-unused-vars` (arguments and caught errors starting
  with `_` are allowed to be unused).
- `eqeqeq` (comparisons with `null` excepted), `no-var`, `prefer-const`, `no-duplicate-imports`.
- Relative imports must include the file extension (`.js`, `.mjs`, `.css` or `.json`): browsers resolve relative
  module paths literally.
- Style: 2-space indent, single quotes, semicolons, a final newline, no trailing spaces.
- Globals: Node globals for `tools/` and root config files. Browser globals plus the Foundry globals the system and
  browser suites use for `src/` and `tests/foundry/`. When code starts using another Foundry global, add it to the list
  in `eslint.config.js` rather than suppressing `no-undef`.

## Template rules

- `handlebars/valid-syntax`: every template must parse with the Handlebars parser, so a broken `{{#if}}` fails lint
  instead of failing when the sheet renders.
- `handlebars/input-shows-named-field`: an `<input>` saves to the field its `name` gives, so a fixed `system.*` name
  with a simple `{{path}}` value must refer to the same field name: the final path segment of the name and of the
  value path must match. Comparing only the last segment accepts equivalent paths such as `{{foo}}`, `{{system.foo}}`,
  `{{this.foo}}`, `{{@root.foo}}`, `{{actor.system.foo}}` and context-relative bindings inside `{{#with}}` blocks;
  it does not compare parent paths. It reports the input's location with the saved name and the shown value. Legacy
  dialog inputs (id-only, or non-system names such as settings menus and the document `name` field), dynamic names
  containing `{{`, and inputs whose value is missing, static or a helper expression (checkboxes, `value="0"`,
  `{{proper ...}}`) are skipped. Only `<input>` tags are checked, not `<select>` or `<textarea>`.
- `@html-eslint`: no duplicate attributes, no duplicate ids, required closing tags, `alt` on every `img` (empty for
  decorative icons next to a visible name), no obsolete tags, double-quoted attributes.

## Style rules

`stylelint-config-standard`. `no-descending-specificity` is off: the legacy stylesheet relies on source order for its
overrides, and reordering rules would change the cascade. Style rules are relaxed in the config, with a comment saying
why, and never suppressed inline.

## Suppressions

Every `eslint-disable` comment states why, after `--`: a reason or an issue reference. Unused suppressions are errors
(`reportUnusedDisableDirectives`), so a suppression goes away once its cause is fixed.

- **Legacy `eqeqeq`.** The six source files that had loose comparisons before linting was added start with
  `/* eslint-disable eqeqeq -- legacy loose comparisons, #29 */`. Changing `==` to `===` can change behavior, so #29
  replaces them with a check in Foundry. New files are held to `eqeqeq`.
- **Known bugs.** Undeclared variables that are real bugs are suppressed per line with the issue number
  (`eslint-disable-next-line no-undef -- #9`). Remove the suppression together with the fix.
- **Templates.** A per-line `<!-- eslint-disable-next-line ... -->` is acceptable only where a Handlebars block splits
  an element so that the HTML parser can't follow it. Otherwise fix the markup.

## Build test

`tools/vite-plugin-system-meta.test.mjs` copies the sources into a temporary directory and runs the real `vite build`.
It checks that the build emits `system.json`, `template.json` and every language file unchanged in content, and that
malformed source JSON fails the build without emitting it.

## Translation audit

`npm run check:translations` runs `tools/check-translations.mjs`, an offline report over the language catalogs declared
in `src/system.json` with English as the reference. Nested translation groups are flattened to dotted keys, and every
leaf value must be a string. Per language it prints coverage, missing keys, extra keys and `{placeholder}` differences,
and exits non-zero for an unbaselined missing or extra key, a placeholder mismatch or a stale baseline entry (the
error names the language and key). Intentional existing French fallback is recorded in
`tools/translations-baseline.json`; remove an entry once its key is translated, because a leftover allowance is an
error. `npm test` runs the same audit against the real catalogs through `tools/translations.test.mjs`.

## Formatting commits

Mass reformatting goes in a commit of its own, listed in `.git-blame-ignore-revs`. To use it locally:
`git config blame.ignoreRevsFile .git-blame-ignore-revs` (GitHub's blame view reads it automatically).
