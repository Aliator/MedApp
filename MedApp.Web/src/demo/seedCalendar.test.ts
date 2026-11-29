import {ADMIN, EYE_CLINIC_ADMIN, HALLWORTH, LAB, LOWER_LIMB_ADMIN, PEOPLE, STAFF} from './accounts';
import {workingDayOf} from './handlers/setupCalendar';
import {lastPast, openDayAhead, openDayBack} from './openDays';
import {seed} from './seed';
import {replaceState} from './store';
import {thisWeek, today} from './time';

const DAYS = {
  wednesday: '2026-11-18T10:00:00Z',
  saturday: '2026-11-21T10:00:00Z',
  sunday: '2026-11-22T10:00:00Z',
};

describe('the light demo’s calendars', () => {
  afterEach(() => vi.useRealTimers());

  for (const [name, at] of Object.entries(DAYS)) {
    it(`gives every account something today and every day this week, seeded on a ${name}`, () => {
      vi.useFakeTimers({toFake: ['Date']});
      vi.setSystemTime(new Date(at));
      const state = replaceState(seed());
      const on = today();
      const week = Array.from({length: 7}, (_, day) => thisWeek(day, on));

      for (const person of [ADMIN, STAFF, EYE_CLINIC_ADMIN, LOWER_LIMB_ADMIN, LAB]) {
        const mine = state.blocks.filter((b) => b.staffUserId === person.id);
        expect(mine.some((b) => b.date === on), `${person.username} today`).toBe(true);
        for (const date of week) {
          expect(mine.some((b) => b.date === date), `${person.username} on ${date}`).toBe(true);
          expect(workingDayOf(person.id, date), `${person.username} working on ${date}`).toMatchObject({working: true, start: '08:00:00', end: '18:00:00'});
        }
      }
    });
  }

  it('makes every day a working day for everyone but Tom Hallworth, who works Tuesday to Thursday', () => {
    vi.useFakeTimers({toFake: ['Date']});
    vi.setSystemTime(new Date(DAYS.wednesday));
    replaceState(seed());
    const saturday = thisWeek(5, today());
    for (const person of PEOPLE.filter((p) => p.id !== HALLWORTH.id)) expect(workingDayOf(person.id, saturday).working, person.username).toBe(true);
    expect(workingDayOf(HALLWORTH.id, saturday).working).toBe(false);
    expect(workingDayOf(HALLWORTH.id, thisWeek(1, today())).working).toBe(true);
  });

  it('leaves out the blocks that would overlap a visit or meeting, as the app refuses them', () => {
    vi.useFakeTimers({toFake: ['Date']});
    vi.setSystemTime(new Date(DAYS.sunday));
    const state = replaceState(seed());
    for (const block of state.blocks) {
      const clashes = [
        ...state.appointments.filter((a) => a.staffUserId === block.staffUserId && a.startUtc && a.endUtc),
        ...state.meetings.filter((m) => m.attendees?.some((a) => a.userId === block.staffUserId && a.reply !== 'Declined')),
      ].filter((x) => x.startUtc! < block.endUtc! && x.endUtc! > block.startUtc!);
      expect(clashes, `${block.note ?? block.activityName} on ${block.date}`).toEqual([]);
    }
  });

  it('counts every day but the closed days as open, at a weekend and at Christmas', () => {
    vi.useFakeTimers({toFake: ['Date']});
    vi.setSystemTime(new Date('2026-11-21T10:00:00Z'));
    expect(openDayAhead(1)).toBe('2026-11-22');
    expect(openDayBack(0)).toBe('2026-11-21');
    expect(lastPast(9, 0, 15)).toBe('2026-11-21T09:00:00.000Z');
    vi.setSystemTime(new Date('2026-12-24T12:00:00Z'));
    expect(openDayAhead(1)).toBe('2026-12-27');
    vi.setSystemTime(new Date('2026-12-25T16:30:00Z'));
    expect(lastPast(9, 0, 15)).toBe('2026-12-24T09:00:00.000Z');
  });
});
