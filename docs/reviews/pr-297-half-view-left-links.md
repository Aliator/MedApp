# Review: PR #297, links in the half view open on the left

- PR: https://github.com/Aliator/MedApp/pull/297
- Branch: `claude/eloquent-feynman-wysbc1`
- Commit reviewed: merge commit `42aaaf9ceacb9bd8c0397625dbba3793cb4eb3ee`
- Date: 2026-11-29 (a quick review after the merge; the PR merged without one)
- Diff: `git diff 42aaaf9c^1 42aaaf9c`, read only; nothing run

## What the PR does

In `MedApp.Web/src/components/navigation/HalfViewClicks.tsx:89-97`, a plain click on a link inside the right half navigates the main router instead of the half view. Behaviour changed without changing tests. Replaced by #299.

## Findings

None. Client navigation only; no data or security effect.

## Remaining risk

None; undone by #299.
