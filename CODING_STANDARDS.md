# Coding standards

Judgement rules for review. Mechanical rules are enforced by `npm run lint` and `npm test` (see `docs/linting.md`);
this file holds only what no check can decide.

## Consistency

- Follow the style of the file being edited. The code mixes v12 APIs (`ApplicationV2`) with legacy ones (`ActorSheet`,
  `Dialog`, jQuery `html.find`); a change matches its surroundings rather than mixing both in one file.
- SOLID and loose coupling. Logic shared by a hook and a document method lives in one place that both call: the
  armor bonus code duplicated between the `updateItem`/`deleteItem` hooks and `EWActor.equipItem` is the example not
  to extend.

## Behavior

The system runs on Foundry v14 (#17), so behavior is checked at runtime: unit tests cover only `tools/`.

- A change to legacy code that is not a deliberate fix must keep behavior identical, including on error paths: a
  removed read that could throw (`a.b[c].rank`) changes behavior even if its value was unused.
- A deliberate behavior change references its issue, and its PR says how it was checked in Foundry: the `run-foundry`
  smoke run, or the steps followed when the smoke run doesn't reach it.

## Templates

- An id must be unique in the whole page, not just in one template: several sheets of the same type can be open at
  once. Build ids that a `label for` or a lookup needs from the document (`{{actor.id}}-isRival`), or select by class
  within the sheet's own `html`.
- `img` `alt`: the document's name for a sheet's portrait, empty for an icon next to a visible name.
