import {screen, waitFor, within} from '@testing-library/react';
import {calls, json, mockApi, nurseUser, openDialog, renderWithApp} from '../../test/render';
import {AddOrthoticDialog} from './AddOrthoticDialog';

const patientId = '000000aa-0000-4000-8000-000000000001';
const RECORD = `POST /api/patients/${patientId}/orthotics`;

function renderDialog(handler: () => Response) {
  const fetch = mockApi({[RECORD]: handler});
  const onClose = vi.fn();
  return {fetch, onClose, ...renderWithApp(<AddOrthoticDialog patientId={patientId} onClose={onClose} />, {user: nurseUser})};
}

describe('AddOrthoticDialog', () => {
  beforeEach(() => {
    vi.useFakeTimers({toFake: ['Date']});
    vi.setSystemTime(new Date('2026-11-16T12:00:00Z'));
  });

  it('records the name, today and Being made by default, then closes', async () => {
    const {user, fetch, onClose} = renderDialog(() => json({id: 'o1'}, 201));

    await waitFor(() => expect(openDialog()).not.toBeNull());
    const dialog = within(openDialog()!);
    const add = dialog.getByRole('button', {name: 'Add Orthotic'});
    expect(add).toHaveAttribute('aria-disabled', 'true');
    await user.type(dialog.getByRole('textbox', {name: /Name/}), ' Synthetic insole ');
    await user.click(dialog.getByRole('radio', {name: 'In use'}));
    await user.click(add);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(calls(fetch)).toEqual([RECORD]);
    expect(await (fetch.mock.calls[0][0] as Request).json()).toEqual({name: 'Synthetic insole', madeOn: '2026-11-16', status: 'InUse'});
  });

  it("shows a 400 on its field and a refusal in the API's words, and stays open", async () => {
    let answer = () => json({title: 'One or more validation errors occurred.', status: 400, errors: {MadeOn: ['Synthetic date problem.']}}, 400);
    const {user, onClose} = renderDialog(() => answer());

    await waitFor(() => expect(openDialog()).not.toBeNull());
    const dialog = within(openDialog()!);
    await user.type(dialog.getByRole('textbox', {name: /Name/}), 'Synthetic insole');
    await user.click(dialog.getByRole('button', {name: 'Add Orthotic'}));
    expect((await dialog.findAllByText('Synthetic date problem.')).length).toBeGreaterThan(0);

    answer = () => json({title: 'Synthetic: the record is restricted.', status: 409}, 409);
    await user.click(dialog.getByRole('button', {name: 'Add Orthotic'}));
    expect(await screen.findByText(/Synthetic: the record is restricted\./)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
