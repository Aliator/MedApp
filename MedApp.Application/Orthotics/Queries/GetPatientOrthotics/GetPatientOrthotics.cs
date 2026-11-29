using MedApp.Application.Activity.Common;
using MedApp.Application.Common.Exceptions;
using MedApp.Application.Common.Identity;
using MedApp.Application.Orthotics.Common;
using MedApp.Application.Orthotics.Repositories;
using MedApp.Application.Pathways.Common;
using MedApp.Application.Patients.Repositories;
using MedApp.Contracts.Orthotics;
using MedApp.Domain.Activity;
using MediatR;

namespace MedApp.Application.Orthotics.Queries.GetPatientOrthotics;

/// <summary>A patient's custom orthotics that the viewer's teams may see, newest made first.</summary>
public sealed record GetPatientOrthoticsQuery(Guid PatientId, PathwayActor Viewer) : IRequest<IReadOnlyList<OrthoticResponse>>;

/// <summary>
/// 404 for an unknown patient. Other teams' orthotics are left out (the team walls: an admin sees every team's). Read on
/// the patient's page, so it records <c>PatientViewed</c> as the page does (deduplicated with it over the view window).
/// </summary>
public sealed class GetPatientOrthoticsHandler(
    IPatientRepository patients,
    IOrthoticRepository repository,
    IIdentityReadService identity,
    IActivityLog activityLog)
    : IRequestHandler<GetPatientOrthoticsQuery, IReadOnlyList<OrthoticResponse>>
{
    public async Task<IReadOnlyList<OrthoticResponse>> Handle(GetPatientOrthoticsQuery request, CancellationToken cancellationToken)
    {
        var patient = await patients.GetByIdAsync(request.PatientId, cancellationToken)
                      ?? throw new NotFoundException(OrthoticRules.PatientNotFoundMessage(request.PatientId));

        var orthotics = await repository.GetForPatientAsync(patient.Id, request.Viewer.Teams, cancellationToken);
        await activityLog.RecordViewsAsync(ActivityAction.PatientViewed, [patient.Id], cancellationToken);

        var usernames = await identity.GetUsernamesByIdAsync(orthotics.Select(o => o.CreatedByUserId).Distinct(), cancellationToken);
        return orthotics.Select(o => OrthoticMapper.ToResponse(o, usernames)).ToList();
    }
}
