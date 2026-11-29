import type {Schemas} from '../../api/client';
import {HALLWORTH, LAB, STAFF} from '../accounts';
import {id, MEETINGS, PATHWAYS, TEAMS, USERS} from '../ids';
import {lastPast} from '../openDays';
import type {BaseState, DemoPathway} from '../state';
import {daysFrom, ukDateOf, ukTime} from '../time';
import {PRACTICES} from './setup';

/**
 * The light demo's state for letters, letter templates, the MDT list, consent forms and consent records, with their
 * seed. Records are kept close to the API's DTOs; what depends on who's looking (`can...` flags) is worked out by the
 * handlers (`handlers/letters.ts`, `mdt.ts`, `consent.ts`). Everything is synthetic.
 */

/** A letter's recipient, as stored. */
export interface DemoLetterRecipient {
  id: string;
  /** `LetterRecipientKind` by name: a hospital (MC28) is typed in, as someone else is. */
  kind: 'GpPractice' | 'Patient' | 'Referrer' | 'Other' | 'Hospital';
  practiceId: string | null;
  name: string | null;
  addressLines: string | null;
  postcode: string | null;
  email: string | null;
  dispatchStatus: 'NotSent' | 'Sent' | 'Failed';
  method: string | null;
  sentOn: string | null;
  sentAtUtc: string | null;
  sentByUserId: string | null;
}

/** A letter, as stored (`LetterResponse` without what depends on the viewer). */
export interface DemoLetter {
  id: string;
  patientId: string;
  pathwayId: string | null;
  /** Its pathway's team, or its referral's (the team walls, `handlers/teamWalls.ts`). */
  teamId: string;
  referralId: string | null;
  templateId: string;
  templateName: string;
  /** `LetterKind` by name. */
  kind: string;
  letterhead: string;
  body: string;
  closing: string;
  largePrint: boolean;
  status: 'Draft' | 'AwaitingApproval' | 'Approved' | 'Withdrawn';
  authorUserId: string;
  approverUserId: string | null;
  createdAt: string;
  lastUpdated: string;
  submittedAtUtc: string | null;
  approvedAtUtc: string | null;
  withdrawnAtUtc: string | null;
  withdrawnByUserId: string | null;
  withdrawnReason: string | null;
  returnComment: string | null;
  returnedAtUtc: string | null;
  returnedByUserId: string | null;
  replacesLetterId: string | null;
  version: number;
  recipients: DemoLetterRecipient[];
}

/** A letter template, as stored (`LetterTemplateResponse` without what's worked out: usage, team name, fields). */
export type DemoLetterTemplate = Omit<Schemas['LetterTemplateResponse'], 'canBeDeleted' | 'teamName' | 'mergeFields'> & {
  id: string;
  name: string;
  kind: string;
  teamId: string | null;
  letterhead: string;
  bodySkeleton: string;
  closing: string;
  isArchived: boolean;
  version: number;
};

/** An item on the MDT list, as stored. */
export interface DemoMdtItem {
  id: string;
  patientId: string;
  pathwayId: string;
  teamId: string;
  /** The MDT it's on, or null when its meeting was cancelled. */
  meetingId: string | null;
  /** When its meeting starts (kept, so a cancelled one can say when it was). */
  meetingStartUtc: string | null;
  question: string;
  status: 'Listed' | 'Discussed' | 'Deferred' | 'Withdrawn';
  listedByUserId: string;
  listedAtUtc: string;
  outcome: string | null;
  outcomeByUserId: string | null;
  outcomeAtUtc: string | null;
  presentUserIds: string[];
  withdrawnByUserId: string | null;
  withdrawnAtUtc: string | null;
  /** Who presents it at the MDT (MC21): one of the meeting's attendees, often the lab's pathologist; null for nobody. */
  presenterUserId: string | null;
  version: number;
}

/** A consent form (`ConsentFormResponse` without `canBeDeleted`, which is worked out). */
export interface DemoConsentForm {
  id: string;
  name: string;
  formVersion: string;
  isArchived: boolean;
  createdAt: string;
  lastUpdated: string;
}

/** A consent record, as stored. MedApp records the clinician's statement; it never assesses capacity or validity. */
export interface DemoConsentRecord {
  id: string;
  patientId: string;
  pathwayId: string;
  /** Its pathway's team. */
  teamId: string;
  stageId: string;
  consentFormId: string;
  formName: string;
  formVersion: string;
  signedOn: string;
  /** `ConsentSignedBy` by name. */
  signedBy: 'Patient' | 'PersonWithParentalResponsibility' | 'BestInterestsDecision';
  recordedByUserId: string;
  recordedAtUtc: string;
  status: 'Valid' | 'Withdrawn' | 'EnteredInError';
  withdrawnOn: string | null;
  statusDetail: string | null;
  statusChangedByUserId: string | null;
  statusChangedAtUtc: string | null;
  version: number;
}

export interface ClinicalSlice {
  letterTemplates: DemoLetterTemplate[];
  letters: DemoLetter[];
  mdtItems: DemoMdtItem[];
  consentForms: DemoConsentForm[];
  consentRecords: DemoConsentRecord[];
}

/** Letter templates (kind 0xe6). */
export const LETTER_TEMPLATES = {
  /** A clinic letter, for every team. */
  clinicLetter: id(0xe6, 1),
  /** An end of care summary to the GP (kind `DischargeSummary`), for every team: what the "Final letter to GP" stage needs. */
  dischargeSummary: id(0xe6, 2),
  /** A reply to a Dermatology referral. */
  referralResponse: id(0xe6, 3),
  /** Dermatology's letter to the GP after the results review (MC28). */
  dermatologyResultsToGp: id(0xe6, 4),
  /** Dermatology's end of care letter (MC28, kind `DischargeSummary`). */
  dermatologyDischarge: id(0xe6, 5),
  /** Dermatology's onward referral to the hospital (MC28, `OnwardReferral`). */
  dermatologyOnwardReferral: id(0xe6, 6),
  /** The Eye clinic's, named as its stages need them. */
  eyeFinalLetter: id(0xe6, 7),
  eyeReferral: id(0xe6, 8),
  eyeUrgentReferral: id(0xe6, 9),
} as const;

/** Letters (kind 0xe7; their recipients are 0xe8). */
export const LETTERS = {
  /** Ellis Varden's clinic letter: Nadia Thornbury's draft. */
  draft: id(0xe7, 1),
  /** Priya Holloway's clinic letter, by Tom Hallworth: awaiting Nadia Thornbury's approval. */
  awaitingApproval: id(0xe7, 2),
  /** Samuel Okafor's clinic letter, by Tom Hallworth, approved by Nadia Thornbury: still to send to both recipients. */
  toSend: id(0xe7, 3),
  /** Ilona Petrova's clinic letter about her blood tests: approved and sent to everyone. */
  sent: id(0xe7, 4),
  /** Harriet Quill's onward referral to the hospital (MC28): Nadia Thornbury's draft, for Refer to hospital. */
  onwardReferral: id(0xe7, 5),
} as const;

/** The MDT added to the base seed's (kind 0xe9; `MEETINGS.skinMdt` is made a Dermatology MDT too). */
export const MDT_MEETINGS = {
  /** A Dermatology MDT that has started (this morning, or the last weekday's), so outcomes can be recorded. */
  today: id(0xe9, 1),
} as const;

/** MDT items (kind 0xea). */
export const MDT_ITEMS = {
  /** Ellis Varden's pathway on today's MDT, still to discuss: the tour records its outcome. */
  toDiscuss: id(0xea, 1),
  /** Aisha Khoury's pathway on today's MDT, discussed (her second biopsy was too small): the outcome as written and who was present. */
  discussed: id(0xea, 2),
  /** Priya Holloway's pathway on the skin MDT ahead. */
  priyaListed: id(0xea, 3),
  /** Felix Moreton's pathway on the skin MDT ahead. */
  felixListed: id(0xea, 4),
  /** Harriet Quill's pathway on today's MDT, presented by r.aldous from the lab with her biopsy's report (MC21). */
  harrietPresented: id(0xea, 5),
} as const;

/** Consent forms (kind 0xeb, numbers below 0x100) and consent records (kind 0xeb, from 0x101). */
export const CONSENT = {
  /** The adult procedure form in use now: the one to choose when recording consent. */
  adultForm: id(0xeb, 1),
  /** Its older version: archived, as consent was recorded on it. */
  adultFormOld: id(0xeb, 2),
  /** A best interests form, never used (so it can be deleted). */
  bestInterestsForm: id(0xeb, 3),
  /** The photo consent form (MC27): a valid record on it lets a picture be marked a clinical photo, and a photographs stage finish. */
  photographyForm: id(0xeb, 4),
  /** Priya Holloway's consent to her biopsy: Valid. */
  priyaValid: id(0xeb, 0x101),
  /** Ellis Varden's consent to his biopsy, withdrawn by the patient. */
  ellisWithdrawn: id(0xeb, 0x102),
} as const;

/** The IDs the walkthrough can open (all seeded below). */
export const CLINICAL_IDS = {
  /** The Dermatology MDT that has started (open `/mdt?meeting=` with it). */
  mdtToday: MDT_MEETINGS.today,
  /** The MDT ahead (the base seed's skin cancer team meeting, made a Dermatology MDT). */
  mdtAhead: MEETINGS.skinMdt,
  /** Ellis Varden's item on today's MDT, to record an outcome on (n.thornbury is assigned: the admin recording it tells her). */
  mdtItemToDiscuss: MDT_ITEMS.toDiscuss,
  /** Harriet Quill's item on today's MDT, which r.aldous (the lab) presents. */
  mdtItemPresented: MDT_ITEMS.harrietPresented,
  /** The consent form to choose for Ellis Varden's Take biopsy stage. */
  consentFormToChoose: CONSENT.adultForm,
  /** n.thornbury's letter to approve. */
  letterToApprove: LETTERS.awaitingApproval,
  /** The admin's approved letter, to record as sent. */
  letterToSend: LETTERS.toSend,
  /** n.thornbury's draft. */
  letterDraft: LETTERS.draft,
  /** Harriet Quill's onward referral to the hospital: n.thornbury's draft. */
  onwardReferralLetter: LETTERS.onwardReferral,
  /** The Clinical photography consent form. */
  photographyConsentForm: CONSENT.photographyForm,
} as const;

/** A letter's recipient's fixed ID: the letter's number, then its position. */
const recipientId = (letter: number, position: number) => id(0xe8, letter * 0x10 + position);

/** A moment `days` before today at a UK time of day. */
const ago = (days: number, hours = 10, minutes = 0) => ukTime(daysFrom(-days), hours, minutes);

const LETTERHEAD = 'Community Specialist Centre (synthetic)\n1 Example Way\nExampleton\nZZ9 9ZZ';
const CLOSING = 'Yours sincerely,\n\n\n{{author.name}}\n{{author.jobTitle}}';
const RE_LINE = '**Re: {{patient.name}}, born {{patient.dateOfBirth}}, NHS number {{patient.nhsNumber}}**';

/** The onward referral's opening: who the patient is and where they're registered, all from merge fields. */
const onwardReferralOpening = (clinic: string) =>
  `Dear colleague,\n\n${RE_LINE}\n\n{{patient.address}}\n\nRegistered with {{practice.name}}. Last seen in the ${clinic} on {{appointment.lastAttendedDate}}.\n\nPlease see {{patient.name}} for the treatment below.`;
const ONWARD_REFERRAL_OPENING = onwardReferralOpening('Dermatology clinic');
const ONWARD_REFERRAL_HEADINGS = '## Reason for referral\n\n## Findings and results\n\n## What we are asking for';
const endOfCareBody = (clinic: string) =>
  `Dear colleague,\n\n${RE_LINE}\n\n{{patient.name}} was last seen in the ${clinic} on {{appointment.lastAttendedDate}}. Their care with us is complete, and we hand it back to you.\n\n## Summary of care\n\n## Advice given\n\n## For the GP`;

const TEMPLATE_SPECS:[string, string, string, string | null, string][] = [
  [LETTER_TEMPLATES.clinicLetter, 'Clinic letter', 'ClinicLetter', null, `Dear colleague,\n\n${RE_LINE}\n\n## Diagnosis\n\n## What we found\n\n## Plan`],
  [
    LETTER_TEMPLATES.dischargeSummary,
    'End of care summary to GP',
    'DischargeSummary',
    null,
    `Dear colleague,\n\n${RE_LINE}\n\n{{patient.name}}'s care with us is complete.\n\n## Summary of care\n\n## For the GP`,
  ],
  [
    LETTER_TEMPLATES.referralResponse,
    'Referral response',
    'ReferralResponse',
    TEAMS.dermatology,
    `Dear colleague,\n\n${RE_LINE}\n\nThank you for your referral, received on {{referral.receivedDate}}.\n\n## Our decision`,
  ],
  // Dermatology's own (MC28): merge fields copy identity and administrative details only; the clinical text is the author's.
  [
    LETTER_TEMPLATES.dermatologyResultsToGp,
    'Results review letter to GP',
    'ClinicLetter',
    TEAMS.dermatology,
    `Dear colleague,\n\n${RE_LINE}\n\nWe went through {{patient.name}}'s results with them on {{appointment.lastAttendedDate}}.\n\n## Results\n\n## What we discussed\n\n## Plan`,
  ],
  [
    LETTER_TEMPLATES.dermatologyDischarge,
    'Dermatology end of care letter',
    'DischargeSummary',
    TEAMS.dermatology,
    endOfCareBody('Dermatology clinic'),
  ],
  [
    LETTER_TEMPLATES.dermatologyOnwardReferral,
    'Onward referral to hospital',
    'OnwardReferral',
    TEAMS.dermatology,
    `${ONWARD_REFERRAL_OPENING}\n\n${ONWARD_REFERRAL_HEADINGS}`,
  ],
  [LETTER_TEMPLATES.eyeFinalLetter, 'Final letter to GP', 'DischargeSummary', TEAMS.eyeClinic, endOfCareBody('Eye clinic')],
  [LETTER_TEMPLATES.eyeReferral, 'Referral letter to hospital', 'OnwardReferral', TEAMS.eyeClinic, `${onwardReferralOpening('Eye clinic')}\n\n${ONWARD_REFERRAL_HEADINGS}`],
  [
    LETTER_TEMPLATES.eyeUrgentReferral,
    'Urgent referral letter to hospital',
    'OnwardReferral',
    TEAMS.eyeClinic,
    `${onwardReferralOpening('Eye clinic')}\n\n${ONWARD_REFERRAL_HEADINGS}`,
  ],
];

/** The GP practice copied onto seeded letters (synthetic), typed in. */
const GP = {name: 'Example Lane Surgery (synthetic)', addressLines: '1 Example Lane\nExampleton', postcode: 'ZZ1 1ZZ'};

/** The same practice from the directory (the setup slice's Example Lane Surgery), as a letter's editor chooses it. */
const directoryGp = () => ({practiceId: PRACTICES.exampleLane, name: 'Example Lane Surgery (synthetic)', addressLines: '1 Example Lane\nExampleton', postcode: 'ZZ1 1AA'});

/** The hospital an onward referral goes to (the hospitals slice's invented Riverside General), its address typed in. */
const HOSPITAL = {name: 'Riverside General Hospital (synthetic), Dermatology department', addressLines: '1 Riverside Way\nExampleton', postcode: 'ZZ3 3ZZ'};

/**
 * The day today's MDT is on (08:00 to 08:45 UK time): today if it has started and run (from 09:10), unless the centre is
 * closed today, else the open day before, so its outcomes can always be recorded (the full demo's `DemoClinic.MdtToday`).
 */
const mdtTodayDate = () => ukDateOf(lastPast(8, 0, 60));

/** Seeds this slice, after the base seed: letters, the MDTs and their lists, consent forms and records. */
export function seedClinical(state: BaseState): ClinicalSlice {
  const pathway = (pathwayId: string) => state.pathways.find((p) => p.id === pathwayId)!;
  /** The pathway's stage of this name. */
  const stage = (p: DemoPathway, name: string) => p.stages.find((s) => s.name === name)!;

  const letterTemplates: DemoLetterTemplate[] = TEMPLATE_SPECS.map(([templateId, name, kind, teamId, bodySkeleton]) => ({
    id: templateId,
    name,
    kind,
    teamId,
    letterhead: LETTERHEAD,
    bodySkeleton,
    closing: CLOSING,
    isArchived: false,
    version: 1,
    createdAt: ago(90),
    lastUpdated: ago(90),
  }));
  for (const team of state.teams)
    team.letterTemplateCount = letterTemplates.filter((t) => t.teamId === team.id).length;

  const dispatch = (sent?: {daysAgo: number}) =>
    sent
      ? {dispatchStatus: 'Sent' as const, method: 'Post', sentOn: daysFrom(-sent.daysAgo), sentAtUtc: ago(sent.daysAgo, 16, 0), sentByUserId: USERS.marsh}
      : {dispatchStatus: 'NotSent' as const, method: null, sentOn: null, sentAtUtc: null, sentByUserId: null};
  const patientRecipient = (n: number, position: number, pathwayId: string, sent?: {daysAgo: number}): DemoLetterRecipient => {
    const patient = state.patients.find((p) => p.id === pathway(pathwayId).patientId)!;
    return {
      id: recipientId(n, position),
      kind: 'Patient',
      practiceId: null,
      name: `${patient.firstName} ${patient.lastName}`,
      addressLines: (patient.addressLines ?? []).join('\n'),
      postcode: patient.postcode ?? null,
      email: null,
      ...dispatch(sent),
    };
  };
  const gpRecipient = (n: number, position: number, sent?: {daysAgo: number}): DemoLetterRecipient => ({
    id: recipientId(n, position),
    kind: 'GpPractice',
    practiceId: null,
    ...GP,
    email: null,
    ...dispatch(sent),
  });
  const letter = (
    n: number,
    pathwayId: string,
    templateId: string,
    body: string,
    rest: Partial<DemoLetter> & Pick<DemoLetter, 'status' | 'authorUserId' | 'createdAt'>,
    sent?: {daysAgo: number},
  ): DemoLetter => {
    const template = letterTemplates.find((t) => t.id === templateId)!;
    return {
      id: id(0xe7, n),
      patientId: pathway(pathwayId).patientId,
      pathwayId,
      teamId: pathway(pathwayId).teamId,
      referralId: null,
      templateId,
      templateName: template.name,
      kind: template.kind,
      letterhead: template.letterhead,
      body,
      closing: template.closing,
      largePrint: false,
      approverUserId: null,
      lastUpdated: rest.createdAt,
      submittedAtUtc: null,
      approvedAtUtc: null,
      withdrawnAtUtc: null,
      withdrawnByUserId: null,
      withdrawnReason: null,
      returnComment: null,
      returnedAtUtc: null,
      returnedByUserId: null,
      replacesLetterId: null,
      version: 1,
      recipients: [gpRecipient(n, 0, sent), patientRecipient(n, 1, pathwayId, sent)],
      ...rest,
    };
  };
  const clinicBody = (diagnosis: string, found: string, plan: string) =>
    `Dear colleague,\n\n${RE_LINE}\n\n## Diagnosis\n\n${diagnosis}\n\n## What we found\n\n${found}\n\n## Plan\n\n${plan}`;

  const letters: DemoLetter[] = [
    letter(
      1,
      PATHWAYS.biopsyToBook,
      LETTER_TEMPLATES.clinicLetter,
      clinicBody('Non-healing scaly lesion, left forearm.', 'A raised, scaly, non-pigmented lesion of about 10 mm, present for 4 months.', ''),
      {
        status: 'Draft',
        authorUserId: STAFF.id,
        createdAt: ago(9, 14, 0),
        lastUpdated: ago(9, 14, 20),
        version: 2,
        // His GP practice, chosen from the directory (as the full demo's letter has it).
        recipients: [{...gpRecipient(1, 0), ...directoryGp()}, patientRecipient(1, 1, PATHWAYS.biopsyToBook)],
      },
    ),
    letter(
      2,
      PATHWAYS.histologyToFinish,
      LETTER_TEMPLATES.clinicLetter,
      clinicBody('Non-pigmented lesion, upper back.', 'A biopsy was taken; histology is awaited.', 'We will write again with the result and the plan.'),
      {
        status: 'AwaitingApproval',
        authorUserId: USERS.hallworth,
        approverUserId: STAFF.id,
        createdAt: ago(2, 11, 0),
        lastUpdated: ago(1, 15, 0),
        submittedAtUtc: ago(1, 15, 0),
        version: 3,
      },
    ),
    letter(
      3,
      PATHWAYS.onHold,
      LETTER_TEMPLATES.clinicLetter,
      clinicBody('Scaly rash on both hands, under investigation.', 'A skin scraping was sent to the lab.', 'We will review him with the result when he is back.'),
      {
        status: 'Approved',
        authorUserId: HALLWORTH.id,
        approverUserId: STAFF.id,
        createdAt: ago(3, 10, 0),
        lastUpdated: ago(1, 10, 30),
        approvedAtUtc: ago(1, 10, 30),
        version: 3,
      },
    ),
    letter(
      4,
      PATHWAYS.followUpBooked,
      LETTER_TEMPLATES.clinicLetter,
      clinicBody(
        'Itchy rash on the arms and legs; cause not yet known.',
        'Scattered itchy bumps on the arms and legs, with scratch marks. Nothing typical of eczema or psoriasis.',
        'Blood tests taken. We will go through the results with her at the booked appointment.',
      ),
      {
        status: 'Approved',
        authorUserId: STAFF.id,
        approverUserId: USERS.hallworth,
        createdAt: ago(4, 10, 0),
        lastUpdated: ago(3, 16, 0),
        approvedAtUtc: ago(3, 12, 0),
        version: 5,
      },
      {daysAgo: 3},
    ),
    // Harriet Quill's onward referral to the hospital (MC28), at Refer to hospital: a draft, so the stage still waits for it.
    letter(
      5,
      PATHWAYS.referredToHospital,
      LETTER_TEMPLATES.dermatologyOnwardReferral,
      `${ONWARD_REFERRAL_OPENING}\n\n## Reason for referral\n\nExcision of a basal cell carcinoma, left temple.\n\n## Findings and results\n\nA nodular lesion of about 6 mm. The biopsy was reported as a nodular basal cell carcinoma (synthetic report).\n\n## What we are asking for\n\nSurgical excision. Please send us the operation note and histology once it has been done.`,
      {
        status: 'Draft',
        authorUserId: STAFF.id,
        createdAt: ago(1, 15, 0),
        lastUpdated: ago(1, 15, 30),
        version: 2,
        recipients: [{id: recipientId(5, 0), kind: 'Hospital', practiceId: null, ...HOSPITAL, email: null, ...dispatch()}, gpRecipient(5, 1)],
      },
    ),
  ];
  state.notifications.push({
    id: id(0xe7, 0x101),
    userId: STAFF.id,
    kind: 'LetterAwaitingApproval',
    title: 'Letter to approve',
    message: 't.hallworth asked you to approve a clinic letter.',
    subjectId: LETTERS.awaitingApproval,
    createdAtUtc: ago(1, 15, 0),
    isRead: false,
  });

  // The MDTs: the base seed's skin cancer team meeting ahead, and one that has started.
  const ahead = state.meetings.find((m) => m.id === MEETINGS.skinMdt);
  if (ahead) Object.assign(ahead, {isMdt: true, teamId: TEAMS.dermatology});
  const todayDate = mdtTodayDate();
  const todayStart = ukTime(todayDate, 8, 0);
  state.meetings.push({
    id: MDT_MEETINGS.today,
    title: 'Skin MDT (morning)',
    notes: 'Dermatology multidisciplinary team meeting.',
    date: todayDate,
    startUtc: todayStart,
    endUtc: ukTime(todayDate, 8, 45),
    organiserUserId: USERS.whitlock,
    organiserUsername: 'j.whitlock',
    attendees: [
      {userId: STAFF.id, username: STAFF.username, reply: 'Accepted', repliedAtUtc: ago(6, 9, 30)},
      {userId: USERS.sandiford, username: 'b.sandiford', reply: 'Accepted', repliedAtUtc: ago(6, 10, 0)},
      {userId: USERS.hallworth, username: 't.hallworth', reply: 'NoReply', repliedAtUtc: null},
      // The lab's pathologist, invited to present (MC21: anyone may attend an MDT).
      {userId: LAB.id, username: LAB.username, reply: 'Accepted', repliedAtUtc: ago(6, 11, 0)},
    ],
    createdAtUtc: ago(7, 9, 0),
    lastUpdated: ago(6, 10, 0),
    isMdt: true,
    teamId: TEAMS.dermatology,
  });

  const item = (
    itemId: string,
    pathwayId: string,
    meeting: {id: string; startUtc: string},
    question: string,
    listedDaysAgo: number,
    discussed?: {outcome: string; present: string[]; atUtc: string},
    presenterUserId: string | null = null,
  ): DemoMdtItem => ({
    id: itemId,
    patientId: pathway(pathwayId).patientId,
    pathwayId,
    teamId: TEAMS.dermatology,
    meetingId: meeting.id,
    meetingStartUtc: meeting.startUtc,
    question,
    status: discussed ? 'Discussed' : 'Listed',
    listedByUserId: STAFF.id,
    listedAtUtc: ago(listedDaysAgo, 12, 0),
    outcome: discussed?.outcome ?? null,
    outcomeByUserId: discussed ? STAFF.id : null,
    outcomeAtUtc: discussed?.atUtc ?? null,
    presentUserIds: discussed?.present ?? [],
    withdrawnByUserId: null,
    withdrawnAtUtc: null,
    presenterUserId,
    version: (discussed ? 2 : 1) + (presenterUserId ? 1 : 0),
  });
  const todayMeeting = {id: MDT_MEETINGS.today, startUtc: todayStart};
  const aheadMeeting = {id: MEETINGS.skinMdt, startUtc: ahead?.startUtc ?? todayStart};
  const mdtItems: DemoMdtItem[] = [
    item(MDT_ITEMS.toDiscuss, PATHWAYS.biopsyToBook, todayMeeting, 'Non-healing scaly lesion, left forearm: punch biopsy here first, or refer straight to the hospital?', 5),
    item(MDT_ITEMS.discussed, PATHWAYS.forkedTests, todayMeeting, 'Two lesions, left shin: the second biopsy was too small to report. Repeat it, or refer to the hospital?', 5, {
      outcome: 'Repeat the punch biopsy of the lower lesion. List again with both reports.',
      present: [STAFF.id, USERS.sandiford],
      atUtc: ukTime(todayDate, 8, 20),
    }),
    item(MDT_ITEMS.priyaListed, PATHWAYS.histologyToFinish, aheadMeeting, 'Histology due this week: agree the next step.', 2),
    item(MDT_ITEMS.felixListed, PATHWAYS.branchToChoose, aheadMeeting, 'Suspicious 9 mm lesion on the shin, dermoscopy uncertain: agree the next step.', 1),
    item(MDT_ITEMS.harrietPresented, PATHWAYS.referredToHospital, todayMeeting, 'Nodular BCC on biopsy: confirm with pathology before the referral is sent.', 4, undefined, LAB.id),
  ];

  const consentForms: DemoConsentForm[] = [
    {id: CONSENT.adultForm, name: 'Consent to a procedure (adult)', formVersion: '3.2', isArchived: false, createdAt: ago(60), lastUpdated: ago(60)},
    {id: CONSENT.adultFormOld, name: 'Consent to a procedure (adult)', formVersion: '3.1', isArchived: true, createdAt: ago(200), lastUpdated: ago(60)},
    {
      id: CONSENT.bestInterestsForm,
      name: 'Treatment in the patient’s best interests (lacks capacity)',
      formVersion: '1.0',
      isArchived: false,
      createdAt: ago(60),
      lastUpdated: ago(60),
    },
    // The photo consent form (MC27): unused, so it can still be deleted.
    {id: CONSENT.photographyForm, name: 'Clinical photography', formVersion: '1.0', isArchived: false, createdAt: ago(60), lastUpdated: ago(60)},
  ];
  const priya = pathway(PATHWAYS.histologyToFinish);
  const ellis = pathway(PATHWAYS.biopsyToBook);
  const consentRecords: DemoConsentRecord[] = [
    {
      id: CONSENT.priyaValid,
      patientId: priya.patientId,
      pathwayId: priya.id,
      teamId: priya.teamId,
      stageId: stage(priya, 'Take biopsy').id,
      consentFormId: CONSENT.adultForm,
      formName: consentForms[0].name,
      formVersion: consentForms[0].formVersion,
      signedOn: daysFrom(-2),
      signedBy: 'Patient',
      recordedByUserId: STAFF.id,
      recordedAtUtc: ago(2, 11, 30),
      status: 'Valid',
      withdrawnOn: null,
      statusDetail: null,
      statusChangedByUserId: null,
      statusChangedAtUtc: null,
      version: 1,
    },
    {
      id: CONSENT.ellisWithdrawn,
      patientId: ellis.patientId,
      pathwayId: ellis.id,
      teamId: ellis.teamId,
      stageId: stage(ellis, 'Take biopsy').id,
      consentFormId: CONSENT.adultFormOld,
      formName: consentForms[1].name,
      formVersion: consentForms[1].formVersion,
      signedOn: daysFrom(-10),
      signedBy: 'Patient',
      recordedByUserId: STAFF.id,
      recordedAtUtc: ago(10, 10, 0),
      status: 'Withdrawn',
      withdrawnOn: daysFrom(-4),
      statusDetail: 'The patient would like to talk it over at home first.',
      statusChangedByUserId: STAFF.id,
      statusChangedAtUtc: ago(4, 14, 0),
      version: 2,
    },
  ];

  return {letterTemplates, letters, mdtItems, consentForms, consentRecords};
}
