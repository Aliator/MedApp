import {addDays} from '../utils/calendarSlots';
import {nowUtc, today, ukTime} from './time';

/**
 * The seed's days, as the full demo's `DemoTimeline` has them: every day is a working day in the demos, weekends
 * included (the owner, 29 November 2026: the centre and its staff have seven-day hours, `slices/setup.ts`), so they work
 * the same whatever day they're seeded or visited. Only the centre's closed days aren't open: the next Christmas Day,
 * Boxing Day and New Year's Day (the setup slice's).
 */

/** The next `month`-`day` that's `on` or later (this year's, or next year's). */
export function nextDate(month: number, day: number, on: string = today()): string {
  const year = Number(on.slice(0, 4));
  const thisYear = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return thisYear >= on ? thisYear : `${year + 1}${thisYear.slice(4)}`;
}

/** The bank holidays the centre closes on: the next of each. */
export const closedDates = (on: string = today()) => [nextDate(12, 25, on), nextDate(12, 26, on), nextDate(1, 1, on)];

/** Whether the centre is open on a date: any day of the week, but not one of its closed days. */
export const isOpenDay = (date: string, on: string = today()) => !closedDates(on).includes(date);

/** The `n`-th open day after today (1 is the next one), so a booking is always ahead. */
export function openDayAhead(n: number, on: string = today()): string {
  let date = on;
  for (let i = 0; i < n; i++) {
    date = addDays(date, 1);
    while (!isOpenDay(date, on)) date = addDays(date, 1);
  }
  return date;
}

/** The first `count` open days from today (today, if it's one). */
export function openDaysFromToday(count: number, on: string = today()): string[] {
  const days: string[] = [];
  for (let date = on; days.length < count; date = addDays(date, 1)) if (isOpenDay(date, on)) days.push(date);
  return days;
}

/** `n` days ago, or the open day before it (the closed days are all ahead, so it's that day). */
export function openDayBack(n: number, on: string = today()): string {
  let date = addDays(on, -n);
  while (!isOpenDay(date, on)) date = addDays(date, -1);
  return date;
}

/**
 * The latest open day whose `hour`:`minute` plus `minutes` is in the past (today's once it's over, unless the centre is
 * closed today; else the open day before's), as UTC: a visit "this morning" that has happened.
 */
export function lastPast(hour: number, minute: number, minutes: number): string {
  const on = today();
  const before = Date.parse(nowUtc()) - 10 * 60000;
  let date = on;
  while (!isOpenDay(date, on) || Date.parse(ukTime(date, hour, minute)) + minutes * 60000 > before) date = addDays(date, -1);
  return ukTime(date, hour, minute);
}
