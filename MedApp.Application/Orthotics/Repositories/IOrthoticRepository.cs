using MedApp.Application.Common.Teams;
using MedApp.Domain.Activity;
using MedApp.Domain.Orthotics;

namespace MedApp.Application.Orthotics.Repositories;

/// <summary>Custom orthotics, each loaded with its team. Every change saves its activity entry in the same save.</summary>
public interface IOrthoticRepository
{
    /// <summary>
    /// A patient's orthotics that the viewer's teams may see (<see cref="TeamAccess.ByTeam{T}"/>: their teams', or every
    /// team's for an admin), newest made first; read-only.
    /// </summary>
    Task<IReadOnlyList<CustomOrthotic>> GetForPatientAsync(Guid patientId, TeamScope scope, CancellationToken ct);

    /// <summary>One orthotic with its team, read-only, whatever its team (the handler checks the walls), or null.</summary>
    Task<CustomOrthotic?> GetByIdAsync(Guid id, CancellationToken ct);

    /// <summary>Whether the patient has any orthotic, in any team (they can't then be deleted).</summary>
    Task<bool> AnyForPatientAsync(Guid patientId, CancellationToken ct);

    /// <summary>Adds a new orthotic, with the activity entry recording it, in one save.</summary>
    Task AddAsync(CustomOrthotic orthotic, ActivityEntry activity, CancellationToken ct);
}
