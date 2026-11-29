# Review: PR #308, Lower limb biomechanics in the full demo data

**PR:** [#308](https://github.com/Aliator/MedApp/pull/308), branch `feature/full-demo-lower-limb`, reviewed at `260f591e18741a4829bbe6c0d6456ae630c76c7a` (`git diff main...HEAD`, the PR's own changes), 29 November 2026. Quick pre-merge review of the diff only (nothing run).

**What it does:** the dev seeder (`tools/MedApp.DevMcp/DemoData`) gains the light demo's third clinic: a Lower limb biomechanics team, its one template (`DemoLowerLimb.cs`), clinic admin `m.castell` (IP `192.0.2.29`, documentation range), her calendar blocks, and patient Joel Brannock's pathway. `DemoReplay.VisitAsync` now returns the start it booked and, before booking, walks nearby 15-minute slots on the same UK day skipping clashes (`CalendarClashes.Find`), so relative story times that collide no longer fail the seed; callers re-time from the returned start. `MedApp.Browser.Tests` compiles the seeder in and adds `DemoSeedMomentTests`; the full demo's login list adds `m.castell`. Docs and integration tests updated.

**Findings:** none.
- New NHS number `9991065008` (`DemoPatients.cs`) is in the 999 range with a valid check digit (8); the patient is synthetic.
- No schema, migration, enum, endpoint or production-code change; everything is under `tools/`, tests, docs and `src/fullDemo`.
- `MedApp.Browser.Tests.csproj` drops the global `using NUnit.Framework`; every `.cs` file in the project already imports it explicitly.

**Remaining risk:** `VisitAsync` can move a visit off its scripted time, so a story step timed from a later visit relies on callers using the returned start (all call sites in the diff do). Seeder failures surface only when the seed runs (integration tests, manual).
