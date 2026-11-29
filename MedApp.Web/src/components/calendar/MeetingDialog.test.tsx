import {fireEvent, screen, waitFor, within} from '@testing-library/react';
import {useState} from 'react';
import type {Availability, Meeting} from '../../api/calendar';
import {addDays} from '../../utils/calendarSlots';
import {SaveShortcutProvider} from '../forms/SaveShortcut';
import {HalfViewContext} from '../pages/halfView';
import {
  adminUser,
  expectAnnounced,
  isDisabled,
  json,
  mockApi,
  openDialog,
  renderWithApp,
  staffUser,
  userWithRoles,
  withAnnouncements,
} from '../../test/render';
import {MeetingDialog, type MeetingDialogProps} from './MeetingDialog';

/** Synthetic staff: the signed-in admin and two others. */
const ME = {userId: '00000000-0000-0000-0000-0000000000a1', username: 'test-admin'};
const KAY = {userId: '00000000-0000-0000-0000-0000000000b2', username: 'k.ashford'};
const BEN = {userId: '00000000-0000-0000-0000-0000000000c3', username: 'b.staff'};
const CAL = {userId: '00000000-0000-0000-0000-0000000000c4', username: 'c.staff'};
const DEV = {userId: '00000000-0000-0000-0000-0000000000c5', username: 'd.staff'};
const EVE = {userId: '00000000-0000-0000-0000-0000000000c6', username: 'e.staff'};
const STAFF = [ME, BEN, CAL, DEV, EVE, KAY].map((s) => ({...s, weekTemplateId: null, weekTemplateName: null}));
const ALL = STAFF.map((s) => s.userId).sort();
const GONE = '00000000-0000-0000-0000-0000000000d4';

const MEETING: Meeting = {
  id: '00000000-0000-0000-0000-00000000e001',
  title: 'Team huddle',
  notes: 'Rota for December',
  date: '2026-11-24',
  startUtc: '2026-11-24T10:00:00Z',
  endUtc: '2026-11-24T11:00:00Z',
  organiserUserId: ME.userId,
  organiserUsername: ME.username,
  attendees: [KAY, {userId: GONE, username: null}],
  canEdit: true,
  createdAtUtc: '2026-11-10T09:00:00Z',
  lastUpdated: '2026-11-10T09:00:00Z',
};

/** A meeting time on a November day (UK time is UTC then). */
const at = (date: string, start: string, end: string) => ({startUtc: `${date}T${start}:00Z`, endUtc: `${date}T${end}:00Z`});

/** What the availability endpoint answers, by its query: suggestions and busy time for the range asked about. */
type AvailabilityAnswer = (query: URLSearchParams) => Partial<Availability> | Response;

const SUGGESTIONS = [at('2026-11-17', '10:00', '11:00'), at('2026-11-17', '14:00', '15:00'), at('2026-11-19', '09:00', '10:00')];

const defaultAvailability: AvailabilityAnswer = () => ({suggestions: SUGGESTIONS, days: [], busy: []});

function renderDialog(
  props: Partial<MeetingDialogProps> = {},
  {availability = defaultAvailability, handlers = {}, user = adminUser, isNarrow = false}: {
    availability?: AvailabilityAnswer;
    handlers?: Parameters<typeof mockApi>[0];
    user?: typeof adminUser;
    isNarrow?: boolean;
  } = {},
) {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  const fetch = mockApi({
    'GET /api/calendar/staff': () => json(STAFF),
    'GET /api/calendar/availability': (request) => {
      const answer = availability(new URL(request.url).searchParams);
      return answer instanceof Response ? answer : json({days: [], suggestions: [], busy: [], ...answer});
    },
    ...handlers,
  });
  const ui = (
    <SaveShortcutProvider>
      <MeetingDialog isOpen onClose={onClose} onSaved={onSaved} {...props} />
    </SaveShortcutProvider>
  );
  const result = renderWithApp(isNarrow ? <HalfViewContext.Provider value={{isHalf: true}}>{ui}</HalfViewContext.Provider> : ui, {user});
  return {...result, fetch, onClose, onSaved};
}

/** The open dialog, or the whole page until one opens (for `findBy` queries, which wait). */
const dialog = () => within(openDialog() ?? document.body);

const requests = (fetch: ReturnType<typeof mockApi>, method: string, path: string) =>
  fetch.mock.calls.map(([r]) => r as Request).filter((r) => r.method === method && new URL(r.url).pathname === path);

/** Whether an availability query is the day picker's, for who works which days: the next 31 days. */
const isWorkingDaysQuery = (q: URLSearchParams) => q.get('To') === addDays(q.get('From') ?? '', 30);

/** The availability queries asked for times (not the day picker's), each as its range, length, people and meeting left out. */
const availabilityAsked = (fetch: ReturnType<typeof mockApi>) =>
  requests(fetch, 'GET', '/api/calendar/availability')
    .filter((r) => !isWorkingDaysQuery(new URL(r.url).searchParams))
    .map((r) => {
      const q = new URL(r.url).searchParams;
      return {
        from: q.get('From'),
        to: q.get('To'),
        minutes: q.get('DurationMinutes'),
        people: q.getAll('StaffUserIds').sort(),
        except: q.get('ExceptMeetingId'),
      };
    });

const bodyOf = (fetch: ReturnType<typeof mockApi>, method: string, path: string) => requests(fetch, method, path).at(-1)!.clone().json();

const suggestion = (name: string) => dialog().getByRole('button', {name});

// Slow under coverage on a loaded machine (CI): give it room.
describe('MeetingDialog', {timeout: 30_000}, () => {
  beforeEach(() => {
    // Monday 16 November 2026, 09:00 UK time.
    vi.useFakeTimers({toFake: ['Date'], now: new Date('2026-11-16T09:00:00Z')});
  });

  it("shows a meeting's details, with a deleted account as Deleted user, and nothing to change for staff", async () => {
    const {user, fetch, onClose} = renderDialog({meeting: {...MEETING, canEdit: false, organiserUsername: null}}, {user: staffUser});

    expect(await screen.findByRole('heading', {name: 'Meeting'})).toBeInTheDocument();
    expect(dialog().getByText('Team huddle')).toBeInTheDocument();
    expect(dialog().getByText('Tuesday 24 November, 10:00 to 11:00')).toBeInTheDocument();
    expect(dialog().getByText('Attendees (2)')).toBeInTheDocument();
    expect(dialog().getByText('k.ashford')).toBeInTheDocument();
    // The organiser and an attendee have both gone.
    expect(dialog().getAllByText('Deleted user')).toHaveLength(2);
    // Nobody has replied (a reply missing from the response counts as none), and this viewer isn't going.
    expect(dialog().getByText("2 haven't replied")).toBeInTheDocument();
    expect(dialog().getAllByText('No reply')).toHaveLength(2);
    expect(dialog().queryByRole('group', {name: 'Your reply'})).not.toBeInTheDocument();
    expect(dialog().getByText('Rota for December')).toBeInTheDocument();
    expect(dialog().queryByRole('button', {name: 'Change'})).not.toBeInTheDocument();
    expect(dialog().queryByRole('button', {name: 'Cancel Meeting'})).not.toBeInTheDocument();

    await user.click(dialog().getAllByRole('button', {name: 'Close'}).at(-1)!);
    expect(onClose).toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('arranges a new meeting at a suggested time, with everyone, and announces it', async () => {
    withAnnouncements();
    const saved = {...MEETING, id: 'new-meeting'};
    const {user, fetch, onSaved, onClose} = renderDialog({}, {handlers: {'POST /api/calendar/meetings': () => json(saved, 201)}});

    expect(await screen.findByRole('heading', {name: 'New Meeting'})).toBeInTheDocument();
    expect(dialog().getByText("About the meeting, for staff. Don't put patient details here.")).toBeInTheDocument();
    expect(dialog().getByRole('combobox', {name: /Length/})).toHaveTextContent('1 hour');
    // The organiser goes by default: suggestions are for them alone until others are chosen.
    expect(await dialog().findByRole('checkbox', {name: "I'm going too (test-admin)"})).toBeChecked();
    expect(await dialog().findByRole('button', {name: 'Tue 17 Nov, 10:00 to 11:00'})).toBeInTheDocument();
    expect(dialog().getByText('Monday 16 November to Sunday 29 November')).toBeInTheDocument();
    expect(dialog().getByText('Choose a suggested time, or a day and a start.')).toBeInTheDocument();
    expect(isDisabled(dialog().getByRole('button', {name: 'Add Meeting'}))).toBe(true);

    await user.type(dialog().getByRole('textbox', {name: /Title/}), 'Team huddle');
    await user.click(dialog().getByRole('button', {name: 'Everyone'}));
    expect(isDisabled(dialog().getByRole('button', {name: 'Everyone'}))).toBe(true);
    expect(dialog().getByRole('combobox', {name: /Who/})).toHaveTextContent('Everyone');
    await waitFor(() => expect(availabilityAsked(fetch).at(-1)).toEqual({from: '2026-11-16', to: '2026-11-29', minutes: '60', people: ALL, except: null}));

    await user.click(await dialog().findByRole('button', {name: 'Tue 17 Nov, 14:00 to 15:00'}));
    expect(suggestion('Tue 17 Nov, 14:00 to 15:00')).toHaveAttribute('aria-pressed', 'true');
    expect(dialog().getByText('Tuesday 17 November, 14:00 to 15:00, 6 people')).toBeInTheDocument();
    // The time chosen shows in the day and start too, and nobody's busy then.
    expect(dialog().getByRole('combobox', {name: /Start/})).toHaveTextContent('14:00');
    expect(dialog().getByText('Everyone is free then.')).toBeInTheDocument();
    await user.type(dialog().getByRole('textbox', {name: /Notes/}), ' Rota ');
    await user.click(dialog().getByRole('button', {name: 'Add Meeting'}));

    await expectAnnounced('Meeting saved');
    expect(onSaved).toHaveBeenCalledWith(saved);
    expect(onClose).toHaveBeenCalled();
    const body = await bodyOf(fetch, 'POST', '/api/calendar/meetings');
    expect({...body, attendeeUserIds: [...body.attendeeUserIds].sort()}).toEqual({
      title: 'Team huddle',
      notes: 'Rota',
      startUtc: '2026-11-17T14:00:00.000Z',
      endUtc: '2026-11-17T15:00:00.000Z',
      attendeeUserIds: ALL,
      // An ordinary meeting, not a team's MDT.
      isMdt: false,
      teamId: null,
    });
  });

  it('chooses people, takes the organiser off, and refreshes the suggestions as who and the length change', async () => {
    const {user, fetch} = renderDialog();

    const who = await dialog().findByRole('combobox', {name: /Who/});
    // The organiser isn't offered in Who: the checkbox says whether they go.
    await user.click(who);
    expect(screen.queryByRole('option', {name: /test-admin/})).not.toBeInTheDocument();
    await user.click(await screen.findByRole('option', {name: /k\.ashford/}));
    await user.keyboard('{Escape}');
    expect(who).toHaveTextContent('k.ashford');
    await waitFor(() => expect(availabilityAsked(fetch).at(-1)?.people).toEqual([ME.userId, KAY.userId].sort()));

    await user.click(dialog().getByRole('checkbox', {name: /I'm going too/}));
    await waitFor(() => expect(availabilityAsked(fetch).at(-1)?.people).toEqual([KAY.userId]));

    await user.click(dialog().getByRole('combobox', {name: /Length/}));
    await user.click(screen.getByRole('option', {name: '30 minutes'}));
    await waitFor(() => expect(availabilityAsked(fetch).at(-1)).toMatchObject({minutes: '30', people: [KAY.userId]}));

    await user.click(dialog().getByRole('button', {name: 'Clear'}));
    expect(dialog().getByText('Choose who’s going to see when they’re all free.')).toBeInTheDocument();
    expect(isDisabled(dialog().getByRole('button', {name: 'Clear'}))).toBe(true);
    expect(isDisabled(dialog().getByRole('button', {name: 'Later suggestions'}))).toBe(true);
  });

  it('shows several people as a count, leaves out anyone without a role, and looks for later suggestions, then back to the soonest', async () => {
    const {user, fetch} = renderDialog(
      {initial: {attendeeUserIds: [KAY.userId, BEN.userId, CAL.userId, GONE, ME.userId, DEV.userId]}},
      {
        availability: (q) =>
          q.get('From') === '2026-11-16' ? {suggestions: SUGGESTIONS} : q.get('From') === '2026-11-20' ? {suggestions: []} : {suggestions: [at('2026-12-01', '09:00', '10:00'), {startUtc: null as unknown as string}]},
      },
    );

    expect(await dialog().findByRole('button', {name: 'Tue 17 Nov, 10:00 to 11:00'})).toBeInTheDocument();
    // More than three: a count.
    expect(dialog().getByRole('combobox', {name: /Who/})).toHaveTextContent('4 people');
    expect(dialog().queryByRole('button', {name: 'Soonest'})).not.toBeInTheDocument();

    // From the day after the last suggestion (Thursday 19th).
    await user.click(dialog().getByRole('button', {name: 'Later suggestions'}));
    expect(await dialog().findByText(/Nothing fits for everyone in these two weeks/)).toBeInTheDocument();
    expect(dialog().getByText('Friday 20 November to Thursday 3 December')).toBeInTheDocument();

    // Nothing fitted: from the day after the range.
    await user.click(dialog().getByRole('button', {name: 'Later suggestions'}));
    expect(await dialog().findByRole('button', {name: 'Tue 1 Dec, 09:00 to 10:00'})).toBeInTheDocument();
    expect(availabilityAsked(fetch).map((a) => a.from)).toEqual(['2026-11-16', '2026-11-20', '2026-12-04']);
    expect(availabilityAsked(fetch)[0].people).toEqual([ME.userId, KAY.userId, BEN.userId, CAL.userId, DEV.userId].sort());

    await user.click(dialog().getByRole('button', {name: 'Soonest'}));
    expect(await dialog().findByRole('button', {name: 'Tue 17 Nov, 10:00 to 11:00'})).toBeInTheDocument();
  });

  it("starts at the team view's time, says who's busy then, and shows the server's clash and field messages", async () => {
    let answer = json({title: 'k.ashford has Lunch, 10:00 to 11:00.'}, 409);
    const {user, fetch, onClose} = renderDialog(
      {initial: {attendeeUserIds: [KAY.userId], ...at('2026-11-18', '10:30', '11:15')}},
      {
        availability: () => ({
          suggestions: SUGGESTIONS,
          busy: [{staffUserId: KAY.userId, username: 'k.ashford', ...at('2026-11-18', '10:00', '11:00'), what: 'Lunch'}],
        }),
        handlers: {'POST /api/calendar/meetings': () => answer},
      },
    );

    expect(await screen.findByRole('heading', {name: 'New Meeting'})).toBeInTheDocument();
    // Its own length, offered beside the usual ones; the organiser wasn't among the people given, so isn't going.
    expect(dialog().getByRole('combobox', {name: /Length/})).toHaveTextContent('45 minutes');
    await waitFor(() => expect(dialog().getByRole('checkbox', {name: /I'm going too/})).not.toBeChecked());
    expect(dialog().getByRole('combobox', {name: /Day/})).toHaveValue('Wed, 18 Nov 2026');
    expect(dialog().getByRole('combobox', {name: /Start/})).toHaveTextContent('10:30');
    expect(await dialog().findByText('Not everyone is free then')).toBeInTheDocument();
    expect(dialog().getByText('k.ashford has Lunch, 10:00 to 11:00')).toBeInTheDocument();

    // Saving anyway: the server's refusal shows in its words, and the dialog stays open.
    await user.type(dialog().getByRole('textbox', {name: /Title/}), 'Huddle');
    await user.click(dialog().getByRole('button', {name: 'Add Meeting'}));
    expect(await dialog().findByText('k.ashford has Lunch, 10:00 to 11:00.')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    // It looks again at who's free.
    await waitFor(() => expect(availabilityAsked(fetch).length).toBeGreaterThan(1));

    answer = json(
      {title: 'One or more validation errors occurred.', errors: {Title: ['Title must not exceed 100 characters.'], StartUtc: ['Not in the working day.'], Other: ['Something else.']}},
      400,
    );
    await user.click(dialog().getByRole('button', {name: 'Add Meeting'}));
    expect(await dialog().findByText('Title must not exceed 100 characters.')).toBeInTheDocument();
    expect(dialog().getByText('Not in the working day.')).toBeInTheDocument();
    expect(dialog().getByText('Something else.')).toBeInTheDocument();

    answer = json({title: 'Server error'}, 500);
    await user.click(dialog().getByRole('button', {name: 'Add Meeting'}));
    expect(await dialog().findByText('The meeting could not be saved. Please try again.')).toBeInTheDocument();
  });

  it("looks at a day after the suggestions on its own, starts at the first time everyone's free, and won't end after 18:00", async () => {
    const {user, fetch} = renderDialog(
      {},
      {
        availability: (q) =>
          q.get('From') === '2026-12-07'
            ? {days: [{date: '2026-12-07', free: [at('2026-12-07', '08:00', '09:00'), at('2026-12-07', '16:55', '18:00')]}], busy: []}
            : {suggestions: SUGGESTIONS},
      },
    );

    const day = await dialog().findByRole('combobox', {name: /Day/});
    expect(isDisabled(dialog().getByRole('combobox', {name: /Start/}))).toBe(true);
    await user.type(day, '7 December 2026{Enter}');
    await waitFor(() => expect(availabilityAsked(fetch).some((a) => a.from === '2026-12-07' && a.to === '2026-12-07')).toBe(true));
    await waitFor(() => expect(dialog().getByRole('combobox', {name: /Start/})).toHaveTextContent('08:00'));
    expect(dialog().getByText('Monday 7 December, 08:00 to 09:00, 1 person')).toBeInTheDocument();
    expect(dialog().getByText('Everyone is free then.')).toBeInTheDocument();

    // Two hours fits only in the afternoon's free time, from 17:00 on the 5-minute step... which ends after 18:00.
    await user.click(dialog().getByRole('combobox', {name: /Length/}));
    await user.click(screen.getByRole('option', {name: '2 hours'}));
    await waitFor(() => expect(dialog().getByRole('combobox', {name: /Start/})).toHaveTextContent('Choose a time'));

    await user.click(dialog().getByRole('combobox', {name: /Start/}));
    await user.click(screen.getByRole('option', {name: '16:00'}));
    expect(dialog().getByText('Monday 7 December, 16:00 to 18:00, 1 person')).toBeInTheDocument();
    await user.click(dialog().getByRole('combobox', {name: /Length/}));
    await user.click(screen.getByRole('option', {name: '1 hour'}));
    await user.click(dialog().getByRole('combobox', {name: /Start/}));
    await user.click(screen.getByRole('option', {name: '17:00'}));
    await user.click(dialog().getByRole('combobox', {name: /Length/}));
    await user.click(screen.getByRole('option', {name: '1 hour 30 minutes'}));
    expect(dialog().getByText('It would end after 18:00, the end of the working day the times are chosen from.')).toBeInTheDocument();
    expect(isDisabled(dialog().getByRole('button', {name: 'Add Meeting'}))).toBe(true);
  });

  it('offers a weekend day when everyone going works it, asking who works which days for the next month', async () => {
    const everyDay = (from: string) => Array.from({length: 31}, (_, i) => ({date: addDays(from, i), free: []}));
    const {user, fetch} = renderDialog(
      {},
      {
        availability: (q) =>
          isWorkingDaysQuery(q)
            ? {from: q.get('From')!, to: q.get('To')!, days: everyDay(q.get('From')!)}
            : q.get('From') === '2026-12-05'
              ? {from: '2026-12-05', to: '2026-12-05', days: [{date: '2026-12-05', free: [at('2026-12-05', '08:00', '18:00')]}]}
              : {suggestions: SUGGESTIONS},
      },
    );

    await waitFor(() =>
      expect(requests(fetch, 'GET', '/api/calendar/availability').some((r) => new URL(r.url).search.includes('From=2026-11-16&To=2026-12-16'))).toBe(true),
    );
    await user.type(await dialog().findByRole('combobox', {name: /Day/}), '5 December 2026{Enter}');
    expect(await dialog().findByText('Saturday 5 December, 08:00 to 09:00, 1 person')).toBeInTheDocument();
    expect(dialog().getByText('Everyone is free then.')).toBeInTheDocument();
  });

  it("doesn't offer a weekend day nobody going works (by default, Monday to Friday)", async () => {
    const weekdays = (from: string) =>
      Array.from({length: 31}, (_, i) => addDays(from, i))
        .filter((date) => ![0, 6].includes(new Date(`${date}T12:00:00Z`).getUTCDay()))
        .map((date) => ({date, free: []}));
    const {user} = renderDialog(
      {},
      {
        availability: (q) =>
          isWorkingDaysQuery(q)
            ? {from: q.get('From')!, to: q.get('To')!, days: weekdays(q.get('From')!)}
            : {from: q.get('From')!, to: q.get('To')!, days: weekdays(q.get('From')!).filter((d) => d.date <= q.get('To')!), suggestions: SUGGESTIONS},
      },
    );

    await waitFor(() => expect(dialog().getAllByRole('button', {name: /Tue 17 Nov/}).length).toBeGreaterThan(0));
    await user.type(await dialog().findByRole('combobox', {name: /Day/}), '5 December 2026{Enter}');
    // The day isn't taken, so there's no start to choose.
    expect(isDisabled(dialog().getByRole('combobox', {name: /Start/}))).toBe(true);
    expect(dialog().queryByText(/Saturday 5 December/)).toBeNull();
  });

  it("says when someone going doesn't work the meeting's day, and won't save it", async () => {
    const {user} = renderDialog({meeting: MEETING}, {availability: (q) => ({from: q.get('From')!, to: q.get('To')!, days: [], suggestions: SUGGESTIONS})});

    await user.click(await dialog().findByRole('button', {name: 'Change'}));

    expect(await dialog().findByText('Not everyone going works on this day. Choose another day.')).toBeInTheDocument();
    expect(isDisabled(dialog().getByRole('button', {name: 'Save'}))).toBe(true);
  });

  it("says so when the staff can't be loaded", async () => {
    renderDialog({}, {handlers: {'GET /api/calendar/staff': () => json({title: 'Server error'}, 500)}});
    expect(await dialog().findByText('The staff could not be loaded. Please try again.')).toBeInTheDocument();
  });

  it("says so when the suggestions or who's free can't be loaded", async () => {
    const {user} = renderDialog(
      {initial: {...at('2026-11-18', '10:00', '11:00')}},
      {availability: () => json({title: 'Server error'}, 500)},
    );

    expect(await dialog().findByText('The suggested times could not be loaded. Please try again.')).toBeInTheDocument();
    expect(dialog().getByText("Who's free then could not be checked. Saving still checks it.")).toBeInTheDocument();
    expect(isDisabled(dialog().getByRole('button', {name: 'Later suggestions'}))).toBe(true);
    await user.click(dialog().getByRole('button', {name: 'Cancel'}));
  });

  it("leaves those who declined out of who must be free when changing a meeting, as the API does, but keeps them on it", async () => {
    const meeting: Meeting = {
      ...MEETING,
      attendees: [
        {...KAY, reply: 'Declined'},
        {...BEN, reply: 'Accepted'},
      ],
    };
    const {user, fetch} = renderDialog({meeting});

    await user.click(await dialog().findByRole('button', {name: 'Change'}));

    await waitFor(() => expect(availabilityAsked(fetch)[0]).toMatchObject({except: MEETING.id, people: [BEN.userId]}));
    const who = dialog().getByRole('combobox', {name: /Who/});
    expect(who).toHaveTextContent(/k.ashford/);
    expect(who).toHaveTextContent(/b.staff/);
  });

  it('still asks about those who declined when nobody else is going', async () => {
    const {user, fetch} = renderDialog({meeting: {...MEETING, attendees: [{...KAY, reply: 'Declined'}]}});

    await user.click(await dialog().findByRole('button', {name: 'Change'}));

    await waitFor(() => expect(availabilityAsked(fetch)[0]).toMatchObject({people: [KAY.userId]}));
  });

  it('changes a meeting from its details, leaving it out of its people’s time, and goes back', async () => {
    withAnnouncements();
    const saved = {...MEETING, title: 'Team huddle (moved)'};
    const {user, fetch, onSaved} = renderDialog({meeting: MEETING}, {handlers: {[`PUT /api/calendar/meetings/${MEETING.id}`]: () => json(saved)}});

    await user.click(await dialog().findByRole('button', {name: 'Change'}));
    expect(await screen.findByRole('heading', {name: 'Change Meeting'})).toBeInTheDocument();
    expect(dialog().getByRole('textbox', {name: /Title/})).toHaveValue('Team huddle');
    // Everyone sees the title, notifications included, so it warns against patient details, as Notes does.
    expect(dialog().getByRole('textbox', {name: /Title/})).toHaveAccessibleDescription(/Don't put patient details here\./);
    expect(dialog().getByRole('textbox', {name: /Notes/})).toHaveValue('Rota for December');
    expect(dialog().queryByRole('checkbox', {name: /I'm going too/})).not.toBeInTheDocument();
    expect(dialog().getByRole('combobox', {name: /Who/})).toHaveTextContent('k.ashford, Deleted user');
    expect(dialog().getByRole('combobox', {name: /Start/})).toHaveTextContent('10:00');
    await waitFor(() => expect(availabilityAsked(fetch)[0]).toMatchObject({except: MEETING.id, people: [KAY.userId, GONE].sort()}));

    await user.click(dialog().getByRole('button', {name: 'Back'}));
    expect(await screen.findByRole('heading', {name: 'Meeting'})).toBeInTheDocument();

    await user.click(dialog().getByRole('button', {name: 'Change'}));
    const title = await dialog().findByRole('textbox', {name: /Title/});
    await user.clear(title);
    await user.type(title, 'Team huddle (moved)');
    await user.click(await dialog().findByRole('button', {name: 'Thu 19 Nov, 09:00 to 10:00'}));
    await user.click(dialog().getByRole('button', {name: 'Save'}));

    await expectAnnounced('Meeting saved');
    expect(onSaved).toHaveBeenCalledWith(saved);
    expect(await bodyOf(fetch, 'PUT', `/api/calendar/meetings/${MEETING.id}`)).toEqual({
      title: 'Team huddle (moved)',
      notes: 'Rota for December',
      startUtc: '2026-11-19T09:00:00.000Z',
      endUtc: '2026-11-19T10:00:00.000Z',
      attendeeUserIds: [KAY.userId, GONE],
      // What it is, as shown, so a change never turns an MDT into an ordinary meeting.
      isMdt: false,
      teamId: null,
      // The version it was changed from: the API refuses the change if anyone has changed the meeting since.
      expectedLastUpdated: MEETING.lastUpdated,
    });
  });

  it('changes a meeting that has passed, as meetings are always editable, moving it to another past day', async () => {
    const past = {...MEETING, date: '2026-11-12', ...at('2026-11-12', '10:00', '11:00')};
    const {user, fetch} = renderDialog({meeting: past}, {handlers: {[`PUT /api/calendar/meetings/${MEETING.id}`]: () => json(past)}});

    await user.click(await dialog().findByRole('button', {name: 'Change'}));
    const day = await dialog().findByRole('combobox', {name: /Day/});
    expect(day).toHaveValue('Thu, 12 Nov 2026');
    // Only a new meeting is from today on: a day before it can still be chosen for one already arranged.
    await user.clear(day);
    await user.type(day, '11 November 2026{Enter}');
    await waitFor(() => expect(day).toHaveValue('Wed, 11 Nov 2026'));
    await user.click(dialog().getByRole('button', {name: 'Save'}));

    await waitFor(() => expect(requests(fetch, 'PUT', `/api/calendar/meetings/${MEETING.id}`)).toHaveLength(1));
    expect(await bodyOf(fetch, 'PUT', `/api/calendar/meetings/${MEETING.id}`)).toMatchObject({
      startUtc: '2026-11-11T10:00:00.000Z',
      endUtc: '2026-11-11T11:00:00.000Z',
      expectedLastUpdated: MEETING.lastUpdated,
    });
  });

  it("opens an MDT's list from the meeting, for those who can view patients; another meeting has no such link", async () => {
    const mdt = {...MEETING, isMdt: true, teamId: '00000000-0000-0000-0000-00000000f001'};
    const first = renderDialog({meeting: mdt});
    expect(await dialog().findByRole('link', {name: 'Open MDT List'})).toHaveAttribute('href', `/mdt?meeting=${MEETING.id}`);
    first.unmount();

    const plain = renderDialog({meeting: MEETING});
    expect(await dialog().findByRole('button', {name: 'Change'})).toBeInTheDocument();
    expect(dialog().queryByRole('link', {name: 'Open MDT List'})).not.toBeInTheDocument();
    plain.unmount();

    renderDialog({meeting: {...mdt, canEdit: false}}, {user: userWithRoles('test-nobody')});
    expect(await dialog().findByText('Team huddle')).toBeInTheDocument();
    expect(dialog().queryByRole('link', {name: 'Open MDT List'})).not.toBeInTheDocument();
  });

  it("keeps an MDT's archived team when changing it, and sends the team chosen", async () => {
    const DERM = {id: '00000000-0000-0000-0000-00000000f001', name: 'Dermatology', isArchived: false};
    const ARCHIVED = '00000000-0000-0000-0000-00000000f002';
    const mdt = {...MEETING, isMdt: true, teamId: ARCHIVED};
    const {user, fetch} = renderDialog(
      {meeting: mdt},
      {handlers: {'GET /api/teams': () => json([DERM]), [`PUT /api/calendar/meetings/${MEETING.id}`]: () => json(mdt)}},
    );

    await user.click(await dialog().findByRole('button', {name: 'Change'}));
    expect(await dialog().findByRole('checkbox', {name: /This is an MDT meeting/})).toBeChecked();
    expect(dialog().getByRole('combobox', {name: /Team/})).toHaveTextContent('Archived team');
    await user.click(dialog().getByRole('combobox', {name: /Team/}));
    await user.click(await screen.findByRole('option', {name: 'Dermatology'}));
    await user.click(await dialog().findByRole('button', {name: 'Thu 19 Nov, 09:00 to 10:00'}));
    await user.click(dialog().getByRole('button', {name: 'Save'}));

    await waitFor(() => expect(requests(fetch, 'PUT', `/api/calendar/meetings/${MEETING.id}`)).toHaveLength(1));
    expect(await bodyOf(fetch, 'PUT', `/api/calendar/meetings/${MEETING.id}`)).toMatchObject({isMdt: true, teamId: DERM.id});
  });

  it('says a meeting on a day that has since closed must move, and asks only for the closed days still to come', async () => {
    const {user, fetch} = renderDialog(
      {meeting: MEETING},
      {handlers: {'GET /api/calendar/closed-days': () => json([{id: 'c1', date: MEETING.date, name: 'Staff training day', isPast: false}])}},
    );

    await user.click(await dialog().findByRole('button', {name: 'Change'}));

    expect(await dialog().findByText('The centre is closed on this day (Staff training day). Choose another day.')).toBeInTheDocument();
    expect(isDisabled(dialog().getByRole('button', {name: 'Save'}))).toBe(true);
    expect(dialog().queryByText('Everyone is free then.')).not.toBeInTheDocument();
    expect(requests(fetch, 'GET', '/api/calendar/closed-days').map((r) => new URL(r.url).search)).toContain('?From=2026-11-16');
  });

  it("doesn't count a site's closed day, which closes its rooms but nobody's calendar", async () => {
    const siteDay = {id: 'c2', date: MEETING.date, name: 'Northgate refit', siteId: '5173e000-0000-4000-8000-000000000002', siteName: 'Northgate outreach clinic', isPast: false};
    const {user, fetch} = renderDialog({meeting: MEETING}, {handlers: {'GET /api/calendar/closed-days': () => json([siteDay])}});

    await user.click(await dialog().findByRole('button', {name: 'Change'}));

    await waitFor(() => expect(requests(fetch, 'GET', '/api/calendar/closed-days')).toHaveLength(1));
    await waitFor(() => expect(isDisabled(dialog().getByRole('button', {name: 'Save'}))).toBe(false));
    expect(dialog().queryByText(/The centre is closed on this day/)).not.toBeInTheDocument();
  });

  it('cancels a meeting once confirmed, and shows why when it cannot', async () => {
    withAnnouncements();
    let answer = json({title: 'This meeting has already been cancelled.'}, 404);
    const {user, fetch, onSaved, onClose} = renderDialog(
      {meeting: {...MEETING, notes: null}},
      {handlers: {[`DELETE /api/calendar/meetings/${MEETING.id}`]: () => answer}},
    );

    await user.click(await dialog().findByRole('button', {name: 'Cancel Meeting'}));
    expect(await dialog().findByText("Cancel 'Team huddle', Tuesday 24 November, 10:00 to 11:00? Its attendees are told it's cancelled.")).toBeInTheDocument();
    await user.click(dialog().getByRole('button', {name: 'Keep It'}));
    expect(await screen.findByRole('heading', {name: 'Meeting'})).toBeInTheDocument();
    expect(requests(fetch, 'DELETE', `/api/calendar/meetings/${MEETING.id}`)).toHaveLength(0);

    await user.click(dialog().getByRole('button', {name: 'Cancel Meeting'}));
    await user.click(await dialog().findByRole('button', {name: 'Cancel Meeting'}));
    expect(await dialog().findByText('This meeting has already been cancelled.')).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();

    answer = new Response(null, {status: 204});
    await user.click(dialog().getByRole('button', {name: 'Cancel Meeting'}));
    await user.click(await dialog().findByRole('button', {name: 'Cancel Meeting'}));
    await expectAnnounced('Meeting cancelled');
    expect(onSaved).toHaveBeenCalledWith(null);
    expect(onClose).toHaveBeenCalled();
  });

  it('saves with Ctrl+S, and lays out in one column in a half view', async () => {
    const {fetch} = renderDialog(
      {initial: {attendeeUserIds: [KAY.userId], ...at('2026-11-18', '10:00', '11:00')}},
      {isNarrow: true, handlers: {'POST /api/calendar/meetings': () => json(MEETING, 201)}},
    );

    const title = await dialog().findByRole('textbox', {name: /Title/});
    fireEvent.change(title, {target: {value: 'Huddle'}});
    await waitFor(() => expect(title).toHaveValue('Huddle'));
    title.focus();
    fireEvent.keyDown(title, {key: 's', ctrlKey: true});
    await waitFor(() => expect(requests(fetch, 'POST', '/api/calendar/meetings')).toHaveLength(1));
  });

  it('copes with a meeting missing its title and attendees, and Ctrl+S saves nothing until it can', async () => {
    const {user, fetch} = renderDialog({meeting: {...MEETING, title: null, attendees: null, notes: null}});

    expect(await dialog().findByText('Attendees (0)')).toBeInTheDocument();
    await user.click(dialog().getByRole('button', {name: 'Cancel Meeting'}));
    expect(await dialog().findByText(/^Cancel '', Tuesday 24 November/)).toBeInTheDocument();
    await user.click(dialog().getByRole('button', {name: 'Keep It'}));
    await user.click(await dialog().findByRole('button', {name: 'Change'}));

    const title = await dialog().findByRole('textbox', {name: /Title/});
    expect(title).toHaveValue('');
    expect(dialog().getByText('Choose who’s going to see when they’re all free.')).toBeInTheDocument();
    title.focus();
    fireEvent.keyDown(title, {key: 's', ctrlKey: true});
    expect(requests(fetch, 'PUT', `/api/calendar/meetings/${MEETING.id}`)).toHaveLength(0);
  });

  it('starts afresh each time it opens', async () => {
    mockApi({'GET /api/calendar/staff': () => json(STAFF), 'GET /api/calendar/availability': () => json({days: [], suggestions: [], busy: []})});
    function Harness() {
      const [isOpen, setIsOpen] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setIsOpen(true)}>
            Open
          </button>
          <MeetingDialog isOpen={isOpen} onClose={() => setIsOpen(false)} />
        </>
      );
    }
    const {user} = renderWithApp(<Harness />, {user: adminUser});

    await user.type(await dialog().findByRole('textbox', {name: /Title/}), 'Draft');
    await user.click(dialog().getByRole('button', {name: 'Cancel'}));
    await waitFor(() => expect(openDialog()).toBeNull());
    await user.click(screen.getByRole('button', {name: 'Open'}));
    expect(await dialog().findByRole('textbox', {name: /Title/})).toHaveValue('');
  });

  describe('replies', () => {
    const REPLY_URL = `/api/calendar/meetings/${MEETING.id}/reply`;
    /** The meeting as an attendee (k.ashford, signed in as staff) sees it: going, with no reply yet. */
    const MINE: Meeting = {
      ...MEETING,
      canEdit: false,
      attendees: [
        {...KAY, reply: 'NoReply', repliedAtUtc: null},
        {...BEN, reply: 'Accepted', repliedAtUtc: '2026-11-11T09:00:00Z'},
        {...CAL, reply: 'Declined', repliedAtUtc: '2026-11-12T09:00:00Z'},
      ],
      myReply: 'NoReply',
      canReply: true,
    };
    const answered = (reply: string): Meeting => ({
      ...MINE,
      myReply: reply,
      attendees: MINE.attendees!.map((a) => (a.userId === KAY.userId ? {...a, reply, repliedAtUtc: '2026-11-16T09:00:00Z'} : a)),
    });
    const button = (name: string) => within(dialog().getByRole('group', {name: 'Your reply'})).getByRole('button', {name});

    it("shows each attendee's reply and a summary of them", async () => {
      localStorage.setItem('medapp.accessibility', JSON.stringify({statusIcons: true}));
      renderDialog({meeting: {...MINE, canReply: false, myReply: null}}, {user: staffUser});

      expect(await dialog().findByText("1 accepted, 1 declined, 1 hasn't replied")).toBeInTheDocument();
      for (const [name, reply] of [['k.ashford', 'No reply'], ['b.staff', 'Accepted'], ['c.staff', 'Declined']]) {
        const row = dialog().getByText(name).parentElement!;
        expect(within(row).getByText(reply)).toBeInTheDocument();
        expect(row.querySelector('.astryx-token svg')).not.toBeNull();
      }
      expect(dialog().queryByRole('group', {name: 'Your reply'})).not.toBeInTheDocument();
    });

    it('lets an attendee decline, then accept, each pressed once saved and announced', async () => {
      withAnnouncements();
      let answer = answered('Declined');
      const {user, fetch, onSaved, onClose} = renderDialog(
        {meeting: MINE},
        {user: staffUser, handlers: {[`PUT ${REPLY_URL}`]: () => json(answer)}},
      );

      expect(await dialog().findByRole('group', {name: 'Your reply'})).toBeInTheDocument();
      expect(button('Accept')).toHaveAttribute('aria-pressed', 'false');
      expect(button('Decline')).toHaveAttribute('aria-pressed', 'false');

      await user.click(button('Decline'));
      await expectAnnounced('Meeting declined');
      // About the time shown: the API refuses it if the meeting has moved since.
      expect(await bodyOf(fetch, 'PUT', REPLY_URL)).toEqual({reply: 'Declined', expectedStartUtc: MEETING.startUtc, expectedEndUtc: MEETING.endUtc});
      await waitFor(() => expect(button('Decline')).toHaveAttribute('aria-pressed', 'true'));
      expect(dialog().getByText('You declined: this time is free on your calendar.')).toBeInTheDocument();
      expect(dialog().getByText('1 accepted, 2 declined')).toBeInTheDocument();

      answer = answered('Accepted');
      await user.click(button('Accept'));
      await expectAnnounced('Meeting accepted');
      expect(await bodyOf(fetch, 'PUT', REPLY_URL)).toEqual({reply: 'Accepted', expectedStartUtc: MEETING.startUtc, expectedEndUtc: MEETING.endUtc});
      await waitFor(() => expect(button('Accept')).toHaveAttribute('aria-pressed', 'true'));
      expect(dialog().queryByText('You declined: this time is free on your calendar.')).not.toBeInTheDocument();
      // Replying keeps the dialog open, and isn't a save of the meeting.
      expect(onSaved).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
    });

    it('sends nothing for the reply already given', async () => {
      const {user, fetch} = renderDialog({meeting: answered('Accepted')}, {user: staffUser, handlers: {[`PUT ${REPLY_URL}`]: () => json(MINE)}});

      expect(await dialog().findByRole('group', {name: 'Your reply'})).toBeInTheDocument();
      expect(button('Accept')).toHaveAttribute('aria-pressed', 'true');
      await user.click(button('Accept'));

      expect(button('Accept')).toHaveAttribute('aria-pressed', 'true');
      expect(requests(fetch, 'PUT', REPLY_URL)).toHaveLength(0);
    });

    it("shows the API's reason when a reply is refused, keeping the reply as it was", async () => {
      const {user} = renderDialog(
        {meeting: answered('Declined')},
        {
          user: staffUser,
          handlers: {
            [`PUT ${REPLY_URL}`]: () =>
              json({title: "You can't accept it while something else is on your calendar at that time: That time overlaps another appointment, 10:30 to 11:00."}, 409),
            [`GET /api/calendar/meetings/${MEETING.id}`]: () => json(answered('Declined')),
          },
        },
      );

      await user.click(await dialog().findByRole('button', {name: 'Accept'}));

      expect(await dialog().findByText(/something else is on your calendar at that time/)).toBeInTheDocument();
      expect(button('Decline')).toHaveAttribute('aria-pressed', 'true');
    });

    it('shows the meeting as it is now when it moved since the dialog opened, to reply to that', async () => {
      const moved: Meeting = {...MINE, date: '2026-11-26', startUtc: '2026-11-26T14:00:00Z', endUtc: '2026-11-26T15:00:00Z'};
      const {user, fetch} = renderDialog(
        {meeting: MINE},
        {
          user: staffUser,
          handlers: {
            [`PUT ${REPLY_URL}`]: () =>
              json({title: 'This meeting has moved to Thursday 26 November, 14:00 to 15:00: look at its new time, then reply.'}, 409),
            [`GET /api/calendar/meetings/${MEETING.id}`]: () => json(moved),
          },
        },
      );

      await user.click(await dialog().findByRole('button', {name: 'Decline'}));

      expect(await dialog().findByText(/This meeting has moved to Thursday 26 November/)).toBeInTheDocument();
      expect(await dialog().findByText('Thursday 26 November, 14:00 to 15:00')).toBeInTheDocument();
      expect(button('Decline')).toHaveAttribute('aria-pressed', 'false');
      // Replying again is about the new time.
      await user.click(button('Accept'));
      await waitFor(() => expect(requests(fetch, 'PUT', REPLY_URL)).toHaveLength(2));
      expect(await bodyOf(fetch, 'PUT', REPLY_URL)).toMatchObject({expectedStartUtc: moved.startUtc, expectedEndUtc: moved.endUtc});
    });

    it('keeps the message when the meeting has gone meanwhile', async () => {
      const {user} = renderDialog(
        {meeting: MINE},
        {
          user: staffUser,
          handlers: {
            [`PUT ${REPLY_URL}`]: () => json({title: 'This meeting has moved.'}, 409),
            [`GET /api/calendar/meetings/${MEETING.id}`]: () => json({title: 'Not found'}, 404),
          },
        },
      );

      await user.click(await dialog().findByRole('button', {name: 'Accept'}));

      expect(await dialog().findByText('This meeting has moved.')).toBeInTheDocument();
      expect(dialog().getByText('Tuesday 24 November, 10:00 to 11:00')).toBeInTheDocument();
    });

    it('offers no reply once it can no longer be replied to, even to an attendee', async () => {
      renderDialog({meeting: {...answered('Accepted'), canReply: false}}, {user: staffUser});

      expect(await dialog().findByText('2 accepted, 1 declined')).toBeInTheDocument();
      expect(dialog().queryByRole('group', {name: 'Your reply'})).not.toBeInTheDocument();
    });
  });
});
