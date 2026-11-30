# Review: PR #295, full demo Reset re-downloads the data only

- PR: https://github.com/Aliator/MedApp/pull/295
- Branch: `claude/eloquent-feynman-wysbc1`
- Commit reviewed: merge commit `2b242ac16fd3b6988da9b3c49fd9023647bbe2ad`
- Date: 2026-11-29 (a quick review after the merge; the PR merged without one)
- Diff: `git diff 2b242ac1^1 2b242ac1`, read only; nothing run

## What the PR does

`resetFullDemo` (`MedApp.Web/src/fullDemo/session.ts:105`) no longer calls `clearAllAppStorage()`, so Reset keeps settings and pins and only forgets the saved database; Refresh App (#294) still clears everything. Texts updated in `FullDemoLoginPage.tsx`, `FullDemoResetButton.tsx` and `FullDemoResetCard.tsx`; tests updated (`session.test.ts`, `FullDemoResetCard.test.tsx`).

## Findings

None.

## Remaining risk

A kept pin or list choice that points at a record a later published dataset lacks would show as missing; not harmful.
