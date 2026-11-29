# Review: PR #310, weekends in the calendar UI and demo parity

**PR:** [#310](https://github.com/Aliator/MedApp/pull/310), branch `feature/weekends-and-parity`, reviewed at `c2c9e16b18def87439b8c29caa6c8115abe3c2b3` (`git diff main...HEAD`), 29 November 2026. Quick pre-merge review of the diff only; nothing run.

**What it does:** the shared calendar UI stops assuming Monday to Friday. `BookAppointmentDialog` asks for the whole week (`addDays(week, 6)`) and still shows only `isWorkingDay` days (or closed days the person works); `CalendarPage`'s day view steps one calendar day; `MeetingDialog`'s day picker offers the days everyone going works, from `GET api/calendar/availability` over the next 31 days (`isMeetingDay`, `WORKING_DAYS_AHEAD`), falling back to weekdays until it answers, and blocks saving a day the availability leaves out (`isNotEveryonesDay`). The light demo and the DevMcp demo data are reshaped (`demo/roles.ts`, `demo/openDays.ts`, seed and slices), with tests.

**Findings:** none critical or high.
- `MedApp.Web/src/utils/meetingTimes.ts:160` (low, open): past the 31 days the picker infers working days from the days of the week seen in that window, so a pattern change later on can offer a day the API then refuses; the save gets the server's 400, and within range `isNotEveryonesDay` blocks it. No data risk.
- `MedApp.Web/src/components/calendar/MeetingDialog.tsx:433` (low, open): `isNotEveryonesDay` reads the availability's `days`; if the API omits a worked day with no free time, that day reads as "not a working day". It's unbookable either way, so only the message is wrong.

No migration, enum, endpoint, auth or deploy change. Demo code (`src/demo/*`) isn't imported from production code; no NHS numbers or real-looking patient data added.

**Remaining risk:** the day view stepping onto non-working days now shows empty days, by design; the UI's day rules still depend on the API's working-hours answers being right.
