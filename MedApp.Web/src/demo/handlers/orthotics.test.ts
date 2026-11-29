import {call, startLightDemo} from '../../test/lightDemo';
import {ADMIN, LOWER_LIMB_ADMIN, STAFF} from '../accounts';
import {PATIENTS, TEAMS} from '../ids';
import {orthoticId} from '../lowerLimb';
import {db} from '../store';
import {daysFrom, today} from '../time';

const URL = `/api/patients/${PATIENTS.joelBrannock}/orthotics`;

describe('custom orthotics in the light demo', () => {
  it("seeds Joel's four, newest first, with dates relative to today, for Lower limb biomechanics", async () => {
    startLightDemo(LOWER_LIMB_ADMIN);

    const list = await call('GET', URL);

    expect(list.status).toBe(200);
    expect(list.body.map((o: {status: string}) => o.status)).toEqual(['BeingMade', 'InUse', 'Replaced', 'Replaced']);
    expect(list.body[1]).toMatchObject({madeOn: daysFrom(-524), teamId: TEAMS.lowerLimb, teamName: 'Lower limb biomechanics', createdByUsername: 'm.castell'});
    expect(list.body.every((o: {madeOn: string}) => o.madeOn <= today())).toBe(true);
    expect(db().activityLog.some((e) => e.action === 'PatientViewed' && e.patientId === PATIENTS.joelBrannock)).toBe(true);
    const one = await call('GET', `${URL}/${orthoticId(2)}`);
    expect(one.body).toMatchObject({name: 'Three-quarter EVA, 4° rearfoot post', status: 'InUse'});
  });

  it("keeps them behind Lower limb's wall: another clinic sees none and gets a 404; an admin reads them", async () => {
    startLightDemo(STAFF);
    expect((await call('GET', URL)).body).toEqual([]);
    expect((await call('GET', `${URL}/${orthoticId(1)}`)).status).toBe(404);
    expect(db().activityLog.some((e) => e.action === 'TeamBoundaryRefused')).toBe(true);

    db().user = ADMIN.username;
    expect((await call('GET', URL)).body).toHaveLength(4);
    expect((await call('POST', URL, {name: 'Insole', madeOn: today(), status: 'InUse'})).status).toBe(403);
  });

  it("records one for the recorder's team, and refuses what the API refuses", async () => {
    startLightDemo(LOWER_LIMB_ADMIN);

    expect((await call('POST', URL, {name: ' ', madeOn: today(), status: 'InUse'})).status).toBe(400);
    expect((await call('POST', URL, {name: 'Insole', madeOn: today(), status: 'Worn'})).status).toBe(400);
    expect((await call('POST', URL, {name: 'Insole', madeOn: daysFrom(1), status: 'InUse'})).status).toBe(400);
    expect((await call('POST', URL, {name: 'Insole', madeOn: today(), status: 'InUse', teamId: TEAMS.dermatology})).status).toBe(400);
    const made = await call('POST', URL, {name: ' Synthetic insole ', madeOn: today(), status: 'BeingMade'});
    expect(made.status).toBe(201);
    expect(made.body).toMatchObject({name: 'Synthetic insole', teamId: TEAMS.lowerLimb, status: 'BeingMade'});
    const logged = db().activityLog.find((e) => e.action === 'PatientUpdated' && e.details?.includes(made.body.id));
    expect(logged?.details).toContain('customOrthotics');
    expect(logged?.details).not.toContain('Synthetic insole');

    db().patients.find((p) => p.id === PATIENTS.joelBrannock)!.isRestricted = true;
    expect((await call('POST', URL, {name: 'Insole', madeOn: today(), status: 'InUse'})).status).toBe(409);
  });
});
