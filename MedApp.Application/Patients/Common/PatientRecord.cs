using MedApp.Domain.Activity;
using MedApp.Domain.Appointments;
using MedApp.Domain.Attachments;
using MedApp.Domain.Consent;
using MedApp.Domain.Letters;
using MedApp.Domain.Mdt;
using MedApp.Domain.Notifications;
using MedApp.Domain.Patients;
using MedApp.Domain.Pathways.PatientPathways;
using MedApp.Domain.PatientMessages;
using MedApp.Domain.Practices;
using MedApp.Domain.Referrals;
using MedApp.Domain.Specimens;

namespace MedApp.Application.Patients.Common;

/// <summary>
/// Everything MedApp holds about one patient, from every table: what a subject access export contains, and what
/// anonymising the patient changes. Every list is required, so code that builds one can't leave a table out; to change
/// one list, copy the rest with a <c>with</c> expression.
/// </summary>
public sealed record PatientRecord
{
    public required Patient Patient { get; init; }

    /// <summary>
    /// The GP practice they're registered with, from the directory (read-only: an organisation's details, not the
    /// patient's), or null.
    /// </summary>
    public Practice? Practice { get; init; }

    /// <summary>Their pathways, with stages (in order), assignments and notes.</summary>
    public required IReadOnlyList<PatientPathway> Pathways { get; init; }

    /// <summary>The pathway audit entries with the patient's ID, oldest first, including those of deleted pathways.</summary>
    public required IReadOnlyList<PatientPathwayAuditEntry> PathwayHistory { get; init; }

    /// <summary>
    /// Every version of every note on the patient's pathways, oldest first, including those of pathways since
    /// deleted (versions have no foreign keys and outlive them).
    /// </summary>
    public required IReadOnlyList<PatientPathwayNoteVersion> NoteVersions { get; init; }

    /// <summary>
    /// Requests from staff to delete notes on the patient's pathways, oldest first, with their reasons, including those
    /// about pathways since deleted (they have no foreign keys).
    /// </summary>
    public required IReadOnlyList<PathwayNoteDeletionRequest> NoteDeletionRequests { get; init; }

    /// <summary>The activity log entries about the patient, oldest first.</summary>
    public required IReadOnlyList<ActivityEntry> Activity { get; init; }

    /// <summary>The patient's appointments, in any status, oldest first.</summary>
    public required IReadOnlyList<Appointment> Appointments { get; init; }

    /// <summary>Every change to the patient's appointments, oldest first.</summary>
    public required IReadOnlyList<AppointmentEvent> AppointmentHistory { get; init; }

    /// <summary>Every text and email to the patient about their appointments, oldest first, those never sent too.</summary>
    public required IReadOnlyList<PatientMessage> PatientMessages { get; init; }

    /// <summary>Notifications about any of the patient's pathways (including deleted ones) or appointments.</summary>
    public required IReadOnlyList<Notification> Notifications { get; init; }

    /// <summary>
    /// The files attached to the patient, their pathways, stages and referrals, oldest first, deleted ones included
    /// (their records, and bytes, are kept until the purge). Their bytes are in the file store, not here.
    /// </summary>
    public required IReadOnlyList<Attachment> Attachments { get; init; }

    /// <summary>The patient's referrals, in any status, oldest received first, with their teams.</summary>
    public required IReadOnlyList<Referral> Referrals { get; init; }

    /// <summary>Every change to the patient's referrals, oldest first.</summary>
    public required IReadOnlyList<ReferralEvent> ReferralHistory { get; init; }

    /// <summary>
    /// The patient's letters, in any status, oldest first, with their recipients. Their history is in
    /// <see cref="PathwayHistory"/>; their approved PDFs are among <see cref="Attachments"/>.
    /// </summary>
    public required IReadOnlyList<Letter> Letters { get; init; }

    /// <summary>
    /// The patient's specimens, in any status, oldest taken first, with their types and labs. Their history is in
    /// <see cref="PathwayHistory"/>; their reports are among <see cref="Attachments"/>.
    /// </summary>
    public required IReadOnlyList<Specimen> Specimens { get; init; }

    /// <summary>
    /// The patient's results, in any status, oldest reported first, with their specimens. Their history is in
    /// <see cref="PathwayHistory"/>; their reports are among <see cref="Attachments"/>.
    /// </summary>
    public IReadOnlyList<Domain.Results.Result> Results { get; init; } = [];

    /// <summary>The patient's lab cases (MC15), with their steps and tests, oldest opened first.</summary>
    public IReadOnlyList<Domain.Lab.LabCase> LabCases { get; init; } = [];

    /// <summary>The hospital requests that brought the patient's samples (MC18), oldest registered first, with their hospitals.</summary>
    public IReadOnlyList<Domain.Hospitals.HospitalRequest> HospitalRequests { get; init; } = [];

    /// <summary>
    /// The patient's MDT items, oldest listed first, with their team, meeting and who was present (items of a
    /// deleted pathway go with it; their history stays in <see cref="PathwayHistory"/>).
    /// </summary>
    public required IReadOnlyList<MdtItem> MdtItems { get; init; }

    /// <summary>
    /// The patient's consent records, in any status, oldest recorded first. Their history is in
    /// <see cref="PathwayHistory"/>; their scans are among <see cref="Attachments"/>.
    /// </summary>
    public required IReadOnlyList<ConsentRecord> ConsentRecords { get; init; }

    /// <summary>
    /// The patient's consults (MC25), oldest sent first, with both teams. Their history is in <see cref="PathwayHistory"/>.
    /// The export has no field for them yet (the web's contract): anonymisation covers them.
    /// </summary>
    public IReadOnlyList<Domain.Consults.Consult> Consults { get; init; } = [];

    /// <summary>The live consult grants on the patient's pathways (the asked teams' reading), ended when anonymised.</summary>
    public IReadOnlyList<Domain.Teams.PathwayAccess> ConsultGrants { get; init; } = [];

    /// <summary>The patient's data requests (subject access), in any status, oldest received first, with what was withheld.</summary>
    public IReadOnlyList<Domain.DataRequests.DataRequest> DataRequests { get; init; } = [];

    /// <summary>The custom orthotics made for the patient, oldest made first, with their teams.</summary>
    public IReadOnlyList<Domain.Orthotics.CustomOrthotic> Orthotics { get; init; } = [];
}
