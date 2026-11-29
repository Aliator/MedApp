import {ADMIN_PERMISSIONS, type Permission} from '../auth/permissions';

/**
 * The API's standard roles (`StandardRoles`): each one's name, description and permissions, as the full demo has them.
 * People's permissions come from their roles (`accounts.ts`), and the Roles page lists these (`slices/setup.ts`).
 */
export interface DemoRoleSpec {
  name: string;
  description: string;
  permissions: readonly Permission[];
  /** "All staff (before roles)": archived, as everyone holds a starting role. */
  isArchived?: boolean;
}

const CLINICIAN: Permission[] = [
  'UseApp',
  'ViewPatients',
  'EditPatients',
  'RegisterReferrals',
  'TriageReferrals',
  'CreatePathways',
  'WorkPathways',
  'UnlockStages',
  'FinishWithoutVisit',
  'RecordMdtOutcomes',
  'RecordConsent',
  'BookAppointments',
  'ArrangeMeetings',
  'AttachFiles',
  'RecordSpecimens',
  'SignOffResults',
  'WriteLetters',
  'ApproveLetters',
  'SendLetters',
];

const LAB: Permission[] = ['UseApp', 'ViewPatients', 'ArrangeMeetings', 'WorkPathways', 'AttachFiles', 'RecordSpecimens', 'ProcessSpecimens'];

/** Every standard role, in the API's order: Admin, All staff (before roles), then the starting roles. */
export const ROLE_SPECS = {
  admin: {
    name: 'Admin',
    description:
      'Runs MedApp: accounts, roles, setup, privacy and oversight, reading every team’s records; no clinical changes. Built in, with fixed permissions.',
    permissions: ADMIN_PERMISSIONS,
  },
  allStaff: {
    name: 'All staff (before roles)',
    description: 'What every member of staff could do before roles. Move people onto the starting roles, then archive it.',
    permissions: ['UseApp', 'ViewPatients', 'EditPatients', 'DeletePatients', 'RegisterReferrals', 'CreatePathways', 'WorkPathways', 'BookAppointments', 'AttachFiles'],
    isArchived: true,
  },
  clinician: {name: 'Clinician', description: 'Clinicians who triage referrals and lead pathways.', permissions: CLINICIAN},
  seniorClinician: {
    name: 'Senior clinician',
    description: 'Senior clinicians: the same permissions as Clinician, unlocking stages and finishing one without its visit included.',
    permissions: CLINICIAN,
  },
  nurse: {
    name: 'Nurse',
    description: 'Nurses and healthcare assistants who work on pathways.',
    permissions: ['UseApp', 'ViewPatients', 'EditPatients', 'RegisterReferrals', 'CreatePathways', 'WorkPathways', 'RecordConsent', 'BookAppointments', 'AttachFiles', 'RecordSpecimens', 'WriteLetters', 'SendLetters'],
  },
  booking: {
    name: 'Booking',
    description: 'The booking team: patients, referrals, appointments and calendars.',
    permissions: ['UseApp', 'ViewPatients', 'EditPatients', 'DeletePatients', 'RegisterReferrals', 'BookAppointments', 'ManageAnyCalendar', 'ManageClinics', 'AttachFiles', 'SendLetters'],
  },
  lab: {name: 'Lab', description: 'Laboratory staff who work on their pathway stages.', permissions: LAB},
  pathologist: {
    name: 'Pathologist',
    description: 'Pathologists: as Lab, and they enter lab cases’ results and authorise their reports.',
    permissions: [...LAB, 'AuthoriseLabReports'],
  },
  manager: {
    name: 'Manager',
    description: 'Service managers: assigning work, meetings, Insights and monitoring.',
    permissions: ['UseApp', 'ViewPatients', 'AssignPathways', 'ArrangeMeetings', 'ManageClinics', 'ViewInsights', 'ManageMonitoring'],
  },
} as const satisfies Record<string, DemoRoleSpec>;

export type RoleKey = keyof typeof ROLE_SPECS;

/** What holding these roles allows: every permission any of them grants, once each. */
export const permissionsOf = (...roles: RoleKey[]): Permission[] => [...new Set(roles.flatMap((role) => ROLE_SPECS[role].permissions))];
