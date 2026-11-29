import {LOWER_LIMB_ADMIN} from './accounts';
import type {ReviewedTemplate} from './dermatologyReviewed';
import {PATIENTS, TEAMS} from './ids';
import {daysFrom, ukTime} from './time';

export const LOWER_LIMB_TEMPLATES: ReviewedTemplate[] = [
  {
    template: 'Lower limb biomechanics assessment',
    retentionClass: 'Standard',
    summary: 'Foot, ankle or knee pain from the way the leg moves: a gait assessment, then advice and exercises or custom orthotics, cast, made and fitted.',
    start: 'triage',
    stages: [
      {id: 'triage', name: 'Triage', kind: 'step', visit: 'none', next: ['biomechanics'], snomed: '225390008 | Triage', notes: 'Record the referral, where it hurts and what has been tried.'},
      {id: 'biomechanics', name: 'Biomechanical assessment', kind: 'assessment', visit: 'required', outcomes: [['Custom orthotics needed', ['casting']], ['Advice and exercises', ['discharge']]], notes: 'Gait analysis and a foot and leg examination, recorded as found.'},
      {id: 'casting', name: 'Orthotic casting', kind: 'step', visit: 'required', next: ['fitting'], notes: 'Foam box or scan of both feet for the orthotics lab.'},
      {id: 'fitting', name: 'Orthotic fitting', kind: 'step', visit: 'required', next: ['discharge'], notes: 'Fit the orthotics and explain how to wear them in.'},
      {id: 'discharge', name: 'Final letter to GP', kind: 'step', visit: 'none', next: [], endOutcome: 'discharge', needsLetter: 'Final letter to GP', snomed: '58000006 | Patient discharge', notes: 'What was found and what was supplied.'},
    ],
    addableRoutes: [],
  },
];

/** A custom orthotic (`OrthoticResponse`, less what's worked out per answer: the team's name and the username). */
export interface DemoOrthotic {
  id: string;
  patientId: string;
  teamId: string;
  name: string;
  /** The UK date it was made, YYYY-MM-DD. */
  madeOn: string;
  status: 'BeingMade' | 'InUse' | 'Replaced';
  createdByUserId: string;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export const orthoticId = (n: number) => `000000da-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

/**
 * Joel Brannock's custom orthotics, newest first, as the full version's demo data has them (`DemoLowerLimb.Orthotics`):
 * how many days before today each was made (null: on his casting day, still being made). Mia Castell recorded the
 * earlier pairs from his notes when his pathway started, and the new pair straight after his casting.
 */
export const ORTHOTICS: {name: string; daysAgo: number | null; status: DemoOrthotic['status']}[] = [
  {name: 'Full-length polypropylene, medial heel skive', daysAgo: null, status: 'BeingMade'},
  {name: 'Three-quarter EVA, 4° rearfoot post', daysAgo: 524, status: 'InUse'},
  {name: 'Sports insole, carbon fibre shell', daysAgo: 992, status: 'Replaced'},
  {name: 'Full-length EVA, first ray cut-out', daysAgo: 1525, status: 'Replaced'},
];

/** The seed's orthotics, made by Lower limb biomechanics; `castingDay` is Joel's casting (his assessment's day). */
export function seedOrthotics(castingDay: string): DemoOrthotic[] {
  return ORTHOTICS.map((o, i) => {
    const recordedAt = o.daysAgo === null ? ukTime(castingDay, 12, 30) : ukTime(daysFrom(-28), 9, 20);
    return {
      id: orthoticId(i + 1),
      patientId: PATIENTS.joelBrannock,
      teamId: TEAMS.lowerLimb,
      name: o.name,
      madeOn: o.daysAgo === null ? castingDay : daysFrom(-o.daysAgo),
      status: o.status,
      createdByUserId: LOWER_LIMB_ADMIN.id,
      createdAtUtc: recordedAt,
      updatedAtUtc: recordedAt,
    };
  });
}
