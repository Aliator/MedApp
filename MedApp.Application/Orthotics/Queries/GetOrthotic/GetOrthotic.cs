using MedApp.Application.Activity.Common;
using MedApp.Application.Common.Exceptions;
using MedApp.Application.Common.Identity;
using MedApp.Application.Common.Teams;
using MedApp.Application.Orthotics.Common;
using MedApp.Application.Orthotics.Repositories;
using MedApp.Application.Pathways.Common;
using MedApp.Contracts.Orthotics;
using MedApp.Domain.Activity;
using MediatR;

namespace MedApp.Application.Orthotics.Queries.GetOrthotic;

/// <summary>One of a patient's custom orthotics, for its page.</summary>
public sealed record GetOrthoticQuery(Guid PatientId, Guid OrthoticId, PathwayActor Viewer) : IRequest<OrthoticResponse>;

/// <summary>
/// 404 for an unknown orthotic, one of another patient, and one behind the viewer's team wall (the same words; the
/// refusal recorded as <c>TeamBoundaryRefused</c>). Records <c>PatientViewed</c> with the orthotic's ID, once per person
/// and orthotic over the view window.
/// </summary>
public sealed class GetOrthoticHandler(
    IOrthoticRepository repository,
    ITeamBoundary boundary,
    IIdentityReadService identity,
    IActivityLog activityLog)
    : IRequestHandler<GetOrthoticQuery, OrthoticResponse>
{
    public async Task<OrthoticResponse> Handle(GetOrthoticQuery request, CancellationToken cancellationToken)
    {
        var message = OrthoticRules.NotFoundMessage(request.OrthoticId);
        var orthotic = await repository.GetByIdAsync(request.OrthoticId, cancellationToken);
        if (orthotic is null || orthotic.PatientId != request.PatientId)
            throw new NotFoundException(message);

        await boundary.EnsureTeamVisibleAsync(
            OrthoticRules.TeamWallTarget, orthotic.Id, orthotic.TeamId, request.Viewer.Teams, message, cancellationToken);

        await activityLog.RecordViewAsync(ActivityAction.PatientViewed, orthotic.PatientId, new { orthoticId = orthotic.Id }, cancellationToken);

        var usernames = await identity.GetUsernamesByIdAsync([orthotic.CreatedByUserId], cancellationToken);
        return OrthoticMapper.ToResponse(orthotic, usernames);
    }
}
