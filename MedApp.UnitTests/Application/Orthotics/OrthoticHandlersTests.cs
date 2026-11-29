using System.Text.Json;
using FluentAssertions;
using FluentValidation;
using MedApp.Application.Activity.Common;
using MedApp.Application.Common.Exceptions;
using MedApp.Application.Common.Identity;
using MedApp.Application.Common.Teams;
using MedApp.Application.Orthotics.Commands.RecordOrthotic;
using MedApp.Application.Orthotics.Common;
using MedApp.Application.Orthotics.Queries.GetOrthotic;
using MedApp.Application.Orthotics.Queries.GetPatientOrthotics;
using MedApp.Application.Orthotics.Repositories;
using MedApp.Application.Pathways.Common;
using MedApp.Application.Patients.Common;
using MedApp.Application.Patients.Repositories;
using MedApp.Domain.Activity;
using MedApp.Domain.Orthotics;
using MedApp.Domain.Patients;
using MedApp.Domain.Teams;
using MedApp.UnitTests.Common.Constants;
using MedApp.UnitTests.Common.Fixtures;
using Moq;
using static MedApp.UnitTests.Common.Constants.PathwaysTestConstants;

namespace MedApp.UnitTests.Application.Orthotics;

/// <summary>
/// Custom orthotics: recorded by a clinician for one of their own teams (never for a restricted or anonymised record),
/// read by the team that made them (an admin reads every team's), another team's left out of the list and a 404 by ID
/// (recorded), and every read and change in the activity log.
/// </summary>
[TestFixture]
public sealed class OrthoticHandlersTests
{
    private static readonly Guid LowerLimb = Guid.Parse("0000005c-0000-0000-0000-0000000000e1");
    private static readonly Guid Dermatology = Guid.Parse("0000005c-0000-0000-0000-0000000000e2");
    private const string Name = "Synthetic full-length EVA insole";

    private Mock<IPatientRepository> _patients = null!;
    private Mock<IOrthoticRepository> _repository = null!;
    private Mock<IIdentityReadService> _identity = null!;
    private RecordingActivityLog _activity = null!;
    private TeamWallsTestBoundary _walls = null!;
    private Patient _patient = null!;
    private readonly FixedTimeProvider _clock = new(Now);

    [SetUp]
    public void SetUp()
    {
        _patient = PatientsTestConstants.CreateValidPatient();
        _patients = new Mock<IPatientRepository>();
        _patients.Setup(p => p.GetByIdAsync(_patient.Id, It.IsAny<CancellationToken>())).ReturnsAsync(_patient);
        _repository = new Mock<IOrthoticRepository>();
        _identity = new Mock<IIdentityReadService>();
        _identity.Setup(i => i.GetUsernamesByIdAsync(It.IsAny<IEnumerable<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Dictionary<Guid, string> { [Staff.UserId] = Staff.Username });
        _activity = new RecordingActivityLog();
        _walls = new TeamWallsTestBoundary(_activity);
    }

    private static PathwayActor In(params Guid[] teams) => Staff with { Scope = TeamWallsTestBoundary.StaffIn(Staff.UserId, teams) };

    private static PathwayActor AdminViewer => Admin with { Scope = TeamWallsTestBoundary.AdminScope(Admin.UserId) };

    private CustomOrthotic Orthotic(Guid teamId, Guid? patientId = null)
    {
        var orthotic = new CustomOrthotic
        {
            Id = Guid.NewGuid(), PatientId = patientId ?? _patient.Id, TeamId = teamId, Team = new Team { Id = teamId, Name = "Synthetic team" },
            Name = Name, MadeOn = Today.AddDays(-10), Status = OrthoticStatus.InUse, CreatedByUserId = Staff.UserId,
            CreatedAtUtc = Now.AddDays(-10), UpdatedAtUtc = Now.AddDays(-10),
        };
        _repository.Setup(r => r.GetByIdAsync(orthotic.Id, It.IsAny<CancellationToken>())).ReturnsAsync(orthotic);
        return orthotic;
    }

    private RecordOrthoticHandler RecordHandler() => new(_patients.Object, _repository.Object, _identity.Object, _activity, _clock);

    private RecordOrthoticCommand Record(PathwayActor actor, Guid? teamId = null, DateOnly? madeOn = null) =>
        new(_patient.Id, $"  {Name}  ", madeOn ?? Today, "InUse", teamId, actor);

    [Test]
    public async Task Record_ForTheRecordersTeam_SavesItWithItsActivityEntry_NamingNoValues()
    {
        CustomOrthotic? saved = null;
        ActivityEntry? entry = null;
        _repository.Setup(r => r.AddAsync(It.IsAny<CustomOrthotic>(), It.IsAny<ActivityEntry>(), It.IsAny<CancellationToken>()))
            .Callback((CustomOrthotic o, ActivityEntry a, CancellationToken _) => (saved, entry) = (o, a));

        var response = await RecordHandler().Handle(Record(In(LowerLimb)), CancellationToken.None);

        saved.Should().BeEquivalentTo(new
        {
            PatientId = _patient.Id, TeamId = LowerLimb, Name, MadeOn = Today, Status = OrthoticStatus.InUse,
            CreatedByUserId = Staff.UserId, CreatedAtUtc = Now, UpdatedAtUtc = Now,
        });
        response.Should().BeEquivalentTo(new { saved!.Id, Name, Status = "InUse", TeamId = LowerLimb, CreatedByUsername = Staff.Username });
        entry!.Action.Should().Be(ActivityAction.PatientUpdated);
        entry.PatientId.Should().Be(_patient.Id);
        entry.Details.Should().Contain(OrthoticRules.ActivityField).And.Contain(saved.Id.ToString()).And.NotContain("EVA");
    }

    [Test]
    public async Task Record_WithoutATeam_TakesTheRecordersFirst()
    {
        CustomOrthotic? saved = null;
        _repository.Setup(r => r.AddAsync(It.IsAny<CustomOrthotic>(), It.IsAny<ActivityEntry>(), It.IsAny<CancellationToken>()))
            .Callback((CustomOrthotic o, ActivityEntry _, CancellationToken _) => saved = o);

        await RecordHandler().Handle(Record(In(Dermatology, LowerLimb)), CancellationToken.None);

        saved!.TeamId.Should().Be(new[] { Dermatology, LowerLimb }.Min());
    }

    [Test]
    public async Task Record_ForAnotherTeam_Is400()
    {
        var act = () => RecordHandler().Handle(Record(In(LowerLimb), Dermatology), CancellationToken.None);

        (await act.Should().ThrowAsync<ValidationException>()).Which.Errors.Should().ContainSingle(e => e.PropertyName == "TeamId");
        _repository.VerifyNoOtherCalls();
    }

    [Test]
    public async Task Record_ByNobodyInATeam_Is409()
    {
        var act = () => RecordHandler().Handle(Record(In()), CancellationToken.None);

        await act.Should().ThrowAsync<ConflictException>().WithMessage(OrthoticRules.NoTeamMessage);
    }

    [Test]
    public async Task Record_MadeInTheFuture_Is400()
    {
        var act = () => RecordHandler().Handle(Record(In(LowerLimb), madeOn: Today.AddDays(1)), CancellationToken.None);

        (await act.Should().ThrowAsync<ValidationException>()).Which.Errors.Should().ContainSingle(e => e.PropertyName == "MadeOn");
    }

    [Test]
    public async Task Record_ForARestrictedOrAnonymisedRecord_Is409()
    {
        _patient.RestrictedAtUtc = Now.AddDays(-1);
        var restricted = () => RecordHandler().Handle(Record(In(LowerLimb)), CancellationToken.None);
        await restricted.Should().ThrowAsync<ConflictException>().WithMessage(PatientRules.RestrictedMessage);

        _patient.RestrictedAtUtc = null;
        _patient.AnonymisedAtUtc = Now.AddDays(-1);
        var anonymised = () => RecordHandler().Handle(Record(In(LowerLimb)), CancellationToken.None);
        await anonymised.Should().ThrowAsync<ConflictException>().WithMessage(PatientRules.AnonymisedMessage);

        _repository.Verify(r => r.AddAsync(It.IsAny<CustomOrthotic>(), It.IsAny<ActivityEntry>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task Record_ForAnUnknownPatient_Is404()
    {
        var act = () => RecordHandler().Handle(Record(In(LowerLimb)) with { PatientId = Guid.NewGuid() }, CancellationToken.None);

        await act.Should().ThrowAsync<NotFoundException>();
    }

    [TestCase("", "2026-06-01", "InUse", "Name")]
    [TestCase("Insole", "2026-06-01", "Worn out", "Status")]
    [TestCase("Insole", "2026-06-01", "1", "Status")]
    [TestCase("Insole", "0001-01-01", "InUse", "MadeOn")]
    public void Validator_RefusesWhatTheApiRefuses(string name, string madeOn, string status, string field)
    {
        var result = new RecordOrthoticValidator().Validate(new RecordOrthoticCommand(_patient.Id, name, DateOnly.Parse(madeOn), status, null, Staff));

        result.Errors.Should().Contain(e => e.PropertyName == field);
    }

    [Test]
    public void Validator_RefusesANameTooLong_AndTakesEveryStatusByName()
    {
        var validator = new RecordOrthoticValidator();
        validator.Validate(new RecordOrthoticCommand(_patient.Id, new string('x', CustomOrthotic.MaxNameLength + 1), Today, "InUse", null, Staff))
            .Errors.Should().ContainSingle(e => e.PropertyName == "Name");
        foreach (var status in Enum.GetNames<OrthoticStatus>())
            validator.Validate(new RecordOrthoticCommand(_patient.Id, Name, Today, status, null, Staff)).IsValid.Should().BeTrue(status);
    }

    [Test]
    public async Task List_GivesWhatTheRepositoryFindsForTheViewersScope_AndRecordsTheView()
    {
        var viewer = In(LowerLimb);
        var mine = Orthotic(LowerLimb);
        _repository.Setup(r => r.GetForPatientAsync(_patient.Id, viewer.Teams, It.IsAny<CancellationToken>())).ReturnsAsync([mine]);
        var handler = new GetPatientOrthoticsHandler(_patients.Object, _repository.Object, _identity.Object, _activity);

        var list = await handler.Handle(new GetPatientOrthoticsQuery(_patient.Id, viewer), CancellationToken.None);

        list.Should().ContainSingle().Which.Id.Should().Be(mine.Id);
        var (action, patientIds, pathwayId) = _activity.Views.Should().ContainSingle().Subject;
        (action, pathwayId).Should().Be((ActivityAction.PatientViewed, (Guid?)null));
        patientIds.Should().Equal(_patient.Id);
    }

    [Test]
    public async Task List_ForAnUnknownPatient_Is404()
    {
        var handler = new GetPatientOrthoticsHandler(_patients.Object, _repository.Object, _identity.Object, _activity);

        var act = () => handler.Handle(new GetPatientOrthoticsQuery(Guid.NewGuid(), In(LowerLimb)), CancellationToken.None);

        await act.Should().ThrowAsync<NotFoundException>();
        _activity.Views.Should().BeEmpty();
    }

    [Test]
    public void List_TheWallsRule_LeavesOutAnotherTeamsOrthotics_ButNotForAnAdmin()
    {
        var orthotics = new[] { Orthotic(LowerLimb), Orthotic(Dermatology) };
        IEnumerable<CustomOrthotic> Seen(TeamScope scope) =>
            orthotics.Where(TeamAccess.ByTeam<CustomOrthotic>(scope, o => o.TeamId).Compile());

        Seen(In(LowerLimb).Teams).Select(o => o.TeamId).Should().Equal(LowerLimb);
        Seen(AdminViewer.Teams).Should().HaveCount(2);
    }

    [Test]
    public async Task Get_TheTeamsOwn_RecordsAViewNamingTheOrthotic()
    {
        var orthotic = Orthotic(LowerLimb);
        var handler = new GetOrthoticHandler(_repository.Object, _walls.Boundary, _identity.Object, _activity);

        var response = await handler.Handle(new GetOrthoticQuery(_patient.Id, orthotic.Id, In(LowerLimb)), CancellationToken.None);

        response.Id.Should().Be(orthotic.Id);
        var (action, patientId, details) = _activity.SingleViews.Should().ContainSingle().Subject;
        (action, patientId).Should().Be((ActivityAction.PatientViewed, _patient.Id));
        JsonDocument.Parse(details).RootElement.GetProperty("orthoticId").GetGuid().Should().Be(orthotic.Id);
    }

    [Test]
    public async Task Get_AnotherTeamsOrthotic_Is404_AndRecordsTheRefusal()
    {
        var orthotic = Orthotic(Dermatology);
        var handler = new GetOrthoticHandler(_repository.Object, _walls.Boundary, _identity.Object, _activity);

        var act = () => handler.Handle(new GetOrthoticQuery(_patient.Id, orthotic.Id, In(LowerLimb)), CancellationToken.None);

        await act.Should().ThrowAsync<NotFoundException>().WithMessage(OrthoticRules.NotFoundMessage(orthotic.Id));
        _walls.ShouldHaveRefused(OrthoticRules.TeamWallTarget, orthotic.Id);
        _activity.SingleViews.Should().BeEmpty();
    }

    [Test]
    public async Task Get_AnAdmin_ReadsAnyTeams()
    {
        var orthotic = Orthotic(Dermatology);
        var handler = new GetOrthoticHandler(_repository.Object, _walls.Boundary, _identity.Object, _activity);

        var response = await handler.Handle(new GetOrthoticQuery(_patient.Id, orthotic.Id, AdminViewer), CancellationToken.None);

        response.TeamId.Should().Be(Dermatology);
    }

    [Test]
    public async Task Get_UnderAnotherPatient_Is404()
    {
        var orthotic = Orthotic(LowerLimb, patientId: Guid.NewGuid());
        var handler = new GetOrthoticHandler(_repository.Object, _walls.Boundary, _identity.Object, _activity);

        var act = () => handler.Handle(new GetOrthoticQuery(_patient.Id, orthotic.Id, In(LowerLimb)), CancellationToken.None);

        await act.Should().ThrowAsync<NotFoundException>();
    }

    [Test]
    public void Anonymiser_ReplacesTheName_KeepingTheDateStatusAndTeam()
    {
        var orthotic = Orthotic(LowerLimb);
        var record = PrivacyTestConstants.CreateRecord(_patient) with { Orthotics = [orthotic] };

        PatientAnonymiser.Apply(record, Now, new ActivityActor(Admin.UserId, Admin.Username, null));

        orthotic.Should().BeEquivalentTo(new
        {
            Name = PatientAnonymiser.RemovedText, MadeOn = Today.AddDays(-10), Status = OrthoticStatus.InUse, TeamId = LowerLimb,
        });
    }

    [Test]
    public void Export_ListsOrthotics_WithStaffByUsername()
    {
        var orthotic = Orthotic(LowerLimb);
        var record = PrivacyTestConstants.CreateRecord(_patient) with { Orthotics = [orthotic] };

        var export = PatientExportMapper.ToResponse(record, new Dictionary<Guid, string> { [Staff.UserId] = Staff.Username }, Now, "exporter");

        export.Orthotics.Should().ContainSingle().Which.Should().BeEquivalentTo(new
        {
            orthotic.Id, Name, MadeOn = Today.AddDays(-10), Status = "InUse", TeamName = "Synthetic team", RecordedBy = Staff.Username,
        });
        PatientExportMapper.UserIds(record).Should().Contain(Staff.UserId);
    }
}
