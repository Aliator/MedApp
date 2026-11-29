using FluentAssertions;
using MedApp.Application.Calendar.Common;
using MedApp.Application.Common.Identity;
using MedApp.DevMcp.DemoData;
using MedApp.Domain.Patients;
using MedApp.Domain.Teams;
using static MedApp.UnitTests.Common.Constants.DemoDataTestConstants;

namespace MedApp.UnitTests.Tools.DemoData;

/// <summary>The demo data's people, patients and moments: the light demo's, synthetic, and kept to the rules.</summary>
[TestFixture]
public sealed class DemoReferenceDataTests
{
    [Test]
    public void People_AreTheLightDemosClinic_WithTheirRolesAndTeams()
    {
        var people = DemoPeople.Roster();

        people.Select(p => (p.Username, p.FullName, string.Join("+", p.Roles.Select(r => r.Name)))).Should().Equal(
            ("admin", "Centre administrator", "Admin"),
            ("n.thornbury", "Nadia Thornbury", "Clinician"),
            ("r.aldous", "Ravi Aldous", "Lab+Pathologist"),
            ("j.whitlock", "Jo Whitlock", "Manager"),
            ("b.sandiford", "Bea Sandiford", "Nurse"),
            ("h.marsh", "Hannah Marsh", "Booking"),
            ("t.hallworth", "Tom Hallworth", "Clinician"),
            ("s.varma", "Saira Varma", "Clinician"),
            ("c.ferrand", "Clara Ferrand", "Nurse"),
            ("m.castell", "Mia Castell", "Clinician"));
        DemoPeople.Thornbury.Teams.Should().Equal((DemoPeople.Dermatology, TeamMemberRole.ClinicAdmin));
        DemoPeople.Varma.Teams.Should().Equal((DemoPeople.EyeClinic, TeamMemberRole.ClinicAdmin));
        DemoPeople.Varma.JobTitle.Should().Be("Consultant ophthalmologist");
        DemoPeople.Ferrand.Teams.Should().Equal((DemoPeople.EyeClinic, TeamMemberRole.Member));
        DemoPeople.Ferrand.JobTitle.Should().Be("Ophthalmic nurse");
        DemoPeople.Castell.Teams.Should().Equal((DemoPeople.LowerLimb, TeamMemberRole.ClinicAdmin));
        DemoPeople.Castell.JobTitle.Should().Be("Clinical lead podiatrist");
        foreach (var everyClinic in new[] { DemoPeople.Whitlock, DemoPeople.Marsh })
            everyClinic.Teams.Should().Equal(
                [(DemoPeople.Dermatology, TeamMemberRole.Member), (DemoPeople.EyeClinic, TeamMemberRole.Member), (DemoPeople.LowerLimb, TeamMemberRole.Member)],
                "the team walls need them in every clinic to assign, book and register their work");
        DemoPeople.Aldous.Teams.Should().Equal((Team.LabName, TeamMemberRole.Member));
        DemoPeople.Admin.Teams.Should().BeEmpty("an admin is in no team, and read only");
    }

    [Test]
    public void People_HaveTheirOwnDocumentationRangeAddresses() =>
        DemoPeople.Roster().Select(p => p.IpAddress).Should().OnlyHaveUniqueItems().And.OnlyContain(ip => ip.StartsWith("192.0.2."));

    [Test]
    public void People_NeverHoldTheRoleFromBeforeRoles()
    {
        DemoPeople.Roster().SelectMany(p => p.Roles).Should().NotContain(StandardRoles.AllStaffBeforeRoles);
    }

    [Test]
    public void People_ActAsTheirSessionWould_WithinTheirTeams()
    {
        var people = DemoPeople.Roster();
        var teams = new Dictionary<string, Guid>
        {
            [Team.LabName] = Team.LabId, [DemoPeople.Dermatology] = Guid.NewGuid(), [DemoPeople.EyeClinic] = Guid.NewGuid(), [DemoPeople.LowerLimb] = Guid.NewGuid(),
        };
        var dermatology = teams[DemoPeople.Dermatology];
        foreach (var person in people)
        {
            person.Id = Guid.NewGuid();
            person.TeamIds.AddRange(person.Teams.Select(t => teams[t.Team]));
        }

        DemoPeople.Admin.Actor.Has(Permission.WorkPathways).Should().BeFalse("admins are read only");
        DemoPeople.Admin.Actor.Teams.SeesAllTeams.Should().BeTrue();
        DemoPeople.Admin.Actor.Teams.IsSystem.Should().BeFalse("the seed works as people, never as the system");
        DemoPeople.Thornbury.Actor.Teams.TeamIds.Should().Equal(dermatology);
        DemoPeople.Thornbury.Actor.Teams.SeesAllTeams.Should().BeFalse();
        DemoPeople.Aldous.Actor.Has(Permission.AuthoriseLabReports).Should().BeTrue();
        DemoPeople.Aldous.Actor.Has(Permission.ProcessSpecimens).Should().BeTrue();
        DemoPeople.Whitlock.Actor.Has(Permission.AssignPathways).Should().BeTrue();
        DemoPeople.Varma.Actor.Teams.TeamIds.Should().Equal(teams[DemoPeople.EyeClinic]);
        DemoPeople.Varma.Actor.Has(Permission.TriageReferrals).Should().BeTrue("she triages the Eye clinic's referrals");
        DemoPeople.Varma.Actor.Has(Permission.AssignPathways).Should().BeFalse("the service manager assigns, as for Dermatology");
        DemoPeople.Castell.Actor.Teams.TeamIds.Should().Equal(teams[DemoPeople.LowerLimb]);
        people.Where(p => !p.IsAdmin).Should().OnlyContain(p => p.Actor.Has(Permission.UseApp));
    }

    [Test]
    public void Patients_HaveUniqueNames_AndValidNhsNumbersFromThe999RangeOnly()
    {
        var numbers = DemoPatients.NhsNumbers.ToList();

        numbers.Should().HaveCount(20).And.OnlyHaveUniqueItems();
        numbers.Should().OnlyContain(n => n.StartsWith("999") && NhsNumbers.IsValid(n));
        DemoPatients.All.Select(p => p.Name).Should().OnlyHaveUniqueItems();
    }

    [Test]
    public void Patients_IncludeTheEyeClinics_WithTheirSpecsNhsNumbers()
    {
        DemoPatients.All.SkipLast(1).TakeLast(4).Select(p => (p.Name, p.DateOfBirth, p.NhsNumber, p.House)).Should().Equal(
            (DemoPatients.EdithMarlow, new DateOnly(1944, 6, 17), "9991060006", 26),
            (DemoPatients.FreyaTolland, new DateOnly(1992, 2, 11), "9991061371", 27),
            (DemoPatients.HamishDewar, new DateOnly(1950, 9, 3), "9991062742", 28),
            (DemoPatients.RuthPenhaligon, new DateOnly(1966, 12, 29), "9991064117", 29));
        DemoPatients.All.Single(p => p.Name == DemoPatients.RuthPenhaligon).Practice.Should().Be(DemoSetup.ExampleLane);
    }

    [Test]
    public void Patients_IncludeLowerLimbBiomechanics_WithItsSpecsNhsNumber() =>
        DemoPatients.All.Where(p => p.Name == DemoPatients.JoelBrannock).Select(p => (p.DateOfBirth, p.NhsNumber, p.House, p.Practice))
            .Should().Equal((new DateOnly(1985, 4, 23), "9991065008", 30, (string?)null));

    [Test]
    public void Timeline_Ago_IsAUkTimeOnADayBeforeToday()
    {
        var timeline = new DemoTimeline(Now);

        timeline.Today.Should().Be(Thursday);
        timeline.ThisMonday.Should().Be(Monday);
        UkTime.DateOf(timeline.Ago(3, 14, 10)).Should().Be(Thursday.AddDays(-3));
        UkTime.TimeOf(timeline.Ago(3, 14, 10)).Should().Be(new TimeOnly(14, 10));
    }

    [TestCase(1, "2026-11-20")]
    [TestCase(2, "2026-11-21")]
    [TestCase(3, "2026-11-22")]
    public void Timeline_OpenDayAhead_CountsTheWeekendToo(int n, string expected) =>
        new DemoTimeline(Now).OpenDayAhead(n).Should().Be(DateOnly.Parse(expected));

    [Test]
    public void Timeline_OpenDays_SkipTheClosedBankHolidays()
    {
        var timeline = new DemoTimeline(ChristmasEve);

        timeline.OpenDayAhead(1).Should().Be(new DateOnly(2026, 12, 27));
        timeline.OpenDaysFromToday(2).Should().Equal(new DateOnly(2026, 12, 24), new DateOnly(2026, 12, 27));
    }

    [Test]
    public void Timeline_OpenDayBack_IsThatDay_EvenAtAWeekend() =>
        new DemoTimeline(SaturdayMorning).OpenDayBack(0).Should().Be(new DateOnly(2026, 11, 14));

    [Test]
    public void Timeline_OpenDayBack_MovesOffAClosedDay() =>
        new DemoTimeline(ChristmasEve.AddDays(1)).OpenDayBack(0).Should().Be(new DateOnly(2026, 12, 24));

    [Test]
    public void Timeline_IsOpen_EveryDayOfTheWeek_ButTheClosedDays()
    {
        var timeline = new DemoTimeline(Now);

        Enumerable.Range(0, 7).Select(d => timeline.ThisWeek(d)).Should().OnlyContain(date => timeline.IsOpen(date));
        timeline.IsOpen(new DateOnly(2026, 12, 25)).Should().BeFalse();
    }

    [TestCase("2026-11-19T09:40:00Z", "2026-11-19")]
    [TestCase("2026-11-16T07:00:00Z", "2026-11-15")]
    [TestCase("2026-11-14T11:00:00Z", "2026-11-14")]
    [TestCase("2026-12-25T16:30:00Z", "2026-12-24")]
    public void Timeline_LastPast_IsOverBeforeNow_OnAnOpenDay(string now, string expected)
    {
        var timeline = new DemoTimeline(DateTime.Parse(now).ToUniversalTime());

        var visit = timeline.LastPast(9, 0, 15);

        UkTime.DateOf(visit).Should().Be(DateOnly.Parse(expected));
        visit.AddMinutes(15).Should().BeBefore(timeline.NowUtc);
    }

    [Test]
    public void VisitTimes_TryTheTimeAskedFirst_ThenLaterThenEarlier_OnTheSameDay()
    {
        var start = DemoTimeline.At(Thursday.AddDays(-1), 11, 0);

        var times = DemoReplay.VisitTimes(Now, start, 30, start.AddDays(-2)).ToList();

        times.Take(3).Should().Equal(start, start.AddMinutes(15), start.AddMinutes(30));
        times.IndexOf(start.AddMinutes(-15)).Should().BeGreaterThan(times.IndexOf(DemoTimeline.At(Thursday.AddDays(-1), 23, 0)));
        times.Should().OnlyContain(at => UkTime.DateOf(at) == Thursday.AddDays(-1)).And.OnlyHaveUniqueItems();
    }

    [Test]
    public void VisitTimes_KeepAPastVisitInThePast_AndOneAheadAhead_NeverBeforeItWasBooked()
    {
        var past = DemoTimeline.At(Thursday, 9, 0);
        var ahead = DemoTimeline.At(Thursday, 10, 0);

        DemoReplay.VisitTimes(Now, past, 15, past.AddDays(-1)).Skip(1)
            .Should().NotBeEmpty().And.OnlyContain(at => at.AddMinutes(15) <= Now.AddMinutes(-10));
        DemoReplay.VisitTimes(Now, ahead, 30, ahead.AddDays(-1))
            .Should().NotBeEmpty().And.OnlyContain(at => at > Now);
        DemoReplay.VisitTimes(Now, ahead, 30, ahead.AddMinutes(-10))
            .Should().OnlyContain(at => at > ahead.AddMinutes(-10));
    }

    [Test]
    public void Timeline_Past_KeepsTodayInThePast()
    {
        var timeline = new DemoTimeline(MondayEarly);

        timeline.Past(timeline.Ago(0, 15, 0)).Should().BeBefore(timeline.NowUtc);
        timeline.Past(timeline.Ago(1, 15, 0)).Should().Be(timeline.Ago(1, 15, 0));
    }
}
