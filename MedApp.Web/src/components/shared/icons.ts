/**
 * The app's icons: every Blazor `IconType`, mapped to its Remix Icon (outline style) as plan Q8 decided,
 * plus a few the React app adds. Use these rather than importing from @remixicon/react directly.
 */
import type {IconType} from '@astryxdesign/core/Icon';
import {
  RiAccessibilityLine,
  RiDiscussLine,
  RiArrowGoBackLine,
  RiChatFollowUpLine,
  RiCheckDoubleLine,
  RiFileChartLine,
  RiUserSharedLine,
  RiMessage2Line,
  RiInboxLine,
  RiIdCardLine,
  RiFirstAidKitLine,
  RiAddLine,
  RiAlarmWarningLine,
  RiArchiveLine,
  RiAlertLine,
  RiArrowDownLine,
  RiArrowDownSLine,
  RiArrowLeftDoubleLine,
  RiArrowLeftLine,
  RiArrowLeftRightLine,
  RiArrowLeftSLine,
  RiArrowRightDoubleLine,
  RiArrowRightSLine,
  RiArrowUpLine,
  RiArrowUpSLine,
  RiAttachment2,
  RiBarChartBoxLine,
  RiBuilding2Line,
  RiCalendar2Line,
  RiCalendarCheckLine,
  RiCalendarCloseLine,
  RiCalendarLine,
  RiCalendarScheduleLine,
  RiCalendarTodoLine,
  RiCheckboxBlankCircleLine,
  RiCheckboxCircleLine,
  RiCheckLine,
  RiCloseCircleLine,
  RiCloseLine,
  RiCompassDiscoverLine,
  RiCornerDownRightLine,
  RiDownload2Line,
  RiFileCopyLine,
  RiFileHistoryLine,
  RiDeleteBinLine,
  RiDoorClosedLine,
  RiDraftLine,
  RiDoorOpenLine,
  RiEqualizerLine,
  RiEraserLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiFileImageLine,
  RiFileLine,
  RiFileList3Line,
  RiFilePdf2Line,
  RiFileTextLine,
  RiFileWord2Line,
  RiFileSearchLine,
  RiHistoryLine,
  RiHospitalLine,
  RiHourglassLine,
  RiHomeLine,
  RiInboxUnarchiveLine,
  RiForbidLine,
  RiInformationLine,
  RiKeyboardLine,
  RiKeyLine,
  RiLayoutColumnLine,
  RiLayoutLeftLine,
  RiLayoutRightLine,
  RiListCheck3,
  RiLockLine,
  RiLockUnlockLine,
  RiLoginBoxLine,
  RiLogoutBoxRLine,
  RiMailLine,
  RiMenuLine,
  RiNotification3Line,
  RiPaintBrushLine,
  RiPaletteLine,
  RiPauseCircleLine,
  RiPlayCircleLine,
  RiPlayLine,
  RiSkipForwardLine,
  RiGitBranchLine,
  RiPriceTag3Line,
  RiQuestionLine,
  RiRadarLine,
  RiPencilLine,
  RiRefreshLine,
  RiSaveLine,
  RiSettings3Line,
  RiSearchLine,
  RiShieldCheckLine,
  RiShieldKeyholeLine,
  RiShieldLine,
  RiShieldUserLine,
  RiSortAsc,
  RiSortDesc,
  RiStarLine,
  RiStickyNoteFill,
  RiStickyNoteLine,
  RiSubtractLine,
  RiTableLine,
  RiTaskLine,
  RiTeamLine,
  RiStopCircleLine,
  RiTimeLine,
  RiTimerLine,
  RiToolsLine,
  RiUserAddLine,
  RiUserFollowLine,
  RiUserReceivedLine,
  RiUserSearchLine,
  RiUserHeartLine,
  RiPushpinLine,
  RiStethoscopeLine,
  RiRepeatLine,
  RiCalendarEventLine,
  RiUnpinLine,
  RiUpload2Line,
  RiUserLine,
  RiUserMinusLine,
  RiUserUnfollowLine,
  RiGroupLine,
  RiLightbulbLine,
  RiFlaskLine,
  RiDossierLine,
  RiMailSendLine,
  RiMicroscopeLine,
  RiPrinterLine,
  RiQrScanLine,
  RiSendPlaneLine,
  RiTestTubeLine,
  RiQuillPenLine,
  RiTruckLine,
  RiFileUserLine,
  RiUserSettingsLine,
  RiFlowChart,
  RiLock2Line,
  RiDashboard3Line,
  RiExchangeLine,
} from '@remixicon/react';

/**
 * Remix declares its icons with `children?: never`, so TypeScript won't accept them as Astryx's `IconType`
 * (an SVG component), although at runtime they are exactly that: function components that render an <svg>.
 */
const remix = (icon: typeof RiAddLine): IconType => icon as unknown as IconType;

export const AppIcon = {
  // Blazor IconType → Remix (plan Q8)
  Back: remix(RiArrowLeftLine),
  Accessibility: remix(RiAccessibilityLine),
  Keyboard: remix(RiKeyboardLine),
  Notifications: remix(RiNotification3Line),
  Question: remix(RiQuestionLine),
  // Statuses, priorities and Overdue, when "Icons on statuses" is on (Account Settings, Accessibility).
  PriorityLow: remix(RiArrowDownLine),
  PriorityMedium: remix(RiSubtractLine),
  PriorityHigh: remix(RiArrowUpLine),
  PriorityUrgent: remix(RiAlarmWarningLine),
  StatusUnassigned: remix(RiCheckboxBlankCircleLine),
  StatusAssigned: remix(RiUserReceivedLine),
  StatusInProgress: remix(RiPlayCircleLine),
  StatusBlocked: remix(RiForbidLine),
  StatusCancelled: remix(RiCloseCircleLine),
  Overdue: remix(RiAlarmWarningLine),
  Email: remix(RiMailLine),
  Save: remix(RiSaveLine),
  Cancel: remix(RiCloseLine),
  Delete: remix(RiDeleteBinLine),
  Check: remix(RiCheckLine),
  Alert: remix(RiAlertLine),
  Success: remix(RiCheckboxCircleLine),
  Warning: remix(RiErrorWarningLine),
  Error: remix(RiCloseCircleLine),
  Info: remix(RiInformationLine),
  UserPlus: remix(RiUserAddLine),
  UserMinus: remix(RiUserMinusLine),
  Home: remix(RiHomeLine),
  Patients: remix(RiUserHeartLine),
  Users: remix(RiTeamLine),
  Login: remix(RiLoginBoxLine),
  Logout: remix(RiLogoutBoxRLine),
  SortAsc: remix(RiSortAsc),
  Shield: remix(RiShieldLine),
  View: remix(RiEyeLine),
  Edit: remix(RiPencilLine),
  Add: remix(RiAddLine),
  Password: remix(RiKeyLine),
  Assign: remix(RiUserFollowLine),
  Revoke: remix(RiUserUnfollowLine),
  Refresh: remix(RiRefreshLine),
  Search: remix(RiSearchLine),
  Menu: remix(RiMenuLine),
  ChevronDown: remix(RiArrowDownSLine),
  ChevronUp: remix(RiArrowUpSLine),
  ChevronLeft: remix(RiArrowLeftSLine),
  ChevronRight: remix(RiArrowRightSLine),
  ChevronDoubleLeft: remix(RiArrowLeftDoubleLine),
  ChevronDoubleRight: remix(RiArrowRightDoubleLine),
  Lock: remix(RiLockLine),
  SortDesc: remix(RiSortDesc),
  // Added in the React app
  Account: remix(RiUserLine),
  Pathways: remix(RiStethoscopeLine),
  Tasks: remix(RiTaskLine),
  /** Favourites: a list's saved quick look-ups. */
  Favourite: remix(RiStarLine),
  /** A sub-item in the side nav, e.g. the open patient under Patients. */
  SubItem: remix(RiCornerDownRightLine),
  // The side nav's admin categories, which open with a click to show their pages
  AdminPeople: remix(RiUserSettingsLine),
  AdminPathwaySetup: remix(RiFlowChart),
  AdminClinics: remix(RiCalendar2Line),
  AdminOversight: remix(RiDashboard3Line),
  AdminPrivacy: remix(RiLock2Line),
  /** Copying a value, e.g. a generated password. */
  Copy: remix(RiFileCopyLine),
  Pin: remix(RiPushpinLine),
  Unpin: remix(RiUnpinLine),
  NotPorted: remix(RiToolsLine),
  NotFound: remix(RiCompassDiscoverLine),
  // Pathway setup and the audit log (admin)
  StageDefinitions: remix(RiListCheck3),
  Templates: remix(RiFileList3Line),
  AuditLog: remix(RiHistoryLine),
  Archive: remix(RiArchiveLine),
  Restore: remix(RiInboxUnarchiveLine),
  // Privacy (admin): the activity log, and records past their retention period
  ActivityLog: remix(RiFileSearchLine),
  Retention: remix(RiHourglassLine),
  // Account Settings: changing the app's colours
  Colours: remix(RiPaletteLine),
  // Half views: two pages side by side
  HalfView: remix(RiLayoutColumnLine),
  OpenLeft: remix(RiLayoutLeftLine),
  OpenRight: remix(RiLayoutRightLine),
  // Insights (admin): charts of the work, with a table of each
  Insights: remix(RiBarChartBoxLine),
  Chart: remix(RiBarChartBoxLine),
  Table: remix(RiTableLine),
  Increase: remix(RiArrowUpLine),
  Decrease: remix(RiArrowDownLine),
  NoChange: remix(RiSubtractLine),
  // A patient's timeline: what each entry is about
  Notes: remix(RiStickyNoteLine),
  /** The side nav's Notepad item while the notepad is open. */
  NotesOpen: remix(RiStickyNoteFill),
  Unlock: remix(RiLockUnlockLine),
  StatusChange: remix(RiArrowLeftRightLine),
  Calendar: remix(RiCalendarLine),
  // Staff calendars and appointments
  /** The Requires Appointment list (Requested appointments), and the To be booked status. */
  RequiresAppointment: remix(RiCalendarTodoLine),
  AppointmentBooked: remix(RiCalendarCheckLine),
  AppointmentDidNotAttend: remix(RiCalendarCloseLine),
  /** Booking an appointment. */
  Book: remix(RiCalendarScheduleLine),
  /** Blocked time on a calendar. */
  BlockTime: remix(RiHourglassLine),
  /** Calendar setup: each person's day and week templates, and activity types (admin). */
  CalendarTemplates: remix(RiCalendar2Line),
  /** Apply Template on the Calendar page: one of a person's day templates put on some days, like a format painter. */
  ApplyTemplate: remix(RiPaintBrushLine),
  /** A meeting on a calendar (beside its colour, so it never relies on colour alone), and New Meeting. */
  Meeting: remix(RiGroupLine),
  /** A meeting reply: accepted (Accept, and the token), declined (Decline, and the token), or not yet answered. */
  MeetingAccepted: remix(RiCheckboxCircleLine),
  MeetingDeclined: remix(RiCloseCircleLine),
  MeetingNoReply: remix(RiQuestionLine),
  /** The Calendar page's View options, in a narrow card: whose calendar, the row length, the default week, templates. */
  ViewOptions: remix(RiEqualizerLine),
  /** The Calendar page's team view (admins): a column per member of staff. */
  TeamView: remix(RiLayoutColumnLine),
  /** Suggested meeting times. */
  Suggestion: remix(RiLightbulbLine),
  ActivityTypes: remix(RiPriceTag3Line),
  /** Teams (admin): what pathway templates belong to, and what staff work in (Dermatology, Urology, ...). */
  Teams: remix(RiHospitalLine),
  /** Letter templates (admin): the letterhead, body and closing letters start from. */
  LetterTemplates: remix(RiDraftLine),
  /** Roles and Permissions (admin): what each role lets the people who hold it do. */
  Roles: remix(RiShieldUserLine),
  /** Closed days (admin): bank holidays and other days the clinic is closed. */
  ClosedDays: remix(RiDoorClosedLine),
  /** Sites (admin): the places the centre works from. */
  Sites: remix(RiBuilding2Line),
  /** Hospitals (MC18): the hospitals that send the lab samples, and their requests. */
  Hospitals: remix(RiBuilding2Line),
  /** A site's rooms. */
  Rooms: remix(RiDoorOpenLine),
  /** Clinic sessions: a clinician's time in a room for a team, cut into slots. */
  Clinics: remix(RiCalendarEventLine),
  /** Clinic patterns: clinics that repeat, which make sessions when asked. */
  ClinicPatterns: remix(RiRepeatLine),
  /** Recording an appointment that has already happened (a walk-in, or one booked outside MedApp). */
  RecordPast: remix(RiFileHistoryLine),
  /** An appointment recorded after the event, withdrawn as entered in error (it didn't happen, or is on the wrong patient). */
  EnteredInError: remix(RiEraserLine),
  // Attached files: adding and downloading them, and each type's icon where there's no thumbnail
  Attachment: remix(RiAttachment2),
  Upload: remix(RiUpload2Line),
  Download: remix(RiDownload2Line),
  FilePdf: remix(RiFilePdf2Line),
  FileImage: remix(RiFileImageLine),
  FileWord: remix(RiFileWord2Line),
  FileText: remix(RiFileTextLine),
  File: remix(RiFileLine),
  // Two-factor authentication, recovery codes and the admin's sign-in settings
  TwoFactor: remix(RiShieldKeyholeLine),
  TwoFactorOn: remix(RiShieldCheckLine),
  Settings: remix(RiSettings3Line),
  // Looking a patient up by NHS number in the national demographics service
  LookUp: remix(RiUserSearchLine),
  // Monitoring (admin): rules for being told what staff do
  Monitoring: remix(RiRadarLine),
  /** GP practices: the directory of practices patients are registered with and referrals come from. */
  Practices: remix(RiFirstAidKitLine),
  /** A member of staff's full name and job title, as they go on letters. */
  StaffDetails: remix(RiIdCardLine),
  /** Referrals: requests to see a patient in a team, waiting for triage (the inbox). */
  Referrals: remix(RiInboxLine),
  /** Withdrawing a referral (the referrer or the patient withdrew it). */
  Withdraw: remix(RiArrowGoBackLine),
  // Scheduled jobs (admin): work the API runs by itself on a schedule, and running one now
  ScheduledJobs: remix(RiTimerLine),
  RunNow: remix(RiPlayLine),
  // Letters: written from templates, approved, then sent to each recipient
  /** Letters about patients, and the side nav's Letters item. */
  Letters: remix(RiMailSendLine),
  /** Sending a letter to a recipient, or recording that it was sent. */
  Send: remix(RiSendPlaneLine),
  // Pathways that branch: skipping an optional stage, and a branch point (where the clinician chooses a branch)
  Skip: remix(RiSkipForwardLine),
  Branch: remix(RiGitBranchLine),
  // The waiting-time clock of a referral: how long it has waited, pausing and resuming it, and when it stopped
  Wait: remix(RiTimeLine),
  PauseClock: remix(RiPauseCircleLine),
  ResumeClock: remix(RiPlayCircleLine),
  ClockStopped: remix(RiStopCircleLine),
  /** A text or email to a patient about an appointment (a reminder, a move, a cancellation, a missed appointment). */
  PatientMessage: remix(RiMessage2Line),
  /** Recording what happens after a patient did not attend (rebook, clinician to review, no further appointment). */
  DnaFollowUp: remix(RiChatFollowUpLine),
  // Specimens: taken at a stage, sent to the lab and back with its report
  Specimens: remix(RiTestTubeLine),
  /** The lab's home (the side nav's Lab), and the specimen types and lab tests (setup). */
  Lab: remix(RiFlaskLine),
  /** The lab's cases (MC15): a request's samples, steps and report, worked as one. */
  LabCases: remix(RiDossierLine),
  SpecimenSent: remix(RiTruckLine),
  SpecimenReceived: remix(RiMicroscopeLine),
  /** Finding a specimen by its number, typed or scanned from its label. */
  Scan: remix(RiQrScanLine),
  /** The MDT list: pathways put forward for a team's multidisciplinary team meeting, and the team's outcomes. */
  Mdt: remix(RiDiscussLine),
  /** Printing a page (the MDT list). */
  Print: remix(RiPrinterLine),
  // Results: reports awaiting a clinician's sign-off
  /** The Results list and a result's page. */
  Results: remix(RiFileChartLine),
  /** Signing a result off. */
  SignOff: remix(RiCheckDoubleLine),
  /** Giving a result to another responsible clinician. */
  Reassign: remix(RiUserSharedLine),
  /** Consent to a stage: recorded, its form and the consent forms list (setup). */
  Consent: remix(RiQuillPenLine),
  // Patients' data requests (subject access): the list, a request's page and its notification
  DataRequests: remix(RiFileUserLine),
  /** Recording that a data request's requester's identity was checked. */
  IdentityCheck: remix(RiIdCardLine),
  /** Going from one demo on GitHub Pages to the other (the light and full demos' login pages). */
  SwitchDemo: remix(RiExchangeLine),
} as const satisfies Record<string, IconType>;
