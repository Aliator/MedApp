namespace MedApp.Contracts.Orthotics;

/// <summary>Records a custom orthotic made for the patient, as the clinician states it.</summary>
public sealed class RecordOrthoticRequest
{
    /// <summary>What it is ("Three-quarter EVA, 4° rearfoot post"): 200 characters.</summary>
    public string Name { get; set; } = string.Empty;

    /// <summary>The UK date it was made (or ordered, while it's being made): not in the future.</summary>
    public DateOnly MadeOn { get; set; }

    /// <summary>BeingMade, InUse or Replaced.</summary>
    public string Status { get; set; } = string.Empty;

    /// <summary>The team that made it: one of the caller's own. Left out, their first team.</summary>
    public Guid? TeamId { get; set; }
}

/// <summary>A custom orthotic, as the clinician recorded it.</summary>
public sealed class OrthoticResponse
{
    public Guid Id { get; set; }
    public Guid PatientId { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateOnly MadeOn { get; set; }

    /// <summary>BeingMade, InUse or Replaced.</summary>
    public string Status { get; set; } = string.Empty;

    public Guid TeamId { get; set; }
    public string TeamName { get; set; } = string.Empty;

    public string? CreatedByUsername { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
}
