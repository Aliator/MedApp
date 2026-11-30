import {act, screen, within} from '@testing-library/react';
import {FULL_DEMO_VERSION, fullDemoReady, resetFullDemoForTests} from '../test/fullDemo';
import {renderWithApp} from '../test/render';
import {FullDemoProgress, startAgain} from './FullDemoProgress';
import {setStartupStateForTests, type StartupState} from './startup';

const MB = 1024 * 1024;

const downloading = (progress: StartupState['progress']): StartupState => ({
  phase: 'downloading',
  progress,
  version: FULL_DEMO_VERSION,
  size: {bytes: 40 * MB, compressedBytes: 16 * MB},
});

describe('FullDemoProgress', () => {
  beforeEach(() => resetFullDemoForTests());
  afterEach(() => resetFullDemoForTests());

  it('shows how much has downloaded, as a bar with its words', async () => {
    setStartupStateForTests(downloading({backend: {loaded: 100, total: 242, bytes: 20 * MB}, database: {loaded: 2 * MB, total: 4 * MB}}));
    renderWithApp(<FullDemoProgress />);

    const bar = await screen.findByRole('progressbar', {name: 'Getting MedApp ready: 10 of 20 MB'});
    expect(bar).toHaveAttribute('aria-valuenow', '50');
  });

  it('is indeterminate before anything has come, and while the backend starts', async () => {
    setStartupStateForTests(downloading(null));
    renderWithApp(<FullDemoProgress />);

    const bar = await screen.findByRole('progressbar', {name: 'Getting MedApp ready…'});
    expect(bar).not.toHaveAttribute('aria-valuenow');

    act(() => setStartupStateForTests({...downloading(null), phase: 'starting'}));
    expect(await screen.findByRole('progressbar', {name: 'Starting…'})).not.toHaveAttribute('aria-valuenow');
  });

  it('follows the start as it goes, and shows nothing once MedApp is ready', async () => {
    setStartupStateForTests(downloading({backend: {loaded: 10, total: 242, bytes: 4 * MB}, database: {loaded: 0, total: 4 * MB}}));
    renderWithApp(<FullDemoProgress />);
    expect(await screen.findByRole('progressbar', {name: /^Getting MedApp ready: .* of 20 MB$/})).toBeInTheDocument();

    act(() => fullDemoReady());

    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('says when MedApp couldn’t be downloaded, and Try Again reloads the page', async () => {
    setStartupStateForTests({...downloading(null), phase: 'failed', error: 'offline'});
    const reload = vi.spyOn(startAgain, 'reload').mockImplementation(() => {});
    const {user} = renderWithApp(<FullDemoProgress />);

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('MedApp couldn’t be downloaded')).toBeInTheDocument();
    expect(within(alert).getByText(/Check the connection, then try again/)).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', {name: 'Try Again'}));

    expect(reload).toHaveBeenCalledOnce();
  });
});
