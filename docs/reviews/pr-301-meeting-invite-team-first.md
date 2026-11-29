# Review: PR #301, your team first when inviting to a meeting (light demo)

- PR: https://github.com/Aliator/MedApp/pull/301
- Branch: `claude/eloquent-feynman-wysbc1`
- Commit reviewed: merge commit `834ce5f18adf2621474bed35931e98448adba3c5`
- Date: 2026-11-29 (a quick review after the merge; the PR merged without one)
- Diff: `git diff 834ce5f1^1 834ce5f1`, read only; nothing run

## What the PR does

The light demo's `GET /api/calendar/staff` handler (`MedApp.Web/src/demo/handlers/calendar.ts:434-440`) sorts people in the viewer's teams first. Behaviour changed without changing tests. The API was not changed.

## Findings

- Low, since fixed by #306 (`805c701d`, `5d3fab38`): the API's staff list did not list your team first, so the light demo and API differed, and the order was untested.

Checked clean: demo handler only, under `src/demo`.

## Remaining risk

None after #306.
