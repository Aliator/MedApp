# PR #305: tour card beside the side nav

- **PR:** https://github.com/Aliator/MedApp/pull/305, branch `feature/coach-tour-nav-placement`
- **Commit reviewed:** `539ff9ad9690ecfb5f655dc93766b0c5058ce497`, 29 November 2026 (quick pre-merge review, diff only)

**What it does:** light demo coach tour only (`MedApp.Web/src/demo/coach/`). `findTarget.ts` splits matching into `match`/`locate`, returning `{highlight, control}`: a side nav item highlights its whole `.astryx-side-nav-item` row (`navRowOf`, only for the row's first control) while Do It for Me clicks the control found with it (kept in a `useRef`, so a menu closing on light dismiss doesn't change which element is clicked). `sideNavOf` finds the side nav or the phone drawer's nav; `placeCard` takes an optional `navRight` and sets the card right of the nav (and any menu beside it), level with the target, falling back to the old placement when it doesn't fit. Tests added for each.

**Findings:** none. No backend, API, migration, enum, CI or deploy change; every changed file is under `src/demo/`, so nothing new reaches the production build beyond the existing `__LIGHT_DEMO__` dynamic import.

**Remaining risk:** low, demo UX only. `control.current` is not cleared when a mark's search restarts, so between marks a stale control could be clicked if Do It for Me is pressed before the new target is found; the button is tied to the found target, so this is unlikely to be reachable.

Author's note on the remaining risk: not reachable. `CoachRun` is keyed by `step:mark` (`CoachTour.tsx:97`), so each mark mounts a fresh `CoachRun` whose `control` ref starts null; a stale control from the previous mark can't be clicked.
