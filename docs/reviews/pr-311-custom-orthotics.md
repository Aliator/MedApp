# Review: PR #311, custom orthotics

**PR:** [#311](https://github.com/Aliator/MedApp/pull/311), branch `feature/custom-orthotics`, reviewed at `37b057b9e17cc31a7754fd460e7df97c003aa43c` (diff `main...HEAD`, generated `.Designer.cs` and `CompiledModel/*` skimmed only).

**Reviewed:** 29 November 2026, quick pre-merge review (low effort, diff only, nothing run).

**What it does:** adds the `CustomOrthotics` table (`CustomOrthotic`, team-owned, `Status` stored by name) with `GET api/patients/{id}/orthotics`, `GET api/patients/{id}/orthotics/{orthoticId}` (`ViewPatients`) and `POST api/patients/{id}/orthotics` (`WorkPathways`); wires it into `PatientRecordRepository`, the export, the data-request report and `PatientAnonymiser` (name replaced); blocks deleting a patient with orthotics; updates the light demo, the web pages and `docs/governance/` (data inventory, DPIA).

**Findings:** none at critical or high.
- Privacy: list read logs `PatientViewed` via `RecordViewsAsync`; single read logs it with the ID only; the record's activity entry holds the field name and ID, never the free-text name, saved in the same `SaveChangesAsync`. `EnsureCanChange` guards the write. Endpoints classified in `EndpointCoverageTests`.
- Team walls: list filtered by `TeamAccess.ByTeam`; single read goes through `ITeamBoundary.EnsureTeamVisibleAsync` (404); write limited to the caller's teams.
- Migration `20261129210245_AddedCustomOrthotics` only creates a table and indexes; FKs restrict, so no cascade loss. No stored enum renumbered (new enum stored as string). Demo handler is registered in `src/demo/handlers`, behind the existing demo loader.

**Remaining risk:** low. An admin (system scope) passing `TeamId` can record into any team (`RecordOrthotic.cs`, `scope.IsSystem` branch) even though admins are meant to be read only; `WorkPathways` likely excludes admins, so not reachable in practice. Not checked: the build, tests, or that `npm run gen:api` output matches the API.

Author's note on the low finding: not reachable by a person. `TeamScope.IsSystem` is the system itself (scheduled jobs), never a signed-in caller, and the built-in Admin role lacks `WorkPathways` (`Permissions.NotForAdmin`); `ViewAllTeams` is administrator-only. Left as it is. Also run before merging: integration `TeamLeakCanaryTests|TeamBoundaryCoverageTests|TimelineStaffCanaryTests`, 4 passed.
