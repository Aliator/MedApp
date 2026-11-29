import type {Schemas} from '../../api/client';
import {usernameOf} from '../accounts';
import {DemoReply, invalid, notFound, on, problem} from '../api/http';
import {newId} from '../ids';
import type {DemoOrthotic} from '../lowerLimb';
import {teamName} from '../seed';
import {db} from '../store';
import {nowUtc, today} from '../time';
import {logActivity} from './adminLogs';
import {me, requirePermission, teamIdsOf} from './common';
import {ensureCanChange} from './setupPrivacy';
import {canSeeRecord, seeRecord} from './teamWalls';

/**
 * Custom orthotics (`api/patients/{id}/orthotics`), as the API's `OrthoticsController`: each is its making team's (the
 * team walls: another team's is left out of the list and a 404 by ID, recorded), read with ViewPatients, recorded with
 * WorkPathways for one of the recorder's teams, never for a restricted or anonymised record. Reads record
 * `PatientViewed` (with the orthotic's ID for one); recording one, `PatientUpdated` naming the field only.
 */

const STATUSES: DemoOrthotic['status'][] = ['BeingMade', 'InUse', 'Replaced'];
const MAX_NAME = 200;

const response = (o: DemoOrthotic): Schemas['OrthoticResponse'] => ({
  ...o,
  teamName: teamName(o.teamId) ?? db().teams.find((t) => t.id === o.teamId)?.name ?? '',
  createdByUsername: usernameOf(o.createdByUserId),
});

/** Newest made first, then newest recorded (`OrthoticRepository.GetForPatientAsync`). */
const newestFirst = (a: DemoOrthotic, b: DemoOrthotic) => b.madeOn.localeCompare(a.madeOn) || b.createdAtUtc.localeCompare(a.createdAtUtc);

function findPatient(id: string) {
  return db().patients.find((p) => p.id === id);
}

export function registerOrthotics() {
  on('get', '/api/patients/{id}/orthotics', ({params}) => {
    requirePermission('ViewPatients');
    if (!findPatient(params.id)) return notFound('The patient');
    logActivity('PatientViewed', {patientId: params.id});
    return db()
      .orthotics.filter((o) => o.patientId === params.id && canSeeRecord(o))
      .sort(newestFirst)
      .map(response);
  });

  on('get', '/api/patients/{id}/orthotics/{orthoticId}', ({params}) => {
    requirePermission('ViewPatients');
    const found = db().orthotics.find((o) => o.id === params.orthoticId && o.patientId === params.id);
    const orthotic = seeRecord(found, 'CustomOrthotic', 'The custom orthotic');
    logActivity('PatientViewed', {patientId: orthotic.patientId, details: JSON.stringify({orthoticId: orthotic.id})});
    return response(orthotic);
  });

  on('post', '/api/patients/{id}/orthotics', ({params, body}) => {
    requirePermission('WorkPathways');
    const viewer = me();
    const name = body.name?.trim() ?? '';
    const errors: Record<string, string[]> = {};
    if (!name) errors.name = ['Say what the orthotic is.'];
    else if (name.length > MAX_NAME) errors.name = [`Keep the name to ${MAX_NAME} characters.`];
    if (!body.madeOn) errors.madeOn = ['Give the date it was made.'];
    if (!STATUSES.includes(body.status as DemoOrthotic['status'])) errors.status = ['Choose the status: BeingMade, InUse or Replaced.'];
    if (Object.keys(errors).length > 0) return invalid(errors);
    const patient = findPatient(params.id);
    if (!patient) return notFound('The patient');
    ensureCanChange(patient);
    const teams = teamIdsOf(viewer);
    if (body.teamId && !teams.includes(body.teamId)) return invalid({teamId: ['Choose one of your own teams.']});
    const teamId = body.teamId ?? [...teams].sort()[0];
    if (!teamId) return problem(409, "You're not in a team, so you can't record a custom orthotic.");
    if (body.madeOn! > today()) return invalid({madeOn: ["The date it was made can't be in the future."]});
    const now = nowUtc();
    const orthotic: DemoOrthotic = {
      id: newId(),
      patientId: patient.id!,
      teamId,
      name,
      madeOn: body.madeOn!,
      status: body.status as DemoOrthotic['status'],
      createdByUserId: viewer.id,
      createdAtUtc: now,
      updatedAtUtc: now,
    };
    db().orthotics.push(orthotic);
    // The field's name and the orthotic's ID, never what it is.
    logActivity('PatientUpdated', {patientId: patient.id, details: JSON.stringify({fields: ['customOrthotics'], orthoticId: orthotic.id})});
    return new DemoReply(201, response(orthotic));
  });
}
