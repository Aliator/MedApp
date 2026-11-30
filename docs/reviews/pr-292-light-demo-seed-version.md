# Review: PR #292, light demo seed version

- PR: https://github.com/Aliator/MedApp/pull/292
- Branch: `claude/eloquent-feynman-wysbc1`
- Commit reviewed: merge commit `409519dd022e63603d97ddacecfb736821f380cb`
- Date: 2026-11-29 (a quick review after the merge; the PR merged without one)
- Diff: `git diff 409519dd^1 409519dd`, read only; nothing run

## What the PR does

Bumps `SEED_VERSION` from 28 to 29 in `MedApp.Web/src/demo/seed.ts:52`, so visitors' stored light demo copies are seeded again. Behaviour changed (older copies reseed) without changing tests.

## Findings

None. Demo-only file under `src/demo`; synthetic data only.

## Remaining risk

None beyond visitors losing their own demo changes on next load, which is the intent.
