using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MedApp.Infrastructure.Migrations
{
    /// <summary>
    /// Lets clinical and lab staff arrange meetings among themselves, as the light demo does: <c>ArrangeMeetings</c> for
    /// the starting Clinician, Senior clinician, Lab and Pathologist roles, by their fixed IDs (a role an admin made with
    /// one of those names is left alone). A role that already holds it (an admin may have given it) is skipped. The values
    /// are written here, not read from <c>StandardRoles</c>, so the migration never changes. Data only: no schema change.
    /// Down takes it off those four roles only (Manager and any role an admin made keep theirs); one an admin gave it to
    /// before this migration loses it too, which refuses rather than allows.
    /// </summary>
    public partial class GaveClinicalAndLabRolesArrangeMeetings : Migration
    {
        private const string Permission = "ArrangeMeetings";

        private const string ClinicianId = "7a3b0000-0000-4000-8000-000000000003";
        private const string LabId = "7a3b0000-0000-4000-8000-000000000006";
        private const string SeniorClinicianId = "7a3b0000-0000-4000-8000-000000000008";
        private const string PathologistId = "7a3b0000-0000-4000-8000-000000000009";

        private static readonly string[] RoleIds = [ClinicianId, SeniorClinicianId, LabId, PathologistId];

        private static string RoleIdList => string.Join(", ", RoleIds.Select(id => $"'{id}'"));

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql($"""
                INSERT INTO RolePermissions (RoleId, Permission)
                SELECT role.Id, '{Permission}' FROM AspNetRoles AS role
                WHERE role.Id IN ({RoleIdList})
                  AND NOT EXISTS (SELECT 1 FROM RolePermissions AS rp WHERE rp.RoleId = role.Id AND rp.Permission = '{Permission}');
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql($"DELETE FROM RolePermissions WHERE Permission = '{Permission}' AND RoleId IN ({RoleIdList});");
        }
    }
}
