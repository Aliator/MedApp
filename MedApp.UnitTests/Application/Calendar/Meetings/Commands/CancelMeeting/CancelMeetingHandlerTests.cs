using AutoFixture;
using FluentAssertions;
using MedApp.Application.Calendar.Common;
using MedApp.Application.Calendar.Meetings.Commands.CancelMeeting;
using MedApp.Application.Common.Exceptions;
using MedApp.Application.Common.Identity;
using MedApp.Application.Common.Teams;
using MedApp.UnitTests.Common.Constants;
using MedApp.Domain.Calendar;
using MedApp.Domain.Notifications;
using Moq;
using static MedApp.UnitTests.Common.Constants.CalendarTestConstants;
using static MedApp.UnitTests.Common.Constants.MeetingsTestConstants;

namespace MedApp.UnitTests.Application.Calendar.Meetings.Commands.CancelMeeting;

[TestFixture]
public sealed class CancelMeetingHandlerTests : MeetingHandlerTestBase
{
    private CancelMeetingHandler _handler = null!;
    private Meeting _meeting = null!;

    [SetUp]
    public void SetUp()
    {
        GivenMeeting(NewMeeting(At(NextMonday, 10), At(NextMonday, 11), [StaffUserId, OtherStaffUserId, AdminUserId]));
        _handler = Fixture.Create<CancelMeetingHandler>();
    }

    private void GivenMeeting(Meeting meeting)
    {
        _meeting = meeting;
        Meetings.Setup(r => r.GetForUpdateAsync(meeting.Id, It.IsAny<CancellationToken>())).ReturnsAsync(meeting);
    }

    [Test]
    public async Task Handle_UpcomingMeeting_DeletesIt()
    {
        await _handler.Handle(new CancelMeetingCommand(MeetingId, AdminActor), Token);

        Meetings.Verify(r => r.GetForUpdateAsync(MeetingId, Token), Times.Once);
        Meetings.Verify(r => r.DeleteAsync(_meeting, Token), Times.Once);
    }

    [Test]
    public async Task Handle_UpcomingMeeting_TellsEachAttendeeButTheAdmin()
    {
        await _handler.Handle(new CancelMeetingCommand(MeetingId, AdminActor), Token);

        Sent.Select(s => s.Notification.UserId).Should().Equal(StaffUserId, OtherStaffUserId);
        Sent.Should().OnlyContain(s => s.Token == Token);
        var notification = Sent[0].Notification;
        notification.Kind.Should().Be(NotificationKind.MeetingCancelled);
        notification.Title.Should().Be("Meeting cancelled");
        notification.Message.Should().Be($"{AdminUsername} cancelled '{Title}', Monday 23 November, 10:00 to 11:00.");
        notification.CalendarDate.Should().Be(NextMonday);
        notification.CreatedAtUtc.Should().Be(Now);
    }

    [Test]
    public async Task Handle_EarlierToday_IsCancelled()
    {
        GivenMeeting(NewMeeting(At(Today, 8), At(Today, 8, 30)));

        await _handler.Handle(new CancelMeetingCommand(MeetingId, AdminActor), Token);

        Meetings.Verify(r => r.DeleteAsync(_meeting, Token), Times.Once);
    }

    [Test]
    public async Task Handle_NotFound_ThrowsNotFound()
    {
        var act = () => _handler.Handle(new CancelMeetingCommand(OtherMeetingId, AdminActor), Token);

        await act.Should().ThrowAsync<NotFoundException>().WithMessage($"Meeting '{OtherMeetingId}' was not found.");
        Meetings.Verify(r => r.DeleteAsync(It.IsAny<Meeting>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task Handle_AnotherAdmin_ThrowsForbiddenWithoutDeletingOrTellingAnyone()
    {
        var secondAdmin = new CalendarActor(Guid.Parse("0000000d-0000-0000-0000-0000000000a2"), "second.admin", TestPermissions.Admin);

        var act = () => _handler.Handle(new CancelMeetingCommand(MeetingId, secondAdmin), Token);

        await act.Should().ThrowAsync<ForbiddenException>().WithMessage(MeetingLimits.OnlyOrganiserCancels);
        Meetings.Verify(r => r.DeleteAsync(It.IsAny<Meeting>(), It.IsAny<CancellationToken>()), Times.Never);
        Sent.Should().BeEmpty();
    }

    [Test]
    public async Task Handle_AClinicianInTheSameTeamWhoCanArrangeMeetings_ThrowsForbiddenWithoutDeletingOrTellingAnyone()
    {
        // calendar.staff is going, so sees it, and holds ArrangeMeetings (Clinician), but didn't organise it.
        var clinician = new CalendarActor(StaffUserId, StaffUsername, StandardRoles.Clinician.Permissions,
            new TeamScope(StaffUserId, [PathwaysTestConstants.TeamId], seesAllTeams: false));

        var act = () => _handler.Handle(new CancelMeetingCommand(MeetingId, clinician), Token);

        await act.Should().ThrowAsync<ForbiddenException>().WithMessage(MeetingLimits.OnlyOrganiserCancels);
        Meetings.Verify(r => r.DeleteAsync(It.IsAny<Meeting>(), It.IsAny<CancellationToken>()), Times.Never);
        Sent.Should().BeEmpty();
    }

    [Test]
    public async Task Handle_TheirOwnMeeting_AClinicianCancelsIt()
    {
        var theirs = NewMeeting(At(NextMonday, 10), At(NextMonday, 11), [OtherStaffUserId], organiserUserId: StaffUserId);
        GivenMeeting(theirs);
        var clinician = new CalendarActor(StaffUserId, StaffUsername, StandardRoles.Clinician.Permissions,
            new TeamScope(StaffUserId, [PathwaysTestConstants.TeamId], seesAllTeams: false));

        await _handler.Handle(new CancelMeetingCommand(MeetingId, clinician), Token);

        Meetings.Verify(r => r.DeleteAsync(theirs, Token), Times.Once);
    }

    [Test]
    public async Task Handle_PastDay_TheOrganiserCancelsItAndTheAttendeesAreTold()
    {
        // Meetings are always editable: a past one can be cancelled by its organiser too.
        var friday = Today.AddDays(-3);
        GivenMeeting(NewMeeting(At(friday, 10), At(friday, 11), [StaffUserId, AdminUserId]));

        await _handler.Handle(new CancelMeetingCommand(MeetingId, AdminActor), Token);

        Meetings.Verify(r => r.DeleteAsync(_meeting, Token), Times.Once);
        Sent.Should().ContainSingle().Which.Notification.Should().BeEquivalentTo(
            new { UserId = StaffUserId, Kind = NotificationKind.MeetingCancelled, CalendarDate = (DateOnly?)friday });
    }

    [Test]
    public async Task Handle_PastDay_AnotherAdmin_ThrowsForbiddenWithoutDeletingOrTellingAnyone()
    {
        var friday = Today.AddDays(-3);
        GivenMeeting(NewMeeting(At(friday, 10), At(friday, 11)));
        var secondAdmin = new CalendarActor(Guid.Parse("0000000d-0000-0000-0000-0000000000a2"), "second.admin", TestPermissions.Admin);

        var act = () => _handler.Handle(new CancelMeetingCommand(MeetingId, secondAdmin), Token);

        await act.Should().ThrowAsync<ForbiddenException>().WithMessage(MeetingLimits.OnlyOrganiserCancels);
        Meetings.Verify(r => r.DeleteAsync(It.IsAny<Meeting>(), It.IsAny<CancellationToken>()), Times.Never);
        Sent.Should().BeEmpty();
    }
}
