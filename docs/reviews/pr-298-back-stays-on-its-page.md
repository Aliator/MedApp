# Review: PR #298, Back stays on its page

- PR: https://github.com/Aliator/MedApp/pull/298
- Branch: `claude/eloquent-feynman-wysbc1`
- Commit reviewed: merge commit `286fd61df4268d2bbeca9a44205dd756f682bc13`
- Date: 2026-11-29 (a quick review after the merge; the PR merged without one)
- Diff: `git diff 286fd61d^1 286fd61d`, read only; nothing run

## What the PR does

Wraps the `PageHeader` Back link in `<span data-page-back>` (`MedApp.Web/src/components/pages/PageHeader.tsx:82`) and, in `HalfViewClicks.tsx:88-95`, lets a plain click on it through and turns a Shift, Ctrl or Meta click into a plain synthetic click, so Back always acts on its own page. Behaviour changed without changing tests.

## Findings

None. UI navigation only.

## Remaining risk

The extra `<span>` could shift the header's layout slightly; not harmful.
