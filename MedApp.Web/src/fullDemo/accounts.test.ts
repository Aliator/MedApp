import {FULL_DEMO_VERSION} from '../test/fullDemo';
import {accountDescription, accountLabel, orderAccounts} from './accounts';

const byName = (username: string) => FULL_DEMO_VERSION.accounts.find((a) => a.username === username)!;

const LOWER_LIMB_ADMIN = {
  username: 'm.castell',
  fullName: 'Mia Castell',
  jobTitle: 'Clinical lead podiatrist',
  roles: ['Clinician'],
  teams: ['Lower limb biomechanics (clinic admin)'],
};

describe('full demo accounts', () => {
  it('puts the demo accounts first, the walkthrough’s and then the clinics’, then everyone else', () => {
    const {demo, others} = orderAccounts([LOWER_LIMB_ADMIN, ...FULL_DEMO_VERSION.accounts]);
    expect(demo.map((a) => a.username)).toEqual(['admin', 'n.thornbury', 'r.aldous', 's.varma', 'm.castell']);
    expect(others.map((a) => a.username)).toEqual(['j.whitlock']);
  });

  it('leaves out a demo account the database doesn’t have', () => {
    expect(orderAccounts(FULL_DEMO_VERSION.accounts).demo.map((a) => a.username)).toEqual(['admin', 'n.thornbury', 'r.aldous', 's.varma']);
  });

  it('describes each in a line, as the light demo does', () => {
    expect(accountDescription(byName('admin'))).toBe('Admin, read only. Centre administrator.');
    expect(accountDescription(byName('n.thornbury'))).toBe('Clinic admin (Dermatology). Clinician. Consultant dermatologist.');
    expect(accountDescription(byName('r.aldous'))).toBe('Staff (Lab). Lab and Pathologist. Consultant histopathologist.');
    expect(accountDescription(LOWER_LIMB_ADMIN)).toBe('Clinic admin (Lower limb biomechanics). Clinician. Clinical lead podiatrist.');
    expect(accountDescription(byName('j.whitlock'))).toBe('Staff (Dermatology and Eye clinic). Manager. Service manager.');
    expect(accountDescription({...byName('j.whitlock'), teams: []})).toBe('Staff. Manager. Service manager.');
  });

  it('names the admin as such, and everyone else by name', () => {
    expect(accountLabel(byName('admin'))).toBe('the admin');
    expect(accountLabel(byName('s.varma'))).toBe('Saira Varma');
  });
});
