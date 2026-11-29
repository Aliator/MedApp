import {screen} from '@testing-library/react';
import {json, mockApi, renderWithApp, staffUser} from '../../test/render';
import {OrthoticPage} from './OrthoticPage';

const patientId = '000000aa-0000-4000-8000-000000000001';
const orthoticId = '000000da-0000-4000-8000-000000000002';
const URL = `GET /api/patients/${patientId}/orthotics/${orthoticId}`;
const PATIENT = {[`GET /api/patients/${patientId}`]: () => json({id: patientId, firstName: 'Ivy', lastName: 'Example', dateOfBirth: '1980-01-01'})};

describe('OrthoticPage', () => {
  it("shows the orthotic's details: name, status, made on and team", async () => {
    mockApi({
      ...PATIENT,
      [URL]: () =>
        json({
          id: orthoticId,
          patientId,
          name: 'Synthetic three-quarter EVA',
          madeOn: '2025-06-18',
          status: 'InUse',
          teamName: 'Lower limb biomechanics',
          createdByUsername: 'm.castell',
          createdAtUtc: '2026-11-01T09:20:00Z',
        }),
    });
    renderWithApp(<OrthoticPage patientId={patientId} orthoticId={orthoticId} />, {user: staffUser});

    expect(await screen.findByText('In use')).toBeInTheDocument();
    expect(screen.getByRole('heading', {name: 'Synthetic three-quarter EVA'})).toBeInTheDocument();
    expect(screen.getByText('18 June 2025')).toBeInTheDocument();
    expect(screen.getByText('Lower limb biomechanics')).toBeInTheDocument();
    expect(screen.getByText(/by m\.castell/)).toBeInTheDocument();
    // Who it's for: the patient's banner.
    expect(await screen.findByRole('region', {name: 'Patient: Example, Ivy'})).toBeInTheDocument();
  });

  it("says another team's orthotic (a 404) isn't found", async () => {
    mockApi({...PATIENT, [URL]: () => json({title: 'Not found', status: 404}, 404)});
    renderWithApp(<OrthoticPage patientId={patientId} orthoticId={orthoticId} />, {user: staffUser});

    expect(await screen.findByText('Orthotic not found')).toBeInTheDocument();
  });
});
