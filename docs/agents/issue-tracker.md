# Issue tracker: Backlog.md

Tasks live in `backlog/`, managed with the `backlog` command from the
development shell. Code and pull requests are on GitHub (`michalzc/ewhen08x`),
managed with `gh`.

Run `backlog agent-instructions` first. Its guides cover creating, executing and
finishing tasks. This page adds only what is specific to this project.

Commit task changes together with the work they describe. The repository is also
a project of the workspace in `../foundry-projects-workspace`; specs written as
`Workspace .::doc-N` live in its `backlog/docs/`, and workspace tasks in its
`backlog/tasks/`. Read a workspace doc with
`(cd ../foundry-projects-workspace && backlog --project . doc view doc-N --plain)`.
Dependencies work only within one project, so read the description for blockers
in other projects.

## Numbers

Write `EW-N` for a task. `#N` in code, docs and commits is a GitHub number: a
pull request, or one of the 15 issues imported as EW-1 to EW-12 on 2026-12-27.
Each imported task links its issue, so `grep -l 'issues/24$' backlog/tasks/*`
finds the task for #24. Work from the task; the GitHub issues are the old copies.

## Pull requests

- Name the tasks a pull request delivers in its body, as `EW-N`.
- Open it with `gh pr create --base master --title "..." --body-file FILE`.

## Skill conventions

- "Publish to the issue tracker" means create a task: acceptance criteria in
  `--ac`, blockers in `--dep`, and a label from [triage-labels.md](triage-labels.md).
- "Fetch the relevant ticket" means `backlog task view EW-N`.
- "Close the ticket" means set it to Done on the topic branch, so it reaches
  `master` with the work.
- A task whose `## Blocked by` section names another project's task gets
  `ready-for-agent` only once that task is Done and merged. Until then it has no
  triage label: skip it in triage, because it is blocked, not untriaged.

Single-quote text that contains backticks, and use real newlines in multi-line
values.

## Wayfinding operations

Used by `/wayfinder`.

- **Map**: one task labelled `wayfinder:map`, holding Notes, Decisions-so-far and Fog.
- **Child**: one task per ticket, created with `-p <map>` and labelled
  `wayfinder:<type>` (`research`, `prototype`, `grilling` or `task`).
- **Blocking**: `--dep`. A ticket is unblocked when every dependency is Done.
- **Frontier**: the first unassigned child in map order that
  `backlog task list --ready --parent <map>` lists.
- **Claim**: `backlog task edit EW-N -s "In Progress" -a @name`, before any work.
- **Resolve**: set the child to Done with the answer in `--final-summary`, then add
  a pointer with the gist and its ID to the map's Decisions-so-far.
