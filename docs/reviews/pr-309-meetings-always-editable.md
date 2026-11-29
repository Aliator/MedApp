# Review: PR #309, meetings always editable, and recording a sample kept to the pathway's own team

**PR:** [#309](https://github.com/Aliator/MedApp/pull/309), branch `feature/meetings-always-editable`, reviewed at `6348f80eebe4831c7ce5f5a706373d4c296b643d`, 29 November 2026. Quick pre-merge review of the diff only (nothing run).

**What it does:**
- Drops the past-day guards from `UpdateMeetingHandler` (current and new day) and `CancelMeetingHandler`; `MeetingMapper.CanEdit` is now `CanArrangeMeetings && organiser`. Organiser-only 403, the team wall's 404, the stale-copy 409, clash and working-hours checks are unchanged. `CreateMeetingHandler` keeps `EnsureNotPast`. Light demo and `MeetingDialog` follow.
- `RecordSpecimenHandler` switches `EnsurePathwayVisibleAsync` to `EnsureCanChangePathwayAsync`: still 404 behind the wall, now 409 (`TeamWalls.NotYourTeams`) for a visible pathway of another team. The light demo's POST and `canRecordSpecimen` match.

**Findings:** none critical or high.
- `MedApp.Application/Calendar/Meetings/Commands/UpdateMeeting/UpdateMeetingHandler.cs:52`, low: a meeting can now be moved onto a past day, which resets replies and notifies attendees for a time that's gone, and `CanReply` is false there, so they can't answer. A product edge, not a hole. Open; acceptable as the owner's decision.

No migration, no enum change, no new endpoint or permission; demo code stays under `src/demo`. The specimen change only narrows who can write.

**Remaining risk:** past MDTs with recorded outcomes stay protected by `MdtMeetings.EnsureCanCancelAsync` on cancel; editing a past MDT's time relies on the existing MDT rules, not reviewed beyond the diff.
