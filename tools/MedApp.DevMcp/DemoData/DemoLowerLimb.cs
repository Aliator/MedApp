using MedApp.Application.Orthotics.Commands.RecordOrthotic;
using MedApp.Domain.Pathways.PatientPathways;
using static MedApp.DevMcp.DemoData.DemoPatients;
using static MedApp.DevMcp.DemoData.DemoReplay;
using static MedApp.DevMcp.DemoData.DemoSetup;

namespace MedApp.DevMcp.DemoData;

/// <summary>
/// Lower limb biomechanics, as the light demo has it (<c>MedApp.Web/src/demo/lowerLimb.ts</c>, 24 November 2026): its
/// one template, mapped onto the model by <see cref="DemoTemplates"/> as the other clinics' are, and Mia Castell's
/// pathway for Joel Brannock, replayed through the app's handlers as <see cref="DemoStory"/> replays Dermatology's, with
/// his custom orthotics (<see cref="Orthotics"/>, the light demo's <c>ORTHOTICS</c>).
/// </summary>
public static class DemoLowerLimb
{
    public const string LowerLimbAssessment = "Lower limb biomechanics assessment";

    private const string Triage = "Triage";
    private const string Biomechanics = "Biomechanical assessment";
    private const string Casting = "Orthotic casting";
    private const string Fitting = "Orthotic fitting";

    /// <summary>The clinic's template, for <see cref="DemoTemplates"/> (its Triage and final letter are the library's, by name).</summary>
    public static ReviewedClinic Clinic => new(DemoPeople.LowerLimb, Reviewed, new Dictionary<string, string>());

    /// <summary>The light demo's <c>LOWER_LIMB_TEMPLATES</c>, field for field.</summary>
    private static readonly ReviewedTemplate[] Reviewed =
    [
        new(
            LowerLimbAssessment,
            RetentionClass.Standard,
            "triage",
            [
                new("triage", Triage, ReviewedKind.Step, VisitRequirement.None, ["biomechanics"], null, "Record the referral, where it hurts and what has been tried.", Snomed: "225390008 | Triage"),
                new("biomechanics", Biomechanics, ReviewedKind.Assessment, VisitRequirement.Required, null, [("Custom orthotics needed", ["casting"]), ("Advice and exercises", ["discharge"])], "Gait analysis and a foot and leg examination, recorded as found."),
                new("casting", Casting, ReviewedKind.Step, VisitRequirement.Required, ["fitting"], null, "Foam box or scan of both feet for the orthotics lab."),
                new("fitting", Fitting, ReviewedKind.Step, VisitRequirement.Required, ["discharge"], null, "Fit the orthotics and explain how to wear them in."),
                new("discharge", "Final letter to GP", ReviewedKind.Step, VisitRequirement.None, [], null, "What was found and what was supplied.", NeedsLetter: "Final letter to GP", Snomed: "58000006 | Patient discharge"),
            ],
            []),
    ];

    /// <summary>
    /// Joel Brannock (orthotics to fit): Mia Castell's pathway, started four weeks ago and triaged; his Biomechanical
    /// assessment about two weeks ago (custom orthotics needed), his feet cast straight after it, so Orthotic fitting is
    /// current, booked at 10:00 on the first open day it's still ahead. The light demo's casting has no visit; the app's
    /// gate needs one, so it has a short visit of its own after the assessment, as the Eye clinic's swab does.
    /// </summary>
    public static async Task RunAsync(DemoSeed seed)
    {
        var t = seed.Timeline;
        var mia = DemoPeople.Castell;
        var joel = await CreateAsync(seed, JoelBrannock, LowerLimbAssessment, "Heel pain, both feet", 30, "Medium", t.Ago(28, 9, 15), mia);
        seed.Tour["lowerLimbFittingBooked"] = joel.Id;
        await DoAsync(seed, joel, Triage, t.Ago(28, 9, 30));

        var assessment = await VisitAsync(seed, joel, Biomechanics, mia, DemoTimeline.At(t.WeekdayBack(14), 11, 0), 45, ProcedureRoom, t.Ago(27, 12, 0));
        await StartAsync(seed, joel, Biomechanics, assessment);
        await FinishAsync(seed, joel, Biomechanics, assessment.AddMinutes(50), "Custom orthotics needed");

        var casting = await VisitAsync(seed, joel, Casting, mia, assessment.AddMinutes(55), 20, ProcedureRoom, assessment.AddMinutes(52));
        await StartAsync(seed, joel, Casting, casting);
        await FinishAsync(seed, joel, Casting, casting.AddMinutes(25));

        var day = t.IsOpen(t.Today) && DemoTimeline.At(t.Today, 10, 0) > t.NowUtc ? t.Today : t.OpenDayAhead(1);
        await VisitAsync(seed, joel, Fitting, mia, DemoTimeline.At(day, 10, 0), 30, ProcedureRoom, casting.AddMinutes(40), attended: false);
        seed.Stories[JoelBrannock] = joel;
        await RecordOrthoticsAsync(seed, joel, casting);
    }

    /// <summary>
    /// Joel's custom orthotics, as the light demo's <c>ORTHOTICS</c> (newest first): what each is, how many days before today
    /// it was made (null: on his casting day, still being made) and its status.
    /// </summary>
    public static readonly (string Name, int? DaysAgo, string Status)[] Orthotics =
    [
        ("Full-length polypropylene, medial heel skive", null, "BeingMade"),
        ("Three-quarter EVA, 4° rearfoot post", 524, "InUse"),
        ("Sports insole, carbon fibre shell", 992, "Replaced"),
        ("Full-length EVA, first ray cut-out", 1525, "Replaced"),
    ];

    /// <summary>
    /// Mia Castell records Joel's orthotics for Lower limb biomechanics: his earlier pairs from his notes when his pathway
    /// starts (before Triage), and the new pair straight after his casting.
    /// </summary>
    private static async Task RecordOrthoticsAsync(DemoSeed seed, StoryPathway joel, DateTime casting)
    {
        var t = seed.Timeline;
        var mia = DemoPeople.Castell;
        foreach (var (name, daysAgo, status) in Enumerable.Reverse(Orthotics))
        {
            var at = daysAgo is null ? casting.AddMinutes(30) : t.Ago(28, 9, 20);
            var madeOn = daysAgo is { } days ? t.DaysFrom(-days) : Application.Calendar.Common.UkTime.DateOf(casting);
            await seed.Send(at, mia, new RecordOrthoticCommand(joel.PatientId, name, madeOn, status, seed.TeamId(DemoPeople.LowerLimb), mia.Actor),
                $"record Joel's orthotic '{name}'");
        }
    }
}
