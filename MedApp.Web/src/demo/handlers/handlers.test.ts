import {call, startLightDemo} from '../../test/lightDemo';
import {addOtherClinic, OTHER_CLINIC} from '../../test/otherClinic';
import {ADMIN, EYE_CLINIC_ADMIN, HALLWORTH, LAB, LOWER_LIMB_ADMIN, PEOPLE, personById, STAFF} from '../accounts';
import {MEETINGS, PATHWAYS, PATIENTS, REFERRALS, TEMPLATES, USERS} from '../ids';
import {db} from '../store';
import {today} from '../time';
import {auditEntries} from './adminLogs';

const isCurrent = (stage: {isCurrent: boolean}) => stage.isCurrent;

/** A UTC time a few days ahead, on the hour. */
function daysAhead(days: number, hour: number): Date {
  const date = new Date(Date.now() + days * 86400_000);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
}

/** A UTC time on a weekday at least two days back, on the hour. */
function weekdayBack(hour: number): Date {
  const date = new Date(Date.now() - 2 * 86400_000);
  while (date.getUTCDay() === 0 || date.getUTCDay() === 6) date.setUTCDate(date.getUTCDate() - 1);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
}

describe('the light demo handlers', () => {
  it('signs in only as one of the demo accounts, and out again', async () => {
    startLightDemo(null);
    expect((await call('GET', '/api/auth/whoami')).body.isAuthenticated).toBe(false);
    expect((await call('POST', '/api/auth/login', {username: 'j.whitlock', password: 'x'})).status).toBe(401);
    expect((await call('POST', '/api/auth/login', {username: STAFF.username, password: 'x'})).status).toBe(200);
    const whoami = (await call('GET', '/api/auth/whoami')).body;
    expect(whoami).toMatchObject({isAuthenticated: true, name: STAFF.username, roles: ['Clinician']});
    expect(whoami.permissions).not.toContain('ViewInsights');
    await call('POST', '/api/auth/logout');
    expect((await call('GET', '/api/pathways/patient-pathways/search')).status).toBe(401);
  });

  it('finishes the current stage, and moves on to the next', async () => {
    // Histology is the lab's stage (the relay), finished by authorising its lab case (MC16).
    startLightDemo(LAB);
    const before = (await call('GET', `/api/pathways/patient-pathways/${PATHWAYS.histologyToFinish}`)).body;
    const current = before.stages.find(isCurrent);
    expect(current.name).toBe('Histology');
    const labCase = (await call('GET', `/api/lab-cases/${current.labCaseId}`)).body;
    expect((await call('POST', `/api/lab-cases/${labCase.id}/report`, {results: 'Compound naevus (synthetic).', expectedVersion: labCase.version})).status).toBe(200);
    // The results are on the stage; the lab finishes it by hand, which sends the pathway back (the owner, 19 Nov).
    expect((await call('POST', `/api/pathways/patient-pathways/${PATHWAYS.histologyToFinish}/stages/${current.id}/finish`, {})).status).toBe(200);
    const after = await call('GET', `/api/pathways/patient-pathways/${PATHWAYS.histologyToFinish}`);
    expect(after.body.stages.find(isCurrent).name).toBe('Histology result');
    expect(after.body.completedStageCount).toBe(4);
  });

  it('asks for a reason to finish a stage whose visit wasn’t attended', async () => {
    startLightDemo(STAFF);
    // Tobias Lund's changing mole check: Triage needs no visit; the dermoscopy needs one, not booked.
    const url = `/api/pathways/patient-pathways/${PATHWAYS.unassigned}`;
    const triage = (await call('GET', url)).body.currentStageId;
    const pathway = (await call('POST', `${url}/stages/${triage}/finish`, {})).body;
    expect(pathway.stages.find(isCurrent).name).toBe('Dermoscopy assessment');
    const finish = `${url}/stages/${pathway.currentStageId}/finish`;
    expect((await call('POST', finish, {outcome: 'Looks benign'})).status).toBe(409);
    expect((await call('POST', finish, {outcome: 'Looks benign', withoutVisit: true, reason: 'Done at the GP'})).status).toBe(200);
  });

  it('puts a pathway on hold with a reason, and takes it off again', async () => {
    startLightDemo(STAFF);
    const status = `/api/pathways/patient-pathways/${PATHWAYS.followUpBooked}/status`;
    expect((await call('POST', status, {status: 'Blocked'})).status).toBe(400);
    const held = (await call('POST', status, {status: 'Blocked', reason: 'Waiting for results'})).body;
    expect(held).toMatchObject({status: 'Blocked', blockedFromStatus: 'InProgress', allowedStatusChanges: ['InProgress', 'Cancelled']});
    expect((await call('POST', status, {status: 'InProgress'})).body.status).toBe('InProgress');
  });

  it('accepts a referral into a new pathway, once, and only for a member of its team', async () => {
    addOtherClinic(startLightDemo(STAFF).state);
    const other = await call('POST', `/api/referrals/${OTHER_CLINIC.referralId}/accept`, {
      templateId: TEMPLATES.suspectedSkinCancer,
      priority: 'Urgent',
    });
    // Another team's referral is behind the team wall: not found, as if it weren't there.
    expect(other.status).toBe(404);
    const accepted = await call('POST', `/api/referrals/${REFERRALS.dermatologyToTriage}/accept`, {
      templateId: TEMPLATES.suspectedSkinCancer,
      priority: 'Urgent',
      expectedVersion: 1,
    });
    expect(accepted.status).toBe(200);
    expect(accepted.body).toMatchObject({patientId: PATIENTS.oliverMaddox, templateName: 'Suspected skin cancer', status: 'Unassigned'});
    const referral = (await call('GET', `/api/referrals/${REFERRALS.dermatologyToTriage}`)).body;
    expect(referral).toMatchObject({status: 'Accepted', pathwayId: accepted.body.id, canTriage: false});
    const again = await call('POST', `/api/referrals/${REFERRALS.dermatologyToTriage}/accept`, {templateId: TEMPLATES.suspectedSkinCancer, priority: 'High'});
    expect(again.status).toBe(409);
  });

  it('puts a meeting on the calendars of those invited, and tells them', async () => {
    startLightDemo(ADMIN);
    const start = daysAhead(2, 10);
    const created = await call('POST', '/api/calendar/meetings', {
      title: 'Demo planning',
      startUtc: start.toISOString(),
      endUtc: new Date(start.getTime() + 3600_000).toISOString(),
      attendeeUserIds: [STAFF.id],
    });
    expect(created.status).toBe(200);
    db().user = STAFF.username;
    const date = created.body.date;
    const calendar = (await call('GET', `/api/calendar?From=${date}&To=${date}`)).body;
    expect(calendar.meetings.map((m: {title: string}) => m.title)).toContain('Demo planning');
    const notifications = (await call('GET', '/api/notifications')).body;
    expect(notifications.items[0]).toMatchObject({kind: 'MeetingInvited', meetingId: created.body.id});
  });

  it('lets a meeting’s organiser change and cancel it after it has ended, moving it to a past day too, and nobody else', async () => {
    // Meetings are always editable (the owner's decision), as in the API.
    startLightDemo(ADMIN);
    const ahead = daysAhead(2, 10);
    const created = (
      await call('POST', '/api/calendar/meetings', {
        title: 'Demo review',
        startUtc: ahead.toISOString(),
        endUtc: new Date(ahead.getTime() + 3600_000).toISOString(),
        attendeeUserIds: [STAFF.id],
      })
    ).body;
    const back = weekdayBack(10);
    const change = (meeting: {lastUpdated: string}, title: string) => ({
      title,
      startUtc: back.toISOString(),
      endUtc: new Date(back.getTime() + 3600_000).toISOString(),
      attendeeUserIds: [STAFF.id],
      expectedLastUpdated: meeting.lastUpdated,
    });
    const moved = await call('PUT', `/api/calendar/meetings/${created.id}`, change(created, 'Demo review'));
    expect(moved.status).toBe(200);
    expect(moved.body).toMatchObject({startUtc: back.toISOString(), canEdit: true, canReply: false});
    const renamed = await call('PUT', `/api/calendar/meetings/${created.id}`, change(moved.body, 'Demo review, notes added'));
    expect(renamed.body).toMatchObject({title: 'Demo review, notes added', canEdit: true});

    // Its attendee, who can arrange meetings too, didn't organise it.
    db().user = STAFF.username;
    expect((await call('GET', `/api/calendar/meetings/${created.id}`)).body.canEdit).toBe(false);
    expect((await call('PUT', `/api/calendar/meetings/${created.id}`, change(renamed.body, 'x'))).status).toBe(403);
    expect((await call('DELETE', `/api/calendar/meetings/${created.id}`)).status).toBe(403);

    db().user = ADMIN.username;
    expect((await call('DELETE', `/api/calendar/meetings/${created.id}`)).status).toBeLessThan(300);
    expect(db().meetings.some((m) => m.id === created.id)).toBe(false);
  });

  it('refuses a meeting to someone who can’t arrange them, and lets them reply to one', async () => {
    // A nurse (Bea Sandiford, invited to the skin MDT): the Nurse role doesn't arrange meetings.
    const nurse = personById(USERS.sandiford)!;
    expect(nurse.permissions).not.toContain('ArrangeMeetings');
    startLightDemo(nurse);
    expect((await call('POST', '/api/calendar/meetings', {title: 'x'})).status).toBe(403);
    expect((await call('GET', `/api/calendar/meetings/${MEETINGS.skinMdt}`)).body.myReply).toBe('NoReply');
    const declined = await call('PUT', `/api/calendar/meetings/${MEETINGS.skinMdt}/reply`, {reply: 'Declined'});
    expect(declined.body.myReply).toBe('Declined');
  });

  it('lets every clinic and lab account arrange meetings', () => {
    for (const person of [STAFF, EYE_CLINIC_ADMIN, LOWER_LIMB_ADMIN, HALLWORTH, LAB]) expect(person.permissions).toContain('ArrangeMeetings');
  });

  it('lists the viewer’s own team first, then everyone else, each in its order', async () => {
    startLightDemo(STAFF);
    const ids = (await call('GET', '/api/calendar/staff')).body.map((s: {userId: string}) => s.userId);
    const dermatology = [STAFF.id, USERS.whitlock, USERS.sandiford, USERS.marsh, HALLWORTH.id];
    expect(ids).toEqual([...dermatology, ...PEOPLE.map((p) => p.id).filter((id) => !dermatology.includes(id))]);

    // With a permission, only its holders, the team first still.
    const arrangers = (await call('GET', '/api/calendar/staff?permission=ArrangeMeetings')).body.map((s: {userId: string}) => s.userId);
    expect(arrangers.slice(0, 3)).toEqual([STAFF.id, USERS.whitlock, HALLWORTH.id]);
    expect(arrangers).not.toContain(USERS.sandiford);

    // An admin, in no team, gets everyone in order.
    startLightDemo(ADMIN);
    expect((await call('GET', '/api/calendar/staff')).body.map((s: {userId: string}) => s.userId)).toEqual(PEOPLE.map((p) => p.id));
  });

  it('books a stage’s visit, which shows on the pathway and the timeline', async () => {
    startLightDemo(STAFF);
    const pathway = (await call('GET', `/api/pathways/patient-pathways/${PATHWAYS.biopsyToBook}`)).body;
    const start = daysAhead(3, 11);
    const booked = await call('POST', '/api/appointments', {
      patientId: PATIENTS.ellisVarden,
      pathwayId: PATHWAYS.biopsyToBook,
      stageId: pathway.currentStageId,
      staffUserId: STAFF.id,
      startUtc: start.toISOString(),
      endUtc: new Date(start.getTime() + 30 * 60000).toISOString(),
    });
    expect(booked.body).toMatchObject({status: 'Booked', stageName: 'Take biopsy', staffUsername: STAFF.username});
    const onPathway = (await call('GET', `/api/appointments/search?PathwayId=${PATHWAYS.biopsyToBook}&PageSize=100`)).body;
    expect(onPathway.items.map((a: {id: string}) => a.id)).toContain(booked.body.id);
    const timeline = (await call('GET', `/api/patients/${PATIENTS.ellisVarden}/timeline?PageSize=50`)).body;
    expect(timeline.items.map((e: {action: string}) => e.action)).toContain('AppointmentBooked');
  });

  it('pages a patient’s timeline, newest first', async () => {
    startLightDemo(ADMIN);
    const first = (await call('GET', `/api/patients/${PATIENTS.priyaHolloway}/timeline?PageSize=3`)).body;
    expect(first.items).toHaveLength(3);
    expect(first.items[0].atUtc >= first.items[2].atUtc).toBe(true);
    const next = (await call('GET', `/api/patients/${PATIENTS.priyaHolloway}/timeline?PageSize=3&Before=${encodeURIComponent(first.nextCursor)}`)).body;
    expect(next.items[0].id).not.toBe(first.items[0].id);
  });

  it('lists my work, and counts referrals awaiting triage in my teams', async () => {
    startLightDemo(STAFF);
    const mine = (await call('GET', '/api/pathways/patient-pathways/search?AssignedToMe=true&PageSize=50')).body;
    expect(mine.items.length).toBeGreaterThan(0);
    expect(mine.items.every((p: {assignees: string[]}) => p.assignees.includes(STAFF.username))).toBe(true);
    expect((await call('GET', '/api/referrals/awaiting-triage/count')).body).toEqual({count: 2, inYourTeams: true});
  });

  it('keeps each account’s notepad and settings apart', async () => {
    startLightDemo(ADMIN);
    await call('PUT', '/api/me/notepad', {text: 'Admin’s note'});
    await call('PUT', '/api/auth/me/settings', {settings: '{"medapp.colorMode":"light"}'});
    db().user = STAFF.username;
    expect((await call('GET', '/api/me/notepad')).body.text).toBe('');
    expect((await call('GET', '/api/auth/me/settings')).body.settings).toBeNull();
    expect(db().notepads[USERS.admin].text).toBe('Admin’s note');
  });

  it('shows Insights from the demo’s pathways', async () => {
    startLightDemo(ADMIN);
    const insights = (await call('GET', '/api/pathways/insights?Weeks=4')).body;
    expect(insights.overdue.current).toBe(1);
    expect(insights.throughput).toHaveLength(4);
    expect(insights.stageTimes.length).toBeGreaterThan(0);
  });

  it('records a choice node’s outcome, adding that outcome’s stages and only those (the owner’s model)', async () => {
    startLightDemo(STAFF);
    const url = `/api/pathways/patient-pathways/${PATHWAYS.branchToChoose}`;
    const pathway = (await call('GET', url)).body;
    // At first it holds only the stages up to its first choice node: Triage (done), then the dermoscopy.
    expect(pathway.stages.map((s: {name: string}) => s.name)).toEqual(['Triage', 'Dermoscopy assessment']);
    const node = pathway.stages.find(isCurrent);
    expect(node).toMatchObject({choiceKind: 'Assessment', needsOutcome: true, outcome: null});
    expect(node.outcomes).toEqual([
      {name: 'Looks benign', stageNames: ['Agree care plan', 'Final letter to GP']},
      {name: 'Actinic keratosis', stageNames: ['Refer to GP']},
      {name: 'Suspected BCC', stageNames: ['Refer to hospital']},
      {name: 'Suspected SCC', stageNames: ['Urgent hospital referral']},
      {name: 'Suspected melanoma', stageNames: ['Urgent hospital referral']},
      {name: 'Uncertain: biopsy', stageNames: ['Take biopsy', 'Histology', 'Histology result']},
    ]);
    // None is pre-selected: finishing without one is refused, and so is a name not among them.
    const finish = `${url}/stages/${node.id}/finish`;
    expect((await call('POST', finish, {})).status).toBe(400);
    expect((await call('POST', finish, {outcome: 'Treat directly'})).status).toBe(400);
    const after = (await call('POST', finish, {outcome: 'uncertain: biopsy'})).body;
    expect(after.stages.map((s: {name: string}) => s.name)).toEqual(['Triage', 'Dermoscopy assessment', 'Take biopsy', 'Histology', 'Histology result']);
    expect(after.stages[1]).toMatchObject({outcome: 'Uncertain: biopsy', needsOutcome: false});
    expect(after.stages.find(isCurrent).name).toBe('Take biopsy');
    // Progress counts the stages it has, and nothing is struck through: the other outcomes' stages never appear.
    expect([after.completedStageCount, after.stageCount, after.skippedStageCount]).toEqual([2, 5, 0]);
  });

  it('runs an added route side by side with the template’s (MC8, MC10)', async () => {
    startLightDemo(STAFF);
    const url = `/api/pathways/patient-pathways/${PATHWAYS.forkedTests}`;
    let pathway = (await call('GET', url)).body;
    // Biopsy another lesion was added after the dermoscopy: both biopsies are taken, so both Histology stages are current.
    const [histology, second] = pathway.stages.filter(isCurrent);
    expect([histology.name, second.name]).toEqual(['Histology', 'Histology']);
    expect(pathway.currentStageIds).toEqual([histology.id, second.id]);
    expect(second.branchAdditionId).toBe(pathway.branchAdditions[0].id);
    const review = pathway.stages.find((s: {name: string}) => s.name === 'Histology result');
    expect(review.predecessorIds).toEqual([histology.id]);
    // Both are the lab's (the relay): the lab finishes them, each on its own. The first's case waits for a sample that
    // never came here (set aside below: an open case's stage is finished only by authorising it, MC16); the second's
    // closed with a repeat requested (MC22), so nothing holds it.
    expect((await call('POST', `${url}/stages/${histology.id}/finish`, {})).status).toBe(409);
    db().user = LAB.username;
    expect((await call('POST', `${url}/stages/${histology.id}/finish`, {})).status).toBe(409);
    pathway = (await call('POST', `${url}/stages/${second.id}/finish`, {})).body;
    expect(pathway.stages.filter(isCurrent).map((s: {id: string}) => s.id)).toEqual([histology.id]);
    for (const c of db().labCases.filter((x) => x.pathwayId === PATHWAYS.forkedTests)) c.status = 'EnteredInError';
    pathway = (await call('POST', `${url}/stages/${histology.id}/finish`, {})).body;
    expect(pathway.stages.filter(isCurrent).map((s: {id: string}) => s.id)).toEqual([review.id]);
    expect(pathway.stages.find(isCurrent)).toMatchObject({handedOverFromTeamName: 'Lab'});
  });

  it('adds a template’s branch on new information, with a reason kept out of the audit log (MC10)', async () => {
    startLightDemo(STAFF);
    const url = `/api/pathways/patient-pathways/${PATHWAYS.histologyToFinish}`;
    let pathway = (await call('GET', url)).body;
    const stage = (name: string) => pathway.stages.find((s: {name: string}) => s.name === name);
    const dermoscopy = stage('Dermoscopy assessment');
    // Listed in the template's order, none chosen: the reviewed route, then the repeats its loops became. A second
    // biopsy may follow the dermoscopy only; a repeat biopsy, the lab's histology.
    expect(pathway.addableBranches.map((b: {name: string}) => b.name)).toEqual(['Biopsy another lesion', 'Repeat biopsy']);
    const another = pathway.addableBranches[0];
    expect(another.afterStageIds).toEqual([dermoscopy.id]);
    expect(pathway.addableBranches[1].afterStageIds).toEqual([stage('Histology').id]);
    const add = {templateBranchId: another.templateBranchId, afterStageId: dermoscopy.id};
    expect((await call('POST', `${url}/branches`, {...add, reason: ' '})).status).toBe(400);
    const reason = 'A second lesion on the left shoulder';
    pathway = (await call('POST', `${url}/branches`, {...add, reason})).body;
    const [biopsy, histology] = pathway.branchAdditions[0].stageIds;
    expect(pathway.stages.find((s: {id: string}) => s.id === biopsy).predecessorIds).toEqual([dermoscopy.id]);
    // It runs beside what's left, on a route of its own (routes may end anywhere): the pathway counts it.
    expect(pathway.stages.at(-1).id).toBe(histology);
    expect(pathway.stages.at(-1)).toMatchObject({name: 'Histology', ownerTeamName: 'Lab'});
    expect(pathway.stageCount).toBe(7);
    expect(pathway.branchAdditions[0]).toMatchObject({name: 'Biopsy another lesion', reason, addedByUsername: STAFF.username});
    // Not repeatable: once is all.
    expect((await call('POST', `${url}/branches`, {...add, reason})).status).toBe(409);
    const entry = auditEntries().find((e) => e.action === 'BranchAdded' && e.patientPathwayId === PATHWAYS.histologyToFinish);
    expect(entry?.details).toContain('Biopsy another lesion');
    expect(entry?.details).not.toContain(reason);
  });

  it('skips an optional stage with a reason, and reinstates it', async () => {
    startLightDemo(STAFF);
    const url = `/api/pathways/patient-pathways/${PATHWAYS.unassigned}`;
    // Tobias Lund's changing mole check, at Triage: Dermatology's templates have no optional stage, so one is made here.
    const stored = db().pathways.find((p) => p.id === PATHWAYS.unassigned)!;
    stored.status = 'InProgress';
    const triage = stored.stages.find((s) => s.name === 'Triage')!;
    triage.isOptional = true;
    let pathway = (await call('GET', url)).body;
    expect(pathway.stages.find(isCurrent)).toMatchObject({id: triage.id, isOptional: true, canSkip: true});
    expect((await call('POST', `${url}/stages/${triage.id}/skip`, {})).status).toBe(400);
    pathway = (await call('POST', `${url}/stages/${triage.id}/skip`, {reason: 'NotNeeded'})).body;
    expect(pathway.stages.find(isCurrent).id).not.toBe(triage.id);
    pathway = (await call('POST', `${url}/stages/${triage.id}/reinstate`, {reason: 'Wanted after all'})).body;
    expect(pathway.stages.find(isCurrent).id).toBe(triage.id);
  });

  it('refuses to finish a stage that needs consent until it’s recorded', async () => {
    startLightDemo(STAFF);
    const url = `/api/pathways/patient-pathways/${PATHWAYS.biopsyToBook}`;
    const photos = (await call('GET', url)).body.stages.find(isCurrent);
    expect(photos).toMatchObject({name: 'Take biopsy', needsConsent: true});
    const refused = await call('POST', `${url}/stages/${photos.id}/finish`, {});
    expect(refused.status).toBe(409);
  });

  it('keeps the stage library and templates, and refuses deleting what’s in use', async () => {
    startLightDemo(ADMIN);
    const definitions = (await call('GET', '/api/pathways/patient-pathway-stage/definitions')).body;
    const histology = definitions.find((d: {name: string}) => d.name === 'Histology');
    expect(histology.canBeDeleted).toBe(false);
    expect((await call('DELETE', `/api/pathways/patient-pathway-stage/definitions/${histology.id}`)).status).toBe(409);
    const made = await call('POST', '/api/pathways/patient-pathway-stage/definitions', {name: 'Phone review', visitRequirement: 'None'});
    expect(made.status).toBe(201);
    const badBranch = await call('POST', '/api/pathways/patient-pathway-stage/templates', {
      name: 'Phone pathway',
      teamId: definitions.length && db().teams[0].id,
      stageDefinitionIdsInOrder: [made.body.id, histology.id],
      // A choice node needs routes, and at least two outcomes.
      stageOptions: [{choiceKind: 'Assessment'}, {}],
    });
    expect(badBranch.status).toBe(400);
    const template = await call('POST', '/api/pathways/patient-pathway-stage/templates', {
      name: 'Phone pathway',
      teamId: db().teams[0].id,
      stageDefinitionIdsInOrder: [made.body.id, histology.id],
    });
    expect(template.status).toBe(201);
    expect((await call('DELETE', `/api/pathways/patient-pathway-stage/templates/${TEMPLATES.suspectedSkinCancer}`)).status).toBe(409);
    expect((await call('DELETE', `/api/pathways/patient-pathway-stage/templates/${template.body.id}`)).status).toBe(204);
  });

  it('lets staff ask for a note to be deleted, and an admin delete it', async () => {
    startLightDemo(STAFF);
    const url = `/api/pathways/patient-pathways/${PATHWAYS.biopsyToBook}`;
    const note = (await call('GET', url)).body.noteList[0];
    expect(note).toMatchObject({canDelete: false, canRequestDeletion: true});
    const asked = await call('POST', `${url}/notes/${note.id}/deletion-requests`, {reason: 'WrongPatient'});
    expect(asked.status).toBe(201);
    db().user = ADMIN.username;
    const request = (await call('GET', `/api/pathways/note-deletion-requests/${asked.body.deletionRequestId}`)).body;
    expect(request).toMatchObject({status: 'Pending', canDecide: true});
    const decided = (await call('POST', `/api/pathways/note-deletion-requests/${request.id}/decision`, {deleteNote: true, expectedVersion: 1})).body;
    expect(decided.status).toBe('Approved');
    expect((await call('GET', url)).body.noteList).toHaveLength(0);
  });

  it('logs a data request, checks identity, records the review, refuses the pack and records it sent', async () => {
    startLightDemo(ADMIN);
    const patientId = db().pathways.find((p) => p.notes.length > 0)?.patientId ?? db().patients[0].id;
    const created = await call('POST', '/api/data-requests', {patientId, receivedOn: '2026-01-31', requestedByPatient: true});
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({status: 'Open', firstDueOn: '2026-02-28', dueOn: '2026-02-28', canManage: true, canMakePack: false});
    expect(created.body.packBlockedReason).toBe('Record the identity check first.');
    const id = created.body.id;

    const list = (await call('GET', '/api/data-requests/search?AwaitingReview=true')).body;
    expect(list.items.map((r: {id: string}) => r.id)).toContain(id);

    const checked = await call('POST', `/api/data-requests/${id}/identity-check`, {checkedOn: '2026-02-01', method: 'InPerson', expectedVersion: 1});
    expect(checked.body).toMatchObject({identityCheckMethod: 'InPerson', version: 2});
    expect((await call('POST', `/api/data-requests/${id}/extension`, {months: 1, reason: 'Complex', expectedVersion: 1})).status).toBe(409);

    const items = (await call('GET', `/api/data-requests/${id}/review-items`)).body;
    const withheld = items.slice(0, 1).map((item: {kind: string; itemId: string}) => ({kind: item.kind, itemId: item.itemId, reason: 'Serious harm'}));
    const reviewed = await call('PUT', `/api/data-requests/${id}/review`, {withheld, expectedVersion: 2});
    expect(reviewed.body).toMatchObject({canMakePack: true, packBlockedReason: null, withheld});

    const pack = await call('GET', `/api/data-requests/${id}/pack`);
    expect(pack.status).toBe(501);
    expect(pack.body.title).toBe('The data-request pack isn’t in the light demo.');

    const sent = await call('POST', `/api/data-requests/${id}/sent`, {sentOn: '2026-02-10', method: 'Post', expectedVersion: 3});
    expect(sent.body).toMatchObject({status: 'Sent', canManage: false, canReview: false});
    expect((await call('GET', '/api/data-requests/search?Status=Sent')).body.totalCount).toBe(1);
  });

  it('seeds an open data request due within the week, and counts the open and due soon for the admin’s home page', async () => {
    startLightDemo(ADMIN);
    const logged = db().activityLog.length;
    expect((await call('GET', '/api/data-requests/count')).body).toEqual({open: 1, dueSoon: 1});
    expect(db().activityLog).toHaveLength(logged);
    const seeded = (await call('GET', '/api/data-requests/search?Status=Open')).body.items;
    expect(seeded).toMatchObject([{patientId: PATIENTS.tobiasLund, status: 'Open', isIdentityChecked: true, isReviewed: false, isOverdue: false}]);

    const created = await call('POST', '/api/data-requests', {patientId: PATIENTS.ellisVarden, receivedOn: today(), requestedByPatient: true});
    expect(created.status).toBe(201);
    expect((await call('GET', '/api/data-requests/count')).body).toEqual({open: 2, dueSoon: 1});

    startLightDemo(STAFF);
    expect((await call('GET', '/api/data-requests/count')).status).toBe(403);
  });

  it('keeps data requests to admins: a clinician can neither see, log nor review one', async () => {
    // Only ManagePrivacy deals with data requests (the owner's decision), as in the API.
    startLightDemo(STAFF);
    expect((await call('GET', '/api/data-requests/search')).status).toBe(403);
    expect((await call('POST', '/api/data-requests', {patientId: PATIENTS.ellisVarden, receivedOn: '2026-01-01', requestedByPatient: true})).status).toBe(403);
    expect((await call('PUT', '/api/data-requests/any/review', {withheld: [], expectedVersion: 1})).status).toBe(403);
  });
});
