using FluentAssertions;
using MedApp.DevMcp.DemoData;
using NUnit.Framework;

namespace MedApp.UnitTests.Tools.DemoData;

[TestFixture]
public sealed class DemoTimelineTests
{
    /// <summary>Every day is a working day in the demo: seeded on any day, today is open unless it's a closed day.</summary>
    [TestCase("2026-11-18T10:00:00Z", true)]
    [TestCase("2026-11-21T10:00:00Z", true)]
    [TestCase("2026-11-22T23:30:00Z", true)]
    [TestCase("2026-12-25T10:00:00Z", false)]
    [TestCase("2027-01-01T10:00:00Z", false)]
    public void IsOpen_Today_ByUkDate_IsEveryDayButTheClosedDays(string nowUtc, bool expected)
    {
        var timeline = new DemoTimeline(DateTime.Parse(nowUtc, null, System.Globalization.DateTimeStyles.AdjustToUniversal));

        timeline.IsOpen(timeline.Today).Should().Be(expected);
    }
}
