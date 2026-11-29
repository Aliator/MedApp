using System.Diagnostics;
using FluentAssertions;
using MedApp.Browser.Hosting;
using MedApp.Browser.Infrastructure;
using MedApp.DevMcp.DemoData;
using MedApp.Infrastructure.Data;
using NUnit.Framework;

namespace MedApp.Browser.Tests;

/// <summary>
/// The full demo's data (<see cref="DemoDataSeeder"/>, which <c>tools/MedApp.BrowserDb</c> runs every night for the
/// browser demo) seeds at any moment: its story is told relative to "now", so a day of the week, a weekend, a bank
/// holiday, the clocks changing or a late hour once put two of its visits on the same person (the nightly build of
/// Wednesday 25 November 2026). Each moment seeds a new SQLite database of its own, in memory, as the build does, through
/// the app's handlers, which refuse a clash. About 5 seconds a moment; the year's sweep is run by hand.
/// </summary>
[TestFixture]
public sealed class DemoSeedMomentTests
{
    /// <summary>
    /// The failed nightly build, every day of a week at three times (so each day of the week, early, midday and late,
    /// the late one the next day in UK time in summer), and the awkward days: the centre's closed days at Christmas and
    /// New Year, the clocks going forward and back, and a summer midnight.
    /// </summary>
    public static IEnumerable<TestCaseData> Moments()
    {
        yield return Moment(new DateTime(2026, 11, 25, 12, 45, 0), "the failed nightly build");
        var monday = new DateOnly(2026, 11, 30);
        for (var day = 0; day < 7; day++)
            foreach (var time in new[] { new TimeOnly(0, 30), new TimeOnly(12, 45), new TimeOnly(22, 50) })
                yield return Moment(monday.AddDays(day).ToDateTime(time), "a week");

        DateOnly[] awkward =
        [
            new(2026, 12, 24), new(2026, 12, 25), new(2026, 12, 26), new(2026, 12, 28), new(2027, 1, 1), new(2027, 1, 4),
            new(2027, 3, 28), new(2027, 3, 29), new(2027, 10, 31), new(2027, 11, 1),
        ];
        foreach (var date in awkward)
            foreach (var time in new[] { new TimeOnly(7, 0), new TimeOnly(16, 30) })
                yield return Moment(date.ToDateTime(time), "an awkward day");
        yield return Moment(new DateTime(2027, 6, 30, 23, 30, 0), "after midnight in UK summer time");
    }

    /// <summary>Every day of a year, at a time that moves through the day (run by hand after a change to the story).</summary>
    public static IEnumerable<TestCaseData> Year()
    {
        TimeOnly[] times = [new(0, 30), new(8, 0), new(12, 45), new(17, 30), new(23, 30)];
        var first = new DateOnly(2026, 11, 29);
        for (var day = 0; day < 366; day++)
            yield return new TestCaseData(DateTime.SpecifyKind(first.AddDays(day).ToDateTime(times[day % times.Length]), DateTimeKind.Utc))
                .SetName($"Seed_InYear_{first.AddDays(day):yyyy-MM-dd}_{times[day % times.Length]:HHmm}Z");
    }

    private static TestCaseData Moment(DateTime utc, string why) =>
        new TestCaseData(DateTime.SpecifyKind(utc, DateTimeKind.Utc)).SetName($"Seed_At_{utc:yyyy-MM-dd_HHmm}Z ({why})");

    [TestCaseSource(nameof(Moments))]
    public Task Seed_AtMoment_LoadsTheWholeStory(DateTime now) => SeedAsync(now);

    [Explicit("A year of moments, about half an hour: run by hand after a change to the demo's story.")]
    [TestCaseSource(nameof(Year))]
    public Task Seed_EveryDayOfAYear_LoadsTheWholeStory(DateTime now) => SeedAsync(now);

    private static async Task SeedAsync(DateTime now)
    {
        // In memory, shared by the seed's connections while this one keeps it open: as the build's file, without the disk.
        var database = new BrowserDatabase($"file:demo-seed-{Guid.NewGuid():N}?mode=memory&cache=shared");
        await using var keepOpen = database.Open();

        await using (var services = new ServiceCollection().AddBrowserBackend(database).BuildServiceProvider())
        await using (var scope = services.CreateAsyncScope())
            await BrowserBackend.CreateAsync(scope.ServiceProvider.GetRequiredService<MedAppDbContext>(), CancellationToken.None);

        var timer = Stopwatch.StartNew();
        Dictionary<string, object?> summary;
        await using (var seed = new SeedServices(now, services => services.AddBrowserBackend(
                         database, new Dictionary<string, string?> { ["Email:LinkBaseUrl"] = SeedServices.LinkBaseUrl })))
            summary = await DemoDataSeeder.SeedAsync(seed, new DemoSeedOptions(2026, now, []), wipe: false, filesSkipped: null, CancellationToken.None);

        await TestContext.Out.WriteLineAsync($"Seeded in {timer.Elapsed.TotalSeconds:0.0} s");
        summary["tour"].Should().NotBeNull();
    }
}
