import {ADMIN, LAB, STAFF} from './accounts';
import {PATHWAYS, PATIENTS, REFERRALS} from './ids';
import {lightTourHost, whyStepCantOpen} from './lightTourHost';
import {seed} from './seed';
import {demoNavigation} from './session';
import {db, replaceState} from './store';
import {TOUR, type TourStep} from './tour';

const step = (key: string) => TOUR.find((s) => s.key === key)!;
const GONE = 'That record isn’t in your copy of the demo any more. Reset the Demo, below, brings it back.';

describe('the walkthrough in the light demo', () => {
  beforeEach(() => {
    replaceState(seed());
    sessionStorage.clear();
  });

  it('says nothing against a step whose record is there, or that opens no record', () => {
    expect(whyStepCantOpen(step('team-walls'))).toBeNull();
    expect(whyStepCantOpen(step('half-view'))).toBeNull();
    expect(whyStepCantOpen(step('team-calendar'))).toBeNull();
  });

  it('says when a step’s patient, pathway or referral has gone from this copy of the demo', () => {
    db().patients = db().patients.filter((p) => p.id !== PATIENTS.tobiasLund);
    expect(whyStepCantOpen(step('team-walls'))).toBe(GONE);

    db().pathways = db().pathways.filter((p) => p.id !== PATHWAYS.relay);
    expect(whyStepCantOpen(step('relay-triage'))).toBe(GONE);

    const referralStep: TourStep = {key: 'triage', part: 'around', title: 'Triage a referral', path: `/referrals/${REFERRALS.dermatologyToTriage}?tab=history`};
    expect(whyStepCantOpen(referralStep)).toBeNull();
    db().referrals = db().referrals.filter((r) => r.id !== REFERRALS.dermatologyToTriage);
    expect(whyStepCantOpen(referralStep)).toBe(GONE);
  });

  it('gives a step’s own reason, from this copy’s state', () => {
    expect(whyStepCantOpen(step('relay-triage'))).toBeNull();
    const triage = db().pathways.find((p) => p.id === PATHWAYS.relay)!.stages.find((s) => s.name === 'Triage')!;
    triage.completedAtUtc = '2026-11-23T10:00:00Z';

    expect(whyStepCantOpen(step('relay-triage'))).toMatch(/You've finished her Triage already/);
  });

  it('checks a step only while it’s asked, and opens its page as the tour has it', () => {
    db().patients = db().patients.filter((p) => p.id !== PATIENTS.tobiasLund);

    expect(lightTourHost.useWhyStepCantOpen(step('team-walls'), false)).toBeNull();
    expect(lightTourHost.useWhyStepCantOpen(step('team-walls'), true)).toBe(GONE);
    expect(lightTourHost.usePage(`/patients/${PATIENTS.tobiasLund}`)).toBe(`/patients/${PATIENTS.tobiasLund}`);
    expect(lightTourHost.usePage(undefined)).toBeUndefined();
  });

  it('names an account as a step does: the admin, or the person', () => {
    expect(lightTourHost.accountLabel(ADMIN.username)).toBe('the admin');
    expect(lightTourHost.accountLabel(LAB.username)).toBe(LAB.fullName);
    expect(lightTourHost.accountLabel(STAFF.username.toUpperCase())).toBe(STAFF.fullName);
    expect(lightTourHost.accountLabel('nobody')).toBeUndefined();
  });

  it('switches account in the stand-in, then opens the step’s page on its own with a full load', async () => {
    const assign = vi.spyOn(demoNavigation, 'assign').mockImplementation(() => {});
    db().user = ADMIN.username;
    sessionStorage.setItem('medapp.halfView', '/calendar');

    await lightTourHost.switchAccount(LAB.username, `/patients/${PATIENTS.tobiasLund}`);

    expect(db().user).toBe(LAB.username);
    expect(sessionStorage.getItem('medapp.halfView')).toBeNull();
    expect(assign).toHaveBeenCalledWith(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/patients/${PATIENTS.tobiasLund}`);
  });

  it('resets the data to the seed, keeping who’s signed in, and starts again at the start page', async () => {
    const assign = vi.spyOn(demoNavigation, 'assign').mockImplementation(() => {});
    db().user = STAFF.username;
    db().patients = db().patients.filter((p) => p.id !== PATIENTS.tobiasLund);
    localStorage.setItem('medapp.pins', '{}');

    await lightTourHost.resetDemo();

    expect(db().user).toBe(STAFF.username);
    expect(db().patients.some((p) => p.id === PATIENTS.tobiasLund)).toBe(true);
    expect(localStorage.getItem('medapp.pins')).toBeNull();
    expect(assign).toHaveBeenCalledWith(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/`);
  });
});
