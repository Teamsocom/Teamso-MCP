/**
 * TMS-5601: the unified Teamso calendar for assistants ("bu hafta takvimimde ne var", "yarın toplantım var mı",
 * "önümüzdeki hafta ekibimde kim izinli"): `calendar_layers`, `calendar_events` and `add_reminder`.
 *
 * The API decides who sees what (`GET /calendar/layers`, `GET /calendar/events`): a scope the caller cannot use is
 * answered as their own calendar, a leave whose type the caller may not see comes masked. Layer codes are read from
 * the API, never from a fixed list here, so new layers show up without a release. No tool returns or creates the
 * calendar subscription (ICS) link.
 */
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { TeamsoApiError, type TeamsoClient } from '../client.js';
import type { TeamsoCalendarItem, TeamsoCalendarLayers, TeamsoCalendarPerson } from '../types.js';
import { addDays, daysBetween, isRealDay, turkeyClock, turkeyToday } from '../utils/dates.js';
import { apiErrorResult, errorResult, toolResult, type ApiErrorHints } from '../utils/results.js';
import { compact, optionalString } from '../utils/structured.js';
import { matchesAllWords } from '../utils/text.js';
import { calendarEventsOutputSchema, calendarLayersOutputSchema, reminderOutputSchema } from './schemas.js';
import { ADDITIVE_WRITE, READ_ONLY } from './shared.js';
import { clockSchema, confirmSchema, daySchema } from './workforce-support.js';

/** The API reads at most 92 days at once (`CALENDAR_RANGE_TOO_LONG`). */
export const MAX_CALENDAR_DAYS = 92;
/** Default window: today and the next 7 days. */
const DEFAULT_DAYS_AHEAD = 7;
/** Entries kept in `structuredContent`; the API itself stops at 3000 (`truncated`). */
const MAX_ENTRIES = 500;
/** Lines in the Markdown text. */
const MAX_LINES = 80;
/** A record the caller may not see in detail (a leave whose type is hidden from them) shows only this. */
const MASKED_TITLE = 'İzinli';
/** All day reminders fire at this time (the API's anchor). */
const ALL_DAY_REMINDER_TIME = '09:00';

type Scope = 'me' | 'team' | 'all';

/**
 * Readable names of the layer codes known today. Only for display: the codes themselves always come from
 * `GET /calendar/layers`, an unknown one is shown by its code.
 */
const LAYER_NAMES: Record<string, string> = {
  LEAVE: 'Leave',
  PUBLIC_HOLIDAY: 'Public holiday',
  COMPANY_HOLIDAY: 'Company holiday',
  EVENT: 'Event',
  REMINDER: 'Reminder',
  MEETING: 'Meeting',
  ONE_ON_ONE: 'One-on-one',
  SHIFT: 'Shift',
  TRAINING: 'Training',
  BIRTHDAY: 'Birthday',
  WORK_ANNIVERSARY: 'Work anniversary',
  OFFICE_DAY: 'Office day',
  OVERTIME: 'Overtime',
  EXPENSE: 'Expense',
  SURVEY_DUE: 'Survey due',
  GOAL_DUE: 'Goal due',
  PERFORMANCE_PERIOD: 'Performance period',
  COMPETENCY_PERIOD: 'Competency period',
  TASK_DUE: 'Task due',
  TRAINING_DUE: 'Training due',
  INTERVIEW: 'Interview',
  TRIAL_END: 'End of trial period',
  CONTRACT_END: 'End of contract',
  DOCUMENT_EXPIRY: 'Document expiry',
  PAYROLL_DEADLINE: 'Payroll deadline',
};

function layerName(code: string): string {
  return LAYER_NAMES[code] ?? code;
}

const CALENDAR_HINTS: ApiErrorHints = {
  byCode: {
    MODULE_DISABLED: 'The calendar is switched off for your company (Settings > Modules). Ask your Teamso '
      + 'administrator to turn it on.',
    CALENDAR_RANGE_TOO_LONG: `At most ${MAX_CALENDAR_DAYS} days can be read at once. Ask for a shorter range, for `
      + 'example one month at a time.',
    CALENDAR_RANGE_INVALID: 'Give `start` and `end` as yyyy-MM-dd, with `end` not before `start`.',
  },
  forbidden: 'Reading the calendar needs the calendar permission (CALENDAR_READ).',
};

const ENTRY_REFUSALS: Record<string, string> = {
  CALENDAR_REMINDER_LIMIT: 'You already have the most upcoming reminders Teamso keeps (500). Delete some in the '
    + 'calendar first.',
  CALENDAR_SUPPORT_SESSION: 'Personal reminders cannot be created in a support session.',
  CALENDAR_TITLE_REQUIRED: 'The reminder needs a title.',
  CALENDAR_TITLE_TOO_LONG: 'The title can be at most 120 characters.',
  CALENDAR_DATE_INVALID: 'The date must be a real day as yyyy-MM-dd.',
  CALENDAR_TIME_INVALID: 'The time must be HH:mm (24 h).',
  CALENDAR_REMINDER_MINUTES_INVALID: '`reminder_minutes` must be 0, 10, 60 or 1440.',
};

function scopeOf(value: string | undefined | null): Scope | undefined {
  const lower = value?.trim().toLowerCase();
  return lower === 'me' || lower === 'team' || lower === 'all' ? lower : undefined;
}

function scopesOf(values: string[] | null | undefined): Scope[] {
  const found = new Set((values ?? []).map(scopeOf).filter((scope): scope is Scope => Boolean(scope)));
  found.add('me');
  return (['me', 'team', 'all'] as const).filter(scope => found.has(scope));
}

function layerCodes(layers: TeamsoCalendarLayers): string[] {
  return (layers.layers ?? [])
    .map(layer => optionalString(layer.code)?.toUpperCase())
    .filter((code): code is string => Boolean(code));
}

// --------------------------------------------------------------- calendar_layers

export function registerCalendarLayers(server: McpServer, client: TeamsoClient): void {
  server.registerTool(
    'calendar_layers',
    {
      title: 'List my calendar layers',
      description: 'What the caller can ask the Teamso calendar: the layers they see (leave, public and company '
        + 'holidays, events, reminders and the other modules\' dated records, by code), the scopes each layer offers '
        + '(me, team, all), which layers are on by default and what the caller may create (a personal reminder, an '
        + 'event).',
      inputSchema: {},
      outputSchema: calendarLayersOutputSchema,
      annotations: READ_ONLY,
    },
    async (_args, extra) => {
      try {
        const answer = await client.getCalendarLayers(extra.signal);
        const layers = (answer.layers ?? [])
          .filter(layer => optionalString(layer.code))
          .map(layer => {
            const code = layer.code!.trim().toUpperCase();
            return { code, name: layerName(code), scopes: scopesOf(layer.scopes), defaultOn: layer.defaultOn === true };
          });
        const can = answer.canCreate ?? {};
        const structured = {
          layers,
          scopes: scopesOf(answer.scopes),
          canCreate: {
            reminder: can['reminder'] === true,
            event: can['event'] === true,
            eventDepartment: can['eventDepartment'] === true,
            eventCompany: can['eventCompany'] === true,
          },
          zone: optionalString(answer.zone ?? undefined) ?? 'Europe/Istanbul',
        };
        const lines = [
          '## My calendar',
          '',
          layers.length
            ? layers.map(layer => `- **${layer.name}** (\`${layer.code}\`): ${layer.scopes.join(', ')}`
              + `${layer.defaultOn ? '' : ', off by default'}`).join('\n')
            : 'No calendar layer is open to you.',
          '',
          `Scopes you can use: ${structured.scopes.join(', ')}.`,
          `You can create: ${[
            structured.canCreate.reminder ? 'personal reminders (add_reminder)' : '',
            structured.canCreate.event ? 'events (in the Teamso calendar)' : '',
          ].filter(Boolean).join(', ') || 'nothing'}.`,
          `Times are ${structured.zone} wall clock.`,
        ];
        return toolResult(lines.join('\n'), structured);
      } catch (error) {
        return apiErrorResult(error, CALENDAR_HINTS);
      }
    },
  );
}

// --------------------------------------------------------------- calendar_events

interface Entry {
  id: string;
  layer: string;
  title: string;
  allDay: boolean;
  startDate: string;
  endDate: string;
  startTime?: string;
  endTime?: string;
  days: number;
  continued: boolean;
  person?: { id: string; name: string };
  status: string;
  masked: boolean;
  location?: string;
  description?: string;
  details?: Record<string, string | number | boolean>;
}

function dayPart(value: string | null | undefined): string | undefined {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value?.trim() ?? '');
  return match?.[1];
}

function timePart(value: string | null | undefined): string | undefined {
  const match = /^\d{4}-\d{2}-\d{2}[T ](\d{2}:\d{2})/.exec(value?.trim() ?? '');
  return match?.[1];
}

/** Scalar values of a record's `meta` (leave days, half day, room...), never of a masked record. */
function detailsOf(meta: Record<string, unknown> | null | undefined): Record<string, string | number | boolean> | undefined {
  if (!meta) return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (Object.keys(out).length >= 12) break;
    if (typeof value === 'string' && value.trim()) out[key] = value.trim().slice(0, 200);
    else if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
    else if (typeof value === 'boolean') out[key] = value;
  }
  return Object.keys(out).length ? out : undefined;
}

function toEntry(item: TeamsoCalendarItem, rangeStart: string, names: Map<string, string>): Entry | undefined {
  const startDate = dayPart(item.start);
  const endDate = dayPart(item.end) ?? startDate;
  const layer = optionalString(item.layer)?.toUpperCase();
  if (!startDate || !endDate || !layer) return undefined;
  const allDay = item.allDay === true;
  const masked = item.masked === true;
  const userId = optionalString(item.userId ?? undefined);
  const person = userId
    ? { id: userId, name: optionalString(item.userName ?? undefined) ?? names.get(userId) ?? '-' }
    : undefined;
  const span = Math.max(0, daysBetween(startDate, endDate));
  const startTime = allDay ? undefined : timePart(item.start);
  const endTime = allDay ? undefined : timePart(item.end);
  // a timed record that ends at midnight does not cover the next day
  const days = span + 1 - (!allDay && span > 0 && endTime === '00:00' ? 1 : 0);
  const base = {
    id: optionalString(item.id) ?? `${layer}:${startDate}`,
    layer,
    allDay,
    startDate,
    endDate,
    startTime,
    endTime,
    days,
    continued: startDate < rangeStart,
    person,
    status: optionalString(item.status ?? undefined)?.toUpperCase() ?? 'CONFIRMED',
    masked,
  };
  if (masked) {
    // only the person, the dates and "İzinli": no type, description, place or details
    return compact({ ...base, title: MASKED_TITLE }) as Entry;
  }
  return compact({
    ...base,
    title: optionalString(item.title ?? undefined) ?? layerName(layer),
    location: optionalString(item.location ?? undefined),
    description: optionalString(item.description ?? undefined)?.slice(0, 500),
    details: detailsOf(item.meta),
  }) as Entry;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function weekday(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay()]!;
}

function entryLine(entry: Entry): string {
  const when = entry.allDay
    ? 'All day'
    : `${entry.startTime ?? '-'}${entry.endTime && entry.endTime !== entry.startTime ? `-${entry.endTime}` : ''}`;
  const span = entry.days > 1 ? ` (${entry.continued ? 'since' : 'from'} ${entry.startDate} until ${entry.endDate})` : '';
  const parts = [
    `${when}: **${entry.title}**`,
    entry.person ? entry.person.name : undefined,
    layerName(entry.layer),
    entry.status === 'PENDING' ? 'pending approval' : undefined,
    entry.location ? `at ${entry.location}` : undefined,
  ].filter(Boolean);
  return `- ${parts.join(' · ')}${span}`;
}

export function registerCalendarEvents(server: McpServer, client: TeamsoClient): void {
  server.registerTool(
    'calendar_events',
    {
      title: 'Read my calendar',
      description: 'The caller\'s Teamso calendar between two days, grouped by day: leave, public and company '
        + 'holidays, events, personal reminders and every other dated layer the caller sees. '
        + `Default today and the next ${DEFAULT_DAYS_AHEAD} days, at most ${MAX_CALENDAR_DAYS} days. Scope \`me\` `
        + '(default) is the caller\'s own calendar; `team` and `all` add the people the caller may see (a scope the '
        + 'caller cannot use is answered as `me`). `person` keeps only one colleague\'s records (team or all; with '
        + 'person the scope defaults to team). A leave whose type the caller may not see comes as "İzinli" with '
        + '`masked: true` and no type. Each record is listed once, on its first day in the range, with its '
        + 'start and end. Answers "do I have a meeting tomorrow", "who on my team is off next week", "what is due this '
        + 'month".',
      inputSchema: {
        start: daySchema('First day (yyyy-MM-dd, Turkey calendar; default today).').optional(),
        end: daySchema(`Last day, included (yyyy-MM-dd; default ${DEFAULT_DAYS_AHEAD} days after \`start\`; at most `
          + `${MAX_CALENDAR_DAYS} days in all).`).optional(),
        scope: z.enum(['me', 'team', 'all']).optional()
          .describe('me (default): own calendar; team: the people the caller sees on the "team today" card and '
            + 'their direct reports; all: everyone in the caller\'s HR scope.'),
        layers: z.array(z.string().trim().regex(/^[A-Za-z][A-Za-z0-9_]{1,39}$/, 'must be a layer code such as LEAVE'))
          .min(1).max(40).optional()
          .describe('Only these layer codes, as the calendar lists them for the caller (e.g. ["LEAVE", '
            + '"PUBLIC_HOLIDAY"]); default the caller\'s default layers.'),
        person: z.string().trim().min(2).max(100).optional()
          .describe('A colleague\'s name (Turkish-insensitive, any word order, or initials such as "A. Y.") to keep '
            + 'only their records; needs scope team or all.'),
      },
      outputSchema: calendarEventsOutputSchema,
      annotations: READ_ONLY,
    },
    async ({ start, end, scope, layers, person }, extra) => {
      const from = start ?? turkeyToday();
      if (!isRealDay(from)) return errorResult(`\`start\` is not a real calendar day: "${from}".`);
      const to = end ?? addDays(from, DEFAULT_DAYS_AHEAD);
      if (!isRealDay(to)) return errorResult(`\`end\` is not a real calendar day: "${to}".`);
      const span = daysBetween(from, to) + 1;
      if (span < 1) return errorResult('`end` cannot be before `start`.');
      if (span > MAX_CALENDAR_DAYS) {
        return errorResult(`At most ${MAX_CALENDAR_DAYS} days can be read at once (${from} → ${to} is ${span} `
          + 'days). Ask for a shorter range, for example one month at a time.');
      }
      const personQuery = optionalString(person);
      const requestedScope: Scope = scope ?? (personQuery ? 'team' : 'me');
      if (personQuery && requestedScope === 'me') {
        return errorResult('`person` looks in other people\'s calendars: use scope `team` or `all` with it, or leave '
          + 'the scope out.');
      }

      try {
        const available = await client.getCalendarLayers(extra.signal);
        const codes = layerCodes(available);
        const usable = scopesOf(available.scopes);
        const asked = (layers ?? []).map(code => code.toUpperCase());
        const unknownLayers = [...new Set(asked.filter(code => !codes.includes(code)))];
        const wanted = [...new Set(asked.filter(code => codes.includes(code)))];
        const appliedScope: Scope = usable.includes(requestedScope) ? requestedScope : 'me';
        const base = {
          start: from,
          end: to,
          scope: appliedScope,
          requestedScope,
          layers: wanted,
          unknownLayers,
          ...(personQuery ? { person: personQuery } : {}),
        };
        const empty = (message: string) => toolResult(`## Calendar ${from} → ${to}\n\n${message}`, {
          ...base,
          days: [],
          total: 0,
          shown: 0,
          truncated: false,
          failedLayers: [],
          message,
        });

        if (asked.length && wanted.length === 0) {
          return errorResult(`None of these layers is open to you: ${unknownLayers.join(', ')}. Your layers: `
            + `${codes.join(', ') || 'none'} (see calendar_layers).`);
        }
        if (personQuery && appliedScope === 'me') {
          return empty(`Your Teamso account shows only your own calendar, so ${personQuery}'s calendar cannot be `
            + 'read.');
        }

        const query = {
          start: from,
          end: addDays(to, 1),
          scope: appliedScope.toUpperCase(),
          layers: wanted.length ? wanted : undefined,
        };
        let answer = await client.listCalendarEvents(query, extra.signal);
        const names = new Map<string, string>();
        const directory = (answer.people ?? []).filter((p): p is TeamsoCalendarPerson & { id: string } => Boolean(p.id));
        for (const p of directory) names.set(p.id, optionalString(p.name ?? undefined) ?? '-');

        let matchedPeople: Array<{ id: string; name: string }> | undefined;
        if (personQuery) {
          matchedPeople = directory
            .filter(p => matchesAllWords(personQuery, p.name))
            .map(p => ({ id: p.id, name: names.get(p.id)! }));
          if (matchedPeople.length === 0) {
            return empty(`Nobody named "${personQuery}" is in your ${appliedScope} calendar `
              + `(${directory.length} people). Check the name with search_employees.`);
          }
          if (answer.truncated === true && matchedPeople.length < directory.length) {
            // the API stopped at its limit: ask again for these people only
            answer = await client.listCalendarEvents({ ...query, userIds: matchedPeople.map(p => p.id) }, extra.signal);
          }
        }

        const keep = matchedPeople ? new Set(matchedPeople.map(p => p.id)) : undefined;
        const all = (answer.items ?? [])
          .map(item => toEntry(item, from, names))
          .filter((entry): entry is Entry => Boolean(entry))
          .filter(entry => !keep || (entry.person && keep.has(entry.person.id)))
          .filter(entry => entry.endDate >= from && entry.startDate <= to);
        const entries = all.slice(0, MAX_ENTRIES);
        const truncated = answer.truncated === true || all.length > entries.length;
        const failedLayers = [...new Set((answer.failedLayers ?? []).filter(Boolean))];

        const byDay = new Map<string, Entry[]>();
        for (const entry of entries) {
          const day = entry.startDate < from ? from : entry.startDate;
          byDay.set(day, [...(byDay.get(day) ?? []), entry]);
        }
        const days = [...byDay.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([date, list]) => ({ date, entries: list }));

        const notes: string[] = [];
        if (appliedScope !== requestedScope) {
          notes.push(`Your account cannot use the ${requestedScope} scope, so this is your own calendar.`);
        }
        if (unknownLayers.length) notes.push(`Not open to you, skipped: ${unknownLayers.join(', ')}.`);
        if (failedLayers.length) {
          notes.push(`Could not be read this time, so they are missing: ${failedLayers.map(layerName).join(', ')}. `
            + 'Try again later.');
        }
        if (truncated) {
          notes.push('The list was cut at the limit: ask for fewer days, fewer layers or one person.');
        }
        if (entries.some(entry => entry.masked)) {
          notes.push('"İzinli" records are leave whose type is not shown to you.');
        }

        const who = matchedPeople ? matchedPeople.map(p => p.name).join(', ') : appliedScope === 'me' ? 'my calendar'
          : `${appliedScope} calendar`;
        const heading = `## ${who[0]!.toUpperCase()}${who.slice(1)}: ${from} → ${to}`;
        if (entries.length === 0) {
          const message = `Nothing in ${matchedPeople ? `${who}'s calendar` : `your ${appliedScope === 'me' ? '' : `${appliedScope} `}calendar`} `
            + `between ${from} and ${to}.`;
          return toolResult([heading, '', message, ...(notes.length ? ['', ...notes] : [])].join('\n'), {
            ...base,
            ...(matchedPeople ? { matchedPeople } : {}),
            days,
            total: 0,
            shown: 0,
            truncated,
            failedLayers,
            message,
          });
        }

        const lines: string[] = [];
        let written = 0;
        for (const day of days) {
          if (written >= MAX_LINES) break;
          lines.push('', `### ${weekday(day.date)} ${day.date}`);
          for (const entry of day.entries) {
            if (written >= MAX_LINES) break;
            lines.push(entryLine(entry));
            written += 1;
          }
        }
        if (written < entries.length) {
          lines.push('', `${entries.length - written} more record(s) are in structuredContent.`);
        }
        return toolResult([heading, ...lines, ...(notes.length ? ['', ...notes] : [])].join('\n'), {
          ...base,
          ...(matchedPeople ? { matchedPeople } : {}),
          days,
          total: all.length,
          shown: entries.length,
          truncated,
          failedLayers,
          ...(notes.length ? { message: notes.join(' ') } : {}),
        });
      } catch (error) {
        return apiErrorResult(error, CALENDAR_HINTS);
      }
    },
  );
}

// ------------------------------------------------------------------ add_reminder

/** When the notification fires: the time minus the lead time; an all day reminder counts from 09:00. */
function remindAt(date: string, time: string | undefined, minutes: number): string {
  const [h, m] = (time ?? ALL_DAY_REMINDER_TIME).split(':').map(Number);
  let total = h! * 60 + m! - minutes;
  let day = date;
  while (total < 0) {
    total += 24 * 60;
    day = addDays(day, -1);
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${day} ${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

function leadText(minutes: number): string {
  if (minutes === 0) return 'at the time';
  if (minutes === 10) return '10 minutes before';
  if (minutes === 60) return '1 hour before';
  return '1 day before';
}

function entryRefusal(error: unknown): string | null {
  if (!(error instanceof TeamsoApiError)) return null;
  const result = error.result;
  const code = result && typeof result === 'object' ? (result as { code?: unknown }).code : undefined;
  return typeof code === 'string' && ENTRY_REFUSALS[code] ? ENTRY_REFUSALS[code]! : null;
}

export function registerAddReminder(server: McpServer, client: TeamsoClient): void {
  server.registerTool(
    'add_reminder',
    {
      title: 'Add a personal reminder',
      description: 'Add a personal reminder to the caller\'s Teamso calendar: a title, a day, an optional time (none = '
        + 'all day) and when to notify (0 = at the time, 10 or 60 minutes or 1440 = a day before; an all day reminder '
        + 'counts from 09:00). Only the caller sees it; nobody is invited. Without `confirm: true` it only previews '
        + 'the reminder; with it the reminder is saved.',
      inputSchema: {
        title: z.string().trim().min(1).max(120).describe('What to be reminded of, e.g. "Vergi levhasını yükle".'),
        date: daySchema('Day of the reminder (yyyy-MM-dd, Turkey calendar).'),
        time: clockSchema('Time of the reminder (HH:mm, Turkey time). Leave it out for an all day reminder.').optional(),
        reminder_minutes: z.union([z.literal(0), z.literal(10), z.literal(60), z.literal(1440)]).default(0)
          .describe('When to notify: 0 (default, at the time), 10, 60 or 1440 (a day before) minutes before.'),
        confirm: confirmSchema,
      },
      outputSchema: reminderOutputSchema,
      annotations: ADDITIVE_WRITE,
    },
    async ({ title, date, time, reminder_minutes, confirm }, extra) => {
      if (!isRealDay(date)) return errorResult(`\`date\` is not a real calendar day: "${date}".`);
      const minutes = reminder_minutes ?? 0;
      const allDay = !time;
      const fireAt = remindAt(date, time, minutes);
      const reminder = compact({ title, date, time, allDay, reminderMinutes: minutes, remindAt: fireAt });
      const today = turkeyToday();
      const warnings: string[] = [];
      if (date < today || (date === today && time !== undefined && time < turkeyClock())) {
        warnings.push('This moment has already passed, so no notification will come.');
      } else if (fireAt < `${today} ${turkeyClock()}`) {
        warnings.push(`The notification time (${fireAt}) has already passed; it will not be sent.`);
      }
      const summary = `**${title}** on ${date}${time ? ` at ${time}` : ' (all day)'}, notification ${leadText(minutes)} `
        + `(${fireAt}). Only you see it.`;
      try {
        if (!confirm) {
          const layers = await client.getCalendarLayers(extra.signal);
          if (layers.canCreate?.['reminder'] === false) {
            return errorResult('Your account cannot add personal reminders in this session (support sessions '
              + 'cannot).');
          }
          const message = 'Nothing was saved yet.';
          return toolResult([`## Reminder preview`, '', summary, ...warnings.map(w => `\n${w}`), '', message].join('\n'), {
            submitted: false,
            reminder,
            warnings,
            message,
            nextAction: {
              tool: 'add_reminder',
              arguments: compact({ title, date, time, reminder_minutes: minutes, confirm: true }),
              reason: 'Save it only after the user agrees to these details.',
            },
          });
        }
        const saved = await client.createCalendarEntry(compact({
          kind: 'REMINDER' as const,
          title,
          allDay,
          startDate: date,
          endDate: date,
          startTime: time,
          endTime: time,
          reminderMinutes: minutes,
        }), extra.signal);
        const message = 'The reminder was added to your Teamso calendar.';
        return toolResult([`## Reminder added`, '', summary, ...warnings.map(w => `\n${w}`), '', message].join('\n'), {
          submitted: true,
          reminder: compact({
            ...reminder,
            id: optionalString(saved.id),
            itemId: optionalString(saved.itemId),
            title: optionalString(saved.title ?? undefined) ?? title,
          }),
          warnings,
          message,
        });
      } catch (error) {
        const refusal = entryRefusal(error);
        if (refusal) return errorResult(refusal);
        return apiErrorResult(error, {
          ...CALENDAR_HINTS,
          forbidden: 'Adding a reminder needs the calendar permission (CALENDAR_READ).',
        });
      }
    },
  );
}
