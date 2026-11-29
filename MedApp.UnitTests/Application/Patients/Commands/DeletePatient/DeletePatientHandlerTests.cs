using AutoFixture;
using MedApp.Domain.Activity;
using FluentAssertions;
using MedApp.Application.Attachments.Repositories;
using MedApp.Application.Common.Exceptions;
using MedApp.Application.Patients.Commands.DeletePatient;
using MedApp.Application.Patients.Repositories;
using MedApp.Domain.Patients;
using MedApp.UnitTests.Common.Constants;
using MedApp.UnitTests.Common.Fixtures;
using Moq;

namespace MedApp.UnitTests.Application.Patients.Commands.DeletePatient;

[TestFixture]
public sealed class DeletePatientHandlerTests
{
    private IFixture _fixture = null!;
    private Mock<IPatientRepository> _repository = null!;
    private Mock<IAttachmentRepository> _attachments = null!;
    private DeletePatientHandler _handler = null!;

    private Mock<MedApp.Application.Results.Repositories.IResultRepository> _results = null!;
    private Mock<MedApp.Application.DataRequests.Repositories.IDataRequestRepository> _dataRequests = null!;

    [Test]
    public async Task Handle_PatientHasResults_ThrowsConflictAndKeepsThePatient()
    {
        var patient = _fixture.Create<MedApp.Domain.Patients.Patient>();
        patient.RestrictedAtUtc = null;
        _repository.Setup(r => r.GetByIdAsync(patient.Id, It.IsAny<CancellationToken>())).ReturnsAsync(patient);
        _repository.Setup(r => r.CountPathwaysAsync(patient.Id, It.IsAny<CancellationToken>())).ReturnsAsync(0);
        _repository.Setup(r => r.CountAppointmentsAsync(patient.Id, It.IsAny<CancellationToken>())).ReturnsAsync(0);
        _repository.Setup(r => r.CountReferralsAsync(patient.Id, It.IsAny<CancellationToken>())).ReturnsAsync(0);
        _results.Setup(r => r.CountForPatientAsync(patient.Id, It.IsAny<CancellationToken>())).ReturnsAsync(1);

        var act = () => _handler.Handle(new DeletePatientCommand(patient.Id), CancellationToken.None);

        await act.Should().ThrowAsync<MedApp.Application.Common.Exceptions.ConflictException>()
            .WithMessage("This patient has 1 result, so they can't be deleted.");
    }

    [SetUp]
    public void SetUp()
    {
        _fixture = AutoFixtureFactory.Create();

        _repository = new Mock<IPatientRepository>();
        _fixture.Inject<IPatientRepository>(_repository.Object);

        _attachments = new Mock<IAttachmentRepository>();
        _fixture.Inject(_attachments.Object);

        // No results, unless a test says otherwise.
        _results = new Mock<MedApp.Application.Results.Repositories.IResultRepository>();
        _fixture.Inject(_results.Object);

        // No data requests, unless a test says otherwise.
        _dataRequests = new Mock<MedApp.Application.DataRequests.Repositories.IDataRequestRepository>();
        _fixture.Inject(_dataRequests.Object);
        // No lab cases (MC15): a hospital-only patient's would stop the deletion.
        _fixture.Inject(new Mock<MedApp.Application.Lab.Repositories.ILabCaseRepository>().Object);
        // No custom orthotics, unless a test says otherwise.
        _orthotics = new Mock<MedApp.Application.Orthotics.Repositories.IOrthoticRepository>();
        _fixture.Inject(_orthotics.Object);

        _handler = _fixture.Create<DeletePatientHandler>();
    }

    private Mock<MedApp.Application.Orthotics.Repositories.IOrthoticRepository> _orthotics = null!;

    [Test]
    public async Task Handle_PatientHasCustomOrthotics_ThrowsConflict()
    {
        var patient = PatientsTestConstants.CreateValidPatient();
        _repository.Setup(r => r.GetByIdAsync(patient.Id, It.IsAny<CancellationToken>())).ReturnsAsync(patient);
        _orthotics.Setup(r => r.AnyForPatientAsync(patient.Id, It.IsAny<CancellationToken>())).ReturnsAsync(true);

        var act = () => _handler.Handle(new DeletePatientCommand(patient.Id), CancellationToken.None);

        await act.Should().ThrowAsync<ConflictException>().WithMessage(DeletePatientHandler.HasOrthoticsMessage);
        _repository.Verify(r => r.DeleteAsync(It.IsAny<Guid>(), It.IsAny<ActivityEntry>(), It.IsAny<CancellationToken>()), Times.Never);
    }


    [Test]
    public async Task Handle_PatientHasADataRequest_ThrowsConflict()
    {
        var patient = PatientsTestConstants.CreateValidPatient();
        _repository.Setup(r => r.GetByIdAsync(patient.Id, It.IsAny<CancellationToken>())).ReturnsAsync(patient);
        _dataRequests.Setup(r => r.CountForPatientAsync(patient.Id, It.IsAny<CancellationToken>())).ReturnsAsync(1);

        var act = () => _handler.Handle(new DeletePatientCommand(patient.Id), CancellationToken.None);

        await act.Should().ThrowAsync<ConflictException>().WithMessage("*1 data request,*");
    }

    [Test]
    public async Task Handle_PatientDoesNotExist_ReturnsFalse()
    {
        _repository
            .Setup(r => r.GetByIdAsync(
                It.IsAny<Guid>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((Patient?)null);

        var command = new DeletePatientCommand(Guid.NewGuid());

        var result = await _handler.Handle(
            command,
            CancellationToken.None);

        result.Should().BeFalse();

        _repository.Verify(
            r => r.DeleteAsync(
                It.IsAny<Guid>(),
                It.IsAny<ActivityEntry>(),
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task Handle_PatientExists_DeletesPatient_AndReturnsTrue()
    {
        var patient = PatientsTestConstants.CreateValidPatient();

        _repository
            .Setup(r => r.GetByIdAsync(
                patient.Id,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(patient);

        var command = new DeletePatientCommand(patient.Id);

        var result = await _handler.Handle(
            command,
            CancellationToken.None);

        result.Should().BeTrue();

        _repository.Verify(
            r => r.DeleteAsync(
                patient.Id,
                It.IsAny<ActivityEntry>(),
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task Handle_PatientHasPathways_ThrowsConflictAndKeepsThePatient()
    {
        var patient = PatientsTestConstants.CreateValidPatient();

        _repository
            .Setup(r => r.GetByIdAsync(patient.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(patient);
        _repository
            .Setup(r => r.CountPathwaysAsync(patient.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(2);

        var act = () => _handler.Handle(new DeletePatientCommand(patient.Id), CancellationToken.None);

        await act.Should().ThrowAsync<ConflictException>().WithMessage("This patient has 2 pathways*");

        _repository.Verify(
            r => r.DeleteAsync(
                It.IsAny<Guid>(),
                It.IsAny<ActivityEntry>(),
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task Handle_PatientHasOnePathway_ThrowsConflictWithASingularMessage()
    {
        var patient = PatientsTestConstants.CreateValidPatient();

        _repository
            .Setup(r => r.GetByIdAsync(patient.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(patient);
        _repository
            .Setup(r => r.CountPathwaysAsync(patient.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(1);

        var act = () => _handler.Handle(new DeletePatientCommand(patient.Id), CancellationToken.None);

        await act.Should().ThrowAsync<ConflictException>()
            .WithMessage("This patient has 1 pathway, so they can't be deleted.");

        _repository.Verify(
            r => r.DeleteAsync(
                It.IsAny<Guid>(),
                It.IsAny<ActivityEntry>(),
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [TestCase(1, "This patient has 1 file attached, so they can't be deleted. Delete the files first.")]
    [TestCase(2, "This patient has 2 files attached*")]
    public async Task Handle_PatientHasFiles_ThrowsConflictAndKeepsThePatient(int files, string message)
    {
        var patient = PatientsTestConstants.CreateValidPatient();
        _repository
            .Setup(r => r.GetByIdAsync(patient.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(patient);
        _attachments
            .Setup(a => a.CountForPatientAsync(patient.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(files);

        var act = () => _handler.Handle(new DeletePatientCommand(patient.Id), CancellationToken.None);

        await act.Should().ThrowAsync<ConflictException>().WithMessage(message);
        _repository.Verify(r => r.DeleteAsync(It.IsAny<Guid>(), It.IsAny<ActivityEntry>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task Handle_PassesCancellationToken_ToRepository()
    {
        var patient = PatientsTestConstants.CreateValidPatient();

        _repository
            .Setup(r => r.GetByIdAsync(
                patient.Id,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(patient);

        var command = new DeletePatientCommand(patient.Id);

        using var cts = new CancellationTokenSource();

        await _handler.Handle(
            command,
            cts.Token);

        _repository.Verify(
            r => r.DeleteAsync(
                patient.Id,
                It.IsAny<ActivityEntry>(),
                cts.Token),
            Times.Once);
        _attachments.Verify(a => a.CountForPatientAsync(patient.Id, cts.Token), Times.Once);
    }

    [TestCase(1, "This patient has 1 appointment, so they can't be deleted.")]
    [TestCase(3, "This patient has 3 appointments, so they can't be deleted.")]
    public async Task Handle_PatientHasAppointments_ThrowsConflictAndKeepsThePatient(int count, string message)
    {
        var patient = PatientsTestConstants.CreateValidPatient();
        _repository
            .Setup(r => r.GetByIdAsync(patient.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(patient);
        _repository
            .Setup(r => r.CountAppointmentsAsync(patient.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(count);

        var act = () => _handler.Handle(new DeletePatientCommand(patient.Id), CancellationToken.None);

        await act.Should().ThrowAsync<ConflictException>().WithMessage(message);
        _repository.Verify(r => r.DeleteAsync(It.IsAny<Guid>(), It.IsAny<ActivityEntry>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task Handle_PatientHasPathwaysAndAppointments_NamesThePathwaysFirst()
    {
        var patient = PatientsTestConstants.CreateValidPatient();
        _repository
            .Setup(r => r.GetByIdAsync(patient.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(patient);
        _repository
            .Setup(r => r.CountPathwaysAsync(patient.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(1);
        _repository
            .Setup(r => r.CountAppointmentsAsync(patient.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(1);

        var act = () => _handler.Handle(new DeletePatientCommand(patient.Id), CancellationToken.None);

        await act.Should().ThrowAsync<ConflictException>().WithMessage("This patient has 1 pathway*");
    }

    [Test]
    public async Task Handle_PassesCancellationToken_ToTheAppointmentCount()
    {
        var patient = PatientsTestConstants.CreateValidPatient();
        _repository
            .Setup(r => r.GetByIdAsync(patient.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(patient);
        using var cts = new CancellationTokenSource();

        await _handler.Handle(new DeletePatientCommand(patient.Id), cts.Token);

        _repository.Verify(r => r.CountAppointmentsAsync(patient.Id, cts.Token), Times.Once);
    }
}
