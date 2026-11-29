namespace MedApp.Application.Orthotics.Common;

/// <summary>The custom orthotics' words and names, shared by their handlers.</summary>
public static class OrthoticRules
{
    /// <summary>What a refusal across a team wall records as <c>targetKind</c> for an orthotic.</summary>
    public const string TeamWallTarget = "CustomOrthotic";

    /// <summary>The field the activity log names when one is recorded (never its values).</summary>
    public const string ActivityField = "customOrthotics";

    public const string StatusMessage = "Choose the status: BeingMade, InUse or Replaced.";
    public const string MadeOnFutureMessage = "The date it was made can't be in the future.";
    public const string NotYourTeamMessage = "Choose one of your own teams.";
    public const string NoTeamMessage = "You're not in a team, so you can't record a custom orthotic.";

    /// <summary>The 404's words for an orthotic that doesn't exist, and for one behind the viewer's wall (the same).</summary>
    public static string NotFoundMessage(Guid id) => $"Custom orthotic '{id}' was not found.";

    public static string PatientNotFoundMessage(Guid id) => $"Patient '{id}' was not found.";
}
