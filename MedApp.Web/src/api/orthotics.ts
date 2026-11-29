import {queryOptions, useMutation, useQueryClient} from '@tanstack/react-query';
import {api, unwrap, type Schemas} from './client';

/**
 * A patient's custom orthotics: each belongs to the team that made it (the team walls: another team's is left out of
 * the list, and a 404 by ID), read by anyone who sees patients, recorded by a clinician (WorkPathways) for one of their
 * own teams. MedApp records what the clinician states; it never prescribes or assesses one.
 */
export type Orthotic = Schemas['OrthoticResponse'];

/** The statuses, by the names the API takes, in the order the dialog offers them. */
export const ORTHOTIC_STATUSES = ['BeingMade', 'InUse', 'Replaced'] as const;
export type OrthoticStatus = (typeof ORTHOTIC_STATUSES)[number];

const STATUS_LABELS: Record<OrthoticStatus, string> = {BeingMade: 'Being made', InUse: 'In use', Replaced: 'Replaced'};

/** A status in words: "BeingMade" → "Being made". The name itself for one this copy doesn't know. */
export const orthoticStatusLabel = (status: string | null | undefined) => STATUS_LABELS[status as OrthoticStatus] ?? status ?? '';

/** The longest a name can be (the API's 200). */
export const MAX_ORTHOTIC_NAME = 200;

export const orthoticKeys = {
  patient: (patientId: string) => ['patients', patientId, 'orthotics'] as const,
  one: (patientId: string, orthoticId: string) => ['patients', patientId, 'orthotics', orthoticId] as const,
};

/** The patient's orthotics the viewer's teams may see, newest made first (`GET api/patients/{id}/orthotics`). */
export function patientOrthoticsQuery(patientId: string) {
  return queryOptions({
    queryKey: orthoticKeys.patient(patientId),
    queryFn: () => unwrap(api.GET('/api/patients/{id}/orthotics', {params: {path: {id: patientId}}})),
  });
}

/** One orthotic, for its page (`GET api/patients/{id}/orthotics/{orthoticId}`): another team's is a 404. */
export function orthoticQuery(patientId: string, orthoticId: string) {
  return queryOptions({
    queryKey: orthoticKeys.one(patientId, orthoticId),
    queryFn: () => unwrap(api.GET('/api/patients/{id}/orthotics/{orthoticId}', {params: {path: {id: patientId, orthoticId}}})),
  });
}

export interface RecordOrthoticInput {
  name: string;
  /** The UK date it was made, YYYY-MM-DD. */
  madeOn: string;
  status: OrthoticStatus;
}

/**
 * Records an orthotic for one of the recorder's teams, their first (`POST api/patients/{id}/orthotics`). The API's 400
 * names `name`, `madeOn` or `status`; a restricted or anonymised record is a 409.
 */
export function useRecordOrthotic(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RecordOrthoticInput) =>
      unwrap(api.POST('/api/patients/{id}/orthotics', {params: {path: {id: patientId}}, body: {...input, name: input.name.trim()}})),
    onSuccess: () => queryClient.invalidateQueries({queryKey: orthoticKeys.patient(patientId)}),
  });
}
