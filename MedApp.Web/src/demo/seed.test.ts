import {PEOPLE, personByUsername} from './accounts';
import {ACTIVITY_TYPES, ALL_IDS, APPOINTMENTS, MORE_APPOINTMENTS, REFERRALS, TEAMS} from './ids';
import {permissionsOf, ROLE_SPECS, type RoleKey} from './roles';
import {CONSENT, LETTERS, LETTER_TEMPLATES, MDT_ITEMS, MDT_MEETINGS} from './slices/clinical';
import {PRACTICES, ROLES} from './slices/setup';
import {LAB_TESTS, RESULTS, SPECIMEN_TYPES, SPECIMENS} from './slices/lab';

const LAB_ID_GROUPS = {LAB_TESTS, RESULTS, SPECIMEN_TYPES, SPECIMENS};
const CLINICAL_ID_GROUPS = {CONSENT, LETTERS, LETTER_TEMPLATES, MDT_ITEMS, MDT_MEETINGS};
import {NHS_NUMBERS, seed} from './seed';
import {thisWeek, today} from './time';

/** The NHS number's check digit (modulus 11), or null when no valid one exists. */
function checkDigit(first9: string): number | null {
  const total = [...first9].reduce((sum, digit, i) => sum + Number(digit) * (10 - i), 0);
  const check = 11 - (total % 11);
  return check === 11 ? 0 : check === 10 ? null : check;
}

describe('the light demo seed', () => {
  it('uses only NHS numbers from the 999 range, each with a valid check digit', () => {
    const state = seed();
    for (const patient of state.patients) {
      expect(patient.nhsNumber).toMatch(/^999\d{7}$/);
      expect(checkDigit(patient.nhsNumber!.slice(0, 9))).toBe(Number(patient.nhsNumber!.slice(9)));
    }
    expect(new Set(NHS_NUMBERS).size).toBe(NHS_NUMBERS.length);
  });

  it('has every fixed ID once', () => {
    const ids = [ALL_IDS, LAB_ID_GROUPS, CLINICAL_ID_GROUPS].flatMap((groups) =>
      Object.values(groups).flatMap((group) => Object.values(group) as string[]),
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('starts signed out, with this week on the calendar', () => {
    const state = seed();
    expect(state.user).toBeNull();
    expect(state.seededOn).toBe(today());
    expect(state.blocks.some((b) => b.date === thisWeek(0))).toBe(true);
    expect(state.meetings[0].date! > today()).toBe(true);
  });

  it('has a pathway on hold, one overdue, and referrals awaiting triage', () => {
    const state = seed();
    expect(state.pathways.some((p) => p.status === 'Blocked')).toBe(true);
    expect(state.pathways.some((p) => p.dueDate < today() && p.status !== 'Completed')).toBe(true);
    expect(state.referrals.filter((r) => r.status === 'AwaitingTriage').length).toBeGreaterThanOrEqual(2);
  });

  it('gives everyone their roles’ permissions and the full demo’s teams', () => {
    const roleKey = (name: string) => (Object.keys(ROLE_SPECS) as RoleKey[]).find((key) => ROLE_SPECS[key].name === name)!;
    for (const person of PEOPLE)
      expect([...person.permissions].sort(), person.username).toEqual(permissionsOf(...person.roles.map(roleKey)).sort());
    expect(ROLE_SPECS.lab.permissions).toContain('ArrangeMeetings');
    const clinics = [TEAMS.dermatology, TEAMS.eyeClinic, TEAMS.lowerLimb];
    for (const username of ['j.whitlock', 'h.marsh']) expect(personByUsername(username)!.teams.map((t) => t.teamId), username).toEqual(clinics);
  });

  it('has the full demo’s archived role, team and activity types', () => {
    const state = seed();
    expect(state.roles.find((r) => r.id === ROLES.allStaff)).toMatchObject({name: 'All staff (before roles)', isArchived: true});
    expect(state.roles.filter((r) => r.isArchived)).toHaveLength(1);
    expect(state.teams.find((t) => t.id === TEAMS.general)).toMatchObject({name: 'General', isArchived: true});
    const archived = state.activityTypes.filter((t) => t.isArchived).map((t) => t.id);
    expect(archived).toEqual([ACTIVITY_TYPES.training, ACTIVITY_TYPES.meeting, ACTIVITY_TYPES.annualLeave, ACTIVITY_TYPES.travel]);
  });

  describe('at awkward moments', () => {
    afterEach(() => vi.useRealTimers());

    for (const at of ['2026-11-18T07:00:00Z', '2026-11-18T09:55:00Z', '2026-11-22T11:00:00Z', '2026-11-22T21:00:00Z']) {
      it(`keeps Harriet Quill's and Ilona Petrova's visits past, and Joel Brannock's fitting ahead, at ${at}`, () => {
        vi.useFakeTimers({toFake: ['Date']});
        vi.setSystemTime(new Date(at));
        const state = seed();
        const visit = (id: string) => state.appointments.find((a) => a.id === id)!;
        expect(visit(MORE_APPOINTMENTS.harrietResults).endUtc! < at).toBe(true);
        expect(visit(MORE_APPOINTMENTS.ilonaSample).endUtc! < at).toBe(true);
        expect(visit(APPOINTMENTS.joelFitting).startUtc! > at).toBe(true);
      });
    }
  });

  it('chooses the directory’s practice for Ellis Varden’s GP and Ruth Penhaligon’s referral', () => {
    const state = seed();
    const draft = state.letters.find((l) => l.id === LETTERS.draft)!;
    expect(draft.recipients[0]).toMatchObject({kind: 'GpPractice', practiceId: PRACTICES.exampleLane});
    expect(state.referralExtras[REFERRALS.eyeToTriage]).toMatchObject({practiceId: PRACTICES.exampleLane});
  });
});
