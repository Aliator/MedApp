# Review: PR #299, a click opens on its own half, Shift-click on the other

- PR: https://github.com/Aliator/MedApp/pull/299
- Branch: `claude/eloquent-feynman-wysbc1`
- Commit reviewed: merge commit `b7d19b82517ec9f46dba60eb9f26d3c1fb15d974`
- Date: 2026-11-29 (a quick review after the merge; the PR merged without one)
- Diff: `git diff b7d19b82^1 b7d19b82`, read only; nothing run

## What the PR does

In `MedApp.Web/src/components/navigation/HalfViewClicks.tsx:97,114-117`, removes #297's plain-click redirect; when the target side is the right and the click came from the right half, it navigates within that half instead of reopening it. Behaviour changed without changing tests.

## Findings

None. Client navigation only.

## Remaining risk

The click routing is untested.
