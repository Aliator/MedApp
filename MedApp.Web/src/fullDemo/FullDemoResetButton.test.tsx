import {screen, waitFor, within} from '@testing-library/react';
import {fakeBackend, fullDemoReady, resetFullDemoForTests} from '../test/fullDemo';
import {isDisabled, openDialog, renderWithApp} from '../test/render';
import {FullDemoResetButton} from './FullDemoResetButton';
import {fullDemoNavigation} from './session';

describe('FullDemoResetButton', () => {
  beforeEach(() => {
    resetFullDemoForTests();
    fullDemoReady();
  });
  afterEach(() => resetFullDemoForTests());

  it('asks first, then forgets the saved database and reloads at its page, holding the dialog while it does', async () => {
    const backend = fakeBackend();
    const assign = vi.spyOn(fullDemoNavigation, 'assign').mockImplementation(() => {});
    const {user} = renderWithApp(<FullDemoResetButton path="/login" />, {path: '/login'});

    await user.click(await screen.findByRole('button', {name: 'Reset the Demo'}));
    const dialog = within(openDialog()!);
    expect(dialog.getByText('Reset the Demo?')).toBeInTheDocument();
    expect(dialog.getByText(/everything you’ve changed in it goes\. Your settings stay\./)).toBeInTheDocument();
    expect(backend.forgetSavedDatabase).not.toHaveBeenCalled();

    await user.click(dialog.getByRole('button', {name: 'Reset the Demo'}));

    await waitFor(() => expect(assign).toHaveBeenCalledWith('/login'));
    expect(backend.forgetSavedDatabase).toHaveBeenCalledOnce();
    // Still open while the page reloads, with nothing to cancel.
    expect(isDisabled(dialog.getByRole('button', {name: 'Cancel'}))).toBe(true);
  });

  it('reloads at the start page unless told otherwise', async () => {
    fakeBackend();
    const assign = vi.spyOn(fullDemoNavigation, 'assign').mockImplementation(() => {});
    const {user} = renderWithApp(<FullDemoResetButton />, {path: '/account'});

    await user.click(await screen.findByRole('button', {name: 'Reset the Demo'}));
    await user.click(within(openDialog()!).getByRole('button', {name: 'Reset the Demo'}));

    await waitFor(() => expect(assign).toHaveBeenCalledWith('/'));
  });

  it('changes nothing when cancelled', async () => {
    const backend = fakeBackend();
    const assign = vi.spyOn(fullDemoNavigation, 'assign').mockImplementation(() => {});
    const {user} = renderWithApp(<FullDemoResetButton />);

    await user.click(await screen.findByRole('button', {name: 'Reset the Demo'}));
    await user.click(within(openDialog()!).getByRole('button', {name: 'Cancel'}));

    expect(openDialog()).toBeNull();
    expect(backend.forgetSavedDatabase).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it('is disabled when told to be, and then asks nothing', async () => {
    fakeBackend();
    const {user} = renderWithApp(<FullDemoResetButton isDisabled />);

    const button = await screen.findByRole('button', {name: 'Reset the Demo'});
    expect(isDisabled(button)).toBe(true);
    await user.click(button);

    expect(openDialog()).toBeNull();
  });
});
