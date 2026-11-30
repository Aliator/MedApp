# Review: PR #302, ArrangeMeetings for clinical and lab roles (light demo)

- PR: https://github.com/Aliator/MedApp/pull/302
- Branch: `claude/eloquent-feynman-wysbc1`
- Commit reviewed: merge commit `fcba0f4629c9bf9952b709f0a1792598fd89fb64`
- Date: 2026-11-29 (a quick review after the merge; the PR merged without one)
- Diff: `git diff fcba0f46^1 fcba0f46`, read only; nothing run

## What the PR does

Gives `ArrangeMeetings` to the light demo's Clinician and Lab roles (`MedApp.Web/src/demo/accounts.ts:27,49`) and bumps `SEED_VERSION` to 30 (`MedApp.Web/src/demo/seed.ts:52`). The PR has no description. Behaviour changed without changing tests.

## Findings

- Medium, since fixed by #306 (`805c701d`): the light demo's roles no longer matched the API's `StandardRoles` (the API's Clinician and Lab could not arrange meetings).
- Medium, since fixed by #306 (`5d3fab38`): the change broke a light demo meeting test, merged without the web tests running.

Checked clean: permissions are stored by name (no enum renumbered); demo code only, no production build effect.

## Remaining risk

None after #306.
