import { ToolInputError } from './results.js';

/**
 * Teamso leave dates are Turkey wall-clock strings (`yyyy-MM-dd HH:mm`) that
 * the API stores and returns unchanged. They are never converted to or from
 * UTC here.
 */

const DATE_INPUT = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?$/;
const TIME = /^(\d{2}):(\d{2})/;

export const DEFAULT_WORKDAY_START = '09:00';
export const DEFAULT_WORKDAY_END = '18:00';

export interface WallClockInput {
  /** `yyyy-MM-dd`. */
  date: string;
  /** `HH:mm`, or undefined when only a date was given. */
  time?: string;
}

/** Parses `yyyy-MM-dd`, `yyyy-MM-dd HH:mm` or `yyyy-MM-ddTHH:mm[:ss]`; throws a readable error otherwise. */
export function parseWallClock(value: string, field: string): WallClockInput {
  const match = DATE_INPUT.exec(value.trim());
  if (!match) {
    throw new ToolInputError(`\`${field}\` must be \`yyyy-MM-dd\` or \`yyyy-MM-dd HH:mm\` (Turkey local time), got "${value}".`);
  }
  const [, year, month, day, hour, minute] = match;
  const calendar = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (calendar.getUTCFullYear() !== Number(year)
    || calendar.getUTCMonth() !== Number(month) - 1
    || calendar.getUTCDate() !== Number(day)) {
    throw new ToolInputError(`\`${field}\` is not a real calendar date: "${value}".`);
  }
  if (hour !== undefined && (Number(hour) > 23 || Number(minute) > 59)) {
    throw new ToolInputError(`\`${field}\` has an invalid time: "${value}".`);
  }
  return {
    date: `${year}-${month}-${day}`,
    time: hour !== undefined ? `${hour}:${minute}` : undefined,
  };
}

export function formatWallClock(date: string, time: string): string {
  return `${date} ${time}`;
}

/** `HH:mm` from `HH:mm[:ss]`, or undefined. */
export function toClockTime(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const match = TIME.exec(value.trim());
  if (!match) return undefined;
  return Number(match[1]) <= 23 && Number(match[2]) <= 59 ? `${match[1]}:${match[2]}` : undefined;
}

export const TEAMSO_TIME_ZONE = 'Europe/Istanbul';

/** An ISO 8601 instant: a date-time with `Z` or a numeric UTC offset. */
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i;

const istanbulParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: TEAMSO_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/**
 * An instant (epoch millis or ISO string with an offset) as Turkey wall-clock
 * parts. Wall-clock strings without an offset are not instants and return
 * undefined, so they are never shifted.
 */
function istanbulWallClock(value: string | number): { date: string; time: string } | undefined {
  if (typeof value === 'string' && !ISO_INSTANT.test(value.trim())) return undefined;
  const instant = new Date(typeof value === 'number' ? value : value.trim());
  if (Number.isNaN(instant.getTime())) return undefined;
  const parts = Object.fromEntries(istanbulParts.formatToParts(instant).map(part => [part.type, part.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/**
 * `yyyy-MM-dd` from an API date. Instants (epoch millis, ISO strings with an
 * offset) are read on the Turkey calendar, so a midnight stored in either UTC
 * or Turkey time lands on the intended day; wall-clock strings
 * (`yyyy-MM-dd[ HH:mm]`) are taken as they are.
 */
export function toIsoDay(value: string | number | null | undefined): string | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const instant = istanbulWallClock(value);
  if (instant) return instant.date;
  if (typeof value === 'number') return undefined;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  return match?.[1];
}

/**
 * API date-time for display. Instants become Turkey wall clock
 * (`yyyy-MM-dd HH:mm`), matching the leave dates; other strings are kept.
 */
export function toDisplayDateTime(value: string | number | null | undefined): string | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const instant = istanbulWallClock(value);
  if (instant) return formatWallClock(instant.date, instant.time);
  return typeof value === 'string' ? value : undefined;
}

/**
 * TMS-5154: any API time for display as Turkey wall clock (`yyyy-MM-dd HH:mm`): instants are converted, Jackson
 * `[y, M, d, H, m]` arrays and offset-less ISO text (`2026-11-16T09:12:00`, a LocalDateTime) are taken as they are.
 */
export function toWallClock(value: string | number | number[] | null | undefined): string | undefined {
  if (Array.isArray(value)) {
    const [y, m, d, h = 0, min = 0] = value;
    if (!y || !m || !d) return undefined;
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${y}-${pad(m)}-${pad(d)} ${pad(h)}:${pad(min)}`;
  }
  if (typeof value === 'string') {
    const local = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(value.trim());
    if (local) return `${local[1]} ${local[2]}`;
  }
  return toDisplayDateTime(value ?? undefined);
}

/**
 * TMS-6380: an API `Date` that already carries the Turkey wall clock (the leave change preview answers
 * `2026-12-28T09:00:00.000+00:00` for 09:00 in Turkey) as `yyyy-MM-dd HH:mm`. The offset is dropped, never applied.
 */
export function wallClockAsWritten(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const match = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/.exec(value.trim());
  if (!match) return value;
  return match[2] ? `${match[1]} ${match[2]}` : match[1];
}

/** TMS-5601: today on the Turkey calendar (`yyyy-MM-dd`), whatever the server's time zone. */
export function turkeyToday(now: Date = new Date()): string {
  return istanbulWallClock(now.getTime())!.date;
}

/** TMS-5601: the time now on the Turkey wall clock (`HH:mm`). */
export function turkeyClock(now: Date = new Date()): string {
  return istanbulWallClock(now.getTime())!.time;
}

/** `yyyy-MM-dd` of a real calendar day as a UTC midnight, or undefined. */
function dayToUtc(day: string): number | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return undefined;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(y, m - 1, d);
  const check = new Date(time);
  return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d ? time : undefined;
}

/** True for a real calendar day written as `yyyy-MM-dd` (no 30 February). */
export function isRealDay(day: string): boolean {
  return dayToUtc(day) !== undefined;
}

/** The day `days` after (or before) a `yyyy-MM-dd` day. */
export function addDays(day: string, days: number): string {
  const time = dayToUtc(day);
  if (time === undefined) throw new ToolInputError(`"${day}" is not a real calendar day (yyyy-MM-dd).`);
  return new Date(time + days * 86_400_000).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (`yyyy-MM-dd`; negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  const a = dayToUtc(from);
  const b = dayToUtc(to);
  if (a === undefined || b === undefined) throw new ToolInputError('Days must be real calendar days (yyyy-MM-dd).');
  return Math.round((b - a) / 86_400_000);
}
