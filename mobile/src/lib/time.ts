import { differenceInCalendarDays } from 'date-fns/differenceInCalendarDays';
import { format } from 'date-fns/format';
import { isSameDay } from 'date-fns/isSameDay';
import { isSameYear } from 'date-fns/isSameYear';
import { parseISO } from 'date-fns/parseISO';

/** The backend sends UTC timestamps; some may lack a zone designator, so treat those as UTC. */
export function parseServerDate(iso: string): Date {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(iso);
  return parseISO(hasZone ? iso : `${iso}Z`);
}

/** "9:41 AM" */
export function formatClock(iso: string): string {
  return format(parseServerDate(iso), 'p');
}

/** Inbox timestamp: time today, "Yesterday", weekday this week, otherwise a short date. */
export function formatInboxTime(iso: string, now: Date = new Date()): string {
  const date = parseServerDate(iso);
  const days = differenceInCalendarDays(now, date);
  if (days <= 0) return format(date, 'p');
  if (days === 1) return 'Yesterday';
  if (days < 7) return format(date, 'EEE');
  return format(date, isSameYear(now, date) ? 'd MMM' : 'd MMM yyyy');
}

/** Separator label between days in a conversation. */
export function formatDayLabel(iso: string, now: Date = new Date()): string {
  const date = parseServerDate(iso);
  if (isSameDay(now, date)) return 'Today';
  if (differenceInCalendarDays(now, date) === 1) return 'Yesterday';
  return format(date, isSameYear(now, date) ? 'EEE, d MMM' : 'd MMM yyyy');
}

export function dayKey(iso: string): string {
  return format(parseServerDate(iso), 'yyyy-MM-dd');
}
