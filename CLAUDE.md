# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

*Everywhen NG*, an unofficial Foundry VTT **game system** (id `ewhen-ng`) for the *Everywhen* RPG (also usable for Barbarians of Lemuria / Honor+Intrigue). It is a fork of the unofficial Everywhen system (id `ewhen`) and is its own system, installed next to the original rather than over it (see `docs/adr/0001-fork-under-a-new-system-id.md`). The code was written for Foundry **v12**; the repo now targets Foundry **v14** (`src/system.json` compatibility: min 14, verified 14.371), but the code has not been ported yet, so expected v12-era breakage at runtime is not a regression. The design goal is low automation: a character sheet, Everywhen initiative/damage tracking, and dice rolling. There is no targeting or automatic damage application.

## Development workflow

- The dev environment is a Nix flake built on `foundry-dev` (`github:michalzc/foundry-dev`), entered with direnv (`.envrc`) or `nix develop`. It pins Foundry 14.371 and Node 24. Your licensed Foundry archive must be in the Nix store with the pinned hash (see the foundry-dev README).
- Layout: sources in `src/` (`src/module/` JS, entry `src/module/ewhen.js`; `src/styles/ewhen.css`, imported by the entry; `src/system.json`, `src/template.json`, `src/lang/*.json`), files copied as they are in `public/` (`templates/`, `assets/`). Vite builds everything into `build/` (`npm run build`, or `npm run dev` to watch). `tools/vite-plugin-system-meta.mjs` emits the JSON files and watches them along with `public/`.
- Run `start-dev --join --watch` to build, link `build/` into `foundryvtt-data/Data/systems/ewhen-ng`, start Foundry on port 33000 and open the `ewhen-dev` world as Gamemaster in Chromium (CDP on 9223). After an edit, run `start-dev reload`. After changing `system.json` or `template.json`, run `start-dev restart-world`. `start-dev --headless --join` runs it without a window.
- Checks: `npm run lint` (ESLint for JS and Handlebars templates, Stylelint for CSS; `lint:js`, `lint:templates`, `lint:styles` run one each, `lint:fix` autofixes JS and templates) and `npm test` (`node --test` over `tools/*.test.mjs`). CI runs lint, test and build on PRs and pushes to `master`. Rules, legacy exceptions and the suppression policy (every `eslint-disable` carries a reason or an issue reference) are in `docs/linting.md`.
- The system id is defined once, as `SYSTEM_ID` in `src/module/systemId.js`, and must equal `id` in `src/system.json`. Build template paths with its `templatePath('roll/EWBasicRoll.hbs')`, and pass `SYSTEM_ID` as the namespace of every `game.settings` call and the scope of sheet registrations. Templates include partials by the id-free names `templates.js` preloads them under (`{{> 'ew.MainAttributes'}}`). `tools/system-id.test.mjs` fails on a hard-coded id and on a path to a missing template. The CSS class `ewhen`, the entry file names, `CONFIG.ewhen`, `game.EW` and the `EW.*` keys are not derived from the id and keep their names.
- Releases: bump `version` in `src/system.json`. The `manifest`/`download` URLs point at this repository's latest GitHub release assets (`system.json`, `ewhen-ng.zip`); no workflow builds them yet.
- `src/template.json` is the legacy data model (no `DataModel` classes). Adding a field to an actor or item type means editing `template.json`. Existing documents pick up the new field only after a reload.

## Architecture

**Entry point: `src/module/ewhen.js`.** The `init` hook sets `CONFIG.ewhen = EW` (from `config.js`), exposes the classes on `game.EW`, registers `EWActorSheet` (character, vehicle) and `EWItemSheet` (all item types), sets the `EWActor` and `EWCombat` document classes, preloads partials (`templates.js`) and registers the Handlebars helpers (`ife`, `times`, `setting`, `getCustomName`, `concat`, `and`, `or`, ...). The file also contains:
- `ready` hook: settings migrations. First, on the GM's client, the settings of a world moved from the original system are copied once from the `ewhen` namespace (`migrations/settingsNamespace.js`, with the Foundry storage adapter in `migrations/worldSettingsStore.js`); then the migrations from pre-1.1.0 individual settings and from 1.1.0 run.
- `updateItem`/`deleteItem` hooks: apply or revert the attribute bonuses and penalties of equipped armor, plus `armorbonus` for accessories, by writing **directly into the actor's stored ranks** (they are not derived data). `EWActor.equipItem` has a near-duplicate of this logic.
- `renderChatMessage` hook: tooltip toggles and the "legendize" (spend a Hero Point) button on chat cards.

**Settings live in a single object.** All system settings are stored in one world setting, `game.settings.get(SYSTEM_ID, 'allSettings')` (defaults are in `settings.js`). It is edited through a custom ApplicationV2 menu (`src/module/menus/SettingsMenu.mjs` + `public/templates/menus/*.hbs`). To add a setting, add it to the defaults in `settings.js`, to the menu's context and form handling, and to a migration in `ewhen.js` if existing worlds need a value. Templates read settings with the `{{setting "key"}}` helper. Custom attribute display names are the `strName`/`agiName`/`melName`/... keys, which `getCustomName` builds from the first 3 letters of an attribute.

**Roll pipeline.** A sheet click handler (`EWActorSheet._on*Roll`) calls an `EWActor` method (`rollAttribute`, `rollCareer`, `rollWeaponDamage`, `rollArmor`, `basicRoll`). That method builds dialog data and calls `EWDialogHelper.generateRollDialog(CONFIG.ewhen.DIALOG_TYPE.*, data)`, which renders a `templates/roll/*.hbs` dialog. On submit, it builds `new EWRoll({html, actor, isDamage, item})`, which **parses the submitted dialog HTML** to compile the roll expression (`compileRollInfo` / `compileDamageRollInfo` / `compileArmorRollInfo`), then runs `rollDice()` and `createChatMessage()`. `tools/template-contract.test.mjs` checks that every id, class and `data-*` attribute the roll and sheet code looks up still exists in the templates.

**Dice models.** `diceModels.js` maps the `diceType` setting (2d6/2d10/2d12/3d6) to the base die, the number of dice, the target number and the auto-failure/success thresholds. Use `getDiceModel(game)` rather than assuming 2d6.

**Initiative.** `EWCombat` overrides `startCombat`, `rollInitiative`, `nextRound`, etc. When the `priority` setting is on, `convertInitiative` maps a roll onto the Everywhen priority ladder; NPC types (rival/tough/rabble) are handled differently from PCs. `singleDieInit` (1d6) and `rerollPerRound` change the behavior. The base formula is `initiative` in `system.json`, and the per-actor die expression comes from `EWActor.setPriorityRoll()`.

**Actors.** There is one character sheet for heroes, rivals, toughs and rabble (the `isRival`/`isTough`/`isRabble` flags in actor system data; the sheet shows different content per flag). Vehicles use `vehiclesheet.hbs`, with frame/shield tracks. The sheet template is chosen as `templates/actor/${type}sheet.hbs`; item sheets are chosen the same way by item type.

**Localization.** Keys are under `EW.*` in `src/lang/en.json` and `src/lang/fr.json`. Add new keys to both files.

## Codebase quirks

- The code is a mix of v12 APIs (`ApplicationV2` for the settings menu) and legacy ones (`ActorSheet`/`ItemSheet` v1, `Dialog`, jQuery `html.on`).
- There is a lot of leftover `console.log`/`console.warn` debugging and commented-out code (for example the deprecated `preCreateItem` icon hooks, which were removed on purpose because they broke custom item icons).

## Agent skills

### Issue tracker

Issues live in GitHub Issues on `michalzc/ewhen08x`, managed with the `gh` CLI. Read `docs/agents/issue-tracker.md` before any `gh issue` or `gh pr` command: off a TTY, `gh issue view --comments` hides the issue body, and a PR body must name the issues it closes.

### Triage labels

The default label vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
