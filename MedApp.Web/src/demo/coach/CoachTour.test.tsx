import {fireEvent, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {renderWithApp} from '../../test/render';
import {asCurrentUser, startLightDemo} from '../../test/lightDemo';
import {ADMIN, LAB, STAFF} from '../accounts';
import {PATIENTS} from '../ids';
import {demoNavigation} from '../session';
import {TOUR} from '../tour';
import {lightTourHost} from '../lightTourHost';
import {CoachTour} from './CoachTour';
import {coachPosition, resetCoachForTests, setCoachPosition} from './coachState';

const stepIndex = (key: string) => TOUR.findIndex((s) => s.key === key);

describe('CoachTour', () => {
  beforeEach(() => resetCoachForTests());
  afterEach(() => vi.restoreAllMocks());

  it('shows nothing while no tour is under way', () => {
    startLightDemo(STAFF);
    renderWithApp(<CoachTour host={lightTourHost} />, {user: asCurrentUser(STAFF), path: '/'});
    expect(screen.queryByRole('dialog', {name: /Guided tour/})).not.toBeInTheDocument();
  });

  it('opens the step’s page and explains its first highlight', async () => {
    startLightDemo(STAFF);
    setCoachPosition({step: stepIndex('pin-patient'), mark: 0});
    const {router} = renderWithApp(<CoachTour host={lightTourHost} />, {user: asCurrentUser(STAFF), path: '/'});

    expect(await screen.findByRole('dialog', {name: 'Guided tour: Pin a patient'})).toBeInTheDocument();
    expect(screen.getByText(/While it’s open, he shows in the side nav/)).toBeInTheDocument();
    expect(screen.getByText('1 of 3')).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe(`/patients/${PATIENTS.samuelOkafor}`));
  });

  it('moves on with Next and back with Back', async () => {
    const user = userEvent.setup();
    startLightDemo(STAFF);
    const step = stepIndex('pin-patient');
    setCoachPosition({step, mark: 0, opened: `${step}:0`});
    renderWithApp(<CoachTour host={lightTourHost} />, {user: asCurrentUser(STAFF), path: `/patients/${PATIENTS.samuelOkafor}`});

    await user.click(await screen.findByRole('button', {name: 'Next'}));
    expect(await screen.findByText('2 of 3')).toBeInTheDocument();
    expect(coachPosition()).toMatchObject({step, mark: 1});
    await user.click(screen.getByRole('button', {name: 'Back'}));
    expect(await screen.findByText('1 of 3')).toBeInTheDocument();
  });

  it('switches account first when the step needs another, with a full load to its page', async () => {
    const assign = vi.spyOn(demoNavigation, 'assign').mockImplementation(() => {});
    startLightDemo(ADMIN);
    setCoachPosition({step: stepIndex('team-walls'), mark: 0});
    renderWithApp(<CoachTour host={lightTourHost} />, {user: asCurrentUser(ADMIN), path: '/'});

    expect(await screen.findByText(`Switching to ${LAB.fullName}…`)).toBeInTheDocument();
    await waitFor(() => expect(assign).toHaveBeenCalledWith(expect.stringContaining(`/patients/${PATIENTS.tobiasLund}`)));
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it('says when what it points at isn’t on the page', async () => {
    startLightDemo(ADMIN);
    const step = stepIndex('colours');
    setCoachPosition({step, mark: 1, opened: `${step}:0`});
    renderWithApp(<CoachTour host={lightTourHost} />, {user: asCurrentUser(ADMIN), path: '/'});
    expect(await screen.findByText('It isn’t showing on this page right now.', {}, {timeout: 8000})).toBeInTheDocument();
  }, 10000);

  describe('in the side nav', () => {
    const box = (left: number, top: number, width: number, height: number) =>
      ({left, top, width, height, right: left + width, bottom: top + height, x: left, y: top}) as DOMRect;

    /** A side nav (its right edge at 260) with one row, as Astryx draws a row with a menu: round its control and menu button. */
    function sideNav(control: string, rows = '') {
      document.body.insertAdjacentHTML(
        'beforeend',
        `<nav class="astryx-side-nav" data-testid="nav">${rows}<div class="astryx-side-nav-item" data-testid="row">${control}<span><button aria-label="Row options"></button></span></div></nav>`,
      );
      vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
        return (this.closest('[hidden]') ? [] : [box(0, 0, 1, 1)]) as unknown as DOMRectList;
      });
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        if (this.matches('nav')) return box(0, 0, 260, 700);
        if (this.closest('[data-testid=row]')) return box(8, 300, 244, 40);
        return box(0, 0, 352, 200);
      });
    }

    afterEach(() => document.querySelector('[data-testid=nav]')?.remove());

    it('highlights a nav item’s whole row, and sets the card right of the nav, level with it', async () => {
      startLightDemo(STAFF);
      const step = stepIndex('half-view');
      setCoachPosition({step, mark: 0, opened: `${step}:0`});
      sideNav('<a href="/patients">Patients</a>');
      renderWithApp(<CoachTour host={lightTourHost} />, {user: asCurrentUser(STAFF), path: '/account'});

      await waitFor(() => expect(screen.getByTestId('row')).toHaveAttribute('data-coach-target'));
      expect(screen.getByRole('link', {name: 'Patients'})).not.toHaveAttribute('data-coach-target');
      await waitFor(() => expect(screen.getByRole('dialog', {name: /Guided tour/})).toHaveStyle({left: '276px', top: '220px'}));
    });

    it('does it by clicking the nav item’s own control, not its row', async () => {
      const user = userEvent.setup();
      startLightDemo(STAFF);
      const step = stepIndex('notepad');
      setCoachPosition({step, mark: 0, opened: `${step}:0`});
      sideNav('<button data-notepad-toggle>Notepad</button>');
      const toggle = vi.fn();
      document.querySelector('[data-notepad-toggle]')!.addEventListener('click', toggle);
      renderWithApp(<CoachTour host={lightTourHost} />, {user: asCurrentUser(STAFF), path: '/'});

      await user.click(await screen.findByRole('button', {name: 'Do It for Me'}));
      expect(toggle).toHaveBeenCalledTimes(1);
      expect(coachPosition()).toMatchObject({step, mark: 1});
    });

    it('does it by clicking the item it found, even once the menu holding it has closed', async () => {
      startLightDemo(STAFF);
      const step = stepIndex('half-view');
      setCoachPosition({step, mark: 1, opened: `${step}:0`});
      const item = '<div role="menu"><div role="menuitem">Open in half view on the right</div></div>';
      sideNav(`<a href="/patients">Patients</a>${item}`, `<div class="astryx-side-nav-item"><a href="/referrals">Referrals</a><span hidden>${item}</span></div>`);
      const [referrals, patients] = [...document.querySelectorAll<HTMLElement>('[role=menuitem]')];
      const [openReferrals, openPatients] = [vi.fn(), vi.fn()];
      referrals.addEventListener('click', openReferrals);
      patients.addEventListener('click', openPatients);
      renderWithApp(<CoachTour host={lightTourHost} />, {user: asCurrentUser(STAFF), path: '/account'});

      const doIt = await screen.findByRole('button', {name: 'Do It for Me'});
      // The press on the card closes the menu (light dismiss) before its click.
      patients.parentElement!.hidden = true;
      fireEvent.click(doIt);
      expect(openPatients).toHaveBeenCalledTimes(1);
      expect(openReferrals).not.toHaveBeenCalled();
    });
  });

  it('ends with End Tour', async () => {
    const user = userEvent.setup();
    startLightDemo(ADMIN);
    setCoachPosition({step: stepIndex('colours'), mark: 1, opened: `${stepIndex('colours')}:0`});
    renderWithApp(<CoachTour host={lightTourHost} />, {user: asCurrentUser(ADMIN), path: '/'});
    await user.click(await screen.findByRole('button', {name: 'End Tour'}));
    expect(coachPosition()).toBeNull();
    await waitFor(() => expect(screen.queryByRole('dialog', {name: /Guided tour/})).not.toBeInTheDocument());
  });
});
