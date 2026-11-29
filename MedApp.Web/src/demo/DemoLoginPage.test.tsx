import {screen, waitFor} from '@testing-library/react';
import {renderWithApp} from '../test/render';
import {startLightDemo} from '../test/lightDemo';
import {EYE_CLINIC_ADMIN, STAFF} from './accounts';
import {DemoLoginPage} from './DemoLoginPage';
import {fullDemoUrl} from './otherDemo';
import {refreshApp} from './refreshApp';

vi.mock('./refreshApp', () => ({refreshApp: vi.fn()}));

describe('DemoLoginPage', () => {
  it('offers the five demo accounts, and signs in as the one chosen', async () => {
    const {state} = startLightDemo(null);
    const {user, router} = renderWithApp(<DemoLoginPage />, {path: '/login'});

    expect(await screen.findByText('Synthetic data, kept only in this browser')).toBeInTheDocument();
    expect(screen.getAllByRole('button', {name: /^Sign in as /})).toHaveLength(5);
    expect(screen.getByRole('button', {name: 'Sign in as the admin'})).toBeInTheDocument();
    expect(screen.getByText('Clinic admin (Eye clinic). Clinician. Consultant ophthalmologist.')).toBeInTheDocument();
    expect(screen.getByRole('button', {name: `Sign in as ${EYE_CLINIC_ADMIN.fullName}`})).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: `Sign in as ${STAFF.fullName}`}));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(state.user).toBe(STAFF.username);
  });

  it('starts the demo again from scratch with Refresh App', async () => {
    startLightDemo(null);
    const {user} = renderWithApp(<DemoLoginPage />, {path: '/login'});

    await user.click(await screen.findByRole('button', {name: 'Refresh App'}));

    expect(refreshApp).toHaveBeenCalled();
  });

  it('links to the full demo, in its full/ folder, with a full load', async () => {
    startLightDemo(null);
    const {user, router} = renderWithApp(<DemoLoginPage />, {path: '/login'});

    const link = await screen.findByRole('link', {name: 'Try the Full Demo'});
    expect(link).toHaveAttribute('href', fullDemoUrl());
    expect(link).toHaveAttribute('href', `${import.meta.env.BASE_URL}full/`);
    expect(link).toHaveAttribute('target', '_self');
    expect(screen.getByText(/real server, running in your browser: slower to open the first time/)).toBeInTheDocument();
    // Left to the browser, for a full load: the router doesn't take it as one of this app's pages. (Stopped here, after
    // the app's handlers, as jsdom can't load another page.)
    let leftToBrowser = false;
    const stop = (event: MouseEvent) => {
      leftToBrowser = !event.defaultPrevented;
      event.preventDefault();
    };
    window.addEventListener('click', stop);
    await user.click(link);
    window.removeEventListener('click', stop);
    expect(leftToBrowser).toBe(true);
    expect(router.state.location.pathname).toBe('/login');
  });
});
