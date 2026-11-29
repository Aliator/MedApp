import {Button} from '@astryxdesign/core/Button';
import type {ISODateString} from '@astryxdesign/core/Calendar';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {DateInput} from '@astryxdesign/core/DateInput';
import {useListFocus} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToggleButton, ToggleButtonGroup} from '@astryxdesign/core/ToggleButton';
import {keepPreviousData, useQuery, useQueryClient} from '@tanstack/react-query';
import {useEffect, useRef, useState, type ReactNode, type RefObject} from 'react';
import {
  availabilityQuery,
  calendarKeys,
  meetingQuery,
  staffQuery,
  useMeetingActions,
  useMeetingReply,
  type Meeting,
  type MeetingAttendee,
  type MeetingReply,
} from '../../api/calendar';
import {closedDaysQuery, isClosedEverywhere} from '../../api/closedDays';
import {teamsQuery} from '../../api/teams';
import {ApiError, ApiValidationError, fieldStatus, problemMessage, type ValidationErrors} from '../../api/errors';
import {useAnnounce} from '../../app/announcements';
import {can, useCurrentUser} from '../../auth/auth';
import {addDays, formatCalendarDay, formatTimeRange, minutesBetween, sameMoment, ukToday} from '../../utils/calendarSlots';
import {WEEK_STARTS_ON} from '../../utils/dates';
import {
  busyLines,
  clockTime,
  DEFAULT_MEETING_LENGTH,
  firstFit,
  formatSuggestion,
  isMeetingDay,
  isNotEveryonesDay,
  type KnownWorkingDays,
  laterFrom,
  lengthLabel,
  lengthOptions,
  startOptions,
  suggestionRange,
  WORKING_DAY_MINUTES,
  WORKING_DAYS_AHEAD,
  workingDayOffset,
  workingTime,
} from '../../utils/meetingTimes';
import {useSaveShortcut} from '../forms/SaveShortcut';
import {ConfirmDialog} from '../modals/ConfirmDialog';
import {DialogFrame} from '../modals/DialogFrame';
import {NO_STATUS_LINE} from '../forms/fieldSpace';
import {useDialogRegion} from '../pages/halfView';
import {useIsNarrowWindow} from '../pages/Page';
import {AlertMessage, ValidationAlert} from '../shared/AlertMessage';
import {AppIcon} from '../shared/icons';
import {MeetingReplyToken} from './CalendarTokens';
import {AnchoredMultiSelector, AnchoredSelector} from '../forms/AnchoredSelector';

export interface MeetingDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** An existing meeting: its details for everyone; its organiser (its `canEdit`) can change or cancel it. */
  meeting?: Meeting | null;
  /** A new meeting (anyone with `ArrangeMeetings`): who and when to start with, e.g. from the team view's "Everyone free" column. */
  initial?: {attendeeUserIds?: string[]; startUtc?: string; endUtc?: string};
  /** After a save or a cancel: the saved meeting, or null once cancelled. */
  onSaved?: (meeting: Meeting | null) => void;
}

/**
 * A meeting (team calendar plan, sections 2 and 4): its details for everyone (title, when, organiser, attendees with
 * their replies and a summary of them, notes); for an attendee, Accept and Decline (pressed as they last replied:
 * decision 71); and for its organiser, Change and Cancel Meeting; or, without a `meeting`, New Meeting (`ArrangeMeetings`).
 *
 * The form asks for a title, who (a multi-select of staff, with Everyone and Clear; the organiser goes too unless
 * they untick "I'm going too"), a length and notes (about staff, never patients). It suggests times in the next two
 * weeks when everyone is free (`availabilityQuery`), refreshed as who and the length change, with Later suggestions
 * to look further on. A day and start can be chosen by hand too: the dialog then says who's busy at that time, but
 * still lets it be saved, since the server's check (a 409, shown in its words) is the final word.
 *
 * Use it wherever a meeting is opened or arranged: a meeting on the calendar, the Calendar page's New menu, and the
 * team view's "Everyone free" column (with `initial`).
 */
export function MeetingDialog(props: MeetingDialogProps) {
  // A fresh dialog each time it opens: what was chosen last time doesn't carry over.
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(props.isOpen);
  if (props.isOpen !== wasOpen) {
    setWasOpen(props.isOpen);
    if (props.isOpen) setSession((s) => s + 1);
  }
  return <MeetingDialogBody key={session} {...props} />;
}

type Mode = 'view' | 'change' | 'cancel';

function MeetingDialogBody({isOpen, onClose, meeting: given, initial, onSaved}: MeetingDialogProps) {
  const announce = useAnnounce();
  const canViewPatients = can(useCurrentUser(), 'ViewPatients');
  const {cancel} = useMeetingActions();
  const replyTo = useMeetingReply();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>('view');
  const [problem, setProblem] = useState<{label: string; message: string} | null>(null);
  // The meeting as the last reply returned it, until the dialog closes (the calendar behind refreshes too).
  const [replied, setReplied] = useState<Meeting | null>(null);
  const meeting = replied && replied.id === given?.id ? replied : given;
  // An MDT's team, by name ("Dermatology MDT"); archived teams included, as an old MDT may belong to one.
  const mdtTeams = useQuery({...teamsQuery(true), enabled: meeting?.isMdt === true});
  const mdtTeamName = mdtTeams.data?.find((t) => t.id === meeting?.teamId)?.name;

  if (!meeting) return <MeetingForm isOpen={isOpen} onClose={onClose} initial={initial} onSaved={onSaved} />;

  const reply = (answer: ReplyAnswer) => {
    setProblem(null);
    // The reply is about the time shown here: if the meeting has moved since, the API refuses it (409).
    replyTo.mutate(
      {id: meeting.id ?? '', reply: answer, startUtc: meeting.startUtc ?? '', endUtc: meeting.endUtc ?? ''},
      {
        onSuccess: (saved) => {
          setReplied(saved);
          announce(answer === 'Accepted' ? 'Meeting accepted' : 'Meeting declined');
        },
        onError: (error) => {
          setProblem({label: 'Reply not saved', message: problemMessage(error, 'Your reply could not be saved. Please try again.')});
          // Moved or changed since this was opened: show the meeting as it is now, to reply to that.
          if (error instanceof ApiError && error.status === 409) void showLatest();
        },
      },
    );
  };

  /** Reads the meeting again and shows it, as it is now; if it can't be read (cancelled), the problem shown stays. */
  const showLatest = async () => {
    try {
      setReplied(await queryClient.fetchQuery({...meetingQuery(meeting.id ?? ''), staleTime: 0}));
    } catch {
      // The message already shown says what went wrong.
    }
  };

  const cancelMeeting = () => {
    setProblem(null);
    cancel.mutate(meeting.id ?? '', {
      onSuccess: () => {
        announce('Meeting cancelled');
        onSaved?.(null);
        onClose();
      },
      onError: (error) => {
        setProblem({label: 'Meeting not cancelled', message: problemMessage(error, 'The meeting could not be cancelled. Please try again.')});
        setMode('view');
      },
    });
  };

  const when = meetingWhen(meeting);
  return (
    <>
      <DialogFrame
        isOpen={isOpen && mode === 'view'}
        title="Meeting"
        icon={<Icon icon={AppIcon.Meeting} size="lg" color="accent" />}
        onClose={onClose}
        width={520}
        purpose="info"
        footer={
          <HStack gap={2} wrap="wrap" hAlign="end">
            {/* An MDT opens its list (the MDT list is reached from the Calendar now, not the side nav). */}
            {meeting.isMdt && canViewPatients && (
              <Button label="Open MDT List" variant="secondary" icon={<Icon icon={AppIcon.Mdt} />} href={`/mdt?meeting=${meeting.id}`} />
            )}
            {meeting.canEdit && (
              <>
                <Button label="Cancel Meeting" variant="destructive" onClick={() => setMode('cancel')} />
                <Button label="Change" variant="secondary" icon={<Icon icon={AppIcon.Edit} />} onClick={() => setMode('change')} />
              </>
            )}
            <Button label="Close" variant="secondary" onClick={onClose} />
          </HStack>
        }>
        <VStack gap={5} hAlign="stretch">
          {problem && <AlertMessage label={problem.label} message={problem.message} />}
          <VStack gap={1}>
            <Text type="large" weight="semibold">
              {meeting.title ?? ''}
            </Text>
            <Text type="body" color="secondary">
              {when}
            </Text>
          </VStack>
          {meeting.canReply && (
            <VStack gap={2} hAlign="start">
              <ToggleButtonGroup
                type="single"
                label="Your reply"
                value={isAnswer(meeting.myReply) ? meeting.myReply : null}
                onChange={(answer) => {
                  if (isAnswer(answer)) reply(answer);
                }}
                isDisabled={replyTo.isPending}>
                <ToggleButton value="Accepted" label="Accept" icon={<Icon icon={AppIcon.MeetingAccepted} />} />
                <ToggleButton value="Declined" label="Decline" icon={<Icon icon={AppIcon.MeetingDeclined} />} />
              </ToggleButtonGroup>
              {meeting.myReply === 'Declined' && (
                <Text type="supporting" color="secondary">
                  You declined: this time is free on your calendar.
                </Text>
              )}
            </VStack>
          )}
          <MetadataList label={{position: 'start', width: 120}}>
            <MetadataListItem label="Organiser">{meeting.organiserUsername ?? DELETED_USER}</MetadataListItem>
            <MetadataListItem label={`Attendees (${meeting.attendees?.length ?? 0})`}>
              <VStack gap={2} hAlign="stretch">
                {(meeting.attendees?.length ?? 0) > 0 && (
                  <Text type="body" color="secondary">
                    {replySummary(meeting.attendees ?? [])}
                  </Text>
                )}
                {(meeting.attendees ?? []).map((a) => (
                  <HStack key={a.userId} gap={2} vAlign="center" wrap="wrap">
                    <Text type="body">{a.username ?? DELETED_USER}</Text>
                    <MeetingReplyToken reply={a.reply} />
                  </HStack>
                ))}
              </VStack>
            </MetadataListItem>
            {meeting.isMdt && (
              <MetadataListItem label="MDT">{mdtTeamName ? `${mdtTeamName} MDT` : 'Multidisciplinary team meeting'}</MetadataListItem>
            )}
            {meeting.notes && <MetadataListItem label="Notes">{meeting.notes}</MetadataListItem>}
          </MetadataList>
        </VStack>
      </DialogFrame>
      {mode === 'change' && (
        <MeetingForm isOpen={isOpen} onClose={onClose} onBack={() => setMode('view')} meeting={meeting} onSaved={onSaved} />
      )}
      <ConfirmDialog
        isOpen={isOpen && mode === 'cancel'}
        title="Cancel Meeting"
        message={`Cancel '${meeting.title ?? ''}', ${when}? Its attendees are told it's cancelled.`}
        icon={AppIcon.Cancel}
        isDanger
        confirmText="Cancel Meeting"
        cancelText="Keep It"
        isProcessing={cancel.isPending}
        onConfirm={cancelMeeting}
        onCancel={() => setMode('view')}
      />
    </>
  );
}

const DELETED_USER = 'Deleted user';

/** What an attendee can answer: Accepted or Declined (never back to no reply). */
type ReplyAnswer = Exclude<MeetingReply, 'NoReply'>;

const isAnswer = (value: string | null | undefined): value is ReplyAnswer => value === 'Accepted' || value === 'Declined';

/** How a meeting's attendees replied, in words: "3 accepted, 1 declined, 2 haven't replied" (leaving out the noughts). */
function replySummary(attendees: MeetingAttendee[]): string {
  const count = (reply: string) => attendees.filter((a) => (a.reply ?? 'NoReply') === reply).length;
  const accepted = count('Accepted');
  const declined = count('Declined');
  const waiting = attendees.length - accepted - declined;
  return [
    accepted > 0 ? `${accepted} accepted` : null,
    declined > 0 ? `${declined} declined` : null,
    waiting > 0 ? `${waiting} ${waiting === 1 ? "hasn't" : "haven't"} replied` : null,
  ]
    .filter(Boolean)
    .join(', ');
}

/** When a meeting is, in words: "Tuesday 24 November, 10:00 to 11:00". */
function meetingWhen(meeting: Meeting): string {
  return `${formatCalendarDay(meeting.date ?? '')}, ${formatTimeRange(meeting.startUtc ?? '', meeting.endUtc ?? '')}`;
}

/** The fields a 400 can name, shown on the fields themselves. */
const FIELDS = ['title', 'notes', 'startUtc', 'endUtc', 'attendeeUserIds', 'teamId'];

interface Problem {
  validation: ValidationErrors | null;
  message: string | null;
}

const NO_PROBLEM: Problem = {validation: null, message: null};

/** A date the picker offers (this browser's local time, at midnight) as `yyyy-mm-dd`. */
const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** A day can be chosen when everyone going works it and the clinic isn't closed then (`isMeetingDay`). */
const meetingDaysOnly = (closed: ReadonlyMap<string, string>, known: KnownWorkingDays | undefined) => [
  (date: Date) => isMeetingDay(localDate(date), closed, known),
];

/** What an availability answer says of the days everyone works, for the day picker. */
const knownDays = (data: {from?: string; to?: string; days?: {date?: string}[] | null} | undefined): KnownWorkingDays | undefined =>
  data?.from && data.to ? {from: data.from, to: data.to, days: (data.days ?? []).map((d) => d.date ?? '')} : undefined;

interface MeetingFormProps {
  isOpen: boolean;
  onClose: () => void;
  /** Changing a meeting: back to its details. */
  onBack?: () => void;
  meeting?: Meeting;
  initial?: MeetingDialogProps['initial'];
  onSaved?: (meeting: Meeting | null) => void;
}

/** The dialog's full width, with suggested times beside the details. */
const WIDE_WIDTH = 920;

/** Room the dialog needs around it to sit over a region at full size (its margins on both sides). */
const FIT_MARGIN = 48;

/** An element's width, kept up to date as it changes (undefined without one): read at once, so the first render has it. */
function useWidthOf(element: HTMLElement | null): number | undefined {
  const [width, setWidth] = useState(() => element?.getBoundingClientRect().width);
  useEffect(() => {
    if (!element || typeof ResizeObserver === 'undefined') return;
    // It reports the size as it starts watching, and on every change after.
    const observer = new ResizeObserver(() => setWidth(element.getBoundingClientRect().width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return element ? width : undefined;
}

/** New Meeting, or Change Meeting (`meeting`). */
function MeetingForm({isOpen, onClose, onBack, meeting, initial, onSaved}: MeetingFormProps) {
  const me = useCurrentUser();
  // It only ever covers what it's opened over (the owner, 19 November 2026): its half of a half view (or the page
  // beside the notepad), at full size when that's wide enough, else narrow; or, from a page on its own, the window.
  const region = useDialogRegion();
  const regionWidth = useWidthOf(region?.element ?? null);
  const isNarrowWindow = useIsNarrowWindow();
  const isNarrow = region !== null ? (regionWidth ?? 0) < WIDE_WIDTH + FIT_MARGIN : isNarrowWindow;
  const announce = useAnnounce();
  const queryClient = useQueryClient();
  const actions = useMeetingActions();
  const [today] = useState(() => ukToday());
  const isNew = !meeting;

  const startsAt = meeting ? meeting.startUtc : initial?.startUtc;
  const endsAt = meeting ? meeting.endUtc : initial?.endUtc;
  const [initialTime] = useState(() => {
    const offset = startsAt ? workingDayOffset(startsAt) : undefined;
    const length = startsAt && endsAt ? minutesBetween(startsAt, endsAt) : 0;
    return {date: offset?.date, start: offset?.minutes, length: length > 0 ? length : DEFAULT_MEETING_LENGTH};
  });

  const [title, setTitle] = useState(meeting?.title ?? '');
  const [notes, setNotes] = useState(meeting?.notes ?? '');
  // A team's MDT (decision 141): pathways can be listed for it. A change sends what's shown, so nothing is lost.
  const [isMdt, setIsMdt] = useState(meeting?.isMdt ?? false);
  const [teamId, setTeamId] = useState(meeting?.teamId ?? '');
  const teams = useQuery({...teamsQuery(false), enabled: isMdt});
  const [who, setWho] = useState<string[]>(() =>
    meeting ? (meeting.attendees ?? []).map((a) => a.userId ?? '') : [...(initial?.attendeeUserIds ?? [])],
  );
  const [includeMeChoice, setIncludeMe] = useState<boolean>();
  const [length, setLength] = useState(initialTime.length);
  const [date, setDate] = useState<string | undefined>(initialTime.date);
  const [chosenStart, setChosenStart] = useState<number | undefined>(initialTime.start);
  const [from, setFrom] = useState(today);
  const [problem, setProblem] = useState<Problem>(NO_PROBLEM);

  const staff = useQuery({...staffQuery, enabled: isOpen});
  const myId = staff.data?.find((s) => s.username === me.username)?.userId;
  // The days the clinic is closed everywhere from today on (bank holidays): the day picker leaves them out, and says so
  // of one already chosen (a meeting arranged before the day closed). A site's closed day closes only its rooms, not
  // anyone's calendar, so it doesn't count.
  const closedDays = useQuery({...closedDaysQuery({from: today}), enabled: isOpen});
  const closed = new Map((closedDays.data ?? []).filter(isClosedEverywhere).map((d) => [d.date ?? '', d.name ?? '']));

  // On a new meeting the organiser (the signed-in user) goes unless they untick "I'm going too", so they aren't in
  // Who. Starting from given people (the team view's), they go when they're among them; otherwise they go.
  const organiserId = isNew ? myId : undefined;
  const includeMe = includeMeChoice ?? (initial?.attendeeUserIds ? myId !== undefined && initial.attendeeUserIds.includes(myId) : true);

  // Everyone with a role, but the organiser; and anyone already going whose account has gone.
  const people = [
    ...(staff.data ?? []).filter((s) => s.userId !== organiserId).map((s) => ({value: s.userId ?? '', label: s.username ?? ''})),
    ...(meeting?.attendees ?? [])
      .filter((a) => staff.data && !staff.data.some((s) => s.userId === a.userId))
      .map((a) => ({value: a.userId ?? '', label: a.username ?? DELETED_USER})),
  ];
  const everyone = people.map((p) => p.value);
  // Only people offered: someone given (by the team view) who no longer has a role is left out.
  const others = who.filter((id) => everyone.includes(id));
  const attendees = organiserId && includeMe ? [...others, organiserId] : others;
  const isReady = isOpen && staff.data !== undefined && attendees.length > 0;
  const isEveryone = everyone.length > 0 && everyone.every((id) => others.includes(id));

  // Suggested times: two weeks from `from`, for everyone going, the meeting being changed left out of their time. Those
  // who declined it aren't going: what they have on never stops a change (the API skips them too), so they're left out,
  // unless nobody else is.
  const declined = new Set((meeting?.attendees ?? []).filter((a) => a.reply === 'Declined').map((a) => a.userId));
  const going = attendees.filter((id) => !declined.has(id));
  const range = suggestionRange(from);
  const forWhom = {staffUserIds: going.length > 0 ? going : attendees, durationMinutes: length, exceptMeetingId: meeting?.id};
  // As who's going or the length changes, the times shown stay until the new ones come (the owner, 19 November 2026:
  // they flickered, the list swapping for a placeholder and back on every person added).
  const suggestions = useQuery({...availabilityQuery({...forWhom, ...range}), enabled: isReady, placeholderData: keepPreviousData});
  const suggested = (suggestions.data?.suggestions ?? []).flatMap((s) => (s.startUtc && s.endUtc ? [{startUtc: s.startUtc, endUtc: s.endUtc}] : []));

  // Who's free on the chosen day: from the suggestions when it's in their range, otherwise asked for that day alone.
  const isDayInRange = date !== undefined && date >= range.from && date <= range.to;
  const dayQuery = useQuery({
    ...availabilityQuery({...forWhom, from: date ?? '', to: date ?? ''}),
    enabled: isReady && date !== undefined && !isDayInRange,
    placeholderData: keepPreviousData,
  });
  const dayAvailability = isDayInRange ? suggestions : dayQuery;
  const dayFree = dayAvailability.data?.days?.find((d) => d.date === date)?.free ?? [];
  // The days everyone going works, for the day picker (the owner, 29 November 2026: not a fixed Monday to Friday, as
  // someone's hours may include a weekend): the next month's from their availability, the days of the week past it.
  const workingDays = useQuery({
    ...availabilityQuery({staffUserIds: forWhom.staffUserIds, durationMinutes: DEFAULT_MEETING_LENGTH, from: today, to: addDays(today, WORKING_DAYS_AHEAD - 1)}),
    enabled: isReady,
    placeholderData: keepPreviousData,
  });
  // A day chosen (or the meeting's own) that someone going doesn't work: the server would refuse it.
  const isNotWorked = date !== undefined && isNotEveryonesDay(date, knownDays(dayAvailability.data));

  // A day chosen by hand without a start starts at the first time everyone's free for the whole length.
  const start = chosenStart ?? (date ? firstFit(date, dayFree, length) : undefined);
  const endsLate = start !== undefined && start + length > WORKING_DAY_MINUTES;
  const times =
    date !== undefined && start !== undefined && !endsLate
      ? {date, startUtc: workingTime(date, start), endUtc: workingTime(date, start + length)}
      : undefined;
  const busy = times && dayAvailability.data ? busyLines(dayAvailability.data.busy ?? [], times.startUtc, times.endUtc) : undefined;

  const closedName = date !== undefined ? closed.get(date) : undefined;
  const isSaving = actions.create.isPending || actions.save.isPending;
  const canSave =
    title.trim() !== '' &&
    attendees.length > 0 &&
    times !== undefined &&
    closedName === undefined &&
    !isNotWorked &&
    !isSaving &&
    (!isMdt || teamId !== '');

  const fail = (error: unknown) => {
    if (error instanceof ApiValidationError) {
      setProblem({validation: error.errors, message: null});
      return;
    }
    setProblem({validation: null, message: problemMessage(error, 'The meeting could not be saved. Please try again.')});
    // Someone's time changed since the dialog looked (the server's message says whose): show what's free now.
    if (error instanceof ApiError && error.status === 409) void queryClient.invalidateQueries({queryKey: calendarKeys.all});
  };

  const succeed = (saved: Meeting) => {
    announce('Meeting saved');
    onSaved?.(saved);
    onClose();
  };

  const save = () => {
    if (!canSave) return false;
    setProblem(NO_PROBLEM);
    const body = {
      title: title.trim(),
      notes: notes.trim() || null,
      startUtc: times.startUtc,
      endUtc: times.endUtc,
      attendeeUserIds: attendees,
      isMdt,
      teamId: isMdt ? teamId : null,
    };
    // A change says which version of the meeting it was made from: if anyone has changed it since, it's a 409.
    if (meeting) actions.save.mutate({id: meeting.id ?? '', ...body, expectedLastUpdated: meeting.lastUpdated}, {onSuccess: succeed, onError: fail});
    else actions.create.mutate(body, {onSuccess: succeed, onError: fail});
  };

  const content = useRef<HTMLDivElement>(null);
  useSaveShortcut(content, isOpen ? save : undefined);

  const choose = (suggestion: {startUtc: string}) => {
    const offset = workingDayOffset(suggestion.startUtc);
    setDate(offset.date);
    setChosenStart(offset.minutes);
  };

  const validation = problem.validation;
  const details = (
    <VStack gap={4} hAlign="stretch">
      <TextInput
        label="Title"
        isRequired
        description="All staff can see it, and it's in attendees' notifications. Don't put patient details here."
        value={title}
        onChange={setTitle}
        autoComplete="off"
        status={fieldStatus(validation, 'title')}
      />
      <VStack gap={2} hAlign="stretch">
        <AnchoredMultiSelector
          label="Who"
          description={isNew ? 'Who else is going.' : "Who's going."}
          value={others}
          onChange={setWho}
          options={people}
          placeholder="Choose people"
          isLoading={staff.isLoading}
          hasSearch={people.length > 8}
          formatValue={(items) => (isEveryone ? 'Everyone' : items.length > 3 ? `${items.length} people` : items.map((i) => i.label).join(', '))}
          status={fieldStatus(validation, 'attendeeUserIds')}
          // Everyone and Clear sit right under it: the line kept for an error only while it has one.
          containerStyle={fieldStatus(validation, 'attendeeUserIds') ? undefined : NO_STATUS_LINE}
        />
        <HStack gap={2}>
          <Button label="Everyone" variant="secondary" size="sm" isDisabled={isEveryone} onClick={() => setWho(everyone)} />
          <Button label="Clear" variant="secondary" size="sm" isDisabled={others.length === 0} onClick={() => setWho([])} />
        </HStack>
      </VStack>
      {isNew && <CheckboxInput label={`I'm going too (${me.username})`} value={includeMe} onChange={setIncludeMe} />}
      <AnchoredSelector
        label="Length"
        value={String(length)}
        onChange={(value) => setLength(Number(value))}
        options={lengthOptions(length).map((minutes) => ({value: String(minutes), label: lengthLabel(minutes)}))}
      />
    </VStack>
  );

  // Under the suggested times (the owner, 19 November 2026): whether it's an MDT, and notes.
  const extras = (
    <VStack gap={4} hAlign="stretch">
      <CheckboxInput
        label="This is an MDT meeting"
        description="A multidisciplinary team meeting that pathways can be listed for. The list stays separate: don't name patients here."
        value={isMdt}
        onChange={setIsMdt}
      />
      {isMdt && (
        <AnchoredSelector
          label="Team"
          isRequired
          value={teamId}
          onChange={setTeamId}
          isLoading={teams.isLoading}
          status={fieldStatus(validation, 'teamId')}
          options={[
            ...(teams.data ?? []).map((sp) => ({value: sp.id ?? '', label: sp.name ?? ''})),
            // An MDT keeps a team archived since it was chosen.
            ...(teamId && !(teams.data ?? []).some((sp) => sp.id === teamId) ? [{value: teamId, label: 'Archived team'}] : []),
          ]}
        />
      )}
      <TextArea
        label="Notes"
        isOptional
        description="About the meeting, for staff. Don't put patient details here."
        value={notes}
        onChange={setNotes}
        rows={3}
        maxLength={500}
        status={fieldStatus(validation, 'notes')}
      />
    </VStack>
  );

  const suggestionList = staff.isError ? (
    <AlertMessage label="Staff not loaded" message="The staff could not be loaded. Please try again." />
  ) : !staff.data ? (
    <Skeleton height="var(--spacing-20)" />
  ) : attendees.length === 0 ? (
      <Text type="body" color="secondary">
        Choose who’s going to see when they’re all free.
      </Text>
    ) : suggestions.isError ? (
      <AlertMessage label="Suggested times not loaded" message="The suggested times could not be loaded. Please try again." />
    ) : !suggestions.data ? (
      <Skeleton height="var(--spacing-20)" />
    ) : suggested.length === 0 ? (
      <Text type="body" color="secondary">
        Nothing fits for everyone in these two weeks. Try later suggestions, fewer people or a shorter length.
      </Text>
    ) : (
      <RovingGroup label="Suggested times">
        <HStack gap={1.5} wrap="wrap">
          {suggested.map((s) => (
            <ToggleButton
              key={s.startUtc}
              size="sm"
              label={formatSuggestion(s.startUtc, s.endUtc)}
              isPressed={sameMoment(s.startUtc, times?.startUtc) && sameMoment(s.endUtc, times?.endUtc)}
              onPressedChange={() => choose(s)}
            />
          ))}
        </HStack>
      </RovingGroup>
    );

  const timesSection = (
    <VStack gap={5} hAlign="stretch">
      <VStack gap={3} hAlign="stretch">
        <HStack gap={2} vAlign="center">
          <Icon icon={AppIcon.Suggestion} color="secondary" />
          <StackItem size="fill">
            <Text type="label" weight="semibold">
              Suggested times
            </Text>
          </StackItem>
        </HStack>
        <Text type="supporting" color="secondary">
          {`${formatCalendarDay(range.from)} to ${formatCalendarDay(range.to)}`}
        </Text>
        {suggestionList}
        <HStack gap={2} wrap="wrap">
          {from > today && <Button label="Soonest" variant="ghost" size="sm" onClick={() => setFrom(today)} />}
          <Button
            label="Later suggestions"
            variant="secondary"
            size="sm"
            icon={<Icon icon={AppIcon.ChevronRight} />}
            isDisabled={!suggestions.data || attendees.length === 0}
            onClick={() => setFrom(laterFrom(range, suggested))}
          />
        </HStack>
      </VStack>
      <VStack gap={3} hAlign="stretch">
        <Text type="label" weight="semibold">
          Or choose a day and time
        </Text>
        <HStack gap={3} vAlign="start">
          <StackItem size="fill">
            <DateInput
              label="Day"
              value={date as ISODateString | undefined}
              onChange={(value) => setDate(value)}
              // A new meeting is from today on; one already arranged is always editable, to any day, past ones included.
              min={isNew ? (today as ISODateString) : undefined}
              dateConstraints={meetingDaysOnly(closed, knownDays(workingDays.data))}
              weekStartsOn={WEEK_STARTS_ON}
              format="date_weekday"
            />
          </StackItem>
          <StackItem size="fill">
            <AnchoredSelector
              label="Start"
              value={start === undefined ? '' : String(start)}
              placeholder="Choose a time"
              onChange={(value) => setChosenStart(Number(value))}
              isDisabled={date === undefined}
              disabledMessage={date === undefined ? 'Choose a day first.' : undefined}
              options={startOptions(length, start).map((m) => ({value: String(m), label: clockTime(m)}))}
              status={
                endsLate
                  ? {type: 'error', message: 'It would end after 18:00, the end of the working day the times are chosen from.'}
                  : (fieldStatus(validation, 'startUtc') ?? fieldStatus(validation, 'endUtc'))
              }
            />
          </StackItem>
        </HStack>
        {closedName !== undefined ? (
          <AlertMessage status="warning" label="Centre closed" message={`The centre is closed on this day (${closedName}). Choose another day.`} />
        ) : isNotWorked ? (
          <AlertMessage status="warning" label="Not a working day" message="Not everyone going works on this day. Choose another day." />
        ) : (
          times && attendees.length > 0 && <BusyThen busy={busy} isError={dayAvailability.isError} />
        )}
      </VStack>
    </VStack>
  );

  const summary = times ? (
    <Text type="body" weight="semibold" aria-live="polite">
      {`${formatCalendarDay(times.date)}, ${formatTimeRange(times.startUtc, times.endUtc)}, ${attendees.length === 1 ? '1 person' : `${attendees.length} people`}`}
    </Text>
  ) : (
    <Text type="body" color="secondary" aria-live="polite">
      Choose a suggested time, or a day and a start.
    </Text>
  );

  return (
    <DialogFrame
      isOpen={isOpen}
      title={isNew ? 'New Meeting' : 'Change Meeting'}
      icon={<Icon icon={AppIcon.Meeting} size="lg" color="accent" />}
      onClose={onClose}
      width={isNarrow ? 520 : WIDE_WIDTH}
      purpose={isSaving ? 'required' : 'form'}
      footerStart={isOpen ? summary : undefined}
      footer={
        <>
          <Button label={onBack ? 'Back' : 'Cancel'} variant="secondary" isDisabled={isSaving} onClick={onBack ?? onClose} />
          <Button label={isNew ? 'Add Meeting' : 'Save'} variant="primary" isDisabled={!canSave} isLoading={isSaving} onClick={save} />
        </>
      }>
      {isOpen && (
        <VStack ref={content} gap={4} hAlign="stretch">
          {problem.message && <AlertMessage label="Meeting not saved" message={problem.message} />}
          {validation && <ValidationAlert errors={validation} fields={FIELDS} />}
          {isNarrow ? (
            <VStack gap={6} hAlign="stretch">
              {details}
              {timesSection}
              {extras}
            </VStack>
          ) : (
            <HStack gap={6} vAlign="start">
              <StackItem size="static">
                <VStack width={320}>{details}</VStack>
              </StackItem>
              <StackItem size="fill">
                <VStack gap={6} hAlign="stretch">
                  {timesSection}
                  {extras}
                </VStack>
              </StackItem>
            </HStack>
          )}
        </VStack>
      )}
    </DialogFrame>
  );
}

/**
 * Who's busy at the time chosen (`busy`, in words), or that everyone's free; nothing while it's being found out. It
 * only warns: the meeting can still be saved, and the server has the final word.
 */
function BusyThen({busy, isError}: {busy: string[] | undefined; isError: boolean}) {
  if (isError) return <AlertMessage status="warning" label="Free times not checked" message="Who's free then could not be checked. Saving still checks it." />;
  if (!busy) return null;
  if (busy.length === 0) {
    return (
      <Text type="body" color="secondary">
        Everyone is free then.
      </Text>
    );
  }
  return <AlertMessage status="warning" label="Not everyone is free then" details={busy} />;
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
