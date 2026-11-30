import {screen, waitFor, within} from '@testing-library/react';
import {fakeBackend, FULL_DEMO_VERSION, fullDemoReady, resetFullDemoForTests} from '../test/fullDemo';
import {isDisabled, json, mockFetch, renderWithApp, staffUser} from '../test/render';
import {lightDemoUrl} from '../demo/otherDemo';
import {FullDemoLoginPage} from './FullDemoLoginPage';
import {startAgain} from './FullDemoProgress';
import {fullDemoNavigation} from './session';
import {setStartupStateForTests} from './startup';

const MB = 1024 * 1024;

describe('FullDemoLoginPage', () => {
  beforeEach(() => resetFullDemoForTests());
  afterEach(() => resetFullDemoForTests());

  it('lists the accounts at once, the demo four first, with sign-in disabled and the download’s progress', async () => {
    setStartupStateForTests({
      phase: 'downloading',
      progress: {backend: {loaded: 100, total: 242, bytes: 20 * MB}, database: {loaded: 0, total: 0}},
      version: FULL_DEMO_VERSION,
      size: {bytes: 40 * MB, compressedBytes: 16 * MB},
    });
    renderWithApp(<FullDemoLoginPage />, {path: '/login'});

    expect(await screen.findByText('Synthetic data, kept only in this browser')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', {name: 'Getting MedApp ready: 8.0 of 16 MB'})).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', {name: /^Sign in as /});
    expect(buttons.map((b) => b.textContent)).toEqual([
      'Sign in as the admin',
      'Sign in as Nadia Thornbury',
      'Sign in as Ravi Aldous',
      'Sign in as Saira Varma',
      'Sign in as Jo Whitlock',
    ]);
    expect(buttons.every(isDisabled)).toBe(true);
    expect(screen.getByText('Clinic admin (Dermatology). Clinician. Consultant dermatologist.')).toBeInTheDocument();
    expect(screen.getByRole('heading', {name: 'Other people at the centre'})).toBeInTheDocument();
    expect(isDisabled(screen.getByRole('button', {name: 'Reset the Demo'}))).toBe(true);
  });

  it('says it’s starting once everything has downloaded', async () => {
    setStartupStateForTests({phase: 'starting', progress: null, version: FULL_DEMO_VERSION, size: null});
    renderWithApp(<FullDemoLoginPage />, {path: '/login'});
    expect(await screen.findByRole('progressbar', {name: 'Starting…'})).toBeInTheDocument();
  });

  it('signs in through the API as the account chosen once the backend is ready', async () => {
    fullDemoReady();
    const fetch = mockFetch(async (request) => {
      if (request.url.endsWith('/api/auth/login')) return json({sessionId: 's'});
      if (request.url.includes('/api/auth/whoami')) return json({...staffUser, isAuthenticated: true, name: 'n.thornbury'});
      return json({});
    });
    const {user, router} = renderWithApp(<FullDemoLoginPage />, {path: '/login'});
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    const nadia = await screen.findByRole('button', {name: 'Sign in as Nadia Thornbury'});
    expect(isDisabled(nadia)).toBe(false);
    await user.click(nadia);

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    const login = fetch.mock.calls.map(([request]) => request as Request).find((r) => r.url.endsWith('/api/auth/login'))!;
    expect(await login.clone().json()).toEqual({username: 'n.thornbury', password: 'full-demo'});
  });

  it('says when MedApp couldn’t be downloaded, with Try Again', async () => {
    setStartupStateForTests({phase: 'failed', progress: null, version: null, size: null, error: 'offline'});
    const reload = vi.spyOn(startAgain, 'reload').mockImplementation(() => {});
    const {user} = renderWithApp(<FullDemoLoginPage />, {path: '/login'});
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('MedApp couldn’t be downloaded')).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: 'Try Again'}));
    expect(reload).toHaveBeenCalled();
    expect(isDisabled(screen.getByRole('button', {name: 'Reset the Demo'}))).toBe(false);
  });

  it('offers Refresh App once MedApp has started or failed, not while it downloads or starts', async () => {
    for (const phase of ['downloading', 'starting'] as const) {
      setStartupStateForTests({phase, progress: null, version: FULL_DEMO_VERSION, size: null});
      const {unmount} = renderWithApp(<FullDemoLoginPage />, {path: '/login'});
      expect(isDisabled(await screen.findByRole('button', {name: 'Refresh App'})), phase).toBe(true);
      unmount();
    }

    setStartupStateForTests({phase: 'failed', progress: null, version: null, size: null, error: 'offline'});
    const {unmount} = renderWithApp(<FullDemoLoginPage />, {path: '/login'});
    expect(isDisabled(await screen.findByRole('button', {name: 'Refresh App'}))).toBe(false);
    unmount();

    fullDemoReady();
    renderWithApp(<FullDemoLoginPage />, {path: '/login'});
    expect(isDisabled(await screen.findByRole('button', {name: 'Refresh App'}))).toBe(false);
    expect(screen.getByText(/Refresh App also clears your settings and this browser's stored copies of the app/)).toBeInTheDocument();
  });

  it('refreshes with Refresh App: forgets the database and what the demo keeps here, then loads the login page afresh, once', async () => {
    fullDemoReady();
    const backend = fakeBackend();
    const assign = vi.spyOn(fullDemoNavigation, 'assign').mockImplementation(() => {});
    const fetch = vi.fn().mockResolvedValue(new Response(''));
    vi.stubGlobal('fetch', fetch);
    localStorage.setItem('medapp.pins', '{}');
    sessionStorage.setItem('medappFullDemo.user', 'n.thornbury');
    const {user} = renderWithApp(<FullDemoLoginPage />, {path: '/login'});

    const refresh = await screen.findByRole('button', {name: 'Refresh App'});
    await user.click(refresh);

    await waitFor(() => expect(assign).toHaveBeenCalledWith('/login'));
    expect(backend.forgetSavedDatabase).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledWith('/login', {cache: 'reload'});
    expect(localStorage.getItem('medapp.pins')).toBeNull();
    expect(sessionStorage.getItem('medappFullDemo.user')).toBeNull();
    // Busy while the page reloads: a second click does nothing more.
    expect(isDisabled(screen.getByRole('button', {name: 'Refresh App'}))).toBe(true);
    await user.click(screen.getByRole('button', {name: 'Refresh App'}));
    expect(backend.forgetSavedDatabase).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledOnce();
  });

  it('links back to the light demo, a folder up, with a full load, even while it starts', async () => {
    setStartupStateForTests({phase: 'starting', progress: null, version: FULL_DEMO_VERSION, size: null});
    const {user, router} = renderWithApp(<FullDemoLoginPage />, {path: '/login'});

    const link = await screen.findByRole('link', {name: 'Switch to the Light Demo'});
    expect(link).toHaveAttribute('href', lightDemoUrl());
    expect(link).toHaveAttribute('href', import.meta.env.BASE_URL);
    expect(link).toHaveAttribute('target', '_self');
    expect(isDisabled(link)).toBe(false);
    expect(screen.getByText(/The light demo opens quickly: a simpler MedApp/)).toBeInTheDocument();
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
