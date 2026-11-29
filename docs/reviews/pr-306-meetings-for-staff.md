# Review: PR #306, meetings for clinical and lab staff

**PR:** [#306](https://github.com/Aliator/MedApp/pull/306), branch `feature/meetings-for-staff`, reviewed at `5ccbb6b22db07a75fbbe5b06a5eabe9271eac85a`, 29 November 2026. Quick pre-merge review of the diff only (nothing run).

**What it does:** gives `ArrangeMeetings` to the starting Clinician, Senior clinician, Lab and Pathologist roles (`StandardRoles` and the data-only migration `GaveClinicalAndLabRolesArrangeMeetings`); restricts changing and cancelling a meeting to its organiser (`CalendarGuards.EnsureOrganiserOf`, a 403, checked after `MeetingWalls.EnsureVisibleAsync` so another team's meeting is still a 404); `CanEdit` now also needs the viewer to be the organiser; `GET api/calendar/staff` orders the caller's own teams' members first (same set of people as before, only reordered).

**Findings:** none critical or high.
- Low, `MedApp.Infrastructure/Migrations/20261129150420_GaveClinicalAndLabRolesArrangeMeetings.cs:42`: `Down` also removes `ArrangeMeetings` from those four roles where an admin had granted it before this migration. Documented in the migration; fails closed. Accepted.
- Low, `MedApp.Application/Calendar/Meetings/Commands/UpdateMeeting/UpdateMeetingHandler.cs:45`, `CancelMeeting/CancelMeetingHandler.cs:28`: admins can no longer change or cancel a meeting they didn't organise (including MDTs), so a meeting whose organiser has left can't be changed by anyone. Intentional (matches the light demo); noted.

**Checked:** no schema change, snapshot untouched; no stored enum renumbered (`Permission` stored by name, existing name reused); the 403 comes only after the team-wall 404; the staff-list reorder exposes no one not already listed.

**Remaining risk:** more people can now place busy time on colleagues' calendars (clash checks still apply). Orphaned meetings after an organiser leaves need an admin path later.
