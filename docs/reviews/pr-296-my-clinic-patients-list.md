# Review: PR #296, My Clinic on the patients list

- PR: https://github.com/Aliator/MedApp/pull/296
- Branch: `claude/eloquent-feynman-wysbc1`
- Commit reviewed: merge commit `d07c4f88ef7e49ad2dd5e2fb0f5df526e4ef8187`
- Date: 2026-11-29 (a quick review after the merge; the PR merged without one)
- Diff: `git diff d07c4f88^1 d07c4f88`, read only; nothing run

## What the PR does

Adds a `mine` flag to `PatientsListSearch` (`MedApp.Web/src/pages/listSearch.ts:76,91`) and a My clinic filter and favourite on `MedApp.Web/src/pages/patients/PatientsListPage.tsx:76-80`. For a user in a team it is on by default and sends their first team's ID as the list query's team, unless the clinic picker chose one. Tests added (`PatientsListPage.test.tsx`).

## Findings

None. It only narrows what the API returns; the API's `TeamScope` still decides what the caller may see. No new endpoint, so no light demo parity change is needed.

## Remaining risk

- Uses `teams[0]` only: a user in several teams sees one team by default (usability, not harm).
- On by default, so a patient outside the user's team can look absent to someone who misses the active filter.
