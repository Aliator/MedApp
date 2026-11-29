using MedApp.Domain.Contacts;
using MedApp.Domain.Practices;
using System.Text.Json;
using System.Text.Json.Nodes;
using MedApp.Application.Attachments.Common;
using MedApp.Application.Pathways.Common;
using MedApp.Contracts.Patients.Responses;
using MedApp.Domain.Appointments;
using MedApp.Domain.Notifications;
using MedApp.Domain.Patients;
using MedApp.Domain.Pathways.PatientPathways;

namespace MedApp.Application.Patients.Common;

/// <summary>
/// A patient's whole record (<see cref="PatientRecord"/>) as a subject access export. Staff appear by username only:
/// their account IDs, network addresses and when they read a notification are the staff's data, so they're left out.
/// So are admins' monitoring notifications (<see cref="Notification.IsMonitoring"/>): which admin watches which member
/// of staff is about the staff, and what they did is in the pathways' history already.
/// History entries' details are stored with some staff account IDs (an assignment's <c>userId</c>, a rescheduled
/// appointment's <c>previousStaffUserId</c>) beside their usernames, so the export removes them
/// (<see cref="WithoutStaffIds"/>) and keeps the usernames.
/// </summary>
public static class PatientExportMapper
{
    /// <summary>The record's notifications that belong in the patient's export.</summary>
    public static IEnumerable<Notification> ExportedNotifications(PatientRecord record) =>
        record.Notifications.Where(n => !Notification.IsMonitoring(n.Kind));

    /// <summary>
    /// Every user the export names: on pathways (assignees, assigners, stage workers, note authors), on appointments (who they're
    /// with, who asked for, booked and recorded them) and as notification recipients.
    /// </summary>
    public static IEnumerable<Guid> UserIds(PatientRecord record) =>
        record.Pathways.SelectMany(PathwayMapper.UserIds)
            .Concat(record.Appointments.SelectMany(AppointmentUserIds))
            .Concat(ExportedNotifications(record).Select(n => n.UserId))
            .Concat(record.Letters.SelectMany(Letters.Common.LetterMapper.PeopleIn))
            .Concat(record.PatientMessages.Select(m => m.RequestedByUserId).OfType<Guid>())
            .Concat(record.Specimens.SelectMany(Specimens.Common.SpecimenMapper.PeopleIn))
            .Concat(record.Results.SelectMany(Results.Common.ResultMapper.PeopleIn))
            .Concat(record.LabCases.SelectMany(Lab.Common.LabCaseMapper.PeopleIn))
            .Concat(record.HospitalRequests.Select(r => r.RegisteredByUserId))
            .Concat(record.ConsentRecords.SelectMany(Consent.Common.ConsentMapper.PeopleIn))
            .Concat(record.Orthotics.Select(o => o.CreatedByUserId))
            .Distinct();

    private static IEnumerable<Guid> AppointmentUserIds(Appointment appointment) =>
        new[]
            {
                appointment.StaffUserId, appointment.CreatedByUserId, appointment.BookedByUserId, appointment.OutcomeByUserId,
                appointment.DnaFollowUpByUserId
            }
            .OfType<Guid>();

    public static PatientExportResponse ToResponse(
        PatientRecord record,
        IReadOnlyDictionary<Guid, string> usernames,
        DateTime nowUtc,
        string exportedBy)
    {
        string Username(Guid? userId) =>
            userId is { } id ? usernames.TryGetValue(id, out var name) ? name : PathwayMapper.DeletedUser : string.Empty;

        return new PatientExportResponse
        {
            ExportedAtUtc = nowUtc,
            ExportedBy = exportedBy,
            Patient = ToExported(record.Patient, record.Practice),
            Pathways = record.Pathways
                .OrderBy(p => p.CreatedAt)
                .Select(p => new ExportedPathwayResponse
                {
                    Id = p.Id,
                    Title = p.Title,
                    TemplateName = p.TemplateName,
                    Status = p.Status.ToString(),
                    Priority = p.Priority.ToString(),
                    DueDate = DueDates.ToUkDate(p.DueDateUtc),
                    CreatedAt = p.CreatedAt,
                    LastUpdated = p.LastUpdated,
                    Notes = p.Notes
                        .OrderBy(n => n.CreatedAtUtc).ThenBy(n => n.Id)
                        .Select(n => new ExportedPathwayNoteResponse
                        {
                            Id = n.Id,
                            Author = PathwayNoteMapper.AuthorName(n.AuthorUserId, usernames),
                            Text = n.Text,
                            CreatedAtUtc = n.CreatedAtUtc,
                            LastEditedAtUtc = n.LastEditedAtUtc,
                            Version = n.Version,
                            // A deleted note is hidden from the pathway page, but kept: the export says when, who and why.
                            DeletedAtUtc = n.DeletedAtUtc,
                            DeletedBy = n.DeletedByUserId is null ? null : Username(n.DeletedByUserId),
                            DeletionReason = n.DeletionReason?.ToString(),
                            DeletionDetail = n.DeletionDetail,
                            IsAboutAnotherPatient = n.DeletionReason == NoteDeletionReason.WrongPatient
                        })
                        .ToList(),
                    AssignedTo = p.Assignments.OrderBy(a => a.AssignedAtUtc).Select(a => Username(a.UserId)).ToList(),
                    Stages = p.Stages
                        .OrderBy(s => s.StageOrder)
                        .Select(s => new ExportedStageResponse
                        {
                            Order = s.StageOrder,
                            Name = s.Name,
                            Notes = s.Notes,
                            StartedAtUtc = s.StartedAtUtc,
                            StartedBy = s.StartedByUserId is null ? null : Username(s.StartedByUserId),
                            FinishedAtUtc = s.CompletedAtUtc,
                            FinishedBy = s.CompletedByUserId is null ? null : Username(s.CompletedByUserId),
                            SkippedAtUtc = s.SkippedAtUtc,
                            SkippedBy = s.SkippedByUserId is null ? null : Username(s.SkippedByUserId),
                            SkipReason = s.SkipReason?.ToString(),
                            SkipDetail = s.SkipDetail,
                            Branch = s.Outcome,
                            ResultText = s.ResultText,
                            ResultEnteredBy = s.ResultEnteredByUserId is null ? null : Username(s.ResultEnteredByUserId),
                            ResultEnteredAtUtc = s.ResultEnteredAtUtc
                        })
                        .ToList()
                })
                .ToList(),
            // Staff by the username recorded at the time; never their account IDs or network addresses.
            PathwayHistory = record.PathwayHistory
                .Select(e => new ExportedHistoryEntryResponse
                {
                    AtUtc = e.AtUtc,
                    Action = e.Action.ToString(),
                    Username = e.Username,
                    PathwayId = e.PatientPathwayId,
                    PathwayTitle = e.PathwayTitle,
                    StageName = e.StageName,
                    Details = WithoutStaffIds(e.Details)
                })
                .ToList(),
            // Every version of every note, by the username recorded at the time (none when it wasn't recorded).
            NoteHistory = record.NoteVersions
                .Select(v => new ExportedNoteVersionResponse
                {
                    NoteId = v.NoteId,
                    PathwayId = v.PatientPathwayId,
                    Version = v.Version,
                    Text = v.Text,
                    Username = v.UserId is null ? PathwayNoteMapper.UnknownAuthor : v.Username,
                    AtUtc = v.AtUtc
                })
                .ToList(),
            // Staff's requests to delete notes, by the usernames recorded at the time.
            NoteDeletionRequests = record.NoteDeletionRequests
                .Select(r => new ExportedNoteDeletionRequestResponse
                {
                    Id = r.Id,
                    NoteId = r.NoteId,
                    PathwayId = r.PatientPathwayId,
                    RequestedBy = r.RequestedByUsername,
                    RequestedAtUtc = r.RequestedAtUtc,
                    Reason = r.Reason.ToString(),
                    Detail = r.Detail,
                    Status = r.Status.ToString(),
                    DecidedBy = r.DecidedByUsername,
                    DecidedAtUtc = r.DecidedAtUtc
                })
                .ToList(),
            Appointments = record.Appointments
                .Select(a => new ExportedAppointmentResponse
                {
                    Id = a.Id,
                    PathwayId = a.PathwayId,
                    StageName = a.StageId is { } stageId
                        ? record.Pathways.SelectMany(p => p.Stages).FirstOrDefault(s => s.Id == stageId)?.Name
                        : null,
                    Status = a.Status.ToString(),
                    StaffUsername = a.StaffUserId is null ? null : Username(a.StaffUserId),
                    StartUtc = a.StartUtc,
                    EndUtc = a.EndUtc,
                    Notes = a.Notes,
                    CancelReason = a.CancelReason,
                    IsAutomatic = a.IsAutomatic,
                    IsRecordedAfterEvent = a.IsRecordedAfterEvent,
                    CreatedAtUtc = a.CreatedAtUtc,
                    CreatedBy = Username(a.CreatedByUserId),
                    BookedAtUtc = a.BookedAtUtc,
                    BookedBy = a.BookedByUserId is null ? null : Username(a.BookedByUserId),
                    OutcomeAtUtc = a.OutcomeAtUtc,
                    OutcomeBy = a.OutcomeByUserId is null ? null : Username(a.OutcomeByUserId),
                    DnaFollowUp = a.DnaFollowUp?.ToString(),
                    DnaFollowUpDetail = a.DnaFollowUpDetail,
                    DnaFollowUpAtUtc = a.DnaFollowUpAtUtc,
                    DnaFollowUpBy = a.DnaFollowUpByUserId is null ? null : Username(a.DnaFollowUpByUserId)
                })
                .ToList(),
            Messages = record.PatientMessages
                .Select(m => new ExportedPatientMessageResponse
                {
                    AppointmentId = m.AppointmentId,
                    Kind = m.Kind.ToString(),
                    Channel = m.Channel.ToString(),
                    Destination = m.Destination,
                    Body = m.Body,
                    AppointmentStartUtc = m.AppointmentStartUtc,
                    Status = m.Status.ToString(),
                    StatusReason = m.StatusReason,
                    RequestedBy = m.RequestedByUserId is null ? null : Username(m.RequestedByUserId),
                    CreatedAtUtc = m.CreatedAtUtc,
                    SentAtUtc = m.SentAtUtc,
                    StatusAtUtc = m.StatusAtUtc
                })
                .ToList(),
            // Staff by the usernames recorded at the time.
            MdtItems = record.MdtItems
                .Select(i => new ExportedMdtItemResponse
                {
                    Id = i.Id,
                    PathwayId = i.PathwayId,
                    PathwayTitle = i.Pathway?.Title ?? string.Empty,
                    Team = i.Team?.Name ?? string.Empty,
                    Status = i.Status.ToString(),
                    Question = i.Question,
                    MeetingStartUtc = i.Meeting?.StartUtc,
                    MeetingCancelledStartUtc = i.MeetingId is null ? i.MeetingCancelledStartUtc : null,
                    ListedBy = i.ListedByUsername,
                    ListedAtUtc = i.ListedAtUtc,
                    Outcome = i.Outcome,
                    OutcomeBy = i.OutcomeByUsername,
                    OutcomeAtUtc = i.OutcomeAtUtc,
                    Present = i.Attendees.Select(a => a.Username).OrderBy(u => u, StringComparer.OrdinalIgnoreCase).ToList(),
                    WithdrawnBy = i.WithdrawnByUsername,
                    WithdrawnAtUtc = i.WithdrawnAtUtc,
                    Presenter = i.PresenterUsername
                })
                .ToList(),
            // As the pathways' history: staff by the username recorded at the time.
            AppointmentHistory = record.AppointmentHistory
                .Select(e => new ExportedAppointmentHistoryEntryResponse
                {
                    AtUtc = e.AtUtc,
                    Action = e.Action.ToString(),
                    Username = e.Username,
                    AppointmentId = e.AppointmentId,
                    PathwayId = e.PathwayId,
                    PathwayTitle = e.PathwayTitle,
                    StageName = e.StageName,
                    StaffUsername = e.StaffUsername,
                    StartUtc = e.StartUtc,
                    EndUtc = e.EndUtc,
                    Details = WithoutStaffIds(e.Details)
                })
                .ToList(),
            AccessLog = record.Activity
                .Select(e => new ExportedAccessEntryResponse
                {
                    AtUtc = e.AtUtc,
                    Action = e.Action.ToString(),
                    Username = e.Username,
                    PathwayId = e.PathwayId,
                    Details = WithoutStaffIds(e.Details)
                })
                .ToList(),
            Notifications = ExportedNotifications(record)
                .Select(n => new ExportedNotificationResponse
                {
                    CreatedAtUtc = n.CreatedAtUtc,
                    Kind = n.Kind.ToString(),
                    Username = Username(n.UserId),
                    Title = n.Title,
                    Message = n.Message,
                    PathwayId = n.PathwayId,
                    AppointmentId = n.AppointmentId
                })
                .ToList(),
            // Who by the username recorded at the time, as the pathway history does.
            Attachments = record.Attachments
                .Select(a => new ExportedAttachmentResponse
                {
                    Id = a.Id,
                    AttachedTo = AttachmentTarget.KindOf(a).ToString(),
                    PathwayId = a.PathwayId,
                    StageName = a.StageId is { } stageId
                        ? record.Pathways.SelectMany(p => p.Stages).FirstOrDefault(s => s.Id == stageId)?.Name
                        : null,
                    ReferralId = a.ReferralId,
                    FileName = a.FileName,
                    ContentType = a.ContentType,
                    TypeName = AttachmentFileTypes.FromContentType(a.ContentType)?.Name ?? a.ContentType,
                    SizeBytes = a.SizeBytes,
                    Sha256 = a.Sha256,
                    ScanStatus = a.ScanStatus.ToString(),
                    UploadedBy = a.UploadedByUsername,
                    UploadedAtUtc = a.UploadedAtUtc,
                    DeletedAtUtc = a.DeletedAtUtc,
                    DeletedBy = a.DeletedByUsername,
                    IsClinicalPhoto = a.IsClinicalPhoto
                })
                .ToList(),
            // Everything the referrer sent and what was decided; staff by the usernames recorded at the time.
            Referrals = record.Referrals
                .Select(r => new ExportedReferralResponse
                {
                    Id = r.Id,
                    TeamName = r.Team?.Name ?? string.Empty,
                    ReceivedOn = r.ReceivedOn,
                    ReferrerPractice = r.ReferrerPractice,
                    ReferrerClinician = r.ReferrerClinician,
                    ReferrerOdsCode = r.ReferrerOdsCode,
                    RequestedPriority = r.RequestedPriority.ToString(),
                    Reason = r.Reason,
                    Status = r.Status.ToString(),
                    RegisteredAtUtc = r.RegisteredAtUtc,
                    RegisteredBy = r.RegisteredByUsername,
                    DecidedAtUtc = r.DecidedAtUtc,
                    DecidedBy = r.DecidedByUsername,
                    RejectionReason = r.RejectionReason?.ToString(),
                    DecisionDetail = r.DecisionDetail,
                    RedirectedTo = r.RedirectedTo,
                    RedirectDetail = r.RedirectDetail,
                    PathwayId = r.PathwayId,
                    TargetDays = r.TargetDays,
                    WaitStartOn = r.WaitStartOn,
                    TargetOn = r.TargetOn,
                    PausedDays = r.PausedDays,
                    StoppedOn = r.StoppedOn,
                    StopReason = r.StopReason?.ToString(),
                    Pauses = r.Pauses
                        .OrderBy(p => p.PausedAtUtc).ThenBy(p => p.Id)
                        .Select(p => new ExportedClockPauseResponse
                        {
                            PausedOn = p.PausedOn,
                            PausedBy = p.PausedByUsername,
                            Reason = p.Reason.ToString(),
                            Detail = p.Detail,
                            ReviewOn = p.ReviewOn,
                            ResumedOn = p.ResumedOn,
                            ResumedBy = p.ResumedByUsername
                        })
                        .ToList()
                })
                .ToList(),
            ReferralHistory = record.ReferralHistory
                .Select(e => new ExportedReferralHistoryEntryResponse
                {
                    AtUtc = e.AtUtc,
                    Action = e.Action.ToString(),
                    Username = e.Username,
                    ReferralId = e.ReferralId,
                    PathwayId = e.PathwayId,
                    Details = WithoutStaffIds(e.Details)
                })
                .ToList(),
            // Letters, with their text: the patient is entitled to it. Staff by username only.
            Letters = record.Letters
                .Select(l => new ExportedLetterResponse
                {
                    Id = l.Id,
                    PathwayId = l.PathwayId,
                    ReferralId = l.ReferralId,
                    Kind = l.Kind.ToString(),
                    TemplateName = l.TemplateName,
                    Status = l.Status.ToString(),
                    Letterhead = l.Letterhead,
                    Body = l.Body,
                    Closing = l.Closing,
                    LargePrint = l.LargePrint,
                    Author = Username(l.AuthorUserId),
                    CreatedAt = l.CreatedAt,
                    SubmittedAtUtc = l.SubmittedAtUtc,
                    Approver = l.ApproverUserId is null ? null : Username(l.ApproverUserId),
                    ApprovedAtUtc = l.ApprovedAtUtc,
                    ReturnComment = l.ReturnComment,
                    WithdrawnAtUtc = l.WithdrawnAtUtc,
                    WithdrawnBy = l.WithdrawnByUserId is null ? null : Username(l.WithdrawnByUserId),
                    WithdrawnReason = l.WithdrawnReason,
                    PdfAttachmentId = l.PdfAttachmentId,
                    ReplacesLetterId = l.ReplacesLetterId,
                    Recipients = l.Recipients
                        .OrderBy(r => r.Position)
                        .Select(r => new ExportedLetterRecipientResponse
                        {
                            Kind = r.Kind.ToString(),
                            Name = r.Name,
                            AddressLines = r.AddressLines,
                            Postcode = r.Postcode,
                            Email = r.Email,
                            DispatchStatus = r.DispatchStatus.ToString(),
                            Method = r.Method?.ToString(),
                            SentOn = r.SentOn,
                            SentBy = r.SentByUserId is null ? null : Username(r.SentByUserId),
                        })
                        .ToList(),
                })
                .ToList(),
            // Specimens, with their free text: the patient is entitled to it. Staff by username only.
            Specimens = record.Specimens
                .Select(s => new ExportedSpecimenResponse
                {
                    Id = s.Id,
                    Number = s.Number,
                    PathwayId = s.PathwayId ?? Guid.Empty,
                    StageId = s.StageId ?? Guid.Empty,
                    SpecimenTypeName = s.SpecimenType?.Name ?? string.Empty,
                    LabTestName = s.LabTest?.Name,
                    LabCaseNumber = s.LabCase?.Number,
                    Site = s.Site,
                    RequestNotes = s.RequestNotes,
                    RequestedBy = Username(s.RequestingUserId),
                    Status = s.Status.ToString(),
                    TakenAtUtc = s.TakenAtUtc,
                    TakenBy = Username(s.TakenByUserId),
                    SentAtUtc = s.SentAtUtc,
                    CourierReference = s.CourierReference,
                    ReceivedAtUtc = s.ReceivedAtUtc,
                    LabReference = s.LabReference,
                    ReportedAtUtc = s.ReportedAtUtc,
                    ReportAttachmentId = s.ReportAttachmentId,
                    RejectionReason = s.RejectionReason?.ToString(),
                    ClosedDetail = s.ClosedDetail,
                    ClosedAtUtc = s.ClosedAtUtc,
                    ClosedBy = s.ClosedByUserId is null ? null : Username(s.ClosedByUserId),
                })
                .ToList(),
            // Results, with their free text: the patient is entitled to it. Staff by username only.
            Results = record.Results
                .Select(r => new ExportedResultResponse
                {
                    Id = r.Id,
                    PathwayId = r.PathwayId,
                    SpecimenId = r.SpecimenId,
                    SpecimenNumber = record.Specimens.FirstOrDefault(s => s.Id == r.SpecimenId)?.Number,
                    Source = r.Source.ToString(),
                    Title = r.Title,
                    ReportAttachmentId = r.ReportAttachmentId,
                    ReportedAtUtc = r.ReportedAtUtc,
                    ReportedBy = Username(r.ReportedByUserId),
                    ResponsibleClinician = Username(r.ResponsibleUserId),
                    Status = r.Status.ToString(),
                    SeenAtUtc = r.SeenAtUtc,
                    SeenBy = r.SeenByUserId is null ? null : Username(r.SeenByUserId),
                    SignedOffAtUtc = r.SignedOffAtUtc,
                    SignedOffBy = r.SignedOffByUserId is null ? null : Username(r.SignedOffByUserId),
                    Action = r.Action?.ToString(),
                    ActionDetail = r.ActionDetail,
                    EnteredInErrorAtUtc = r.EnteredInErrorAtUtc,
                    EnteredInErrorBy = r.EnteredInErrorByUserId is null ? null : Username(r.EnteredInErrorByUserId),
                    ErrorDetail = r.ErrorDetail,
                    ReportText = r.ReportText,
                })
                .ToList(),
            // Lab cases (MC15), with their free text: the patient is entitled to it. Staff by username only.
            LabCases = record.LabCases
                .Select(c => new ExportedLabCaseResponse
                {
                    Id = c.Id,
                    Number = c.Number,
                    Status = c.Status.ToString(),
                    Source = c.Source.ToString(),
                    LabTestName = c.LabTest?.Name,
                    PathwayId = c.PathwayId,
                    OpenedAtUtc = c.OpenedAtUtc,
                    OpenedBy = Username(c.OpenedByUserId),
                    ReceivedAtUtc = c.ReceivedAtUtc,
                    Steps = c.Steps
                        .OrderBy(s => s.Sequence)
                        .Select(s => new ExportedLabCaseStepResponse
                        {
                            Name = Lab.Common.LabCaseRules.StepName(c, s),
                            Outcome = s.Outcome?.ToString(),
                            Detail = s.Detail,
                            AtUtc = s.AtUtc,
                            By = Username(s.ByUserId),
                            EnteredInErrorAtUtc = s.EnteredInErrorAtUtc,
                            ErrorDetail = s.ErrorDetail,
                        })
                        .ToList(),
                    ReportText = c.ReportText,
                    ReportedAtUtc = c.ReportedAtUtc,
                    ReportedBy = c.ReportedByUserId is null ? null : Username(c.ReportedByUserId),
                    RepeatDetail = c.RepeatDetail,
                    RepeatRequestedAtUtc = c.RepeatRequestedAtUtc,
                    ErrorDetail = c.ErrorDetail,
                    EnteredInErrorAtUtc = c.EnteredInErrorAtUtc,
                    EnteredInErrorBy = c.EnteredInErrorByUserId is null ? null : Username(c.EnteredInErrorByUserId),
                    HospitalName = Lab.Common.LabCaseMapper.HospitalName(c),
                    ReportSentAtUtc = c.ReportSentAtUtc,
                    ReportAddressedTo = c.ReportAddressedTo,
                    ReportDeliveryMethod = c.ReportDeliveryMethod?.ToString(),
                    SurgeryDetails = c.SurgeryDetails
                        .OrderBy(d => d.AddedAtUtc).ThenBy(d => d.Id)
                        .Select(d => new ExportedSurgeryDetailsResponse
                        {
                            SurgeryOn = d.SurgeryOn,
                            Procedure = d.Procedure,
                            Outcome = d.Outcome,
                            NoSurgeryExpected = d.NoSurgeryExpected,
                            Detail = d.Detail,
                            AddedAtUtc = d.AddedAtUtc,
                            AddedBy = Username(d.AddedByUserId),
                        })
                        .ToList(),
                    ClosedAtUtc = c.ClosedAtUtc,
                })
                .ToList(),
            // Hospital requests (MC18), as the hospital gave them.
            HospitalRequests = record.HospitalRequests
                .Select(r => new ExportedHospitalRequestResponse
                {
                    Id = r.Id,
                    HospitalName = r.Hospital?.Name,
                    HospitalPatientNumber = r.HospitalPatientNumber,
                    NhsNumber = r.NhsNumber,
                    SurgeonName = r.SurgeonName,
                    Priority = r.Priority.ToString(),
                    IsCancerPathway = r.IsCancerPathway,
                    AuthoredOnUtc = r.AuthoredOnUtc,
                    ReportNeededBy = r.ReportNeededBy,
                    CollectedAtUtc = r.CollectedAtUtc,
                    SpecimenTypeName = r.SpecimenType?.Name,
                    LabTestName = r.LabTest?.Name,
                    LabCaseNumber = r.LabCaseNumber,
                    RegisteredAtUtc = r.RegisteredAtUtc,
                })
                .ToList(),
            // Consent records, with their details: the patient is entitled to them. Staff by username only.
            ConsentRecords = record.ConsentRecords
                .Select(c => new ExportedConsentRecordResponse
                {
                    Id = c.Id,
                    PathwayId = c.PathwayId,
                    StageId = c.StageId,
                    FormName = c.FormName,
                    FormVersion = c.FormVersion,
                    SignedOn = c.SignedOn,
                    SignedBy = c.SignedBy.ToString(),
                    RecordedBy = Username(c.RecordedByUserId),
                    RecordedAtUtc = c.RecordedAtUtc,
                    ScanAttachmentId = c.ScanAttachmentId,
                    Status = c.Status.ToString(),
                    WithdrawnOn = c.WithdrawnOn,
                    StatusDetail = c.StatusDetail,
                    StatusChangedAtUtc = c.StatusChangedAtUtc,
                    StatusChangedBy = c.StatusChangedByUserId is null ? null : Username(c.StatusChangedByUserId),
                })
                .ToList(),
            // Data requests: the patient's own requests, the review included (staff by the username they had then).
            DataRequests = record.DataRequests
                .Select(d => new ExportedDataRequestResponse
                {
                    Id = d.Id,
                    ReceivedOn = d.ReceivedOn,
                    RequestedByPatient = d.RequestedByPatient,
                    RequesterName = d.RequesterName,
                    RequesterRelationship = d.RequesterRelationship,
                    IdentityCheckedOn = d.IdentityCheckedOn,
                    IdentityCheckedBy = d.IdentityCheckedByUsername,
                    IdentityCheckMethod = d.IdentityCheckMethod?.ToString(),
                    IdentityCheckDetail = d.IdentityCheckDetail,
                    DueOn = d.DueOn,
                    ExtensionMonths = d.ExtensionMonths,
                    ExtensionReason = d.ExtensionReason,
                    Status = d.Status.ToString(),
                    RefusalReason = d.RefusalReason,
                    SentOn = d.SentOn,
                    SendMethod = d.SendMethod?.ToString(),
                    ClosedAtUtc = d.ClosedAtUtc,
                    ClosedBy = d.ClosedByUsername,
                    ReviewedAtUtc = d.ReviewedAtUtc,
                    ReviewedBy = d.ReviewedByUsername,
                    Withheld = d.WithheldItems
                        .OrderBy(w => w.Kind).ThenBy(w => w.ItemId)
                        .Select(w => new ExportedWithheldItemResponse { Kind = w.Kind.ToString(), ItemId = w.ItemId, Reason = w.Reason })
                        .ToList(),
                    CreatedAtUtc = d.CreatedAtUtc,
                    CreatedBy = d.CreatedByUsername
                })
                .ToList(),
            // Custom orthotics, with the team that made them. Staff by username only.
            Orthotics = record.Orthotics
                .Select(o => new ExportedOrthoticResponse
                {
                    Id = o.Id,
                    Name = o.Name,
                    MadeOn = o.MadeOn,
                    Status = o.Status.ToString(),
                    TeamName = o.Team?.Name,
                    RecordedBy = Username(o.CreatedByUserId),
                    RecordedAtUtc = o.CreatedAtUtc,
                    UpdatedAtUtc = o.UpdatedAtUtc,
                })
                .ToList()
        };
    }

    /// <summary>
    /// An entry's details without staff account IDs: every property, at any depth, named <c>userId</c> or ending in
    /// <c>UserId</c> or <c>UserIds</c> (in any case) is removed, and the usernames beside them stay. Details that aren't
    /// a JSON object become <c>{}</c>, as they can't be checked; details with no IDs are returned as stored.
    /// </summary>
    public static string WithoutStaffIds(string details)
    {
        JsonObject? root;
        try
        {
            root = JsonNode.Parse(details) as JsonObject;
        }
        catch (JsonException)
        {
            root = null;
        }

        if (root is null)
            return "{}";

        return RemoveStaffIds(root) ? root.ToJsonString() : details;
    }

    /// <summary>Removes the staff ID properties under <paramref name="node"/>; whether it removed any.</summary>
    private static bool RemoveStaffIds(JsonNode? node)
    {
        var removed = false;
        switch (node)
        {
            case JsonObject obj:
                foreach (var (key, value) in obj.ToList())
                {
                    if (IsStaffIdKey(key))
                    {
                        obj.Remove(key);
                        removed = true;
                    }
                    else
                    {
                        removed |= RemoveStaffIds(value);
                    }
                }
                break;
            case JsonArray array:
                foreach (var item in array)
                    removed |= RemoveStaffIds(item);
                break;
        }

        return removed;
    }

    private static bool IsStaffIdKey(string key) =>
        key.EndsWith("UserId", StringComparison.OrdinalIgnoreCase)
        || key.EndsWith("UserIds", StringComparison.OrdinalIgnoreCase);

    public static ExportedPatientResponse ToExported(Patient patient, Practice? practice = null) => new()
    {
        Id = patient.Id,
        FirstName = patient.FirstName,
        LastName = patient.LastName,
        DateOfBirth = patient.DateOfBirth,
        Email = patient.Email,
        NhsNumber = patient.NhsNumber,
        AddressLines = PostalAddress.Split(patient.AddressLines).ToList(),
        Postcode = patient.Postcode,
        MobilePhone = patient.MobilePhone,
        ReminderChannel = patient.ReminderChannel.ToString(),
        PracticeName = practice?.Id == patient.PracticeId ? practice?.Name : null,
        PracticeOdsCode = practice?.Id == patient.PracticeId ? practice?.OdsCode : null,
        UnlistedPractice = UnlistedPractices.ToResponse(patient),
        CreatedAt = patient.CreatedAt,
        LastUpdated = patient.LastUpdated,
        RestrictedAtUtc = patient.RestrictedAtUtc,
        RestrictionReason = patient.RestrictionReason,
        DisputedAtUtc = patient.DisputedAtUtc,
        DisputeReason = patient.DisputeReason,
        AnonymisedAtUtc = patient.AnonymisedAtUtc,
        RetentionKeptUntil = patient.RetentionKeptUntil,
        RetentionKeptReason = patient.RetentionKeptReason
    };
}
