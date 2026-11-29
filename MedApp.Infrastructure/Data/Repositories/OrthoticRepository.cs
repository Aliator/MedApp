using MedApp.Application.Common.Teams;
using MedApp.Application.Orthotics.Repositories;
using MedApp.Domain.Activity;
using MedApp.Domain.Orthotics;
using Microsoft.EntityFrameworkCore;

namespace MedApp.Infrastructure.Data.Repositories;

public sealed class OrthoticRepository(MedAppDbContext context) : IOrthoticRepository
{
    public async Task<IReadOnlyList<CustomOrthotic>> GetForPatientAsync(Guid patientId, TeamScope scope, CancellationToken ct) =>
        await context.CustomOrthotics
            .AsNoTracking()
            .Include(o => o.Team)
            .Where(o => o.PatientId == patientId)
            .Where(TeamAccess.ByTeam<CustomOrthotic>(scope, o => o.TeamId))
            .OrderByDescending(o => o.MadeOn).ThenByDescending(o => o.CreatedAtUtc).ThenBy(o => o.Id)
            .ToListAsync(ct);

    public Task<CustomOrthotic?> GetByIdAsync(Guid id, CancellationToken ct) =>
        context.CustomOrthotics
            .AsNoTracking()
            .Include(o => o.Team)
            .FirstOrDefaultAsync(o => o.Id == id, ct);

    public Task<bool> AnyForPatientAsync(Guid patientId, CancellationToken ct) =>
        context.CustomOrthotics.AnyAsync(o => o.PatientId == patientId, ct);

    public async Task AddAsync(CustomOrthotic orthotic, ActivityEntry activity, CancellationToken ct)
    {
        context.CustomOrthotics.Add(orthotic);
        context.ActivityEntries.Add(activity);
        await context.SaveChangesAsync(ct);
    }
}
