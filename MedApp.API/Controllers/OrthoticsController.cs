using MedApp.API.Common.Authentication;
using MedApp.Application.Common.Identity;
using MedApp.Application.Orthotics.Commands.RecordOrthotic;
using MedApp.Application.Orthotics.Queries.GetOrthotic;
using MedApp.Application.Orthotics.Queries.GetPatientOrthotics;
using MedApp.Contracts.Orthotics;
using MediatR;
using Microsoft.AspNetCore.Mvc;

namespace MedApp.API.Controllers;

/// <summary>
/// A patient's custom orthotics: each belongs to the team that made it (the team walls: another team's is left out of
/// the list, and a 404 by ID), read by anyone who sees patients, recorded by a clinician of one of their own teams.
/// MedApp records what the clinician states; it never prescribes or assesses one.
/// </summary>
[ApiController]
[Route("api/patients")]
[Tags("Custom orthotics")]
public sealed class OrthoticsController(IMediator mediator) : ControllerBase
{
    /// <summary>The patient's orthotics that the caller's teams may see, newest made first. Recorded as viewing the patient.</summary>
    [HttpGet("{id:guid}/orthotics")]
    [RequirePermission(Permission.ViewPatients)]
    [ProducesResponseType(typeof(IReadOnlyList<OrthoticResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetPatientOrthotics(Guid id, CancellationToken ct) =>
        Ok(await mediator.Send(new GetPatientOrthoticsQuery(id, User.ToPathwayActor()), ct));

    /// <summary>One orthotic, for its page. Recorded as viewing the patient, with the orthotic's ID.</summary>
    [HttpGet("{id:guid}/orthotics/{orthoticId:guid}")]
    [RequirePermission(Permission.ViewPatients)]
    [ProducesResponseType(typeof(OrthoticResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetOrthotic(Guid id, Guid orthoticId, CancellationToken ct) =>
        Ok(await mediator.Send(new GetOrthoticQuery(id, orthoticId, User.ToPathwayActor()), ct));

    /// <summary>
    /// Records an orthotic made by one of the caller's teams (their first, if none is named). Refused for a restricted
    /// or anonymised record (409).
    /// </summary>
    [HttpPost("{id:guid}/orthotics")]
    [RequirePermission(Permission.WorkPathways)]
    [ProducesResponseType(typeof(OrthoticResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> RecordOrthotic(Guid id, [FromBody] RecordOrthoticRequest request, CancellationToken ct)
    {
        var orthotic = await mediator.Send(new RecordOrthoticCommand(
            id, request.Name, request.MadeOn, request.Status, request.TeamId, User.ToPathwayActor()), ct);

        return Created($"/api/patients/{id}/orthotics/{orthotic.Id}", orthotic);
    }
}
