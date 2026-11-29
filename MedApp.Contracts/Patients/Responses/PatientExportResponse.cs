namespace MedApp.Contracts.Patients.Responses;

/// <summary>
/// Everything MedApp holds about a patient, for a subject access request (Article 15) or portability (Article 20):
/// their details, pathways with stages, notes and assignments, the history of changes to their pathways, their
/// appointments and the history of changes to them, who has accessed their record, the notifications about their
/// pathways and appointments, and the files attached to them (their details only: the files themselves aren't in
/// the export yet). Staff appear by username only: no account IDs,
/// network addresses or read times, which are the staff's data, not the patient's. The printable page shows exactly
/// these fields.
/// </summary>
public sealed class PatientExportResponse
{
    public DateTime ExportedAtUtc { get; set; }

    /// <summary>The admin who made the export.</summary>
    public string ExportedBy { get; set; } = string.Empty;

    public ExportedPatientResponse Patient { get; set; } = new();

    /// <summary>The patient's pathways, oldest first.</summary>
    public List<ExportedPathwayResponse> Pathways { get; set; } = [];

    /// <summary>Every change to the patient's pathways, oldest first, including pathways since deleted.</summary>
    public List<ExportedHistoryEntryResponse> PathwayHistory { get; set; } = [];

    /// <summary>
    /// Every version of every note on the patient's pathways (as added, then after each edit), oldest first, including
    /// those of pathways since deleted.
    /// </summary>
    public List<ExportedNoteVersionResponse> NoteHistory { get; set; } = [];

    /// <summary>
    /// Requests from staff to delete notes on the patient's pathways, oldest first, with their reasons and outcomes,
    /// including those about pathways since deleted.
    /// </summary>
    public List<ExportedNoteDeletionRequestResponse> NoteDeletionRequests { get; set; } = [];

    /// <summary>The patient's appointments, in any status, oldest first.</summary>
    public List<ExportedAppointmentResponse> Appointments { get; set; } = [];

    /// <summary>Every change to the patient's appointments, oldest first.</summary>
    public List<ExportedAppointmentHistoryEntryResponse> AppointmentHistory { get; set; } = [];

    /// <summary>
    /// Every text and email to the patient about their appointments, oldest first: where it went, what it said and what
    /// became of it, and those that couldn't go, with why.
    /// </summary>
    public List<ExportedPatientMessageResponse> Messages { get; set; } = [];

    /// <summary>Who viewed, changed or exported the record, oldest first (this export included).</summary>
    public List<ExportedAccessEntryResponse> AccessLog { get; set; } = [];

    /// <summary>Notifications sent to staff about the patient's pathways and appointments.</summary>
    public List<ExportedNotificationResponse> Notifications { get; set; } = [];

    /// <summary>
    /// The files attached to the patient, their pathways and stages, oldest first, deleted ones included: their
    /// details, not their contents.
    /// </summary>
    public List<ExportedAttachmentResponse> Attachments { get; set; } = [];

    /// <summary>The patient's referrals, oldest first, with what the referrer sent and what was decided.</summary>
    public List<ExportedReferralResponse> Referrals { get; set; } = [];

    /// <summary>Every change to the patient's referrals, oldest first (structured values only).</summary>
    public List<ExportedReferralHistoryEntryResponse> ReferralHistory { get; set; } = [];

    /// <summary>
    /// The patient's letters, oldest first: what each said, who wrote and approved it, and whom it went to, when and how.
    /// Their history is in <c>PathwayHistory</c>; their approved PDFs are among <c>Attachments</c>.
    /// </summary>
    public List<ExportedLetterResponse> Letters { get; set; } = [];

    /// <summary>
    /// The patient's specimens, oldest taken first: where each came from, where it went and what happened to it. Their
    /// history is in <c>PathwayHistory</c>; their reports are among <c>Attachments</c>.
    /// </summary>
    public List<ExportedSpecimenResponse> Specimens { get; set; } = [];

    /// <summary>
    /// The patient's pathways put forward for multidisciplinary team meetings (MDTs), oldest listed first: the question
    /// for the team and, once discussed, its outcome as written and who was present.
    /// </summary>
    public List<ExportedMdtItemResponse> MdtItems { get; set; } = [];

    /// <summary>
    /// The patient's results, oldest reported first: what each was, who was responsible, and who saw and signed it off
    /// with what they did. Their history is in <c>PathwayHistory</c>; their reports are among <c>Attachments</c>.
    /// </summary>
    public List<ExportedResultResponse> Results { get; set; } = [];

    /// <summary>
    /// The patient's lab cases (MC15), oldest opened first: the test, every step recorded (with the details typed), the
    /// results entered when the report was authorised, any repeat asked for and any correction. Their history is in
    /// <c>PathwayHistory</c>.
    /// </summary>
    public List<ExportedLabCaseResponse> LabCases { get; set; } = [];

    /// <summary>The hospital requests that brought the patient's samples (MC18), oldest registered first.</summary>
    public List<ExportedHospitalRequestResponse> HospitalRequests { get; set; } = [];

    /// <summary>
    /// The patient's consent records, oldest recorded first: the stage, the form, when and by whom it was signed, and
    /// any withdrawal or correction. Their history is in <c>PathwayHistory</c>; their scans are among <c>Attachments</c>.
    /// </summary>
    public List<ExportedConsentRecordResponse> ConsentRecords { get; set; } = [];

    /// <summary>
    /// The patient's data requests (subject access), oldest received first: who asked, the identity check, the due
    /// date and any extension, the clinician review (what was withheld, and why) and how each ended.
    /// </summary>
    public List<ExportedDataRequestResponse> DataRequests { get; set; } = [];

    /// <summary>The custom orthotics made for the patient, oldest made first: what each is, when it was made and its status.</summary>
    public List<ExportedOrthoticResponse> Orthotics { get; set; } = [];
}

/// <summary>A custom orthotic in a patient's export: everything it holds, with staff by username only.</summary>
public sealed class ExportedOrthoticResponse
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateOnly MadeOn { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? TeamName { get; set; }
    public string? RecordedBy { get; set; }
    public DateTime RecordedAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
}

/// <summary>A data request in a patient's export: everything it holds, with staff by username only.</summary>
public sealed class ExportedDataRequestResponse
{
    public Guid Id { get; set; }
    public DateOnly ReceivedOn { get; set; }
    public bool RequestedByPatient { get; set; }
    public string? RequesterName { get; set; }
    public string? RequesterRelationship { get; set; }
    public DateOnly? IdentityCheckedOn { get; set; }
    public string? IdentityCheckedBy { get; set; }
    public string? IdentityCheckMethod { get; set; }
    public string? IdentityCheckDetail { get; set; }
    public DateOnly DueOn { get; set; }
    public int ExtensionMonths { get; set; }
    public string? ExtensionReason { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? RefusalReason { get; set; }
    public DateOnly? SentOn { get; set; }
    public string? SendMethod { get; set; }
    public DateTime? ClosedAtUtc { get; set; }
    public string? ClosedBy { get; set; }
    public DateTime? ReviewedAtUtc { get; set; }
    public string? ReviewedBy { get; set; }
    public List<ExportedWithheldItemResponse> Withheld { get; set; } = [];
    public DateTime CreatedAtUtc { get; set; }
    public string CreatedBy { get; set; } = string.Empty;
}

/// <summary>An item a data request's review withheld, and why.</summary>
public sealed class ExportedWithheldItemResponse
{
    public string Kind { get; set; } = string.Empty;
    public Guid ItemId { get; set; }
    public string Reason { get; set; } = string.Empty;
}

/// <summary>A result in a patient's export: everything it holds, with staff by username only.</summary>
public sealed class ExportedResultResponse
{
    public Guid Id { get; set; }

    public Guid? PathwayId { get; set; }

    public Guid? SpecimenId { get; set; }

    public string? SpecimenNumber { get; set; }

    public string Source { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    public Guid ReportAttachmentId { get; set; }

    public DateTime ReportedAtUtc { get; set; }

    public string ReportedBy { get; set; } = string.Empty;

    public string ResponsibleClinician { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public DateTime? SeenAtUtc { get; set; }

    public string? SeenBy { get; set; }

    public DateTime? SignedOffAtUtc { get; set; }

    public string? SignedOffBy { get; set; }

    public string? Action { get; set; }

    public string? ActionDetail { get; set; }

    public DateTime? EnteredInErrorAtUtc { get; set; }

    public string? EnteredInErrorBy { get; set; }

    public string? ErrorDetail { get; set; }

    /// <summary>A lab case's results (MC15), as entered when its report was authorised; null for a report that's a file.</summary>
    public string? ReportText { get; set; }
}

/// <summary>A consent record in a patient's export: everything it holds, with staff by username only.</summary>
public sealed class ExportedConsentRecordResponse
{
    public Guid Id { get; set; }
    public Guid PathwayId { get; set; }
    public Guid StageId { get; set; }
    public string FormName { get; set; } = string.Empty;
    public string FormVersion { get; set; } = string.Empty;
    public DateOnly SignedOn { get; set; }
    public string SignedBy { get; set; } = string.Empty;
    public string? RecordedBy { get; set; }
    public DateTime RecordedAtUtc { get; set; }
    public Guid? ScanAttachmentId { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateOnly? WithdrawnOn { get; set; }
    public string? StatusDetail { get; set; }
    public DateTime? StatusChangedAtUtc { get; set; }
    public string? StatusChangedBy { get; set; }
}

/// <summary>A letter in a patient's export: everything it holds, with staff by username only.</summary>
public sealed class ExportedLetterResponse
{
    public Guid Id { get; set; }

    public Guid? PathwayId { get; set; }

    public Guid? ReferralId { get; set; }

    public string Kind { get; set; } = string.Empty;

    public string TemplateName { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public string Letterhead { get; set; } = string.Empty;

    public string Body { get; set; } = string.Empty;

    public string Closing { get; set; } = string.Empty;

    public bool LargePrint { get; set; }

    public string Author { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }

    public DateTime? SubmittedAtUtc { get; set; }

    /// <summary>Whom it awaits approval from, or who approved it.</summary>
    public string? Approver { get; set; }

    public DateTime? ApprovedAtUtc { get; set; }

    public string? ReturnComment { get; set; }

    public DateTime? WithdrawnAtUtc { get; set; }

    public string? WithdrawnBy { get; set; }

    public string? WithdrawnReason { get; set; }

    public Guid? PdfAttachmentId { get; set; }

    public Guid? ReplacesLetterId { get; set; }

    public List<ExportedLetterRecipientResponse> Recipients { get; set; } = [];
}

/// <summary>One recipient of a letter in a patient's export, and how it reached them.</summary>
public sealed class ExportedLetterRecipientResponse
{
    public string Kind { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string? AddressLines { get; set; }

    public string? Postcode { get; set; }

    public string? Email { get; set; }

    public string DispatchStatus { get; set; } = string.Empty;

    public string? Method { get; set; }

    public DateOnly? SentOn { get; set; }

    public string? SentBy { get; set; }
}

/// <summary>A specimen in a patient's export: everything it holds, with staff by username only.</summary>
public sealed class ExportedSpecimenResponse
{
    public Guid Id { get; set; }

    public string Number { get; set; } = string.Empty;

    public Guid PathwayId { get; set; }

    public Guid StageId { get; set; }

    public string SpecimenTypeName { get; set; } = string.Empty;

    /// <summary>The test asked for (MC13), if one was.</summary>
    public string? LabTestName { get; set; }

    /// <summary>The lab case it went into (MC15), if any.</summary>
    public string? LabCaseNumber { get; set; }

    public string? Site { get; set; }

    public string? RequestNotes { get; set; }

    public string RequestedBy { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;

    public DateTime TakenAtUtc { get; set; }

    public string TakenBy { get; set; } = string.Empty;

    public DateTime? SentAtUtc { get; set; }

    public string? CourierReference { get; set; }

    public DateTime? ReceivedAtUtc { get; set; }

    public string? LabReference { get; set; }

    public DateTime? ReportedAtUtc { get; set; }

    public Guid? ReportAttachmentId { get; set; }

    public string? RejectionReason { get; set; }

    public string? ClosedDetail { get; set; }

    public DateTime? ClosedAtUtc { get; set; }

    public string? ClosedBy { get; set; }
}

/// <summary>A pathway put forward for an MDT, as the export gives it. Staff by username.</summary>
public sealed class ExportedMdtItemResponse
{
    public Guid Id { get; set; }
    public Guid PathwayId { get; set; }
    public string PathwayTitle { get; set; } = string.Empty;
    public string Team { get; set; } = string.Empty;

    /// <summary>Listed, Discussed, Deferred or Withdrawn.</summary>
    public string Status { get; set; } = string.Empty;

    public string Question { get; set; } = string.Empty;
    public DateTime? MeetingStartUtc { get; set; }

    /// <summary>When its meeting would have been, if that was cancelled.</summary>
    public DateTime? MeetingCancelledStartUtc { get; set; }

    public string ListedBy { get; set; } = string.Empty;
    public DateTime ListedAtUtc { get; set; }
    public string? Outcome { get; set; }
    public string? OutcomeBy { get; set; }
    public DateTime? OutcomeAtUtc { get; set; }
    public List<string> Present { get; set; } = [];
    public string? WithdrawnBy { get; set; }
    public DateTime? WithdrawnAtUtc { get; set; }

    /// <summary>Who presents it at the MDT (MC21), as their username was then; null when nobody is named.</summary>
    public string? Presenter { get; set; }
}

/// <summary>A patient's record in full, as the export gives it.</summary>
public sealed class ExportedPatientResponse
{
    public Guid Id { get; set; }
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public DateOnly DateOfBirth { get; set; }
    public string Email { get; set; } = string.Empty;

    /// <summary>The NHS number, as its ten digits, or null when it isn't known.</summary>
    public string? NhsNumber { get; set; }

    /// <summary>The postal address's lines (none when it isn't known).</summary>
    public List<string> AddressLines { get; set; } = [];

    public string? Postcode { get; set; }

    /// <summary>A UK mobile in international form (<c>+447…</c>), or null.</summary>
    public string? MobilePhone { get; set; }

    /// <summary>How they want appointment messages: None, Text, Email or TextAndEmail.</summary>
    public string ReminderChannel { get; set; } = "None";

    /// <summary>The GP practice they're registered with, by name, or null.</summary>
    public string? PracticeName { get; set; }

    /// <summary>That practice's ODS code, or null.</summary>
    public string? PracticeOdsCode { get; set; }

    /// <summary>Their GP practice when it isn't in the directory (its name, address and phone, held on them), or null.</summary>
    public UnlistedPracticeResponse? UnlistedPractice { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime LastUpdated { get; set; }
    public DateTime? RestrictedAtUtc { get; set; }
    public string? RestrictionReason { get; set; }
    public DateTime? DisputedAtUtc { get; set; }
    public string? DisputeReason { get; set; }
    public DateTime? AnonymisedAtUtc { get; set; }
    public DateOnly? RetentionKeptUntil { get; set; }
    public string? RetentionKeptReason { get; set; }
}

/// <summary>One of the patient's pathways, as the export gives it.</summary>
public sealed class ExportedPathwayResponse
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string TemplateName { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Priority { get; set; } = string.Empty;

    /// <summary>The day it was due by (UK time).</summary>
    public DateOnly DueDate { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime LastUpdated { get; set; }

    /// <summary>Its notes as they are now, oldest first (<see cref="PatientExportResponse.NoteHistory"/> has every version).</summary>
    public List<ExportedPathwayNoteResponse> Notes { get; set; } = [];

    /// <summary>The usernames of the staff assigned to it.</summary>
    public List<string> AssignedTo { get; set; } = [];

    public List<ExportedStageResponse> Stages { get; set; } = [];
}

/// <summary>One note on a pathway as it is now, as the export gives it: deleted notes too, saying when, by whom and why.</summary>
public sealed class ExportedPathwayNoteResponse
{
    public Guid Id { get; set; }

    /// <summary>Who wrote it, by username ("Deleted user" once gone, "Unknown" when not recorded).</summary>
    public string Author { get; set; } = string.Empty;

    public string Text { get; set; } = string.Empty;
    public DateTime CreatedAtUtc { get; set; }
    public DateTime? LastEditedAtUtc { get; set; }

    /// <summary>Its latest version: 1 if it was never edited.</summary>
    public int Version { get; set; }

    /// <summary>When an admin deleted it (it's hidden from the pathway page, but kept); null if it isn't deleted.</summary>
    public DateTime? DeletedAtUtc { get; set; }

    /// <summary>The admin who deleted it, by username ("Deleted user" once gone); null if it isn't deleted.</summary>
    public string? DeletedBy { get; set; }

    /// <summary>Why it was deleted (WrongPatient, WrittenInError, Duplicate or Other); null if it isn't deleted.</summary>
    public string? DeletionReason { get; set; }

    /// <summary>More about why it was deleted, if the admin gave any.</summary>
    public string? DeletionDetail { get; set; }

    /// <summary>
    /// Deleted as written on the wrong patient: its text is most likely another person's data, so whoever checks the
    /// export before it's released should consider holding it back (the third-party and serious harm tests).
    /// </summary>
    public bool IsAboutAnotherPatient { get; set; }
}

/// <summary>A member of staff's request to delete a note on one of the patient's pathways, as the export gives it.</summary>
public sealed class ExportedNoteDeletionRequestResponse
{
    public Guid Id { get; set; }
    public Guid NoteId { get; set; }
    public Guid PathwayId { get; set; }

    /// <summary>Who asked, by the username recorded at the time.</summary>
    public string RequestedBy { get; set; } = string.Empty;

    public DateTime RequestedAtUtc { get; set; }

    /// <summary>Why they asked: WrongPatient, WrittenInError, Duplicate or Other.</summary>
    public string Reason { get; set; } = string.Empty;

    /// <summary>More about why, if they gave any.</summary>
    public string? Detail { get; set; }

    /// <summary>Pending, Approved (the note was deleted), Declined (it was kept) or Closed (without a decision).</summary>
    public string Status { get; set; } = string.Empty;

    /// <summary>The admin who decided, by the username recorded at the time; null while it's pending.</summary>
    public string? DecidedBy { get; set; }

    public DateTime? DecidedAtUtc { get; set; }
}

/// <summary>One version of one note on a pathway, as the export gives it.</summary>
public sealed class ExportedNoteVersionResponse
{
    public Guid NoteId { get; set; }
    public Guid PathwayId { get; set; }

    /// <summary>1 for the note as added, one more for each edit.</summary>
    public int Version { get; set; }

    public string Text { get; set; } = string.Empty;

    /// <summary>Who wrote this version, by the username recorded at the time ("Unknown" when not recorded).</summary>
    public string Username { get; set; } = string.Empty;

    public DateTime AtUtc { get; set; }
}

/// <summary>One stage of a pathway, as the export gives it.</summary>
public sealed class ExportedStageResponse
{
    public int Order { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
    public DateTime? StartedAtUtc { get; set; }
    public string? StartedBy { get; set; }
    public DateTime? FinishedAtUtc { get; set; }
    public string? FinishedBy { get; set; }

    /// <summary>When it was skipped, by whom, why (NotNeeded, PatientDeclined, Other or BranchNotChosen) and the detail given.</summary>
    public DateTime? SkippedAtUtc { get; set; }
    public string? SkippedBy { get; set; }
    public string? SkipReason { get; set; }
    public string? SkipDetail { get; set; }

    /// <summary>A choice node's recorded outcome, if any (MC10b: a name the template's author wrote; before choice nodes, its branch).</summary>
    public string? Branch { get; set; }

    /// <summary>The results the lab entered on its own stage (MC16), as written, with who and when.</summary>
    public string? ResultText { get; set; }
    public string? ResultEnteredBy { get; set; }
    public DateTime? ResultEnteredAtUtc { get; set; }
}

/// <summary>One change to one of the patient's pathways, as the export gives it.</summary>
public sealed class ExportedHistoryEntryResponse
{
    public DateTime AtUtc { get; set; }
    public string Action { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public Guid PathwayId { get; set; }
    public string PathwayTitle { get; set; } = string.Empty;
    public string? StageName { get; set; }

    /// <summary>What changed, as JSON (the page puts it in words).</summary>
    public string Details { get; set; } = "{}";
}

/// <summary>One access to the patient's record, as the export gives it: who (by username), what and when.</summary>
public sealed class ExportedAccessEntryResponse
{
    public DateTime AtUtc { get; set; }
    public string Action { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public Guid? PathwayId { get; set; }

    /// <summary>More about it, as JSON (the page puts it in words).</summary>
    public string Details { get; set; } = "{}";
}

/// <summary>A file attached to the patient's record, as the export gives it: its details, not its contents.</summary>
public sealed class ExportedAttachmentResponse
{
    public Guid Id { get; set; }

    /// <summary>What it's attached to: Patient, Pathway or Stage.</summary>
    public string AttachedTo { get; set; } = string.Empty;

    public Guid? PathwayId { get; set; }

    /// <summary>The stage's name, for a stage's file whose pathway still exists.</summary>
    public string? StageName { get; set; }

    /// <summary>The referral it's attached to (its letter), if any.</summary>
    public Guid? ReferralId { get; set; }

    public string FileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;

    /// <summary>The type in words, e.g. PDF.</summary>
    public string TypeName { get; set; } = string.Empty;

    public long SizeBytes { get; set; }

    /// <summary>The SHA-256 of its bytes (64 hex digits).</summary>
    public string Sha256 { get; set; } = string.Empty;

    /// <summary>NotScanned, Clean or Infected.</summary>
    public string ScanStatus { get; set; } = string.Empty;

    public string UploadedBy { get; set; } = string.Empty;
    public DateTime UploadedAtUtc { get; set; }
    public DateTime? DeletedAtUtc { get; set; }
    public string? DeletedBy { get; set; }

    /// <summary>Marked as a clinical photo (MC27).</summary>
    public bool IsClinicalPhoto { get; set; }
}

/// <summary>A notification about one of the patient's pathways or appointments, and who it was for.</summary>
public sealed class ExportedNotificationResponse
{
    public DateTime CreatedAtUtc { get; set; }
    public string Kind { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public Guid? PathwayId { get; set; }
    public Guid? AppointmentId { get; set; }
}

/// <summary>One of the patient's appointments, as the export gives it. Staff by username.</summary>
public sealed class ExportedAppointmentResponse
{
    public Guid Id { get; set; }

    /// <summary>The pathway it's for, if any (none once that pathway is deleted).</summary>
    public Guid? PathwayId { get; set; }

    /// <summary>The stage it's for, by name, if any.</summary>
    public string? StageName { get; set; }

    /// <summary>Requested, Booked, Attended, DidNotAttend, Cancelled or EnteredInError.</summary>
    public string Status { get; set; } = string.Empty;

    /// <summary>Who the patient sees, once booked.</summary>
    public string? StaffUsername { get; set; }

    public DateTime? StartUtc { get; set; }
    public DateTime? EndUtc { get; set; }
    public string Notes { get; set; } = string.Empty;
    public string? CancelReason { get; set; }

    /// <summary>Whether the app asked for it (a stage that involves a visit became current), rather than someone.</summary>
    public bool IsAutomatic { get; set; }

    /// <summary>
    /// Recorded after the event (a walk-in, or one booked outside MedApp) rather than booked ahead: then BookedAtUtc
    /// and BookedBy are when and by whom it was recorded.
    /// </summary>
    public bool IsRecordedAfterEvent { get; set; }

    public DateTime CreatedAtUtc { get; set; }
    public string CreatedBy { get; set; } = string.Empty;
    public DateTime? BookedAtUtc { get; set; }
    public string? BookedBy { get; set; }
    public DateTime? OutcomeAtUtc { get; set; }
    public string? OutcomeBy { get; set; }

    /// <summary>After a Did not attend, the follow-up recorded: Rebook, ClinicianToReview or NoFurtherAppointment.</summary>
    public string? DnaFollowUp { get; set; }

    public string? DnaFollowUpDetail { get; set; }
    public DateTime? DnaFollowUpAtUtc { get; set; }
    public string? DnaFollowUpBy { get; set; }
}

/// <summary>A text or email to the patient, as the export gives it. Who asked for it by username.</summary>
public sealed class ExportedPatientMessageResponse
{
    public Guid AppointmentId { get; set; }

    /// <summary>AppointmentReminder, AppointmentMoved, AppointmentCancelled or MissedAppointment.</summary>
    public string Kind { get; set; } = string.Empty;

    /// <summary>Text or Email.</summary>
    public string Channel { get; set; } = string.Empty;

    /// <summary>The mobile or email address it went to; empty when it couldn't go.</summary>
    public string Destination { get; set; } = string.Empty;

    /// <summary>The text as sent; empty when it couldn't go.</summary>
    public string Body { get; set; } = string.Empty;

    public DateTime AppointmentStartUtc { get; set; }

    /// <summary>Pending, Sent, Delivered, Failed, Cancelled or NotSent.</summary>
    public string Status { get; set; } = string.Empty;

    public string? StatusReason { get; set; }

    /// <summary>Who asked for it, or null for a reminder the app sent.</summary>
    public string? RequestedBy { get; set; }

    public DateTime CreatedAtUtc { get; set; }
    public DateTime? SentAtUtc { get; set; }
    public DateTime? StatusAtUtc { get; set; }
}

/// <summary>One change to one of the patient's appointments, as the export gives it.</summary>
public sealed class ExportedAppointmentHistoryEntryResponse
{
    public DateTime AtUtc { get; set; }
    public string Action { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public Guid AppointmentId { get; set; }
    public Guid? PathwayId { get; set; }

    /// <summary>The pathway's title at the time, or empty for an appointment not for a pathway.</summary>
    public string PathwayTitle { get; set; } = string.Empty;

    public string? StageName { get; set; }

    /// <summary>The member of staff after the change, by the username recorded at the time.</summary>
    public string? StaffUsername { get; set; }

    public DateTime? StartUtc { get; set; }
    public DateTime? EndUtc { get; set; }

    /// <summary>What changed, as JSON (the page puts it in words).</summary>
    public string Details { get; set; } = "{}";
}

/// <summary>A referral in a patient's export: everything it holds, with staff by username only.</summary>
public sealed class ExportedReferralResponse
{
    public Guid Id { get; set; }
    public string TeamName { get; set; } = string.Empty;
    public DateOnly ReceivedOn { get; set; }
    public string ReferrerPractice { get; set; } = string.Empty;
    public string? ReferrerClinician { get; set; }
    public string? ReferrerOdsCode { get; set; }
    public string RequestedPriority { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime RegisteredAtUtc { get; set; }
    public string RegisteredBy { get; set; } = string.Empty;
    public DateTime? DecidedAtUtc { get; set; }
    public string? DecidedBy { get; set; }
    public string? RejectionReason { get; set; }
    public string? DecisionDetail { get; set; }
    public string? RedirectedTo { get; set; }

    /// <summary>Why it was redirected here from another team (the latest such redirection).</summary>
    public string? RedirectDetail { get; set; }

    /// <summary>The pathway it was accepted into, if any.</summary>
    public Guid? PathwayId { get; set; }

    /// <summary>Its waiting-time clock: the target in days, the day the wait counts from, the target date, the days paused, and when and why it stopped.</summary>
    public int TargetDays { get; set; }
    public DateOnly WaitStartOn { get; set; }
    public DateOnly TargetOn { get; set; }
    public int PausedDays { get; set; }
    public DateOnly? StoppedOn { get; set; }
    public string? StopReason { get; set; }

    /// <summary>The clock's pauses, with who started and ended each (by username only).</summary>
    public List<ExportedClockPauseResponse> Pauses { get; set; } = [];
}

/// <summary>A pause of a referral's waiting-time clock, in the export.</summary>
public sealed class ExportedClockPauseResponse
{
    public DateOnly PausedOn { get; set; }
    public string PausedBy { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public string? Detail { get; set; }
    public DateOnly ReviewOn { get; set; }
    public DateOnly? ResumedOn { get; set; }
    public string? ResumedBy { get; set; }
}

/// <summary>One change to a referral in a patient's export, by the username recorded at the time.</summary>
public sealed class ExportedReferralHistoryEntryResponse
{
    public DateTime AtUtc { get; set; }
    public string Action { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public Guid ReferralId { get; set; }
    public Guid? PathwayId { get; set; }

    /// <summary>What changed, as stored (JSON, structured values only), without staff account IDs.</summary>
    public string Details { get; set; } = "{}";
}

/// <summary>One of the patient's lab cases (MC15), as the export gives it, with its free text.</summary>
public sealed class ExportedLabCaseResponse
{
    public Guid Id { get; set; }
    public string Number { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public string? LabTestName { get; set; }
    public Guid? PathwayId { get; set; }
    public DateTime OpenedAtUtc { get; set; }
    public string? OpenedBy { get; set; }
    public DateTime? ReceivedAtUtc { get; set; }
    public List<ExportedLabCaseStepResponse> Steps { get; set; } = [];
    public string? ReportText { get; set; }
    public DateTime? ReportedAtUtc { get; set; }
    public string? ReportedBy { get; set; }
    public string? RepeatDetail { get; set; }
    public DateTime? RepeatRequestedAtUtc { get; set; }
    public string? ErrorDetail { get; set; }
    public DateTime? EnteredInErrorAtUtc { get; set; }
    public string? EnteredInErrorBy { get; set; }

    /// <summary>A hospital case's hospital, and its report as it went back (MC20).</summary>
    public string? HospitalName { get; set; }
    public DateTime? ReportSentAtUtc { get; set; }
    public string? ReportAddressedTo { get; set; }
    public string? ReportDeliveryMethod { get; set; }

    /// <summary>The hospital's surgery details, as written (MC20).</summary>
    public List<ExportedSurgeryDetailsResponse> SurgeryDetails { get; set; } = [];
    public DateTime? ClosedAtUtc { get; set; }
}

/// <summary>A hospital's surgery details on a lab case, as the export gives them (MC20).</summary>
public sealed class ExportedSurgeryDetailsResponse
{
    public DateOnly? SurgeryOn { get; set; }
    public string? Procedure { get; set; }
    public string? Outcome { get; set; }
    public bool NoSurgeryExpected { get; set; }
    public string? Detail { get; set; }
    public DateTime AddedAtUtc { get; set; }
    public string? AddedBy { get; set; }
}

/// <summary>A hospital request for the patient (MC18), as the export gives it.</summary>
public sealed class ExportedHospitalRequestResponse
{
    public Guid Id { get; set; }
    public string? HospitalName { get; set; }
    public string HospitalPatientNumber { get; set; } = string.Empty;
    public string? NhsNumber { get; set; }
    public string SurgeonName { get; set; } = string.Empty;
    public string Priority { get; set; } = string.Empty;
    public bool IsCancerPathway { get; set; }
    public DateTime AuthoredOnUtc { get; set; }
    public DateOnly? ReportNeededBy { get; set; }
    public DateTime? CollectedAtUtc { get; set; }
    public string? SpecimenTypeName { get; set; }
    public string? LabTestName { get; set; }
    public string LabCaseNumber { get; set; } = string.Empty;
    public DateTime RegisteredAtUtc { get; set; }
}

/// <summary>One recorded step of a lab case, as the export gives it.</summary>
public sealed class ExportedLabCaseStepResponse
{
    public string Name { get; set; } = string.Empty;
    public string? Outcome { get; set; }
    public string? Detail { get; set; }
    public DateTime AtUtc { get; set; }
    public string? By { get; set; }
    public DateTime? EnteredInErrorAtUtc { get; set; }
    public string? ErrorDetail { get; set; }
}
