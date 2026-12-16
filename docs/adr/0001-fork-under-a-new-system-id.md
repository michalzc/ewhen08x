# Fork under a new system id

This repository started as a fork of the unofficial Everywhen system (`ewhen`) and will not be offered back upstream, so it is its own Foundry system: id `ewhen-ng`, title "Everywhen NG", with its manifest, download and project URLs in this repository. Under the shared id, Foundry installs both systems into the same folder, so installing either one replaces the other; "Update" follows the installed manifest URL, which pointed upstream; and the `ewhen` id belongs to the upstream package in Foundry's package listing, so installing "Everywhen" from the package browser overwrites the fork.

## Considered Options

- **Keep `ewhen` and mark the fork with a version suffix (`1.2.0-x`).** Rejected: the folder, the update source and the package listing stay shared. Foundry's version comparison also treats `1.2.0-x` as newer than `1.2.0`, so the two version lines would keep replacing each other.

## Consequences

- Foundry ties a world to its system id. Moving a world from `ewhen` is a manual edit of `world.json` and its packs, documented in the README. On the first GM login, the system copies the world's settings from the `ewhen` namespace; it leaves the old record in place so the world can be switched back.
- Sheet choices made by hand are stored under the old sheet scope (`ewhen.*`) and fall back to the default sheet.
- The id is defined once in `src/module/systemId.js`, and template paths, the settings namespace and the sheet scope are built from it, so a later rename changes one value plus the manifest. Templates include partials by id-free names (`ew.*`).
- Names not derived from the id keep `ewhen`: the CSS class, the entry file names, `CONFIG.ewhen`, `game.EW` and the `EW.*` localization keys. Renaming them would be churn with no effect on installation.
