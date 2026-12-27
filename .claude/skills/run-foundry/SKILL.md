---
name: run-foundry
description: Check the system at runtime in the ewhen-dev world through the Chrome DevTools MCP, with a smoke run that drives sheets, rolls, chat cards, resources, settings and combat. Use when a change needs checking in Foundry, when checking console errors, or when asked to run, start or screenshot the system.
---

# Run Foundry

Unit tests (`npm test`) cover only `tools/`; behavior is checked in Foundry. `start-dev` (see CLAUDE.md) runs Foundry on port 33000 with the `ewhen-dev` world, and Chromium with DevTools on `127.0.0.1:9223`, which the `chrome-devtools` MCP attaches to. A **smoke run** is `smoke.js` evaluated in the joined page.

## Steps

1. **Static checks.** `npm run lint` and `npm test`. While `start-dev --watch` runs, `npm run build` fails on Vite's lock: use `npm run build:check`.
2. **Start or attach.** `start-dev status` prints the session as JSON and exits 0 when it is ready.
   - **Down:** run `start-dev --headless --join --watch` in the background and wait until `start-dev status` exits 0. Leave out `--headless` when the user wants to watch. Chromium's `ssl_client_socket_impl` lines in its output are noise. Keep the session through review; stop it with TaskStop when done.
   - **Up but not started in this session:** it may be the user's. Attach and reload, and ask before restarting or stopping it.
   - **Load a change:** after code, style, template or translation edits run `start-dev reload`; after `system.json` or `template.json` edits, `start-dev restart-world`. Then `list_pages`.
3. **Startup errors.** `navigate_page` with `type: reload`, then `list_console_messages` with `types: ["error"]`. The warnings for deprecated v12-era APIs (globals, App V1, `renderChatMessage`) are expected until #24; any other warning from the system is new.
4. **Read-only smoke check.** `start-dev test --suite=smoke` runs the registered browser suite: it checks readiness, session identity and sheet registrations without changing documents, settings or windows, and its `settings` note reports whether stored `ewhen.allSettings` and `ewhen-ng.allSettings` records exist. Add `--verbose` to print check names and notes, or `--json` for a JSON report.
5. **Smoke run.** `evaluate_script` with `sourcePath` set to this directory's `smoke.js`. It takes about a minute, creates only throwaway documents, and deletes them and restores the system settings when done.
6. **Change-specific checks.** Exercise what the change touched:
   - Add it to `smoke.js` as a `try { … } catch (e) { await sectionFailed('<name>', e); }` block that records `checks`, so the next run keeps it. Keep a one-off probe in the scratchpad and run it the same way.
   - Change only throwaway documents. Read a world setting before changing it, and restore it.
7. **Report** in the PR: date, Foundry version, the smoke result, each change-specific check and what you observed, and anything not checked.

## Reading the result

A healthy run has an empty `failed` and an empty `errors`. `known` lists failures that match an open issue (`#11`: rerolling a single PC's initiative); when that issue is fixed, turn its entry into a check.

## Gotchas

These cost a run each; `smoke.js` handles them, and a new check or probe has to as well:

- A sheet re-renders after every update and replaces its elements: query them again after each action, rather than looping over a list queried once.
- The roll and resource dialogs are App V1 `Dialog`s, found in `ui.windows`; the settings menu is an ApplicationV2, found in `foundry.applications.instances`.
- A roll is evaluated after its dialog closes, and the chat card renders after that: wait for the message, not for the click.
- Foundry rolls a die face as `ceil((1 - u) * faces)`: `CONFIG.Dice.randomUniform = () => 0.000001` rolls the maximum (a Mighty Success, which shows the "legendize" button). Restore it after the message exists.
- In priority mode `EWCombat.startCombat` returns at once and calls core `startCombat` once per combatant, later; advancing the round before every `combatStart` hook has fired lets a late call reset it.
- A reload clears `window` and every listener on it, and the active scene keeps `game.ready` false for a few seconds: every script starts by waiting for `game.ready` and defines its own helpers.
- The critical-damage field of the lifeblood dialog exists only with the `useCritical` setting.
- The settings copy from the original system's `ewhen` namespace runs only on load: to check it, create a `Setting` with key `ewhen.allSettings`, delete the `ewhen-ng.allSettings` one, and reload. A world that never changed system settings has no stored `ewhen.allSettings` record, so no copy or notice is expected; the smoke report's `settings` note shows which records exist.
