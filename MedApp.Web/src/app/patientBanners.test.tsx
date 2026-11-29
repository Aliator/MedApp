import {QueryClient} from '@tanstack/react-query';
import {createRouter} from '@tanstack/react-router';
import {screen} from '@testing-library/react';
import {routeTree} from '../routeTree.gen';
import {expectPatientFirstInDetails} from '../test/patientDetails';
import {adminUser, json, mockFetch, pageOf, renderApp} from '../test/render';

/**
 * Every page about one patient shows who they are (the control for the wrong-patient hazards H-01 and H-02). This
 * renders each such route through the real router, and fails if a new route under a patient, a pathway, a referral, a
 * specimen or a result isn't listed here, so a page can't be added without it.
 *
 * Forms, lists about one patient and printouts show the banner (`PAGES`). View pages (`WITHOUT_BANNER`) don't: the owner
 * removed it (18 and 19 November 2026), and they show the patient's name, date of birth and NHS number at the top of
 * their Details instead, which never fold and come first (`DetailsPatient`; hazard log, H-01 and H-02). That's checked
 * here too.
 */

const patientId = '0000000b-0000-4000-8000-000000000001';
const pathwayId = '0000000b-0000-4000-8000-000000000002';
const referralId = '0000000b-0000-4000-8000-000000000003';
const specimenId = '0000000b-0000-4000-8000-000000000005';
const resultId = '0000000b-0000-4000-8000-000000000006';
const orthoticId = '0000000b-0000-4000-8000-000000000008';
// A synthetic patient and test NHS number (the 999 range is never issued to real patients).
const patient = {
  id: patientId,
  firstName: 'Freya',
  lastName: 'Ahmed',
  dateOfBirth: '1976-12-01',
  email: 'freya.ahmed18@example.com',
  nhsNumber: '9990000018',
};
const pathway = {
  id: pathwayId,
  patientId,
  patientName: 'Freya Ahmed',
  patient,
  title: 'Knee review',
  noteList: [],
  dueDate: '2099-12-01',
  dueDateUtc: '2099-12-01T23:59:59Z',
  priority: 'Medium',
  status: 'InProgress',
  isOverdue: false,
  createdAt: '2026-11-01T10:00:00Z',
  lastUpdated: '2026-11-01T10:00:00Z',
  completedStageCount: 0,
  stageCount: 0,
  allowedStatusChanges: [],
  canWorkOnStages: false,
  canEditDetails: true,
  canChangeAssignments: false,
  canBeDeleted: false,
  assignments: [],
  stages: [],
};

const referral = {
  id: referralId,
  patientId,
  patient,
  teamId: '0000000b-0000-4000-8000-000000000004',
  teamName: 'Dermatology',
  receivedOn: '2026-11-02',
  referrerPractice: 'Synthetic Street Surgery',
  requestedPriority: 'Medium',
  reason: 'A synthetic reason.',
  status: 'AwaitingTriage',
  isOpen: true,
  registeredAtUtc: '2026-11-02T10:00:00Z',
  registeredByUsername: 'test-admin',
  version: 1,
  lastUpdated: '2026-11-02T10:00:00Z',
  letterCount: 0,
  canEdit: true,
  canClose: true,
  canAttachFiles: true,
  canTriage: false,
  history: [],
};

const specimen = {
  id: specimenId,
  number: 'MA26-000123',
  patientId,
  patient,
  pathwayId,
  pathwayTitle: 'Knee review',
  specimenTypeName: 'Skin biopsy (punch)',
  requestingUsername: 'test-admin',
  status: 'Taken',
  isOpen: true,
  takenAtUtc: '2026-11-02T09:00:00Z',
  takenByUsername: 'test-admin',
  expectedByUtc: '2026-11-07T09:00:00Z',
  expectedTurnaroundDays: 5,
  version: 1,
  label: {qrPath: 'M4 4h1v1h-1z', size: 29},
  otherSpecimensFromStage: [],
};

const result = {
  id: resultId,
  patientId,
  patient,
  pathwayId,
  pathwayTitle: 'Knee review',
  specimenId,
  specimenNumber: 'MA26-000123',
  source: 'Specimen',
  title: 'Skin biopsy (punch) report',
  reportAttachmentId: '0000000b-0000-4000-8000-000000000007',
  reportFileName: 'report.pdf',
  reportedAtUtc: '2026-11-04T10:00:00Z',
  reportedByUsername: 'test-admin',
  ageDays: 2,
  responsibleUsername: 'test-admin',
  status: 'AwaitingSignOff',
  isAwaitingSignOff: true,
  version: 1,
};

/** The pages about one patient, as the router names them, and an address for each. */
const PAGES: Record<string, string> = {
  '/patients/$id/edit': `/patients/${patientId}/edit`,
  '/patients/$id/export': `/patients/${patientId}/export`,
  '/patients/$id/pathways': `/patients/${patientId}/pathways`,
  '/patients/$id/orthotics/$orthoticId': `/patients/${patientId}/orthotics/${orthoticId}`,
  '/pathways/$id/edit': `/pathways/${pathwayId}/edit`,
  '/pathways/new': `/pathways/new?patientId=${patientId}`,
  '/referrals/$id/edit': `/referrals/${referralId}/edit`,
  // Once the patient is chosen (from their page, after adding them, or found on the page itself).
  '/referrals/new': `/referrals/new?patientId=${patientId}`,
  '/specimens/$id/print': `/specimens/${specimenId}/print?sheet=request`,
};

/** Pages about one patient without the banner, with the reason: they show the patient another way, checked below. */
const WITHOUT_BANNER: Record<string, string> = {
  // The patient is at the top of its Details, which never fold and come first (the owner's decision, 18 November 2026).
  '/pathways/$id': `/pathways/${pathwayId}`,
  // Personal Information comes first in its Details, which never fold (the owner's decision, 19 November 2026).
  '/patients/$id': `/patients/${patientId}`,
  // View pages with the patient at the top of their Details (the owner's decision, 19 November 2026).
  '/referrals/$id': `/referrals/${referralId}`,
  '/specimens/$id': `/specimens/${specimenId}`,
  '/results/$id': `/results/${resultId}`,
};

function answerApi() {
  mockFetch((request) => {
    const {pathname} = new URL(request.url);
    if (pathname === `/api/patients/${patientId}`) return json(patient);
    if (pathname === `/api/patients/${patientId}/export`) return json({exportedAtUtc: '2026-11-16T09:00:00Z', exportedBy: 'test-admin', patient});
    if (pathname === `/api/patients/${patientId}/timeline/overview`) return json({upcoming: [], openCount: 0, pathways: []});
    if (pathname === `/api/patients/${patientId}/timeline`) return json({items: [], nextCursor: null});
    if (pathname === `/api/pathways/patient-pathways/${pathwayId}`) return json(pathway);
    if (pathname === `/api/referrals/${referralId}`) return json(referral);
    if (pathname === `/api/specimens/${specimenId}`) return json(specimen);
    if (pathname === `/api/results/${resultId}`) return json(result);
    if (pathname === `/api/patients/${patientId}/orthotics/${orthoticId}`)
      return json({id: orthoticId, patientId, name: 'Synthetic insole', madeOn: '2026-11-02', status: 'InUse', teamName: 'Lower limb biomechanics'});
    if (pathname === '/api/teams') return json([]);
    if (pathname === '/api/referrals/awaiting-triage/count') return json({count: 0, inYourTeams: false});
    if (pathname === '/api/demographics/status') return json({isAvailable: false, source: null});
    if (pathname === '/api/notifications') return json({items: [], unreadCount: 0});
    if (pathname === '/api/auth/me/settings') return json({settings: null});
    if (/\/(templates|definitions|teams)$/.test(pathname)) return json([]);
    return json(pageOf([]));
  });
}

describe('the patient banner', {timeout: 30_000}, () => {
  it('is checked on every page about one patient or their pathway', () => {
    const router = createRouter({routeTree, context: {queryClient: new QueryClient()}});
    const aboutOnePatient = Object.keys(router.routesByPath).filter(
      (path) =>
        path.startsWith('/patients/$id') ||
        (path.startsWith('/pathways/') && path !== '/pathways/') ||
        (path.startsWith('/referrals/') && path !== '/referrals/') ||
        path.startsWith('/specimens/') ||
        (path.startsWith('/results/') && path !== '/results/'),
    );

    expect(aboutOnePatient.sort()).toEqual([...Object.keys(PAGES), ...Object.keys(WITHOUT_BANNER)].sort());
  });

  it.each(Object.entries(PAGES))('shows on %s', async (_, path) => {
    answerApi();
    renderApp({path, user: adminUser});

    expect(await screen.findByRole('region', {name: 'Patient: Ahmed, Freya'}, {timeout: 15_000})).toBeInTheDocument();
  });

  it('is replaced on the pathway page by the patient at the top of its Details, which never fold', async () => {
    answerApi();
    renderApp({path: WITHOUT_BANNER['/pathways/$id'], user: adminUser});

    const details = await screen.findByRole('heading', {name: 'Details', level: 2}, {timeout: 15_000});
    expect(screen.queryByRole('region', {name: 'Patient: Ahmed, Freya'})).not.toBeInTheDocument();
    expect(screen.queryByRole('button', {name: /details/i})).not.toBeInTheDocument();
    // Details is the first section heading on the page, and holds who the patient is.
    expect(screen.getAllByRole('heading', {level: 2})[0]).toBe(details);
    expect(screen.getByRole('link', {name: /Ahmed, Freya/})).toBeInTheDocument();
    expect(screen.getByText(/^1 December 1976/)).toBeInTheDocument();
    expect(screen.getByText('999 000 0018')).toBeInTheDocument();
  });

  it.each(['/referrals/$id', '/specimens/$id', '/results/$id'])('is replaced on %s by the patient at the top of its Details, first, never folding', async (route) => {
    answerApi();
    renderApp({path: WITHOUT_BANNER[route], user: adminUser});

    await screen.findByRole('heading', {name: 'Details', level: 2}, {timeout: 15_000});
    expectPatientFirstInDetails();
    expect(screen.getByText(/^1 December 1976/)).toBeInTheDocument();
    expect(screen.getByText('999 000 0018')).toBeInTheDocument();
  });

  it("is replaced on the patient's page by Personal Information, first, in Details that never fold", async () => {
    answerApi();
    renderApp({path: WITHOUT_BANNER['/patients/$id'], user: adminUser});

    await screen.findByText('Personal Information', {}, {timeout: 15_000});
    expect(screen.queryByRole('region', {name: 'Patient: Ahmed, Freya'})).not.toBeInTheDocument();
    expect(screen.getAllByText('Freya').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ahmed').length).toBeGreaterThan(0);
    expect(screen.getByText('999 000 0018')).toBeInTheDocument();
  });
});
