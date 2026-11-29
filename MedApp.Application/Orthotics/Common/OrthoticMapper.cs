using MedApp.Contracts.Orthotics;
using MedApp.Domain.Orthotics;

namespace MedApp.Application.Orthotics.Common;

/// <summary>Custom orthotics to their responses.</summary>
public static class OrthoticMapper
{
    /// <summary>
    /// An orthotic's response: its team's name from <c>orthotic.Team</c> (loaded), and who recorded it from
    /// <paramref name="usernames"/> (null when the account is gone).
    /// </summary>
    public static OrthoticResponse ToResponse(CustomOrthotic orthotic, IReadOnlyDictionary<Guid, string> usernames) => new()
    {
        Id = orthotic.Id,
        PatientId = orthotic.PatientId,
        Name = orthotic.Name,
        MadeOn = orthotic.MadeOn,
        Status = orthotic.Status.ToString(),
        TeamId = orthotic.TeamId,
        TeamName = orthotic.Team?.Name ?? string.Empty,
        CreatedByUsername = usernames.GetValueOrDefault(orthotic.CreatedByUserId),
        CreatedAtUtc = orthotic.CreatedAtUtc,
        UpdatedAtUtc = orthotic.UpdatedAtUtc,
    };
}
