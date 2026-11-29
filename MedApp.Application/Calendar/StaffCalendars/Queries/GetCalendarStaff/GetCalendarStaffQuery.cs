using MedApp.Application.Common.Teams;
using MedApp.Contracts.Calendar.Responses;
using MediatR;

namespace MedApp.Application.Calendar.StaffCalendars.Queries.GetCalendarStaff;

/// <summary>
/// Every member of staff, by username, with their default week template now: whose calendars can be shown. With
/// <paramref name="Permission"/> (a permission's name, exactly as stored), only those whose roles grant it, such as who
/// can be assigned a pathway (<c>WorkPathways</c>); a name that isn't a permission is a 400. With
/// <paramref name="Viewer"/> (the caller's team walls), the members of the caller's own teams come first, then everyone
/// else (the meeting invite picker; the light demo's <c>GET /api/calendar/staff</c>).
/// </summary>
public sealed record GetCalendarStaffQuery(string? Permission = null, TeamScope? Viewer = null)
    : IRequest<IReadOnlyList<StaffMemberResponse>>;
