import {screen, waitFor, within} from '@testing-library/react';
import type {CurrentUser} from '../../auth/auth';
import {json, mockApi, nurseUser, openDialog, renderWithApp, staffUser} from '../../test/render';
import {CustomOrthotics} from './CustomOrthotics';

const patientId = '000000aa-0000-4000-8000-000000000001';
const URL = `/api/patients/${patientId}/orthotics`;
const PATIENT = `GET /api/patients/${patientId}`;
const orthotic = {
  id: '000000da-0000-4000-8000-000000000001',
  patientId,
  name: 'Synthetic three-quarter insole',
  madeOn: '2026-11-02',
  status: 'BeingMade',
  teamId: '000000d1-0000-4000-8000-000000000008',
  teamName: 'Lower limb biomechanics',
  createdByUsername: 'm.castell',
};
const inATeam = (user: CurrentUser): CurrentUser => ({
  ...user,
  teams: [{id: orthotic.teamId, name: 'Lower limb biomechanics', kind: 'Clinic', role: 'Member'}],
});

describe('CustomOrthotics', () => {
  it("lists the patient's orthotics with their status and date, each linking to its page", async () => {
    mockApi({[`GET ${URL}`]: () => json([orthotic]), [PATIENT]: () => json({id: patientId})});
    renderWithApp(<CustomOrthotics patientId={patientId} />, {user: staffUser});

    const list = await screen.findByRole('list', {name: 'Custom orthotics'});
    expect(within(list).getByText('Synthetic three-quarter insole')).toBeInTheDocument();
    expect(within(list).getByText('Being made, made 2 November 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'View Synthetic three-quarter insole'})).toHaveAttribute(
      'href',
      `/patients/${patientId}/orthotics/${orthotic.id}`,
    );
  });

  it('shows nothing when there are none and the viewer can add none', async () => {
    const fetch = mockApi({[`GET ${URL}`]: () => json([]), [PATIENT]: () => json({id: patientId})});
    renderWithApp(<CustomOrthotics patientId={patientId} />, {user: staffUser});

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByText('Custom Orthotics')).not.toBeInTheDocument();
  });

  it('offers Add Orthotic to a clinician in a team', async () => {
    mockApi({[`GET ${URL}`]: () => json([]), [PATIENT]: () => json({id: patientId, isRestricted: false})});
    const {user} = renderWithApp(<CustomOrthotics patientId={patientId} />, {user: inATeam(nurseUser)});

    expect(await screen.findByText('No custom orthotics recorded.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: 'Add Orthotic'}));
    await waitFor(() => expect(openDialog()).not.toBeNull());
    expect(within(openDialog()!).getByRole('textbox', {name: /Name/})).toBeInTheDocument();
  });

  it('offers nothing to add for a restricted record', async () => {
    mockApi({[`GET ${URL}`]: () => json([orthotic]), [PATIENT]: () => json({id: patientId, isRestricted: true})});
    renderWithApp(<CustomOrthotics patientId={patientId} />, {user: inATeam(nurseUser)});

    expect(await screen.findByText('Synthetic three-quarter insole')).toBeInTheDocument();
    expect(screen.queryByRole('button', {name: 'Add Orthotic'})).not.toBeInTheDocument();
  });
});
