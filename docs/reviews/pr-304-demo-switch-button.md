# Review: PR #304, links between the light and full demos

**PR:** [#304](https://github.com/Aliator/MedApp/pull/304), branch `feature/demo-switch-button`, reviewed at `108fe05`, 29 November 2026 (quick pre-merge review, diff only).

**What it does:** adds `MedApp.Web/src/demo/otherDemo.ts` (`fullDemoUrl`, `lightDemoUrl`, derived from Vite's `BASE_URL`), a "Try the Full Demo" button on `DemoLoginPage.tsx:67-73` and "Switch to the Light Demo" on `FullDemoLoginPage.tsx:92-98`, both plain same-origin links with `target="_self"` (a full load), an `AppIcon.SwitchDemo` icon, tests, and a line in `docs/agents/light-demo.md`.

**Findings:** none critical or high.
- `otherDemo.ts:1-20`, low: imported only from the demo login pages (`src/demo`, `src/fullDemo`), which are already demo-only builds; no new import from production code, so nothing demo-only enters the production bundle. Accepted.
- `otherDemo.ts:16-19`, low: URLs are built from the build-time base only, no user input, so no open-redirect or injection path. Accepted.

**Remaining risk:** the links assume `assemble-pages.mjs` keeps the full demo at `<base>full/`; a move of that folder breaks them silently (the unit tests pin only the arithmetic, not the deployed layout).
