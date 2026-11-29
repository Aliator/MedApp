using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using MedApp.Application.Patients.Common;
using MedApp.Contracts.Orthotics;
using MedApp.Contracts.Patients.Requests;
using MedApp.Contracts.Patients.Responses;
using MedApp.Contracts.Teams.Requests;
using MedApp.Contracts.Teams.Responses;
using MedApp.IntegrationTests.Common;

namespace MedApp.IntegrationTests.Orthotics;

/// <summary>
/// Custom orthotics through the API against SQL Server: recorded by a clinician for their own team, the team walls in
/// SQL (another team's left out of the list, a 404 by ID; an admin reads every team's), refused for a restricted record,
/// and covered by the export and anonymisation (<c>PatientRecordRepository</c>).
/// </summary>
[TestFixture]
public sealed class OrthoticTests : IntegrationTest
{
    private const string Name = "Synthetic three-quarter EVA insole";

    private static string OrthoticsUrl(Guid patientId) => $"/api/patients/{patientId}/orthotics";

    private static async Task<Guid> CreateTeamAsync(HttpClient admin, string name) =>
        (await (await admin.PostAsJsonAsync("/api/teams", new CreateTeamRequest { Name = UniqueName(name) }))
            .ReadAsAsync<TeamResponse>(HttpStatusCode.Created)).Id;

    private static async Task<OrthoticResponse> RecordAsync(HttpClient client, Guid patientId, string name = Name, string status = "InUse") =>
        await (await client.PostAsJsonAsync(OrthoticsUrl(patientId), new RecordOrthoticRequest
        {
            Name = name, MadeOn = UkToday.AddDays(-3), Status = status,
        })).ReadAsAsync<OrthoticResponse>(HttpStatusCode.Created);

    [Test]
    public async Task Orthotics_FollowTheTeamWalls_AndAnAdminReadsThemAll()
    {
        var admin = await SignInAsAdminAsync();
        var teamA = await CreateTeamAsync(admin, "Orthotics A");
        var teamB = await CreateTeamAsync(admin, "Orthotics B");
        var a = await CreateClinicStaffAsync(teamA);
        var b = await CreateClinicStaffAsync(teamB);
        var patient = await CreatePatientAsync(admin);

        var made = await RecordAsync(a.Client, patient.Id);
        made.Should().BeEquivalentTo(new { Name, TeamId = teamA, Status = "InUse", CreatedByUsername = a.Username, PatientId = patient.Id });

        var mine = await (await a.Client.GetAsync(OrthoticsUrl(patient.Id))).ReadAsAsync<List<OrthoticResponse>>();
        mine.Should().ContainSingle().Which.Id.Should().Be(made.Id);
        (await (await a.Client.GetAsync($"{OrthoticsUrl(patient.Id)}/{made.Id}")).ReadAsAsync<OrthoticResponse>()).Name.Should().Be(Name);

        // Team B: left out of the list, and a 404 by ID, as a missing one.
        (await (await b.Client.GetAsync(OrthoticsUrl(patient.Id))).ReadAsAsync<List<OrthoticResponse>>()).Should().BeEmpty();
        (await b.Client.GetAsync($"{OrthoticsUrl(patient.Id)}/{made.Id}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        // Recording for another team is refused; for their own, it's theirs.
        (await b.Client.PostAsJsonAsync(OrthoticsUrl(patient.Id), new RecordOrthoticRequest { Name = Name, MadeOn = UkToday, Status = "InUse", TeamId = teamA }))
            .StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await RecordAsync(b.Client, patient.Id, "Synthetic sports insole", "Replaced")).TeamId.Should().Be(teamB);

        // The admin reads both, and can't record one (clinical work: read only).
        (await (await admin.GetAsync(OrthoticsUrl(patient.Id))).ReadAsAsync<List<OrthoticResponse>>()).Should().HaveCount(2);
        (await admin.PostAsJsonAsync(OrthoticsUrl(patient.Id), new RecordOrthoticRequest { Name = Name, MadeOn = UkToday, Status = "InUse" }))
            .StatusCode.Should().Be(HttpStatusCode.Forbidden);
        // Another patient's orthotic isn't found under this one.
        var other = await CreatePatientAsync(admin);
        (await a.Client.GetAsync($"{OrthoticsUrl(other.Id)}/{made.Id}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Test]
    public async Task Orthotics_AreExportedAndAnonymised_AndARestrictedRecordGetsNoNewOne()
    {
        var admin = await SignInAsAdminAsync();
        var staff = await ClinicStaffAsync();
        var patient = await CreatePatientAsync(admin);
        var made = await RecordAsync(staff.Client, patient.Id);

        // A patient with an orthotic can't be deleted.
        (await staff.Client.DeleteAsync($"/api/patients/{patient.Id}")).StatusCode.Should().Be(HttpStatusCode.Conflict);

        var export = await (await admin.GetAsync($"/api/patients/{patient.Id}/export")).ReadAsAsync<PatientExportResponse>();
        export.Orthotics.Should().ContainSingle().Which.Should().BeEquivalentTo(new { made.Id, Name, Status = "InUse", RecordedBy = staff.Username });

        (await admin.PutAsJsonAsync($"/api/patients/{patient.Id}/restriction", new SetPatientFlagRequest { Set = true, Reason = "Synthetic reason" }))
            .StatusCode.Should().Be(HttpStatusCode.OK);
        (await staff.Client.PostAsJsonAsync(OrthoticsUrl(patient.Id), new RecordOrthoticRequest { Name = Name, MadeOn = UkToday, Status = "InUse" }))
            .StatusCode.Should().Be(HttpStatusCode.Conflict);
        (await admin.PutAsJsonAsync($"/api/patients/{patient.Id}/restriction", new SetPatientFlagRequest { Set = false, Reason = "Synthetic reason" }))
            .StatusCode.Should().Be(HttpStatusCode.OK);

        (await admin.PostAsJsonAsync($"/api/patients/{patient.Id}/anonymise", new AnonymisePatientRequest
        {
            Reason = "ErasureRequest", Confirmation = $"{patient.FirstName} {patient.LastName}",
        })).StatusCode.Should().Be(HttpStatusCode.OK);

        var after = await (await staff.Client.GetAsync($"{OrthoticsUrl(patient.Id)}/{made.Id}")).ReadAsAsync<OrthoticResponse>();
        after.Should().BeEquivalentTo(new { Name = PatientAnonymiser.RemovedText, made.MadeOn, Status = "InUse", made.TeamId });
        (await staff.Client.PostAsJsonAsync(OrthoticsUrl(patient.Id), new RecordOrthoticRequest { Name = Name, MadeOn = UkToday, Status = "InUse" }))
            .StatusCode.Should().Be(HttpStatusCode.Conflict);
    }
}
