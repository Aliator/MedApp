import {Button} from '@astryxdesign/core/Button';
import {Grid} from '@astryxdesign/core/Grid';
import {useListFocus} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {ToggleButton, ToggleButtonGroup} from '@astryxdesign/core/ToggleButton';
import {Typeahead, type SearchableItem, type SearchSource} from '@astryxdesign/core/Typeahead';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {useMemo, useRef, useState, type ReactNode, type RefObject} from 'react';
import {
  APPOINTMENT_LENGTHS,
  appointmentKeys,
  DEFAULT_APPOINTMENT_LENGTH,
  useAppointmentActions,
  useCreateAppointment,
  type Appointment,
} from '../../api/appointments';
import {calendarKeys, calendarQuery, staffQuery} from '../../api/calendar';
import {clinicKeys} from '../../api/clinics';
import {ApiError, ApiValidationError, fieldStatus, problemMessage, type ValidationErrors} from '../../api/errors';
import {tellsPatientByDefault} from '../../api/patientMessages';
import {whyCantChange} from '../../api/patients';
import {pathwayQuery} from '../../api/pathways';
import {patientSearchQuery, pathwaySearchQuery} from '../../api/search';
import {useAnnounce} from '../../app/announcements';
import {useCurrentUser} from '../../auth/auth';
import {
  addDays,
  addMinutes,
  formatCalendarDay,
  formatShortDay,
  formatTimeRange,
  freeStartsByDay,
  isMorning,
  minutesBetween,
  sameMoment,
  SLOT_MINUTES,
  ukToday,
  weekStart,
  worksThatDay,
} from '../../utils/calendarSlots';
import {formatShortDate, formatTime, parseUtc, ukDay} from '../../utils/dates';
import {formatNhsNumber} from '../../utils/nhsNumber';
import {useSaveShortcut} from '../forms/SaveShortcut';
import {DialogFrame} from '../modals/DialogFrame';
import {useIsNarrowDialog} from '../pages/Page';
import {ValidationAlert, AlertMessage} from '../shared/AlertMessage';
import {AppIcon} from '../shared/icons';
import {AppointmentPatientBanner, useAppointmentPatient, type AppointmentPatientDetails} from './AppointmentPatient';
import {AnchoredSelector} from '../forms/AnchoredSelector';
import {ClinicSlotPicker, type ClinicSlotChoice} from './ClinicSlotPicker';
import {TellPatientField, usePatientMessagingOn} from './TellPatientField';

export interface BookAppointmentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called with the saved appointment (booked, or added to Requires Appointment). */
  onSaved?: (appointment: Appointment) => void;
  /** What's known already; the dialog asks for whatever isn't. The patient comes with who they are, for their banner. */
  patient?: AppointmentPatientDetails;
  pathway?: {id: string; title: string};
  stage?: {id: string; name: string};
  /** A Requested appointment to book, or a Booked one to reschedule (its patient, pathway and stage are fixed). */
  appointment?: Appointment;
  /** A preselected member of staff and time, e.g. from a click on the calendar. */
  staffUserId?: string;
  startUtc?: string;
  endUtc?: string;
  /** The member of staff to suggest when none is preselected (e.g. a pathway's only assignee); otherwise the signed-in user. */
  suggestedStaffUserId?: string;
  /**
   * The finest steps start times come in: 15 minutes (the default), or 5 from a calendar showing 5-minute rows. The
   * times are listed every 15 minutes either way; finer ones are added only around the chosen time (`shownStarts`).
   */
  stepMinutes?: number;
  /** A clinic session's slot to book into (from the session's dialog): the dialog opens on Clinic slots with it chosen. */
  clinicSlot?: ClinicSlotChoice;
}

/**
 * Booking an appointment (docs/calendar-plan.md, decision 30): one dialog, not a wizard. On the left, who it's for
 * (the patient, and optionally one of their pathways and its stage), with whom, how long, and notes; on the right,
 * the week's working days, each with how many times are free, and the chosen day's free start times. Whatever is
 * already known (the patient, the pathway, a time picked on the calendar) is filled in, and everything else has a
 * default, so the common path is one click on a time, then Book.
 *
 * Without a time it can add the appointment to Requires Appointment instead (a Requested appointment). With `appointment`,
 * it books a Requested appointment or reschedules a Booked one. Use it wherever an appointment is booked: the
 * calendar, Requires Appointment, the pathway and patient pages, and an appointment's own dialog.
 *
 * Once the patient is known (given, the appointment's, or picked), their banner heads the dialog: name, date of birth
 * and NHS number, so staff can check who they're booking (hazard H-34). A patient whose record is restricted or
 * anonymised can't be booked (nor their appointment rescheduled), so the dialog says why and offers no Book.
 */
export function BookAppointmentDialog(props: BookAppointmentDialogProps) {
  // A fresh form each time it opens: what was chosen last time doesn't carry over.
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(props.isOpen);
  if (props.isOpen !== wasOpen) {
    setWasOpen(props.isOpen);
    if (props.isOpen) setSession((s) => s + 1);
  }
  return <BookingForm key={session} {...props} />;
}

/** The lengths offered, in words; a preselected length that isn't one of them is offered too. */
function lengthLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} minutes`;
  const hourWords = hours === 1 ? '1 hour' : `${hours} hours`;
  return rest === 0 ? hourWords : `${hourWords} ${rest} minutes`;
}

/** The fields a 400 can name, shown on the fields themselves. */
const FIELDS = ['patientId', 'pathwayId', 'stageId', 'staffUserId', 'notes'];

const NO_PATHWAY = 'none';
const NO_STAGE = 'none';

interface Problem {
  validation: ValidationErrors | null;
  message: string | null;
}

const NO_PROBLEM: Problem = {validation: null, message: null};

/**
 * The start times to offer on a day: every quarter hour that's free, and with a finer step (5-minute rows on the
 * calendar), the free times within a quarter of an hour either side of `anchor` (the time selected on the calendar),
 * without a hundred buttons for the whole day. `fine` holds every free time at the finer step. The anchor stays put as
 * other times are chosen, so the buttons never move under the pointer.
 */
export function shownStarts(quarters: string[], fine: string[] | undefined, anchor: string | undefined): string[] {
  if (!fine || !anchor) return quarters;
  const at = parseUtc(anchor).getTime();
  const near = fine.filter((s) => Math.abs(parseUtc(s).getTime() - at) < SLOT_MINUTES * 60_000);
  const all = new Map([...quarters, ...near].map((s) => [parseUtc(s).getTime(), s]));
  return [...all.entries()].sort(([a], [b]) => a - b).map(([, s]) => s);
}

/** How many weeks ahead the dialog looks for a free day when it opens, before settling on the first. */
const WEEKS_TO_LOOK_AHEAD = 4;

/** How many days of clinic sessions Clinic slots lists, from today. */
const CLINIC_DAYS = 28;

type BookInto = 'times' | 'clinics';

function BookingForm({
  isOpen,
  onClose,
  onSaved,
  patient,
  pathway,
  stage,
  appointment,
  staffUserId,
  startUtc,
  endUtc,
  suggestedStaffUserId,
  stepMinutes,
  clinicSlot,
}: BookAppointmentDialogProps) {
  const me = useCurrentUser();
  // Its size and layout follow what it sits over: its half of a half view (or the page beside the notepad), or the window.
  const isNarrow = useIsNarrowDialog();
  const announce = useAnnounce();
  const queryClient = useQueryClient();
  const create = useCreateAppointment();
  const {book} = useAppointmentActions();
  const [now] = useState(() => new Date());
  const today = ukToday(now);

  const isRescheduling = appointment?.status === 'Booked';
  const fixedPatientId = appointment ? (appointment.patientId ?? '') : patient?.id;
  const fixedPathway = appointment
    ? appointment.pathwayId
      ? {id: appointment.pathwayId, title: appointment.pathwayTitle ?? ''}
      : null
    : pathway;
  const fixedStage = appointment ? (appointment.stageId ? {id: appointment.stageId, name: appointment.stageName ?? ''} : null) : stage;
  const isForFixed = appointment !== undefined || pathway !== undefined;

  const initialLength =
    startUtc && endUtc ? minutesBetween(startUtc, endUtc) : (appointment?.durationMinutes ?? DEFAULT_APPOINTMENT_LENGTH);
  const initialDay = startUtc ? ukDay(startUtc) : undefined;

  const [pickedPatient, setPickedPatient] = useState<PatientItem | null>(null);
  const [pathwayId, setPathwayId] = useState(NO_PATHWAY);
  const [stageId, setStageId] = useState(NO_STAGE);
  const [chosenStaff, setChosenStaff] = useState<string | undefined>(staffUserId ?? appointment?.staffUserId ?? undefined);
  const [length, setLength] = useState(initialLength > 0 ? initialLength : DEFAULT_APPOINTMENT_LENGTH);
  const [week, setWeek] = useState(weekStart(initialDay ?? today));
  const [hasMovedWeek, setHasMovedWeek] = useState(initialDay !== undefined);
  const [chosenDay, setChosenDay] = useState<string | undefined>(initialDay);
  const [chosenStart, setChosenStart] = useState<string | undefined>(startUtc);
  // Where the finer times gather (`shownStarts`): the time selected on the calendar, or the appointment's own when
  // rescheduling; on a day with neither, the first time chosen there. Never the latest choice, which would move them.
  const [fineAnchor, setFineAnchor] = useState<string | undefined>(startUtc ?? (isRescheduling ? (appointment?.startUtc ?? undefined) : undefined));
  const [notes, setNotes] = useState('');
  // Moving a booking: whether to tell the patient (decision 130), ticked when they chose a channel.
  const [tellPatient, setTellPatient] = useState(() => tellsPatientByDefault(appointment?.patientReminderChannel));
  const isMessagingOn = usePatientMessagingOn(isOpen && isRescheduling);
  const offersTell = isRescheduling && isMessagingOn;
  const [problem, setProblem] = useState<Problem>(NO_PROBLEM);
  // Into a time on someone's calendar, or into a clinic session's slot (centre plan decision 124).
  const [bookInto, setBookInto] = useState<BookInto>(clinicSlot ? 'clinics' : 'times');
  const [slot, setSlot] = useState<ClinicSlotChoice | undefined>(clinicSlot);
  const isClinic = bookInto === 'clinics';

  const staff = useQuery({...staffQuery, enabled: isOpen});
  const myId = staff.data?.find((s) => s.username === me.username)?.userId;
  const staffId = chosenStaff ?? suggestedStaffUserId ?? myId;
  const staffName = staff.data?.find((s) => s.userId === staffId)?.username ?? '';

  const patientId = fixedPatientId ?? pickedPatient?.id;
  // Who the patient is, for their banner: as given, the picked one's search result, or (an appointment's) their record.
  const patientState = useAppointmentPatient(
    isOpen ? patientId : undefined,
    appointment ? undefined : (patient ?? pickedPatient?.auxiliaryData),
  );
  // Whether the API would refuse: the appointment's own flags, or the patient's record being restricted or anonymised.
  const cantChange = patientState.patient ? whyCantChange(patientState.patient) : null;
  const isRefused = appointment ? !(isRescheduling ? appointment.canReschedule : appointment.canBook) : cantChange !== null;
  const refusal = isRefused ? (cantChange ?? 'This appointment can’t be booked now.') : null;
  const pathways = useQuery({
    ...pathwaySearchQuery({PatientId: patientId, PageSize: 100, Sort: 'dueDate', Ascending: true}),
    enabled: isOpen && !isForFixed && patientId !== undefined,
  });
  const chosenPathwayId = fixedPathway?.id ?? (pathwayId === NO_PATHWAY ? undefined : pathwayId);
  const pathwayDetail = useQuery({
    ...pathwayQuery(chosenPathwayId ?? ''),
    enabled: isOpen && fixedStage === undefined && chosenPathwayId !== undefined,
  });
  const openStages = (pathwayDetail.data?.stages ?? []).filter((s) => s.state !== 'Completed');
  // The pathway's team, so Clinic slots lists only its sessions (the same query, shared with the stages').
  const pathwayForClinics = useQuery({...pathwayQuery(chosenPathwayId ?? ''), enabled: isOpen && isClinic && chosenPathwayId !== undefined});

  // The whole week, so a weekend the person works is offered too (their hours say; by default they don't).
  const weekEnd = addDays(week, 6);
  const calendar = useQuery({...calendarQuery({staffUserId: staffId, from: week, to: weekEnd}), enabled: isOpen && staffId !== undefined});
  // Every quarter hour that's free (what each day counts, and what's listed), and with a finer step, every free time
  // at that step, for the times around the chosen one.
  const free = useMemo(() => (calendar.data ? freeStartsByDay(calendar.data, length, now, appointment?.id) : {}), [calendar.data, length, now, appointment?.id]);
  const isFine = stepMinutes !== undefined && stepMinutes < SLOT_MINUTES;
  const fine = useMemo(
    () => (calendar.data && isFine ? freeStartsByDay(calendar.data, length, now, appointment?.id, stepMinutes) : undefined),
    [calendar.data, length, now, appointment?.id, stepMinutes, isFine],
  );
  // The days they work: a closed one (a bank holiday) shows as closed, so the days stay under their weekdays.
  const weekDays = (calendar.data?.days ?? []).filter((d) => d.isWorkingDay || (d.closedDayName && worksThatDay(d)));
  const firstFreeDay = weekDays.find((d) => (free[d.date ?? '']?.length ?? 0) > 0)?.date;

  // Nothing free this week when it opens (a Friday evening, a full week): look a few weeks on for the first free day.
  if (calendar.data && !hasMovedWeek && firstFreeDay === undefined && week < addDays(weekStart(today), 7 * WEEKS_TO_LOOK_AHEAD)) {
    setWeek(addDays(week, 7));
  }

  const day = chosenDay !== undefined && chosenDay >= week && chosenDay <= weekEnd ? chosenDay : firstFreeDay;
  const dayAnchor = fineAnchor !== undefined && ukDay(fineAnchor) === day ? fineAnchor : undefined;
  const dayStarts = day ? shownStarts(free[day] ?? [], fine?.[day], dayAnchor) : [];
  const chooseStart = (next: string | undefined) => {
    setChosenStart(next);
    if (next && dayAnchor === undefined) setFineAnchor(next);
  };
  const timeStart = dayStarts.find((s) => sameMoment(s, chosenStart));
  // What's booked: the time chosen on the calendar, or the clinic slot (its clinician and times).
  const start = isClinic ? slot?.startUtc : timeStart;
  const end = isClinic ? slot?.endUtc : timeStart ? addMinutes(timeStart, length) : undefined;
  const bookedStaffId = isClinic ? slot?.staffUserId : staffId;

  const isSaving = create.isPending || book.isPending;
  const canBook = patientId !== undefined && bookedStaffId !== undefined && start !== undefined && !isSaving && !isRefused;
  const canRequest = !appointment && patientId !== undefined && start === undefined && !isSaving && !isRefused;

  // A stage's visit is an appointment like any other: the dialog says Appointment whatever it's for.
  const title = isRescheduling ? 'Reschedule Appointment' : 'Book Appointment';

  const fail = (error: unknown) => {
    if (error instanceof ApiValidationError) {
      setProblem({validation: error.errors, message: null});
      return;
    }
    setProblem({validation: null, message: problemMessage(error, 'The appointment could not be saved. Please try again.')});
    if (error instanceof ApiError && error.status === 409) {
      // Someone took the time, or booked or changed this appointment first (the server's message says which): show
      // what's free now, and refresh the lists the appointment is in, so they show it as it is.
      setChosenStart(undefined);
      setSlot(undefined);
      void queryClient.invalidateQueries({queryKey: calendarKeys.all});
      void queryClient.invalidateQueries({queryKey: appointmentKeys.all});
      void queryClient.invalidateQueries({queryKey: clinicKeys.all});
    }
  };

  const succeed = (saved: Appointment, message: string) => {
    announce(message);
    onSaved?.(saved);
    onClose();
  };

  const save = () => {
    if (!canBook) return false;
    setProblem(NO_PROBLEM);
    const time =
      isClinic && slot
        ? {staffUserId: slot.staffUserId, startUtc: slot.startUtc, endUtc: slot.endUtc, clinicSessionId: slot.clinicSessionId}
        : {staffUserId: staffId, startUtc: start, endUtc: end};
    if (appointment) {
      // Says what this is, by the status the page showed: booking a Requested one, or moving a Booked one. If someone
      // else has booked or changed it since, the API refuses (409) rather than book over them or move theirs.
      book.mutate(
        {id: appointment.id ?? '', ...time, expectedStatus: appointment.status, ...(offersTell && {tellPatient})},
        {onSuccess: (saved) => succeed(saved, isRescheduling ? 'Appointment rescheduled' : 'Appointment booked'), onError: fail},
      );
    } else {
      create.mutate(
        {...forWhom(), ...time, notes: notes.trim() || null},
        {onSuccess: (saved) => succeed(saved, 'Appointment booked'), onError: fail},
      );
    }
  };

  const request = () => {
    setProblem(NO_PROBLEM);
    create.mutate({...forWhom(), notes: notes.trim() || null}, {onSuccess: (saved) => succeed(saved, 'Added to Requires Appointment'), onError: fail});
  };

  function forWhom() {
    return {
      patientId,
      pathwayId: chosenPathwayId ?? null,
      stageId: fixedStage?.id ?? (chosenPathwayId && stageId !== NO_STAGE ? stageId : null),
    };
  }

  const content = useRef<HTMLDivElement>(null);
  useSaveShortcut(content, isOpen ? save : undefined);

  const choosePatient = (item: PatientItem | null) => {
    setPickedPatient(item);
    setPathwayId(NO_PATHWAY);
    setStageId(NO_STAGE);
  };

  const choosePathway = (id: string) => {
    setPathwayId(id);
    setStageId(NO_STAGE);
  };

  const moveWeek = (weeks: number) => {
    setHasMovedWeek(true);
    setWeek(addDays(week, 7 * weeks));
  };

  const lengths = APPOINTMENT_LENGTHS.includes(length as (typeof APPOINTMENT_LENGTHS)[number])
    ? [...APPOINTMENT_LENGTHS]
    : [...APPOINTMENT_LENGTHS, length].sort((a, b) => a - b);

  const fixedItems: ReactNode[] = [];
  if (isForFixed) {
    fixedItems.push(
      <MetadataListItem key="for" label="For">
        {fixedPathway ? (fixedStage ? `${fixedPathway.title}: ${fixedStage.name}` : fixedPathway.title) : 'Not for a pathway'}
      </MetadataListItem>,
    );
  }
  if (isRescheduling && appointment.startUtc && appointment.endUtc) {
    fixedItems.push(
      <MetadataListItem key="now" label="Booked now">
        {`${formatCalendarDay(ukDay(appointment.startUtc))}, ${formatTimeRange(appointment.startUtc, appointment.endUtc)} with ${appointment.staffUsername ?? ''}`}
      </MetadataListItem>,
    );
  }

  const details = (
    <VStack gap={4} hAlign="stretch">
      {fixedItems.length > 0 && <MetadataList label={{position: 'top'}}>{fixedItems}</MetadataList>}
      {offersTell && <TellPatientField value={tellPatient} onChange={setTellPatient} isDisabled={isSaving} />}
      {fixedPatientId === undefined && (
        <PatientPicker value={pickedPatient} onChange={choosePatient} status={fieldStatus(problem.validation, 'patientId')} />
      )}
      {!isForFixed && patientId !== undefined && (
        <AnchoredSelector
          label="For"
          isOptional
          value={pathwayId}
          onChange={choosePathway}
          isLoading={pathways.isLoading}
          status={fieldStatus(problem.validation, 'pathwayId')}
          options={[
            {value: NO_PATHWAY, label: 'Not for a pathway'},
            ...(pathways.data?.items ?? []).map((p) => ({
              value: p.id ?? '',
              label: p.title ?? '',
              description: `Target date ${formatShortDate(p.dueDate ?? '')}${p.currentStageName ? ` · ${p.currentStageName}` : ''}`,
            })),
          ]}
        />
      )}
      {fixedStage === undefined && chosenPathwayId !== undefined && (
        <AnchoredSelector
          label="Stage"
          isOptional
          value={stageId}
          onChange={setStageId}
          isLoading={pathwayDetail.isLoading}
          status={fieldStatus(problem.validation, 'stageId')}
          options={[
            {value: NO_STAGE, label: 'No particular stage'},
            ...openStages.map((s) => ({
              value: s.id ?? '',
              label: s.name ?? '',
              description: [s.isCurrent ? 'Current stage' : null, visitWords(s.visitRequirement)].filter(Boolean).join(' · ') || undefined,
            })),
          ]}
        />
      )}
      {!isClinic && (
        <>
          <AnchoredSelector
            label="With"
            value={staffId ?? ''}
            onChange={(id) => {
              setChosenStaff(id);
              setChosenStart(undefined);
            }}
            isLoading={staff.isLoading}
            hasSearch={(staff.data?.length ?? 0) > 8}
            status={fieldStatus(problem.validation, 'staffUserId')}
            options={(staff.data ?? []).map((s) => ({value: s.userId ?? '', label: s.userId === myId ? `${s.username} (you)` : (s.username ?? '')}))}
          />
          <AnchoredSelector
            label="Length"
            value={String(length)}
            onChange={(value) => setLength(Number(value))}
            options={lengths.map((minutes) => ({value: String(minutes), label: lengthLabel(minutes)}))}
          />
        </>
      )}
      {!appointment && (
        <TextArea
          label="Notes"
          isOptional
          description="Notes about the visit. Staff see them on the appointment."
          value={notes}
          onChange={setNotes}
          rows={3}
          maxLength={2000}
          status={fieldStatus(problem.validation, 'notes')}
        />
      )}
    </VStack>
  );

  const bookIntoChoice = (
    <ToggleButtonGroup
      type="single"
      label="Book into"
      value={bookInto}
      onChange={(value) => {
        if (value === 'times' || value === 'clinics') setBookInto(value);
      }}>
      <ToggleButton value="times" label="Free times" icon={<Icon icon={AppIcon.Calendar} />} />
      <ToggleButton value="clinics" label="Clinic slots" icon={<Icon icon={AppIcon.Clinics} />} />
    </ToggleButtonGroup>
  );

  const clinicSlots = (
    <VStack gap={4} hAlign="stretch">
      {bookIntoChoice}
      <ClinicSlotPicker
        from={today}
        to={addDays(today, CLINIC_DAYS - 1)}
        teamId={pathwayForClinics.data?.teamId ?? undefined}
        chosen={slot}
        onChoose={setSlot}
      />
    </VStack>
  );

  const calendarTimes = (
    <VStack gap={4} hAlign="stretch">
      {bookIntoChoice}
      <HStack gap={2} vAlign="center">
        <StackItem size="fill">
          <Text type="label" weight="semibold">
            Week of {formatCalendarDay(week)}
          </Text>
        </StackItem>
        <IconButton
          label="Previous week"
          size="sm"
          variant="ghost"
          icon={<Icon icon={AppIcon.ChevronLeft} />}
          isDisabled={week <= weekStart(today)}
          onClick={() => moveWeek(-1)}
        />
        <IconButton label="Next week" size="sm" variant="ghost" icon={<Icon icon={AppIcon.ChevronRight} />} onClick={() => moveWeek(1)} />
      </HStack>
      {calendar.isError ? (
        <AlertMessage label="Calendar not loaded" message="The calendar could not be loaded. Please try again." />
      ) : !calendar.data ? (
        <VStack gap={3}>
          <Skeleton height="var(--spacing-12)" />
          <Skeleton height="var(--spacing-20)" />
        </VStack>
      ) : (
        <>
          <RovingGroup label={`Days in the week of ${formatCalendarDay(week)}`}>
            <Grid columns={5} gap={1.5}>
              {weekDays.map((d) => {
                const count = free[d.date ?? '']?.length ?? 0;
                const words = d.closedDayName ? 'Closed' : d.isPast ? 'Past' : count === 0 ? 'Full' : `${count} free`;
                const isChosen = d.date === day;
                return (
                  <ToggleButton
                    key={d.date}
                    // The words people see, in order (WCAG 2.5.3, label in name): "Mon 23, 35 free times".
                    label={`${formatShortDay(d.date ?? '')}, ${d.closedDayName ? `closed: ${d.closedDayName}` : count === 0 ? words : `${count} free ${count === 1 ? 'time' : 'times'}`}`}
                    isPressed={isChosen}
                    isDisabled={count === 0}
                    // Two lines (the day, then how many times are free): a button's own height fits one.
                    style={{inlineSize: '100%', blockSize: 'auto', paddingBlock: 'var(--spacing-1-5)'}}
                    onPressedChange={() => {
                      setChosenDay(d.date);
                      setChosenStart(undefined);
                    }}>
                    <VStack gap={0} hAlign="center">
                      <Text type="body" weight="semibold" maxLines={1}>
                        {formatShortDay(d.date ?? '')}
                      </Text>
                      {/* A space between the lines: none shows in the stack, but the button's text reads "Mon 23 35 free". */}{' '}
                      {/* The chosen day's shading leaves secondary text under 4.5:1, so it's primary there. */}
                      <Text type="supporting" color={isChosen ? 'primary' : 'secondary'} maxLines={1}>
                        {words}
                      </Text>
                    </VStack>
                  </ToggleButton>
                );
              })}
            </Grid>
          </RovingGroup>
          {day === undefined ? (
            <Text type="body" color="secondary">
              Nothing is free this week{staffName ? ` for ${staffName}` : ''}. Try the next week, someone else, or a shorter length.
            </Text>
          ) : (
            <VStack gap={3} hAlign="stretch">
              <TimeChoices
                label={`Morning times on ${formatCalendarDay(day)}`}
                heading="Morning"
                starts={dayStarts.filter(isMorning)}
                chosen={start}
                onChoose={chooseStart}
              />
              <TimeChoices
                label={`Afternoon times on ${formatCalendarDay(day)}`}
                heading="Afternoon"
                starts={dayStarts.filter((s) => !isMorning(s))}
                chosen={start}
                onChoose={chooseStart}
              />
            </VStack>
          )}
        </>
      )}
    </VStack>
  );

  const times = isClinic ? clinicSlots : calendarTimes;

  const summary =
    isClinic && slot ? (
      <Text type="body" weight="semibold" aria-live="polite">
        {`${formatCalendarDay(ukDay(slot.startUtc))}, ${formatTimeRange(slot.startUtc, slot.endUtc)} with ${slot.staffUsername}, ${slot.roomName}`}
      </Text>
    ) : start && end && day ? (
      <Text type="body" weight="semibold" aria-live="polite">
        {`${formatCalendarDay(day)}, ${formatTimeRange(start, end)} with ${staffName}`}
      </Text>
    ) : (
      <Text type="body" color="secondary" aria-live="polite">
        {appointment ? 'Choose a time.' : 'Choose a time, or add it to Requires Appointment to book later.'}
      </Text>
    );

  return (
    <DialogFrame
      isOpen={isOpen}
      title={title}
      icon={<Icon icon={AppIcon.Book} size="lg" color="accent" />}
      onClose={onClose}
      width={isNarrow ? 520 : 920}
      purpose={isSaving ? 'required' : 'form'}
      footerStart={isOpen ? summary : undefined}
      footer={
        <>
          <Button label="Cancel" variant="secondary" isDisabled={isSaving} onClick={onClose} />
          {!appointment && start === undefined && (
            <Button label="Add to Requires Appointment" variant="secondary" isDisabled={!canRequest} isLoading={create.isPending} onClick={request} />
          )}
          <Button
            label={isRescheduling ? 'Reschedule' : 'Book'}
            variant="primary"
            isDisabled={!canBook}
            isLoading={isSaving && start !== undefined}
            onClick={save}
          />
        </>
      }>
      {isOpen && (
        <VStack ref={content} gap={4} hAlign="stretch">
          <AppointmentPatientBanner state={patientState} name={appointment?.patientName} />
          {/* Why it can't be booked, on screen: the patient's restricted or anonymised banner above names the state, but its
              whole message is only in its overlay. */}
          {refusal && !patientState.isLoading && (
            <AlertMessage status="warning" label={isRescheduling ? "Can't be moved" : "Can't be booked"} message={refusal} />
          )}
          {problem.message && <AlertMessage label="Appointment not saved" message={problem.message} />}
          {problem.validation && <ValidationAlert errors={problem.validation} fields={FIELDS} />}
          {isNarrow ? (
            <VStack gap={6} hAlign="stretch">
              {details}
              {times}
            </VStack>
          ) : (
            <HStack gap={6} vAlign="start">
              <StackItem size="static">
                <VStack width={320}>{details}</VStack>
              </StackItem>
              <StackItem size="fill">{times}</StackItem>
            </HStack>
          )}
        </VStack>
      )}
    </DialogFrame>
  );
}

/** A stage's visit in words, for a list of stages: "Visit required", "Visit suggested", or nothing. */
export function visitWords(requirement: string | null | undefined): string | null {
  return requirement === 'Required' ? 'Visit required' : requirement === 'Suggested' ? 'Visit suggested' : null;
}

/** A group of toggle buttons that is one tab stop, with the arrow keys (and Home and End) moving between them. */
function RovingGroup({label, children}: {label: string; children: ReactNode}) {
  const {listRef, handleKeyDown, handleFocus} = useListFocus({itemSelector: 'button', orientation: 'both', hasRovingTabIndex: true});
  return (
    <VStack ref={listRef as RefObject<HTMLDivElement>} role="group" aria-label={label} hAlign="stretch" onKeyDown={handleKeyDown} onFocus={handleFocus}>
      {children}
    </VStack>
  );
}

/** A morning's or an afternoon's free start times, as toggle buttons that wrap; nothing when there are none. */
function TimeChoices({
  label,
  heading,
  starts,
  chosen,
  onChoose,
}: {
  label: string;
  heading: string;
  starts: string[];
  chosen: string | undefined;
  onChoose: (start: string) => void;
}) {
  if (starts.length === 0) return null;
  return (
    <VStack gap={2} hAlign="stretch">
      <Text type="supporting" color="secondary" weight="semibold">
        {heading}
      </Text>
      <RovingGroup label={label}>
        <HStack gap={1.5} wrap="wrap">
          {starts.map((s) => (
            <ToggleButton key={s} size="sm" label={formatTime(s)} isPressed={sameMoment(s, chosen)} onPressedChange={() => onChoose(s)} />
          ))}
        </HStack>
      </RovingGroup>
    </VStack>
  );
}

/** A patient found by the picker, with who they are for their banner once chosen. */
export type PatientItem = SearchableItem<AppointmentPatientDetails>;

/**
 * Finds a patient by name as it's typed: one word matches first or last names, two or more a first and a last name. Each
 * is listed with their date of birth and NHS number, to tell patients with the same name apart. The appointment dialogs
 * use it (booking, and recording a past appointment).
 */
export function PatientPicker({
  value,
  onChange,
  status,
}: {
  value: PatientItem | null;
  onChange: (item: PatientItem | null) => void;
  status: ReturnType<typeof fieldStatus>;
}) {
  const queryClient = useQueryClient();
  const source = useMemo<SearchSource<PatientItem>>(
    () => ({
      bootstrap: () => [],
      async search(query) {
        const words = query.trim().split(/\s+/).filter(Boolean);
        const searches = words.length > 1 ? [{FirstName: words[0], LastName: words.slice(1).join(' ')}] : [{FirstName: words[0]}, {LastName: words[0]}];
        const pages = await Promise.all(searches.map((search) => queryClient.fetchQuery(patientSearchQuery({...search, PageSize: 10}))));
        const seen = new Set<string>();
        return pages
          .flatMap((page) => page.items ?? [])
          .filter((p) => !seen.has(p.id ?? '') && seen.add(p.id ?? ''))
          .map((p) => ({id: p.id ?? '', label: `${p.firstName} ${p.lastName}`, auxiliaryData: {...p, id: p.id ?? ''}}));
      },
    }),
    [queryClient],
  );
  return (
    <Typeahead
      label="Patient"
      isRequired
      placeholder="Type a name"
      searchSource={source}
      value={value}
      onChange={onChange}
      status={status}
      emptySearchText="No patients match"
      // The name, then the date of birth and NHS number, to tell patients with the same name apart.
      renderItem={(item) => (
        <VStack gap={0}>
          <Text type="body">{item.label}</Text>
          <Text type="supporting" color="secondary">
            {[
              item.auxiliaryData?.dateOfBirth ? `Born ${formatShortDate(item.auxiliaryData.dateOfBirth)}` : 'Date of birth not known',
              item.auxiliaryData?.nhsNumber ? `NHS No. ${formatNhsNumber(item.auxiliaryData.nhsNumber)}` : 'No NHS number',
            ].join(' · ')}
          </Text>
        </VStack>
      )}
    />
  );
}

