using FluentAssertions;
using MedApp.DevMcp.DemoData;
using MedApp.Application.Orthotics.Commands.RecordOrthotic;
using MedApp.Domain.Letters;
using MedApp.Domain.Orthotics;
using MedApp.Domain.Pathways.PatientPathways;

namespace MedApp.UnitTests.Tools.DemoData;

/// <summary>
/// Lower limb biomechanics' template as the demo data makes it (<see cref="DemoLowerLimb"/>, the light demo's
/// <c>lowerLimb.ts</c>), mapped onto the model by the same code as the other clinics' (<see cref="DemoTemplates"/>).
/// </summary>
[TestFixture]
public sealed class DemoLowerLimbTests
{
    private static readonly DemoTemplate Template = DemoTemplates.Templates(DemoLowerLimb.Clinic).Single();

    [Test]
    public void Template_IsTheLightDemos_InLowerLimbBiomechanics()
    {
        DemoLowerLimb.Clinic.Team.Should().Be(DemoPeople.LowerLimb);
        (Template.Name, Template.RetentionClass).Should().Be((DemoLowerLimb.LowerLimbAssessment, RetentionClass.Standard));
        Template.Stages.Select(s => s.Name).Should().Equal(
            "Triage", "Biomechanical assessment", "Orthotic casting", "Orthotic fitting", "Final letter to GP");
        Template.Stages.Where(s => s.StopsClock).Select(s => s.StageOrder).Should().Equal(1);
        Template.Branches.Should().BeEmpty();
    }

    [Test]
    public void Assessment_ChoosesCastingOrTheFinalLetter_AndCastingLeadsToTheFitting()
    {
        var assessment = Template.Stages[1];

        assessment.ChoiceKind.Should().Be(StageChoiceKind.Assessment);
        assessment.Outcomes.Select(o => (o.Name, string.Join(",", o.NextStageOrders))).Should().Equal(
            ("Custom orthotics needed", "3"), ("Advice and exercises", "5"));
        Template.Links.Should().Contain(new PathwayTemplateLink(3, 4)).And.Contain(new PathwayTemplateLink(4, 5))
            .And.OnlyContain(l => l.FromStageOrder < l.ToStageOrder);
    }

    [Test]
    public void Definitions_ShareTheLibrarysTriageAndFinalLetter_AndAddTheClinicsOwn()
    {
        var definitions = DemoTemplates.Definitions().ToDictionary(d => d.Name);
        var before = DemoTemplates.Definitions([DemoDermatology.Clinic, DemoOphthalmology.Clinic]).ToDictionary(d => d.Name);

        definitions["Triage"].Should().Be(before["Triage"]);
        definitions["Final letter to GP"].Should().Be(before["Final letter to GP"]);
        definitions["Final letter to GP"].NeedsLetter.Should().Be(LetterKind.DischargeSummary);
        foreach (var name in new[] { "Biomechanical assessment", "Orthotic casting", "Orthotic fitting" })
            definitions[name].Visit.Should().Be(VisitRequirement.Required, name);
        definitions.Keys.Except(before.Keys).Should().BeEquivalentTo("Biomechanical assessment", "Orthotic casting", "Orthotic fitting");
    }

    [Test]
    public void Orthotics_AreTheLightDemos_NewestFirst_OneBeingMade()
    {
        DemoLowerLimb.Orthotics.Select(o => (o.Name, o.Status)).Should().Equal(
            ("Full-length polypropylene, medial heel skive", "BeingMade"),
            ("Three-quarter EVA, 4° rearfoot post", "InUse"),
            ("Sports insole, carbon fibre shell", "Replaced"),
            ("Full-length EVA, first ray cut-out", "Replaced"));
        DemoLowerLimb.Orthotics.Select(o => o.DaysAgo ?? 0).Should().BeInAscendingOrder().And.OnlyContain(days => days >= 0);
    }

    [Test]
    public void Orthotics_EachPassesTheRecordCommandsValidator()
    {
        var validator = new RecordOrthoticValidator();
        foreach (var (name, _, status) in DemoLowerLimb.Orthotics)
        {
            validator.Validate(new RecordOrthoticCommand(Guid.NewGuid(), name, new DateOnly(2026, 11, 2), status, null, new MedApp.Application.Pathways.Common.PathwayActor(Guid.NewGuid(), "m.castell")))
                .IsValid.Should().BeTrue(name);
            Enum.Parse<OrthoticStatus>(status).Should().BeDefined();
        }
    }
}
