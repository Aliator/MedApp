using MedApp.Application.Patients.Common;
using MedApp.Application.Patients.Repositories;
using MedApp.Domain.Activity;
using MedApp.Domain.Pathways.PatientPathways;
using MedApp.Domain.Teams;
using Microsoft.EntityFrameworkCore;

namespace MedApp.Infrastructure.Data.Repositories;

/// <summary>
/// A patient's whole record, from every table that holds anything about them. Anything new that holds patient data
/// must be added here, so subject access exports and anonymisation cover it.
/// </summary>
public sealed class PatientRecordRepository(MedAppDbContext context) : IPatientRecordRepository
{
    public async Task<PatientRecord?> GetAsync(Guid patientId, bool forUpdate, CancellationToken ct)
    {
        var patients = forUpdate ? context.Patients : context.Patients.AsNoTracking();
        var patient = await patients.FirstOrDefaultAsync(p => p.Id == patientId, ct);
        if (patient is null)
            return null;

        var pathways = await Tracking(context.PatientPathways, forUpdate)
            .Include(p => p.Assignments)
            .Include(p => p.Stages.OrderBy(s => s.StageOrder))
            .Include(p => p.Notes)
            // Added branches' reasons (MC10), free text: replaced on anonymisation.
            .Include(p => p.BranchAdditions)
            .Where(p => p.PatientId == patientId)
            .AsSplitQuery()
            .ToListAsync(ct);

        // Keeps the patient with each pathway, as the mappers expect, also when read without tracking.
        foreach (var pathway in pathways)
            pathway.Patient = patient;

        var history = await Tracking(context.PatientPathwayAuditEntries, forUpdate)
            .Where(e => e.PatientId == patientId)
            .OrderBy(e => e.AtUtc).ThenBy(e => e.Id)
            .ToListAsync(ct);

        // Every version of every note, those of deleted pathways included.
        var noteVersions = await Tracking(context.PatientPathwayNoteVersions, forUpdate)
            .Where(v => v.PatientId == patientId)
            .OrderBy(v => v.AtUtc).ThenBy(v => v.Version).ThenBy(v => v.Id)
            .ToListAsync(ct);

        // Requests to delete notes, with their reasons, those about deleted pathways included.
        var noteDeletionRequests = await Tracking(context.PathwayNoteDeletionRequests, forUpdate)
            .Where(r => r.PatientId == patientId)
            .OrderBy(r => r.RequestedAtUtc).ThenBy(r => r.Id)
            .ToListAsync(ct);

        var activity = await Tracking(context.ActivityEntries, forUpdate)
            .Where(e => e.PatientId == patientId)
            .OrderBy(e => e.AtUtc).ThenBy(e => e.Id)
            .ToListAsync(ct);

        var appointments = await Tracking(context.Appointments, forUpdate)
            .Where(a => a.PatientId == patientId)
            .OrderBy(a => a.CreatedAtUtc).ThenBy(a => a.Id)
            .ToListAsync(ct);

        var appointmentHistory = await Tracking(context.AppointmentEvents, forUpdate)
            .Where(e => e.PatientId == patientId)
            .OrderBy(e => e.AtUtc).ThenBy(e => e.Id)
            .ToListAsync(ct);

        // Texts and emails to the patient, those never sent too.
        var patientMessages = await Tracking(context.PatientMessages, forUpdate)
            .Where(m => m.PatientId == patientId)
            .OrderBy(m => m.CreatedAtUtc).ThenBy(m => m.Id)
            .ToListAsync(ct);

        // Notifications point at pathways, including ones since deleted, which only the audit still names, at
        // appointments, or at referrals.
        var pathwayIds = pathways.Select(p => p.Id)
            .Concat(history.Select(e => e.PatientPathwayId))
            .Distinct()
            .ToList();
        var appointmentIds = appointments.Select(a => a.Id)
            .Concat(appointmentHistory.Select(e => e.AppointmentId))
            .Distinct()
            .ToList();
        var referralIds = await context.Referrals
            .Where(r => r.PatientId == patientId)
            .Select(r => r.Id)
            .ToListAsync(ct);
        var notifications = await Tracking(context.Notifications, forUpdate)
            .Where(n => (n.PathwayId != null && pathwayIds.Contains(n.PathwayId.Value))
                        || (n.AppointmentId != null && appointmentIds.Contains(n.AppointmentId.Value))
                        || (n.ReferralId != null && referralIds.Contains(n.ReferralId.Value)))
            .OrderBy(n => n.CreatedAtUtc).ThenBy(n => n.Id)
            .ToListAsync(ct);

        // Every file, deleted ones too: their records are kept, with their names, until the bytes are purged.
        var attachments = await Tracking(context.Attachments, forUpdate)
            .Where(a => a.PatientId == patientId)
            .OrderBy(a => a.UploadedAtUtc).ThenBy(a => a.Id)
            .ToListAsync(ct);

        // Referrals, with what the referrer sent and what was decided, their clocks' pauses, and their history.
        var referrals = await Tracking(context.Referrals, forUpdate)
            .Include(r => r.Team)
            .Include(r => r.Pauses)
            .Where(r => r.PatientId == patientId)
            .OrderBy(r => r.ReceivedOn).ThenBy(r => r.RegisteredAtUtc).ThenBy(r => r.Id)
            .ToListAsync(ct);
        foreach (var referral in referrals)
            referral.Patient = patient;

        var referralHistory = await Tracking(context.ReferralEvents, forUpdate)
            .Where(e => e.PatientId == patientId)
            .OrderBy(e => e.AtUtc).ThenBy(e => e.Id)
            .ToListAsync(ct);

        // Letters, with their recipients (their history is in the pathway audit; their PDFs among the files).
        var letters = await Tracking(context.Letters, forUpdate)
            .Include(l => l.Recipients)
            .Where(l => l.PatientId == patientId)
            .OrderBy(l => l.CreatedAt).ThenBy(l => l.Id)
            .AsSplitQuery()
            .ToListAsync(ct);

        // Specimens, with their types, tests and lab cases' numbers; their history is in the audit entries above.
        var specimens = await Tracking(context.Specimens, forUpdate)
            .Include(s => s.SpecimenType)
            .Include(s => s.LabTest)
            .Where(s => s.PatientId == patientId)
            .OrderBy(s => s.TakenAtUtc).ThenBy(s => s.Id)
            .ToListAsync(ct);
        foreach (var specimen in specimens)
            specimen.Patient = patient;

        // Lab cases (MC15), with their steps and tests: the results and every detail typed are free text.
        var labCases = await Tracking(context.LabCases, forUpdate)
            .Include(c => c.Steps)
            .Include(c => c.SurgeryDetails)
            .Include(c => c.Hospital)
            .Include(c => c.LabTest!).ThenInclude(t => t.Steps)
            .Where(c => c.PatientId == patientId)
            .OrderBy(c => c.OpenedAtUtc).ThenBy(c => c.Id)
            .AsSplitQuery()
            .ToListAsync(ct);
        foreach (var labCase in labCases)
            labCase.Patient = patient;
        foreach (var specimen in specimens)
            specimen.LabCase ??= labCases.FirstOrDefault(c => c.Id == specimen.LabCaseId);

        // Hospital requests (MC18): the hospital's patient number, the NHS number as given and the surgeon's name.
        var hospitalRequests = await Tracking(context.HospitalRequests, forUpdate)
            .Include(r => r.Hospital)
            .Include(r => r.SpecimenType)
            .Include(r => r.LabTest)
            .Where(r => r.PatientId == patientId)
            .OrderBy(r => r.RegisteredAtUtc).ThenBy(r => r.Id)
            .ToListAsync(ct);
        foreach (var hospitalRequest in hospitalRequests)
            hospitalRequest.Patient = patient;

        // Results; their history is in the audit entries above, their reports among the files.
        var results = await Tracking(context.Results, forUpdate)
            .Where(r => r.PatientId == patientId)
            .OrderBy(r => r.ReportedAtUtc).ThenBy(r => r.Id)
            .ToListAsync(ct);
        foreach (var result in results)
            result.Patient = patient;

        // MDT items, with the question and outcome, who was present, and their team and meeting for the export.
        var mdtItems = await Tracking(context.MdtItems, forUpdate)
            .Include(i => i.Attendees)
            .Include(i => i.Team)
            .Include(i => i.Meeting)
            .Include(i => i.Pathway)
            .Where(i => i.PatientId == patientId)
            .OrderBy(i => i.ListedAtUtc).ThenBy(i => i.Id)
            .AsSplitQuery()
            .ToListAsync(ct);
        // Consent records; their history is in the audit entries above, their scans among the files.
        var consentRecords = await Tracking(context.ConsentRecords, forUpdate)
            .Where(c => c.PatientId == patientId)
            .OrderBy(c => c.RecordedAtUtc).ThenBy(c => c.Id)
            .ToListAsync(ct);
        foreach (var consent in consentRecords)
            consent.Patient = patient;

        // Consults (MC25), with the question and the reply, and the asked teams' live grants (anonymising ends them).
        var consults = await Tracking(context.Consults, forUpdate)
            .Include(c => c.AskingTeam)
            .Include(c => c.AskedTeam)
            .Where(c => c.PatientId == patientId)
            .OrderBy(c => c.RequestedAtUtc).ThenBy(c => c.Id)
            .ToListAsync(ct);
        var consultGrants = await Tracking(context.PathwayAccess, forUpdate)
            .Where(a => a.PatientId == patientId && a.Reason == PathwayAccessReason.Consult && a.EndedAtUtc == null)
            .ToListAsync(ct);

        // Data requests (subject access), with what their reviews withheld.
        var dataRequests = await Tracking(context.DataRequests, forUpdate)
            .Include(d => d.WithheldItems)
            .Where(d => d.PatientId == patientId)
            .OrderBy(d => d.ReceivedOn).ThenBy(d => d.CreatedAtUtc).ThenBy(d => d.Id)
            .ToListAsync(ct);
        foreach (var dataRequest in dataRequests)
            dataRequest.Patient = patient;

        // Custom orthotics, with their teams: the name is free text.
        var orthotics = await Tracking(context.CustomOrthotics, forUpdate)
            .Include(o => o.Team)
            .Where(o => o.PatientId == patientId)
            .OrderBy(o => o.MadeOn).ThenBy(o => o.CreatedAtUtc).ThenBy(o => o.Id)
            .ToListAsync(ct);
        foreach (var orthotic in orthotics)
            orthotic.Patient = patient;

        return new PatientRecord
        {
            Patient = patient,
            // The directory's entry, read-only: anonymising clears the patient's link to it, never the practice.
            Practice = patient.PracticeId is { } practiceId
                ? await context.Practices.AsNoTracking().FirstOrDefaultAsync(p => p.Id == practiceId, ct)
                : null,
            Pathways = pathways,
            PathwayHistory = history,
            NoteVersions = noteVersions,
            NoteDeletionRequests = noteDeletionRequests,
            Activity = activity,
            Appointments = appointments,
            AppointmentHistory = appointmentHistory,
            PatientMessages = patientMessages,
            Notifications = notifications,
            Attachments = attachments,
            Referrals = referrals,
            ReferralHistory = referralHistory,
            Letters = letters,
            Specimens = specimens,
            LabCases = labCases,
            HospitalRequests = hospitalRequests,
            Results = results,
            MdtItems = mdtItems,
            ConsentRecords = consentRecords,
            Consults = consults,
            ConsultGrants = consultGrants,
            DataRequests = dataRequests,
            Orthotics = orthotics
        };
    }

    public async Task SaveAsync(ActivityEntry activity, IReadOnlyCollection<PatientPathwayAuditEntry> audit, CancellationToken ct)
    {
        context.PatientPathwayAuditEntries.AddRange(audit);
        await SaveAsync(activity, ct);
    }

    public async Task SaveAsync(ActivityEntry activity, CancellationToken ct)
    {
        context.ActivityEntries.Add(activity);
        await context.SaveChangesOrConflictAsync(ct);
    }

    private static IQueryable<T> Tracking<T>(DbSet<T> set, bool forUpdate) where T : class =>
        forUpdate ? set : set.AsNoTracking();
}
