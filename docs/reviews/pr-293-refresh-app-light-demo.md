# Review: PR #293, Refresh App on the light demo login

- PR: https://github.com/Aliator/MedApp/pull/293
- Branch: `claude/eloquent-feynman-wysbc1`
- Commit reviewed: merge commit `26f6bdf4d52ad8b38390dc854c67ab3869fde7c8`
- Date: 2026-11-29 (a quick review after the merge; the PR merged without one)
- Diff: `git diff 26f6bdf4^1 26f6bdf4`, read only; nothing run

## What the PR does

Adds a Refresh App button to `MedApp.Web/src/demo/DemoLoginPage.tsx` and `src/demo/refreshApp.ts`: clears `localStorage` (except `medappFullDemo*` keys), `sessionStorage`, the `medapp-light-demo` IndexedDB and Cache Storage, refetches the page with `cache: 'reload'`, then reloads. Tests added (`DemoLoginPage.test.tsx`, `refreshApp.test.ts`).

## Findings

- Low, open: `MedApp.Web/src/demo/refreshApp.ts:15-16,23` clear every `localStorage` key and every cache on the origin, not only MedApp's. On GitHub Pages the origin is the account's `*.github.io`, shared with any other Pages site of that account, whose storage would be wiped too. Synthetic demo data only; no patient data.

Checked clean: the code is in `src/demo`, reached only from the demo login page (behind `__LIGHT_DEMO__`), so nothing enters the production build. Every storage call is in try/catch.

## Remaining risk

The shared-origin storage wipe above.
