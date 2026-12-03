#!/usr/bin/env node
/**
 * TMS-5601: runs calendar_layers, calendar_events and add_reminder against a real Teamso API through the built
 * server (`npm run build` first), with the same output schema checks an MCP client makes. Not published (only
 * `dist` is), and never part of `npm test`.
 *
 *   TEAMSO_ACCESS_TOKEN=tms_pat_... TEAMSO_API_BASE_URL=https://dev-api.example/v1 node scripts/calendar-smoke.mjs
 *
 * The token is read from the environment and never printed. add_reminder only previews unless
 * CALENDAR_SMOKE_WRITE=1, which saves one reminder titled "MCP smoke <time>" a year from today (delete it in the
 * Teamso calendar afterwards). For each scope it counts the records that belong to someone other than the token's
 * owner: with an ordinary employee's token, `all` must show none of other people's records unless the API grants
 * that scope.
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { TeamsoClient, createMcpServer } from '../dist/server.js';

const token = process.env.TEAMSO_ACCESS_TOKEN?.trim();
const baseUrl = process.env.TEAMSO_API_BASE_URL?.trim();
if (!token || !baseUrl) {
  console.error('Set TEAMSO_ACCESS_TOKEN and TEAMSO_API_BASE_URL (e.g. https://dev-api.example/v1).');
  process.exit(2);
}
const redact = text => String(text).split(token).join('<token>');

const server = createMcpServer(new TeamsoClient(token, baseUrl), { toolsets: 'core,calendar' });
const client = new Client({ name: 'calendar-smoke', version: '1' });
const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
await server.connect(serverSide);
await client.connect(clientSide);
let failures = 0;

async function run(label, name, args = {}) {
  const result = await client.callTool({ name, arguments: args });
  const text = result.content?.filter(block => block.type === 'text').map(block => block.text).join('\n') ?? '';
  console.log(`\n=== ${label}: ${name} ${JSON.stringify(args)} ${result.isError ? '(error)' : ''}`);
  console.log(redact(text).split('\n').slice(0, 25).join('\n'));
  if (JSON.stringify(result).includes(token)) {
    failures += 1;
    console.log('!!! the token appears in the result');
  }
  return result;
}

try {
  await client.listTools();
  const me = await run('who', 'get_me');
  const myId = me.structuredContent?.user?.id;
  if (!myId) failures += 1;
  const layers = await run('layers', 'calendar_layers');
  if (layers.isError) failures += 1;
  if (/\.ics|feed/i.test(JSON.stringify(layers.structuredContent ?? {}))) {
    failures += 1;
    console.log('!!! a subscription link appears in calendar_layers');
  }

  const week = await run('this week', 'calendar_events');
  if (week.isError) failures += 1;
  for (const scope of ['me', 'team', 'all']) {
    const result = await run(`scope ${scope}`, 'calendar_events', { scope });
    const entries = (result.structuredContent?.days ?? []).flatMap(day => day.entries);
    const others = entries.filter(entry => entry.person && entry.person.id !== myId);
    console.log(`--- ${scope}: applied ${result.structuredContent?.scope}, ${entries.length} records, `
      + `${others.length} of other people, ${entries.filter(entry => entry.masked).length} masked`);
    if (result.structuredContent?.scope === 'me' && others.length) {
      failures += 1;
      console.log('!!! own calendar returned someone else\'s record');
    }
  }
  const tooLong = await run('93 days', 'calendar_events', { start: '2026-01-01', end: '2026-04-03' });
  if (!tooLong.isError) failures += 1;

  const day = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);
  const reminder = { title: `MCP smoke ${new Date().toISOString().slice(11, 16)}`, date: day, time: '10:00', reminder_minutes: 10 };
  const preview = await run('reminder preview', 'add_reminder', reminder);
  if (preview.isError || preview.structuredContent?.submitted !== false) failures += 1;
  if (process.env.CALENDAR_SMOKE_WRITE === '1') {
    const saved = await run('reminder save', 'add_reminder', { ...reminder, confirm: true });
    if (saved.isError) failures += 1;
    else console.log(`--- saved ${saved.structuredContent.reminder.itemId}; delete it in the Teamso calendar`);
    const back = await run('reminder read back', 'calendar_events', { start: day, end: day, layers: ['REMINDER'] });
    const found = (back.structuredContent?.days ?? []).flatMap(d => d.entries).some(e => e.title === reminder.title);
    console.log(`--- read back: ${found ? 'found' : 'NOT found'}`);
    if (!found) failures += 1;
  }
} catch (error) {
  failures += 1;
  console.error(redact(error instanceof Error ? error.stack ?? error.message : error));
} finally {
  await client.close();
  await server.close();
}
console.log(`\n${failures ? `${failures} problem(s)` : 'all checks passed'}`);
process.exit(failures ? 1 : 0);
