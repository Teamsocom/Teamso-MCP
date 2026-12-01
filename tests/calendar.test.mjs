import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_INSTRUCTIONS } from '../dist/server.js';
import { TOOLSETS, TOOL_NAMES } from '../dist/tools/index.js';
import { TOKEN, callsTo, envelope, json, textOf, withMcp } from './helpers.mjs';

/** TMS-5601: calendar_layers, calendar_events and add_reminder against a mocked Teamso API. */

function turkeyDay(offsetDays = 0) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date()).map(part => [part.type, part.value]));
  const base = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
  return new Date(base + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

const LAYERS = {
  layers: [
    { code: 'LEAVE', scopes: ['ME', 'TEAM'], defaultOn: true, inFeed: true },
    { code: 'PUBLIC_HOLIDAY', scopes: ['ME'], defaultOn: true, inFeed: true },
    { code: 'EVENT', scopes: ['ME'], defaultOn: true, inFeed: true },
    { code: 'REMINDER', scopes: ['ME'], defaultOn: true, inFeed: true },
    { code: 'MEETING', scopes: ['ME', 'TEAM'], defaultOn: false, inFeed: false },
  ],
  scopes: ['ME', 'TEAM'],
  canCreate: { event: false, eventDepartment: false, eventCompany: false, reminder: true },
  zone: 'Europe/Istanbul',
  // a field the tool must never pass on
  feedUrl: 'https://api.teamso.test/v1/calendar/feed/secret-token.ics',
};

const PEOPLE = [
  { id: 'u-1', name: 'Ayşe Yılmaz', departmentName: 'R&D', branchName: 'İstanbul' },
  { id: 'u-2', name: 'Can Öztürk', departmentName: 'Satış', branchName: 'İstanbul' },
  { id: 'u-3', name: 'Şule Kaya', departmentName: 'Satış', branchName: 'Ankara' },
];

function layersRoute(layers = LAYERS) {
  return ['GET /calendar/layers', () => envelope(layers)];
}

function eventsRoute(result) {
  return ['GET /calendar/events', call => envelope(typeof result === 'function' ? result(call) : result)];
}

const EMPTY = { items: [], people: [], truncated: false, failedLayers: [] };

// ------------------------------------------------------------------ calendar_layers

test('calendar_layers lists the codes, scopes and rights the API gives, never a subscription link', async () => {
  await withMcp([layersRoute()], async ({ call, calls }) => {
    const result = await call('calendar_layers');
    assert.notEqual(result.isError, true);
    const s = result.structuredContent;
    assert.deepEqual(s.layers.map(layer => layer.code), ['LEAVE', 'PUBLIC_HOLIDAY', 'EVENT', 'REMINDER', 'MEETING']);
    assert.deepEqual(s.layers[0], { code: 'LEAVE', name: 'Leave', scopes: ['me', 'team'], defaultOn: true });
    assert.equal(s.layers[4].defaultOn, false);
    assert.deepEqual(s.scopes, ['me', 'team']);
    assert.deepEqual(s.canCreate, { reminder: true, event: false, eventDepartment: false, eventCompany: false });
    assert.equal(s.zone, 'Europe/Istanbul');
    const everything = JSON.stringify(result);
    assert.doesNotMatch(everything, /feed|\.ics|secret-token/);
    assert.ok(!everything.includes(TOKEN));
    assert.match(textOf(result), /\*\*Meeting\*\* \(`MEETING`\): me, team, off by default/);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].headers.get('authorization'), `Bearer ${TOKEN}`);
  });
});

test('calendar_layers shows a layer code the package does not know by its code', async () => {
  const layers = { ...LAYERS, layers: [{ code: 'space_launch', scopes: ['ME', 'ALL'], defaultOn: true }], scopes: ['ME', 'ALL'] };
  await withMcp([layersRoute(layers)], async ({ call }) => {
    const result = await call('calendar_layers');
    assert.deepEqual(result.structuredContent.layers, [
      { code: 'SPACE_LAUNCH', name: 'SPACE_LAUNCH', scopes: ['me', 'all'], defaultOn: true },
    ]);
  });
});

// ------------------------------------------------------------------ calendar_events

test('calendar_events reads today and the next 7 days of the own calendar by default (empty range)', async () => {
  await withMcp([layersRoute(), eventsRoute(EMPTY)], async ({ call, calls }) => {
    const result = await call('calendar_events');
    assert.notEqual(result.isError, true);
    const [request] = callsTo(calls, 'GET', '/calendar/events');
    assert.deepEqual(request.query, { start: turkeyDay(0), end: turkeyDay(8), scope: 'ME' });
    const s = result.structuredContent;
    assert.equal(s.start, turkeyDay(0));
    assert.equal(s.end, turkeyDay(7));
    assert.equal(s.scope, 'me');
    assert.deepEqual(s.days, []);
    assert.equal(s.total, 0);
    assert.equal(s.truncated, false);
    assert.match(textOf(result), /Nothing in your calendar between/);
  });
});

test('calendar_events groups by day, lists a multi-day record once with its span, and keeps times', async () => {
  const items = [
    // a leave that started before the range: listed on the first day of the range, marked continued
    { id: 'LEAVE:l-1', layer: 'LEAVE', title: 'Yıllık İzin', allDay: true, start: '2026-11-28', end: '2026-12-03', userId: 'u-1', userName: 'Ayşe Yılmaz', status: 'CONFIRMED', masked: false, meta: { days: 4, typeName: 'Yıllık İzin', nested: { no: 1 } } },
    { id: 'PUBLIC_HOLIDAY:ph-1', layer: 'PUBLIC_HOLIDAY', title: 'Yılbaşı', allDay: true, start: '2026-12-02', end: '2026-12-02', status: 'CONFIRMED' },
    { id: 'EVENT:e-1', layer: 'EVENT', title: 'Sprint planlama', allDay: false, start: '2026-12-02T10:00:00', end: '2026-12-02T11:30:00', userId: 'u-1', userName: 'Ayşe Yılmaz', status: 'CONFIRMED', location: 'Oda 3', description: 'Gündem: takvim' },
    { id: 'REMINDER:r-1', layer: 'REMINDER', title: 'Vergi levhası', allDay: false, start: '2026-12-04T09:00:00', end: '2026-12-04T09:00:00', userId: 'u-1', userName: 'Ayşe Yılmaz' },
  ];
  await withMcp([layersRoute(), eventsRoute({ items, people: [], truncated: false, failedLayers: [] })], async ({ call, calls }) => {
    const result = await call('calendar_events', { start: '2026-12-01', end: '2026-12-07' });
    assert.notEqual(result.isError, true);
    const [request] = callsTo(calls, 'GET', '/calendar/events');
    assert.equal(request.query.end, '2026-12-08', 'the API end is exclusive');
    const s = result.structuredContent;
    assert.deepEqual(s.days.map(day => day.date), ['2026-12-01', '2026-12-02', '2026-12-04']);
    const leave = s.days[0].entries[0];
    assert.equal(leave.continued, true);
    assert.equal(leave.days, 6);
    assert.equal(leave.startDate, '2026-11-28');
    assert.equal(leave.endDate, '2026-12-03');
    assert.deepEqual(leave.person, { id: 'u-1', name: 'Ayşe Yılmaz' });
    assert.deepEqual(leave.details, { days: 4, typeName: 'Yıllık İzin' });
    assert.equal(s.days.flatMap(day => day.entries).filter(entry => entry.id === 'LEAVE:l-1').length, 1, 'listed once');
    const meeting = s.days[1].entries.find(entry => entry.layer === 'EVENT');
    assert.equal(meeting.startTime, '10:00');
    assert.equal(meeting.endTime, '11:30');
    assert.equal(meeting.location, 'Oda 3');
    assert.equal(meeting.allDay, false);
    const holiday = s.days[1].entries.find(entry => entry.layer === 'PUBLIC_HOLIDAY');
    assert.equal(holiday.person, undefined);
    assert.equal(holiday.days, 1);
    assert.equal(s.total, 4);
    const text = textOf(result);
    assert.match(text, /### Tue 2026-12-01/);
    assert.match(text, /All day: \*\*Yıllık İzin\*\* · Ayşe Yılmaz · Leave \(since 2026-11-28 until 2026-12-03\)/);
    assert.match(text, /10:00-11:30: \*\*Sprint planlama\*\* · Ayşe Yılmaz · Event · at Oda 3/);
    assert.match(text, /09:00: \*\*Vergi levhası\*\*/);
  });
});

test('calendar_events returns a masked leave only as "İzinli" with the person and the dates', async () => {
  const items = [{
    id: 'LEAVE:m0123456789abcdef01234567', layer: 'LEAVE', sourceId: 'LEAVE:m0123456789abcdef01234567',
    title: 'İzinli', allDay: true, start: '2026-12-02', end: '2026-12-03', userId: 'u-2', userName: 'Can Öztürk',
    status: 'CONFIRMED', masked: true, sensitive: true,
    // even if a server leaked these, the tool drops them
    description: 'Rapor (hastalık)', location: 'Hastane', meta: { typeName: 'Hastalık izni' },
  }];
  await withMcp([layersRoute(), eventsRoute({ items, people: PEOPLE, truncated: false, failedLayers: [] })], async ({ call }) => {
    const result = await call('calendar_events', { start: '2026-12-01', end: '2026-12-07', scope: 'team' });
    assert.notEqual(result.isError, true);
    const entry = result.structuredContent.days[0].entries[0];
    assert.deepEqual(entry, {
      id: 'LEAVE:m0123456789abcdef01234567',
      layer: 'LEAVE',
      title: 'İzinli',
      allDay: true,
      startDate: '2026-12-02',
      endDate: '2026-12-03',
      days: 2,
      continued: false,
      person: { id: 'u-2', name: 'Can Öztürk' },
      status: 'CONFIRMED',
      masked: true,
    });
    assert.doesNotMatch(JSON.stringify(result), /Hastal|Rapor|Hastane/);
    assert.match(textOf(result), /"İzinli" records are leave whose type is not shown to you/);
  });
});

test('calendar_events refuses more than 92 days before calling the API, and explains the API refusal', async () => {
  await withMcp([layersRoute(), eventsRoute(EMPTY)], async ({ call, calls }) => {
    const long = await call('calendar_events', { start: '2026-01-01', end: '2026-04-03' });
    assert.equal(long.isError, true);
    assert.match(textOf(long), /At most 92 days can be read at once \(2026-01-01 → 2026-04-03 is 93 days\)/);
    assert.equal(calls.length, 0);
    const ok = await call('calendar_events', { start: '2026-01-01', end: '2026-04-02' });
    assert.notEqual(ok.isError, true, 'exactly 92 days is allowed');
    assert.equal(callsTo(calls, 'GET', '/calendar/events')[0].query.end, '2026-04-03');
    const backwards = await call('calendar_events', { start: '2026-02-10', end: '2026-02-01' });
    assert.equal(backwards.isError, true);
    assert.match(textOf(backwards), /`end` cannot be before `start`/);
    const unreal = await call('calendar_events', { start: '2026-02-30' });
    assert.equal(unreal.isError, true);
    assert.match(textOf(unreal), /not a real calendar day/);
  });
  const tooLong = () => json({
    code: 0, message: 'Takvim en çok 92 gün okunabilir.', message_code: 'CALENDAR_RANGE_TOO_LONG',
  }, 400);
  await withMcp([layersRoute(), ['GET /calendar/events', tooLong]], async ({ call }) => {
    const result = await call('calendar_events', { start: '2026-01-01', end: '2026-01-31' });
    assert.equal(result.isError, true);
    assert.match(textOf(result), /At most 92 days can be read at once/);
    assert.match(textOf(result), /CALENDAR_RANGE_TOO_LONG/);
  });
});

test('calendar tools say plainly when the calendar module is switched off (403 MODULE_DISABLED)', async () => {
  const off = () => json({
    status: 403, error: 'MODULE_DISABLED', message: 'This module is disabled for your company',
    message_code: 'MODULE_DISABLED', module: 'CALENDAR',
  }, 403);
  await withMcp([['GET /calendar/layers', off], ['GET /calendar/events', off]], async ({ call }) => {
    for (const [name, args] of [['calendar_layers', {}], ['calendar_events', {}], ['add_reminder', { title: 'X', date: '2030-01-01' }]]) {
      const result = await call(name, args);
      assert.equal(result.isError, true, name);
      assert.match(textOf(result), /The calendar is switched off for your company \(Settings > Modules\)/, name);
    }
  });
  const denied = () => json({ code: 0, message: 'Permission denied', message_code: 'PERMISSION_DENIED' }, 403);
  await withMcp([['GET /calendar/layers', denied]], async ({ call }) => {
    const result = await call('calendar_events');
    assert.equal(result.isError, true);
    assert.match(textOf(result), /calendar permission \(CALENDAR_READ\)/);
  });
});

test('calendar_events with person keeps one colleague (scope team by default, Turkish-insensitive)', async () => {
  const items = [
    { id: 'LEAVE:l-2', layer: 'LEAVE', title: 'Yıllık İzin', allDay: true, start: '2026-12-02', end: '2026-12-02', userId: 'u-2', userName: 'Can Öztürk', status: 'PENDING' },
    { id: 'LEAVE:l-3', layer: 'LEAVE', title: 'Yıllık İzin', allDay: true, start: '2026-12-03', end: '2026-12-03', userId: 'u-3', userName: 'Şule Kaya' },
    { id: 'PUBLIC_HOLIDAY:ph-1', layer: 'PUBLIC_HOLIDAY', title: 'Tatil', allDay: true, start: '2026-12-04', end: '2026-12-04' },
  ];
  await withMcp([layersRoute(), eventsRoute({ items, people: PEOPLE, truncated: false, failedLayers: [] })], async ({ call, calls }) => {
    const result = await call('calendar_events', { start: '2026-12-01', end: '2026-12-07', person: 'ozturk can' });
    assert.notEqual(result.isError, true);
    assert.equal(callsTo(calls, 'GET', '/calendar/events')[0].query.scope, 'TEAM');
    const s = result.structuredContent;
    assert.equal(s.scope, 'team');
    assert.deepEqual(s.matchedPeople, [{ id: 'u-2', name: 'Can Öztürk' }]);
    assert.deepEqual(s.days.flatMap(day => day.entries).map(entry => entry.id), ['LEAVE:l-2']);
    assert.equal(s.days[0].entries[0].status, 'PENDING');
    assert.match(textOf(result), /## Can Öztürk: 2026-12-01 → 2026-12-07/);
    assert.match(textOf(result), /pending approval/);

    const nobody = await call('calendar_events', { start: '2026-12-01', end: '2026-12-07', person: 'Zeynep' });
    assert.notEqual(nobody.isError, true);
    assert.deepEqual(nobody.structuredContent.days, []);
    assert.match(textOf(nobody), /Nobody named "Zeynep" is in your team calendar \(3 people\)/);

    const own = await call('calendar_events', { scope: 'me', person: 'Can' });
    assert.equal(own.isError, true);
    assert.match(textOf(own), /use scope `team` or `all`/);
  });
});

test('calendar_events tells when the asked scope is not open and never reads someone else for person', async () => {
  const meOnly = { ...LAYERS, layers: LAYERS.layers.map(layer => ({ ...layer, scopes: ['ME'] })), scopes: ['ME'] };
  await withMcp([layersRoute(meOnly), eventsRoute(EMPTY)], async ({ call, calls }) => {
    const all = await call('calendar_events', { start: '2026-12-01', end: '2026-12-02', scope: 'all' });
    assert.notEqual(all.isError, true);
    assert.equal(all.structuredContent.scope, 'me');
    assert.equal(all.structuredContent.requestedScope, 'all');
    assert.equal(callsTo(calls, 'GET', '/calendar/events')[0].query.scope, 'ME');
    assert.match(textOf(all), /cannot use the all scope, so this is your own calendar/);

    const before = callsTo(calls, 'GET', '/calendar/events').length;
    const person = await call('calendar_events', { start: '2026-12-01', end: '2026-12-02', person: 'Can Öztürk' });
    assert.notEqual(person.isError, true);
    assert.match(textOf(person), /shows only your own calendar, so Can Öztürk's calendar cannot be read/);
    assert.equal(callsTo(calls, 'GET', '/calendar/events').length, before, 'no events request for someone else');
  });
});

test('calendar_events passes the layer codes the API lists and reports the others', async () => {
  await withMcp([layersRoute(), eventsRoute(EMPTY)], async ({ call, calls }) => {
    const result = await call('calendar_events', { start: '2026-12-01', end: '2026-12-02', layers: ['leave', 'MEETING', 'PAYROLL_DEADLINE'] });
    assert.notEqual(result.isError, true);
    assert.equal(callsTo(calls, 'GET', '/calendar/events')[0].query.layers, 'LEAVE,MEETING');
    assert.deepEqual(result.structuredContent.layers, ['LEAVE', 'MEETING']);
    assert.deepEqual(result.structuredContent.unknownLayers, ['PAYROLL_DEADLINE']);
    assert.match(textOf(result), /Not open to you, skipped: PAYROLL_DEADLINE/);

    const none = await call('calendar_events', { layers: ['SURVEY_DUE'] });
    assert.equal(none.isError, true);
    assert.match(textOf(none), /None of these layers is open to you: SURVEY_DUE\. Your layers: LEAVE, PUBLIC_HOLIDAY, EVENT, REMINDER, MEETING/);
    assert.equal(callsTo(calls, 'GET', '/calendar/events').length, 1);
  });
});

test('calendar_events reports failed layers and a cut list, and asks again for one person when cut', async () => {
  const item = (id, userId, userName) => ({ id, layer: 'LEAVE', title: 'Yıllık İzin', allDay: true, start: '2026-12-02', end: '2026-12-02', userId, userName });
  await withMcp([layersRoute(), eventsRoute(call => (call.query.userIds
    ? { items: [item('LEAVE:l-9', 'u-3', 'Şule Kaya')], people: [PEOPLE[2]], truncated: false, failedLayers: [] }
    : { items: [item('LEAVE:l-2', 'u-2', 'Can Öztürk')], people: PEOPLE, truncated: true, failedLayers: ['MEETING'] }))],
  async ({ call, calls }) => {
    const team = await call('calendar_events', { start: '2026-12-01', end: '2026-12-07', scope: 'team' });
    assert.notEqual(team.isError, true);
    assert.equal(team.structuredContent.truncated, true);
    assert.deepEqual(team.structuredContent.failedLayers, ['MEETING']);
    assert.match(textOf(team), /Could not be read this time, so they are missing: Meeting/);
    assert.match(textOf(team), /The list was cut at the limit/);

    const sule = await call('calendar_events', { start: '2026-12-01', end: '2026-12-07', person: 'Şule' });
    const requests = callsTo(calls, 'GET', '/calendar/events');
    assert.equal(requests.at(-1).query.userIds, 'u-3');
    assert.deepEqual(sule.structuredContent.days[0].entries.map(entry => entry.id), ['LEAVE:l-9']);
    assert.equal(sule.structuredContent.truncated, false);
  });
});

// ------------------------------------------------------------------ add_reminder

test('add_reminder previews without saving, then saves a personal reminder with confirm', async () => {
  let posted;
  const created = ['POST /calendar/entries', call => {
    posted = call.body;
    return envelope({ id: 'ev-1', itemId: 'REMINDER:ev-1', kind: 'REMINDER', title: call.body.title, allDay: false, startDate: '2030-03-05', startTime: '14:30', reminderMinutes: 10 }, 'INSERT_SUCCESS');
  }];
  await withMcp([layersRoute(), created], async ({ call, calls }) => {
    const args = { title: 'Vergi levhasını yükle', date: '2030-03-05', time: '14:30', reminder_minutes: 10 };
    const preview = await call('add_reminder', args);
    assert.notEqual(preview.isError, true);
    assert.equal(preview.structuredContent.submitted, false);
    assert.equal(preview.structuredContent.reminder.remindAt, '2030-03-05 14:20');
    assert.deepEqual(preview.structuredContent.nextAction.arguments, { ...args, confirm: true });
    assert.equal(callsTo(calls, 'POST', '/calendar/entries').length, 0);
    assert.match(textOf(preview), /Nothing was saved yet/);

    const saved = await call('add_reminder', { ...args, confirm: true });
    assert.notEqual(saved.isError, true);
    assert.deepEqual(posted, {
      kind: 'REMINDER', title: 'Vergi levhasını yükle', allDay: false, startDate: '2030-03-05', endDate: '2030-03-05',
      startTime: '14:30', endTime: '14:30', reminderMinutes: 10,
    });
    assert.equal(saved.structuredContent.submitted, true);
    assert.equal(saved.structuredContent.reminder.id, 'ev-1');
    assert.equal(saved.structuredContent.reminder.itemId, 'REMINDER:ev-1');
    assert.match(textOf(saved), /The reminder was added to your Teamso calendar/);
  });
});

test('add_reminder: all day counts from 09:00, past moments are flagged, API refusals are explained', async () => {
  const refusal = (code, status = 400) => () => json({
    code: 0, message: 'Hatırlatma sınırına ulaştınız.', message_code: 'INVALID_DATA', result: { code, field: null },
  }, status);
  await withMcp([layersRoute(), ['POST /calendar/entries', refusal('CALENDAR_REMINDER_LIMIT')]], async ({ call }) => {
    const allDay = await call('add_reminder', { title: 'Doğum günü', date: '2030-06-10', reminder_minutes: 1440 });
    assert.notEqual(allDay.isError, true);
    assert.equal(allDay.structuredContent.reminder.allDay, true);
    assert.equal(allDay.structuredContent.reminder.remindAt, '2030-06-09 09:00');

    const past = await call('add_reminder', { title: 'Geçmiş', date: '2020-01-01' });
    assert.match(past.structuredContent.warnings[0], /already passed/);

    const full = await call('add_reminder', { title: 'Bir tane daha', date: '2030-06-10', confirm: true });
    assert.equal(full.isError, true);
    assert.match(textOf(full), /most upcoming reminders Teamso keeps \(500\)/);

    const badMinutes = await call('add_reminder', { title: 'X', date: '2030-06-10', reminder_minutes: 30 });
    assert.equal(badMinutes.isError, true);
  });
  const support = { ...LAYERS, canCreate: { ...LAYERS.canCreate, reminder: false } };
  await withMcp([layersRoute(support)], async ({ call }) => {
    const result = await call('add_reminder', { title: 'X', date: '2030-06-10' });
    assert.equal(result.isError, true);
    assert.match(textOf(result), /cannot add personal reminders in this session/);
  });
  await withMcp([layersRoute(), ['POST /calendar/entries', refusal('CALENDAR_SUPPORT_SESSION', 403)]], async ({ call }) => {
    const result = await call('add_reminder', { title: 'X', date: '2030-06-10', confirm: true });
    assert.equal(result.isError, true);
    assert.match(textOf(result), /support session/);
  });
});

test('calendar tools are read only except add_reminder, which adds and never deletes', async () => {
  await withMcp([], async ({ tools }) => {
    const byName = Object.fromEntries(tools.map(tool => [tool.name, tool.annotations]));
    assert.equal(byName.calendar_layers.readOnlyHint, true);
    assert.equal(byName.calendar_events.readOnlyHint, true);
    assert.equal(byName.add_reminder.readOnlyHint, false);
    assert.equal(byName.add_reminder.destructiveHint, false);
  });
});

test('the calendar toolset follows e-onboarding and precedes the generic API tools; the instructions name it', () => {
  assert.deepEqual([...TOOLSETS.calendar], ['calendar_layers', 'calendar_events', 'add_reminder']);
  const at = TOOL_NAMES.indexOf('calendar_layers');
  assert.equal(TOOL_NAMES[at - 1], 'list_onboarding_candidates');
  assert.deepEqual(TOOL_NAMES.slice(at, at + 4), ['calendar_layers', 'calendar_events', 'add_reminder', 'find_api_endpoints']);
  for (const name of TOOLSETS.calendar) assert.match(DEFAULT_INSTRUCTIONS, new RegExp(`\\b${name}\\b`), name);
  assert.match(DEFAULT_INSTRUCTIONS, /"İzinli" with masked=true/);
});
