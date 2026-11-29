using MedApp.Domain.Patients;
using MedApp.Domain.Teams;

namespace MedApp.Domain.Orthotics;

/// <summary>
/// Where a custom orthotic is in its life. <b>Stored by name</b> (a string column), never by number, so it can be
/// reordered or added to freely; renaming one needs a migration that renames its rows.
/// </summary>
public enum OrthoticStatus
{
    /// <summary>Cast or scanned, and with the orthotics lab.</summary>
    BeingMade,

    /// <summary>Fitted, and what the patient wears now.</summary>
    InUse,

    /// <summary>No longer worn: a newer pair took its place.</summary>
    Replaced
}

/// <summary>
/// A custom orthotic made for a patient by a clinic (Lower limb biomechanics, in the demo): what it is, the UK date it
/// was made and where it is in its life. It belongs to the team that made it (the team walls, as a record with no
/// pathway: <c>TeamAccess.ByTeam</c>), and only that team adds one. MedApp records what the clinician states; it never
/// prescribes or assesses one.
/// <para>Patient data: the name is free text (a device's description), replaced when the record is anonymised.</para>
/// </summary>
public sealed class CustomOrthotic
{
    public const int MaxNameLength = 200;

    public Guid Id { get; init; }

    public Guid PatientId { get; init; }
    public Patient Patient { get; set; } = null!;

    /// <summary>The team that made it: set when it's recorded, never edited by hand.</summary>
    public Guid TeamId { get; init; }
    public Team Team { get; set; } = null!;

    /// <summary>What it is, as the clinician wrote it ("Three-quarter EVA, 4° rearfoot post"). Free text.</summary>
    public string Name { get; set; } = string.Empty;

    /// <summary>The UK date it was made (or ordered, while it's being made).</summary>
    public DateOnly MadeOn { get; set; }

    public OrthoticStatus Status { get; set; }

    /// <summary>Who recorded it, and when.</summary>
    public Guid CreatedByUserId { get; init; }
    public DateTime CreatedAtUtc { get; init; }

    /// <summary>When it last changed (its creation, for now).</summary>
    public DateTime UpdatedAtUtc { get; set; }
}
