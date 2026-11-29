using FluentValidation;
using FluentValidation.Results;
using MedApp.Application.Activity.Common;
using MedApp.Application.Calendar.Common;
using MedApp.Application.Common.Exceptions;
using MedApp.Application.Common.Identity;
using MedApp.Application.Orthotics.Common;
using MedApp.Application.Orthotics.Repositories;
using MedApp.Application.Pathways.Common;
using MedApp.Application.Patients.Common;
using MedApp.Application.Patients.Repositories;
using MedApp.Contracts.Orthotics;
using MedApp.Domain.Activity;
using MedApp.Domain.Orthotics;
using MediatR;

namespace MedApp.Application.Orthotics.Commands.RecordOrthotic;

/// <summary>Records a custom orthotic made for a patient by one of the recorder's teams, as the clinician states it.</summary>
public sealed record RecordOrthoticCommand(
    Guid PatientId,
    string Name,
    DateOnly MadeOn,
    string Status,
    Guid? TeamId,
    PathwayActor Actor) : IRequest<OrthoticResponse>;

public sealed class RecordOrthoticValidator : AbstractValidator<RecordOrthoticCommand>
{
    public RecordOrthoticValidator()
    {
        RuleFor(x => x.Name).NotEmpty().WithMessage("Say what the orthotic is.")
            .MaximumLength(CustomOrthotic.MaxNameLength).WithMessage($"Keep the name to {CustomOrthotic.MaxNameLength} characters.");
        RuleFor(x => x.MadeOn).NotEmpty().WithMessage("Give the date it was made.");
        RuleFor(x => x.Status).Must(s => PathwayEnums.TryParse<OrthoticStatus>(s, out _)).WithMessage(OrthoticRules.StatusMessage);
        RuleFor(x => x.TeamId).Must(id => id != Guid.Empty).WithMessage("Choose the team, or leave it out.");
    }
}

/// <summary>
/// Records an orthotic: 404 for an unknown patient; 409 for a restricted or anonymised record
/// (<see cref="PatientRules.EnsureCanChange"/>); 400 for a made date in the future, or a team that isn't one of the
/// recorder's (left out, their first team: <c>TeamScope.DefaultTeamId</c>; none at all is a 409).
/// Saved with its activity entry (<c>PatientUpdated</c>, the field <c>customOrthotics</c> and the orthotic's ID, never its
/// name) in one save. <b>Nothing is assessed</b>: MedApp records what the clinician states.
/// </summary>
public sealed class RecordOrthoticHandler(
    IPatientRepository patients,
    IOrthoticRepository repository,
    IIdentityReadService identity,
    IActivityLog activityLog,
    TimeProvider timeProvider)
    : IRequestHandler<RecordOrthoticCommand, OrthoticResponse>
{
    public async Task<OrthoticResponse> Handle(RecordOrthoticCommand request, CancellationToken cancellationToken)
    {
        var patient = await patients.GetByIdAsync(request.PatientId, cancellationToken)
                      ?? throw new NotFoundException(OrthoticRules.PatientNotFoundMessage(request.PatientId));
        PatientRules.EnsureCanChange(patient);

        var scope = request.Actor.Teams;
        Guid teamId;
        if (request.TeamId is { } chosen)
        {
            if (!scope.IsSystem && !scope.IsMember(chosen))
                throw Invalid(nameof(request.TeamId), OrthoticRules.NotYourTeamMessage);
            teamId = chosen;
        }
        else
        {
            teamId = scope.DefaultTeamId ?? throw new ConflictException(OrthoticRules.NoTeamMessage);
        }

        if (request.MadeOn > UkTime.Today(timeProvider))
            throw Invalid(nameof(request.MadeOn), OrthoticRules.MadeOnFutureMessage);

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var orthotic = new CustomOrthotic
        {
            Id = Guid.NewGuid(),
            PatientId = patient.Id,
            TeamId = teamId,
            Name = request.Name.Trim(),
            MadeOn = request.MadeOn,
            Status = PathwayEnums.Parse<OrthoticStatus>(request.Status),
            CreatedByUserId = request.Actor.UserId,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
        };

        await repository.AddAsync(
            orthotic,
            activityLog.Entry(ActivityAction.PatientUpdated, patient.Id, new { fields = new[] { OrthoticRules.ActivityField }, orthoticId = orthotic.Id }),
            cancellationToken);

        // For the response: read back with its team's name.
        var saved = await repository.GetByIdAsync(orthotic.Id, cancellationToken) ?? orthotic;
        var usernames = await identity.GetUsernamesByIdAsync([orthotic.CreatedByUserId], cancellationToken);
        return OrthoticMapper.ToResponse(saved, usernames);
    }

    private static ValidationException Invalid(string property, string message) => new([new ValidationFailure(property, message)]);
}
