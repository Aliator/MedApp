# Review: PR #303, main-report ignores skipped jobs

**PR:** [#303](https://github.com/Aliator/MedApp/pull/303), branch `feature/ci-report-skipped`, reviewed at `9aa2739`, 29 November 2026 (quick pre-merge review, diff only).

**What it does:** `main-report` (`.github/workflows/main.yml:1087-1110`) no longer counts a `skipped` job as failed, so a light-tier push to `main` stops opening "Full suite failing on main". It reads `needs.changes.outputs.tier` (output declared at `main.yml:53`) and closes an open issue only when `tier == full`; a lighter green run exits 0 and leaves it open.

**Findings:** none critical or high.
- `main.yml:1097`, low: `failure`, `cancelled` and any other non-`success`/`skipped` result are still reported, so no real failure is hidden. A job skipped because a job it needs failed is ignored, but the failing upstream job is itself listed. Accepted.
- `main.yml:1103`, low: if the `changes` job fails, `tier` is empty, but `changes` then appears in `failed`, so the early exit is not reached. Accepted.

**Remaining risk:** an open issue now closes only after a hand-dispatched `full` run; a `phase` run that passes leaves it open (intended, but someone must dispatch a full run).
