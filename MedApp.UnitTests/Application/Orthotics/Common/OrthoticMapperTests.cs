using FluentAssertions;
using MedApp.Application.Orthotics.Common;
using MedApp.Domain.Orthotics;
using MedApp.Domain.Teams;

namespace MedApp.UnitTests.Application.Orthotics.Common;

[TestFixture]
public sealed class OrthoticMapperTests
{
    private static readonly Guid UserId = Guid.Parse("0000000a-0000-0000-0000-0000000000e1");
    private static readonly Guid TeamId = Guid.Parse("0000005c-0000-0000-0000-0000000000e1");

    private static CustomOrthotic Orthotic(OrthoticStatus status = OrthoticStatus.BeingMade) => new()
    {
        Id = Guid.Parse("000000da-0000-4000-8000-000000000001"),
        PatientId = Guid.Parse("000000aa-0000-4000-8000-000000000001"),
        TeamId = TeamId,
        Team = new Team { Id = TeamId, Name = "Lower limb biomechanics" },
        Name = "Synthetic three-quarter insole",
        MadeOn = new DateOnly(2026, 11, 2),
        Status = status,
        CreatedByUserId = UserId,
        CreatedAtUtc = new DateTime(2026, 11, 2, 10, 0, 0, DateTimeKind.Utc),
        UpdatedAtUtc = new DateTime(2026, 11, 3, 10, 0, 0, DateTimeKind.Utc),
    };

    [Test]
    public void ToResponse_CopiesEveryField_WithTheTeamsNameAndTheRecordersUsername()
    {
        var orthotic = Orthotic();

        var response = OrthoticMapper.ToResponse(orthotic, new Dictionary<Guid, string> { [UserId] = "m.castell" });

        response.Should().BeEquivalentTo(new
        {
            orthotic.Id, orthotic.PatientId, orthotic.Name, orthotic.MadeOn, Status = "BeingMade", TeamId,
            TeamName = "Lower limb biomechanics", CreatedByUsername = "m.castell", orthotic.CreatedAtUtc, orthotic.UpdatedAtUtc,
        });
    }

    [TestCase(OrthoticStatus.BeingMade, "BeingMade")]
    [TestCase(OrthoticStatus.InUse, "InUse")]
    [TestCase(OrthoticStatus.Replaced, "Replaced")]
    public void ToResponse_GivesTheStatusByName(OrthoticStatus status, string name) =>
        OrthoticMapper.ToResponse(Orthotic(status), new Dictionary<Guid, string>()).Status.Should().Be(name);

    [Test]
    public void ToResponse_AGoneAccount_HasNoUsername()
    {
        OrthoticMapper.ToResponse(Orthotic(), new Dictionary<Guid, string>()).CreatedByUsername.Should().BeNull();
    }
}
